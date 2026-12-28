/**
 * Levanta los edificios. Cada uno trae del mapa su contorno, sus pisos y su tipo:
 *   antigua  casa vieja del centro, pegada a la vereda, de dos colores y con cornisa
 *   casa     casa de barrio, con techo a dos aguas y rejas
 *   local    comercio abajo y, si tiene, vivienda arriba
 *   edificio de cuatro pisos para arriba, con balcones
 *   publico, galpon y los hechos a medida (rosadita, catedral y torre, en hitos.ts)
 * Para mejorar un tipo, tocá su función. Para sumar uno, agregalo en FRENTES.
 */
import { crearAzar, elegir } from '../../reglas/azar';
import { CALLE, PEATONAL, TAPA, type Ciudad, type Edificio } from '../../reglas/ciudad';
import { CARTELES, type Atlas } from './atlas';
import { CHAPAS, claro, deHex, MODULO, PINTURAS, PISO_ALTO, PLANTA_BAJA, sortear, TEJA, TERRAZA, TORRES, ZOCALOS, type RGB } from './ajustes';
import { alturas } from '../corte';
import { frenteConocido } from './conocidos';
import { Lado, Malla, obra, Trozos } from './malla';

export interface Capas { revoque: Trozos; ladrillo: Trozos; detalle: Trozos; chapa: Trozos; chapaVieja: Trozos; teja: Trozos; terraza: Trozos; }
export const nuevasCapas = (): Capas => ({ revoque: new Trozos(), ladrillo: new Trozos(), detalle: new Trozos(), chapa: new Trozos(), chapaVieja: new Trozos(), teja: new Trozos(), terraza: new Trozos() });
type Tipo = Edificio['t'];

/** Todo lo que necesita saber un frente para dibujarse. */
export interface Obra {
  e: Edificio; r: () => number; atlas: Atlas; muro: Malla; metros: number; d: Malla;
  pared: RGB; losa: RGB; zocalo: RGB; blanco: ReturnType<Atlas['en']>; cerca: number;   // cerca: metros hasta la calle
}
const PIEDRA: RGB = [0.8, 0.79, 0.76], OSCURO: RGB = [0.2, 0.2, 0.21];
const uno = (o: Obra, prefijo: string) => o.atlas.en(elegir(o.r, o.atlas.hay(prefijo)));

