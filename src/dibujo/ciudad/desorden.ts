/**
 * Lo que quedó tirado, manchado y arriba de las mesas en cada casa, según su historia. Va en la misma malla que los
 * muebles: no cuesta dibujarlo aparte. Sale siempre igual.
 */
import { azarDe, historiaEn, notaDe, type Historia } from '../../reglas/historias';
import { cuartoEn, deCaja, llavesDe } from '../../reglas/hogar';
import type { Ciudad } from '../../reglas/ciudad';
import type { Interior, Mueble } from '../../reglas/interiores';
import type { RGB } from './ajustes';
import type { Malla } from './malla';
import { piezaDe, type Pieza } from './muebles';

const LOZA: RGB = [0.95, 0.94, 0.9], MADERA: RGB = [0.45, 0.28, 0.16], VIDRIO: RGB = [0.25, 0.42, 0.28], SANGRE: RGB = [0.25, 0.025, 0.02], CARTON: RGB = [0.68, 0.5, 0.31];
const COLORES: RGB[] = [[0.7, 0.2, 0.17], [0.23, 0.38, 0.55], [0.85, 0.68, 0.2], [0.3, 0.5, 0.3], [0.88, 0.86, 0.8], [0.5, 0.33, 0.5]];
/** A qué altura queda lo que se apoya en cada mueble. */
export const ALTO: Partial<Record<Mueble['t'], number>> = { mesa: 0.77, escritorio: 0.77, mesaluz: 0.52, mesada: 0.91, comoda: 0.88, mostrador: 1.04, heladera: 1.75, alacena: 1.84 };

