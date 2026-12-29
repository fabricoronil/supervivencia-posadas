/**
 * Los muebles, armados con cajas de colores. Cada función dibuja uno con sus medidas: "x" va a lo ancho, "y" hacia
 * arriba y "z" hacia el frente; el (0, 0) es el centro del mueble en el piso.
 */
import type { Mueble, TipoMueble } from '../../reglas/interiores';
import { ALTO_PISO } from '../../reglas/altura';
import type { RGB } from './ajustes';
import type { Malla } from './malla';

export type Pieza = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: RGB, arriba?: RGB) => void;
interface Obra { b: Pieza; w: number; f: number; e: number; /** elige uno de la lista, siempre el mismo para este mueble */ de: <T>(l: readonly T[], k?: number) => T }

const MADERA: RGB[] = [[0.5, 0.32, 0.18], [0.38, 0.23, 0.13], [0.64, 0.46, 0.28], [0.72, 0.6, 0.44]], TELA: RGB[] = [[0.6, 0.2, 0.17], [0.23, 0.36, 0.46], [0.36, 0.44, 0.26], [0.62, 0.47, 0.25], [0.44, 0.31, 0.44]];
const BLANCO: RGB = [0.93, 0.93, 0.9], METAL: RGB = [0.6, 0.62, 0.64], NEGRO: RGB = [0.09, 0.09, 0.1], LOZA: RGB = [0.97, 0.97, 0.95], CREMA: RGB = [0.9, 0.85, 0.74];
const ENVASES: RGB[] = [[0.78, 0.16, 0.13], [0.92, 0.7, 0.15], [0.17, 0.42, 0.67], [0.24, 0.52, 0.27], [0.92, 0.9, 0.85], [0.86, 0.44, 0.13]], REMEDIOS: RGB[] = [[0.95, 0.96, 0.96], [0.62, 0.83, 0.88], [0.9, 0.3, 0.3], [0.96, 0.95, 0.9], [0.4, 0.7, 0.55]];
const oscuro = (c: RGB, k: number): RGB => [c[0] * k, c[1] * k, c[2] * k];