/** Puertas y ventanas de verdad del edificio que se está dibujando: ahí no va una pintada. */
let reales: { x: number; z: number; ancho: number }[] = [];
const ocupada = (l: Lado, s: number, y: number, w: number) => y < 2 && reales.some((q) => Math.abs((q.x - l.ax) * l.nx + (q.z - l.az) * l.nz) < 0.4 && Math.abs((q.x - l.ax) * l.ux + (q.z - l.az) * l.uz - s) < (w + q.ancho) / 2 + 0.3);
/** Una abertura con su marco y su alféizar. */
function abertura(o: Obra, l: Lado, s: number, y: number, w: number, h: number, dibujo: string, marco: RGB | null = null, alfeizar = true) {
  if (ocupada(l, s, y, w)) { uno(o, dibujo); return; }
  if (marco) { l.caja(o.d, s - w / 2 - 0.13, s + w / 2 + 0.13, y + h, y + h + 0.16, 0, 0.1, o.blanco, marco); l.plancha(o.d, s - w / 2 - 0.12, s + w / 2 + 0.12, y - (alfeizar ? 0.1 : 0), y + h, 0.02, o.blanco, marco); }
  l.plancha(o.d, s - w / 2, s + w / 2, y, y + h, 0.035, uno(o, dibujo), [1, 1, 1]);
  if (alfeizar) l.caja(o.d, s - w / 2 - 0.08, s + w / 2 + 0.08, y - 0.1, y, 0, 0.14, o.blanco, marco ?? o.losa);
}
function aire(o: Obra, l: Lado, s: number, y: number) {
  l.caja(o.d, s - 0.4, s + 0.4, y, y + 0.55, 0.05, 0.36, o.blanco, [0.8, 0.8, 0.77]); l.plancha(o.d, s - 0.4, s + 0.4, y, y + 0.55, 0.37, o.atlas.en('aire'), [1, 1, 1]);
  l.plancha(o.d, s + 0.1, s + 0.16, y - 1.1, y, 0.012, o.blanco, [0.45, 0.36, 0.28]);   // la chorreadura
}
function cartel(o: Obra, l: Lado, s: number, w: number, y: number, fuera: number) {
  const t = o.e.s && CARTELES[o.e.s] ? o.e.s : 'varios', n = o.atlas.en(`cartel-${t}${Math.floor(o.r() * CARTELES[t].length)}`), a = Math.min(w * 0.94, 4.4), h = a * 0.24;
  l.caja(o.d, s - a / 2, s + a / 2, y, y + h, 0, fuera, o.blanco, OSCURO); l.plancha(o.d, s - a / 2, s + a / 2, y, y + h, fuera + 0.01, n, [1, 1, 1]);
}
function balcon(o: Obra, l: Lado, s0: number, s1: number, y: number, fuera: number, macizo: boolean, color: RGB) {
  l.caja(o.d, s0, s1, y - 0.14, y + 0.02, 0, fuera, o.blanco, o.losa);
  if (macizo) l.caja(o.d, s0, s1, y + 0.02, y + 0.95, fuera - 0.1, fuera, o.blanco, color);
  else { const u = o.atlas.en('baranda'), n = Math.max(1, Math.round((s1 - s0) / 2)), a = (s1 - s0) / n; for (let k = 0; k < n; k++) l.plancha(o.d, s0 + k * a, s0 + (k + 1) * a, y + 0.02, y + 1, fuera - 0.04, u, [1, 1, 1]); l.canto(o.d, s0 + 0.02, y + 0.02, y + 1, 0, fuera - 0.04, u, [1, 1, 1], -1); l.canto(o.d, s1 - 0.02, y + 0.02, y + 1, 0, fuera - 0.04, u, [1, 1, 1], 1); }
  if (macizo) { l.canto(o.d, s0, y, y + 0.95, 0, fuera, o.blanco, color, -1); l.canto(o.d, s1, y, y + 0.95, 0, fuera, o.blanco, color, 1); }
}
const tramos = (largo: number, modulo: number) => { const n = Math.max(1, Math.round(largo / modulo)); return { n, w: largo / n }; };
const altoDe = (piso: number) => (piso === 0 ? 0 : PLANTA_BAJA + (piso - 1) * PISO_ALTO);

