/**
 * El interior de las casas y de los edificios importantes: puerta a la calle, habitaciones, muebles y dónde hay algo
 * para juntar. No dibuja nada (eso está en src/dibujo/ciudad/interiores.ts). Sale igual en todas las computadoras.
 *
 * Adentro se trabaja en metros "derechos" al edificio: "u" a lo largo y "v" a lo ancho, desde el centro.
 * Para sumar un tipo de habitación: agregala en PIEZAS y, si trae un mueble nuevo, dibujalo en dibujo/ciudad/muebles.ts.
 */
import { ajuar, CUARTOS, variar } from './ajuar';
import { crearAzar, entre, type Azar } from './azar';
import { CALLE, DENTRO, LLEGA, PASO, PEATONAL, PUERTA, SOLIDO, TAPA, type Ciudad, type Edificio } from './ciudad';
import { azarDe, historiaDe, type Historia } from './historias';

export type Clase = 'casa' | 'comercio' | 'bar' | 'clinica' | 'comisaria' | 'oficina' | 'catedral';
export type Uso = 'living' | 'cocina' | 'dormitorio' | 'banio' | 'ambiente' | 'deposito' | 'salon' | 'bar' | 'recepcion' | 'consultorio' | 'oficina' | 'calabozo' | 'nave' | 'guardia' | 'armeria' | 'comedor' | 'infantil' | 'lavadero' | 'patio' | 'taller' | 'estar';
export interface Caja { cx: number; cz: number; ux: number; uz: number; largo: number; ancho: number }
export interface Cuarto { u0: number; u1: number; v0: number; v1: number; uso: Uso; /** contorno en el mapa */ p: number[] }
/** (ux, uz) va a lo largo de la pared y (nx, nz) hacia afuera. */
export interface Puerta { id: number; casa: number; x: number; z: number; ux: number; uz: number; nx: number; nz: number; calle: boolean; celdas: number[]; cerrada: boolean; /** empieza con llave */ llave?: boolean }
/** Una ventana de la pared de afuera. Mismos rumbos que una puerta; `celdas` es lo que ocupa en la grilla. `cerrada`: cómo está al empezar. */
export interface Ventana { id: number; casa: number; x: number; z: number; ux: number; uz: number; nx: number; nz: number; ancho: number; celdas: number[]; cerrada: boolean; /** empieza trabada por dentro */ pestillo?: boolean }
/** r: hacia dónde mira · w ancho · f fondo · e número para sortear detalles */
export interface Mueble { t: TipoMueble; x: number; z: number; r: number; w: number; f: number; e: number }
/** tipo: qué se encuentra ahí. null: le toca a un comercio del mapa. */
export interface Escondite { tipo: string | null; x: number; z: number; /** de qué casa y de cuál de sus muebles es */ casa: number; mueble: number }
export interface Interior { id: number; edificio: number; clase: Clase; rubro: string; caja: Caja; p: number[]; cuartos: Cuarto[]; /** paredes de adentro, de punta a punta */ tabiques: [ax: number, az: number, bx: number, bz: number][]; puertas: number[]; /** números de Ciudad.ventanas */ ventanas: number[]; muebles: Mueble[]; escondites: Escondite[];
  /** Con segundo piso (ver pisos.ts): el número de la escalera, y el de la casa de arriba o de la de abajo. */
  escalera?: number; arriba?: number; abajo?: number }
export const CERRADA = 0, ABIERTA = 1, ROTA = 2;
export const VANO = 1.3;                         // ancho de las puertas
export const PASA = 0.82, MURO = 0.5, TABIQUE = 0.27;   // en la grilla: medio vano, pared de afuera y media pared de adentro

export type TipoMueble = 'sofa' | 'tele' | 'biblioteca' | 'planta' | 'mesa' | 'mesada' | 'hornalla' | 'heladera' | 'alacena' | 'cama' | 'mesaluz' | 'ropero' | 'inodoro' | 'lavabo' | 'ducha'
  | 'estante' | 'cajas' | 'gondola' | 'mostrador' | 'exhibidora' | 'perchero' | 'camilla' | 'botiquinero' | 'escritorio' | 'archivo' | 'sillas' | 'catre' | 'banco' | 'altar' | 'velas' | 'torre' | 'armero' | 'locker' | 'radiopolicial'
  | 'sillon' | 'radio' | 'gauchito' | 'guitarra' | 'bici' | 'ventilador' | 'juguetes' | 'lavarropas' | 'comoda' | 'cuna' | 'tender' | 'parrilla' | 'taller' | 'canias' | 'valijas' | 'colchon' | 'escalera' | 'hueco' | 'sacado';
