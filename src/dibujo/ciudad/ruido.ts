/** Manchas suaves y repetibles: entre 0 y 1, cambiando de a una unidad. Sirve para dar variación al piso. */
import { crearAzar } from '../../reglas/azar';

export function ruido(semilla: number) {
  const r = crearAzar(semilla), azar = Array.from({ length: 4096 }, () => r());
  const v = (a: number, b: number) => azar[(((a * 73 + b * 151) % 4096) + 4096) % 4096];
  return (x: number, z: number) => {
    const i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j, s = f * f * (3 - 2 * f), t = g * g * (3 - 2 * g);
    return (v(i, j) * (1 - s) + v(i + 1, j) * s) * (1 - t) + (v(i, j + 1) * (1 - s) + v(i + 1, j + 1) * s) * t;
  };
}