function local(o: Obra, l: Lado) {
  const { n, w } = tramos(l.largo, MODULO.local), abandonado = o.r() < 0.35, marq = o.r();
  for (let k = 0; k < n; k++) {
    const s = (k + 0.5) * w, a = Math.min(w - 0.3, 3.3);
    if (w < 1.8) continue;
    if (!o.e.s && n > 1 && o.r() < 0.2) { abertura(o, l, s, 0.02, 0.95, 2.1, 'puerta', null, false); continue; }
    l.plancha(o.d, s - a / 2, s + a / 2, 0.05, 2.6, 0.04, uno(o, abandonado || o.r() < 0.3 ? 'cortina' : 'vidriera'), [1, 1, 1]);
  }
  if (marq < 0.6 && l.largo > 3) l.caja(o.d, 0.05, l.largo - 0.05, 2.72, 2.9, 0, Math.min(1.5, o.cerca - 1.2), o.blanco, marq < 0.3 ? PIEDRA : o.losa);   // marquesina
  else if (marq < 0.8) for (let k = 0; k < n; k++) toldo(o, l, k * w + 0.15, (k + 1) * w - 0.15, elegir(o.r, [[0.56, 0.14, 0.11], [0.16, 0.36, 0.26], [0.2, 0.3, 0.5], [0.8, 0.74, 0.6]] as RGB[]));
  if (l.largo > 2.6) for (let k = 0; k < n; k += 2) if (k === 0 || o.r() < 0.6) cartel(o, l, (k + 0.5) * w, w, 2.92, 0.22);
  for (let p = 1; p < o.e.n; p++) for (let k = 0; k < n; k++) {
    const y = altoDe(p), s = (k + 0.5) * w, q = o.r();
    if (w < 1.9) continue;
    if (q < 0.25 && o.cerca > 2.5) { balcon(o, l, s - w * 0.42, s + w * 0.42, y, 0.95, o.r() < 0.4, o.pared); l.plancha(o.d, s - 1, s + 1, y + 0.02, y + 2.1, 0.035, uno(o, 'ventanal'), [1, 1, 1]); }
    else abertura(o, l, s, y + 0.95, q < 0.5 ? 2.4 : 1.5, 1.3, q < 0.5 && w > 2.8 ? 'oficina' : 'ventana');
    if (o.r() < 0.35 && w > 3) aire(o, l, s + w * 0.36, y + 0.4);
  }
}
function toldo(o: Obra, l: Lado, s0: number, s1: number, c: RGB) {
  const f = Math.min(1.3, o.cerca - 1.3); if (f < 0.4) return;
  o.d.cuadro([l.p(s0, 2.35, f), l.p(s1, 2.35, f), l.p(s1, 2.95, 0.02), l.p(s0, 2.95, 0.02)], [l.nx * 0.5, 0.86, l.nz * 0.5], o.blanco, c); l.plancha(o.d, s0, s1, 2.12, 2.35, f, o.blanco, claro(c, 0.8));
}
function antigua(o: Obra, l: Lado) {
  const { n, w } = tramos(l.largo, MODULO.antigua), techo = o.e.h, lista = o.r() < 0.6;
  l.caja(o.d, 0, l.largo, 0, 0.75, 0, 0.05, o.blanco, o.zocalo);
  if (l.largo > 2.5) { l.caja(o.d, -0.05, l.largo + 0.05, techo - 0.75, techo - 0.55, 0, 0.26, o.blanco, o.losa); l.caja(o.d, 0, l.largo, techo - 0.9, techo - 0.75, 0, 0.14, o.blanco, lista ? o.zocalo : o.losa); l.caja(o.d, 0, l.largo, techo - 0.06, techo + 0.06, -0.2, 0.08, o.blanco, o.losa); }
  if (lista) for (let k = 0; k <= n; k += 2) { const s = Math.min(l.largo - 0.18, Math.max(0.18, k * w)); l.caja(o.d, s - 0.17, s + 0.17, 0, techo - 0.9, 0, 0.09, o.blanco, o.zocalo); }
  const puerta = Math.floor(o.r() * n);
  for (let p = 0; p < o.e.n; p++) for (let k = 0; k < n; k++) {
    const s = (k + 0.5) * w, y = altoDe(p); if (w < 1.6) continue;
    if (p === 0) { if (k === puerta) { abertura(o, l, s, 0.02, 1.2, 2.55, 'puerta-alta', o.losa, false); l.caja(o.d, s - 0.75, s + 0.75, 0, 0.16, 0, 0.35, o.blanco, PIEDRA); } else abertura(o, l, s, 0.7, 1.1, 1.85, 'ventana-alta', o.losa); }
    else if (o.r() < 0.4 && o.cerca > 2.2) { balcon(o, l, s - 0.85, s + 0.85, y, 0.7, false, o.pared); l.plancha(o.d, s - 0.55, s + 0.55, y + 0.02, y + 2.2, 0.035, uno(o, 'puerta-alta'), [1, 1, 1]); }
    else abertura(o, l, s, y + 0.6, 1.1, 1.75, 'ventana-alta', o.losa);
  }
}
function casa(o: Obra, l: Lado) {
  const { n, w } = tramos(l.largo, MODULO.casa), puerta = n === 1 ? (o.r() < 0.5 ? 0 : -1) : Math.floor(o.r() * n), porton = n > 1 && o.r() < 0.45 ? (puerta + 1) % n : -1, reja = o.r() < 0.6 ? 'reja' : 'celosia';
  if (o.r() < 0.4) l.plancha(o.d, 0, l.largo, 0, 0.6, 0.012, o.blanco, o.zocalo);
  for (let p = 0; p < o.e.n; p++) for (let k = 0; k < n; k++) {
    const s = (k + 0.5) * w, y = altoDe(p); if (w < 1.7) continue;
    if (p === 0 && k === porton && w > 2.8) { l.plancha(o.d, s - 1.35, s + 1.35, 0.02, 2.3, 0.035, uno(o, 'porton'), [1, 1, 1]); continue; }
    if (p === 0 && k === puerta) { abertura(o, l, s, 0.02, 0.95, 2.1, 'puerta', o.losa, false); if (o.cerca > 3.5) { l.caja(o.d, s - 1, s + 1, 2.45, 2.57, 0, 1.1, o.blanco, o.losa); } continue; }
    if (p > 0 && o.r() < 0.3 && o.cerca > 2.6) { balcon(o, l, s - w * 0.42, s + w * 0.42, y, 1, false, o.pared); l.plancha(o.d, s - 1, s + 1, y + 0.02, y + 2.1, 0.035, uno(o, 'ventanal'), [1, 1, 1]); continue; }
    abertura(o, l, s, y + 0.95, reja === 'reja' ? 1.5 : 1.9, 1.25, p ? 'ventana' : reja, o.r() < 0.4 ? o.losa : null);
    if (o.r() < 0.25 && w > 3) aire(o, l, s + w * 0.38, y + 1.9);
  }
}
function edificio(o: Obra, l: Lado) {
  const { n, w } = tramos(l.largo, MODULO.edificio), macizo = o.e.e % 3 === 0, corrido = o.e.e % 5 < 2 && n > 2, fuera = Math.min(1.25, Math.max(0, o.cerca - 1.6)), desde = Math.floor(o.e.e / 7) % 2;
  for (let k = 0; k < n; k++) { const s = (k + 0.5) * w, a = Math.min(w - 0.35, 3.2); if (w < 1.8) continue; l.plancha(o.d, s - a / 2, s + a / 2, 0.05, 2.75, 0.04, uno(o, k === Math.floor(n / 2) ? 'vidriera' : o.r() < 0.45 ? 'cortina' : 'vidriera'), [1, 1, 1]); }
  l.caja(o.d, 0, l.largo, 2.95, 3.25, 0, Math.min(1.4, Math.max(0.15, o.cerca - 1.2)), o.blanco, o.losa);
  if (l.largo > 5 && (o.e.s || o.r() < 0.5)) cartel(o, l, l.largo * 0.3, 3.2, 3.26, 0.3);
  for (let p = 1; p < o.e.n; p++) {
    const y = altoDe(p); l.caja(o.d, 0, l.largo, y - 0.12, y + 0.1, 0, 0.05, o.blanco, o.losa);
    if (corrido && fuera > 0.5) balcon(o, l, w * 0.15, l.largo - w * 0.15, y, fuera, macizo, o.losa);
    for (let k = 0; k < n; k++) {
      const s = (k + 0.5) * w; if (w < 1.9) continue; const conBalcon = fuera > 0.5 && (corrido || (k + desde) % 2 === 0);
      if (conBalcon) { if (!corrido) balcon(o, l, s - w * 0.44, s + w * 0.44, y, fuera, macizo, o.losa); l.plancha(o.d, s - 1.05, s + 1.05, y + 0.08, y + 2.18, 0.035, uno(o, 'ventanal'), [1, 1, 1]); }
      else abertura(o, l, s, y + 0.95, 1.5, 1.25, 'ventana');
      if (o.r() < 0.22 && w > 3) aire(o, l, s + w * 0.4, y + 0.35);
    }
  }
}
function publico(o: Obra, l: Lado) {
  const { n, w } = tramos(l.largo, MODULO.publico), h = o.e.h, pisos = Math.max(1, Math.min(o.e.n, Math.round(h / 3.4))), hp = h / pisos;
  l.caja(o.d, 0, l.largo, 0, 0.9, 0, 0.06, o.blanco, claro(o.zocalo, 1.1)); l.caja(o.d, -0.1, l.largo + 0.1, h - 0.5, h - 0.25, 0, 0.35, o.blanco, o.losa);
  for (let k = 0; k <= n; k++) { const s = Math.min(l.largo - 0.25, Math.max(0.25, k * w)); l.caja(o.d, s - 0.22, s + 0.22, 0, h - 0.5, 0, 0.14, o.blanco, o.losa); }
  for (let p = 0; p < pisos; p++) for (let k = 0; k < n; k++) { if (w < 2) continue; const s = (k + 0.5) * w; if (p === 0 && k === Math.floor(n / 2) && l.largo > 9) abertura(o, l, s, 0.02, 1.7, 2.7, 'puerta-alta', o.losa, false); else abertura(o, l, s, p * hp + 0.95, 1.35, Math.min(2, hp - 1.5), 'ventana-alta', o.losa); }
}
function galpon(o: Obra, l: Lado) {
  const { n, w } = tramos(l.largo, MODULO.galpon), en = Math.floor(o.r() * n);
  for (let k = 0; k < n; k++) { const s = (k + 0.5) * w; if (k === en && w > 3.4) l.plancha(o.d, s - 1.6, s + 1.6, 0.02, 2.95, 0.04, uno(o, 'porton'), [1, 1, 1]); else if (w > 2.4 && o.r() < 0.5) l.plancha(o.d, s - 1.2, s + 1.2, o.e.h - 1.3, o.e.h - 0.5, 0.03, uno(o, 'oficina'), [1, 1, 1]); }
}
/** El fondo o un costado que no da a la calle: paredón manchado y alguna ventana. */
function fondo(o: Obra, l: Lado, desde: number) {
  const { n, w } = tramos(l.largo, 4.2);
  for (let p = 0; p < o.e.n; p++) { const y = altoDe(p); if (y < desde - 0.5) continue; for (let k = 0; k < n; k++) { const q = o.r(); if (w < 1.9 || q > (o.e.n > 3 ? 0.7 : 0.38)) continue; const s = (k + 0.5) * w; if (ocupada(l, s, y, 1)) continue; if (q < 0.12) l.plancha(o.d, s - 0.3, s + 0.3, y + 1.6, y + 2.1, 0.03, o.atlas.en('ventanita'), [1, 1, 1]); else abertura(o, l, s, y + 0.95, 1.5, 1.25, p ? 'ventana' : 'reja'); if (o.r() < 0.2) aire(o, l, s + 1.2, y + 1.7); } }
}
const FRENTES: Partial<Record<Tipo, (o: Obra, l: Lado) => void>> = { local, antigua, casa, edificio, publico, galpon };