/** Los que se pisan o se esquivan: no ocupan lugar en la grilla. */
const LIVIANOS = new Set<TipoMueble>(['planta', 'sillas', 'guitarra', 'ventilador', 'valijas', 'canias', 'colchon', 'juguetes', 'tender']);
/** [mueble, ancho, fondo, qué guarda ("comercio": lo del comercio), cuántos] */
type Pedido = [t: TipoMueble, w: number, f: number, guarda?: string, n?: number];
const PIEZAS: Record<Uso, { pared: Pedido[]; medio: Pedido[] }> = {
  living: { pared: [['sofa', 2, 0.9], ['tele', 1.5, 0.45], ['biblioteca', 1.3, 0.35, 'cajonera'], ['planta', 0.5, 0.5]], medio: [['mesa', 1.4, 0.85]] },
  cocina: { pared: [['heladera', 0.75, 0.7, 'heladera'], ['mesada', 1.9, 0.6, 'alacena'], ['hornalla', 0.65, 0.6]], medio: [['mesa', 1.1, 0.8]] },
  dormitorio: { pared: [['cama', 1.5, 2], ['ropero', 1.6, 0.6, 'ropero'], ['mesaluz', 0.45, 0.4], ['tele', 1.1, 0.4]], medio: [] },
  banio: { pared: [['ducha', 0.9, 0.9], ['lavabo', 0.6, 0.45, 'banio'], ['inodoro', 0.45, 0.65]], medio: [] },
  ambiente: { pared: [['cama', 1.4, 2], ['heladera', 0.75, 0.7, 'heladera'], ['mesada', 1.7, 0.6], ['ropero', 1.3, 0.6, 'ropero'], ['tele', 1.1, 0.4]], medio: [['mesa', 1, 0.8]] },
  deposito: { pared: [['estante', 1.7, 0.5, 'deposito'], ['cajas', 1, 0.9], ['estante', 1.7, 0.5, undefined, 2], ['cajas', 1, 0.9]], medio: [] },
  salon: { pared: [['mostrador', 2.4, 0.65, 'comercio'], ['estante', 1.9, 0.5, 'comercio', 5], ['exhibidora', 1.8, 0.7]], medio: [['gondola', 2.6, 0.9, 'comercio', 8]] },
  bar: { pared: [['mostrador', 3, 0.65, 'comercio'], ['exhibidora', 1.5, 0.7, 'comercio'], ['sofa', 2, 0.9]], medio: [['mesa', 1, 0.9, undefined, 9]] },
  recepcion: { pared: [['mostrador', 2.4, 0.7, 'comercio'], ['sillas', 2.2, 0.55, undefined, 3], ['planta', 0.5, 0.5, undefined, 2], ['archivo', 1, 0.5, 'cajonera']], medio: [] },
  consultorio: { pared: [['camilla', 0.8, 1.9], ['botiquinero', 1, 0.4, 'comercio'], ['escritorio', 1.4, 0.7], ['sillas', 1.1, 0.55]], medio: [] },
  oficina: { pared: [['escritorio', 1.5, 0.75, 'cajonera'], ['biblioteca', 1.6, 0.35], ['archivo', 1, 0.5, 'comercio'], ['escritorio', 1.5, 0.75], ['planta', 0.5, 0.5]], medio: [['escritorio', 1.6, 0.8, undefined, 3]] },
  calabozo: { pared: [['catre', 0.8, 1.9], ['inodoro', 0.45, 0.65], ['catre', 0.8, 1.9]], medio: [] },
  nave: { pared: [], medio: [] },
  estar: { pared: [['sofa', 1.8, 0.85], ['biblioteca', 1.2, 0.35, 'cajonera'], ['escritorio', 1.3, 0.65, 'cajonera'], ['planta', 0.5, 0.5]], medio: [] },
  // la entrada y la sala de armas de una comisaría
  guardia: { pared: [['mostrador', 2.4, 0.7, 'comercio'], ['radiopolicial', 1.3, 0.6], ['sillas', 2.2, 0.55, undefined, 2], ['locker', 1.2, 0.5, 'locker'], ['archivo', 1, 0.5, 'cajonera']], medio: [] },
  armeria: { pared: [['armero', 1.7, 0.5, 'armero'], ['locker', 1.6, 0.5, 'locker'], ['mesa', 1.2, 0.7], ['locker', 1.6, 0.5, 'locker']], medio: [] },
  ...CUARTOS,
};
const RUBROS: Record<string, Clase> = { policia: 'comisaria', clinica: 'clinica', farmacia: 'comercio', almacen: 'comercio', ferreteria: 'comercio', nafta: 'comercio', comida: 'bar', ropa: 'comercio' };
/** Lo más importante primero: si en un edificio hay varios comercios, manda el que esté antes. */
const ORDEN = Object.keys(RUBROS);
const SIN_TECHO = /Plaza|Paseo|Monumento|Mural|Piedra|Fuente|Dorados|Madre/;   // lugares del mapa que no son un edificio