const patas = (o: Obra, w: number, f: number, y: number, c: RGB, g = 0.06, x = 0, z = 0) => { for (const a of [-1, 1]) for (const b of [-1, 1]) { const px = x + a * (w / 2 - g), pz = z + b * (f / 2 - g); o.b(px - g / 2, px + g / 2, 0, y, pz - g / 2, pz + g / 2, c); } };
/** Una fila de cosas sobre un estante. */
function fila(o: Obra, x0: number, x1: number, y: number, z0: number, z1: number, l: readonly RGB[], alto = 0.24, k = 0) {
  let x = x0, i = Math.floor(o.e * 97) + k * 7;
  while (x < x1 - 0.08) {
    const a = 0.09 + ((i * 37) % 11) * 0.012;
    if ((i * 53) % 9 > 1) o.b(x, Math.min(x1, x + a), y, y + alto * (0.6 + ((i * 29) % 10) * 0.04), z0, z1, l[(i * 31) % l.length]);
    x += a + 0.015; i++;
  }
}
function silla(o: Obra, x: number, z: number, mira: number, c: RGB) {
  patas(o, 0.42, 0.42, 0.44, oscuro(c, 0.7), 0.04, x, z);
  o.b(x - 0.21, x + 0.21, 0.42, 0.47, z - 0.21, z + 0.21, c);
  o.b(x - 0.21, x + 0.21, 0.47, 0.92, z - mira * 0.21 - 0.02, z - mira * 0.21 + 0.02, c);
}
function acostarse(o: Obra, colcha: RGB, armazon: RGB) {
  const { b, w, f } = o, a = w / 2, z = f / 2;
  b(-a, a, 0, 0.95, -z, -z + 0.08, armazon); b(-a, a, 0.12, 0.3, -z + 0.08, z, armazon); b(-a + 0.03, a - 0.03, 0.3, 0.5, -z + 0.08, z - 0.03, BLANCO);
  b(-a, a, 0.3, 0.54, -z + 0.75, z, colcha, oscuro(colcha, 1.15)); b(-a, a, 0.5, 0.56, -z + 0.68, -z + 0.85, oscuro(colcha, 1.35));
  const n = w > 1.2 ? 2 : 1, p = (w - 0.2) / n; for (let k = 0; k < n; k++) b(-a + 0.1 + k * p + 0.03, -a + 0.1 + (k + 1) * p - 0.03, 0.5, 0.62, -z + 0.14, -z + 0.54, LOZA);
}
function estanteria(o: Obra, l: readonly RGB[], c: RGB, alto = 1.9, pisos = 4) {
  const { b, w, f } = o, a = w / 2, z = f / 2;
  b(-a, a, 0, alto, -z, -z + 0.04, oscuro(c, 0.7)); b(-a, -a + 0.04, 0, alto, -z, z, c); b(a - 0.04, a, 0, alto, -z, z, c); b(-a, a, alto, alto + 0.04, -z, z, c);
  for (let k = 0; k < pisos; k++) { const y = 0.08 + (k * (alto - 0.1)) / pisos; b(-a, a, y, y + 0.03, -z, z, c); fila(o, -a + 0.06, a - 0.06, y + 0.03, -z + 0.05, z - 0.06, l, (alto / pisos) * 0.85, k); }
}
const ESCALONES = 16;
/** Un tramo derecho: sube de -z a +z hasta el piso de arriba. `e` dice de qué lado va la baranda. */
function escalera(o: Obra) {
  const { b, w, f } = o, a = w / 2, z = f / 2, alto = ALTO_PISO / ESCALONES, hondo = f / ESCALONES, c = MADERA[1], viga = oscuro(c, 0.62);
  for (let k = 0; k < ESCALONES; k++) {
    const y = (k + 1) * alto, z0 = -z + k * hondo;
    b(-a + 0.05, a - 0.05, y - 0.05, y, z0 - 0.03, z0 + hondo, c, oscuro(c, k % 2 ? 1.45 : 1.6));       // huella
    b(-a + 0.05, a - 0.05, y - alto, y - 0.05, z0 + 0.01, z0 + 0.03, oscuro(c, 0.95));                    // contrahuella
    for (const s of [-1, 1]) b(s < 0 ? -a : a - 0.05, s < 0 ? -a + 0.05 : a, Math.max(0, y - alto - 0.28), y + 0.02, z0, z0 + hondo, viga);
  }
  const lado = o.e < 0.5 ? a - 0.03 : -a + 0.03;
  for (let k = 0; k < ESCALONES; k++) {
    const y = (k + 1) * alto, z0 = -z + k * hondo;
    if (y + 0.9 > ALTO_PISO + 0.05) break;
    if (k % 2 === 0) b(lado - 0.02, lado + 0.02, y, y + 0.86, z0 + 0.06, z0 + 0.1, viga);
    for (let q = 0; q < 4; q++) b(lado - 0.035, lado + 0.035, y + 0.8 + (q * alto) / 4, y + 0.88 + ((q + 1) * alto) / 4, z0 + (q * hondo) / 4, z0 + ((q + 1) * hondo) / 4, c, oscuro(c, 1.3));   // en pedacitos, para que suba parejo
  }
}
/** El hueco de la escalera visto desde arriba: el canto del piso y la baranda, abierta en la punta por donde se sale. */
function hueco(o: Obra) {
  const { b, w, f } = o, a = w / 2, z = f / 2, c = MADERA[1], canto: RGB = [0.7, 0.66, 0.58];
  for (const s of [-1, 1]) b(s < 0 ? -a - 0.04 : a, s < 0 ? -a : a + 0.04, -0.4, 0.012, -z, z, canto);
  for (const s of [-1, 1]) b(-a, a, -0.4, s < 0 ? 0.012 : 0.004, s < 0 ? -z - 0.04 : z, s < 0 ? -z : z + 0.04, canto);
  const lado = o.e < 0.5 ? a + 0.04 : -a - 0.04, palos = Math.round(f / 0.26);
  for (let k = 0; k <= palos; k++) { const q = -z + (k * f) / palos, g = k === 0 || k === palos ? 0.045 : 0.018; b(lado - g, lado + g, 0, k === palos ? 1 : 0.88, q - g, q + g, k === palos ? c : oscuro(c, 0.75)); }
  b(lado - 0.04, lado + 0.04, 0.88, 0.95, -z, z, c, oscuro(c, 1.4));
  const n = Math.round(w / 0.25);
  for (let k = 0; k <= n; k++) { const q = -a + (k * w) / n; b(q - 0.018, q + 0.018, 0, 0.88, -z - 0.06, -z - 0.024, oscuro(c, 0.75)); }
  b(-a - 0.04, a + 0.04, 0.88, 0.95, -z - 0.08, -z, c, oscuro(c, 1.4));
}
const DIBUJOS: Record<TipoMueble, (o: Obra) => void> = {
  sofa: (o) => { const { b, w, f } = o, c = o.de(TELA), a = w / 2, z = f / 2; b(-a, a, 0.1, 0.4, -z, z, c); b(-a, a, 0.4, 0.86, -z, -z + 0.22, c); for (const s of [-1, 1]) b(s < 0 ? -a : a - 0.18, s < 0 ? -a + 0.18 : a, 0.1, 0.62, -z, z, oscuro(c, 0.86)); for (const s of [0, 1]) b(-a + 0.2 + s * (a - 0.19), -0.02 + s * (a - 0.18), 0.4, 0.52, -z + 0.22, z - 0.02, oscuro(c, 1.18)); b(-a + 0.25, -a + 0.6, 0.52, 0.8, -z + 0.24, -z + 0.36, o.de(TELA, 2)); },
  tele: (o) => { const { b, w, f } = o, c = o.de(MADERA), a = w / 2, z = f / 2; b(-a, a, 0.08, 0.5, -z, z, c); for (const s of [-1, 1]) b(s < 0 ? -a + 0.04 : 0.02, s < 0 ? -0.02 : a - 0.04, 0.13, 0.45, z, z + 0.015, oscuro(c, 1.25)); b(-0.12, 0.12, 0.5, 0.56, -0.08, 0.08, NEGRO); b(-a * 0.72, a * 0.72, 0.56, 1.15, -0.03, 0.03, NEGRO); b(-a * 0.68, a * 0.68, 0.59, 1.12, 0.03, 0.035, [0.17, 0.2, 0.25]); },
  biblioteca: (o) => estanteria(o, [...TELA, ...ENVASES], o.de(MADERA), 1.85, 5),
  planta: (o) => { const { b } = o, v: RGB = [0.2, 0.42, 0.17]; b(-0.16, 0.16, 0, 0.32, -0.16, 0.16, [0.66, 0.34, 0.22]); for (let k = 0; k < 7; k++) { const t = k * 0.9 + o.e * 6, d = 0.16, y = 0.45 + k * 0.1; b(Math.cos(t) * d - 0.12, Math.cos(t) * d + 0.12, y, y + 0.1, Math.sin(t) * d - 0.12, Math.sin(t) * d + 0.12, oscuro(v, 0.8 + (k % 3) * 0.25)); } b(-0.02, 0.02, 0.32, 1.05, -0.02, 0.02, [0.32, 0.24, 0.14]); },
  mesa: (o) => { const { b, w, f } = o, c = o.de(MADERA), n = w > 1.2 ? 2 : 1; patas(o, w, f, 0.72, oscuro(c, 0.8)); b(-w / 2, w / 2, 0.72, 0.77, -f / 2, f / 2, c, oscuro(c, 1.2)); for (let k = 0; k < n; k++) for (const s of [-1, 1]) if (s > 0 || o.e < 0.85) silla(o, (k - (n - 1) / 2) * 0.62, s * (f / 2 + 0.16), -s, oscuro(c, 0.9)); b(-0.12, 0.12, 0.77, 0.79, -0.12, 0.12, LOZA); b(0.2, 0.27, 0.77, 0.92, 0.05, 0.12, o.de(ENVASES)); },
  mesada: (o) => { const { b, w, f } = o, c = o.de([BLANCO, ...MADERA]), a = w / 2, z = f / 2, n = Math.round(w / 0.5); b(-a, a, 0.08, 0.86, -z, z, c); b(-a, a, 0.86, 0.91, -z, z + 0.03, [0.42, 0.41, 0.4], [0.58, 0.57, 0.55]); for (let k = 0; k < n; k++) b(-a + (k * w) / n + 0.02, -a + ((k + 1) * w) / n - 0.02, 0.14, 0.82, z, z + 0.015, oscuro(c, 1.12)); b(-0.28, 0.22, 0.905, 0.915, -0.16, 0.18, METAL); b(-0.05, -0.01, 0.91, 1.16, -0.24, -0.2, METAL); b(-a, a, 1.45, 2.05, -z, -z + 0.32, c); fila(o, a - 0.6, a - 0.1, 0.91, -0.2, 0, ENVASES, 0.2); },
  hornalla: (o) => { const { b, w, f } = o, a = w / 2, z = f / 2; b(-a, a, 0.04, 0.88, -z, z, BLANCO); b(-a + 0.06, a - 0.06, 0.2, 0.62, z, z + 0.02, NEGRO); b(-a, a, 0.88, 0.9, -z, z, [0.25, 0.25, 0.26]); for (const x of [-1, 1]) for (const y of [-1, 1]) b(x * 0.15 - 0.09, x * 0.15 + 0.09, 0.9, 0.925, y * 0.14 - 0.09, y * 0.14 + 0.09, NEGRO); b(-0.26, -0.04, 0.925, 1.08, -0.25, -0.03, METAL); },
  heladera: (o) => { const { b, w, f } = o, c = o.de([BLANCO, BLANCO, METAL]), a = w / 2, z = f / 2; b(-a, a, 0.05, 1.75, -z, z, c); b(-a, a, 1.18, 1.2, z, z + 0.005, NEGRO); for (const y of [0.75, 1.3]) b(-a + 0.05, -a + 0.09, y, y + 0.32, z, z + 0.05, oscuro(METAL, 0.7)); b(0.05, 0.16, 1.42, 1.54, z, z + 0.01, ENVASES[0]); },
  alacena: (o) => estanteria(o, ENVASES, o.de(MADERA), 1.8, 4),
  cama: (o) => acostarse(o, o.de(TELA), o.de(MADERA)),
  catre: (o) => acostarse(o, [0.42, 0.42, 0.4], oscuro(METAL, 0.6)),
  mesaluz: (o) => { const { b, w, f } = o, c = o.de(MADERA); b(-w / 2, w / 2, 0.08, 0.52, -f / 2, f / 2, c); b(-w / 2 + 0.04, w / 2 - 0.04, 0.3, 0.46, f / 2, f / 2 + 0.015, oscuro(c, 1.3)); b(-0.03, 0.03, 0.52, 0.72, -0.03, 0.03, METAL); b(-0.12, 0.12, 0.72, 0.93, -0.12, 0.12, [1, 0.9, 0.66]); },
  ropero: (o) => { const { b, w, f } = o, c = o.de(MADERA), a = w / 2, z = f / 2, n = w > 1.4 ? 3 : 2; b(-a, a, 0.06, 2.02, -z, z, c); b(-a - 0.03, a + 0.03, 2.02, 2.08, -z, z + 0.03, oscuro(c, 0.8)); for (let k = 0; k < n; k++) { const x = -a + (k * w) / n; b(x + 0.02, x + w / n - 0.02, 0.12, 1.98, z, z + 0.02, oscuro(c, 1.18)); b(x + w / n - 0.08, x + w / n - 0.05, 0.95, 1.12, z + 0.02, z + 0.05, METAL); } },
  inodoro: (o) => { const { b, w, f } = o, a = w / 2, z = f / 2; b(-a * 0.95, a * 0.95, 0.38, 0.8, -z, -z + 0.18, LOZA); b(-a * 0.6, a * 0.6, 0, 0.34, -z + 0.12, z - 0.12, oscuro(LOZA, 0.92)); b(-a * 0.85, a * 0.85, 0.34, 0.42, -z + 0.18, z, LOZA); b(-a * 0.5, a * 0.5, 0.42, 0.425, -z + 0.26, z - 0.08, [0.5, 0.6, 0.65]); },
  lavabo: (o) => { const { b, w, f } = o, a = w / 2, z = f / 2; b(-0.09, 0.09, 0, 0.72, -z, -z + 0.2, oscuro(LOZA, 0.9)); b(-a, a, 0.72, 0.88, -z, z, LOZA); b(-a + 0.08, a - 0.08, 0.88, 0.885, -z + 0.12, z - 0.06, [0.62, 0.72, 0.76]); b(-0.02, 0.02, 0.88, 1.02, -z + 0.03, -z + 0.12, METAL); b(-a, a, 1.25, 1.85, -z - 0.02, -z + 0.08, BLANCO); b(-a + 0.05, a - 0.05, 1.3, 1.8, -z + 0.08, -z + 0.09, [0.66, 0.79, 0.84]); },
  ducha: (o) => { const { b, w, f } = o, a = w / 2, z = f / 2; b(-a, a, 0, 0.12, -z, z, LOZA, [0.8, 0.86, 0.88]); b(-0.02, 0.02, 0.9, 2, -z, -z + 0.03, METAL); b(-0.1, 0.1, 1.98, 2.02, -z, -z + 0.24, METAL); b(-a, a, 0.3, 1.95, z - 0.02, z, [0.56, 0.75, 0.8]); b(-a, a, 1.95, 1.99, z - 0.03, z + 0.01, METAL); },
  estante: (o) => estanteria(o, ENVASES, METAL, 1.9, 4),
  exhibidora: (o) => { const { b, w, f } = o, a = w / 2, z = f / 2; b(-a, a, 0, 0.35, -z, z, [0.75, 0.16, 0.13]); b(-a, a, 0.35, 1.95, -z, -z + 0.08, BLANCO); b(-a, a, 1.8, 2, -z, z, [0.75, 0.16, 0.13]); for (const x of [-a, a - 0.05]) b(x, x + 0.05, 0.35, 1.8, -z, z, BLANCO); for (let k = 0; k < 3; k++) { const y = 0.37 + k * 0.48; b(-a, a, y, y + 0.02, -z, z - 0.08, METAL); fila(o, -a + 0.08, a - 0.08, y + 0.02, -0.1, z - 0.14, ENVASES, 0.34, k); } },
  gondola: (o) => { const { b, w, f } = o, a = w / 2, z = f / 2; b(-a, a, 0, 1.45, -0.03, 0.03, CREMA); b(-a, a, 0, 0.14, -z, z, METAL); for (let k = 0; k < 3; k++) { const y = 0.14 + k * 0.45, d = z - k * 0.1; b(-a, a, y, y + 0.03, -d, d, METAL); fila(o, -a + 0.04, a - 0.04, y + 0.03, 0.05, d - 0.04, ENVASES, 0.34, k); fila(o, -a + 0.04, a - 0.04, y + 0.03, -d + 0.04, -0.05, ENVASES, 0.34, k + 3); } for (const x of [-a, a - 0.04]) b(x, x + 0.04, 0, 1.45, -z, z, CREMA); },
  mostrador: (o) => { const { b, w, f } = o, c = o.de(MADERA), a = w / 2, z = f / 2; b(-a, a, 0, 0.98, -z, z, c); b(-a - 0.05, a + 0.05, 0.98, 1.04, -z, z + 0.06, oscuro(c, 0.65), oscuro(c, 1.3)); for (let k = 0; k < Math.round(w / 0.8); k++) b(-a + 0.06 + k * 0.8, -a + 0.76 + k * 0.8, 0.14, 0.86, z, z + 0.02, oscuro(c, 1.15)); b(a - 0.6, a - 0.2, 1.04, 1.18, -0.16, 0.16, [0.25, 0.26, 0.28]); b(a - 0.55, a - 0.25, 1.18, 1.4, -0.04, 0, NEGRO); fila(o, -a + 0.1, 0, 1.04, -0.12, 0.05, ENVASES, 0.22); },
  perchero: (o) => { const { b, w } = o, a = w / 2; b(-a, a, 1.5, 1.54, -0.02, 0.02, METAL); fila(o, -a, a, 0.7, -0.2, 0.2, TELA, 0.8); },
  camilla: (o) => { const { b, w, f } = o, a = w / 2, z = f / 2; patas(o, w, f, 0.62, METAL); b(-a, a, 0.62, 0.76, -z, z, [0.32, 0.55, 0.58], [0.42, 0.68, 0.71]); b(-a + 0.05, a - 0.05, 0.76, 0.86, -z + 0.05, -z + 0.42, LOZA); b(-a, a, 0.76, 0.775, -0.1, z - 0.1, BLANCO); },
  botiquinero: (o) => { estanteria(o, REMEDIOS, BLANCO, 1.7, 4); o.b(-0.03, 0.03, 1.8, 2, 0, 0.03, [0.8, 0.1, 0.1]); o.b(-0.1, 0.1, 1.87, 1.93, 0, 0.03, [0.8, 0.1, 0.1]); },
  escritorio: (o) => { const { b, w, f } = o, c = o.de(MADERA), a = w / 2, z = f / 2; b(-a, a, 0.72, 0.77, -z, z, c, oscuro(c, 1.25)); b(-a, -a + 0.4, 0, 0.72, -z, z, oscuro(c, 0.9)); b(a - 0.05, a, 0, 0.72, -z, z, oscuro(c, 0.9)); b(0, 0.5, 0.86, 1.18, -0.14, -0.1, NEGRO); b(0.2, 0.3, 0.77, 0.88, -0.16, -0.08, NEGRO); b(0.02, 0.48, 0.77, 0.79, 0.03, 0.18, [0.3, 0.3, 0.31]); b(-0.55, -0.32, 0.77, 0.81, -0.12, 0.2, LOZA); silla(o, 0.2, z + 0.3, -1, [0.2, 0.21, 0.23]); },
  archivo: (o) => { const { b, w, f } = o, c: RGB = o.de([[0.45, 0.5, 0.47], [0.6, 0.58, 0.52]]), a = w / 2, z = f / 2; b(-a, a, 0, 1.35, -z, z, c); for (let i = 0; i < 2; i++) for (let k = 0; k < 4; k++) { const x = -a + i * a, y = 0.05 + k * 0.32; b(x + 0.02, x + a - 0.02, y, y + 0.29, z, z + 0.015, oscuro(c, 1.2)); b(x + a / 2 - 0.08, x + a / 2 + 0.08, y + 0.18, y + 0.21, z + 0.015, z + 0.04, METAL); } fila(o, -a + 0.1, a - 0.2, 1.35, -0.12, 0.12, REMEDIOS, 0.2); },
  sillas: (o) => { const n = Math.round(o.w / 0.55), c = o.de(TELA); for (let k = 0; k < n; k++) silla(o, -o.w / 2 + 0.27 + k * 0.55, 0, 1, c); },
  banco: (o) => { const { b, w, f } = o, c = MADERA[1], a = w / 2, z = f / 2; b(-a, a, 0.4, 0.46, -z + 0.08, z - 0.04, c, oscuro(c, 1.35)); b(-a, a, 0.46, 0.98, -z, -z + 0.06, c); for (const x of [-a, a - 0.07]) b(x, x + 0.07, 0, 0.98, -z, z, oscuro(c, 0.8)); },
  altar: (o) => { const { b, w, f } = o, a = w / 2, z = f / 2; b(-a - 0.8, a + 0.8, 0, 0.14, -z - 0.7, z + 0.8, [0.72, 0.68, 0.62]); b(-a, a, 0.14, 1, -z, z, LOZA); b(-a - 0.08, a + 0.08, 1, 1.07, -z - 0.05, z + 0.05, [0.85, 0.8, 0.7]); b(-0.3, 0.3, 0.2, 1.075, -z - 0.06, z + 0.06, [0.6, 0.14, 0.14]); b(-0.08, 0.08, 1.07, 2.3, -z - 0.5, -z - 0.36, MADERA[1]); b(-0.5, 0.5, 1.72, 1.88, -z - 0.5, -z - 0.36, MADERA[1]); for (const x of [-a + 0.2, a - 0.2]) { b(x - 0.04, x + 0.04, 1.07, 1.35, -0.04, 0.04, LOZA); b(x - 0.02, x + 0.02, 1.35, 1.42, -0.02, 0.02, [1, 0.75, 0.25]); } },
  velas: (o) => { o.b(-0.3, 0.3, 0.7, 0.75, -0.2, 0.2, METAL); patas(o, 0.55, 0.4, 0.7, METAL, 0.04); for (let k = 0; k < 6; k++) { const x = -0.22 + (k % 3) * 0.22, z = k < 3 ? -0.09 : 0.09; o.b(x - 0.03, x + 0.03, 0.75, 0.88 + (k % 2) * 0.06, z - 0.03, z + 0.03, [0.86, 0.2, 0.15]); } },
  escalera, hueco, sacado: () => {},   // el que se sacó para poner la escalera: guarda su número
  torre: (o) => o.b(-2.38, 2.38, 0, 0.98, -2.38, 2.38, [0.96, 0.88, 0.78], [0.72, 0.62, 0.55]),
  // reja adelante, con las armas paradas adentro
  armero: (o) => {
    const { b, w, f } = o, a = w / 2, z = f / 2, c: RGB = [0.24, 0.29, 0.26], claro = oscuro(c, 1.35);
    b(-a, a, 0, 0.42, -z, z, c, claro); b(-a, a, 0.42, 1.98, -z, -z + 0.05, oscuro(c, 0.7)); b(-a, a, 1.92, 2.02, -z, z, c, claro);
    for (const x of [-a, a - 0.06]) b(x, x + 0.06, 0.42, 1.92, -z, z, c);
    for (const k of [0, 1]) b(-a + 0.05 + k * a, -0.03 + k * a, 0.08, 0.35, z, z + 0.015, claro);
    for (let k = 0; k < 4; k++) { const x = -a + 0.24 + (k * (w - 0.48)) / 3; if (k === 2 && o.e < 0.5) continue; b(x - 0.03, x + 0.03, 0.42, 0.82, -0.08, 0.02, MADERA[1]); b(x - 0.02, x + 0.02, 0.82, 1.5 + (k % 2) * 0.16, -0.06, -0.01, NEGRO); }
    for (let k = 0; k <= 10; k++) { const x = -a + 0.06 + (k * (w - 0.12)) / 10; b(x - 0.011, x + 0.011, 0.42, 1.92, z - 0.03, z - 0.008, METAL); }
    for (const y of [0.8, 1.3, 1.75]) b(-a, a, y, y + 0.03, z - 0.032, z - 0.004, METAL);
    b(-0.07, 0.07, 1.02, 1.16, z, z + 0.05, [0.78, 0.62, 0.2]); b(-0.04, 0.04, 1.16, 1.24, z + 0.01, z + 0.03, METAL);
  },
  locker: (o) => {
    const { b, w, f } = o, a = w / 2, z = f / 2, n = Math.max(2, Math.round(w / 0.4)), c: RGB = o.de([[0.33, 0.42, 0.5], [0.42, 0.47, 0.44]]);
    b(-a, a, 0.06, 1.85, -z, z, c, oscuro(c, 1.25)); b(-a + 0.03, a - 0.03, 0, 0.06, -z, z - 0.04, NEGRO);
    for (let k = 0; k < n; k++) {
      const x0 = -a + (k * w) / n + 0.015, x1 = -a + ((k + 1) * w) / n - 0.015;
      b(x0, x1, 0.1, 1.81, z, z + 0.02, oscuro(c, k % 2 ? 1.18 : 1.1));
      for (let q = 0; q < 3; q++) b(x0 + 0.06, x1 - 0.06, 1.55 + q * 0.07, 1.575 + q * 0.07, z + 0.02, z + 0.025, NEGRO);
      b(x1 - 0.07, x1 - 0.04, 0.95, 1.1, z + 0.02, z + 0.045, METAL);
    }
  },
  radiopolicial: (o) => {
    const { b, w, f } = o, a = w / 2, z = f / 2, c = MADERA[1];
    b(-a, a, 0.72, 0.77, -z, z, c, oscuro(c, 1.3)); b(-a, -a + 0.05, 0, 0.72, -z, z, c); b(a - 0.05, a, 0, 0.72, -z, z, c);
    b(-a + 0.12, 0.12, 0.77, 1.12, -z + 0.05, z - 0.14, [0.16, 0.18, 0.17], [0.26, 0.28, 0.27]); b(-a + 0.17, -0.12, 0.95, 1.07, z - 0.14, z - 0.13, [0.35, 0.85, 0.45]);
    for (let k = 0; k < 4; k++) b(-a + 0.18 + k * 0.12, -a + 0.23 + k * 0.12, 0.83, 0.88, z - 0.14, z - 0.12, METAL);
    b(0, 0.08, 0.83, 1.06, z - 0.14, z - 0.13, NEGRO); b(0.26, 0.38, 0.77, 0.8, -0.02, 0.1, NEGRO); b(0.31, 0.33, 0.8, 1.02, 0.03, 0.05, NEGRO); b(0.28, 0.36, 1.02, 1.12, 0, 0.08, METAL);
    b(-a + 0.2, -a + 0.22, 1.12, 1.9, -z + 0.08, -z + 0.1, NEGRO);
  },
  sillon: (o) => { const { b, w, f } = o, c = o.de(TELA), a = w / 2, z = f / 2; b(-a, a, 0.1, 0.42, -z, z, c); b(-a, a, 0.42, 0.98, -z, -z + 0.22, c); for (const s of [-1, 1]) b(s < 0 ? -a : a - 0.18, s < 0 ? -a + 0.18 : a, 0.1, 0.64, -z, z, oscuro(c, 0.84)); b(-a + 0.19, a - 0.19, 0.42, 0.53, -z + 0.22, z - 0.02, oscuro(c, 1.18)); b(-a + 0.22, a - 0.22, 0.86, 1, -z + 0.2, -z + 0.25, LOZA); },
  radio: (o) => { const { b, w, f } = o, c = o.de(MADERA), a = w / 2, z = f / 2; patas(o, w, f, 0.6, oscuro(c, 0.8), 0.05); b(-a, a, 0.6, 0.65, -z, z, c, oscuro(c, 1.2)); b(-a + 0.05, a - 0.05, 0.65, 0.88, -0.08, 0.1, [0.42, 0.22, 0.12]); for (const x of [-0.11, 0.11]) b(x - 0.06, x + 0.06, 0.7, 0.82, 0.1, 0.108, NEGRO); b(-0.03, 0.03, 0.8, 0.85, 0.1, 0.11, [0.9, 0.75, 0.35]); b(0.14, 0.15, 0.88, 1.2, -0.04, -0.03, METAL); },
  gauchito: (o) => {   // el altar con sus cintas coloradas
    const { b, w, f } = o, a = w / 2, z = f / 2, rojo: RGB = [0.76, 0.1, 0.09]; b(-a, a, 0, 0.78, -z, z, MADERA[1]); b(-a - 0.02, a + 0.02, 0.78, 0.82, -z, z + 0.04, rojo); b(-a, a, 0.5, 0.78, z, z + 0.012, rojo);
    b(-0.2, 0.2, 0.82, 1.42, -z, -z + 0.05, [0.5, 0.06, 0.05]); b(-0.2, 0.2, 1.42, 1.5, -z, 0, rojo); b(-0.055, 0.055, 0.82, 1.08, -0.1, 0, [0.2, 0.32, 0.55]); b(-0.065, 0.065, 1.02, 1.16, -0.11, 0.01, rojo); b(-0.04, 0.04, 1.16, 1.25, -0.09, -0.01, [0.8, 0.6, 0.46]); b(-0.045, 0.045, 1.24, 1.29, -0.1, 0, [0.14, 0.08, 0.05]);
    for (const [k, x] of [-0.28, -0.2, 0.2, 0.28].entries()) { b(x - 0.018, x + 0.018, 0.82, 0.92 + (k % 2) * 0.05, 0.02, 0.056, k % 2 ? LOZA : rojo); b(x - 0.008, x + 0.008, 0.92 + (k % 2) * 0.05, 0.95 + (k % 2) * 0.05, 0.03, 0.046, [1, 0.72, 0.22]); } for (const x of [-a + 0.04, -a + 0.12, a - 0.08]) b(x, x + 0.03, 0.18, 0.8, z + 0.04, z + 0.05, [0.86, 0.14, 0.12]); b(0.1, 0.16, 0.82, 1, -0.06, 0, [0.5, 0.2, 0.25]);
  },
  guitarra: (o) => { const { b } = o, c: RGB = [0.78, 0.46, 0.18]; b(-0.19, 0.19, 0.06, 0.4, -0.05, 0.05, c); b(-0.14, 0.14, 0.4, 0.62, -0.05, 0.05, oscuro(c, 0.95)); b(-0.05, 0.05, 0.36, 0.46, 0.05, 0.054, NEGRO); b(-0.025, 0.025, 0.5, 1.08, 0.03, 0.06, [0.25, 0.14, 0.08]); b(-0.045, 0.045, 1.08, 1.22, 0.02, 0.05, [0.2, 0.11, 0.06]); b(-0.05, 0.05, 0.16, 0.19, 0.05, 0.065, NEGRO); b(-0.2, 0.2, 0, 0.05, -0.16, 0.1, METAL); },
  bici: (o) => {
    const { b } = o, c = o.de(ENVASES); for (const x of [-0.55, 0.55]) for (let k = 0; k < 10; k++) { const t = (k / 10) * 6.283, px = x + Math.cos(t) * 0.31, py = 0.34 + Math.sin(t) * 0.31; b(px - 0.05, px + 0.05, py - 0.05, py + 0.05, -0.02, 0.02, NEGRO); }
    for (const x of [-0.55, 0.55]) b(x - 0.03, x + 0.03, 0.31, 0.37, -0.05, 0.05, METAL); const tubo = (x0: number, y0: number, x1: number, y1: number) => { for (let k = 0; k <= 6; k++) { const x = x0 + ((x1 - x0) * k) / 6, y = y0 + ((y1 - y0) * k) / 6; b(x - 0.05, x + 0.05, y - 0.03, y + 0.03, -0.018, 0.018, c); } };
    tubo(-0.55, 0.34, -0.2, 0.78); tubo(-0.2, 0.78, 0.4, 0.8); tubo(-0.05, 0.32, 0.4, 0.78); tubo(-0.05, 0.32, -0.2, 0.78); tubo(-0.55, 0.34, -0.05, 0.32); tubo(0.55, 0.34, 0.4, 0.85); b(-0.32, -0.08, 0.86, 0.92, -0.07, 0.07, NEGRO); b(0.36, 0.42, 0.94, 0.98, -0.26, 0.26, METAL); b(0.44, 0.7, 0.7, 0.9, -0.13, 0.13, [0.72, 0.55, 0.32]);
  },
  ventilador: (o) => { const { b } = o; b(-0.17, 0.17, 0, 0.04, -0.17, 0.17, LOZA); b(-0.02, 0.02, 0.04, 1, -0.02, 0.02, METAL); for (let k = 0; k < 12; k++) { const t = (k / 12) * 6.283; b(Math.cos(t) * 0.21 - 0.05, Math.cos(t) * 0.21 + 0.05, 1.12 + Math.sin(t) * 0.21 - 0.012, 1.12 + Math.sin(t) * 0.21 + 0.012, -0.02, 0.08, LOZA); } for (const [x, y] of [[0.08, 0.05], [-0.09, 0.04], [0.01, -0.1]]) b(x - 0.06, x + 0.06, 1.12 + y - 0.05, 1.12 + y + 0.05, 0.02, 0.03, [0.35, 0.55, 0.7]); b(-0.04, 0.04, 1.08, 1.16, -0.1, 0.05, METAL); },
  juguetes: (o) => {
    const { b, w, f } = o, a = w / 2, z = f / 2; b(-a + 0.05, 0.12, 0, 0.36, -z, 0.06, [0.86, 0.68, 0.2], [0.35, 0.27, 0.1]); for (let k = 0; k < 5; k++) b(-a + 0.1 + k * 0.1, -a + 0.19 + k * 0.1, 0.3, 0.42 + (k % 3) * 0.05, -z + 0.06, -0.04, ENVASES[k]);
    b(0.2, 0.34, 0, 0.22, -0.12, 0.02, [0.55, 0.36, 0.2]); b(0.21, 0.33, 0.22, 0.34, -0.11, 0.01, [0.62, 0.42, 0.25]); for (const x of [0.19, 0.31]) b(x, x + 0.04, 0.33, 0.38, -0.07, -0.03, [0.5, 0.32, 0.18]);   // el oso
    for (const [k, [x, q]] of [[-0.3, 0.2], [-0.18, 0.22], [-0.24, 0.14], [0.05, 0.24], [0.4, 0.2]].entries()) b(x, x + 0.09, k === 2 ? 0.09 : 0, k === 2 ? 0.18 : 0.09, q, q + 0.09, ENVASES[(k + 2) % 6]); b(0.24, 0.46, 0.03, 0.1, 0.12, 0.22, [0.8, 0.12, 0.1]); b(0.29, 0.4, 0.1, 0.15, 0.13, 0.21, [0.6, 0.75, 0.85]);
  },
  lavarropas: (o) => { const { b, w, f } = o, a = w / 2, z = f / 2; b(-a, a, 0.03, 0.88, -z, z, BLANCO); b(-a, a, 0.76, 0.86, z, z + 0.01, [0.72, 0.75, 0.78]); b(a - 0.17, a - 0.08, 0.77, 0.85, z + 0.01, z + 0.03, METAL); for (const [r, c, q] of [[0.2, METAL, 0.012], [0.16, [0.12, 0.15, 0.19] as RGB, 0.02]] as [number, RGB, number][]) { b(-r, r, 0.44 - r * 0.7, 0.44 + r * 0.7, z, z + q, c); b(-r * 0.7, r * 0.7, 0.44 - r, 0.44 + r, z, z + q, c); } b(-a + 0.08, -a + 0.2, 0.88, 1.08, -0.12, 0, ENVASES[2]); },
  comoda: (o) => { const { b, w, f } = o, c = o.de(MADERA), a = w / 2, z = f / 2; b(-a, a, 0.06, 0.88, -z, z, c, oscuro(c, 1.2)); for (let k = 0; k < 3; k++) for (const s of [0, 1]) { const x = -a + 0.03 + s * (a - 0.01); b(x, x + a - 0.05, 0.12 + k * 0.25, 0.34 + k * 0.25, z, z + 0.018, oscuro(c, 1.2)); b(x + a / 2 - 0.06, x + a / 2 + 0.01, 0.21 + k * 0.25, 0.24 + k * 0.25, z + 0.018, z + 0.04, METAL); } b(-0.32, 0.32, 0.92, 1.62, -z, -z + 0.04, oscuro(c, 0.8)); b(-0.28, 0.28, 0.96, 1.58, -z + 0.04, -z + 0.045, [0.66, 0.79, 0.84]); fila(o, 0.32, a - 0.04, 0.88, -0.1, 0.06, REMEDIOS, 0.16); },
  cuna: (o) => { const { b, w, f } = o, a = w / 2, z = f / 2, c: RGB = [0.94, 0.92, 0.86]; for (const x of [-a, a - 0.04]) b(x, x + 0.04, 0, 1, -z, z, c); for (const q of [-z, z - 0.03]) { b(-a, a, 0.93, 0.98, q, q + 0.03, c); b(-a, a, 0.32, 0.37, q, q + 0.03, c); for (let k = 1; k < 10; k++) b(-a + (k * w) / 10 - 0.012, -a + (k * w) / 10 + 0.012, 0.37, 0.93, q + 0.005, q + 0.025, c); } b(-a + 0.04, a - 0.04, 0.34, 0.46, -z + 0.03, z - 0.03, LOZA); b(-a * 0.2, a - 0.05, 0.46, 0.5, -z + 0.04, z - 0.04, o.de([[0.6, 0.78, 0.9], [0.95, 0.75, 0.78], [0.95, 0.88, 0.6]] as RGB[])); b(-a + 0.12, -a + 0.26, 0.46, 0.6, -0.06, 0.08, [0.6, 0.4, 0.24]); },
  tender: (o) => { const { b, w } = o, a = w / 2; for (const x of [-a, a - 0.03]) { b(x, x + 0.03, 0, 1.2, -0.2, -0.17, METAL); b(x, x + 0.03, 0, 1.2, 0.17, 0.2, METAL); } for (const z of [-0.19, 0, 0.19]) b(-a, a, 1.19, 1.205, z - 0.006, z + 0.006, METAL); for (let k = 0; k < 4; k++) { const x = -a + 0.08 + k * ((w - 0.2) / 4), z = [-0.19, 0.19, 0, 0.19][k]; b(x, x + 0.26, 1.2 - 0.4 - (k % 2) * 0.15, 1.21, z - 0.012, z + 0.012, k === 2 ? LOZA : o.de(TELA, k)); } },
  parrilla: (o) => { const { b, w, f } = o, a = w / 2, z = f / 2, l: RGB = [0.62, 0.3, 0.2]; b(-a, -a + 0.16, 0, 1.1, -z, z, l); b(a - 0.16, a, 0, 1.1, -z, z, l); b(-a, a, 0, 1.9, -z, -z + 0.12, l, oscuro(l, 0.8)); b(-a, a, 0.5, 0.62, -z + 0.12, z, [0.5, 0.48, 0.45], [0.2, 0.18, 0.17]); b(-a, a, 1.7, 1.95, -z, z * 0.5, l); for (let k = 0; k < 9; k++) { const x = -a + 0.24 + k * ((w - 0.48) / 8); b(x - 0.01, x + 0.01, 0.86, 0.88, -z + 0.14, z - 0.04, NEGRO); } b(-0.3, -0.06, 0.88, 0.93, -0.14, 0.02, [0.42, 0.17, 0.1]); b(0.08, 0.3, 0.88, 0.92, -0.08, 0.06, [0.5, 0.22, 0.12]); for (let k = 0; k < 6; k++) b(-0.42 + k * 0.14, -0.33 + k * 0.14, 0.62, 0.68, -0.12 + (k % 2) * 0.12, -0.02 + (k % 2) * 0.12, [0.13, 0.12, 0.12]); fila(o, -a + 0.2, a - 0.2, 0, -0.1, 0.14, [MADERA[1], MADERA[0]], 0.3); },
  taller: (o) => {   // banco de trabajo con las herramientas colgadas
    const { b, w, f } = o, a = w / 2, z = f / 2, c = MADERA[0]; patas(o, w, f, 0.84, MADERA[1], 0.1); b(-a, a, 0.84, 0.92, -z, z, c, oscuro(c, 1.25)); b(-a + 0.05, a - 0.05, 0.28, 0.32, -z + 0.04, z - 0.04, c); b(-a, a, 1.12, 1.95, -z, -z + 0.04, [0.36, 0.4, 0.38]);
    for (let k = 0; k < 6; k++) { const x = -a + 0.18 + k * ((w - 0.36) / 5), l = 0.22 + ((k * 3) % 4) * 0.06; b(x - 0.02, x + 0.02, 1.8 - l, 1.8, -z + 0.04, -z + 0.07, k % 2 ? METAL : o.de(ENVASES, k)); b(x - 0.06, x + 0.06, 1.76, 1.84, -z + 0.04, -z + 0.08, METAL); }
    b(a - 0.42, a - 0.16, 0.92, 1.02, 0.02, 0.26, [0.18, 0.3, 0.5]); b(a - 0.36, a - 0.22, 1.02, 1.1, 0.06, 0.22, METAL); b(-a + 0.12, -a + 0.55, 0.92, 1.1, -0.1, 0.12, [0.72, 0.13, 0.1]); b(-a + 0.2, -a + 0.47, 1.1, 1.14, 0, 0.03, METAL); fila(o, -a + 0.1, a - 0.1, 0.32, -0.2, 0.14, [METAL, NEGRO, ...ENVASES], 0.26);
  },
  canias: (o) => { const { b, w } = o, a = w / 2; b(-a, a, 0, 0.3, -0.14, 0.14, [0.24, 0.42, 0.3], [0.12, 0.2, 0.15]); b(-a, a, 0.3, 0.33, -0.16, -0.12, METAL); for (let k = 0; k < 4; k++) { const x = -a + 0.12 + k * 0.17; for (let s = 0; s < 7; s++) b(x + s * 0.012 - 0.011, x + s * 0.012 + 0.011, 0.1 + s * 0.3, 0.4 + s * 0.3, -0.1 - s * 0.006, -0.08 - s * 0.006, k % 2 ? [0.7, 0.55, 0.25] : NEGRO); b(x, x + 0.06, 0.5, 0.58, -0.09, -0.02, METAL); } b(a - 0.24, a - 0.02, 0, 0.2, 0.16, 0.3, [0.8, 0.45, 0.1]); },
  valijas: (o) => { const { b, w } = o, a = w / 2, c = o.de(TELA), d = o.de(MADERA, 1); b(-a, 0.1, 0, 0.56, -0.12, 0.12, c); b(-a + 0.2, -a + 0.36, 0.56, 0.62, -0.02, 0.02, NEGRO); for (const x of [-a + 0.08, 0]) b(x, x + 0.03, 0, 0.565, -0.125, 0.125, oscuro(c, 0.6)); b(0.02, a, 0, 0.18, -0.02, 0.3, d); b(0.02, a, 0.18, 0.5, -0.06, -0.02, oscuro(d, 0.9)); b(0.06, a - 0.05, 0.18, 0.25, 0.02, 0.26, o.de(TELA, 2)); b(0.2, a + 0.05, 0.25, 0.28, 0.1, 0.34, LOZA); },
  colchon: (o) => { const { b, w, f } = o, a = w / 2, z = f / 2, c = o.de(TELA); b(-a, a, 0, 0.2, -z, z, [0.82, 0.8, 0.74]); b(-a + 0.02, a - 0.1, 0.2, 0.25, -0.2, z - 0.05, c, oscuro(c, 1.2)); b(-a + 0.15, a - 0.15, 0.2, 0.3, -z + 0.06, -z + 0.4, LOZA); },
  cajas: (o) => { const { b, w, f } = o, c: RGB = [0.68, 0.5, 0.31], a = w / 2, z = f / 2; b(-a, 0.05, 0, 0.45, -z, z * 0.4, c, oscuro(c, 1.2)); b(0.1, a, 0, 0.38, -z, z, oscuro(c, 0.88), c); b(-a + 0.05, -0.05, 0.45, 0.8, -z + 0.05, 0, oscuro(c, 1.1), oscuro(c, 1.25)); b(-a, -0.05, 0, 0.26, z * 0.45, z, oscuro(c, 0.95)); },
};
/** Para dibujar cajas en las medidas de un mueble: ancho, alto y hacia el frente. */
export function piezaDe(m: Malla, q: Pick<Mueble, 'x' | 'z' | 'r'>, piso: number): Pieza {
  const fx = Math.sin(q.r), fz = Math.cos(q.r), blanco = [0, 0, 0, 0] as const, en = (x: number, y: number, z: number): [number, number, number] => [q.x + fz * x + fx * z, y + piso, q.z - fx * x + fz * z];
  return (x0, x1, y0, y1, z0, z1, c, arriba = c) => {
    const n = (x: number, z: number) => [fz * x + fx * z, 0, -fx * x + fz * z];
    m.cuadro([en(x0, y1, z1), en(x1, y1, z1), en(x1, y1, z0), en(x0, y1, z0)], [0, 1, 0], blanco, arriba);
    m.cuadro([en(x0, y0, z1), en(x1, y0, z1), en(x1, y1, z1), en(x0, y1, z1)], n(0, 1), blanco, c); m.cuadro([en(x1, y0, z0), en(x0, y0, z0), en(x0, y1, z0), en(x1, y1, z0)], n(0, -1), blanco, c);
    m.cuadro([en(x0, y0, z0), en(x0, y0, z1), en(x0, y1, z1), en(x0, y1, z0)], n(-1, 0), blanco, c); m.cuadro([en(x1, y0, z1), en(x1, y0, z0), en(x1, y1, z0), en(x1, y1, z1)], n(1, 0), blanco, c);
  };
}
export function dibujarMueble(m: Malla, q: Mueble, piso: number, farmacia: boolean) {
  const o: Obra = { b: piezaDe(m, q, piso), w: q.w, f: q.f, e: q.e, de: (l, k = 0) => l[(Math.floor(q.e * 9973) + k) % l.length] };
  if (farmacia && q.t === 'estante') estanteria(o, REMEDIOS, BLANCO, 1.9, 4); else DIBUJOS[q.t](o);
}
