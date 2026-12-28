/**
 * Cuánto se le pide a la computadora. Cada nivel es un juego de ajustes, y el panel de gráficos
 * (src/pantallas/graficos.ts) deja tocar cada uno. Acá no hay nada de pantalla: solo los números.
 */
export type Nivel = 'bajo' | 'medio' | 'alto' | 'ultra';
export type Bordes = 'no' | 'fxaa' | 'msaa';

export interface Ajustes {
  /** Cuántos puntos se dibujan por cada punto de la pantalla, de 0,5 a 2 (nunca más de los que tiene). */
  definicion: number;
  /** Bajar la definición sola cuando no se llega. */
  cuidar: boolean;
  /** 0 sin sombras, 1 livianas, 2 normales, 3 finas, 4 muy finas. */
  sombras: number;
  /** Sombra suave en los rincones y debajo de las cosas: 0 no, 1 normal, 2 fina. */
  rincones: number;
  bordes: Bordes;
  /** Resplandor de la linterna, los faros y el sol en el agua. */
  brillo: boolean;
  /** Hasta cuántos metros se dibuja la ciudad. */
  distancia: number;
  /** Cuánto pasto, de 0 a 1. */
  pasto: number;
  /** Viento, charcos, suciedad en las paredes, río con reflejo. */
  detalles: boolean;
  /** Hojas que vuelan y luciérnagas. */
  ambiente: boolean;
  /** Grano de película. */
  grano: boolean;
  /** Tope de cuadros por segundo; 0 es sin tope. */
  tope: number;
}

export const NIVELES: Record<Nivel, Ajustes> = {
  bajo: { definicion: 0.8, cuidar: true, sombras: 1, rincones: 0, bordes: 'no', brillo: false, distancia: 55, pasto: 0.15, detalles: false, ambiente: false, grano: false, tope: 0 },
  medio: { definicion: 1.1, cuidar: true, sombras: 2, rincones: 0, bordes: 'fxaa', brillo: false, distancia: 70, pasto: 0.4, detalles: true, ambiente: false, grano: true, tope: 0 },
  alto: { definicion: 1.5, cuidar: true, sombras: 3, rincones: 1, bordes: 'fxaa', brillo: true, distancia: 85, pasto: 0.65, detalles: true, ambiente: true, grano: true, tope: 0 },
  ultra: { definicion: 2, cuidar: false, sombras: 4, rincones: 2, bordes: 'msaa', brillo: true, distancia: 120, pasto: 1, detalles: true, ambiente: true, grano: true, tope: 0 },
};
export const ORDEN: Nivel[] = ['bajo', 'medio', 'alto', 'ultra'];

/** Con qué nivel arrancar, según lo que tardó un cuadro de prueba (en milésimas) hecho en nivel alto. */
export function nivelSegun(ms: number, celular: boolean): Nivel {
  if (celular) return ms < 12 ? 'medio' : 'bajo';
  if (ms < 5) return 'ultra';
  if (ms < 12) return 'alto';
  if (ms < 24) return 'medio';
  return 'bajo';
}
