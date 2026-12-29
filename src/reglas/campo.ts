/**
 * Hasta dónde llega la vista del personaje en cada rumbo, con las paredes y las puertas de verdad: los contornos de los
 * edificios, los tabiques de adentro y las puertas cerradas. No dibuja nada: el dibujo lo usa para dejar en penumbra lo
 * que no se ve (dibujo/vision.ts), y la partida, para no mostrar a quien está del otro lado de una pared.
 */
import type { Ciudad } from './ciudad';
import { CERRADA, VANO } from './interiores';

export const RUMBOS = 1024;
const ZONA = 20, ALCANCE = 60, VUELTA = Math.PI * 2;
const SENO = new Float64Array(RUMBOS), COSENO = new Float64Array(RUMBOS);
for (let k = 0; k < RUMBOS; k++) { SENO[k] = Math.sin((k / RUMBOS) * VUELTA); COSENO[k] = Math.cos((k / RUMBOS) * VUELTA); }

type Pared = readonly [ax: number, az: number, bx: number, bz: number];

export class Campo {
  /** Para cada rumbo, 1 / distancia a la primera pared (0: no hay ninguna). Al revés, una pared recta se interpola exacta. */
  readonly rayos = new Float32Array(RUMBOS);
  x = 0; z = 0;
  private zonas = new Map<string, Pared[]>();

  constructor(private ciudad: Ciudad) {
    for (const { p } of ciudad.mapa.edificios) for (let i = 0; i < p.length; i += 2) this.sumar([p[i], p[i + 1], p[(i + 2) % p.length], p[(i + 3) % p.length]]);
    for (const c of ciudad.interiores) for (const t of c.tabiques) this.sumar(t);
    for (const { p, tabiques } of ciudad.altos) {
      for (let i = 0; i < p.length; i += 2) this.sumar([p[i], p[i + 1], p[(i + 2) % p.length], p[(i + 3) % p.length]]);
      for (const t of tabiques) this.sumar(t);
    }
  }
  /** Anota una pared, con el hueco de cada puerta que tenga. */
  private sumar([ax, az, bx, bz]: Pared) {
    const largo = Math.hypot(bx - ax, bz - az);
    if (largo < 0.01) return;
    const ux = (bx - ax) / largo, uz = (bz - az) / largo, huecos: [number, number][] = [];
    const mx = (ax + bx) / 2, mz = (az + bz) / 2, R = largo / 2 + 1;
    for (const p of [...this.ciudad.puertasCerca(mx, mz, R).map((q) => ({ ...q, ancho: VANO })), ...this.ciudad.ventanasCerca(mx, mz, R).filter((v) => Math.abs(v.ux * ux + v.uz * uz) > 0.9)]) {
      // qué parte de la pared cae en el paso de la puerta: en el mapa no siempre coinciden justo
      let desde = 0, hasta = largo;
      for (const [ex, ez, medio] of [[p.ux, p.uz, p.ancho / 2], [p.nx, p.nz, 0.55]]) {
        const s0 = (ax - p.x) * ex + (az - p.z) * ez, k = ux * ex + uz * ez;
        if (Math.abs(k) < 1e-6) { if (Math.abs(s0) >= medio) hasta = -1; continue; }
        const q0 = (-medio - s0) / k, q1 = (medio - s0) / k;
        desde = Math.max(desde, Math.min(q0, q1));
        hasta = Math.min(hasta, Math.max(q0, q1));
      }
      if (hasta > desde) huecos.push([desde, hasta]);
    }
    huecos.sort((a, b) => a[0] - b[0]);
    let va = 0;
    for (const [desde, hasta] of [...huecos, [largo, largo]]) {
      if (desde - va > 0.01) this.guardar([ax + ux * va, az + uz * va, ax + ux * desde, az + uz * desde]);
      va = Math.max(va, hasta);
    }
  }
  private guardar(q: Pared) {
    const k = `${Math.floor((q[0] + q[2]) / 2 / ZONA)},${Math.floor((q[1] + q[3]) / 2 / ZONA)}`;
    const l = this.zonas.get(k);
    if (l) l.push(q); else this.zonas.set(k, [q]);
  }

  /** Vuelve a medir desde un punto. Cuesta una fracción de milésima: se puede llamar en cada cuadro. */
  mirar(x: number, z: number) {
    this.x = x; this.z = z;
    this.rayos.fill(0);
    for (let i = Math.floor((x - ALCANCE) / ZONA); i <= (x + ALCANCE) / ZONA; i++) {
      for (let j = Math.floor((z - ALCANCE) / ZONA); j <= (z + ALCANCE) / ZONA; j++) {
        for (const q of this.zonas.get(`${i},${j}`) ?? []) this.tapar(q[0] - x, q[1] - z, q[2] - x, q[3] - z);
      }
    }
    const h = VANO / 2;
    for (const p of this.ciudad.puertasCerca(x, z, ALCANCE)) {
      if (this.ciudad.estadoPuerta(p.id) !== CERRADA) continue;
      this.tapar(p.x - p.ux * h - x, p.z - p.uz * h - z, p.x + p.ux * h - x, p.z + p.uz * h - z);
    }
    for (const v of this.ciudad.ventanasCerca(x, z, ALCANCE)) if (this.ciudad.ventanaTapada(v.id)) { const a = v.ancho / 2; this.tapar(v.x - v.ux * a - x, v.z - v.uz * a - z, v.x + v.ux * a - x, v.z + v.uz * a - z); }
  }
  private tapar(ax: number, az: number, bx: number, bz: number) {
    const ex = bx - ax, ez = bz - az, cruz = ax * ez - az * ex;
    if (Math.abs(cruz) < 1e-6) return;   // justo de canto: no tapa nada
    const a = (Math.atan2(ax, az) / VUELTA) * RUMBOS;
    let abre = (Math.atan2(bx, bz) / VUELTA) * RUMBOS - a;
    if (abre > RUMBOS / 2) abre -= RUMBOS; else if (abre < -RUMBOS / 2) abre += RUMBOS;
    const fin = Math.floor(Math.max(a, a + abre));
    for (let k = Math.ceil(Math.min(a, a + abre)); k <= fin; k++) {
      const i = (k + RUMBOS) % RUMBOS, inversa = (SENO[i] * ez - COSENO[i] * ex) / cruz;
      if (inversa > this.rayos[i]) this.rayos[i] = inversa;
    }
  }

  /** ¿Se ve desde donde está parado? `radio` es el medio ancho de lo que se mira: alcanza con que asome un costado. */
  ve(x: number, z: number, radio = 0.35) {
    const dx = x - this.x, dz = z - this.z, d = Math.hypot(dx, dz);
    if (d < radio) return true;
    const a = Math.atan2(dx, dz), abre = Math.atan2(radio * 0.8, d);
    for (const o of [0, -abre, abre]) {
      const f = (((a + o) / VUELTA) * RUMBOS + RUMBOS * 2) % RUMBOS, i = Math.floor(f), t = f - i;
      const inversa = this.rayos[i % RUMBOS] * (1 - t) + this.rayos[(i + 1) % RUMBOS] * t;
      if (d * inversa < 1) return true;
    }
    return false;
  }
}
