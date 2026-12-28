/** Lo que se cocina en una hornalla o en la parrilla. Para sumar una comida, copiá un renglón. */
import type { IdObjeto } from './objetos';

export interface Comida { nombre: string; da: IdObjeto; pide: IdObjeto[]; en: ('hornalla' | 'parrilla')[]; segundos: number; vuelve?: IdObjeto }
export const COMIDAS: Comida[] = [
  { nombre: 'Guiso de arroz', da: 'guiso', pide: ['arroz', 'lata'], en: ['hornalla'], segundos: 7 },
  { nombre: 'Fideos con tuco', da: 'tallarines', pide: ['fideos', 'agua'], en: ['hornalla'], segundos: 6, vuelve: 'botella' },
  { nombre: 'Huevos fritos', da: 'fritos', pide: ['huevos'], en: ['hornalla'], segundos: 4 },
  { nombre: 'Asado', da: 'asado', pide: ['carne'], en: ['parrilla', 'hornalla'], segundos: 8 },
  { nombre: 'Mandioca frita', da: 'mandiofrita', pide: ['mandioca'], en: ['hornalla'], segundos: 5 },
  { nombre: 'Mate', da: 'mate', pide: ['yerba', 'agua'], en: ['hornalla'], segundos: 4, vuelve: 'botella' },
];
/** Lo que se pudre en la heladera cuando se corta la luz. */
export const SE_PUDRE: IdObjeto[] = ['carne', 'huevos', 'mandioca', 'reviro', 'chipa', 'terere'];
/** Horas que aguanta sin luz. */
export const AGUANTA_FRIO = 20;
