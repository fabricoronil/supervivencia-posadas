/** La ciudad para las reglas: qué se puede pisar, qué tapa la vista y dónde hay algo para saquear. No dibuja nada. */
import { crearAzar, entre } from './azar';

export interface MapaCrudo {
  limites: [number, number, number, number];
  rio: number[];
  calles: { n: string; t: string; a: number; p: number[] }[];
  edificios: { p: number[]; h: number; e: number }[];
  verdes: { t: string; p: number[]; n?: string }[];
  lugares: { n: string; t: string; x: number; z: number }[];
}
export interface Saqueable { id: number; tipo: string; x: number; z: number }
export interface Adorno { t: 'auto' | 'arbol' | 'lapacho' | 'farol' | 'tacho' | 'banco' | 'barrera' | 'bolsa' | 'goma' | 'estatua'; x: number; z: number; r: number; e: number }

const PASO = 0.5;   // cada casillero mide medio metro
export const SOLIDO = 1, TAPA = 2, CALLE = 4, VERDE = 8, LLEGA = 16;   // LLEGA: se puede ir caminando desde la plaza
const DE_AUTOS = new Set(['primary', 'secondary', 'tertiary', 'residential']);

export class Ciudad {
  readonly x0: number; readonly z0: number; readonly x1: number; readonly z1: number;
  readonly ancho: number; readonly alto: number;
  readonly celdas: Uint8Array;
  readonly saqueables: Saqueable[] = [];
  readonly adornos: Adorno[] = [];

  constructor(readonly mapa: MapaCrudo) {
    [this.x0, this.z0, this.x1, this.z1] = mapa.limites;
    this.ancho = Math.ceil((this.x1 - this.x0) / PASO); this.alto = Math.ceil((this.z1 - this.z0) / PASO);
    this.celdas = new Uint8Array(this.ancho * this.alto);
    for (const v of mapa.verdes) this.pintar(v.p, VERDE);
    for (const c of mapa.calles) if (DE_AUTOS.has(c.t)) this.pintarCalle(c.p, c.a / 2);
    this.pintar(mapa.rio, SOLIDO);
    for (const e of mapa.edificios) this.pintar(e.p, SOLIDO | TAPA);
    this.adornar();
    this.marcarAlcanzable();
    this.ubicarSaqueables();
  }

