/**
 * De quién es cada auto y dónde quedaron sus llaves: puestas, adentro, en la casa del dueño o encima del dueño.
 * Sale del número del auto y del mapa, así todas las pantallas dicen lo mismo sin mandarse nada.
 */
import { crearAzar } from './azar';
import { AUTOS } from './autos';
import type { Ciudad } from './ciudad';
import { objeto, type Cosa } from './objetos';

export type Donde = 'contacto' | 'visera' | 'guantera' | 'casa' | 'duenio' | 'perdida';
/** Colores de cada pintura, en el orden de `src/dibujo/ciudad/modelos-autos.ts`. */
const COLORES = [['blanco', 'gris', 'rojo'], ['gris', 'negro', 'blanco'], ['gris oscuro', 'blanco', 'azul'], ['blanco', 'azul', 'rojo']];
const CORTOS = ['Gol', 'Corolla', 'Cronos', 'Fiat Uno'];
/** De cada cien autos de ese modelo, cuántos vinieron con alarma: los más nuevos y caros, casi todos. */
const ALARMA = [45, 90, 80, 10];

/** Dónde quería estar la llave, sin mirar el mapa. */
export function dondeQuedo(id: number): Donde {
  const q = crearAzar(id * 104729 + 7)();
  if (q < 0.08) return 'contacto';
  if (q < 0.15) return 'visera';
  if (q < 0.22) return 'guantera';
  if (q < 0.7) return 'casa';
  return q < 0.84 ? 'duenio' : 'perdida';
}
export const conAlarma = (id: number, modelo: number) => crearAzar(id * 6151 + 13)() * 100 < ALARMA[modelo];

export const nombreAuto = (modelo: number, color: number) => `${CORTOS[modelo] ?? AUTOS[0].nombre} ${COLORES[modelo]?.[color] ?? ''}`.trim();
/** La llave de un auto. Lleva anotado cuál es (`c`: modelo y pintura) para poder nombrarla. */
export function llaveDe(ciudad: Ciudad, id: number): Cosa {
  const a = ciudad.autos[id];
  return { o: 'llaveauto', n: 1, de: id, c: a.modelo * 10 + a.color };
}
/** El nombre de una cosa; el de una llave dice de qué auto es. */
export const nombreCosa = (c: Cosa) => (c.o === 'llaveauto' && c.c !== undefined && c.c < AUTOS.length * 10 ? `Llaves del ${nombreAuto(Math.floor(c.c / 10), c.c % 10)}` : objeto(c.o).nombre);

export interface Casa { id: number; tipo: string; x: number; z: number }
const LEJOS = 60;
const casas = new WeakMap<Ciudad, Map<number, Casa>>();
/** En qué mueble de qué casa están las llaves de cada auto que las tiene guardadas: la casa más cercana, una por auto. */
export function casasDeAutos(ciudad: Ciudad) {
  const hechas = casas.get(ciudad);
  if (hechas) return hechas;
  const l = new Map<number, Casa>(), zonas = new Map<string, Casa[]>(), usadas = new Set<number>();
  const zona = (x: number, z: number) => `${Math.floor(x / LEJOS)},${Math.floor(z / LEJOS)}`;
  for (const { id, tipo, x, z } of ciudad.saqueables) {
    if (tipo !== 'cajonera' && tipo !== 'alacena') continue;
    if (ciudad.interiorEn(x, z)?.clase !== 'casa') continue;
    const k = zona(x, z);
    zonas.set(k, [...(zonas.get(k) ?? []), { id, tipo, x, z }]);
  }
  for (const a of ciudad.autos) {
    if (dondeQuedo(a.id) !== 'casa') continue;
    let mejor: Casa | null = null, dm = LEJOS;
    for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) for (const c of zonas.get(zona(a.x + i * LEJOS, a.z + j * LEJOS)) ?? []) {
      const d = Math.hypot(c.x - a.x, c.z - a.z);
      if (d < dm && !usadas.has(c.id)) { dm = d; mejor = c; }
    }
    if (!mejor) continue;
    usadas.add(mejor.id);
    l.set(a.id, mejor);
  }
  casas.set(ciudad, l);
  return l;
}
/** Dónde está de verdad: si cerca no hay ninguna casa donde guardarla, se perdió. */
export function dondeLlave(ciudad: Ciudad, id: number): Donde {
  const d = dondeQuedo(id);
  return d === 'casa' && !casasDeAutos(ciudad).has(id) ? 'perdida' : d;
}
const LADOS = ['norte', 'noreste', 'este', 'sureste', 'sur', 'suroeste', 'oeste', 'noroeste'];
/** "a 14 m, al norte". */
export function rumboA(de: { x: number; z: number }, a: { x: number; z: number }) {
  const dx = a.x - de.x, dz = a.z - de.z;
  return `a ${Math.round(Math.hypot(dx, dz))} m, al ${LADOS[Math.round((Math.atan2(dx, dz) / Math.PI) * 4 + 8) % 8]}`;
}
/** Lo que se puede saber de la llave parado al lado del auto. `tomada`: alguien ya la agarró. */
export function pista(ciudad: Ciudad, id: number, yo: { x: number; z: number }, e: { contacto: boolean; guantera: boolean }, tomada: boolean) {
  if (e.contacto) return 'Puesta en el contacto';
  if (tomada) return 'Alguien ya se la llevó';
  const d = dondeLlave(ciudad, id);
  if (d === 'duenio') return 'La tiene el dueño: un zombi al lado de este auto';
  if (d === 'casa') {
    const c = casasDeAutos(ciudad).get(id)!;
    return `En la casa del dueño (${rumboA(yo, c)}), en ${c.tipo === 'cajonera' ? 'los cajones' : 'la mesada'}`;
  }
  return e.guantera ? 'No está por ningún lado' : 'No está a la vista: fijate en la guantera';
}
