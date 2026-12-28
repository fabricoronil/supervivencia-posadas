/** El piso que no es calle: tierra colorada, pasto, arena y las matas. */
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { StandardMaterial as Material } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import earcut from 'earcut';
import { crearAzar, entre } from '../reglas/azar';
import { CALLE, SOLIDO, type Ciudad } from '../reglas/ciudad';
import { VEREDA_ANCHO, type RGB } from './ciudad/ajustes';
import { Malla, TROZO, Trozos } from './ciudad/malla';
import { ruido } from './ciudad/ruido';
import type { Escena } from './escena';

type Fabrica = (nombre: string, tex: string | null, metros: number, relieve?: boolean) => StandardMaterial;
type Siembra = (base: Mesh, lista: Matrix[], sombra?: boolean) => void;

const PASO = 5;   // cada cuánto cambia el tono del piso
const DE_AUTOS = new Set(['primary', 'secondary', 'tertiary', 'residential', 'service', 'secondary_link']);
const manchas = ruido(31), detalle = ruido(57), secos = ruido(77), pelado = ruido(91);
/** Más claro u oscuro y más verde o amarillo según el lugar: así no se nota que la textura se repite. */
function tono(x: number, z: number, seco: number): number[] {
  const k = 1 + (manchas(x / 26, z / 26) - 0.5) * 0.34 + (detalle(x / 9, z / 9) - 0.5) * 0.16;
  const s = Math.max(0, secos(x / 19, z / 19) - 0.45) * seco;
  return [k * (1 + s * 0.9), k * (1 + s * 0.35), k * (1 - s * 0.25)];
}
const yuyal = (x: number, z: number) => manchas(x / 23 + 40, z / 23) * 0.65 + detalle(x / 7, z / 7 + 40) * 0.35;

export function armarSuelo(e: Escena, ciudad: Ciudad, material: Fabrica, sembrar: Siembra) {
  const { mapa } = ciudad, [x0, z0, x1, z1] = mapa.limites, B = 60;
  const tierra = material('tierra', 'tierra', 5, true), pasto = material('pasto', 'pasto', 4), arena = material('arena', 'arena', 4);
  const yuyos = material('yuyos', 'pasto', 4), gastado = material('gastado', 'tierra', 5);
  yuyos.zOffset = -0.5;
  const T = new Trozos(), Y = new Trozos();
  for (let X = Math.floor((x0 - B) / TROZO) * TROZO; X < x1 + B; X += TROZO) for (let Z = Math.floor((z0 - B) / TROZO) * TROZO; Z < z1 + B; Z += TROZO) {
    cuadricula(T.en(X + 1, Z + 1), X, Z, 0, (x, z) => tono(x, z, 0));
    cuadricula(Y.en(X + 1, Z + 1), X, Z, 0.02, (x, z) => [...tono(x, z, 0.9), Math.max(0, Math.min(1, (yuyal(x, z) - 0.56) * 7))]);
  }
  T.crear('tierra', tierra, e); conTransparencia(Y.crear('manchon', yuyos, e), 1);
  const P = new Trozos(), R = new Trozos(), G = new Trozos();
  for (const v of mapa.verdes) {
    let sx = 0, sz = 0; for (let i = 0; i < v.p.length; i += 2) { sx += v.p[i]; sz += v.p[i + 1]; }
    const cx = (sx * 2) / v.p.length, cz = (sz * 2) / v.p.length;
    if (v.t === 'arena') { poligono(R.en(cx, cz), v.p, 0.045, (x, z) => tono(x, z, 0)); continue; }
    poligono(P.en(cx, cz), v.p, 0.045, (x, z) => tono(x, z, 0.8));
    // donde se camina mucho, el pasto se gasta y asoma la tierra colorada
    poligono(G.en(cx, cz), v.p, 0.047, (x, z) => [...tono(x, z, 0), Math.max(0, Math.min(0.92, (pelado(x / 8, z / 8) - 0.68) * 6))]);
  }
  P.crear('pasto', pasto, e); R.crear('arena', arena, e); conTransparencia(G.crear('gastado', gastado, e), 2);
  matas(e, ciudad, sembrar);
}

function conTransparencia(lista: Mesh[], orden: number) { for (const q of lista) { q.hasVertexAlpha = true; q.alphaIndex = orden; } }

