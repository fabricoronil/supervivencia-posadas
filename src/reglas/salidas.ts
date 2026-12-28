/** Dónde se aparece cuando no se eligió un lugar en el mapa. */
import { lejania } from './altura';
import { entre, type Azar } from './azar';
import { DENTRO, LLEGA, type Ciudad } from './ciudad';
import type { Punto } from './mundo';

/** Al morir se aparece en otro lado: por lo menos a estos metros de donde quedó el cuerpo. */
export const OTRO_LADO = 120;

/** Un lugar cualquiera al aire libre al que se llega caminando, lejos de `lejosDe` si se pide. */
export function alAzar(ciudad: Ciudad, r: Azar, lejosDe?: Punto): Punto {
  let ultimo: Punto | null = null;
  for (let i = 0; i < 4000; i++) {
    const x = entre(r, ciudad.x0, ciudad.x1);
    const z = entre(r, ciudad.z0, ciudad.z1);
    const q = ciudad.en(x, z);
    if (!(q & LLEGA) || q & DENTRO || !ciudad.entra(x, z)) continue;
    ultimo = { x, z };
    if (!lejosDe || lejania(ultimo, lejosDe) >= OTRO_LADO) return ultimo;
  }
  return ultimo ?? ciudad.libreCerca(0, 0);
}
