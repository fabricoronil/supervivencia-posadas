/** Lo que se puede fabricar y construir. Para sumar algo, copiá un renglón: aparece solo en la mochila, en "Fabricar". */
import { cuantas, objeto, type Cosa, type IdObjeto } from './objetos';

export interface Receta {
  id: string;
  nombre: string;
  icono: string;
  /** Lo que se gasta. */
  pide: { o: IdObjeto; n: number }[];
  /** Lo que hace falta tener y no se gasta. */
  con?: IdObjeto;
  da?: { o: IdObjeto; n: number };
  /** Se hace sobre la puerta que está al lado. */
  obra?: 'tapiar' | 'reparar';
  segundos: number;
  ayuda?: string;
}
export const RECETAS: Receta[] = [
  { id: 'trapos', nombre: 'Trapos (cortando una remera)', icono: 'trapo', pide: [{ o: 'remera', n: 1 }], da: { o: 'trapo', n: 3 }, segundos: 2 },
  { id: 'trapos2', nombre: 'Trapos (cortando una camisa)', icono: 'trapo', pide: [{ o: 'camisa', n: 1 }], da: { o: 'trapo', n: 3 }, segundos: 2 },
  { id: 'lanza', nombre: 'Lanza', icono: 'lanza', pide: [{ o: 'palo', n: 1 }, { o: 'cuchillo', n: 1 }, { o: 'trapo', n: 1 }], da: { o: 'lanza', n: 1 }, segundos: 4 },
  { id: 'batepuas', nombre: 'Bate con clavos', icono: 'batepuas', pide: [{ o: 'bate', n: 1 }, { o: 'clavos', n: 1 }], con: 'martillo', da: { o: 'batepuas', n: 1 }, segundos: 4 },
  { id: 'tablas', nombre: 'Tablas (cortando un tronco)', icono: 'tabla', pide: [{ o: 'tronco', n: 1 }], con: 'serrucho', da: { o: 'tabla', n: 3 }, segundos: 6, ayuda: 'Los troncos salen de talar árboles con un hacha.' },
  { id: 'tablas2', nombre: 'Tablas (partiendo un tronco)', icono: 'tabla', pide: [{ o: 'tronco', n: 1 }], con: 'hacha', da: { o: 'tabla', n: 2 }, segundos: 8 },
  { id: 'tapiar', nombre: 'Tapiar una puerta o ventana', icono: 'tabla', pide: [{ o: 'tabla', n: 2 }, { o: 'clavos', n: 1 }], con: 'martillo', obra: 'tapiar', segundos: 5, ayuda: 'Parate al lado de una ventana o de una puerta cerrada. Hasta 3 capas.' },
  { id: 'reparar', nombre: 'Rehacer una puerta rota', icono: 'puerta', pide: [{ o: 'tabla', n: 3 }, { o: 'clavos', n: 1 }], con: 'martillo', obra: 'reparar', segundos: 7, ayuda: 'Parate donde estaba la puerta.' },
];
/** Lo que falta para hacerla, en palabras. Vacío: se puede. */
export function falta(r: Receta, mochila: Cosa[]): string[] {
  const l = r.pide.filter((p) => cuantas(mochila, p.o) < p.n).map((p) => `${p.n - cuantas(mochila, p.o)} ${objeto(p.o).nombre.toLowerCase()}`);
  if (r.con && !cuantas(mochila, r.con)) l.push(objeto(r.con).nombre.toLowerCase());
  return l;
}
