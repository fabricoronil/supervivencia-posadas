/** Cómo persiguen los zombis: rodean en vez de hacer fila, se acuerdan de vos un rato y después buscan por la zona. */
import { entre, type Azar } from './azar';

export const MEMORIA = 6;            // segundos que te sigue sin verte
export const BUSQUEDAS = 3;          // lugares que revisa después de perderte
export const PIERDE = 26;            // metros a los que se cansa de seguirte
export const APURO = 1.2;            // cuánto más rápido camina el que ya te vio
export const ZARPAZO = { camina: 2.25, corre: 3.2 };   // metros por segundo mientras tira el mordisco
/** Metros a los que ven a alguien que camina, y medio ángulo de lo que tienen adelante. `pegado`: así de cerca lo sienten aunque esté atrás. */
export const VISTA = { dia: 22, noche: 8, linterna: 19, angulo: 1.15, pegado: 2.2 };
export const ATENTO: [number, number] = [0.5, 1.6];   // segundos que se queda mirando para donde oyó algo
const CERCA = 2.2, LEJOS = 14;

/** Hacia dónde camina: unos derecho y otros abriéndose para cada lado, hasta que están encima. */
export function rumbo(id: number, dx: number, dz: number): [number, number] {
  const d = Math.hypot(dx, dz);
  if (d < CERCA || d > LEJOS) return [dx, dz];
  const abre = ((id % 3) - 1) * Math.min(2.8, (d - CERCA) * 0.55);
  return [dx - (dz / d) * abre, dz + (dx / d) * abre];
}
/** Dónde cree que sonó: cuanto más flojo le llegó, más le erra. */
export function dondeSono(zx: number, zz: number, x: number, z: number, fuerza: number, r: Azar) {
  const error = 1 + (1 - fuerza) * Math.min(14, Math.hypot(x - zx, z - zz) * 0.5), a = r() * Math.PI * 2, d = error * Math.sqrt(r());
  return { x: x + Math.cos(a) * d, z: z + Math.sin(a) * d };
}
export function dondeBuscar(x: number, z: number, r: Azar) {
  const a = r() * Math.PI * 2, d = entre(r, 3, 8);
  return { x: x + Math.cos(a) * d, z: z + Math.sin(a) * d };
}