// ---------- cuentas con contornos
export function dentroDe(p: readonly number[], x: number, z: number) {
  let d = false;
  for (let i = 0, k = p.length - 2; i < p.length; k = i, i += 2) {
    if (p[i + 1] > z !== p[k + 1] > z && x < ((p[k] - p[i]) * (z - p[i + 1])) / (p[k + 1] - p[i + 1]) + p[i]) d = !d;
  }
  return d;
}
export function alBorde(p: readonly number[], x: number, z: number) {
  let m = Infinity;
  for (let i = 0; i < p.length; i += 2) {
    const ax = p[i], az = p[i + 1], dx = p[(i + 2) % p.length] - ax, dz = p[(i + 3) % p.length] - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    m = Math.min(m, Math.hypot(ax + dx * t - x, az + dz * t - z));
  }
  return m;
}
/** Con signo: positiva si el contorno gira en contra de las agujas del reloj (x a la derecha, z hacia arriba). */
export function superficie(p: readonly number[]) {
  let s = 0;
  for (let i = 0; i < p.length; i += 2) s += p[i] * p[(i + 3) % p.length] - p[(i + 2) % p.length] * p[i + 1];
  return s / 2;
}
/** El rectángulo más chico que envuelve un contorno. */
function envolver(p: readonly number[]): Caja {
  let mejor: Caja = { cx: 0, cz: 0, ux: 1, uz: 0, largo: 1e6, ancho: 1e6 };
  for (let i = 0; i < p.length; i += 2) {
    const dx = p[(i + 2) % p.length] - p[i], dz = p[(i + 3) % p.length] - p[i + 1], l = Math.hypot(dx, dz);
    if (l < 1) continue;
    const ux = dx / l, uz = dz / l;
    let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
    for (let k = 0; k < p.length; k += 2) {
      const a = p[k] * ux + p[k + 1] * uz, b = -p[k] * uz + p[k + 1] * ux;
      a0 = Math.min(a0, a); a1 = Math.max(a1, a); b0 = Math.min(b0, b); b1 = Math.max(b1, b);
    }
    const A = a1 - a0, B = b1 - b0, a = (a0 + a1) / 2, b = (b0 + b1) / 2;
    if (A * B >= mejor.largo * mejor.ancho) continue;
    const centro = { cx: a * ux - b * uz, cz: a * uz + b * ux };
    mejor = A >= B ? { ...centro, ux, uz, largo: A, ancho: B } : { ...centro, ux: -uz, uz: ux, largo: B, ancho: A };
  }
  return mejor;
}
export const afuera = (c: Caja, u: number, v: number): [number, number] => [c.cx + c.ux * u - c.uz * v, c.cz + c.uz * u + c.ux * v];
export const adentro = (c: Caja, x: number, z: number): [number, number] => [(x - c.cx) * c.ux + (z - c.cz) * c.uz, -(x - c.cx) * c.uz + (z - c.cz) * c.ux];
/** Recorta un contorno con un rectángulo (los dos en u, v). */
export function recortar(p: number[], q: { u0: number; u1: number; v0: number; v1: number }) {
  let r = p;
  for (const [eje, tope, signo] of [[0, q.u0, 1], [0, q.u1, -1], [1, q.v0, 1], [1, q.v1, -1]]) {
    const s: number[] = [];
    for (let i = 0; i < r.length; i += 2) {
      const a = [r[i], r[i + 1]], b = [r[(i + 2) % r.length], r[(i + 3) % r.length]], da = (a[eje] - tope) * signo, db = (b[eje] - tope) * signo;
      if (da >= 0) s.push(a[0], a[1]);
      if (da >= 0 !== db >= 0) { const t = da / (da - db); s.push(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t); }
    }
    r = s;
  }
  return r;
}

// ---------- la puerta de calle
/** antes y despues: cuánta pared hay a cada lado de la puerta. */
interface Entrada { x: number; z: number; ux: number; uz: number; nx: number; nz: number; antes: number; despues: number }
/** El mejor lugar para la puerta: en una pared a la que se llega caminando, lo más cerca posible de la calle. */
function buscarEntrada(c: Ciudad, e: Edificio, r: Azar, alMedio: boolean): Entrada | null {
  const p = e.p, gira = superficie(p) > 0 ? 1 : -1;
  let mejor: Entrada | null = null, nota = Infinity;
  for (let i = 0; i < p.length; i += 2) {
    const ax = p[i], az = p[i + 1], dx = p[(i + 2) % p.length] - ax, dz = p[(i + 3) % p.length] - az, l = Math.hypot(dx, dz);
    if (l < 2.6) continue;
    const ux = dx / l, uz = dz / l, nx = uz * gira, nz = -ux * gira, prefiere = alMedio ? l / 2 : entre(r, 1.4, l - 1.4);
    for (let s = 1.3; s <= l - 1.3; s += 0.4) {
      const x = ax + ux * s, z = az + uz * s;
      const libre = (o: number, radio: number) => c.entra(x + nx * o, z + nz * o, radio) && c.en(x + nx * o, z + nz * o) & LLEGA;
      if (!libre(0.8, 0.4) || !libre(1.4, 0.4)) continue;
      let calle = 0;
      for (let d = 0.8; d < 15 && !calle; d += 0.6) {
        const q = c.en(x + nx * d, z + nz * d);
        if (q & TAPA) break;
        if (q & (CALLE | PEATONAL)) calle = d;
      }
      if (!calle) continue;
      const v = calle * 2 + Math.abs(s - prefiere) * (alMedio ? 1.5 : 0.6) - Math.min(l, 12) * 0.5 + (e.t === 'catedral' || e.t === 'rosadita' ? Math.hypot(x, z) : 0);   // esas dos miran a la plaza
      if (v < nota) { nota = v; mejor = { x, z, ux, uz, nx, nz, antes: s, despues: l - s }; }
    }
  }
  return mejor;
}

