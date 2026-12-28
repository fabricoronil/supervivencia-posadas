/**
 * Frentes de edificios conocidos de Posadas, hechos mirando fotos: el Savoy, el Banco Nación, la Sociedad Italiana,
 * la Sociedad Española, la Municipalidad, el Palacio del Mate, el Concejo, La Placita y el Museo Andrés Guacurarí.
 * El resto del edificio (techo, medianeras, puertas de verdad) lo hace edificios.ts.
 *
 * Para sumar uno: un punto cualquiera adentro del edificio (metros desde la Plaza 9 de Julio), su función y, si lleva
 * cartel, el texto en LETREROS. El color, los pisos y el alto se ponen en herramientas/correcciones.json.
 */
import type { Edificio } from '../../reglas/ciudad';
import { dentroDe } from '../../reglas/interiores';
import { claro, type RGB } from './ajustes';
import type { Lado } from './malla';
import type { Obra } from './edificios';

type Frente = (o: Obra, l: Lado) => void;
/** texto, fondo, letra, ancho del cartel en metros */
export const LETREROS: Record<string, [string, string, string, number]> = {
  savoy: ['HOTEL SAVOY', '#efe6cf', '#7a1f1a', 3.6],
  nacion: ['BANCO DE LA NACIÓN ARGENTINA', '#1d2f63', '#f0e3b4', 6],
  italiana: ['SOCIETÀ ITALIANA M.S.', '#f2efe4', '#2f5d5a', 4],
  espaniola: ['SOCIEDAD ESPAÑOLA DE S.M.', '#efdca6', '#a3301f', 5],
  municipalidad: ['MUNICIPALIDAD DE POSADAS', '#a65f49', '#f7efe2', 5],
  mate: ['PALACIO DEL MATE', '#f3f1ea', '#6b675e', 3.6],
  concejo: ['CONCEJO DELIBERANTE', '#f4edcb', '#4a4538', 4],
  placita: ['MERCADO MODELO LA PLACITA', '#f1f1ec', '#1c6fa8', 6],
  museo: ['MUSEO ANDRÉS GUACURARÍ', '#b9432f', '#ffffff', 4],
};

const NADA: RGB = [1, 1, 1], CREMA: RGB = [0.97, 0.92, 0.78], BLANCO: RGB = [0.96, 0.95, 0.91], AZUL: RGB = [0.115, 0.185, 0.39];
const partes = (l: Lado, modulo: number) => { const n = Math.max(1, Math.round(l.largo / modulo)); return { n, w: l.largo / n }; };
const uno = (o: Obra, prefijo: string, k: number) => { const l = o.atlas.hay(prefijo); return o.atlas.en(l[k % l.length]); };

