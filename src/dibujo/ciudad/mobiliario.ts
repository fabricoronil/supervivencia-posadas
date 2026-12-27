/** Lo que hay en la vereda y en la calle: autos, semáforos, carteles de calles, postes y cables, bolardos. */
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { Adorno, Ciudad } from '../../reglas/ciudad';
import { CorteDeVista } from '../corte';
import type { Escena } from '../escena';
import { lienzo } from '../pintura';
import { AUTOS, claro, type RGB } from './ajustes';
import { Lado, Malla, Trozos, type UV } from './malla';

type Sembrar = (base: Mesh, lista: Matrix[], sombra?: boolean) => void;
const LISO: UV = [0, 0, 0, 0];
const en = (a: Adorno, y = 0.03, esc = 1) => Matrix.Compose(new Vector3(esc, esc, esc), Quaternion.RotationAxis(Vector3.Up(), a.r), new Vector3(a.x, y, a.z));
/** Una caja suelta con el centro del piso en x,z. */
function cubo(m: Malla, x: number, y0: number, z: number, ancho: number, alto: number, fondo: number, c: RGB) { const l = new Lado(x - ancho / 2, z - fondo / 2, 1, 0, ancho); l.caja(m, 0, ancho, y0, y0 + alto, -fondo, 0, LISO, c); l.plancha(m, ancho, 0, y0, y0 + alto, -fondo, LISO, c); const b = m.p.length / 3 - 4; for (let k = 0; k < 4; k++) m.n[(b + k) * 3 + 2] = 1; }
function tubo(m: Malla, x: number, z: number, y0: number, y1: number, r0: number, r1: number, c: RGB, n = 8) { for (let k = 0; k < n; k++) { const a = (k / n) * 6.2832, b = ((k + 1) / n) * 6.2832, h = (a + b) / 2; m.cuadro([[x + Math.cos(a) * r0, y0, z + Math.sin(a) * r0], [x + Math.cos(b) * r0, y0, z + Math.sin(b) * r0], [x + Math.cos(b) * r1, y1, z + Math.sin(b) * r1], [x + Math.cos(a) * r1, y1, z + Math.sin(a) * r1]], [Math.cos(h), 0, Math.sin(h)], LISO, c); } }

/** Un hatchback o sedán: se arma por costillas, de adelante hacia atrás. */
function auto(color: RGB, sedan: boolean): Malla {
  // z, alto del capó/cintura, alto del techo (0: sin cabina), medio ancho abajo, medio ancho del techo
  const c: [number, number, number, number, number][] = sedan
    ? [[2.15, 0.62, 0, 0.7, 0], [2.02, 0.76, 0, 0.8, 0], [1.05, 0.93, 0, 0.84, 0], [0.45, 0.95, 1.4, 0.85, 0.62], [-0.75, 0.96, 1.42, 0.85, 0.62], [-1.35, 0.98, 0, 0.84, 0], [-2.05, 0.94, 0, 0.8, 0], [-2.15, 0.7, 0, 0.74, 0]]
    : [[1.95, 0.62, 0, 0.7, 0], [1.83, 0.78, 0, 0.8, 0], [1.0, 0.95, 0, 0.83, 0], [0.35, 0.97, 1.46, 0.84, 0.63], [-1.15, 1, 1.48, 0.84, 0.62], [-1.75, 1.02, 0, 0.82, 0], [-1.92, 0.66, 0, 0.76, 0]];
  const m = new Malla(), vid: RGB = [0.07, 0.09, 0.11], neg: RGB = [0.05, 0.05, 0.055], B = 0.28;
  const cara = (q: [number, number, number][], col: RGB) => { const a = q[1].map((v, i) => v - q[0][i]), b = q[2].map((v, i) => v - q[0][i]); let n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; const h = Math.hypot(...n) || 1, cx = (q[0][0] + q[2][0]) / 2, cy = (q[0][1] + q[2][1]) / 2 - 0.6, cz = ((q[0][2] + q[2][2]) / 2) * 0.35; n = n.map((v) => v / h); if (n[0] * cx + n[1] * cy + n[2] * cz < 0) n = n.map((v) => -v); m.cuadro(q, n, LISO, col); };
  for (let i = 0; i + 1 < c.length; i++) {
    const [z0, y0, t0, w0, r0] = c[i], [z1, y1, t1, w1, r1] = c[i + 1];
    for (const s of [-1, 1]) { cara([[w0 * s, B, z0], [w1 * s, B, z1], [w1 * s, y1 * 0.72, z1], [w0 * s, y0 * 0.72, z0]], color); cara([[w0 * s, y0 * 0.72, z0], [w1 * s, y1 * 0.72, z1], [w1 * 0.95 * s, y1, z1], [w0 * 0.95 * s, y0, z0]], claro(color, 1.05)); if (t0 || t1) cara([[w0 * 0.95 * s, y0, z0], [w1 * 0.95 * s, y1, z1], [(t1 ? r1 : w1 * 0.95) * s, t1 || y1, z1], [(t0 ? r0 : w0 * 0.95) * s, t0 || y0, z0]], vid); }
    const a0 = t0 || y0, a1 = t1 || y1, h0 = t0 ? r0 : w0 * 0.95, h1 = t1 ? r1 : w1 * 0.95; cara([[-h0, a0, z0], [h0, a0, z0], [h1, a1, z1], [-h1, a1, z1]], (t0 && !t1) || (!t0 && t1) ? vid : color);
  }
  const [f, d] = [c[0], c[c.length - 1]]; cara([[-f[3], B, f[0]], [f[3], B, f[0]], [f[3], f[1], f[0]], [-f[3], f[1], f[0]]], claro(color, 0.8)); cara([[-d[3], B, d[0]], [d[3], B, d[0]], [d[3], d[1], d[0]], [-d[3], d[1], d[0]]], claro(color, 0.8));
  for (const s of [-1, 1]) { cubo(m, 0.52 * s, 0.56, f[0] - 0.02, 0.32, 0.13, 0.14, [0.85, 0.86, 0.84]); cubo(m, 0.58 * s, 0.68, d[0] + 0.02, 0.24, 0.18, 0.12, [0.5, 0.06, 0.05]); cubo(m, 0.9 * s, 0.98, 0.62, 0.14, 0.1, 0.1, color); }
  cubo(m, 0, 0.3, f[0], 1.35, 0.14, 0.12, neg); cubo(m, 0, 0.3, d[0], 1.4, 0.14, 0.12, neg); cubo(m, 0, 0.44, f[0] + 0.02, 0.42, 0.11, 0.1, [0.8, 0.8, 0.78]); cubo(m, 0, 0.46, d[0] - 0.02, 0.42, 0.11, 0.1, [0.8, 0.8, 0.78]);
  for (const z of [f[0] - 0.75, d[0] + 0.72]) for (const s of [-1, 1]) for (let k = 0; k < 12; k++) { const a = (k / 12) * 6.2832, b = ((k + 1) / 12) * 6.2832, R = 0.31, x0 = 0.66 * s, x1 = 0.87 * s, p = (g: number, x: number, q = R): [number, number, number] => [x, R + Math.sin(g) * q, z + Math.cos(g) * q]; m.cuadro([p(a, x0), p(b, x0), p(b, x1), p(a, x1)], [0, Math.sin(a), Math.cos(a)], LISO, neg); m.cuadro([p(a, x1), p(b, x1), p(b, x1, 0.19), p(a, x1, 0.19)], [s, 0, 0], LISO, neg); m.cuadro([p(a, x1, 0.19), p(b, x1, 0.19), p(b, x1, 0), p(a, x1, 0)], [s, 0, 0], LISO, k % 2 ? [0.5, 0.5, 0.5] : [0.3, 0.3, 0.31]); }
  return m;
}

