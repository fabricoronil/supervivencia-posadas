/**
 * Lo que hay al aire libre en los lugares conocidos: la Plaza 9 de Julio, la Costanera, el Paseo Bosetti y los
 * colectivos. Acá se dice dónde está cada cosa y cuánto ocupa; se dibuja en dibujo/ciudad/paseos.ts.
 * Las posiciones de la plaza salen de fotos con ubicación y del mapa.
 */
import type { Calle, Ciudad } from './ciudad';

export type TipoHito = 'libertad' | 'madre' | 'dorados' | 'matero' | 'kiosco' | 'cantero' | 'globos' | 'mastil' | 'farola' | 'asiento' | 'letras' | 'colectivo';
/** r: hacia dónde mira · e: número para elegir colores */
export interface Hito { t: TipoHito; x: number; z: number; r: number; e: number }
/** Un paso de la vereda de la Costanera: el borde del río, hacia dónde queda la ciudad y cuánto mide de ancho. */
export interface PasoCostanera { x: number; z: number; nx: number; nz: number; ancho: number; sigue: boolean }
export interface Lugares { hitos: Hito[]; costanera: PasoCostanera[] }

/** El patio de baldosas del medio de la plaza. */
export const PATIO = { x: 0, z: 2, r: 17 };
const RUMBO = -0.12;   // cuánto está girada la cuadrícula del centro
/** De un punto de la plaza "derecha" a su lugar en el mapa. */
const enPlaza = (u: number, v: number): [number, number] => [PATIO.x + u * Math.cos(RUMBO) - v * Math.sin(RUMBO), PATIO.z + u * Math.sin(RUMBO) + v * Math.cos(RUMBO)];
/** Cuánto ocupa cada cosa: círculos (corrido a lo largo, corrido a lo ancho, radio). */
const fila = (medio: number, radio: number, paso = 1): [number, number, number][] => {
  const l: [number, number, number][] = [];
  for (let k = -medio; k <= medio + 0.01; k += paso) l.push([k, 0, radio]);
  return l;
};
const OCUPA: Record<TipoHito, [number, number, number][]> = {
  libertad: [[0, 0, 2]],
  madre: [[0, 0, 0.9]],
  dorados: fila(5.5, 2, 1.2),
  matero: [[0, 0, 1.3]],
  kiosco: fila(0.8, 1, 0.8),
  cantero: fila(1.6, 0.6, 0.8),
  globos: [[0, 0, 0.36]],
  mastil: [[0, 0, 0.36]],
  farola: [[0, 0, 0.36]],
  asiento: fila(0.6, 0.35, 0.6),
  letras: fila(7, 0.5, 0.7),
  colectivo: [],   // va a lo largo del rumbo: ver "ponerColectivos"
};

export class Paseos implements Lugares {
  readonly hitos: Hito[] = [];
  readonly costanera: PasoCostanera[] = [];

  constructor(private ciudad: Ciudad, private esCalle: (x: number, z: number) => boolean, private ocupar: (x: number, z: number, radio: number) => void) {
    this.plaza();
    this.bosetti();
    this.trazarCostanera();
    this.amueblarCostanera();
    this.ponerColectivos();
  }
  /** En el patio de la plaza no crecen árboles ni se amontonan bancos. */
  libre(x: number, z: number) { return Math.hypot(x - PATIO.x, z - PATIO.z) > PATIO.r; }

  /** ¿Es la vereda de la Costanera? */
  enVereda(x: number, z: number) {
    this.cuadros ??= this.anotarVereda();
    return this.cuadros.has(`${Math.round(x)},${Math.round(z)}`);
  }
  private cuadros?: Set<string>;
  private anotarVereda() {
    const s = new Set<string>();
    for (const p of this.costanera) for (let d = 0; d <= p.ancho; d += 0.5) for (const k of [-1, 0, 1]) s.add(`${Math.round(p.x + p.nx * d - p.nz * k)},${Math.round(p.z + p.nz * d + p.nx * k)}`);
    return s;
  }

