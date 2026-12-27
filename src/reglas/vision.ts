/** Qué tiene a la vista un jugador según para dónde mira. No dibuja nada. */
export const CERCA = 2.2;          // lo que está pegado se nota igual, aunque quede a la espalda
export const APERTURA = 1.43;      // radianes a cada lado de la mirada (unos 80 grados)

export function enVision(ox: number, oz: number, mira: number, x: number, z: number) {
  const d = Math.hypot(x - ox, z - oz);
  if (d <= CERCA) return true;
  return Math.cos(Math.atan2(x - ox, z - oz) - mira) >= Math.cos(APERTURA);
}
