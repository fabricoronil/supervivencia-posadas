/**
 * Dibuja lo que hay al aire libre en los lugares conocidos: la Plaza 9 de Julio (el Monumento a la Libertad, A la
 * Madre, la fuente Los Dorados), el Matero, la vereda de la Costanera con las letras POSADAS y los colectivos.
 * Dónde va cada cosa se decide en reglas/lugares.ts. Todo con formas simples y colores, sin bajar nada nuevo.
 */
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { crearAzar } from '../../reglas/azar';
import type { Ciudad } from '../../reglas/ciudad';
import { PATIO, type Hito, type TipoHito } from '../../reglas/lugares';
import { CorteDeVista } from '../corte';
import type { Escena } from '../escena';
import { claro, type RGB } from './ajustes';
import { uvSuelo, type CapasCalle } from './calles';
import { Malla, type Trozos, type UV } from './malla';
import { cubo, tubo } from './mobiliario';

type Sembrar = (base: Mesh, lista: Matrix[], sombra?: boolean) => void;
const LISO: UV = [0, 0, 0, 0];
const ARENA: RGB = [0.9, 0.82, 0.68], ROJIZA: RGB = [0.72, 0.36, 0.28], MARMOL: RGB = [0.92, 0.91, 0.87], ACERO: RGB = [0.66, 0.69, 0.72], NEGRO: RGB = [0.09, 0.1, 0.11], VERDE: RGB = [0.2, 0.4, 0.14];

// ---------- pisos
/** Baldosas de la plaza y de la Costanera. Va antes de crear las mallas de las calles. */
export function embaldosar(ciudad: Ciudad, capas: CapasCalle) {
  const suelo = (t: Trozos, q: [number, number][], y: number, c: RGB) => {
    const m = t.en(q[0][0], q[0][1]), i = q.map(([x, z]) => m.punto(x, y, z, 0, 1, 0, ...uvSuelo(x, z, t === capas.vainilla ? 1.6 : 2.4), c));
    const giro = (q[1][0] - q[0][0]) * (q[2][1] - q[0][1]) - (q[1][1] - q[0][1]) * (q[2][0] - q[0][0]);
    if (giro > 0) m.i.push(i[0], i[1], i[2], i[0], i[2], i[3]); else m.i.push(i[0], i[2], i[1], i[0], i[3], i[2]);
  };
  // el patio: claro, con anillos rojizos
  const N = 48, anillos: [number, number, RGB][] = [[0, 5, ROJIZA], [5, 9, ARENA], [9, 10, ROJIZA], [10, PATIO.r - 1, ARENA], [PATIO.r - 1, PATIO.r, ROJIZA]];
  const en = (k: number, r: number): [number, number] => [PATIO.x + Math.cos((k / N) * 6.2832) * r, PATIO.z + Math.sin((k / N) * 6.2832) * r];
  for (const [r0, r1, c] of anillos) for (let k = 0; k < N; k++) suelo(capas.vainilla, [en(k, r0), en(k + 1, r0), en(k + 1, r1), en(k, r1)], 0.072, c);
  // la Costanera: clara contra la baranda y contra la avenida, con una franja rojiza en el medio
  const l = ciudad.paseos.costanera;
  l.forEach((a, i) => {
    const b = l[i + 1];
    if (!b || !a.sigue || !a.ancho || !b.ancho) return;
    for (const [f0, f1, c] of [[0, 0.3, ARENA], [0.3, 0.68, ROJIZA], [0.68, 1, ARENA]] as [number, number, RGB][]) {
      const p = (q: typeof a, f: number): [number, number] => [q.x + q.nx * q.ancho * f, q.z + q.nz * q.ancho * f];
      suelo(capas.vainilla, [p(a, f0), p(b, f0), p(b, f1), p(a, f1)], 0.066, c);
    }
  });
}

