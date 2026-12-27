/**
 * Perillas de la ciudad: para mejorar cómo se ve casi siempre alcanza con tocar este archivo.
 * Los colores van de 0 a 1 (rojo, verde, azul). Los pesos dicen qué tan seguido sale cada cosa.
 */
export type RGB = readonly [number, number, number];
export type Opcion<T> = readonly [peso: number, valor: T];

/** Pinturas de los frentes, sacadas de fotos del centro y los barrios de Posadas. */
export const PINTURAS: readonly RGB[] = [
  [0.96, 0.94, 0.88], [0.93, 0.87, 0.72], [0.9, 0.9, 0.88], [0.98, 0.96, 0.93], [0.86, 0.78, 0.62], [0.63, 0.73, 0.86], [0.78, 0.86, 0.8],
  [0.86, 0.62, 0.5], [0.72, 0.36, 0.28], [0.95, 0.85, 0.6], [0.77, 0.75, 0.72], [0.9, 0.76, 0.7], [0.62, 0.68, 0.62],
];
/** Zócalos y molduras de las casas viejas: van en otro color que la pared. */
export const ZOCALOS: readonly RGB[] = [[0.55, 0.2, 0.14], [0.48, 0.48, 0.47], [0.3, 0.42, 0.6], [0.62, 0.5, 0.36], [0.35, 0.45, 0.36], [0.42, 0.24, 0.16]];
/** Edificios altos: ladrillo a la vista con losas blancas, blanco, crema, gris. */
export const TORRES: readonly Opcion<{ ladrillo: boolean; pared: RGB; losa: RGB }>[] = [
  [5, { ladrillo: true, pared: [0.98, 0.9, 0.84], losa: [0.93, 0.91, 0.86] }],
  [4, { ladrillo: false, pared: [0.95, 0.94, 0.9], losa: [0.84, 0.83, 0.8] }],
  [3, { ladrillo: false, pared: [0.88, 0.82, 0.7], losa: [0.96, 0.94, 0.9] }],
  [2, { ladrillo: false, pared: [0.72, 0.72, 0.7], losa: [0.9, 0.9, 0.88] }],
  [1, { ladrillo: true, pared: [0.84, 0.72, 0.66], losa: [0.62, 0.62, 0.6] }],
];
/** Techos bajos vistos desde el satélite: mucha chapa gris, bastante óxido, algo de color. */
export const CHAPAS: readonly Opcion<{ vieja: boolean; color: RGB }>[] = [
  [40, { vieja: false, color: [0.77, 0.78, 0.79] }], [16, { vieja: true, color: [0.82, 0.8, 0.78] }], [18, { vieja: true, color: [0.72, 0.44, 0.3] }],
  [7, { vieja: false, color: [0.58, 0.3, 0.25] }], [6, { vieja: false, color: [0.24, 0.42, 0.33] }], [3, { vieja: false, color: [0.24, 0.32, 0.62] }], [6, { vieja: false, color: [0.86, 0.86, 0.84] }],
];
/** De cada 100 techos bajos, cuántos son de teja y cuántos son terraza. El resto, chapa. */
export const TEJA = { casa: 30, antigua: 8, local: 2 }, TERRAZA = { casa: 14, antigua: 22, local: 34 };
export const PISO_ALTO = 3, PLANTA_BAJA = 3.4;
/** Ancho aproximado de cada tramo de frente (una ventana, una puerta, una vidriera). */
export const MODULO = { antigua: 2.7, casa: 3.3, local: 3.8, edificio: 3.4, publico: 3.6, galpon: 5 };

export const VEREDA_ANCHO = 4.6;
/** Baldosas de vereda: cada frente tiene la suya, como en la ciudad. */
export const BALDOSAS: readonly Opcion<{ vainilla: boolean; color: RGB }>[] = [
  [4, { vainilla: true, color: [0.8, 0.73, 0.58] }], [5, { vainilla: true, color: [0.7, 0.68, 0.64] }], [2, { vainilla: true, color: [0.64, 0.46, 0.39] }],
  [4, { vainilla: false, color: [0.82, 0.8, 0.76] }], [2, { vainilla: false, color: [0.66, 0.63, 0.6] }],
];
export const AMARILLO_CORDON: RGB = [0.86, 0.66, 0.14];
export const AUTOS: readonly RGB[] = [[0.9, 0.9, 0.9], [0.9, 0.9, 0.9], [0.62, 0.64, 0.66], [0.3, 0.31, 0.33], [0.12, 0.12, 0.13], [0.55, 0.1, 0.09], [0.16, 0.24, 0.42]];

export function sortear<T>(r: () => number, l: readonly Opcion<T>[]): T {
  let t = 0; for (const [p] of l) t += p;
  let q = r() * t;
  for (const [p, v] of l) { q -= p; if (q <= 0) return v; }
  return l[l.length - 1][1];
}
export const claro = (c: RGB, k: number): RGB => [c[0] * k, c[1] * k, c[2] * k];
export const deHex = (h: string): RGB => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as unknown as RGB;
