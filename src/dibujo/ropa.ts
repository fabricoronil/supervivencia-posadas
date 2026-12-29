// Variedad sin modelos nuevos: ropa de otro color, manchas y accesorios pegados al mismo cuerpo (no suma dibujos por cuadro).
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Matrix } from '@babylonjs/core/Maths/math.vector';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { CreateBoxVertexData } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreateSphereVertexData } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { CreateCylinderVertexData } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';

export type Tono = [number, number, number];
export interface Estilo { remera?: Tono; pantalon?: Tono; tierra?: number; sangre?: number; gorra?: Tono; sombrero?: Tono; mochila?: Tono; calzado?: Tono; /** chaleco: los brazos quedan como estaban */ sinMangas?: boolean; /** mochila grande */ grande?: boolean }

const TIERRA: Tono = [158, 66, 34], SANGRE: Tono = [88, 8, 8];
/** Partes del cuerpo según el hueso que manda en cada vértice. */
const PARTE: [RegExp, number][] = [[/Head|Neck|Hand/, 1], [/Spine|Clavicle/, 2], [/UpperArm|Forearm/, 6], [/Pelvis|Thigh/, 3], [/Calf/, 4], [/Foot|Toe/, 5]];

/** El hueso que más pesa en cada vértice. */
function huesos(m: Mesh) {
  const idx = m.getVerticesData(VertexBuffer.MatricesIndicesKind)!, pes = m.getVerticesData(VertexBuffer.MatricesWeightsKind)!;
  return Array.from({ length: idx.length / 4 }, (_, v) => { let k = 0; for (let i = 1; i < 4; i++) if (pes[v * 4 + i] > pes[v * 4 + k]) k = i; return idx[v * 4 + k]; });
}