/** Una franja con el nombre, centrada en el frente y sin deformar las letras. */
function letrero(o: Obra, l: Lado, cual: string, s: number, y: number, alto: number, fuera: number) {
  const metros = LETREROS[cual][3], a = Math.min((alto / 0.5) * metros, l.largo * 0.94), h = (a / metros) * 0.5;
  l.plancha(o.d, s - a / 2, s + a / 2, y + (alto - h) / 2, y + (alto + h) / 2, fuera, o.atlas.en(`letrero-${cual}`), NADA);
}
function moldura(o: Obra, l: Lado, y0: number, y1: number, fuera: number, c: RGB) { l.caja(o.d, -0.05, l.largo + 0.05, y0, y1, 0, fuera, o.blanco, c); }
/** Abertura con arco, marco y, si hace falta, umbral. */
function arco(o: Obra, l: Lado, s: number, y: number, w: number, h: number, puerta: boolean, marco: RGB) {
  l.plancha(o.d, s - w / 2 - 0.16, s + w / 2 + 0.16, y, y + h + 0.16, 0.03, o.blanco, marco);
  l.plancha(o.d, s - w / 2, s + w / 2, y, y + h, 0.05, o.atlas.en(puerta ? 'arco1' : 'arco0'), NADA);
}
function vano(o: Obra, l: Lado, s: number, y: number, w: number, h: number, dibujo: string, k: number, marco: RGB) {
  l.caja(o.d, s - w / 2 - 0.14, s + w / 2 + 0.14, y + h, y + h + 0.18, 0, 0.14, o.blanco, marco);
  l.plancha(o.d, s - w / 2 - 0.12, s + w / 2 + 0.12, y - 0.1, y + h, 0.025, o.blanco, marco);
  l.plancha(o.d, s - w / 2, s + w / 2, y, y + h, 0.045, uno(o, dibujo, k), NADA);
}
function balaustrada(o: Obra, l: Lado, s0: number, s1: number, y: number, fuera: number, c: RGB) {
  l.caja(o.d, s0, s1, y - 0.2, y, 0, fuera, o.blanco, c);
  const n = Math.max(1, Math.round((s1 - s0) / 2)), a = (s1 - s0) / n, u = o.atlas.en('balaustre');
  for (let k = 0; k < n; k++) l.plancha(o.d, s0 + k * a, s0 + (k + 1) * a, y, y + 0.85, fuera - 0.03, u, c);
  l.canto(o.d, s0, y, y + 0.85, 0, fuera - 0.03, u, c, -1);
  l.canto(o.d, s1, y, y + 0.85, 0, fuera - 0.03, u, c, 1);
}
/** Remate sobre el techo: "forma" dice cuánto sube en cada punto, de -1 a 1. */
function remate(o: Obra, l: Lado, s: number, medio: number, y: number, forma: (t: number) => number, c: RGB, borde: RGB) {
  const N = 14, n = [l.nx, 0, l.nz];
  for (let k = 0; k < N; k++) {
    const t0 = -1 + (2 * k) / N, t1 = -1 + (2 * (k + 1)) / N, a = s + t0 * medio, b = s + t1 * medio, ya = y + forma(t0), yb = y + forma(t1);
    for (const f of [0.12, -0.18]) o.d.cuadro([l.p(a, y - 0.05, f), l.p(b, y - 0.05, f), l.p(b, yb, f), l.p(a, ya, f)], f > 0 ? n : n.map((v) => -v), o.blanco, c);
    o.d.cuadro([l.p(a, ya, 0.24), l.p(b, yb, 0.24), l.p(b, yb, -0.24), l.p(a, ya, -0.24)], [0, 1, 0], o.blanco, borde);
    o.d.cuadro([l.p(a, ya - 0.22, 0.22), l.p(b, yb - 0.22, 0.22), l.p(b, yb, 0.22), l.p(a, ya, 0.22)], n, o.blanco, borde);
  }
}
const frontis = (alto: number) => (t: number) => alto * (1 - Math.abs(t));

const savoy: Frente = (o, l) => {
  const { n, w } = partes(l, 3.4), ladrillo: RGB = [0.66, 0.3, 0.2], ocre: RGB = [0.93, 0.78, 0.52], oscuro: RGB = [0.19, 0.19, 0.24];
  l.plancha(o.d, 0, l.largo, 0, 3.2, 0.012, o.blanco, oscuro);
  moldura(o, l, 3.2, 3.5, 0.4, ocre);
  for (let k = 0; k < n; k++) {
    const s = (k + 0.5) * w;
    if (w < 1.7) continue;
    l.plancha(o.d, s - w * 0.4, s + w * 0.4, 0.1, 2.75, 0.03, uno(o, k % 3 === 1 ? 'vidriera' : 'cortina', k), NADA);
    for (const y of [3.7, 6.9]) {
      l.plancha(o.d, k * w + 0.05, k * w + w * 0.2, y, y + 2.7, 0.02, o.blanco, ladrillo);
      l.plancha(o.d, (k + 1) * w - w * 0.2, (k + 1) * w - 0.05, y, y + 2.7, 0.02, o.blanco, ladrillo);
      vano(o, l, s, y + 0.05, 1.15, 2.3, 'puerta-alta', k + 1, ocre);
    }
  }
  for (const y of [3.7, 6.85]) if (l.largo > 3) balaustrada(o, l, 0.1, l.largo - 0.1, y, 0.75, ocre);
  moldura(o, l, o.e.h - 0.5, o.e.h - 0.1, 0.55, ocre);
  if (l.largo > 12) { l.caja(o.d, l.largo / 2 - 2.8, l.largo / 2 + 2.8, o.e.h, o.e.h + 0.9, -0.1, 0.12, o.blanco, CREMA); letrero(o, l, 'savoy', l.largo / 2, o.e.h + 0.08, 0.74, 0.14); }
  else if (l.largo > 2.5) letrero(o, l, 'savoy', l.largo / 2, 2.6, 0.55, 0.42);   // la ochava
};