// ---------- las habitaciones
export type Lote = { u0: number; u1: number; v0: number; v1: number };
/** Una pared de adentro: eje 0 corta la "u" y eje 1 la "v". "s" es dónde tiene la puerta. */
export interface Tabique { eje: 0 | 1; en: number; desde: number; hasta: number; s: number }
export class Plano {
  /** Lo que ninguna pared puede pisar ni encerrar: el hueco de la escalera. */
  reservado: Lote | null = null;
  lotes: Lote[] = []; tabiques: Tabique[] = [];
  private vanos: [number, number][];
  constructor(private p: number[], entrada: [number, number], private r: Azar) { this.vanos = [entrada]; }
  private pisa(u: number, v: number, m: number) { return dentroDe(this.p, u, v) && alBorde(this.p, u, v) > m; }
  /** Parte un lote en dos con una puerta en el medio. Si no hay buen lugar, no lo parte. */
  partir(q: Lote, eje: 0 | 1, minimo: number, en?: number): [Lote, Lote] | null {
    const a0 = eje ? q.v0 : q.u0, a1 = eje ? q.v1 : q.u1, b0 = eje ? q.u0 : q.v0, b1 = eje ? q.u1 : q.v1;
    if (a1 - a0 < minimo * 2) return null;
    for (let k = 0; k < 10; k++) {
      const c = en !== undefined ? en + entre(this.r, -0.8, 0.8) * (k / 10) : entre(this.r, Math.max(a0 + minimo, a0 + (a1 - a0) * 0.32), Math.min(a1 - minimo, a0 + (a1 - a0) * 0.68));
      if (c < a0 + minimo || c > a1 - minimo) continue;
      const v = this.reservado;
      if (v && c > (eje ? v.v0 : v.u0) - 0.35 && c < (eje ? v.v1 : v.u1) + 0.35 && b1 > (eje ? v.u0 : v.v0) && b0 < (eje ? v.u1 : v.v1)) continue;
      // la pared nueva no puede terminar encima de una puerta
      if (this.vanos.some((d) => { const da = d[eje], db = d[1 - eje]; return Math.abs(da - c) < 1.35 && (Math.abs(db - b0) < 0.9 || Math.abs(db - b1) < 0.9); })) continue;
      for (let i = 0; i < 8; i++) {
        const s = entre(this.r, b0 + 1.2, b1 - 1.2), en2 = (o: number): [number, number] => (eje ? [s, c + o] : [c + o, s]);
        if (b1 - b0 < 2.4 || ![-1, 0, 1].every((o) => this.pisa(...en2(o), 1))) continue;
        if (v && en2(0)[0] > v.u0 - 0.95 && en2(0)[0] < v.u1 + 0.95 && en2(0)[1] > v.v0 - 0.95 && en2(0)[1] < v.v1 + 0.95) continue;
        this.vanos.push(en2(0));
        this.tabiques.push({ eje, en: c, desde: b0, hasta: b1, s });
        return eje ? [{ ...q, v1: c }, { ...q, v0: c }] : [{ ...q, u1: c }, { ...q, u0: c }];
      }
    }
    return null;
  }
  dividir(q: Lote, area: number, minimo: number) {
    const a = q.u1 - q.u0, b = q.v1 - q.v0, eje = a >= b ? 0 : 1;
    const dos = a * b > area ? this.partir(q, eje, minimo) ?? this.partir(q, eje ? 0 : 1, minimo) : null;
    if (dos) for (const l of dos) this.dividir(l, area * entre(this.r, 0.8, 1.15), minimo);
    else this.lotes.push(q);
  }
}
export const mide = (q: Lote) => (q.u1 - q.u0) * (q.v1 - q.v0);
export const contiene = (q: Lote, u: number, v: number) => u >= q.u0 && u <= q.u1 && v >= q.v0 && v <= q.v1;
function repartir(clase: Clase, lotes: Lote[], entrada: [number, number], r: Azar): Uso[] {
  const usos: Uso[] = lotes.map(() => 'deposito'), hall = Math.max(0, lotes.findIndex((q) => contiene(q, ...entrada)));
  const resto = lotes.map((_, i) => i).filter((i) => i !== hall).sort((a, b) => mide(lotes[a]) - mide(lotes[b]));
  const poner = (u: Uso) => { for (const i of resto) usos[i] = u; };
  if (clase === 'casa') {
    if (!resto.length) return ['ambiente'];
    usos[hall] = 'living'; poner('dormitorio');
    if (resto.length > 1) { usos[resto[0]] = 'banio'; usos[resto[Math.floor(resto.length / 2)]] = 'cocina'; } else usos[resto[0]] = 'ambiente';
    if (resto.length > 4) usos[resto[resto.length - 1]] = r() < 0.5 ? 'deposito' : 'oficina';
  } else if (clase === 'comercio' || clase === 'bar') {
    usos[hall] = clase === 'bar' ? 'bar' : 'salon';
    if (resto.length > 1) usos[resto[0]] = 'banio';
    if (clase === 'bar' && resto.length) usos[resto[resto.length - 1]] = 'cocina';
  } else if (clase === 'clinica') { usos[hall] = 'recepcion'; poner('consultorio'); if (resto.length > 2) usos[resto[0]] = 'banio'; }
  else if (clase === 'comisaria') { usos[hall] = 'guardia'; poner('oficina'); if (resto.length > 1) usos[resto[0]] = 'calabozo'; if (resto.length > 3) usos[resto[1]] = 'calabozo'; if (resto.length > 9) usos[resto[2]] = 'calabozo'; if (resto.length > 1) usos[resto[Math.min(3, resto.length - 1)]] = 'armeria'; }
  else if (clase === 'oficina') { usos[hall] = resto.length ? 'recepcion' : 'oficina'; poner('oficina'); if (resto.length > 2) usos[resto[0]] = 'banio'; }
  else usos[hall] = 'nave';
  return usos;
}

