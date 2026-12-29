/**
 * Los pisos de arriba. Para las reglas, un segundo piso es otro pedazo de mapa, lejos de la ciudad: así caminar, chocar,
 * ver y perseguir andan igual que en la calle. Solo al dibujar vuelve a su lugar, encima de la planta baja.
 * Todo lo que se dibuja en un punto del juego pasa por `enDibujo`.
 */

/** Cuánto está corrido el piso de arriba en z. Múltiplo de 20: la grilla y las zonas quedan alineadas con las de abajo. */
export const CORRIDO = 2000;
/** A cuántos metros del suelo queda el piso de arriba: donde los frentes empiezan el segundo piso. */
export const ALTO_PISO = 3.4;
/** De acá en más es un piso de arriba (la ciudad termina en 998). */
const FRONTERA = 1300;

/** ¿Es un punto del piso de arriba? */
export const esArriba = (z: number) => z > FRONTERA && z < FRONTERA + CORRIDO;
/** La z que tiene en la ciudad: la misma si es de la calle, y la de abajo si está en un piso de arriba. */
export const aTierra = (z: number) => (esArriba(z) ? z - CORRIDO : z);
/** ¿Están los dos a la misma altura? */
export const mismoPiso = (a: { z: number }, b: { z: number }) => esArriba(a.z) === esArriba(b.z);
/** Los metros de verdad entre dos puntos, aunque uno esté arriba y el otro abajo. */
export const lejania = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, aTierra(a.z) - aTierra(b.z));

/** Dónde se dibuja un punto del juego. */
export function enDibujo(x: number, z: number): { x: number; y: number; z: number } {
  return esArriba(z) ? { x, y: ALTO_PISO, z: z - CORRIDO } : { x, y: 0, z };
}