const nacion: Frente = (o, l) => {
  const h = o.e.h, ochava = l.largo < 9, { n, w } = partes(l, 4.2);
  l.caja(o.d, 0, l.largo, 0, 1.1, 0, 0.12, o.blanco, claro(CREMA, 0.72));
  for (let k = 0; k < n; k++) {
    const s = (k + 0.5) * w;
    if (w > 2.2) arco(o, l, s, ochava ? 0.05 : 1.3, Math.min(2.1, w * 0.62), ochava ? 5.6 : 4.6, ochava, claro(CREMA, 1.04));
  }
  for (let k = 0; k <= n; k++) { const s = Math.max(0.3, Math.min(l.largo - 0.3, k * w)); l.caja(o.d, s - 0.28, s + 0.28, 1.1, h - 2.7, 0, 0.2, o.blanco, claro(CREMA, 1.02)); }
  l.caja(o.d, -0.05, l.largo + 0.05, h - 2.7, h - 1.4, 0, 0.3, o.blanco, AZUL);
  letrero(o, l, 'nacion', l.largo / 2, h - 2.55, 1, 0.32);
  moldura(o, l, h - 1.4, h - 1.05, 0.55, CREMA);
  moldura(o, l, h - 0.2, h + 0.1, 0.2, CREMA);
  if (ochava && l.largo > 3) remate(o, l, l.largo / 2, l.largo / 2, h, frontis(1.7), CREMA, claro(CREMA, 0.9));
};

const italiana: Frente = (o, l) => {
  const h = o.e.h, { n, w } = partes(l, 2.7), verde: RGB = [0.2, 0.36, 0.36], medio = l.largo / 2;
  l.plancha(o.d, 0, l.largo, 0, 1, 0.02, o.blanco, [0.62, 0.24, 0.17]);
  for (let k = 0; k < n; k++) {
    const s = (k + 0.5) * w;
    if (w < 1.8) continue;
    arco(o, l, s, 0.05, 1.35, 3, k % 2 === 0, verde);
    arco(o, l, s, 4.75, 1.2, 2.3, false, BLANCO);
  }
  if (l.largo > 5) balaustrada(o, l, 0.3, l.largo - 0.3, 4.4, 0.8, BLANCO);
  moldura(o, l, h - 1.5, h - 1.3, 0.2, BLANCO);
  letrero(o, l, 'italiana', medio, h - 1.25, 0.7, 0.06);
  moldura(o, l, h - 0.45, h - 0.1, 0.45, BLANCO);
  if (l.largo > 6) { remate(o, l, medio, Math.min(4, medio), h, frontis(1.5), BLANCO, claro(BLANCO, 0.86)); for (const s of [0.4, l.largo - 0.4]) l.caja(o.d, s - 0.25, s + 0.25, h, h + 1, -0.25, 0.25, o.blanco, BLANCO); }
};

const espaniola: Frente = (o, l) => {
  const h = o.e.h, { n, w } = partes(l, 3.1), ocre: RGB = [0.8, 0.58, 0.24], crema: RGB = [0.98, 0.9, 0.68];
  l.plancha(o.d, 0, l.largo, 0, 0.8, 0.02, o.blanco, claro(ocre, 0.8));
  for (let k = 0; k <= n; k++) { const s = Math.max(0.22, Math.min(l.largo - 0.22, k * w)); l.caja(o.d, s - 0.2, s + 0.2, 0.8, 3.2, 0, 0.16, o.blanco, ocre); }
  for (let k = 0; k < n; k++) {
    const s = (k + 0.5) * w;
    if (w < 1.8) continue;
    vano(o, l, s, 0.1, 1.25, 2.75, k % 2 ? 'ventana-alta' : 'puerta-alta', 1, ocre);
    vano(o, l, s, 5, 1.25, 1.45, 'celosia', 1, crema);
  }
  l.caja(o.d, 0, l.largo, 3.35, 4.25, 0, 0.12, o.blanco, [0.94, 0.86, 0.65]);
  letrero(o, l, 'espaniola', l.largo / 2, 3.42, 0.76, 0.14);
  moldura(o, l, 4.25, 4.5, 0.5, ocre);
  moldura(o, l, h - 0.35, h, 0.5, ocre);
  if (l.largo > 4) remate(o, l, l.largo / 2, Math.min(3.4, l.largo / 2), h, (t) => 1.1 * Math.sqrt(Math.max(0, 1 - t * t)), crema, ocre);
};

