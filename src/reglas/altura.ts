/**
 * Los pisos de arriba. Para las reglas, un segundo piso es otro pedazo de mapa, lejos de la ciudad: así caminar, chocar,
 * ver y perseguir andan igual que en la calle. Solo al dibujar vuelve a su lugar, encima de la planta baja.
 * Todo lo que se dibuja en un punto del juego pasa por `enDibujo`.
 */
export function enDibujo(x: number, z: number): { x: number; y: number; z: number } { return { x, y: 0, z }; }