function cuadricula(m: Malla, X: number, Z: number, y: number, color: (x: number, z: number) => number[]) {
  const n = TROZO / PASO, base = m.p.length / 3;
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
    const x = X + i * PASO, z = Z + j * PASO;
    m.punto(x, y, z, 0, 1, 0, x, z, color(x, z));
    if (i < n && j < n) { const b = base + j * (n + 1) + i; m.i.push(b, b + 1, b + n + 2, b, b + n + 2, b + n + 1); }
  }
}
/** Un contorno cualquiera, partido en triángulos chicos para que el tono pueda cambiar adentro. */
function poligono(m: Malla, p: number[], y: number, color: (x: number, z: number) => number[]) {
  const t = earcut(p), pila: number[][] = [];
  for (let i = 0; i < t.length; i += 3) pila.push([t[i], t[i + 1], t[i + 2]].flatMap((k) => [p[k * 2], p[k * 2 + 1]]));
  while (pila.length) {
    const q = pila.pop()!;
    let largo = 0, lado = 0;
    for (let k = 0; k < 3; k++) { const s = (k + 1) % 3, d = Math.hypot(q[s * 2] - q[k * 2], q[s * 2 + 1] - q[k * 2 + 1]); if (d > largo) { largo = d; lado = k; } }
    if (largo > PASO * 1.4) {
      const a = lado, b = (lado + 1) % 3, c = (lado + 2) % 3;
      const A = [q[a * 2], q[a * 2 + 1]], Bb = [q[b * 2], q[b * 2 + 1]], C = [q[c * 2], q[c * 2 + 1]], M = [(A[0] + Bb[0]) / 2, (A[1] + Bb[1]) / 2];
      pila.push([...A, ...M, ...C], [...M, ...Bb, ...C]);
      continue;
    }
    const v = [0, 1, 2].map((k) => m.punto(q[k * 2], y, q[k * 2 + 1], 0, 1, 0, q[k * 2], q[k * 2 + 1], color(q[k * 2], q[k * 2 + 1])));
    const giro = (q[2] - q[0]) * (q[5] - q[1]) - (q[3] - q[1]) * (q[4] - q[0]);
    if (giro > 0) m.i.push(v[0], v[1], v[2]); else m.i.push(v[0], v[2], v[1]);
  }
}

/** Un manojo de hojas finas, sin textura: se ve igual de bien de cerca y cuesta poco. */
function manojo(nombre: string, e: Escena, mat: StandardMaterial, pie: RGB, punta: RGB, semilla: number) {
  const r = crearAzar(semilla), d = new VertexData(), p: number[] = [], n: number[] = [], c: number[] = [], i: number[] = [];
  for (let k = 0; k < 11; k++) {
    const a = r() * 6.28, lejos = r() * 0.14, x = Math.cos(a) * lejos, z = Math.sin(a) * lejos;
    const alto = entre(r, 0.24, 0.52), abre = entre(r, 0.08, 0.28), ancho = entre(r, 0.028, 0.046), k0 = entre(r, 0.85, 1.15);
    p.push(x - Math.sin(a) * ancho, 0, z + Math.cos(a) * ancho, x + Math.sin(a) * ancho, 0, z - Math.cos(a) * ancho, x + Math.cos(a) * abre, alto, z + Math.sin(a) * abre);
    for (const col of [pie, pie, punta]) { n.push(0, 1, 0); c.push(col[0] * k0, col[1] * k0, col[2] * k0, 1); }
    i.push(k * 3, k * 3 + 1, k * 3 + 2);
  }
  d.positions = p; d.normals = n; d.colors = c; d.indices = i;
  const q = new Mesh(nombre, e.escena); d.applyToMesh(q); q.material = mat; q.hasVertexAlpha = false; return q;
}