export function desordenar(ciudad: Ciudad, c: Interior, m: Malla, piso: number, notaEn: number) {
  for (const l of llavesDe(ciudad, c)) {   // la llave de luz, a la altura que queda a la vista aunque baje la pared
    const b = piezaDe(m, { x: l.x - l.nx * 0.12, z: l.z - l.nz * 0.12, r: Math.atan2(l.nx, l.nz) }, piso);
    b(-0.05, 0.05, 0.8, 0.94, 0, 0.02, LOZA); b(-0.018, 0.018, 0.84, 0.9, 0.02, 0.032, [0.75, 0.73, 0.68]);
  }
  const h = historiaEn(c);
  if (!h) return;
  const r = azarDe(c, 8);
  for (const [i, q] of c.cuartos.entries()) {
    const area = (q.u1 - q.u0) * (q.v1 - q.v0), punto = () => {
      for (let k = 0; k < 6; k++) { const p = deCaja(c, q.u0 + 0.5 + r() * (q.u1 - q.u0 - 1), q.v0 + 0.5 + r() * (q.v1 - q.v0 - 1)); if (ciudad.entra(p.x, p.z, 0.2) && cuartoEn(c, p.x, p.z) === i) return p; }
      return null;
    };
    for (let k = Math.round(h.desorden * Math.min(12, area / 2.2) * (0.6 + r() * 0.8)); k > 0; k--) { const p = punto(); if (p) tirado(piezaDe(m, { ...p, r: r() * 6.28 }, piso), Math.floor(r() * 9), r, h); }
    if (r() < h.manchas) for (let k = 1 + Math.floor(r() * 3); k > 0; k--) { const p = punto(); if (p) mancha(m, p.x, p.z, 0.2 + r() * 0.45, piso + 0.021, r); }
  }
  let puso = 0;
  for (const q of c.muebles) if (q.t === 'mesa' && h.mesa) arribaDeLaMesa(piezaDe(m, q, piso), q, puso++ ? (h.mesa === 'cumple' ? 'servida' : h.mesa) : h.mesa);
  // la nota
  const n = c.muebles[notaEn];
  if (n && notaDe(c)) {
    const b = piezaDe(m, n, piso), papel: RGB = [0.97, 0.94, 0.8];
    if (n.t === 'heladera') { b(-0.2, 0.02, 1.32, 1.6, n.f / 2 + 0.005, n.f / 2 + 0.012, papel); b(-0.11, -0.07, 1.55, 1.59, n.f / 2 + 0.012, n.f / 2 + 0.03, COLORES[0]); }
    else { const y = ALTO[n.t] ?? 0.8, x = n.t === 'mesaluz' ? 0.1 : -Math.min(0.35, n.w / 2 - 0.15); b(x - 0.1, x + 0.1, y, y + 0.008, n.f / 2 - 0.3, n.f / 2 - 0.04, papel); for (let k = 0; k < 4; k++) b(x - 0.075, x + 0.05 + (k % 2) * 0.025, y + 0.008, y + 0.0095, n.f / 2 - 0.26 + k * 0.05, n.f / 2 - 0.25 + k * 0.05, [0.25, 0.27, 0.4]); }
  }
}
function tirado(b: Pieza, que: number, r: () => number, h: Historia) {
  const c = COLORES[Math.floor(r() * COLORES.length)];
  if (que < 2) { b(-0.13, 0.13, 0, 0.012, -0.18, 0.18, LOZA); if (r() < 0.6) b(0.05, 0.28, 0.004, 0.017, -0.05, 0.27, [0.88, 0.86, 0.78]); }                       // papeles
  else if (que < 4) { b(-0.24, 0.2, 0, 0.05, -0.16, 0.16, c); b(-0.05, 0.28, 0.03, 0.09, -0.22, 0.04, [c[0] * 0.8, c[1] * 0.8, c[2] * 0.8]); }                        // ropa
  else if (que === 4) { b(-0.13, 0.13, 0, 0.075, -0.035, 0.035, VIDRIO); b(0.13, 0.21, 0.02, 0.055, -0.018, 0.018, VIDRIO); }                                         // una botella
  else if (que === 5 && h.desorden > 0.35) { b(-0.02, 0.42, 0.02, 0.44, -0.21, -0.17, MADERA); for (const x of [0, 0.38]) for (const y of [0.03, 0.38]) b(x, x + 0.04, y, y + 0.04, -0.17, 0.24, MADERA); b(-0.45, -0.01, 0.02, 0.06, -0.21, 0.02, MADERA); }   // una silla volteada
  else if (que === 6) { b(-0.2, 0.2, 0, 0.27, -0.16, 0.16, CARTON, [0.4, 0.28, 0.16]); b(-0.2, 0.2, 0.25, 0.27, 0.16, 0.34, CARTON); }                                // una caja abierta
  else if (que === 7) for (const x of [-0.12, 0.08]) { b(x - 0.05, x + 0.05, 0, 0.08, -0.13, 0.13, c); b(x - 0.04, x + 0.04, 0.08, 0.12, -0.12, -0.02, [0.12, 0.12, 0.13]); }   // zapatillas
  else for (let k = 0; k < 6; k++) { const x = (r() - 0.5) * 0.6, z = (r() - 0.5) * 0.6; b(x - 0.03, x + 0.03, 0, 0.014, z - 0.02, z + 0.04, k % 2 ? LOZA : [0.6, 0.75, 0.78]); }   // platos o vidrios rotos
}
/** Una mancha seca, de borde irregular, y sus gotas. */
function mancha(m: Malla, x: number, z: number, tam: number, y: number, r: () => number) {
  const una = (cx: number, cz: number, t: number) => {
    const n = 9, medio = m.punto(cx, y, cz, 0, 1, 0, 0, 0, SANGRE), l: number[] = [];
    for (let k = 0; k < n; k++) { const a = (k / n) * 6.283, d = t * (0.65 + r() * 0.5); l.push(m.punto(cx + Math.cos(a) * d, y, cz + Math.sin(a) * d, 0, 1, 0, 0, 0, SANGRE)); }
    for (let k = 0; k < n; k++) m.i.push(medio, l[k], l[(k + 1) % n], medio, l[(k + 1) % n], l[k]);
  };
  una(x, z, tam);
  const rumbo = r() * 6.28;
  for (let k = 0; k < 5; k++) una(x + Math.cos(rumbo) * (tam + 0.12 + k * 0.17) + (r() - 0.5) * 0.12, z + Math.sin(rumbo) * (tam + 0.12 + k * 0.17) + (r() - 0.5) * 0.12, 0.03 + r() * 0.07);
}
function arribaDeLaMesa(b: Pieza, q: Mueble, que: NonNullable<Historia['mesa']>) {
  const y = 0.775, a = q.w / 2, z = q.f / 2, n = q.w > 1.5 ? 3 : q.w > 1.2 ? 2 : 1;
  const plato = (x: number, s: number, comida: RGB) => { b(x - 0.12, x + 0.12, y, y + 0.012, s - 0.12, s + 0.12, LOZA); b(x - 0.075, x + 0.075, y + 0.012, y + 0.03, s - 0.07, s + 0.07, comida); b(x + 0.14, x + 0.155, y, y + 0.006, s - 0.09, s + 0.09, [0.7, 0.72, 0.74]); };
  const vaso = (x: number, s: number, c: RGB) => b(x - 0.03, x + 0.03, y, y + 0.1, s - 0.03, s + 0.03, c);
  if (que === 'servida' || que === 'cumple') {
    b(-a + 0.03, a - 0.03, y - 0.004, y + 0.002, -z + 0.03, z - 0.03, que === 'cumple' ? [0.95, 0.72, 0.78] : [0.8, 0.3, 0.26]);
    for (let k = 0; k < n; k++) for (const s of [-1, 1]) { const x = (k - (n - 1) / 2) * 0.62; plato(x, s * (z - 0.17), que === 'cumple' ? [0.93, 0.85, 0.65] : [0.62, 0.34, 0.14]); vaso(x - 0.17, s * (z - 0.14), que === 'cumple' ? COLORES[(k + 1) % 4] : [0.7, 0.82, 0.86]); }
  }
  if (que === 'servida') { b(-0.13, 0.13, y, y + 0.13, -0.1, 0.1, [0.35, 0.37, 0.4], [0.62, 0.32, 0.12]); b(0.3, 0.42, y, y + 0.05, -0.06, 0.06, [0.85, 0.66, 0.36]); }
  if (que === 'cumple') {   // la torta, con sus velitas
    b(-0.17, 0.17, y, y + 0.1, -0.14, 0.14, [0.96, 0.9, 0.82]); b(-0.12, 0.12, y + 0.1, y + 0.18, -0.1, 0.1, [0.92, 0.55, 0.62], [0.99, 0.95, 0.92]);
    for (let k = 0; k < 5; k++) { const x = -0.08 + k * 0.04; b(x - 0.006, x + 0.006, y + 0.18, y + 0.25, -0.006, 0.006, COLORES[k]); }
    for (let k = 0; k < 6; k++) { const x = -a + 0.1 + ((q.w - 0.2) * k) / 5, h = 1.35 + ((k * 7) % 5) * 0.13; b(x - 0.004, x + 0.004, y, h, -z + 0.02, -z + 0.028, LOZA); b(x - 0.1, x + 0.1, h + 0.03, h + 0.2, -z - 0.075, -z + 0.125, COLORES[k]); b(x - 0.075, x + 0.075, h, h + 0.24, -z - 0.05, -z + 0.1, COLORES[k]); }   // globos
  } else if (que === 'mate') {
    b(-0.1, 0.14, y, y + 0.01, -0.02, 0.14, [0.55, 0.36, 0.2]); b(-0.045, 0.045, y + 0.01, y + 0.1, 0.01, 0.1, [0.42, 0.24, 0.12], [0.32, 0.45, 0.2]); b(0.01, 0.02, y + 0.09, y + 0.2, 0.05, 0.06, [0.8, 0.82, 0.84]);
    b(-0.3, -0.18, y, y + 0.32, -0.12, 0, [0.62, 0.12, 0.1]); b(-0.28, -0.2, y + 0.32, y + 0.37, -0.1, -0.02, [0.12, 0.12, 0.13]); b(0.2, 0.36, y, y + 0.05, -0.14, 0.02, [0.86, 0.68, 0.4]);
  } else if (que === 'libros') {
    for (let k = 0; k < 5; k++) b(-0.38 + (k % 2) * 0.02, -0.14 + (k % 3) * 0.015, y + k * 0.035, y + k * 0.035 + 0.033, -0.14, 0.04, COLORES[k]);
    b(0, 0.38, y, y + 0.015, -0.08, 0.18, LOZA); b(0.187, 0.193, y + 0.015, y + 0.018, -0.08, 0.18, [0.5, 0.5, 0.5]); vaso(0.3, -0.2, [0.3, 0.18, 0.1]); b(-0.05, -0.02, y, y + 0.01, 0.1, 0.24, COLORES[2]);
  } else if (que === 'botellas') {
    for (const [k, x] of [-0.34, -0.22, 0.04, 0.24].entries()) { const s = ((k * 5) % 3) * 0.1 - 0.1; b(x - 0.035, x + 0.035, y, y + 0.2, s - 0.035, s + 0.035, k % 2 ? [0.4, 0.2, 0.08] : VIDRIO); b(x - 0.014, x + 0.014, y + 0.2, y + 0.29, s - 0.014, s + 0.014, k % 2 ? [0.4, 0.2, 0.08] : VIDRIO); }
    vaso(0.14, 0.14, [0.7, 0.82, 0.86]); b(-0.14, -0.02, y, y + 0.02, 0.12, 0.24, [0.35, 0.36, 0.38]);
  } else if (que === 'remedios') {
    for (let k = 0; k < 6; k++) { const x = -0.36 + k * 0.13; b(x - 0.04, x + 0.04, y, y + 0.08 + (k % 3) * 0.03, -0.08 + (k % 2) * 0.12, 0.02 + (k % 2) * 0.12, k % 2 ? LOZA : [0.62, 0.83, 0.88]); }
    b(0.1, 0.36, y, y + 0.012, 0.1, 0.28, [0.8, 0.12, 0.1]);
  }
}
