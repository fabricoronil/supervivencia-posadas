/**
 * Las ventanas, las puertas de atrás y las vallas: dónde están y qué ocupan en la grilla. Se ponen cuando las casas ya
 * están armadas, sin mover nada de lo que había. Cómo se usan está en sistemas/aberturas.ts.
 */
import { crearAzar, entre } from './azar';
import { CALLE, DENTRO, LLEGA, PASO, PEATONAL, PUERTA, SOLIDO, TAPA, type Ciudad } from './ciudad';
import { dentroDe, superficie, type Interior, type Uso } from './interiores';

/** Rota y sin vidrios en el marco: se pasa sin cortarse. Las demás son CERRADA, ABIERTA y ROTA. */
export const LIMPIA = 3;
export const ANTEPECHO = 0.95, DINTEL = 2.1;   // metros: dónde empieza y dónde termina una ventana
export const ALTO_VALLA = 1.05;
export type TipoValla = 'madera' | 'alambre' | 'tapia';
/** Un tramo de cerco. (ux, uz) a lo largo y (nx, nz) hacia afuera de la casa. */
export interface Valla { id: number; x: number; z: number; ux: number; uz: number; nx: number; nz: number; largo: number; tipo: TipoValla }

interface Hueco { x: number; z: number; ux: number; uz: number; nx: number; nz: number; largo: number }
const MEDIO = 0.82;   // en la grilla, igual que las puertas: por acá entra una persona
/** Cuántas ventanas puede tener cada habitación. */
const VENTANAS: Partial<Record<Uso, number>> = { living: 2, dormitorio: 1, cocina: 1, ambiente: 2, salon: 3, bar: 3, oficina: 1, recepcion: 2, consultorio: 1, banio: 1 };
const GRANDES = new Set<Uso>(['salon', 'bar', 'recepcion']);

/** Todos los lugares de las paredes de afuera donde entra una abertura: libre de los dos lados. */
function* huecos(c: Ciudad, p: readonly number[], paso: number): Generator<Hueco> {
  const gira = superficie(p) > 0 ? 1 : -1;
  for (let i = 0; i < p.length; i += 2) {
    const ax = p[i], az = p[i + 1], dx = p[(i + 2) % p.length] - ax, dz = p[(i + 3) % p.length] - az, largo = Math.hypot(dx, dz);
    if (largo < 2.4) continue;
    const ux = dx / largo, uz = dz / largo, nx = uz * gira, nz = -ux * gira;
    for (let s = 1.2; s <= largo - 1.2; s += paso) {
      const x = ax + ux * s, z = az + uz * s, en = (o: number, l = 0) => c.en(x + nx * o + ux * l, z + nz * o + uz * l);
      if (!(en(0.8) & LLEGA) || en(0.8) & DENTRO || !c.entra(x + nx * 0.8, z + nz * 0.8)) continue;
      if ((en(-1) & (LLEGA | DENTRO)) !== (LLEGA | DENTRO) || !c.entra(x - nx, z - nz)) continue;
      if ([-0.9, -0.6, -0.3, 0, 0.3, 0.6, 0.9].some((l) => en(-0.85, l) & TAPA)) continue;   // justo termina una pared de adentro
      yield { x, z, ux, uz, nx, nz, largo };
    }
  }
}
/** Las celdas de pared que tapa una abertura. */
function celdasDe(c: Ciudad, q: Hueco) {
  const l: number[] = [];
  const i0 = Math.floor((q.x - 1.4 - c.x0) / PASO), j0 = Math.floor((q.z - 1.4 - c.z0) / PASO);
  for (let j = j0; j < j0 + 7; j++) for (let i = i0; i < i0 + 7; i++) {
    const x = c.x0 + (i + 0.5) * PASO - q.x, z = c.z0 + (j + 0.5) * PASO - q.z, n = j * c.ancho + i;
    if (Math.abs(x * q.ux + z * q.uz) < MEDIO && Math.abs(x * q.nx + z * q.nz) < 0.9 && (c.celdas[n] & (DENTRO | TAPA)) === (DENTRO | TAPA) && !(c.celdas[n] & PUERTA)) l.push(n);
  }
  return l;
}
const lejosDe = (q: { x: number; z: number }, l: { x: number; z: number }[], d: number) => l.every((o) => Math.hypot(o.x - q.x, o.z - q.z) > d);