// ---------- piezas
/** Una bola, entera o achatada. */
function bola(m: Malla, x: number, y: number, z: number, r: number, c: RGB, alto = r, fondo = r) {
  const A = 10, B = 6, q = (i: number, j: number) => { const a = (i / A) * 6.2832, h = (j / B - 0.5) * Math.PI; return [Math.cos(a) * Math.cos(h), Math.sin(h), Math.sin(a) * Math.cos(h)]; };
  for (let j = 0; j < B; j++) for (let i = 0; i < A; i++) {
    const v = [q(i, j), q(i + 1, j), q(i + 1, j + 1), q(i, j + 1)], n = [0, 1, 2].map((k) => (v[0][k] + v[1][k] + v[2][k] + v[3][k]) / 4);
    m.cuadro(v.map((p) => [x + p[0] * r, y + p[1] * alto, z + p[2] * fondo]), n, LISO, c);
  }
}
/** Un caño entre dos puntos cualquiera: brazos, piernas y lanzas. */
function miembro(m: Malla, a: number[], b: number[], r0: number, r1: number, c: RGB, n = 8) {
  const A = new Vector3(a[0], a[1], a[2]), B = new Vector3(b[0], b[1], b[2]), u = B.subtract(A).normalize(), s = Vector3.Cross(u, Math.abs(u.y) > 0.95 ? Vector3.Right() : Vector3.Up()).normalize(), t = Vector3.Cross(u, s);
  const p = (o: Vector3, r: number, k: number) => { const g = (k / n) * 6.2832, d = s.scale(Math.cos(g)).add(t.scale(Math.sin(g))); return { q: o.add(d.scale(r)).asArray(), d: d.asArray() }; };
  for (let k = 0; k < n; k++) { const i = p(A, r0, k), j = p(A, r0, k + 1); m.cuadro([i.q, j.q, p(B, r1, k + 1).q, p(B, r1, k).q], i.d.map((v, w) => (v + j.d[w]) / 2), LISO, c); }
}