// ---------- los muebles
export interface Puesto { t: TipoMueble; u: number; v: number; du: number; dv: number; /** hacia dónde mira, en (u, v) */ mu: number; mv: number; w: number; f: number; guarda?: string; e: number }
export function amueblar(lotes: Lote[], usos: Uso[], p: number[], vanos: [number, number][], r: Azar, h: Historia | null = null, propio: Azar = r, previos: Puesto[] = []): Puesto[] {
  const l: Puesto[] = [...previos], esquina = (q: Puesto) => [[1, 1], [1, -1], [-1, 1], [-1, -1]].every(([a, b]) => { const u = q.u + a * q.du, v = q.v + b * q.dv; return dentroDe(p, u, v) && alBorde(p, u, v) > 0.14; });
  const entraEn = (q: Puesto, aire: number) => esquina(q) && !vanos.some(([u, v]) => Math.abs(u - q.u) < q.du + 1 && Math.abs(v - q.v) < q.dv + 1) && !l.some((o) => Math.abs(o.u - q.u) < o.du + q.du + aire && Math.abs(o.v - q.v) < o.dv + q.dv + aire);
  lotes.forEach((q, i) => {
    const pieza = h ? ajuar(usos[i], PIEZAS[usos[i]], h, propio) : PIEZAS[usos[i]], a = q.u1 - q.u0, b = q.v1 - q.v0, veces = Math.max(1, Math.round((a * b) / 70));   // en un salón grande se repite todo
    if (usos[i] === 'nave') { nave(q, vanos[0], l, entraEn, r); return; }
    for (const [t, w, f, guarda, n = 1] of pieza.pared) for (let k = 0; k < n * veces; k++) for (let intento = 0; intento < 14; intento++) {
      const lado = Math.floor(r() * 4), largo = lado < 2 ? a : b, o = f / 2 + 0.2;
      if (largo < w + 0.5) continue;
      const s = r() < 0.4 ? (r() < 0.5 ? w / 2 + 0.22 : largo - w / 2 - 0.22) : entre(r, w / 2 + 0.22, largo - w / 2 - 0.22);
      const base = { t, w, f, guarda, e: r() }, m: Puesto = lado < 2
        ? { ...base, u: q.u0 + s, v: lado ? q.v1 - o : q.v0 + o, du: w / 2, dv: f / 2, mu: 0, mv: lado ? -1 : 1 }
        : { ...base, u: lado === 3 ? q.u1 - o : q.u0 + o, v: q.v0 + s, du: f / 2, dv: w / 2, mu: lado === 3 ? -1 : 1, mv: 0 };
      if (entraEn(m, 0.12)) { l.push(m); break; }
    }
    for (const [t, w, f, guarda, n = 1] of pieza.medio) for (let k = 0, intento = 0; k < n * veces && intento < n * veces * 8; intento++) {
      const alLargo = a >= b, du = (alLargo ? w : f) / 2, dv = (alLargo ? f : w) / 2;
      if (a < du * 2 + 2.4 || b < dv * 2 + 2.4) break;
      const m: Puesto = { t, w, f, guarda, e: r(), u: entre(r, q.u0 + du + 1.1, q.u1 - du - 1.1), v: entre(r, q.v0 + dv + 1.1, q.v1 - dv - 1.1), du, dv, mu: alLargo ? 0 : 1, mv: alLargo ? 1 : 0 };
      if (entraEn(m, 1)) { l.push(m); k++; }
    }
  });
  return l;
}
/** La Catedral: bancos a los dos lados del pasillo, y el altar en la otra punta. */
function nave(q: Lote, [eu, ev]: [number, number], l: Puesto[], entraEn: (m: Puesto, aire: number) => boolean, r: Azar) {
  const alLargo = Math.min(eu - q.u0, q.u1 - eu) < Math.min(ev - q.v0, q.v1 - ev), fin = alLargo ? (eu < (q.u0 + q.u1) / 2 ? q.u1 : q.u0) : ev < (q.v0 + q.v1) / 2 ? q.v1 : q.v0;
  const ini = alLargo ? eu : ev, medio = alLargo ? ev : eu, h = Math.sign(fin - ini), ancho = alLargo ? q.v1 - q.v0 : q.u1 - q.u0, w = Math.min(5, ancho / 2 - 2.6);
  const poner = (t: TipoMueble, s: number, o: number, w: number, f: number, mira: number, guarda?: string) => {
    const m: Puesto = { t, w, f, guarda, e: r(), u: alLargo ? ini + h * s : medio + o, v: alLargo ? medio + o : ini + h * s, du: (alLargo ? f : w) / 2, dv: (alLargo ? w : f) / 2, mu: alLargo ? h * mira : 0, mv: alLargo ? 0 : h * mira };
    if (entraEn(m, 0.1)) l.push(m);
  };
  const L = Math.abs(fin - ini);
  poner('altar', L - 2.6, 0, 3, 1.1, -1, 'altar');
  for (const o of [-3, 3]) poner('velas', L - 2.6, o, 0.6, 0.6, -1);
  for (let s = 6.5; s < L - 6; s += 1.7) for (const o of [-1, 1]) poner('banco', s, o * (1.2 + w / 2), w, 0.6, 1);
}

// ---------- todo junto
export function* hacerInteriores(c: Ciudad): Generator<number> {
  const { edificios, lugares } = c.mapa, G = 40, grilla = new Map<string, number[]>();
  edificios.forEach((e, k) => {
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let i = 0; i < e.p.length; i += 2) { x0 = Math.min(x0, e.p[i]); x1 = Math.max(x1, e.p[i]); z0 = Math.min(z0, e.p[i + 1]); z1 = Math.max(z1, e.p[i + 1]); }
    for (let i = Math.floor(x0 / G); i <= x1 / G; i++) for (let j = Math.floor(z0 / G); j <= z1 / G; j++) { const q = `${i},${j}`; (grilla.get(q) ?? grilla.set(q, []).get(q)!).push(k); }
  });
  /** El edificio de un punto del mapa; si cae en la vereda, el que esté pegado. */
  const cual = (x: number, z: number, cerca: number) => {
    let mejor = -1, d = cerca;
    for (const k of grilla.get(`${Math.floor(x / G)},${Math.floor(z / G)}`) ?? []) {
      if (dentroDe(edificios[k].p, x, z)) return k;
      const q = alBorde(edificios[k].p, x, z);
      if (q < d) { d = q; mejor = k; }
    }
    return mejor;
  };
  const clases = new Map<number, { clase: Clase; rubro: string }>();
  for (const rubro of ORDEN) for (const l of lugares) {
    const k = l.t === rubro ? cual(l.x, l.z, 5) : -1;
    if (k >= 0 && !clases.has(k)) clases.set(k, { clase: RUBROS[rubro], rubro });
  }
  for (const l of lugares) {
    const k = l.t === 'referencia' && !SIN_TECHO.test(l.n) ? cual(l.x, l.z, 5) : -1;
    if (k >= 0 && !clases.has(k)) clases.set(k, { clase: 'oficina', rubro: 'cajonera' });
  }
  for (const [k, e] of edificios.entries()) {
    if (k % 60 === 59) yield k / edificios.length;   // un respiro para la pantalla de carga
    const clase = e.t === 'catedral' ? { clase: 'catedral' as const, rubro: 'altar' } : clases.get(k) ?? (e.t === 'publico' || e.t === 'rosadita' ? { clase: 'oficina' as const, rubro: 'cajonera' } : e.t === 'casa' || e.t === 'antigua' ? { clase: 'casa' as const, rubro: 'casa' } : null);
    if (clase) armar(c, e, k, clase.clase, clase.rubro);
  }
}