const municipalidad: Frente = (o, l) => {
  const h = o.e.h, { n, w } = partes(l, 6), marco: RGB = [0.16, 0.22, 0.4], pisos = Math.max(1, Math.round((h - 4) / 3.4));
  for (let k = 0; k < n; k++) {
    const s0 = k * w + 0.7, s1 = (k + 1) * w - 0.7;
    l.plancha(o.d, s0, s1, 0.3, 3.1, 0.04, uno(o, 'oficina', 0), NADA);
    if (s1 - s0 < 2.5) continue;
    // ventanales azules de piso a techo, de a tres por tramo
    l.plancha(o.d, s0, s1, 4.2, h - 1.6, 0.02, o.blanco, marco);
    for (let p = 0; p < pisos; p++) for (let i = 0; i < 3; i++) {
      const a = s0 + ((s1 - s0) * i) / 3, b = s0 + ((s1 - s0) * (i + 1)) / 3, alto = (h - 5.8) / pisos, y = 4.2 + p * alto;
      l.plancha(o.d, a + 0.09, b - 0.09, y + 0.12, y + alto - 0.12, 0.04, uno(o, 'oficina', 0), [0.72, 0.86, 1.15]);
    }
  }
  moldura(o, l, 3.4, 3.75, 0.7, claro(o.pared, 0.86));
  if (l.largo > 20) {   // la torre lisa de la esquina
    const c = claro(o.pared, 1.06), s = l.ax * l.ux + l.az * l.uz > (l.ax + l.ux * l.largo) * l.ux + (l.az + l.uz * l.largo) * l.uz ? 0 : l.largo - 7;
    l.caja(o.d, s, s + 7, 3.75, h + 3.6, -7, 0.35, o.blanco, c);
    l.plancha(o.d, s + 7, s, h - 1, h + 3.6, -7, o.blanco, claro(c, 0.8));
    l.plancha(o.d, s + 3, s + 4, 5, h + 1.6, 0.37, uno(o, 'oficina', 0), [0.72, 0.86, 1.15]);
    letrero(o, l, 'municipalidad', l.largo / 2, 3.78, 0.95, 0.72);
  } else if (l.largo > 8) letrero(o, l, 'municipalidad', l.largo / 2, 3.78, 0.9, 0.72);
};

const mate: Frente = (o, l) => {
  const h = o.e.h, { n, w } = partes(l, 2.4), medio = l.largo / 2, corto = l.largo < 18;
  if (!corto) { for (let k = 0; k < n; k += 2) if (w > 1.8) { vano(o, l, (k + 0.5) * w, 0.9, 1.1, 1.8, 'ventana-alta', 0, BLANCO); vano(o, l, (k + 0.5) * w, 4.6, 1.1, 1.7, 'ventana-alta', 3, BLANCO); } return; }
  l.plancha(o.d, 0, l.largo, 0, 2.9, 0.015, o.blanco, [0.55, 0.28, 0.19]);
  for (let k = 0; k < n; k++) {
    const s = (k + 0.5) * w;
    if (w < 1.7) continue;
    l.plancha(o.d, s - w * 0.4, s + w * 0.4, 0.15, 2.5, 0.04, uno(o, k === n - 1 ? 'puerta-alta' : 'vidriera', 1), NADA);
    vano(o, l, s, 4.45, 1.2, 2.1, 'ventana-alta', 3, BLANCO);
  }
  if (l.largo > 5) balaustrada(o, l, l.largo * 0.2, l.largo * 0.8, 4.1, 0.8, BLANCO);
  letrero(o, l, 'mate', medio, h - 1.15, 0.6, 0.03);
  moldura(o, l, h - 0.4, h - 0.1, 0.35, BLANCO);
  remate(o, l, medio, medio * 0.9, h, (t) => 0.35 + 0.55 * Math.cos((t * Math.PI) / 2) + (Math.abs(t) < 0.3 ? 0.7 * Math.cos((t / 0.3) * (Math.PI / 2)) : 0), BLANCO, claro(BLANCO, 0.88));
};

const concejo: Frente = (o, l) => {
  const h = o.e.h, { n, w } = partes(l, 3), medio = Math.floor(n / 2);
  l.caja(o.d, 0, l.largo, 0, 1.3, 0, 0.08, o.blanco, [0.66, 0.66, 0.63]);
  for (let k = 0; k <= n; k++) { const s = Math.max(0.25, Math.min(l.largo - 0.25, k * w)); l.caja(o.d, s - 0.22, s + 0.22, 1.3, h - 1.3, 0, 0.12, o.blanco, BLANCO); }
  for (let k = 0; k < n; k++) { const s = (k + 0.5) * w; if (w < 1.9) continue; vano(o, l, s, k === medio ? 0.05 : 1.5, 1.2, k === medio ? 4 : 2.6, k === medio ? 'puerta-alta' : 'ventana-alta', 1, BLANCO); vano(o, l, s, 4.9, 1.2, 0.9, 'oficina', 0, BLANCO); }
  moldura(o, l, h - 1.3, h - 1, 0.35, BLANCO);
  moldura(o, l, h - 0.2, h + 0.05, 0.25, BLANCO);
  if (l.largo > 6) letrero(o, l, 'concejo', l.largo / 2, h - 0.95, 0.7, 0.04);
};

