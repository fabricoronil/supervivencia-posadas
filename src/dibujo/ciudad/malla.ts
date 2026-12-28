/** Piezas para levantar la ciudad: mallas por zona y paredes con volumen. */
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { PLANTA } from '../corte';
import type { Escena } from '../escena';
import type { RGB } from './ajustes';

export const TROZO = 90;   // la ciudad se corta en cuadrados para dibujar solo lo que se ve
export type UV = readonly [u0: number, v0: number, u1: number, v1: number];

/**
 * El edificio que se está levantando. Mientras "id" no sea 0, cada pieza queda anotada para que pueda bajar entero
 * a planta baja cuando tapa al personaje (ver ../corte.ts). Lo que nace cerca del borde de arriba baja con el techo.
 */
/** `seccion`: lo que se dibuja solo cuando el edificio está cortado a la cintura. */
export const obra = { id: 0, alto: 0, muro: false, seccion: false };
const clase = (abajo: number, arriba: number) => (obra.seccion ? 3 : abajo >= obra.alto - 0.95 ? 1 : !obra.muro && abajo > 3.15 && arriba > PLANTA ? 2 : 0);

export class Malla {
  p: number[] = []; n: number[] = []; u: number[] = []; c: number[] = []; i: number[] = []; k: number[] = [];
  punto(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number, c: readonly number[] = [1, 1, 1]) { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.u.push(u, v); this.c.push(c[0], c[1], c[2], c[3] ?? 1); if (obra.id) this.k.push(obra.id * 4 + clase(y, y)); return this.p.length / 3 - 1; }
  /** Cuatro puntos en ronda. La normal es la misma para todos. */
  cuadro(q: readonly (readonly number[])[], n: readonly number[], uv: UV, c: readonly number[], arriba: readonly number[] = c) {
    const [u0, v0, u1, v1] = uv;
    const a = this.punto(q[0][0], q[0][1], q[0][2], n[0], n[1], n[2], u0, v0, c), b = this.punto(q[1][0], q[1][1], q[1][2], n[0], n[1], n[2], u1, v0, c);
    const d = this.punto(q[2][0], q[2][1], q[2][2], n[0], n[1], n[2], u1, v1, arriba), e = this.punto(q[3][0], q[3][1], q[3][2], n[0], n[1], n[2], u0, v1, arriba);
    if (obra.id) { const y = q.map((p) => p[1]), v = obra.id * 4 + clase(Math.min(...y), Math.max(...y)); this.k.splice(-4, 4, v, v, v, v); }
    this.i.push(a, d, b, a, e, d);
  }
  crear(nombre: string, m: StandardMaterial, e: Escena, sombra = false) {
    const q = new Mesh(nombre, e.escena), d = new VertexData(); 
    // números compactos: las listas comunes de JavaScript ocupan más del doble
    d.positions = new Float32Array(this.p); d.normals = new Float32Array(this.n); d.uvs = new Float32Array(this.u); d.colors = new Float32Array(this.c); d.indices = new Uint32Array(this.i); d.applyToMesh(q); if (this.k.length) { q.setVerticesData('corteDato', new Float32Array(this.k), false, 1); this.k = []; } this.p = []; this.n = []; this.u = []; this.c = []; this.i = [];
    q.material = m; q.hasVertexAlpha = false; q.receiveShadows = true; q.freezeWorldMatrix(); q.isPickable = false; e.fija(q, sombra); return q;
  }
}
/**
 * Otra malla con la misma forma y el mismo material. `clone` de Babylon copia además un montón de datos que acá no
 * se usan: con cientos de copias eran casi dos segundos de carga.
 */
export function copiar(base: Mesh, nombre: string, e: Escena) {
  if (base.subMeshes.length > 1) {
    const c = base.clone(nombre, null)!;
    c.makeGeometryUnique();
    return c;
  }
  const q = new Mesh(nombre, e.escena);
  let d = formas.get(base);
  if (!d) formas.set(base, (d = VertexData.ExtractFromMesh(base)));
  d.applyToMesh(q);
  q.material = base.material;
  q.hasVertexAlpha = base.hasVertexAlpha;
  q.useVertexColors = base.useVertexColors;
  return q;
}
const formas = new WeakMap<Mesh, VertexData>();
export class Trozos {
  private m = new Map<string, Malla>();
  en(x: number, z: number) { const k = `${Math.floor(x / TROZO)},${Math.floor(z / TROZO)}`; let q = this.m.get(k); if (!q) this.m.set(k, (q = new Malla())); return q; }
  crear(n: string, mat: StandardMaterial, e: Escena, sombra = false) { return [...this.m].filter(([, q]) => q.i.length).map(([k, q]) => q.crear(`${n} ${k}`, mat, e, sombra)); }
}

/**
 * Un lado de un edificio. Las medidas van en metros: "s" a lo largo (de izquierda a derecha mirándolo de afuera),
 * "y" hacia arriba y "o" hacia afuera de la pared.
 */
export class Lado {
  constructor(readonly ax: number, readonly az: number, readonly ux: number, readonly uz: number, readonly largo: number) {}
  static entre(ax: number, az: number, bx: number, bz: number) { const l = Math.hypot(bx - ax, bz - az); return new Lado(ax, az, (bx - ax) / l, (bz - az) / l, l); }
  get nx() { return this.uz; } get nz() { return -this.ux; }
  p(s: number, y: number, o = 0): [number, number, number] { return [this.ax + this.ux * s + this.nx * o, y, this.az + this.uz * s + this.nz * o]; }
  plancha(m: Malla, s0: number, s1: number, y0: number, y1: number, o: number, uv: UV, c: readonly number[], arriba = c) {
    m.cuadro([this.p(s0, y0, o), this.p(s1, y0, o), this.p(s1, y1, o), this.p(s0, y1, o)], [this.nx, 0, this.nz], uv, c, arriba);
  }
  /** Pared con textura en metros. */
  pared(m: Malla, s0: number, s1: number, y0: number, y1: number, metros: number, c: RGB, arriba: RGB = c, o = 0) { obra.muro = true; this.plancha(m, s0, s1, y0, y1, o, [s0 / metros, y0 / metros, s1 / metros, y1 / metros], c, arriba); obra.muro = false; }
  /** Caja que sobresale de la pared: losas, cornisas, marquesinas, marcos. */
  caja(m: Malla, s0: number, s1: number, y0: number, y1: number, o0: number, o1: number, uv: UV, c: RGB) {
    this.plancha(m, s0, s1, y0, y1, o1, uv, c);
    m.cuadro([this.p(s0, y1, o1), this.p(s1, y1, o1), this.p(s1, y1, o0), this.p(s0, y1, o0)], [0, 1, 0], uv, c);
    if (y0 > 0.3) m.cuadro([this.p(s0, y0, o0), this.p(s1, y0, o0), this.p(s1, y0, o1), this.p(s0, y0, o1)], [0, -1, 0], uv, c);
    this.canto(m, s0, y0, y1, o0, o1, uv, c, -1); this.canto(m, s1, y0, y1, o0, o1, uv, c, 1);
  }
  /** Plancha perpendicular a la pared (el costado de un balcón, por ejemplo). */
  canto(m: Malla, s: number, y0: number, y1: number, o0: number, o1: number, uv: UV, c: readonly number[], hacia: number) {
    m.cuadro([this.p(s, y0, o0), this.p(s, y0, o1), this.p(s, y1, o1), this.p(s, y1, o0)], [this.ux * hacia, 0, this.uz * hacia], uv, c);
  }
}