function armar(c: Ciudad, e: Edificio, k: number, clase: Clase, rubro: string) {
  const caja = envolver(e.p), area = Math.abs(superficie(e.p)), gran = clase !== 'casa';
  if (caja.ancho < 4.6 || area < 26 || area > (gran ? 2600 : 420) || area / (caja.largo * caja.ancho) < (e.t === 'rosadita' ? 0.35 : gran ? 0.6 : 0.72)) return;
  const r = crearAzar(e.e * 97 + k * 13 + 5), en = buscarEntrada(c, e, r, gran);
  if (!en) return;
  const p: number[] = [];
  for (let i = 0; i < e.p.length; i += 2) p.push(...adentro(caja, e.p[i], e.p[i + 1]));
  const eu = adentro(caja, en.x, en.z), todo: Lote = { u0: -caja.largo / 2, u1: caja.largo / 2, v0: -caja.ancho / 2, v1: caja.ancho / 2 };

  const terreno = medir(c, e.p, caja, en), h = clase === 'casa' ? historiaDe(k) : null, propio = azarDe({ edificio: k }, 5);
  for (let intento = 0; intento < 3; intento++) {
    const plano = new Plano(p, eu, r);
    if (clase === 'catedral') plano.lotes = [todo];
    else if (clase === 'comercio' || clase === 'bar') {
      // el salón adelante y el depósito atrás
      const eje = Math.abs(en.nx * caja.ux + en.nz * caja.uz) > 0.7 ? 0 : 1, a0 = eje ? todo.v0 : todo.u0, a1 = eje ? todo.v1 : todo.u1, alFinal = eu[eje] > (a0 + a1) / 2, fondo = Math.min(6, (a1 - a0) * 0.36);
      const dos = a1 - a0 > 8.5 ? plano.partir(todo, eje, 2.9, alFinal ? a0 + fondo : a1 - fondo) : null;
      if (dos) { plano.lotes.push(dos[alFinal ? 1 : 0]); plano.dividir(dos[alFinal ? 0 : 1], 30, 2.9); } else plano.lotes.push(todo);
    } else if (clase === 'oficina') plano.dividir(todo, [60, 170, 1e9][intento], 3.8);
    else if (clase === 'casa') plano.dividir(todo, 21, 2.7);
    else plano.dividir(todo, 26, 3);
    const lotes = plano.lotes, usos = repartir(clase, lotes, eu, r);
    if (h) variar(usos, h, propio);
    const vanos: [number, number][] = [eu, ...plano.tabiques.map((t): [number, number] => (t.eje ? [t.s, t.en] : [t.en, t.s]))];
    let puestos = amueblar(lotes, usos, p, vanos, r, h, propio), traba = asentar(c, caja, terreno, en, plano.tabiques, puestos);
    // las dos torres de la Catedral bajan hasta el piso, en las puntas del frente (ver dibujo/ciudad/hitos.ts)
    if (clase === 'catedral') {
      for (const s of [2.2 - en.antes, en.despues - 2.2]) { const [u, v] = adentro(caja, en.x + en.ux * s - en.nx * 1.7, en.z + en.uz * s - en.nz * 1.7), [mu, mv] = adentro(caja, caja.cx - en.nx, caja.cz - en.nz); puestos.push({ t: 'torre', u, v, du: 2.45, dv: 2.45, mu, mv, w: 4.9, f: 4.9, e: 0 }); }
      traba = asentar(c, caja, terreno, en, plano.tabiques, puestos);
    }
    // si un mueble encierra algo, se sacan los que están ahí
    for (let k = 0; k < 6 && traba; k++) {
      const [tu, tv] = traba, quedan = puestos.filter((m) => m.t === 'torre' || Math.abs(m.u - tu) > m.du + 1.7 || Math.abs(m.v - tv) > m.dv + 1.7);
      if (quedan.length === puestos.length) break;
      puestos = quedan;
      traba = asentar(c, caja, terreno, en, plano.tabiques, puestos);
    }
    if (traba) continue;

    const casa = c.interiores.length, puertas: number[] = [];
    const sumar = ({ x, z, ux, uz, nx, nz }: Omit<Entrada, 'antes' | 'despues'>, calle: boolean, dela: number[]) => {
      const id = c.puertas.length;
      c.puertas.push({ id, casa, x, z, ux, uz, nx, nz, calle, celdas: dela, cerrada: r() < (calle ? 0.85 : 0.35) || (!calle && lotes.some((q, i) => (usos[i] === 'calabozo' || usos[i] === 'armeria') && contiene({ u0: q.u0 - 0.3, u1: q.u1 + 0.3, v0: q.v0 - 0.3, v1: q.v1 + 0.3 }, ...adentro(caja, x, z)))) });
      puertas.push(id);
    };
    sumar(en, true, terreno.lista.filter((q) => q.borde < MURO && q.vano).map((q) => q.i));
    for (const [n, t] of plano.tabiques.entries()) {
      const [x, z] = afuera(caja, ...vanos[n + 1]), a = t.eje ? [caja.ux, caja.uz] : [-caja.uz, caja.ux];
      sumar({ x, z, ux: a[0], uz: a[1], nx: a[1], nz: -a[0] }, false, terreno.lista.filter((q) => c.celdas[q.i] & PUERTA && enVanoDe(t, q.u, q.v)).map((q) => q.i));
    }
    if (h?.puertas) comoQuedaron(c, puertas, h.puertas, plano.tabiques, lotes, usos);
    const escondites: Escondite[] = [];
    for (const [mueble, m] of puestos.entries()) {
      if (!m.guarda) continue;
      const fu = m.u + m.mu * (m.f / 2 + 0.5), fv = m.v + m.mv * (m.f / 2 + 0.5), [x, z] = afuera(caja, fu, fv);
      let q = c.libreCerca(x, z, 0.32);
      if (c.en(q.x, q.z) & PUERTA) {
        const otro = lejosDelVano(c, caja, lotes.find((l) => contiene(l, m.u, m.v)), fu, fv);
        if (!otro) continue;   // no hay dónde pararse: queda de adorno
        q = otro;
      }
      if (c.en(q.x, q.z) & DENTRO && Math.hypot(q.x - x, q.z - z) < 1.2) escondites.push({ tipo: m.guarda !== 'comercio' ? m.guarda : clase !== 'casa' ? null : m.t === 'botiquinero' ? 'clinica' : 'cajonera', ...q, casa, mueble });
    }
    c.interiores.push({
      id: casa, edificio: k, clase, rubro, caja, p: e.p, puertas, ventanas: [], escondites,
      tabiques: plano.tabiques.map((t) => (t.eje ? [...afuera(caja, t.desde, t.en), ...afuera(caja, t.hasta, t.en)] : [...afuera(caja, t.en, t.desde), ...afuera(caja, t.en, t.hasta)])),
      cuartos: lotes.map((q, i) => { const s = recortar(p, q), w: number[] = []; for (let n = 0; n < s.length; n += 2) w.push(...afuera(caja, s[n], s[n + 1])); return { ...q, uso: usos[i], p: w }; }),
      muebles: puestos.map((m) => { const [x, z] = afuera(caja, m.u, m.v), [ax, az] = afuera(caja, m.u + m.mu, m.v + m.mv); return { t: m.t, x, z, r: Math.atan2(ax - x, az - z), w: m.w, f: m.f, e: m.e }; }),
    });
    return;
  }
  for (const q of terreno.lista) c.celdas[q.i] = q.antes;
}
/** Desde dónde revisar un mueble que está pegado a una puerta: en su mismo cuarto y fuera del vano, que con la puerta cerrada queda tapado. */
function lejosDelVano(c: Ciudad, caja: Interior['caja'], lote: Lote | undefined, u: number, v: number) {
  for (let d = 0.2; lote && d < 1.2; d += 0.2) for (let k = 0; k < 16; k++) {
    const a = (k / 8) * Math.PI, pu = u + Math.cos(a) * d, pv = v + Math.sin(a) * d, [x, z] = afuera(caja, pu, pv), q = c.en(x, z);
    if (contiene(lote, pu, pv) && q & DENTRO && q & LLEGA && !(q & PUERTA) && c.entra(x, z)) return { x, z };
  }
  return null;
}
/** Las puertas, según lo que pasó en la casa. */
function comoQuedaron(c: Ciudad, puertas: number[], como: NonNullable<Historia['puertas']>, tabiques: Tabique[], lotes: Lote[], usos: Uso[]) {
  for (const [n, id] of puertas.entries()) {
    const p = c.puertas[id];
    if (como !== 'banio') { p.cerrada = como !== 'abiertas'; continue; }
    if (!n) continue;
    const t = tabiques[n - 1], de = (o: number) => usos[lotes.findIndex((q) => contiene(q, t.eje ? t.s : t.en + o, t.eje ? t.en + o : t.s))];
    p.cerrada = de(-0.6) === 'banio' || de(0.6) === 'banio';
  }
}
/** Las celdas del edificio, con cómo estaban antes, y su cuadrado en la grilla con un borde de vereda. */
interface Terreno { lista: { i: number; antes: number; borde: number; vano: boolean; x: number; z: number; u: number; v: number }[]; i0: number; j0: number; w: number; h: number; mia: Uint8Array; vista: Uint8Array }
function medir(c: Ciudad, p: number[], caja: Caja, en: Entrada): Terreno {
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (let i = 0; i < p.length; i += 2) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); z0 = Math.min(z0, p[i + 1]); z1 = Math.max(z1, p[i + 1]); }
  const i0 = Math.max(2, Math.floor((x0 - c.x0) / PASO) - 6), j0 = Math.max(2, Math.floor((z0 - c.z0) / PASO) - 6), w = Math.min(c.ancho - 2, Math.ceil((x1 - c.x0) / PASO) + 6) - i0, h = Math.min(c.alto - 2, Math.ceil((z1 - c.z0) / PASO) + 6) - j0;
  const t: Terreno = { lista: [], i0, j0, w, h, mia: new Uint8Array(w * h), vista: new Uint8Array(w * h) };
  const { celdas, ancho, x0: gx, z0: gz } = c, paso = PASO, dentro = DENTRO;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = gx + (i + i0 + 0.5) * paso, z = gz + (j + j0 + 0.5) * paso, n = (j + j0) * ancho + i + i0;
    if (celdas[n] & dentro || x < x0 || x > x1 || z < z0 || z > z1 || !dentroDe(p, x, z)) continue;
    const [u, v] = adentro(caja, x, z);
    t.mia[j * w + i] = 1;
    t.lista.push({ i: n, antes: celdas[n], borde: alBorde(p, x, z), vano: enVano(en, x, z), x, z, u, v });
  }
  return t;
}
const enVano = (d: { x: number; z: number; ux: number; uz: number; nx: number; nz: number }, x: number, z: number) => Math.abs((x - d.x) * d.ux + (z - d.z) * d.uz) < PASA && Math.abs((x - d.x) * d.nx + (z - d.z) * d.nz) < 0.9;
export const enTabique = (t: Tabique, u: number, v: number) => Math.abs((t.eje ? v : u) - t.en) < TABIQUE && (t.eje ? u : v) > t.desde - 0.2 && (t.eje ? u : v) < t.hasta + 0.2;
export const enVanoDe = (t: Tabique, u: number, v: number) => enTabique(t, u, v) && Math.abs((t.eje ? u : v) - t.s) < PASA;