function matas(e: Escena, ciudad: Ciudad, sembrar: Siembra) {
  const { mapa } = ciudad, r = crearAzar(1933), liviano = matchMedia('(pointer: coarse)').matches ? 1.45 : 1;
  const mat = new Material('matas', e.escena); mat.specularColor = new Color3(0, 0, 0); mat.backFaceCulling = false; mat.maxSimultaneousLights = 5;
  const libre = fueraDeCalles(ciudad);
  const verdes: Matrix[] = [], pajas: Matrix[] = [];
  const poner = (l: Matrix[], x: number, z: number, s: number) => l.push(Matrix.Compose(new Vector3(s, s * entre(r, 0.8, 1.25), s), Quaternion.RotationAxis(Vector3.Up(), r() * 6.28), new Vector3(x, 0.035, z)));
  for (const v of mapa.verdes) {
    if (v.t === 'arena') continue;
    let xa = Infinity, xb = -Infinity, za = Infinity, zb = -Infinity;
    for (let i = 0; i < v.p.length; i += 2) { xa = Math.min(xa, v.p[i]); xb = Math.max(xb, v.p[i]); za = Math.min(za, v.p[i + 1]); zb = Math.max(zb, v.p[i + 1]); }
    const P = 0.95 * liviano;   // se siembra para el nivel más alto; en los demás se dibuja una parte
    for (let X = xa; X < xb; X += P) for (let Z = za; Z < zb; Z += P) {
      const x = X + r() * P, z = Z + r() * P;
      if (detalle(x / 4, z / 4) < 0.5 || pelado(x / 8, z / 8) > 0.66 || !adentro(v.p, x, z) || !libre(x, z)) continue;
      poner(secos(x / 19, z / 19) > 0.62 ? pajas : verdes, x, z, entre(r, 0.7, 1.3));
    }
  }
  // yuyos en los baldíos, donde la tierra ya tiene manchones verdes
  const [x0, z0, x1, z1] = mapa.limites, P = 3.4 * liviano;
  for (let X = x0; X < x1; X += P) for (let Z = z0; Z < z1; Z += P) {
    const x = X + r() * P, z = Z + r() * P;
    if (yuyal(x, z) < 0.6 || !libre(x, z) || mapa.verdes.some((v) => adentro(v.p, x, z))) continue;
    poner(r() < 0.35 ? pajas : verdes, x, z, entre(r, 0.8, 1.5));
  }
  sembrar(manojo('mata', e, mat, [0.22, 0.32, 0.1], [0.62, 0.76, 0.3], 5), verdes, false);
  sembrar(manojo('paja', e, mat, [0.42, 0.34, 0.15], [0.8, 0.7, 0.38], 9), pajas, false);
}

function adentro(p: number[], x: number, z: number) {
  let d = false;
  for (let i = 0; i < p.length; i += 2) {
    const bx = p[(i + 2) % p.length], bz = p[(i + 3) % p.length];
    if (p[i + 1] > z !== bz > z && x < p[i] + ((z - p[i + 1]) / (bz - p[i + 1])) * (bx - p[i])) d = !d;
  }
  return d;
}
/** Dice si un punto queda lejos de calzadas, veredas, caminos y edificios. */
function fueraDeCalles(ciudad: Ciudad) {
  const G = 24, grilla = new Map<string, number[][]>();
  for (const c of ciudad.mapa.calles) {
    const margen = c.a / 2 + (DE_AUTOS.has(c.t) && c.t !== 'service' ? VEREDA_ANCHO + 0.2 : c.t === 'service' ? 1.2 : 0.3);
    for (let k = 0; k + 3 < c.p.length; k += 2) {
      const [ax, az, bx, bz] = c.p.slice(k, k + 4), s = [ax, az, bx, bz, margen];
      for (let i = Math.floor((Math.min(ax, bx) - margen) / G); i <= Math.floor((Math.max(ax, bx) + margen) / G); i++)
        for (let j = Math.floor((Math.min(az, bz) - margen) / G); j <= Math.floor((Math.max(az, bz) + margen) / G); j++) { const q = `${i},${j}`; (grilla.get(q) ?? grilla.set(q, []).get(q)!).push(s); }
    }
  }
  return (x: number, z: number) => !(ciudad.en(x, z) & (CALLE | SOLIDO)) && ciudad.paseos.libre(x, z) && !ciudad.paseos.enVereda(x, z) && !grilla.get(`${Math.floor(x / G)},${Math.floor(z / G)}`)?.some(([ax, az, bx, bz, m]) => {
    const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    return Math.hypot(x - ax - dx * t, z - az - dz * t) < m;
  });
}