export function amueblar(e: Escena, ciudad: Ciudad, sembrar: Sembrar) {
  const hacer = (n: string, m: Malla, mat: StandardMaterial) => { const q = m.crear(n, mat, e); q.unfreezeWorldMatrix(); return q; };
  const nuevoMat = (n: string, brillo: number, corta: boolean) => { const m = new StandardMaterial(n, e.escena); m.specularColor = new Color3(brillo, brillo, brillo); m.specularPower = 60; m.maxSimultaneousLights = 5; m.backFaceCulling = false; if (corta) new CorteDeVista(m); return m; };
  const liso = nuevoMat('liso', 0.08, true), pintado = nuevoMat('auto', 0.5, false), de = (t: Adorno['t']) => ciudad.adornos.filter((a) => a.t === t);
  AUTOS.forEach((c, i) => { const l = de('auto').filter((a) => a.e >= 0.18 && Math.floor(a.e * 1000) % AUTOS.length === i); for (const sedan of [false, true]) { const q = l.filter((a) => (Math.floor(a.e * 7919) % 2 === 1) === sedan); if (q.length) sembrar(hacer(`auto ${i} ${sedan}`, auto(claro(c, 0.9), sedan), pintado), q.map((a) => en(a, 0.08))); } });

  // semáforo: columna, brazo sobre la calle y cajas amarillas, como los de las avenidas
  const s = new Malla(), am: RGB = [0.92, 0.62, 0.06], col: RGB = [0.3, 0.31, 0.32]; tubo(s, 0, 0, 0, 5.4, 0.08, 0.06, col); { const l = new Lado(0, 0.05, 1, 0, 3.4); l.caja(s, 0, 3.4, 5.25, 5.36, -0.1, 0, LISO, col); }
  for (const [x, y, z] of [[3.3, 4.35, 0], [0, 2.3, 0.2]]) { cubo(s, x, y, z, 0.32, 0.95, 0.26, am); cubo(s, x, y - 0.03, z + 0.14, 0.4, 1.02, 0.03, [0.08, 0.08, 0.08]); [[0.66, [0.6, 0.06, 0.04]], [0.37, [0.65, 0.42, 0.05]], [0.08, [0.05, 0.4, 0.16]]].forEach(([dy, c]) => cubo(s, x, y + (dy as number), z + 0.17, 0.2, 0.2, 0.05, c as unknown as RGB)); }
  sembrar(hacer('semaforo', s, liso), de('semaforo').map((a) => en(a)));
  const b = new Malla(); tubo(b, 0, 0, 0, 0.92, 0.065, 0.06, [0.33, 0.35, 0.36]); tubo(b, 0, 0, 0.92, 0.97, 0.06, 0.02, [0.5, 0.5, 0.5]); tubo(b, 0, 0, 0.74, 0.8, 0.068, 0.066, [0.85, 0.85, 0.8]); sembrar(hacer('bolardo', b, liso), de('bolardo').map((a) => en(a)));
  // postes de madera con cruceta, y los cables
  const p = new Malla(), mad: RGB = [0.32, 0.25, 0.19]; tubo(p, 0, 0, 0, 8.2, 0.15, 0.1, mad, 7); { cubo(p, 0, 7.5, 0, 1.7, 0.12, 0.12, mad); for (const x of [-0.75, -0.3, 0.3, 0.75]) tubo(p, x, 0, 7.62, 7.78, 0.04, 0.04, [0.75, 0.75, 0.72], 5); cubo(p, 0, 5.7, 0.12, 0.3, 0.5, 0.18, [0.55, 0.56, 0.56]); } sembrar(hacer('poste', p, liso), de('poste').map((a) => en(a)));
  const hilos = new Trozos(), cable = nuevoMat('cable', 0, true);
  for (const [x0, z0, x1, z1] of ciudad.cables) { const l = Lado.entre(x0, z0, x1, z1); for (const [o, y, baja] of [[-0.75, 7.75, 0.7], [-0.3, 7.75, 0.8], [0.3, 7.75, 0.75], [0.75, 7.75, 0.65], [0.1, 6.2, 1.1], [0.05, 5.9, 1.3]]) for (let k = 0; k < 6; k++) { const f = (t: number) => y - baja * 4 * t * (1 - t), a = k / 6, c = (k + 1) / 6, g = 0.022; hilos.en((x0 + x1) / 2, (z0 + z1) / 2).cuadro([l.p(l.largo * a, f(a), o - g), l.p(l.largo * c, f(c), o - g), l.p(l.largo * c, f(c) + g, o + g), l.p(l.largo * a, f(a) + g, o + g)], [0, 1, 0], LISO, [0.05, 0.05, 0.055]); } }
  hilos.crear('cables', cable, e);
  carteles(e, ciudad, liso);
}
/** Los carteles verdes con el nombre real de cada calle. */
function carteles(e: Escena, ciudad: Ciudad, liso: StandardMaterial) {
  const nombres = [...new Set(ciudad.mapa.esquinas.flatMap((q) => q.b.map((b) => b[3])).filter(Boolean))].sort(), filas = 64, H = 2048 / filas;
  const t = lienzo(e.escena, 'nombres de calles', 1024, 2048, (g) => nombres.slice(0, filas * 4).forEach((n, i) => { const x = (i % 4) * 256, y = Math.floor(i / 4) * H; g.fillStyle = '#1f7a5c'; g.fillRect(x, y, 256, H); g.strokeStyle = '#f2f5f2'; g.lineWidth = 2; g.strokeRect(x + 3, y + 3, 250, H - 6); g.fillStyle = '#fff'; let p = 21; const corto = n.replace('Avenida', 'Av.').replace('Gobernador', 'Gob.').replace('Presidente', 'Pte.'); do { g.font = `600 ${p--}px Arial, sans-serif`; } while (g.measureText(corto).width > 234); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(corto, x + 128, y + H / 2 + 1); }));
  t.anisotropicFilteringLevel = 8;
  const m = new StandardMaterial('cartel', e.escena); m.diffuseTexture = t; m.specularColor = new Color3(0.05, 0.05, 0.05); m.emissiveColor = new Color3(0.08, 0.08, 0.08); m.maxSimultaneousLights = 5; m.backFaceCulling = false; new CorteDeVista(m);
  const placas = new Trozos(), palos = new Trozos();
  for (const a of ciudad.adornos) {
    if (a.t !== 'cartel') continue; const q = ciudad.mapa.esquinas[a.e]; tubo(palos.en(a.x, a.z), a.x, a.z, 0, 2.95, 0.045, 0.045, [0.16, 0.42, 0.32], 6);
    const dichos = new Set<string>(); let y = 2.55;
    for (const [ux, uz, , n] of q.b) { const i = nombres.indexOf(n); if (i < 0 || dichos.has(n) || dichos.size > 2) continue; dichos.add(n); const u = (i % 4) / 4, v = 1 - (Math.floor(i / 4) + 1) / filas, uv: UV = [u + 0.004, v + 0.001, u + 0.246, v + 1 / filas - 0.001]; for (const s of [1, -1]) { const l = new Lado(a.x - ux * s * 0.6, a.z - uz * s * 0.6, ux * s, uz * s, 1.2); l.plancha(placas.en(a.x, a.z), 0, 1.2, y, y + 0.3, 0.03, uv, [1, 1, 1]); } y -= 0.34; }
  }
  placas.crear('placas', m, e); palos.crear('palos', liso, e, true);
}