/** Pasa el plano a la grilla. Devuelve null si se llega a todos los cuartos desde la calle, o un punto (u, v) al que no. */
function asentar(c: Ciudad, caja: Caja, terreno: Terreno, en: Entrada, tabiques: Tabique[], puestos: Puesto[]): [number, number] | null {
  // copias a mano: esto corre cientos de miles de veces al abrir el juego
  const { celdas, x0: gx, z0: gz, ancho } = c, { lista, i0: a0, j0: b0, w, h, mia, vista } = terreno, PARED = SOLIDO | TAPA, solido = SOLIDO, puerta = PUERTA, llegan = LLEGA, paso = PASO;
  const quitar = ~(SOLIDO | TAPA | LLEGA), dentro = DENTRO, bajos = puestos.filter((m) => !LIVIANOS.has(m.t));
  for (const q of lista) {
    let v = (q.antes & quitar) | dentro;
    if (q.borde < MURO) v |= q.vano ? puerta : PARED;
    else if (!q.vano) {
      for (const t of tabiques) if (enTabique(t, q.u, q.v)) { if (enVanoDe(t, q.u, q.v)) v |= puerta; else { v = (v & ~puerta) | PARED; break; } }
      if (!(v & (solido | puerta))) for (const m of bajos) if (Math.abs(q.u - m.u) < m.du && Math.abs(q.v - m.v) < m.dv) { v |= solido; break; }
    }
    celdas[q.i] = v;
  }
  // se camina desde la vereda para adentro (el terreno tiene un borde de vereda alrededor)
  vista.fill(0);
  const ci = Math.floor((en.x + en.nx * 0.8 - gx) / paso) - a0, cj = Math.floor((en.z + en.nz * 0.8 - gz) / paso) - b0, cola: number[] = [], umbral: number[] = [];   // umbral: la vereda pegada a la puerta, que antes no se podía pisar
  const pisar = (a: number, b: number, primera: boolean) => {
    if (a < 0 || b < 0 || a >= w || b >= h) return;
    const k = b * w + a, n = (b + b0) * ancho + a + a0;
    if (vista[k] || (celdas[n] & solido) || (primera && !(celdas[n] & llegan)) || (!mia[k] && (Math.abs(a - ci) > 3 || Math.abs(b - cj) > 3)) || !c.entra(gx + (a + a0 + 0.5) * paso, gz + (b + b0 + 0.5) * paso)) return;
    vista[k] = 1; cola.push(k);
    if (mia[k]) pisadas++; else if (!(celdas[n] & llegan)) umbral.push(n);
    celdas[n] |= llegan;
  };
  let pisadas = 0;
  for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) if (!mia[(cj + b) * w + ci + a]) pisar(ci + a, cj + b, true);
  for (let n = 0; n < cola.length; n++) { const a = cola[n] % w, b = (cola[n] - a) / w; pisar(a + 1, b, false); pisar(a - 1, b, false); pisar(a, b + 1, false); pisar(a, b - 1, false); }
  const llega = (u: number, v: number) => { const [x, z] = afuera(caja, u, v); for (const a of [0, -0.5, 0.5]) for (const b of [0, -0.5, 0.5]) if (c.en(x + a, z + b) & llegan) return true; return false; };
  const deshacer = (u: number, v: number): [number, number] => { for (const n of umbral) celdas[n] &= ~llegan; return [u, v]; };
  if (pisadas < 12) return deshacer(...adentro(caja, en.x, en.z));
  for (const t of tabiques) for (const o of [-0.9, 0.9]) { const q: [number, number] = t.eje ? [t.s, t.en + o] : [t.en + o, t.s]; if (!llega(...q)) return deshacer(...q); }
  // que no quede medio cuarto encerrado detrás de un mueble
  let falta = 0, su = 0, sv = 0;
  for (const q of lista) if (!(celdas[q.i] & (solido | llegan)) && c.entra(q.x, q.z)) { falta++; su = q.u; sv = q.v; }
  return falta > pisadas * 0.25 ? deshacer(su, sv) : null;
}