export async function pintar(m: Mesh, mat: StandardMaterial, e: Estilo, semilla: number) {
  const t = mat.diffuseTexture!, { width: W, height: H } = t.getSize();
  const px = new Uint8ClampedArray(((await t.readPixels()) as Uint8Array).buffer.slice(0) as ArrayBuffer);
  const terminar = () => {
    // un rinconcito blanco: de ahí toman el color los accesorios
    for (let y = 0; y < 6; y++) px.fill(255, y * W * 4, (y * W + 6) * 4);
    const nueva = new RawTexture(new Uint8Array(px.buffer), W, H, 5 /* RGBA */, t.getScene()!, true, false, Texture.TRILINEAR_SAMPLINGMODE);
    nueva.hasAlpha = t.hasAlpha; nueva.wrapU = t.wrapU; nueva.wrapV = t.wrapV; nueva.coordinatesIndex = t.coordinatesIndex;
    mat.diffuseTexture = nueva;
  };
  if (!e.remera && !e.pantalon && !e.tierra && !e.sangre && !e.calzado) return terminar();
  // mapa de partes, dibujando los triángulos sobre la textura
  const lienzo = new OffscreenCanvas(W, H), c = lienzo.getContext('2d', { willReadFrequently: true })!;
  const uv = m.getVerticesData(VertexBuffer.UVKind)!, ind = m.getIndices()!, h = huesos(m), nombres = m.skeleton!.bones.map((b) => b.name);
  const parte = h.map((i) => PARTE.find(([r]) => r.test(nombres[i] ?? ''))?.[1] ?? 0);
  for (let i = 0; i < ind.length; i += 3) {
    const v = [ind[i], ind[i + 1], ind[i + 2]], p = parte[v[0]] === parte[v[1]] ? parte[v[0]] : parte[v[2]];
    c.fillStyle = c.strokeStyle = `rgb(${p * 40},0,0)`; c.lineWidth = 2; c.beginPath();
    v.forEach((q, k) => c[k ? 'lineTo' : 'moveTo'](uv[q * 2] * W, uv[q * 2 + 1] * H)); c.closePath(); c.fill(); c.stroke();
  }
  const mapa = c.getImageData(0, 0, W, H).data, parteDe = (i: number) => Math.round(mapa[i] / 40);
  // el color de la piel (cara y manos) para no teñirla en los brazos o las piernas descubiertas
  const piel = [0, 0, 0]; let np = 0;
  for (let i = 0; i < px.length; i += 4) if (parteDe(i) === 1 && px[i] + px[i + 1] + px[i + 2] > 240) { piel[0] += px[i]; piel[1] += px[i + 1]; piel[2] += px[i + 2]; np++; }
  const sp = piel[0] + piel[1] + piel[2] || 1, pr = piel[0] / sp, pg = piel[1] / sp;
  const esPiel = (i: number) => { const s = px[i] + px[i + 1] + px[i + 2] || 1; return np > 0 && s > 150 && Math.abs(px[i] / s - pr) < 0.035 && Math.abs(px[i + 1] / s - pg) < 0.028; };
  const conMangas = (p: number) => (p === 6 && !e.sinMangas ? 2 : p);   // mangas y torso son una sola prenda, menos en el chaleco
  const rojo = [0, 0, 0, 0, 0, 0, 0], verde = [0, 0, 0, 0, 0, 0, 0], medio = [0, 0, 0, 0, 0, 0, 0], cuantos = [0, 0, 0, 0, 0, 0, 0], luz = (i: number) => px[i] * 0.3 + px[i + 1] * 0.59 + px[i + 2] * 0.11;
  for (let i = 0; i < px.length; i += 4) { const p = conMangas(parteDe(i)); medio[p] += luz(i); rojo[p] += px[i]; verde[p] += px[i + 1]; cuantos[p]++; }
  const esSangre = (i: number, p: number) => rojo[p] < verde[p] * 1.6 && px[i] > px[i + 1] * 2 && px[i] > px[i + 2] * 1.8;
  let s = semilla * 7919 + 17; const azar = () => ((s = (s * 48271) % 2147483647) / 2147483647);
  const ruido = Array.from({ length: 33 * 33 }, azar), grano = (x: number, y: number) => { const u = (x * 32) / W, v = (y * 32) / H, a = u | 0, b = v | 0, fu = u - a, fv = v - b, n = (i: number, j: number) => ruido[j * 33 + i]; return (n(a, b) * (1 - fu) + n(a + 1, b) * fu) * (1 - fv) + (n(a, b + 1) * (1 - fu) + n(a + 1, b + 1) * fu) * fv; };
  for (let i = 0; i < px.length; i += 4) {
    const p = conMangas(parteDe(i)); if (p < 2 || p === 6) continue;
    const x = (i / 4) % W, y = (i / 4 / W) | 0, tono = p === 2 ? e.remera : p < 5 ? e.pantalon : e.calzado;
    if (tono && !esPiel(i) && !esSangre(i, p)) { const k = Math.min(1.6, luz(i) / Math.max(25, medio[p] / cuantos[p])); px[i] = tono[0] * k * 0.85; px[i + 1] = tono[1] * k * 0.85; px[i + 2] = tono[2] * k * 0.85; }
    // tierra colorada en los zapatos y las botamangas
    if (e.tierra && p >= 4) { const a = e.tierra * (p === 5 ? 0.3 : 0.4 * grano(x, y) ** 2); for (let k = 0; k < 3; k++) px[i + k] += (TIERRA[k] - px[i + k]) * a; }
  }
  // salpicaduras
  for (let n = 0; n < (e.sangre ?? 0); n++) {
    let x = 0, y = 0; for (let k = 0; k < 60; k++) { x = (azar() * W) | 0; y = (azar() * H) | 0; const p = conMangas(parteDe((y * W + x) * 4)); if (p === 2 || p === 3) break; }
    for (let g = 0; g < 10; g++) {
      const gx = x + (azar() - 0.5) * W * 0.06, gy = y + (azar() - 0.5) * H * 0.08, r = (azar() ** 2) * W * 0.008 + 1;
      for (let j = Math.max(0, (gy - r) | 0); j < Math.min(H, gy + r); j++) for (let q = Math.max(0, (gx - r) | 0); q < Math.min(W, gx + r); q++) {
        const i = (j * W + q) * 4; if ((q - gx) ** 2 + (j - gy) ** 2 < r * r && parteDe(i) > 1) for (let k = 0; k < 3; k++) px[i + k] += (SANGRE[k] - px[i + k]) * 0.8;
      }
    }
  }
  terminar();
}