/** Prueba un cambio en la grilla: si con eso se cruza la pared caminando, queda; si no, la deja como estaba. */
function abrirPaso(c: Ciudad, q: Hueco, celdas: number[]) {
  const antes = celdas.map((k) => c.celdas[k]);
  for (const k of celdas) c.celdas[k] = (c.celdas[k] & ~(SOLIDO | TAPA)) | PUERTA | LLEGA;
  let pasa = celdas.length > 0;
  for (let o = -1; o <= 0.8 && pasa; o += 0.1) pasa = c.entra(q.x + q.nx * o, q.z + q.nz * o);
  if (!pasa) celdas.forEach((k, i) => { c.celdas[k] = antes[i]; });
  return pasa;
}

export function sumarAberturas(c: Ciudad) {
  for (const casa of c.interiores) {
    if (casa.clase === 'catedral') continue;
    const r = crearAzar(casa.edificio * 53 + 29), frente = c.puertas[casa.puertas[0]];
    puertaDeAtras(c, casa, r);
    // cerca de la plaza no hay casas con llave: es donde se empieza
    if (casa.clase === 'casa' && frente.cerrada && Math.hypot(frente.x, frente.z) > 160 && r() < 0.35) frente.llave = true;
    const puertas = casa.puertas.map((id) => c.puertas[id]), puestas: Hueco[] = [], cuantas = new Map<number, number>();
    // al azar, pero siempre igual para la misma casa; primero las que no dan al frente, que son las que sirven para escapar
    // el frente de un negocio es todo vidriera pintada: ahí va una sola, y si no hay otra salida
    const todos = [...huecos(c, casa.p, 0.5)], negocio = casa.clase === 'comercio' || casa.clase === 'bar', otros = todos.filter((q) => q.nx * frente.nx + q.nz * frente.nz < 0.7), sola = negocio && !otros.length;
    const l = (negocio && otros.length ? otros : todos).map((q) => ({ q, nota: r() + (q.nx * frente.nx + q.nz * frente.nz < 0.7 ? 0.35 : 0) })).sort((a, b) => b.nota - a.nota);
    for (const { q } of l) {
      if (puestas.length >= (sola ? 1 : casa.clase === 'casa' ? 5 : 8)) break;
      if (!lejosDe(q, puertas.filter((p) => p.calle), 2.1) || !lejosDe(q, puestas, 2.8)) continue;
      const k = casa.cuartos.findIndex((h) => h.p.length > 5 && dentroDe(h.p, q.x - q.nx * 0.9, q.z - q.nz * 0.9)), uso = casa.cuartos[k]?.uso;
      if (!uso || (cuantas.get(k) ?? 0) >= (VENTANAS[uso] ?? 0)) continue;
      const celdas = celdasDe(c, q), antes = celdas.map((n) => c.celdas[n]);
      if (casa.escondites.some((e) => celdas.includes(c.celda(e.x, e.z)))) continue;
      if (!abrirPaso(c, q, celdas)) continue;
      // se ve de un lado al otro, pero no se camina: hay que treparla
      celdas.forEach((n, i) => { c.celdas[n] = (antes[i] & ~TAPA) | SOLIDO | PUERTA; });
      cuantas.set(k, (cuantas.get(k) ?? 0) + 1);
      puestas.push(q);
      const id = c.ventanas.length, { x, z, ux, uz, nx, nz } = q;
      c.ventanas.push({ id, casa: casa.id, x, z, ux, uz, nx, nz, ancho: GRANDES.has(uso) && q.largo > 4 ? 1.9 : uso === 'banio' ? 1 : 1.3, celdas, cerrada: r() < 0.88, pestillo: r() < 0.5 });
      casa.ventanas.push(id);
    }
  }
}
/** Otra salida, lo más lejos posible de la puerta del frente y en otra pared. */
function puertaDeAtras(c: Ciudad, casa: Interior, r: () => number) {
  const f = c.puertas[casa.puertas[0]];
  const l = [...huecos(c, casa.p, 0.4)]
    .filter((q) => (q.nx * f.nx + q.nz * f.nz < 0.7 || Math.hypot(q.x - f.x, q.z - f.z) > 9) && lejosDe(q, [f], 3))
    .map((q) => ({ q, nota: Math.hypot(q.x - f.x, q.z - f.z) + r() * 3 })).sort((a, b) => b.nota - a.nota);
  for (const { q } of l) {
    const celdas = celdasDe(c, q);
    // con la puerta cerrada, lo que quedara en el umbral no se podría revisar
    if (casa.escondites.some((e) => celdas.includes(c.celda(e.x, e.z)))) continue;
    if (!abrirPaso(c, q, celdas)) continue;
    const id = c.puertas.length, { x, z, ux, uz, nx, nz } = q, cerrada = r() < 0.92;
    c.puertas.push({ id, casa: casa.id, x, z, ux, uz, nx, nz, calle: true, celdas, cerrada, llave: cerrada && r() < 0.45 });
    casa.puertas.push(id);
    return;
  }
}