  private poner(t: TipoHito, x: number, z: number, r: number, e = 0) {
    this.hitos.push({ t, x, z, r, e });
    // "a lo largo" es hacia la derecha de quien mira la cosa de frente
    for (const [s, o, radio] of OCUPA[t]) this.ocupar(x + Math.cos(r) * s + Math.sin(r) * o, z - Math.sin(r) * s + Math.cos(r) * o, radio);
  }

  private plaza() {
    const poner = (t: TipoHito, u: number, v: number, giro = 0, e = 0) => this.poner(t, ...enPlaza(u, v), giro - RUMBO, e);
    poner('libertad', 0, 0);   // mira a la Catedral
    for (const s of [-1, 1]) {
      poner('mastil', s * 4.2, 3, 0, s);
      for (const v of [-1, 1]) {
        poner('cantero', s * 9.5, v * 8, 0, s + v * 2 + 5);
        poner('globos', s * 13.5, v * 5.5);
        poner('globos', s * 5.5, v * 13.5);
      }
      poner('asiento', s * 9.5, 5.6, Math.PI);
      poner('asiento', s * 9.5, -5.6);
    }
    this.poner('madre', -42.5, -22.1, Math.PI / 2);
    this.poner('dorados', 33.2, 24.3, -Math.PI / 2 - RUMBO);
    poner('kiosco', -46.5, 35, -Math.PI / 2);
    poner('kiosco', 40, -46, Math.PI, 1);
  }
  private bosetti() {
    const m = this.ciudad.mapa.lugares.find((l) => l.n === 'Matero');
    if (!m) return;
    this.poner('matero', m.x, m.z, 0);
    for (const s of [-1, 1]) this.poner('cantero', m.x + s * 4.5, m.z + 1, 0, 3 + s);
  }

  /** Sigue la orilla y mide, cada dos metros, cuánto lugar hay hasta la avenida. */
  private trazarCostanera() {
    const c = this.ciudad, { rio } = c.mapa;
    for (let i = 0; i + 3 < rio.length; i += 2) {
      const [ax, az, bx, bz] = rio.slice(i, i + 4), l = Math.hypot(bx - ax, bz - az);
      if (l < 0.5 || l > 120) continue;
      const ux = (bx - ax) / l, uz = (bz - az) / l, pasos = Math.max(1, Math.round(l / 2)), mx = (ax + bx) / 2, mz = (az + bz) / 2;
      const lado = c.solido(mx - uz * 2.5, mz + ux * 2.5) ? -1 : 1;   // la tierra está del lado que no es agua
      for (let k = 0; k < pasos; k++) {
        const x = ax + ux * l * (k / pasos), z = az + uz * l * (k / pasos), nx = -uz * lado, nz = ux * lado;
        let ancho = 0;
        for (let d = 1; d <= 17; d += 0.5) {
          if (c.solido(x + nx * d, z + nz * d)) break;
          ancho = d;
          if (this.esCalle(x + nx * d, z + nz * d)) { ancho = d - 0.3; break; }
        }
        if (ancho > 13) ancho = 10;   // la avenida queda lejos: el resto es barranca con pasto
        this.costanera.push({ x, z, nx, nz, ancho: ancho < 2.5 ? 0 : ancho, sigue: true });
      }
    }
    // el ancho cambia de a poco, y no se unen dos pasos que quedaron lejos
    const l = this.costanera, crudo = l.map((p) => p.ancho);
    l.forEach((p, i) => {
      const q = l[i + 1];
      p.sigue = !!q && Math.hypot(q.x - p.x, q.z - p.z) < 5;
      const cerca = crudo.slice(Math.max(0, i - 8), i + 9).filter((v) => v > 0);
      p.ancho = crudo[i] ? Math.min(crudo[i], cerca.reduce((s, v) => s + v, 0) / cerca.length) : 0;
    });
  }
  private amueblarCostanera() {
    const c = this.ciudad, { x: mx, z: mz, ox, oz } = c.muelle;
    const puente = (x: number, z: number) => Math.hypot(x - ox, z - oz) < 7;
    // las letras, a un costado del puente a Andresito y mirando a la avenida
    let mejor: PasoCostanera | null = null, nota = Infinity;
    for (const p of this.costanera) {
      const d = Math.hypot(p.x - ox, p.z - oz), v = Math.abs(d - 19) + (p.ancho < 5 ? 40 : 0) + (p.x < ox ? 3 : 0);
      if (v < nota) { nota = v; mejor = p; }
    }
    const letras = mejor && mx ? { x: mejor.x + mejor.nx * 2, z: mejor.z + mejor.nz * 2 } : null;
    if (letras && mejor) this.poner('letras', letras.x, letras.z, Math.atan2(mejor.nx, mejor.nz));
    let n = 0;
    for (const p of this.costanera) {
      n++;
      if (p.ancho < 4) continue;
      const en = (d: number): [number, number] => [p.x + p.nx * d, p.z + p.nz * d], mira = Math.atan2(p.nx, p.nz);
      if (puente(p.x, p.z) || (letras && Math.hypot(p.x - letras.x, p.z - letras.z) < 11)) continue;
      const t = n % 12 === 0 ? 'farola' : n % 12 === 6 ? 'asiento' : null;
      if (!t) continue;
      const [x, z] = en(t === 'farola' ? 1.1 : 1.6);
      if (c.entra(x, z, 0.8)) this.poner(t, x, z, t === 'asiento' ? mira + Math.PI : mira);
    }
  }