/** Suma gorra, sombrero o mochila a la misma malla, pegados al hueso que corresponde. */
export function accesorios(m: Mesh, e: Estilo) {
  if (!e.gorra && !e.sombrero && !e.mochila) return;
  const pos = m.getVerticesData(VertexBuffer.PositionKind)!, h = huesos(m), huesosM = m.skeleton!.bones;
  const caja = (r: RegExp) => {
    const min = [1e9, 1e9, 1e9], max = [-1e9, -1e9, -1e9];
    for (let v = 0; v < h.length; v++) if (r.test(huesosM[h[v]]?.name ?? '')) for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k], pos[v * 3 + k]); max[k] = Math.max(max[k], pos[v * 3 + k]); }
    return { c: min.map((v, k) => (v + max[k]) / 2), t: min.map((v, k) => max[k] - v), min, max };
  };
  const mayor = (d: number[]) => { let k = 0; for (let i = 1; i < 3; i++) if (Math.abs(d[i]) > Math.abs(d[k])) k = i; return [k, Math.sign(d[k]) || 1]; };
  const cabeza = caja(/Head/), pecho = caja(/Spine2|Spine1|Clavicle/), pie = caja(/Foot/), dedos = caja(/Toe/), cadera = caja(/Pelvis|Thigh/);
  const [arriba, sa] = mayor(cabeza.c.map((v, k) => v - cadera.c[k])), [frente, sf] = mayor(dedos.c.map((v, k) => (k === arriba ? 0 : v - pie.c[k]))), lado = 3 - arriba - frente;
  const pon = (v: number[], eje: number) => [0, 1, 2].map((k) => (k === eje ? v : [0, 0, 0])[k]);
  const extra: { d: VertexData; hueso: number; color: Tono }[] = [];
  /** Las medidas van en ejes del cuerpo: ancho, alto, hondo; el lugar: lado, altura, adelante. */
  const sumar = (crear: (o: { ancho: number; alto: number; hondo: number }) => VertexData, hueso: string, color: Tono, lugar: number[], medida: number[]) => {
    const d = crear({ ancho: 1, alto: 1, hondo: 1 }), ejes = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    ejes[0][lado] = medida[0]; ejes[1][arriba] = medida[1] * sa; ejes[2][frente] = medida[2] * sf;
    const p = [0, 0, 0]; p[lado] = lugar[0]; p[arriba] = lugar[1]; p[frente] = lugar[2];
    d.transform(Matrix.FromValues(...(ejes[0] as Tono), 0, ...(ejes[1] as Tono), 0, ...(ejes[2] as Tono), 0, ...(p as Tono), 1));
    d.normals = new Float32Array(d.positions!.length); VertexData.ComputeNormals(d.positions, d.indices, d.normals);   // al estirar la pieza cambian
    extra.push({ d, hueso: huesosM.findIndex((b) => b.name === hueso || b.name.endsWith(' ' + hueso)), color });
  };
  const bola = () => CreateSphereVertexData({ diameter: 1, segments: 6 }),
    bulto = () => { const d = bola(); d.positions = d.positions!.map((v) => Math.sign(v) * Math.abs(v * 2) ** 0.45 / 2); return d; }, /* caja de puntas redondeadas */ cubo = () => CreateBoxVertexData({ size: 1 }), tubo = () => CreateCylinderVertexData({ diameter: 1, height: 1, tessellation: 12 });
  const corona = sa > 0 ? cabeza.max[arriba] : cabeza.min[arriba], alto = cabeza.t[arriba], ancho = cabeza.t[lado], hondo = cabeza.t[frente], cx = cabeza.c[lado], cz = cabeza.c[frente];
  if (e.gorra) {
    sumar(bola, 'Head', e.gorra, [cx, corona - sa * alto * 0.09, cz - sf * hondo * 0.06], [ancho * 1.02, alto * 0.34, hondo * 0.96]);
    sumar(cubo, 'Head', e.gorra, [cx, corona - sa * alto * 0.12, cz + sf * hondo * 0.48], [ancho * 0.66, alto * 0.04, hondo * 0.36]);
  }
  if (e.sombrero) {
    sumar(tubo, 'Head', e.sombrero, [cx, corona - sa * alto * 0.2, cz], [ancho * 1.75, alto * 0.05, hondo * 1.6]);
    sumar(tubo, 'Head', e.sombrero, [cx, corona - sa * alto * 0.02, cz], [ancho * 1.12, alto * 0.36, hondo * 1.05]);
    sumar(tubo, 'Head', [70, 40, 25], [cx, corona - sa * alto * 0.13, cz], [ancho * 1.16, alto * 0.09, hondo * 1.09]);
  }
  if (e.mochila) {
    const k = e.grande === false ? 0.74 : 1, espalda = sf > 0 ? pecho.min[frente] : pecho.max[frente], g = pecho.t[frente] * k, a = pecho.t[lado] * 0.62 * k, al = Math.abs(cabeza.c[arriba] - cadera.c[arriba]) * 0.42 * k, y = pecho.c[arriba] - sa * al * 0.1;
    sumar(bulto, 'Spine2', e.mochila, [pecho.c[lado], y, espalda - sf * g * 0.2], [a, al, g * 0.6]);
    sumar(bulto, 'Spine2', e.mochila.map((v) => v * 0.7) as Tono, [pecho.c[lado], y - sa * al * 0.2, espalda - sf * g * 0.56], [a * 0.72, al * 0.45, g * 0.2]);
    // las tiras, por adelante de los hombros
    const adelante = sf > 0 ? pecho.max[frente] : pecho.min[frente], tira = e.mochila.map((v) => v * 0.55) as Tono;
    for (const l of [-1, 1]) sumar(bulto, 'Spine2', tira, [pecho.c[lado] + l * pecho.t[lado] * 0.2, pecho.c[arriba] - sa * (al / k) * 0.22, adelante - sf * pecho.t[frente] * 0.13], [pecho.t[lado] * 0.075, (al / k) * 0.62, pecho.t[frente] * 0.16]);
    sumar(tubo, 'Spine2', [96, 108, 74], [pecho.c[lado], y + sa * al * 0.6, espalda - sf * g * 0.22], [a * 1.1, al * 0.2, g * 0.45]);
  }
  const clases = [VertexBuffer.PositionKind, VertexBuffer.NormalKind, VertexBuffer.UVKind, VertexBuffer.MatricesIndicesKind, VertexBuffer.MatricesWeightsKind];
  const datos = clases.map((k) => Array.from(m.getVerticesData(k)!)), ind = Array.from(m.getIndices()!);
  const colores: number[] = new Array((datos[0].length / 3) * 4).fill(1);
  for (const { d, hueso, color } of extra) {
    const base = datos[0].length / 3, n = d.positions!.length / 3;
    datos[0].push(...d.positions!); datos[1].push(...d.normals!);
    for (let v = 0; v < n; v++) { datos[2].push(0.001 + d.uvs![v * 2] * 0.003, 0.001 + d.uvs![v * 2 + 1] * 0.003); datos[3].push(hueso, 0, 0, 0); datos[4].push(1, 0, 0, 0); colores.push(color[0] / 255, color[1] / 255, color[2] / 255, 1); }
    ind.push(...Array.from(d.indices!, (i) => i + base));
  }
  clases.forEach((k, i) => m.setVerticesData(k, datos[i])); m.setVerticesData(VertexBuffer.ColorKind, colores); m.setIndices(ind);
  // las tangentes viejas no alcanzan para los vértices nuevos
  if (m.isVerticesDataPresent(VertexBuffer.TangentKind)) m.removeVerticesData(VertexBuffer.TangentKind);
  m.useVertexColors = true; m.hasVertexAlpha = false;
}

