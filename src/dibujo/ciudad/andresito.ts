/**
 * El monumento a Andrés Guacurarí en la Costanera: plataforma redonda sobre el río, puente, montículo de basalto y
 * la figura de acero facetado (17,5 m con el montículo, como la real). La figura mira al puente.
 * Las medidas de la figura están en décimos de su alto: y = 0 los pies, y = 10 la cabeza.
 */
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { crearAzar, entre } from '../../reglas/azar';
import type { Ciudad } from '../../reglas/ciudad';
import { CorteDeVista } from '../corte';
import type { Escena } from '../escena';
import { claro, type RGB } from './ajustes';
import { Malla, type UV } from './malla';

type P3 = [number, number, number];
const LISO: UV = [0, 0, 0, 0], ESCALA = 1.2, BASE = 3;
const PIEDRAS: RGB[] = [[0.34, 0.24, 0.2], [0.28, 0.2, 0.18], [0.4, 0.29, 0.24], [0.24, 0.2, 0.19]];

export function levantarAndresito(e: Escena, ciudad: Ciudad) {
  const { x, z, r, ox, oz } = ciudad.muelle, azar = crearAzar(1778), L = Math.hypot(ox - x, oz - z), fx = (ox - x) / L, fz = (oz - z) / L;
  // "adelante" es hacia el puente; "derecha" es la mano derecha de la figura
  const mundo = (dx: number, y: number, dz: number): P3 => [x + fx * dz + fz * dx, y, z + fz * dz - fx * dx];
  const piso = new Malla(), acero = new Malla(), hierro = new Malla();
  const cara = (m: Malla, q: P3[], c: RGB, centro: P3) => {
    const a = q[1].map((v, i) => v - q[0][i]), b = q[2].map((v, i) => v - q[0][i]); let n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; const h = Math.hypot(...n) || 1; n = n.map((v) => v / h);
    if (n.reduce((s, v, i) => s + v * ((q[0][i] + q[2][i]) / 2 - centro[i]), 0) < 0) n = n.map((v) => -v); m.cuadro(q, n, LISO, c);
  };
  /** Bloque entre dos puntos, de sección rectangular. */
  const barra = (m: Malla, a: P3, b: P3, ancho: number, alto: number, c: RGB) => {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1, u = d.map((v) => v / l), s = Math.abs(u[1]) > 0.95 ? [1, 0, 0] : [u[2], 0, -u[0]], hs = Math.hypot(...s), p = s.map((v) => (v / hs) * ancho / 2), w = [u[1] * p[2] - u[2] * p[1], u[2] * p[0] - u[0] * p[2], u[0] * p[1] - u[1] * p[0]].map((v) => (v / (ancho / 2)) * alto / 2);
    const e4 = (o: P3) => [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([i, j]) => o.map((v, k) => v + p[k] * i + w[k] * j) as P3), A = e4(a), B = e4(b), cen = a.map((v, k) => (v + b[k]) / 2) as P3; for (let k = 0; k < 4; k++) cara(m, [A[k], A[(k + 1) % 4], B[(k + 1) % 4], B[k]], c, cen); cara(m, A, c, cen); cara(m, B, c, cen);
  };

  // --- plataforma: anillo de vereda, canteros de piedritas de colores y el camino al puente
  const N = 72, colores: RGB[] = [[0.5, 0.25, 0.23], [0.27, 0.33, 0.42], [0.45, 0.43, 0.32], [0.36, 0.3, 0.27]], VEREDA: RGB = [0.72, 0.62, 0.48], CEMENTO: RGB = [0.62, 0.6, 0.56];
  const polar = (a: number, d: number, y: number) => mundo(Math.sin(a) * d, y, Math.cos(a) * d);
  const cuadro = (a: number, b: number, d0: number, d1: number, y: number, c: RGB) => piso.cuadro([polar(a, d0, y), polar(b, d0, y), polar(b, d1, y), polar(a, d1, y)], [0, 1, 0], LISO, c);
  for (let k = 0; k < N; k++) {
    const a = (k / N) * 6.2832, b = ((k + 1) / N) * 6.2832, m = Math.min(a, 6.2832 - a), camino = m < 0.3, c = camino ? VEREDA : claro(colores[Math.floor((a - 0.3) / 0.63) % 4], entre(azar, 0.9, 1.06));
    cuadro(a, b, 0, r - 3.2, 0.15, c); cuadro(a, b, r - 3.2, r - 0.1, 0.16, claro(VEREDA, entre(azar, 0.93, 1.05)));
    if (m > 2 / r) {   // borde y baranda, salvo donde llega el puente
      piso.cuadro([polar(a, r + 0.25, -0.2), polar(b, r + 0.25, -0.2), polar(b, r + 0.25, 0.3), polar(a, r + 0.25, 0.3)], [Math.sin(a), 0, Math.cos(a)], LISO, CEMENTO); cuadro(a, b, r - 0.12, r + 0.25, 0.3, CEMENTO);
      for (const y of [0.55, 0.85, 1.15]) barra(hierro, polar(a, r, y), polar(b, r, y), 0.05, 0.05, [0.5, 0.52, 0.53]); barra(hierro, polar(a, r, 0.2), polar(a, r, 1.18), 0.07, 0.07, [0.42, 0.44, 0.45]);
    }
  }
  for (let k = 0; k < 26; k++) { const a = 0.36 + (k / 25) * 5.56, d = r - 3.6; for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) { const q = (i2: number, j2: number): P3 => { const t = (i2 / 6) * 6.2832, h = (j2 / 3) * 1.5708, o = polar(a, d, 0.15); return [o[0] + Math.cos(t) * Math.cos(h) * 0.2, 0.15 + Math.sin(h) * 0.24, o[2] + Math.sin(t) * Math.cos(h) * 0.2]; }; cara(hierro, [q(i, j), q(i + 1, j), q(i + 1, j + 1), q(i, j + 1)], [0.95, 0.95, 0.92], polar(a, d, 0.1)); } }
  // --- puente de tablas con barandas y dos faroles
  for (let d = r - 0.3; d < L + 1.5; d += 0.5) { const c = claro([0.44, 0.4, 0.36], entre(azar, 0.85, 1.1)); piso.cuadro([mundo(-2, 0.17, d), mundo(2, 0.17, d), mundo(2, 0.17, d + 0.47), mundo(-2, 0.17, d + 0.47)], [0, 1, 0], LISO, c); }
  for (const s of [-1, 1]) { const g: RGB = [0.62, 0.64, 0.65]; for (const y of [0.5, 0.8, 1.15]) barra(hierro, mundo(s * 2.05, y, r), mundo(s * 2.05, y, L), y > 1 ? 0.1 : 0.05, 0.06, g); for (let d = r; d < L; d += 1.6) barra(hierro, mundo(s * 2.05, 0, d), mundo(s * 2.05, 1.15, d), 0.09, 0.09, g); barra(piso, mundo(s * 2.05, 0.1, r), mundo(s * 2.05, 0.1, L), 0.2, 0.3, CEMENTO);
    const f = (y: number) => mundo(s * 3, y, r - 1.5), n: RGB = [0.1, 0.1, 0.11]; barra(hierro, f(0.1), f(4.2), 0.13, 0.13, n); barra(hierro, f(4.2), f(4.45), 0.34, 0.34, n); barra(hierro, f(4.45), f(4.85), 0.46, 0.46, [0.85, 0.83, 0.75]); barra(hierro, f(4.85), f(4.95), 0.62, 0.62, n); }
  // --- montículo de basalto
  for (let k = 0; k < 520; k++) {
    const h = Math.sqrt(azar()), d = 1.9 + (1 - azar() ** 0.8) * 0 + h * 4, a = azar() * 6.2832, y = Math.max(0.1, BASE * (1 - (d - 1.9) / 4.1) - 0.15), o = polar(a, d, y), t = entre(azar, 0.35, 0.62), v = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => [((i & 1) * 2 - 1) * t * entre(azar, 0.6, 1.1), ((i >> 1 & 1) * 2 - 1) * t * entre(azar, 0.5, 0.95), ((i >> 2) * 2 - 1) * t * entre(azar, 0.6, 1.1)]), g = azar() * 6.28, c = claro(PIEDRAS[Math.floor(azar() * 4)], entre(azar, 0.8, 1.15));
    const q = v.map(([i, j, l]): P3 => [o[0] + i * Math.cos(g) - l * Math.sin(g), o[1] + j, o[2] + i * Math.sin(g) + l * Math.cos(g)]); for (const f of [[0, 1, 3, 2], [4, 5, 7, 6], [0, 1, 5, 4], [2, 3, 7, 6], [0, 2, 6, 4], [1, 3, 7, 5]]) if (f[0] !== 0 || f[1] !== 1 || f[2] !== 5) cara(piso, f.map((i) => q[i]), claro(c, entre(azar, 0.85, 1.1)), o);
  }
  for (let k = 0; k < 24; k++) { const a = (k / 24) * 6.2832, b = ((k + 1) / 24) * 6.2832; piso.cuadro([polar(a, 5.6, 0.16), polar(b, 5.6, 0.16), polar(b, 1.8, BASE - 0.2), polar(a, 1.8, BASE - 0.2)], [0, 1, 0], LISO, PIEDRAS[1]); }
  barra(piso, mundo(-2.4, BASE - 0.05, 0), mundo(2.4, BASE - 0.05, 0), 3.4, 0.22, [0.42, 0.27, 0.17]);
  barra(hierro, mundo(-0.75, 1.15, 4.6), mundo(-0.05, 1.15, 4.6), 0.12, 0.8, [0.12, 0.2, 0.34]); barra(hierro, mundo(0.05, 1.15, 4.6), mundo(0.75, 1.15, 4.6), 0.12, 0.8, [0.88, 0.88, 0.85]);

  // --- la figura: chapas planas de acero, cada una con su brillo
  type Anillo = [x: number, y: number, z: number, ancho: number, fondo: number];
  const f = (px: number, y: number, pz: number) => mundo(px * ESCALA, BASE + y * ESCALA, pz * ESCALA), chapa = (k = 1): RGB => { const v = entre(azar, 0.5, 1) * k; return [v, v * 1.01, v * 1.03]; };
  /** Un cuerpo de chapas: une secciones de ocho puntas (rectángulos con las esquinas cortadas). */
  const cuerpo = (l: Anillo[], corte = 0.28, k = 1) => {
    const sec = ([cx, y, cz, a, b]: Anillo) => { const i = a / 2, j = b / 2, u = i * (1 - corte), v = j * (1 - corte); return [[u, j], [i, v], [i, -v], [u, -j], [-u, -j], [-i, -v], [-i, v], [-u, j]].map(([p, q]) => f(cx + p, y, cz + q)); };
    for (let n = 0; n + 1 < l.length; n++) { const A = sec(l[n]), B = sec(l[n + 1]), o = f((l[n][0] + l[n + 1][0]) / 2, (l[n][1] + l[n + 1][1]) / 2, (l[n][2] + l[n + 1][2]) / 2); for (let i = 0; i < 8; i++) cara(acero, [A[i], A[(i + 1) % 8], B[(i + 1) % 8], B[i]], chapa(k), o); }
    for (const [n, s] of [[0, -1], [l.length - 1, 1]] as const) { const A = sec(l[n]), o = f(l[n][0], l[n][1] - s, l[n][2]), c = chapa(k); cara(acero, [A[0], A[1], A[2], A[3]], c, o); cara(acero, [A[4], A[5], A[6], A[7]], c, o); cara(acero, [A[0], A[3], A[4], A[7]], c, o); }
  };
  /** Un brazo o una lanza: bloque inclinado que cambia de grueso de una punta a la otra. */
  const caño = (a: P3, b: P3, w0: number, w1: number, n = 6, k = 1) => {
    const d = b.map((v, i) => v - a[i]), l = Math.hypot(...d), u = d.map((v) => v / l), s0 = Math.abs(u[1]) > 0.98 ? [1, 0, 0] : [u[2], 0, -u[0]], h = Math.hypot(...s0), s = s0.map((v) => v / h), t = [u[1] * s[2] - u[2] * s[1], u[2] * s[0] - u[0] * s[2], u[0] * s[1] - u[1] * s[0]];
    const aro = (o: P3, w: number) => Array.from({ length: n }, (_, i) => { const g = ((i + 0.5) / n) * 6.2832; return f(o[0] + (s[0] * Math.cos(g) + t[0] * Math.sin(g)) * w, o[1] + (s[1] * Math.cos(g) + t[1] * Math.sin(g)) * w, o[2] + (s[2] * Math.cos(g) + t[2] * Math.sin(g)) * w); }), A = aro(a, w0), B = aro(b, w1), o = f((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
    for (let i = 0; i < n; i++) cara(acero, [A[i], A[(i + 1) % n], B[(i + 1) % n], B[i]], chapa(k), o); for (const [q, p] of [[A, a], [B, b]] as const) for (let i = 1; i + 1 < n; i += 2) cara(acero, [q[0], q[i], q[i + 1], q[(i + 2) % n]], chapa(k), p === a ? f(b[0], b[1], b[2]) : f(a[0], a[1], a[2]));
  };
  for (const [s, ad] of [[1, 0.35], [-1, -0.1]] as const) {   // piernas abiertas, con botas
    cuerpo([[s * 1.62, 0, ad + 0.32, 0.72, 1.5], [s * 1.6, 0.28, ad + 0.3, 0.7, 1.42], [s * 1.56, 0.62, ad + 0.02, 0.6, 0.78]], 0.3);
    cuerpo([[s * 1.56, 0.45, ad, 0.62, 0.72], [s * 1.42, 1.5, ad - 0.02, 0.82, 0.9], [s * 1.28, 2.45, ad * 0.8, 0.98, 1.02]], 0.26); cuerpo([[s * 1.3, 2.4, ad * 0.8, 0.8, 0.86], [s * 1.14, 3.0, ad * 0.7 + 0.08, 0.92, 1.0], [s * 0.78, 4.2, ad * 0.35, 1.08, 1.14], [s * 0.5, 5.15, 0, 1.0, 1.12]], 0.26);
  }
  cuerpo([[0, 4.5, 0, 1.1, 0.9], [0, 5.0, 0, 1.95, 1.2], [0, 5.45, 0, 1.7, 1.1]]); cuerpo([[0, 5.35, 0, 1.75, 1.14], [0, 5.55, 0, 1.75, 1.14]], 0.28, 0.6);   // cadera y cinto
  cuerpo([[0, 5.5, 0, 1.6, 1.0], [0, 6.6, 0.05, 1.95, 1.2], [0, 7.6, 0.05, 2.2, 1.22], [0, 8.15, 0, 1.3, 0.85]]);   // camisa
  // saco abierto: espalda, costados y dos delanteras; la de su izquierda cae más
  cuerpo([[0, 3.7, -0.72, 2.5, 0.2], [0, 5.4, -0.62, 2.1, 0.22], [0, 7.7, -0.6, 2.6, 0.26], [0, 8.2, -0.35, 1.7, 0.3]], 0.1, 0.92);
  for (const [s, bajo] of [[1, 4.7], [-1, 3.45]] as const) {
    cuerpo([[s * 1.2, bajo, -0.05, 0.16, 1.5], [s * 1.02, 5.4, 0, 0.16, 1.3], [s * 1.2, 7.7, 0, 0.2, 1.35]], 0.1); cuerpo([[s * 0.92, bajo - 0.12, 0.72, 0.68, 0.16], [s * 0.84, 5.4, 0.66, 0.55, 0.16], [s * 0.88, 6.9, 0.74, 0.62, 0.18], [s * 0.72, 8.1, 0.5, 0.6, 0.2]], 0.1, 1.05);
    cuerpo([[s * 0.52, 6.5, 0.82, 0.12, 0.12], [s * 0.6, 7.3, 0.84, 0.5, 0.12], [s * 0.42, 8.15, 0.56, 0.34, 0.14]], 0.1, 1.12);   // solapa
    cuerpo([[s * 1.45, 7.0, 0, 0.75, 0.95], [s * 1.42, 7.7, 0, 0.95, 1.1], [s * 1.1, 8.15, 0, 0.7, 0.8]], 0.3);   // hombro
  }
  const mano: P3 = [1.72, 7.95, 0.95]; caño([1.6, 7.5, 0], [2.45, 5.95, 0.15], 0.46, 0.4); caño([2.45, 5.8, 0.1], [1.95, 7.35, 0.75], 0.42, 0.33); caño([1.99, 7.25, 0.71], [1.86, 7.62, 0.85], 0.46, 0.44); cuerpo([[mano[0], 7.62, mano[2], 0.55, 0.5], [mano[0], 7.95, mano[2], 0.66, 0.6], [mano[0], 8.28, mano[2], 0.5, 0.5]], 0.3, 0.9);
  caño([-1.6, 7.5, 0], [-2.15, 6.1, -0.1], 0.46, 0.4); caño([-2.15, 6.2, -0.1], [-2.4, 4.95, 0.4], 0.4, 0.34); caño([-2.37, 5.1, 0.34], [-2.44, 4.72, 0.5], 0.47, 0.5); cuerpo([[-2.48, 4.2, 0.6, 0.42, 0.46], [-2.48, 4.5, 0.58, 0.6, 0.56], [-2.45, 4.8, 0.5, 0.48, 0.48]], 0.3, 0.85);
  caño([1.62, 0.05, 1.25], [1.76, 11.6, 0.9], 0.085, 0.075, 6, 0.6); caño([1.76, 11.5, 0.9], [1.765, 11.75, 0.895], 0.13, 0.2, 6, 1.1); caño([1.765, 11.75, 0.895], [1.77, 12.35, 0.89], 0.2, 0.01, 6, 1.2);   // la lanza
  // cabeza: mandíbula, pómulos, frente, vincha y melena corta que se abre
  cuerpo([[0, 7.95, 0.02, 0.62, 0.6], [0, 8.5, 0.04, 0.58, 0.6]], 0.3, 0.8); cuerpo([[0, 8.36, 0.2, 0.42, 0.5], [0, 8.62, 0.14, 0.76, 0.8], [0, 9.02, 0.1, 0.9, 0.94], [0, 9.4, 0.08, 0.88, 0.94]], 0.32, 1.08);
  cuerpo([[0, 9.32, 0.04, 1.04, 1.1], [0, 9.55, 0.04, 1.04, 1.1]], 0.3, 1.2); cuerpo([[0, 9.5, 0, 1.0, 1.04], [0, 9.8, -0.03, 0.88, 0.9], [0, 10, -0.05, 0.45, 0.5]], 0.32, 0.72);
  for (const s of [-1, 1]) { cuerpo([[s * 0.74, 8.42, -0.12, 0.2, 0.82], [s * 0.56, 9.0, -0.12, 0.2, 0.8], [s * 0.47, 9.45, -0.1, 0.18, 0.78]], 0.15, 0.72); cuerpo([[s * 0.22, 9.06, 0.555, 0.2, 0.06], [s * 0.22, 9.17, 0.555, 0.24, 0.06]], 0.1, 0.22); cuerpo([[s * 0.22, 9.19, 0.57, 0.32, 0.12], [s * 0.22, 9.28, 0.56, 0.32, 0.12]], 0.1, 0.95); }
  cuerpo([[0, 8.42, -0.55, 1.3, 0.2], [0, 9.45, -0.45, 0.94, 0.2]], 0.15, 0.7); cuerpo([[0, 8.84, 0.62, 0.24, 0.24], [0, 8.92, 0.64, 0.22, 0.24], [0, 9.24, 0.54, 0.1, 0.1]], 0.2, 1.1); cuerpo([[0, 8.66, 0.54, 0.34, 0.06], [0, 8.7, 0.55, 0.34, 0.06]], 0.1, 0.35);

  const mate = (n: string) => { const m = new StandardMaterial(n, e.escena); m.specularColor = new Color3(0.05, 0.05, 0.05); m.maxSimultaneousLights = 5; m.backFaceCulling = false; return m; };
  piso.crear('plataforma', mate('plataforma'), e, true); const mh = mate('hierro'); new CorteDeVista(mh); hierro.crear('hierro', mh, e, true);
  // el acero refleja un cielo pintado: claro arriba, horizonte blanco y tierra oscura abajo
  const t = new DynamicTexture('cielo de acero', { width: 256, height: 256 }, e.escena, true), g = t.getContext() as CanvasRenderingContext2D, q = g.createLinearGradient(0, 0, 0, 256); for (const [p, c] of [[0, '#4f6f98'], [0.3, '#9db4cb'], [0.47, '#f4f6f6'], [0.53, '#6f7577'], [0.7, '#4b4640'], [1, '#2a2521']] as const) q.addColorStop(p, c); g.fillStyle = q; g.fillRect(0, 0, 256, 256); t.update(); t.coordinatesMode = Texture.SPHERICAL_MODE; t.level = 0.45;
  const ma = mate('acero'); ma.diffuseColor = new Color3(0.2, 0.21, 0.23); ma.specularColor = new Color3(0.4, 0.4, 0.38); ma.specularPower = 26; ma.reflectionTexture = t; new CorteDeVista(ma); e.brillos.push(t); acero.crear('andresito', ma, e, true);
}