export function centro(p: number[]): [number, number] { let x = 0, z = 0; for (let i = 0; i < p.length; i += 2) { x += p[i]; z += p[i + 1]; } return [(x * 2) / p.length, (z * 2) / p.length]; }
/** El rectángulo más chico que envuelve un contorno: sirve para orientar techos. */
export function caja(p: number[]) {
  let m = { area: Infinity, ux: 1, uz: 0, cx: 0, cz: 0, largo: 0, ancho: 0 };
  for (let i = 0; i < p.length; i += 2) {
    const dx = p[(i + 2) % p.length] - p[i], dz = p[(i + 3) % p.length] - p[i + 1], l = Math.hypot(dx, dz); if (l < 1) continue; const ux = dx / l, uz = dz / l;
    let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity; for (let k = 0; k < p.length; k += 2) { const a = p[k] * ux + p[k + 1] * uz, b = -p[k] * uz + p[k + 1] * ux; a0 = Math.min(a0, a); a1 = Math.max(a1, a); b0 = Math.min(b0, b); b1 = Math.max(b1, b); }
    const A = a1 - a0, B = b1 - b0, a = (a0 + a1) / 2, b = (b0 + b1) / 2; if (A * B < m.area) m = { area: A * B, cx: a * ux - b * uz, cz: a * uz + b * ux, ...(A >= B ? { ux, uz, largo: A, ancho: B } : { ux: -uz, uz: ux, largo: B, ancho: A }) };
  }
  return m;
}
const area = (p: number[]) => { let s = 0; for (let i = 0; i < p.length; i += 2) s += p[i] * p[(i + 3) % p.length] - p[(i + 2) % p.length] * p[i + 1]; return Math.abs(s) / 2; };

