/** Azar repetible: con la misma semilla salen siempre los mismos números, así todos los jugadores ven la misma ciudad. */
export type Azar = () => number;
export function crearAzar(semilla: number): Azar {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const entre = (r: Azar, a: number, b: number) => a + (b - a) * r();
export const elegir = <T>(r: Azar, l: readonly T[]): T => l[Math.floor(r() * l.length)];