  /** Lo que hay en un punto. Fuera del mapa todo es sólido. */
  en(x: number, z: number): number {
    const i = Math.floor((x - this.x0) / PASO), j = Math.floor((z - this.z0) / PASO);
    if (i < 2 || j < 2 || i >= this.ancho - 2 || j >= this.alto - 2) return SOLIDO;
    return this.celdas[j * this.ancho + i];
  }
  solido(x: number, z: number) { return (this.en(x, z) & SOLIDO) !== 0; }
  entra(x: number, z: number, radio = 0.32) {
    const d = radio * 0.7;
    return !(this.solido(x, z) || this.solido(x + radio, z) || this.solido(x - radio, z) || this.solido(x, z + radio) || this.solido(x, z - radio) ||
      this.solido(x + d, z + d) || this.solido(x - d, z + d) || this.solido(x + d, z - d) || this.solido(x - d, z - d));
  }
  /** Mueve algo resbalando contra las paredes. */
  mover(p: { x: number; z: number }, dx: number, dz: number, radio = 0.32) {
    const pasos = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.25));
    for (let i = 0; i < pasos; i++) {
      if (this.entra(p.x + dx / pasos, p.z, radio)) p.x += dx / pasos;
      if (this.entra(p.x, p.z + dz / pasos, radio)) p.z += dz / pasos;
    }
  }
  /** ¿Se ve de un punto al otro sin un edificio en el medio? */
  seVe(ax: number, az: number, bx: number, bz: number, mascara = TAPA) {
    const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / 0.6);
    for (let i = 1; i < n; i++) if (this.en(ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n) & mascara) return false;
    return true;
  }
  /** El lugar libre más cercano (para que nada quede adentro de una pared). */
  libreCerca(x: number, z: number, radio = 0.45): { x: number; z: number } {
    for (let r = 0; r < 60; r += 0.5) {
      const n = Math.max(1, Math.ceil(r * 5));
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
        if (this.en(px, pz) & LLEGA && this.entra(px, pz, radio)) return { x: px, z: pz };
      }
    }
    return { x, z };
  }
  lugar(nombre: string) {
    const l = this.mapa.lugares.find((q) => q.n === nombre);
    if (!l) throw new Error(`No está en el mapa: ${nombre}`);
    return this.libreCerca(l.x, l.z);
  }

  /** Recorre la ciudad desde la plaza, así nada importante queda en un patio cerrado. */
  private marcarAlcanzable() {
    let ci = Math.floor(-this.x0 / PASO), cj = Math.floor(-this.z0 / PASO);
    const libre = (i: number, j: number) => this.entra(this.x0 + (i + 0.5) * PASO, this.z0 + (j + 0.5) * PASO);
    while (!libre(ci, cj)) ci++;
    const cola = new Int32Array(this.celdas.length); let ini = 0, fin = 0;
    cola[fin++] = cj * this.ancho + ci; this.celdas[cola[0]] |= LLEGA;
    while (ini < fin) {
      const c = cola[ini++], i = c % this.ancho, j = (c - i) / this.ancho;
      for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) {
        const k = b * this.ancho + a;
        if (a < 2 || b < 2 || a >= this.ancho - 2 || b >= this.alto - 2 || this.celdas[k] & (LLEGA | SOLIDO) || !libre(a, b)) continue;
        this.celdas[k] |= LLEGA; cola[fin++] = k;
      }
    }
  }

  private marcarCirculo(x: number, z: number, r: number, v: number) {
    for (let j = Math.floor((z - r - this.z0) / PASO); j <= (z + r - this.z0) / PASO; j++)
      for (let i = Math.floor((x - r - this.x0) / PASO); i <= (x + r - this.x0) / PASO; i++)
        if (i >= 0 && j >= 0 && i < this.ancho && j < this.alto && Math.hypot((i + 0.5) * PASO + this.x0 - x, (j + 0.5) * PASO + this.z0 - z) <= r) this.celdas[j * this.ancho + i] |= v;
  }
  private pintarCalle(p: number[], medio: number) {
    for (let k = 0; k + 3 < p.length; k += 2) {
      const [ax, az, bx, bz] = p.slice(k, k + 4), l = Math.hypot(bx - ax, bz - az) || 1;
      const nx = (-(bz - az) / l) * medio, nz = ((bx - ax) / l) * medio;
      this.pintar([ax + nx, az + nz, bx + nx, bz + nz, bx - nx, bz - nz, ax - nx, az - nz], CALLE);
    }
  }
  private pintar(p: number[], v: number) {
    let zMin = Infinity, zMax = -Infinity;
    for (let i = 1; i < p.length; i += 2) { zMin = Math.min(zMin, p[i]); zMax = Math.max(zMax, p[i]); }
    const j0 = Math.max(0, Math.floor((zMin - this.z0) / PASO)), j1 = Math.min(this.alto - 1, Math.ceil((zMax - this.z0) / PASO));
    for (let j = j0; j <= j1; j++) {
      const z = this.z0 + (j + 0.5) * PASO, cruces: number[] = [];
      for (let i = 0; i < p.length; i += 2) {
        const ax = p[i], az = p[i + 1], bx = p[(i + 2) % p.length], bz = p[(i + 3) % p.length];
        if (az > z !== bz > z) cruces.push(ax + ((z - az) / (bz - az)) * (bx - ax));
      }
      cruces.sort((a, b) => a - b);
      for (let c = 0; c + 1 < cruces.length; c += 2) {
        const i0 = Math.max(0, Math.round((cruces[c] - this.x0) / PASO)), i1 = Math.min(this.ancho, Math.round((cruces[c + 1] - this.x0) / PASO));
        for (let i = i0; i < i1; i++) this.celdas[j * this.ancho + i] |= v;
      }
    }
  }

  private adornar() {
    const a = this.mapa.lugares.find((l) => l.n === 'Monumento Andrés Guacurarí');
    busca: if (a) for (let r = 0; r < 60; r++) for (let k = 0; k < 24; k++) {   // el pedestal, en tierra firme
      const x = a.x + Math.cos(k / 3.82) * r, z = a.z + Math.sin(k / 3.82) * r;
      if (!this.entra(x, z, 4) || this.en(x, z) & CALLE) continue;
      this.adornos.push({ t: 'estatua', x, z, r: Math.PI * 1.15, e: 0 }); this.marcarCirculo(x, z, 2.7, SOLIDO); break busca;
    }
    const r = crearAzar(1870);   // año de la fundación de Posadas: la ciudad sale siempre igual
    const poner = (t: Adorno['t'], x: number, z: number, rumbo: number, radio: number, e = r()) => {
      if (!this.entra(x, z, radio + 0.3)) return false;
      this.adornos.push({ t, x, z, r: rumbo, e });
      if (radio > 0) {
        if (t === 'auto') for (const k of [-1.2, 0, 1.2]) this.marcarCirculo(x + Math.sin(rumbo) * k, z + Math.cos(rumbo) * k, 0.95, SOLIDO);
        else if (t === 'barrera') for (const k of [-0.5, 0, 0.5]) this.marcarCirculo(x + Math.cos(rumbo) * k, z - Math.sin(rumbo) * k, 0.4, SOLIDO);
        else this.marcarCirculo(x, z, radio, SOLIDO);
      }
      return true;
    };
    for (const c of this.mapa.calles) {
      if (!DE_AUTOS.has(c.t)) continue;
      let resto = entre(r, 5, 20);
      for (let k = 0; k + 3 < c.p.length; k += 2) {
        const [ax, az, bx, bz] = c.p.slice(k, k + 4), l = Math.hypot(bx - ax, bz - az); if (l < 0.5) continue;
        const ux = (bx - ax) / l, uz = (bz - az) / l, rumbo = Math.atan2(ux, uz);
        for (; resto < l; resto += entre(r, 7, 13)) {
          const px = ax + ux * resto, pz = az + uz * resto, lado = r() < 0.5 ? 1 : -1, q = r();
          const al = (d: number): [number, number] => [px - uz * d * lado, pz + ux * d * lado];
          const cordon = c.a / 2 + 1.1;
          if (q < 0.2) poner('auto', ...al(c.a / 2 - entre(r, 1.2, 2.6)), rumbo + entre(r, -0.35, 0.35) + (r() < 0.12 ? 1.2 : 0) + (r() < 0.5 ? Math.PI : 0), 1.2);
          else if (q < 0.47) { const [x, z] = al(cordon); if (!(this.en(x, z) & CALLE)) poner(r() < 0.35 ? 'lapacho' : 'arbol', x, z, r() * 6.28, 0.4); }
          else if (q < 0.66) { const [x, z] = al(cordon); if (!(this.en(x, z) & CALLE)) poner('farol', x, z, Math.atan2(uz * lado, -ux * lado), 0.25); }
          else if (q < 0.73) { const [x, z] = al(cordon + 0.4); if (!(this.en(x, z) & CALLE)) poner('tacho', x, z, r() * 6.28, 0.4); }
          else if (q < 0.79) poner('bolsa', ...al(cordon), r() * 6.28, 0);
          else if (q < 0.81) poner('barrera', ...al(entre(r, 0, 2)), rumbo + entre(r, -0.4, 0.4), 0.6);
          else if (q < 0.84) poner('goma', ...al(entre(r, 1, 4)), r() * 6.28, 0);
        }
        resto -= l;
      }
    }
    for (const v of this.mapa.verdes) {
      if (v.t !== 'pasto') continue;
      let xa = Infinity, xb = -Infinity, za = Infinity, zb = -Infinity;
      for (let i = 0; i < v.p.length; i += 2) { xa = Math.min(xa, v.p[i]); xb = Math.max(xb, v.p[i]); za = Math.min(za, v.p[i + 1]); zb = Math.max(zb, v.p[i + 1]); }
      const n = Math.min(190, ((xb - xa) * (zb - za)) / 48);
      for (let i = 0; i < n; i++) {
        const x = entre(r, xa, xb), z = entre(r, za, zb), q = r();
        if (!(this.en(x, z) & VERDE) || this.en(x, z) & CALLE) continue;
        if (q < 0.7) poner(r() < 0.4 ? 'lapacho' : 'arbol', x, z, r() * 6.28, 0.4);
        else if (q < 0.92) poner('banco', x, z, r() * 6.28, 0.5);
        else poner('farol', x, z, r() * 6.28, 0.25);
      }
    }
  }
  private ubicarSaqueables() {
    const usados = new Set<string>();
    const sumar = (tipo: string, x: number, z: number) => {
      const p = this.libreCerca(x, z), c = `${Math.round(p.x / 3)},${Math.round(p.z / 3)}`;
      if (usados.has(c)) return; usados.add(c);
      this.saqueables.push({ id: this.saqueables.length, tipo, x: p.x, z: p.z });
    };
    for (const l of this.mapa.lugares) if (l.t !== 'referencia') sumar(l.t, l.x, l.z);
    for (const a of this.adornos) if (a.t === 'auto' || a.t === 'tacho') sumar(a.t, a.x, a.z);
  }
}