/** Para saber qué edificio hay al lado (y no dibujar la pared que queda tapada). */
export class Vecinos {
  private g: Int16Array; private w: number;
  constructor(private c: Ciudad) {
    this.w = Math.ceil(c.x1 - c.x0); this.g = new Int16Array(this.w * Math.ceil(c.z1 - c.z0)).fill(-1);
    c.mapa.edificios.forEach((e, k) => { const p = e.p; let z0 = Infinity, z1 = -Infinity; for (let i = 1; i < p.length; i += 2) { z0 = Math.min(z0, p[i]); z1 = Math.max(z1, p[i]); }
      for (let j = Math.floor(z0 - c.z0); j <= z1 - c.z0; j++) { const z = c.z0 + j + 0.5, x: number[] = []; for (let i = 0; i < p.length; i += 2) { const az = p[i + 1], bz = p[(i + 3) % p.length]; if (az > z !== bz > z) x.push(p[i] + ((z - az) / (bz - az)) * (p[(i + 2) % p.length] - p[i])); } x.sort((a, b) => a - b); for (let q = 0; q + 1 < x.length; q += 2) for (let i = Math.round(x[q] - c.x0); i < Math.round(x[q + 1] - c.x0); i++) this.g[j * this.w + i] = k; } });
  }
  en(x: number, z: number) { return this.g[Math.floor(z - this.c.z0) * this.w + Math.floor(x - this.c.x0)] ?? -1; }
}