/** Deja la malla (con su propio material) vestida según el estilo. */
export async function vestir(m: Mesh, e: Estilo, semilla: number) {
  await pintar(m, m.material as StandardMaterial, e, semilla);
  accesorios(m, e);
}

/** La ropa de cada zombi: cada modelo sale de dos maneras. */
export const ROPA_ZOMBI: Estilo[][] = [
  [{ tierra: 1, sangre: 1 }, { remera: [52, 92, 60], pantalon: [70, 86, 118], tierra: 1, sangre: 3, gorra: [128, 122, 104] }],
  [{ tierra: 1 }, { remera: [190, 145, 62], pantalon: [74, 62, 50], tierra: 1, sangre: 3, sombrero: [180, 146, 88] }],
  [{ tierra: 1, sangre: 2 }, { remera: [132, 54, 108], pantalon: [46, 46, 52], tierra: 1, sangre: 3, mochila: [60, 82, 128] }],
  [{ tierra: 1 }, { remera: [52, 128, 132], pantalon: [128, 110, 80], tierra: 1, sangre: 3, gorra: [150, 40, 36] }],
  [{ tierra: 1, sangre: 2 }, { remera: [200, 196, 186], pantalon: [70, 90, 64], tierra: 1, sangre: 4, sombrero: [120, 92, 60] }],
  [{ tierra: 1, sangre: 1 }, { remera: [176, 88, 48], pantalon: [44, 62, 100], tierra: 1, sangre: 3, mochila: [86, 92, 52] }],
  [{ tierra: 1, sangre: 1 }, { tierra: 1, sangre: 5 }],
];
/** Lo que un jugador tiene puesto ("remera:c0ffee,gorra:112233"), para pintarlo sobre su personaje. */
export function estiloDe(w: string): Estilo {
  const e: Estilo = {};
  for (const q of w.split(',')) {
    const [o, hex] = q.split(':'), n = parseInt(hex, 16), t: Tono = [n >> 16, (n >> 8) & 255, n & 255];
    if (['remera', 'camisa', 'campera', 'chaleco'].includes(o)) { e.remera = t; e.sinMangas = o === 'chaleco'; }
    else if (o === 'pantalon') e.pantalon = t;
    else if (o === 'zapatillas' || o === 'borcegos') e.calzado = t;
    else if (o === 'gorra') e.gorra = t;
    else if (o === 'sombrero') e.sombrero = t;
    else if (o === 'sangre') e.sangre = hex === '2' ? 26 : 9;
    else if (o === 'mochilon' || o === 'mochilita') { e.mochila = t; e.grande = o === 'mochilon'; }
  }
  return e;
}