// ---------- vallas
const VEREDA = 4.9, TRAMO = 2.2, GRUESO = 0.37;
/** Cercos bajos en los frentes y patios que tienen lugar. Siempre queda una entrada: nada se vuelve inalcanzable. */
export function levantarVallas(c: Ciudad) {
  // con las puertas cerradas: si no, una valla que tapa la salida de atrás parece dejar paso, dando la vuelta por adentro
  const hojas = c.puertas.flatMap((p) => p.celdas).filter((k) => !(c.celdas[k] & SOLIDO));
  for (const k of hojas) c.celdas[k] |= SOLIDO;
  cercarPatios(c);
  for (const k of hojas) c.celdas[k] &= ~SOLIDO;
}
function cercarPatios(c: Ciudad) {
  for (const casa of c.interiores) {
    if (casa.clase !== 'casa') continue;
    const r = crearAzar(casa.edificio * 71 + 3), p = casa.p, gira = superficie(p) > 0 ? 1 : -1, sorteo = r();
    const tipo: TipoValla = sorteo < 0.4 ? 'madera' : sorteo < 0.7 ? 'alambre' : 'tapia';
    if (r() < 0.2) continue;
    for (let i = 0; i < p.length; i += 2) {
      const ax = p[i], az = p[i + 1], dx = p[(i + 2) % p.length] - ax, dz = p[(i + 3) % p.length] - az, largo = Math.hypot(dx, dz);
      if (largo < 5) continue;
      const ux = dx / largo, uz = dz / largo, nx = uz * gira, nz = -ux * gira;
      // cuánto patio hay antes de la calle o de otra pared
      let fondo = 11, calle = false;
      for (const f of [0.15, 0.5, 0.85]) for (let d = 0.8; d < fondo; d += 0.4) {
        const x = ax + ux * largo * f + nx * d, z = az + uz * largo * f + nz * d;
        const q = c.en(x, z);
        if (q & (CALLE | PEATONAL | SOLIDO)) { fondo = d; calle = !!(q & CALLE); }
      }
      const o = Math.min(fondo - (calle ? VEREDA : 1.5), 4.2);   // del otro lado queda la vereda, o lugar para que pase una persona
      if (o < 2.2) continue;
      const puertas = casa.puertas.map((id) => c.puertas[id]).filter((q) => q.calle && q.nx * nx + q.nz * nz > 0.9).map((q) => (q.x - ax) * ux + (q.z - az) * uz);
      const entrada = puertas[0] ?? entre(r, 1.5, largo - 1.5), lados = r() < 0.75;
      const tramos: [number, number, number, number][] = [];   // x, z, y para dónde sigue
      const linea = (x: number, z: number, vx: number, vz: number, l: number, corta?: number) => {
        const n = Math.max(1, Math.round(l / TRAMO)), w = l / n;
        for (let k = 0; k < n; k++) {
          const s = (k + 0.5) * w;
          if (corta !== undefined && Math.abs(s - corta) < w / 2 + 0.75) continue;
          tramos.push([x + vx * s, z + vz * s, vx * w, vz * w]);
        }
      };
      linea(ax + nx * o, az + nz * o, ux, uz, largo, entrada);
      if (lados) for (const s of [0, largo]) linea(ax + ux * s, az + uz * s, nx, nz, o);
      cercar(c, tramos, tipo, nx, nz, { x: ax + ux * entrada + nx * o * 0.5, z: az + uz * entrada + nz * o * 0.5 }, { x: ax + ux * entrada + nx * (o + 0.9), z: az + uz * entrada + nz * (o + 0.9) });
    }
  }
}
function cercar(c: Ciudad, tramos: [number, number, number, number][], tipo: TipoValla, nx: number, nz: number, adentro: { x: number; z: number }, afuera: { x: number; z: number }) {
  if (tramos.length < 2 || !c.entra(adentro.x, adentro.z) || !c.entra(afuera.x, afuera.z)) return;
  const antes = comunicadas(c, tramos), nuevas: number[] = [], mias = new Set<number>(), hechas: Omit<Valla, 'id'>[] = [];
  for (const [x, z, wx, wz] of tramos) {
    const largo = Math.hypot(wx, wz), ux = wx / largo, uz = wz / largo;
    let libre = true;
    for (let s = -largo / 2; s <= largo / 2 && libre; s += 0.25) { const q = c.en(x + ux * s, z + uz * s); if (!mias.has(c.celda(x + ux * s, z + uz * s))) libre = (q & (CALLE | PEATONAL | DENTRO | PUERTA | SOLIDO | LLEGA)) === LLEGA; }
    // de costado a la puerta de un vecino no
    if (!libre || c.puertas.some((q) => q.calle && Math.hypot(q.x - x, q.z - z) < largo / 2 + 1.1 && Math.abs((q.x - x) * -uz + (q.z - z) * ux) < 1.3)) continue;
    const suma: number[] = [];
    for (let s = -largo / 2; s <= largo / 2 + 0.01; s += 0.2) c.celdasDeCirculo(x + ux * s, z + uz * s, GRUESO, (k) => { if (!(c.celdas[k] & SOLIDO)) { c.celdas[k] |= SOLIDO | PUERTA; suma.push(k); } });
    if (!suma.length) continue;
    nuevas.push(...suma);
    for (const k of suma) mias.add(k);
    const frente = Math.abs(ux * nx + uz * nz) < 0.5;
    hechas.push({ x, z, ux, uz, largo, tipo, nx: frente ? nx : uz, nz: frente ? nz : -ux });
  }
  if (!hechas.length) return;
  if (hechas.length < 2 || corta(antes, comunicadas(c, tramos))) { for (const k of nuevas) c.celdas[k] &= ~(SOLIDO | PUERTA); return; }
  for (const v of hechas) c.vallas.push({ id: c.vallas.length, ...v });
}
/** Le pone el mismo número a todo lo que se comunica caminando, en los alrededores de unos tramos. 0: ahí no entra nadie. */
function comunicadas(c: Ciudad, tramos: [number, number, number, number][]) {
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const [x, z] of tramos) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  const M = 4, i0 = Math.max(2, Math.floor((x0 - M - c.x0) / PASO)), j0 = Math.max(2, Math.floor((z0 - M - c.z0) / PASO)), w = Math.min(c.ancho - 2, Math.ceil((x1 + M - c.x0) / PASO)) - i0, h = Math.min(c.alto - 2, Math.ceil((z1 + M - c.z0) / PASO)) - j0;
  const de = new Int32Array(w * h);
  for (let k = 0; k < de.length; k++) de[k] = c.entra(c.x0 + ((k % w) + i0 + 0.5) * PASO, c.z0 + (Math.floor(k / w) + j0 + 0.5) * PASO) ? -1 : 0;
  let n = 0;
  for (let k = 0; k < de.length; k++) {
    if (de[k] !== -1) continue;
    const pila = [k];
    de[k] = ++n;
    while (pila.length) {
      const q = pila.pop()!, a = q % w;
      for (const o of [a < w - 1 ? q + 1 : -1, a ? q - 1 : -1, q + w, q - w]) if (de[o] === -1) { de[o] = n; pila.push(o); }
    }
  }
  return de;
}
/** ¿Las vallas cortaron algún paso? Lo que se comunicaba antes se tiene que seguir comunicando. */
function corta(antes: Int32Array, ahora: Int32Array) {
  const va = new Map<number, number>();
  for (let k = 0; k < antes.length; k++) {
    if (!antes[k] || !ahora[k]) continue;
    const q = va.get(antes[k]);
    if (q === undefined) va.set(antes[k], ahora[k]); else if (q !== ahora[k]) return true;
  }
  return false;
}