type Plano = (m: Malla, p: number[], y: number, c: readonly number[], uv: (x: number, z: number) => [number, number]) => void;
/** Cómo se ve por dentro cuando se corta a la cintura: el espesor de las paredes, su cara de adentro y el piso. */
export function seccion(m: Malla, p: number[], plano: Plano) {
  const GRUESO = 0.2, CANTO: RGB = [0.74, 0.71, 0.65], CARA: RGB = [0.5, 0.47, 0.43], PISO: RGB = [0.34, 0.32, 0.3], NADA = [0, 0, 0, 0] as const;
  obra.seccion = true;
  for (let i = 0; i < p.length; i += 2) {
    const l = Lado.entre(p[i], p[i + 1], p[(i + 2) % p.length], p[(i + 3) % p.length]);
    if (!(l.largo > 0.05)) continue;
    // la altura de verdad la pone la placa de video: acá alcanza con que sea más de medio metro
    m.cuadro([l.p(0, 1, 0.07), l.p(l.largo, 1, 0.07), l.p(l.largo, 1, -GRUESO), l.p(0, 1, -GRUESO)], [0, 1, 0], NADA, CANTO);
    m.cuadro([l.p(0, 0, -GRUESO), l.p(l.largo, 0, -GRUESO), l.p(l.largo, 1, -GRUESO), l.p(0, 1, -GRUESO)], [-l.nx, 0, -l.nz], NADA, CARA);
  }
  plano(m, p, 0.05, PISO, (x, z) => [x / 5, z / 5]);
  obra.seccion = false;
}

