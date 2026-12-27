/**
 * Las misiones. Son del grupo: lo que hace cualquiera suma para todos.
 *
 * Para agregar una, copiá una de la lista y cambiale los datos. No hace falta tocar nada más.
 * Cada misión es una fila de pasos que se cumplen en orden:
 *   ir       llegar a un lugar
 *   juntar   tener entre todos una cantidad de cosas en las mochilas
 *   entregar llevar cosas a un lugar (se descuentan de las mochilas)
 *   matar    sacarse zombis de encima (con "lugar", solo cuentan los de esa zona)
 *   aguantar quedarse vivo en una zona un rato (atrae zombis)
 *   amanecer llegar vivo a la mañana siguiente
 * "requiere" es la misión que hay que terminar antes. Los nombres de LUGARES salen de OpenStreetMap.
 */
import type { IdObjeto } from './objetos';

export const LUGARES = {
  plaza: { nombre: 'Plaza 9 de Julio', osm: 'Plaza 9 de Julio' },
  catedral: { nombre: 'Catedral San José', osm: 'Catedral San José' },
  municipalidad: { nombre: 'Municipalidad', osm: 'Municipalidad de Posadas' },
  bosetti: { nombre: 'Paseo Bosetti', osm: 'Paseo Bosetti' },
  andresito: { nombre: 'Monumento a Andresito (Costanera)', osm: 'Monumento Andrés Guacurarí' },
  mensu: { nombre: 'Paseo del Mensú (Costanera)', osm: 'Paseo del Mensú' },
} as const;
export type IdLugar = keyof typeof LUGARES;

export type Paso =
  | { tipo: 'ir'; texto: string; lugar: IdLugar; radio?: number }
  | { tipo: 'juntar'; texto: string; cosas: IdObjeto[]; cantidad: number }
  | { tipo: 'entregar'; texto: string; cosas: IdObjeto[]; cantidad: number; lugar: IdLugar }
  | { tipo: 'matar'; texto: string; cantidad: number; lugar?: IdLugar; radio?: number }
  | { tipo: 'aguantar'; texto: string; segundos: number; lugar: IdLugar; radio?: number }
  | { tipo: 'amanecer'; texto: string };

export interface Mision { id: string; nombre: string; cuento: string; requiere?: string; pasos: Paso[]; premio: { o: IdObjeto; n: number }[] }

export const MISIONES: Mision[] = [
  {
    id: 'provisiones', nombre: 'Provisiones para el primer día',
    cuento: 'El centro quedó vacío de golpe. Antes de pensar en irte, necesitás algo para comer y tomar.',
    pasos: [
      { tipo: 'juntar', texto: 'Juntá comida', cosas: ['chipa', 'reviro', 'lata', 'mandioca', 'galletitas'], cantidad: 3 },
      { tipo: 'juntar', texto: 'Juntá algo para tomar', cosas: ['agua', 'gaseosa', 'terere'], cantidad: 2 },
      { tipo: 'matar', texto: 'Sacate zombis de encima', cantidad: 3 },
    ],
    premio: [{ o: 'bate', n: 1 }],
  },
  {
    id: 'catedral', nombre: 'Remedios para la Catedral',
    cuento: 'Hay gente refugiada en la Catedral y no tienen con qué curarse. Las farmacias del centro están abiertas… y llenas.',
    requiere: 'provisiones',
    pasos: [
      { tipo: 'entregar', texto: 'Llevá vendas o botiquines a la Catedral', cosas: ['venda', 'botiquin'], cantidad: 3, lugar: 'catedral' },
    ],
    premio: [{ o: 'terere', n: 2 }, { o: 'reviro', n: 1 }],
  },
  {
    id: 'bosetti', nombre: 'Despejar el Paseo Bosetti',
    cuento: 'Es el paso más corto hacia el río, pero está tomado. Hay que limpiarlo.',
    requiere: 'provisiones',
    pasos: [
      { tipo: 'ir', texto: 'Andá al Paseo Bosetti', lugar: 'bosetti', radio: 25 },
      { tipo: 'matar', texto: 'Despejá la zona', cantidad: 8, lugar: 'bosetti', radio: 60 },
    ],
    premio: [{ o: 'machete', n: 1 }, { o: 'venda', n: 2 }],
  },
  {
    id: 'amanecer', nombre: 'Llegar al amanecer',
    cuento: 'De noche ven menos, pero son más y algunos corren. Aguantá hasta que salga el sol.',
    requiere: 'provisiones',
    pasos: [{ tipo: 'amanecer', texto: 'Llegá con vida a la mañana' }],
    premio: [{ o: 'botiquin', n: 1 }, { o: 'chipa', n: 3 }],
  },
  {
    id: 'radio', nombre: 'Una señal desde la Costanera',
    cuento: 'Del otro lado del río, en Encarnación, todavía hay luces. Con una radio, desde la Costanera capaz te escuchan.',
    requiere: 'catedral',
    pasos: [
      { tipo: 'juntar', texto: 'Conseguí una radio (comisaría o ferretería)', cosas: ['radio'], cantidad: 1 },
      { tipo: 'juntar', texto: 'Conseguí pilas', cosas: ['pilas'], cantidad: 2 },
      { tipo: 'ir', texto: 'Subí al Monumento a Andresito', lugar: 'andresito', radio: 14 },
      { tipo: 'aguantar', texto: 'Transmití y aguantá, el ruido los atrae', segundos: 45, lugar: 'andresito', radio: 25 },
    ],
    premio: [{ o: 'botiquin', n: 1 }, { o: 'agua', n: 2 }],
  },
  {
    id: 'lancha', nombre: 'La lancha',
    cuento: 'Contestaron: hay una lancha escondida en la Costanera, sin una gota de nafta. Es la salida.',
    requiere: 'radio',
    pasos: [
      { tipo: 'entregar', texto: 'Llevá bidones de nafta al Paseo del Mensú', cosas: ['nafta'], cantidad: 2, lugar: 'mensu' },
      { tipo: 'aguantar', texto: 'Aguantá mientras arranca el motor', segundos: 60, lugar: 'mensu', radio: 25 },
    ],
    premio: [{ o: 'terere', n: 1 }],
  },
];
export interface Avance { id: string; paso: number; cuenta: number; hecha: boolean }
export const metaDe = (p: Paso) => (p.tipo === 'aguantar' ? p.segundos : 'cantidad' in p ? p.cantidad : 1);
