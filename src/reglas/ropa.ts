/** La ropa: en qué parte del cuerpo va, cuánto cuida y qué lleva puesto cada zombi. */
import { entre, type Azar } from './azar';
import { objeto, type Cosa, type IdObjeto } from './objetos';

export const PARTES = ['cabeza', 'torso', 'piernas', 'pies', 'espalda'] as const;
export type Parte = (typeof PARTES)[number];
/** Dónde puede lastimar un zombi. */
export type Zona = 'cabeza' | 'torso' | 'brazos' | 'piernas' | 'pies';
export const NOMBRE_PARTE: Record<Parte, string> = { cabeza: 'Cabeza', torso: 'Torso', piernas: 'Piernas', pies: 'Pies', espalda: 'Espalda' };
export const NOMBRE_ZONA: Record<Zona, string> = { cabeza: 'la cabeza', torso: 'el torso', brazos: 'el brazo', piernas: 'la pierna', pies: 'el pie' };
export type Puesto = Partial<Record<Parte, Cosa>>;

/** De pie se la agarran con los brazos y el torso; las patadas y los del piso, con las piernas. */
const DONDE: [Zona, number][] = [['brazos', 0.36], ['torso', 0.26], ['piernas', 0.2], ['cabeza', 0.1], ['pies', 0.08]];
export function zonaAlAzar(r: Azar): Zona {
  let q = r();
  for (const [z, p] of DONDE) if ((q -= p) < 0) return z;
  return 'brazos';
}
/** Lo que está puesto y cubre esa zona, si hay algo. */
export function queCubre(ropa: Puesto, z: Zona): Cosa | null {
  for (const p of PARTES) {
    const c = ropa[p];
    if (c && objeto(c.o).ropa!.cubre.includes(z)) return c;
  }
  return null;
}
/** De 0 a 1: qué parte de los rasguños y de las mordidas frena. Rota cuida menos. */
export function cuida(c: Cosa | null) {
  const p = c && objeto(c.o).ropa;
  if (!p) return { rasguno: 0, mordida: 0 };
  const estado = 0.4 + 0.6 * Math.max(0, (c.uso ?? 100) / 100);
  return { rasguno: p.rasguno * estado, mordida: p.mordida * estado };
}
/** Un solo número para mostrar: cuánto cuida todo lo puesto, según dónde suelen lastimar. */
export function abrigo(ropa: Puesto) {
  return DONDE.reduce((s, [z, p]) => { const q = cuida(queCubre(ropa, z)); return s + p * (q.rasguno * 0.5 + q.mordida * 0.5); }, 0);
}
/** Lo que ven los demás: "remera:c0ffee,gorra:112233". */
/** La ropa puesta, en corto, para dibujarla. `sangre`: de 0 a 2, cuánto está manchada. */
export const dePies = (ropa: Puesto, sangre = 0) => [...PARTES.flatMap((p) => (ropa[p] ? [`${ropa[p]!.o}:${(ropa[p]!.c ?? 0x808080).toString(16)}`] : [])), ...(sangre ? [`sangre:${sangre}`] : [])].join(',');

const rgb = (r: number, g: number, b: number) => (r << 16) | (g << 8) | b;
interface Vestido { torso: IdObjeto; ct: number; cp: number; cabeza?: [IdObjeto, number]; espalda?: [IdObjeto, number]; pies?: IdObjeto }
/** Lo mismo que se ve en pantalla (ROPA_ZOMBI, en src/dibujo/ropa.ts): cada modelo sale vestido de dos maneras. */
const ZOMBIS: [Vestido, Vestido][] = [
  [{ torso: 'campera', ct: rgb(70, 74, 84), cp: rgb(62, 74, 98) }, { torso: 'campera', ct: rgb(52, 92, 60), cp: rgb(70, 86, 118), cabeza: ['gorra', rgb(128, 122, 104)] }],
  [{ torso: 'remera', ct: rgb(204, 128, 150), cp: rgb(66, 76, 104) }, { torso: 'remera', ct: rgb(190, 145, 62), cp: rgb(74, 62, 50), cabeza: ['sombrero', rgb(180, 146, 88)] }],
  [{ torso: 'remera', ct: rgb(128, 172, 206), cp: rgb(70, 80, 104) }, { torso: 'remera', ct: rgb(132, 54, 108), cp: rgb(46, 46, 52), espalda: ['mochilita', rgb(60, 82, 128)] }],
  [{ torso: 'remera', ct: rgb(120, 92, 160), cp: rgb(58, 62, 78) }, { torso: 'remera', ct: rgb(52, 128, 132), cp: rgb(128, 110, 80), cabeza: ['gorra', rgb(150, 40, 36)] }],
  [{ torso: 'camisa', ct: rgb(168, 160, 150), cp: rgb(64, 72, 92) }, { torso: 'camisa', ct: rgb(200, 196, 186), cp: rgb(70, 90, 64), cabeza: ['sombrero', rgb(120, 92, 60)] }],
  [{ torso: 'camisa', ct: rgb(206, 210, 216), cp: rgb(48, 50, 58) }, { torso: 'camisa', ct: rgb(176, 88, 48), cp: rgb(44, 62, 100), espalda: ['mochilita', rgb(86, 92, 52)] }],
  [{ torso: 'chaleco', ct: rgb(34, 40, 56), cp: rgb(36, 42, 60), pies: 'borcegos' }, { torso: 'chaleco', ct: rgb(34, 40, 56), cp: rgb(36, 42, 60), pies: 'borcegos' }],
];
const BOLSILLOS: IdObjeto[] = ['galletitas', 'pastillas', 'pilas', 'cuchillo', 'chipa', 'trapo', 'destornillador', 'gaseosa', 'venda'];

/** Lo que tiene encima un zombi caído: su ropa, gastada, y a veces algo en los bolsillos. */
export function encimaDe(modelo: number, id: number, r: Azar): Cosa[] {
  const v = ZOMBIS[modelo % ZOMBIS.length][(id >> 1) % 2], l: Cosa[] = [];
  const prenda = (o: IdObjeto, c: number, chance: number) => { if (r() < chance) l.push({ o, n: 1, c, uso: Math.round(entre(r, 30, 95)) }); };
  prenda(v.torso, v.ct, v.torso === 'chaleco' ? 0.5 : 0.65);
  prenda('pantalon', v.cp, 0.5);
  prenda(v.pies ?? 'zapatillas', v.pies ? rgb(30, 26, 24) : rgb(120, 116, 110), 0.35);
  if (v.cabeza) prenda(...v.cabeza, 0.9);
  if (v.espalda) prenda(...v.espalda, 1);
  if (r() < 0.35) l.push({ o: BOLSILLOS[Math.floor(r() * BOLSILLOS.length)], n: 1 });
  return l;
}