export function levantar(ciudad: Ciudad, atlas: Atlas, capas: Capas, plano: (m: Malla, p: number[], y: number, c: readonly number[], uv: (x: number, z: number) => [number, number]) => void) {
  const vecinos = new Vecinos(ciudad), tanques: { x: number; y: number; z: number; dato: number }[] = [], franjas: [Lado, number][] = [], blanco = atlas.en('blanco'), lista = ciudad.mapa.edificios, casas = new Map(ciudad.interiores.map((c) => [c.edificio, c]));
  lista.forEach((e, k) => {
    if (e.t === 'rosadita' || e.t === 'catedral') return;
    obra.id = alturas.sumar(e.p, e.h); obra.alto = e.h;
    const casa = casas.get(k);
    reales = casa ? [...casa.puertas.map((id) => ciudad.puertas[id]).filter((q) => q.calle).map((q) => ({ x: q.x, z: q.z, ancho: 1.8 })), ...casa.ventanas.map((id) => ciudad.ventanas[id])] : [];
    const r = crearAzar(e.e * 31 + k + 11), p = e.p, [cx, cz] = centro(p), torre = e.t === 'edificio' ? sortear(r, TORRES) : null, propio = e.c ? deHex(e.c) : null;
    const pared: RGB = propio ?? torre?.pared ?? elegir(r, PINTURAS as RGB[]), conLadrillo = !propio && (torre ? torre.ladrillo : e.t !== 'antigua' && e.t !== 'publico' && r() < 0.13), capa = conLadrillo ? capas.ladrillo : capas.revoque;
    const o: Obra = { e, r, atlas, muro: capa.en(cx, cz), metros: conLadrillo ? 1.9 : 5, d: capas.detalle.en(cx, cz), pared: conLadrillo && !torre ? [0.98, 0.9, 0.84] : pared, losa: torre?.losa ?? (r() < 0.6 ? [0.95, 0.94, 0.9] : claro(pared, 0.82)), zocalo: elegir(r, ZOCALOS as RGB[]), blanco, cerca: 99 };
    const frente = frenteConocido(e) ?? FRENTES[e.t];
    const A = area(p), b = caja(p), regular = A / b.area > 0.82 && b.ancho > 3.5 && b.ancho < 16, q = r() * 100, tj = TEJA[e.t as 'casa'] ?? 0, tr = TERRAZA[e.t as 'casa'] ?? 20;
    const plana = e.n > 3 || e.t === 'publico' || (q >= tj && q < tj + tr), dosAguas = !plana && regular && (e.t === 'casa' || e.t === 'galpon' || q < tj);
    const alto = e.h, fondoColor: RGB = conLadrillo ? o.pared : r() < 0.5 ? claro(o.pared, 0.88) : [0.7, 0.68, 0.64];
    for (let i = 0; i < p.length; i += 2) {
      const l = Lado.entre(p[i], p[i + 1], p[(i + 2) % p.length], p[(i + 3) % p.length]); if (!(l.largo > 0.15)) continue;
      // ¿qué hay enfrente? calle, patio u otro edificio pegado
      let vecino = Infinity, calle = 99, aire2 = 99;
      for (const f of [0.2, 0.5, 0.8]) {
        const [vx, , vz] = l.p(l.largo * f, 0, 0.7), v = vecinos.en(vx, vz); vecino = Math.min(vecino, v >= 0 && v !== k ? lista[v].h - 0.4 : 0);
        for (let d = 0.8; d < 16; d += 0.8) { const [x, , z] = l.p(l.largo * f, 0, d), q2 = ciudad.en(x, z); if (q2 & TAPA) { aire2 = Math.min(aire2, d); break; } if (q2 & (CALLE | PEATONAL)) { calle = Math.min(calle, d); break; } }
      }
      const desde = Math.max(0, Math.min(vecino, alto)), medianera = Math.min(desde, 1);   // la medianera se dibuja también donde tapa el vecino, por si el vecino baja
      if (medianera >= alto - 0.05) continue;
      const esFrente = calle < 16 && desde < 0.5, c = esFrente ? o.pared : fondoColor, sucio = claro([c[0], c[1] * 0.96, c[2] * 0.9], 0.8), m = esFrente || conLadrillo ? o.muro : capas.revoque.en(cx, cz), met = m === o.muro ? o.metros : 5;
      if (desde < 1.2) { l.pared(m, 0, l.largo, desde, 1.2, met, sucio, c); l.pared(m, 0, l.largo, 1.2, alto, met, c); } else l.pared(m, 0, l.largo, medianera, alto, met, c, claro(c, 0.95));
      o.cerca = Math.min(calle, aire2);
      if (esFrente) franjas.push([l, Math.min(calle, aire2) < 9.5 ? Math.min(calle, aire2) : 1.6]);
      if (l.largo > 1.7) { if (esFrente) frente?.(o, l); else if (aire2 > 3) fondo(o, l, desde); }
    }
    seccion(capas.revoque.en(cx, cz), p, plano);
    // --- techo
    const gx = b.ux, gz = b.uz, uvEn = (m: number) => (x: number, z: number): [number, number] => [((x - b.cx) * gx + (z - b.cz) * gz) / m, (-(x - b.cx) * gz + (z - b.cz) * gx) / m];
    if (dosAguas) {
      const teja = q < tj, ch = teja ? null : sortear(r, CHAPAS), m = teja ? capas.teja.en(cx, cz) : (ch!.vieja ? capas.chapaVieja : capas.chapa).en(cx, cz), sube = Math.min(2.6, b.ancho * (teja ? 0.27 : 0.15)), v = 0.45, L = b.largo / 2 + v, W = b.ancho / 2 + v, baja = (v * sube) / (b.ancho / 2), g = r() * 0.2 + 0.85, col = teja ? [g * 0.86, g * 0.88, g * 0.92] : claro(ch!.color, g), met = teja ? 2.4 : 2;
      const en = (a: number, c: number, y: number): [number, number, number] => [b.cx + gx * a - gz * c, y, b.cz + gz * a + gx * c], ny = b.ancho / 2 / Math.hypot(sube, b.ancho / 2), nh = sube / Math.hypot(sube, b.ancho / 2), y0 = alto - baja, y1 = alto + sube, falda = Math.hypot(W, y1 - y0) / met;
      m.cuadro([en(-L, -W, y0), en(L, -W, y0), en(L, 0, y1), en(-L, 0, y1)], [gz * nh, ny, -gx * nh], [0, 0, (2 * L) / met, falda], col); m.cuadro([en(L, W, y0), en(-L, W, y0), en(-L, 0, y1), en(L, 0, y1)], [-gz * nh, ny, gx * nh], [0, 0, (2 * L) / met, falda], col);
      for (const s of [-1, 1]) { const a = (b.largo / 2) * s, w2 = b.ancho / 2, z = o.muro, i0 = z.punto(...en(a, -w2, alto), gx * s, 0, gz * s, 0, 0, o.pared), i1 = z.punto(...en(a, w2, alto), gx * s, 0, gz * s, b.ancho / o.metros, 0, o.pared), i2 = z.punto(...en(a, 0, y1), gx * s, 0, gz * s, b.ancho / 2 / o.metros, sube / o.metros, o.pared); z.i.push(i0, i1, i2); }
    } else {
      const y = alto - (e.n > 3 ? 0.9 : e.t === 'antigua' ? 0.6 : 0.3), g = r() * 0.25 + 0.8;
      if (plana) { const cal = r(); plano(capas.terraza.en(cx, cz), p, y, cal < 0.3 ? [1.12 * g, 1.1 * g, 1.05 * g] : cal < 0.5 ? [1.0 * g, 0.72 * g, 0.62 * g] : [g, g, g], uvEn(4)); }
      else { const teja = q < tj, ch = sortear(r, CHAPAS); plano((teja ? capas.teja : ch.vieja ? capas.chapaVieja : capas.chapa).en(cx, cz), p, y, teja ? [g, g, g] : claro(ch.color, g), uvEn(teja ? 2.4 : 2)); }
      if (e.n > 4) for (const [a, w, f, h] of [[-0.12, 4, 3.4, 2.8], [0.2, 2.4, 2.2, 1.7]] as const) {   // sala de máquinas y tanque
        const x = b.cx + gx * a * b.largo, z = b.cz + gz * a * b.largo; if (vecinos.en(x, z) !== k) continue;
        const l = new Lado(x - (gx * w) / 2 + (gz * f) / 2, z - (gz * w) / 2 - (gx * f) / 2, gx, gz, w); l.caja(o.d, 0, w, y, y + h, -f, 0, blanco, claro(o.losa, 0.92)); l.plancha(o.d, w, 0, y, y + h, -f, blanco, claro(o.losa, 0.7));
      }
    }
    if (e.n < 5 && !dosAguas && r() < 0.6 && vecinos.en(cx, cz) === k) tanques.push({ x: cx, y: alto - 0.3, z: cz, dato: obra.id * 4 + 1 });
  });
  obra.id = 0; return { tanques, franjas };
}