  /** Colectivos que quedaron en las paradas del mapa, arrimados al cordón. */
  private ponerColectivos() {
    const c = this.ciudad, puestos: { x: number; z: number }[] = [];
    for (const [px, pz] of c.mapa.paradas) {
      let mejor: { d: number; x: number; z: number; ux: number; uz: number; calle: Calle } | null = null;
      for (const calle of c.mapa.calles) {
        if (!/secondary$|tertiary|residential/.test(calle.t)) continue;
        for (let k = 0; k + 3 < calle.p.length; k += 2) {
          const [ax, az, bx, bz] = calle.p.slice(k, k + 4), l = Math.hypot(bx - ax, bz - az);
          if (l < 16) continue;
          const ux = (bx - ax) / l, uz = (bz - az) / l, s = Math.max(8, Math.min(l - 8, (px - ax) * ux + (pz - az) * uz));
          const x = ax + ux * s, z = az + uz * s, d = Math.hypot(px - x, pz - z);
          if (!mejor || d < mejor.d) mejor = { d, x, z, ux, uz, calle };
        }
      }
      if (!mejor || mejor.d > 14) continue;
      const { ux, uz, calle } = mejor, lado = (px - mejor.x) * -uz + (pz - mejor.z) * ux > 0 ? 1 : -1, o = (calle.a / 2 - 1.55) * lado;
      const x = mejor.x - uz * o, z = mejor.z + ux * o;
      if (c.mapa.esquinas.some((q) => Math.hypot(q.x - x, q.z - z) < 15) || puestos.some((q) => Math.hypot(q.x - x, q.z - z) < 130)) continue;
      const largo = [-4.5, -3, -1.5, 0, 1.5, 3, 4.5];
      if (!largo.every((k) => this.esCalle(x + ux * k, z + uz * k) && c.entra(x + ux * k, z + uz * k, 1.3))) continue;
      // se maneja por la derecha: con el cordón a la derecha, el frente va para el otro lado
      const frente = lado > 0 ? -1 : 1;
      this.poner('colectivo', x, z, Math.atan2(ux * frente, uz * frente), puestos.length);
      for (const k of largo) this.ocupar(x + ux * k, z + uz * k, 1.25);
      puestos.push({ x, z });
    }
  }
}