const placita: Frente = (o, l) => {
  const h = o.e.h, { n, w } = partes(l, 3.6), azul: RGB = [0.11, 0.42, 0.66], lonas: RGB[] = [azul, [0.78, 0.2, 0.14], [0.9, 0.7, 0.16], [0.18, 0.5, 0.3]];
  const f = Math.min(1.7, o.cerca - 1.3);
  for (let k = 0; k < n; k++) {
    const s0 = k * w + 0.12, s1 = (k + 1) * w - 0.12;
    if (w < 1.8) continue;
    l.plancha(o.d, s0, s1, 0.05, 2.5, 0.04, uno(o, k % 3 ? 'cortina' : 'vidriera', k), NADA);
    if (f > 0.5) { const c = lonas[k % 4]; o.d.cuadro([l.p(s0, 2.3, f), l.p(s1, 2.3, f), l.p(s1, 2.95, 0.03), l.p(s0, 2.95, 0.03)], [l.nx * 0.4, 0.9, l.nz * 0.4], o.blanco, c); l.plancha(o.d, s0, s1, 2.08, 2.3, f, o.blanco, claro(c, 0.8)); }
  }
  if (l.largo < 6) return;
  l.caja(o.d, 0, l.largo, h - 1.6, h + 0.5, 0, 0.3, o.blanco, BLANCO);
  l.caja(o.d, 0, l.largo, h - 1.75, h - 1.6, 0, 0.34, o.blanco, azul);
  if (o.e.p[1] > 0) return;   // son dos cuerpos pegados: el nombre va en uno
  letrero(o, l, 'placita', l.largo / 2, h - 1.45, 1.8, 0.32);
};

const museo: Frente = (o, l) => {
  const h = o.e.h, { n, w } = partes(l, 4), blanco: RGB = [0.93, 0.93, 0.91];
  l.caja(o.d, 0, l.largo, h - 0.7, h, 0, 0.5, o.blanco, claro(o.pared, 0.92));
  for (let k = 0; k < n; k++) { const s = (k + 0.5) * w; if (w < 2) continue; l.plancha(o.d, s - 1.1, s + 1.1, 0.1, 2.5, 0.04, uno(o, 'vidriera', 0), NADA); for (let i = -4; i <= 4; i++) l.caja(o.d, s + i * 0.25 - 0.03, s + i * 0.25 + 0.03, 0.1, 2.5, 0.1, 0.16, o.blanco, blanco); if (k % 2) l.plancha(o.d, s - 0.6, s + 0.6, 4.5, 5.6, 0.04, uno(o, 'oficina', 0), NADA); }
  if (l.largo > 5) letrero(o, l, 'museo', l.largo / 2, 3, 0.75, 0.06);
};

const CONOCIDOS: { x: number; z: number; frente: Frente }[] = [
  { x: -65, z: 147, frente: savoy },             // Colón y Sarmiento
  { x: 60, z: -88, frente: nacion },             // Bolívar y Félix de Azara, frente a la plaza
  { x: 18.8, z: -72, frente: italiana },         // Bolívar, frente a la plaza
  { x: -48, z: -125, frente: espaniola },        // Córdoba y Colón
  { x: 273, z: -16, frente: municipalidad },     // Rivadavia y San Martín
  { x: 225, z: -124, frente: mate },             // Rivadavia casi Bolívar
  { x: 270, z: -64, frente: concejo },           // Bolívar y Rivadavia
  { x: 285, z: -66, frente: concejo },
  { x: 700, z: -3, frente: placita },            // Roque Sáenz Peña
  { x: 702, z: 22, frente: placita },
  { x: 571, z: -181, frente: museo },
];
/** El frente a medida de un edificio, si es de los conocidos. */
export const frenteConocido = (e: Edificio): Frente | undefined => CONOCIDOS.find((c) => Math.abs(c.x - e.p[0]) < 80 && Math.abs(c.z - e.p[1]) < 80 && dentroDe(e.p, c.x, c.z))?.frente;