const PIEZAS: Record<TipoHito, (m: Malla, e: number) => void> = {
  /** Columna blanca con la Libertad arriba, el brazo en alto. */
  libertad(m) {
    [[4.2, 0, 0.18, [0.62, 0.36, 0.3]], [3.3, 0.18, 0.18, [0.62, 0.36, 0.3]], [2.1, 0.36, 1.3, [0.72, 0.73, 0.72]], [1.75, 1.66, 0.25, MARMOL], [1.35, 1.91, 4.9, MARMOL], [1.65, 6.81, 0.2, MARMOL], [1.45, 7.01, 0.55, MARMOL], [1.95, 7.56, 0.25, MARMOL], [1.1, 7.81, 0.7, MARMOL]].forEach(([w, y, h, c]) => cubo(m, 0, y as number, 0, w as number, h as number, w as number, c as RGB));
    for (const x of [-0.5, 0.5]) for (const z of [-0.69, 0.69]) cubo(m, x, 1.95, z, 0.24, 4.8, 0.08, claro(MARMOL, 0.9));
    cubo(m, 0, 0.75, 1.06, 0.9, 0.55, 0.03, [0.3, 0.28, 0.24]);
    tubo(m, 0, 0, 8.5, 9.6, 0.46, 0.28, MARMOL, 10);
    tubo(m, 0, 0, 9.6, 10.15, 0.27, 0.2, MARMOL, 10);
    bola(m, 0, 10.38, 0, 0.18, MARMOL, 0.22);
    miembro(m, [0.24, 10.05, 0], [0.42, 10.95, 0.1], 0.09, 0.06, MARMOL);
    miembro(m, [0.42, 10.95, 0.1], [0.44, 11.35, 0.1], 0.04, 0.09, MARMOL);
    miembro(m, [-0.24, 10.05, 0], [-0.42, 9.4, 0.2], 0.09, 0.06, MARMOL);
  },
  /** Una madre sentada con su hijo en brazos, sobre un cubo de piedra rosada. */
  madre(m) {
    const b: RGB = [0.66, 0.62, 0.52];
    cubo(m, 0, 0, 0, 1.35, 1.2, 1.2, [0.82, 0.64, 0.52]);
    cubo(m, 0, 0.45, 0.61, 0.75, 0.45, 0.03, [0.22, 0.24, 0.24]);
    cubo(m, 0, 1.2, 0, 1, 0.12, 0.8, claro(b, 0.8));
    for (const s of [-1, 1]) { miembro(m, [s * 0.2, 1.48, -0.1], [s * 0.72, 1.45, 0.25], 0.18, 0.13, b); miembro(m, [s * 0.72, 1.45, 0.25], [s * -0.05, 1.4, 0.42], 0.13, 0.09, b); miembro(m, [s * 0.32, 2.15, 0], [s * 0.42, 1.75, 0.2], 0.12, 0.1, b); miembro(m, [s * 0.42, 1.75, 0.2], [0, 1.75, 0.38], 0.1, 0.08, b); }
    tubo(m, 0, -0.05, 1.35, 2.25, 0.36, 0.26, b, 10);
    bola(m, 0, 2.5, 0, 0.22, b, 0.28);
    bola(m, 0, 2.52, -0.05, 0.27, claro(b, 0.85), 0.31);
    bola(m, 0, 2.12, 0.3, 0.13, b, 0.16);
    miembro(m, [0, 1.75, 0.3], [0, 2.05, 0.3], 0.14, 0.12, b);
  },
  /** Fuente de piedra verde con agua que cae y los peces de acero. */
  dorados(m) {
    const piedra: RGB = [0.13, 0.27, 0.27], agua: RGB = [0.36, 0.6, 0.68], espuma: RGB = [0.5, 0.7, 0.74], r = crearAzar(12);
    cubo(m, 0, 0, 0, 14, 0.35, 5, [0.5, 0.4, 0.34]);
    cubo(m, 0, 0.35, 0, 13.5, 0.03, 4.5, agua);
    cubo(m, 0, 0.35, 0, 12, 1, 3, piedra);
    cubo(m, 0, 1.35, 0, 12.1, 0.1, 3.1, agua);
    for (let k = 0; k < 76; k++) for (const s of [-1, 1]) if (r() < 0.75) cubo(m, -5.9 + k * 0.158, 0.38, s * 1.55, 0.05 + r() * 0.06, 0.95, 0.03, espuma);
    // tres dorados que saltan: cuerpos curvos de chapa que terminan en cola
    for (const [x, alto, g] of [[-2.2, 1.9, -1], [0, 2.6, 1], [2.2, 1.6, -1]]) {
      const P = Array.from({ length: 9 }, (_, i) => { const t = i / 8; return [x + g * (Math.sin(t * 2.6) * 0.75 - 0.2), 1.45 + alto * Math.sin(t * 1.75), 0.35 - t * 0.7]; });
      const ancho = (t: number) => (t < 0.8 ? 0.08 + 0.3 * Math.sin((t / 0.8) * Math.PI) : 0.1 + (t - 0.8) * 2);
      for (let i = 0; i < 8; i++) miembro(m, P[i], P[i + 1], ancho(i / 8), ancho((i + 1) / 8), i % 2 ? ACERO : claro(ACERO, 1.2), 6);
    }
  },
  /** El Matero: un hombre de chapas de metal, sentado, cebando con la pava. */
  matero(m) {
    const a: RGB = [0.62, 0.52, 0.5], o = claro(a, 0.75), oxido: RGB = [0.42, 0.24, 0.18];
    cubo(m, 0, 0, 0, 2.4, 0.4, 2.4, oxido);
    for (const x of [-0.4, 0.4]) for (const z of [-0.75, -0.1]) cubo(m, x, 0.4, z, 0.1, 0.95, 0.1, oxido);
    cubo(m, 0, 1.3, -0.4, 1, 0.1, 0.9, oxido);
    for (const s of [-1, 1]) {
      miembro(m, [s * 0.25, 1.55, -0.3], [s * 0.42, 1.62, 0.6], 0.24, 0.19, a); bola(m, s * 0.42, 1.62, 0.62, 0.2, o);
      miembro(m, [s * 0.42, 1.6, 0.62], [s * 0.45, 0.65, 0.7], 0.18, 0.13, a); cubo(m, s * 0.45, 0.4, 0.85, 0.3, 0.25, 0.6, o);
      bola(m, s * 0.52, 2.6, -0.3, 0.22, o);
    }
    miembro(m, [0, 1.45, -0.35], [0, 2.2, -0.32], 0.34, 0.42, a, 10); miembro(m, [0, 2.2, -0.32], [0, 2.75, -0.3], 0.46, 0.3, claro(a, 1.12), 10);
    miembro(m, [0, 2.7, -0.28], [0, 2.9, -0.25], 0.15, 0.14, o); bola(m, 0, 3.14, -0.2, 0.22, a, 0.29); bola(m, 0, 3.26, -0.27, 0.25, claro(a, 1.25), 0.22);
    miembro(m, [0.52, 2.6, -0.3], [0.8, 2.05, 0.1], 0.17, 0.14, a); miembro(m, [0.8, 2.05, 0.1], [0.35, 1.95, 0.65], 0.14, 0.1, a);
    miembro(m, [-0.52, 2.6, -0.3], [-0.95, 2.35, 0.1], 0.17, 0.14, a); miembro(m, [-0.95, 2.35, 0.1], [-0.6, 2.5, 0.65], 0.14, 0.1, a);
    tubo(m, 0.3, 0.72, 1.95, 2.15, 0.07, 0.1, [0.35, 0.22, 0.14]);
    tubo(m, -0.55, 0.75, 2.05, 2.4, 0.24, 0.17, claro(a, 0.9)); miembro(m, [-0.35, 2.15, 0.75], [0.1, 2.32, 0.75], 0.06, 0.03, claro(a, 0.9));
  },
  /** El kiosco de diarios pintado con triángulos de colores. */
  kiosco(m, e) {
    const c: RGB[] = [[0.13, 0.3, 0.68], [0.93, 0.5, 0.12], [0.95, 0.78, 0.2], [0.16, 0.42, 0.34], [0.8, 0.24, 0.16]], w = 1.35, f = 1, h = 2.3;
    const caras: [number, number, number, number, number, number][] = [[-w, f, w, f, 0, 1], [w, -f, -w, -f, 0, -1], [w, f, w, -f, 1, 0], [-w, -f, -w, f, -1, 0]];
    caras.forEach(([x0, z0, x1, z1, nx, nz], k) => {
      for (let i = 0; i < 3; i++) {
        const p = (t: number, y: number) => [x0 + (x1 - x0) * t, y, z0 + (z1 - z0) * t], a = i / 3, b = (i + 1) / 3, n = [nx, 0, nz];
        m.cuadro([p(a, 0.1), p(b, 0.1), p(b, 0.1), p(a, h)], n, LISO, c[(i + k + e) % 5]);
        m.cuadro([p(b, 0.1), p(b, h), p(a, h), p(a, h)], n, LISO, c[(i + k + e + 2) % 5]);
      }
    });
    cubo(m, 0, 0, 0, 2.8, 0.1, 2.1, [0.35, 0.33, 0.3]);
    cubo(m, 0, h, 0, 3.7, 0.16, 3.1, [0.12, 0.2, 0.5]);
    cubo(m, 0, h + 0.16, 0, 2.8, 0.14, 2.2, [0.16, 0.26, 0.6]);
  },
  /** Cantero bajo de borde amarillento, con flores. */
  cantero(m, e) {
    const r = crearAzar(300 + e), flores: RGB[] = [[0.88, 0.12, 0.2], [0.95, 0.85, 0.25], [0.52, 0.2, 0.62], [0.97, 0.95, 0.94], [0.92, 0.4, 0.6]], borde: RGB = [0.88, 0.76, 0.5];
    cubo(m, 0, 0, 0, 4.4, 0.5, 1.3, borde);
    cubo(m, 0, 0.5, 0, 4.1, 0.03, 1, [0.4, 0.2, 0.12]);
    for (let k = 0; k < 46; k++) {
      const x = (r() - 0.5) * 3.9, z = (r() - 0.5) * 0.85, y = 0.55 + r() * 0.16;
      bola(m, x, y, z, 0.17, claro(VERDE, 0.8 + r() * 0.6), 0.11);
      cubo(m, x + 0.05, y + 0.09, z, 0.12, 0.06, 0.12, flores[Math.floor(r() * 5)]);
    }
  },
  /** Farol negro con tres globos blancos. */
  globos(m) {
    tubo(m, 0, 0, 0, 0.5, 0.16, 0.1, NEGRO);
    tubo(m, 0, 0, 0.5, 3.3, 0.06, 0.05, NEGRO);
    cubo(m, 0, 2.85, 0, 1, 0.06, 0.06, NEGRO);
    for (const [x, y] of [[-0.48, 3.12], [0.48, 3.12], [0, 3.52]]) bola(m, x, y, 0, 0.23, [1, 1, 0.96]);
  },
  /** Mástil con la bandera argentina o la de Misiones (roja, azul y blanca). */
  mastil(m, e) {
    tubo(m, 0, 0, 0, 9, 0.07, 0.04, [0.85, 0.86, 0.86]);
    const franjas: RGB[] = e < 0 ? [[0.45, 0.68, 0.9], [0.97, 0.97, 0.95], [0.45, 0.68, 0.9]] : [[0.8, 0.1, 0.14], [0.1, 0.2, 0.52], [0.97, 0.97, 0.95]], N = 7;
    const o = (t: number) => Math.sin(t * 6) * 0.12 * t;
    franjas.forEach((c, i) => {
      const y1 = 8.8 - i * 0.42, y0 = y1 - 0.42;
      for (let k = 0; k < N; k++) { const a = k / N, b = (k + 1) / N; m.cuadro([[0.06 + a * 1.9, y0 - a * 0.25, o(a)], [0.06 + b * 1.9, y0 - b * 0.25, o(b)], [0.06 + b * 1.9, y1 - b * 0.25, o(b)], [0.06 + a * 1.9, y1 - a * 0.25, o(a)]], [0, 0.3, 0.95], LISO, c); }
    });
  },
  /** Las farolas blancas de dos brazos de la Costanera. */
  farola(m) {
    const b: RGB = [0.92, 0.93, 0.92];
    tubo(m, 0, 0, 0, 0.35, 0.2, 0.14, b);
    tubo(m, 0, 0, 0.35, 5.4, 0.09, 0.07, b);
    miembro(m, [0, 5.2, -1.1], [0, 5.2, 1.1], 0.05, 0.05, b);
    for (const z of [-1.2, 1.2]) { tubo(m, 0, z, 5.1, 5.3, 0.42, 0.16, b, 12); cubo(m, 0, 5.06, z, 0.4, 0.05, 0.4, [1, 0.97, 0.84]); }
  },
  /** Banco de hormigón y tablas, mirando al río. */
  asiento(m) {
    const madera: RGB = [0.5, 0.29, 0.17];
    for (const x of [-0.75, 0.75]) cubo(m, x, 0, 0, 0.18, 0.42, 0.5, [0.7, 0.68, 0.64]);
    for (const z of [-0.17, 0, 0.17]) cubo(m, 0, 0.42, z, 2, 0.06, 0.14, madera);
    for (const y of [0.62, 0.8]) cubo(m, 0, y, -0.27, 2, 0.13, 0.05, madera);
    for (const x of [-0.75, 0.75]) cubo(m, x, 0.42, -0.31, 0.07, 0.5, 0.05, [0.3, 0.3, 0.3]);
  },
  /** Las letras POSADAS, blancas, para la foto. */
  letras(m) {
    // cada letra, en una grilla de 5 de ancho por 7 de alto: x, y, ancho, alto
    const L: Record<string, number[][]> = {
      P: [[0, 0, 1.2, 7], [1.2, 5.8, 3, 1.2], [1.2, 2.8, 3, 1.2], [3.8, 3.4, 1.2, 3]], O: [[0, 0.6, 1.2, 5.8], [3.8, 0.6, 1.2, 5.8], [0.6, 0, 3.8, 1.2], [0.6, 5.8, 3.8, 1.2]],
      S: [[0, 0, 4.4, 1.2], [3.8, 0.6, 1.2, 3], [0.6, 2.9, 3.8, 1.2], [0, 3.4, 1.2, 3], [0.6, 5.8, 4.4, 1.2]], A: [[0, 0, 1.2, 6.4], [3.8, 0, 1.2, 6.4], [0.6, 5.8, 3.8, 1.2], [1.2, 2.5, 2.6, 1.2]], D: [[0, 0, 1.2, 7], [1.2, 0, 2.8, 1.2], [1.2, 5.8, 2.8, 1.2], [3.8, 0.6, 1.2, 5.8]],
    };
    const u = 0.34, paso = 6.1 * u, blanco: RGB = [0.98, 0.98, 0.96], ancho = 7 * paso;
    cubo(m, 0, 0, 0, ancho + 0.6, 0.3, 1.3, [0.55, 0.53, 0.5]);
    [...'POSADAS'].forEach((c, i) => {
      // de frente, la derecha del que mira es el lado de las x negativas
      for (const [x, y, w, h] of L[c]) cubo(m, ancho / 2 - (i * paso + (x + w / 2 + 0.55) * u), 0.3 + y * u, 0, w * u, h * u, 0.55, blanco);
    });
  },
  /** Colectivo urbano: el frente es hacia adelante (z positivo). */
  colectivo(m, e) {
    const [base, banda, techo] = ([[[0.93, 0.72, 0.08], [0.93, 0.72, 0.08], [0.95, 0.8, 0.3]], [[0.13, 0.42, 0.24], [0.92, 0.92, 0.88], [0.94, 0.94, 0.92]], [[0.93, 0.93, 0.92], [0.14, 0.24, 0.55], [0.94, 0.94, 0.93]]] as [RGB, RGB, RGB][])[e % 3];
    const vidrio: RGB = [0.07, 0.1, 0.13], L = 10.4, w = 2.45;
    cubo(m, 0, 0.35, 0, w, 0.85, L, base);
    cubo(m, 0, 1.2, 0, w, 0.22, L, e % 3 ? [0.75, 0.14, 0.12] : banda);
    cubo(m, 0, 1.42, 0, w - 0.02, 1.1, L - 0.04, vidrio);
    cubo(m, 0, 2.52, 0, w, 0.42, L, banda);
    cubo(m, 0, 2.94, 0, w - 0.2, 0.1, L - 0.3, techo);
    cubo(m, 0, 3.04, -1.4, 1.5, 0.24, 2.4, techo);
    for (let k = 0; k <= 7; k++) for (const s of [-1, 1]) cubo(m, s * (w / 2), 1.42, -L / 2 + 0.1 + (k * (L - 0.2)) / 7, 0.03, 1.1, 0.14, banda);
    for (const z of [L / 2 - 1.1, 0.2]) { cubo(m, w / 2 + 0.01, 0.42, z, 0.03, 2, 1.05, vidrio); cubo(m, w / 2 + 0.03, 0.42, z, 0.02, 2, 0.06, base); }   // las puertas, del lado de la vereda
    cubo(m, 0, 1.3, L / 2, w - 0.2, 1.25, 0.05, vidrio);
    cubo(m, 0, 2.58, L / 2, 1.7, 0.3, 0.06, [0.05, 0.05, 0.05]);
    for (let k = 0; k < 9; k++) if (k !== 2) cubo(m, 0.65 - k * 0.16, 2.65, L / 2 + 0.04, 0.09, 0.15, 0.02, [1, 0.45, 0.1]);   // el cartel del ramal
    for (const s of [-1, 1]) { cubo(m, s * 0.9, 0.7, L / 2, 0.4, 0.2, 0.06, [1, 0.97, 0.85]); cubo(m, s * 0.95, 0.8, -L / 2, 0.3, 0.3, 0.05, [0.65, 0.08, 0.06]); for (const z of [L / 2 - 2.4, -L / 2 + 2.5]) miembro(m, [s * 0.95, 0.48, z], [s * 1.25, 0.48, z], 0.48, 0.48, NEGRO, 12), miembro(m, [s * 1.25, 0.48, z], [s * 1.26, 0.48, z], 0.48, 0.02, [0.3, 0.3, 0.3], 12); }
    cubo(m, 0, 0.35, L / 2, w, 0.25, 0.1, [0.12, 0.12, 0.13]);
  },
};
/** Las que cambian de color o de dibujo según su número. */
const VARIAN: Partial<Record<TipoHito, number>> = { colectivo: 3, kiosco: 5, cantero: 9 };

export function levantarPaseos(e: Escena, ciudad: Ciudad, sembrar: Sembrar) {
  const mate = new StandardMaterial('paseos', e.escena);
  mate.diffuseColor = new Color3(0.78, 0.78, 0.78);   // lo blanco, al sol, no llega a encandilar
  mate.specularColor = new Color3(0.12, 0.12, 0.12);
  mate.specularPower = 50;
  mate.maxSimultaneousLights = 5;
  mate.backFaceCulling = false;
  new CorteDeVista(mate);
  const grupos = new Map<string, Hito[]>();
  for (const h of ciudad.paseos.hitos) {
    const v = VARIAN[h.t], k = `${h.t} ${v ? h.e % v : h.e}`;
    (grupos.get(k) ?? grupos.set(k, []).get(k)!).push(h);
  }
  for (const [nombre, l] of grupos) {
    const m = new Malla();
    PIEZAS[l[0].t](m, l[0].e);
    const q = m.crear(nombre, mate, e);
    q.unfreezeWorldMatrix();
    sembrar(q, l.map((h) => Matrix.Compose(Vector3.One(), Quaternion.RotationAxis(Vector3.Up(), h.r), new Vector3(h.x, 0.05, h.z))));
  }
}
