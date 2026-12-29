/** Cuentas sobre el interior de una casa que usan las reglas y el dibujo: qué mueble es, su cuarto, su llave de luz y por dónde sale la luz. */
import { aTierra } from './altura';
import type { Ciudad } from './ciudad';
import { dentroDe, type Interior, type Mueble, type TipoMueble } from './interiores';
import { DENTRO, SOLIDO } from './ciudad';
import { notaDe } from './historias';

/** Cada mueble tiene un número único: la casa y su lugar en la lista. */
export const POR_CASA = 1000;
export const numeroDe = (casa: number, mueble: number) => casa * POR_CASA + mueble;
export function muebleDe(c: Ciudad, id: number): { casa: Interior; m: Mueble; i: number } | null {
  if (!Number.isInteger(id) || id < 0) return null;
  const casa: Interior | undefined = c.casa(Math.floor(id / POR_CASA)), m = casa?.muebles[id % POR_CASA];
  return m ? { casa, m, i: id % POR_CASA } : null;
}
/** A cuántos metros está un punto del borde de un mueble. */
export function hastaMueble(m: Mueble, x: number, z: number) {
  const s = Math.sin(m.r), c = Math.cos(m.r), dx = x - m.x, dz = z - m.z;
  return Math.hypot(Math.max(0, Math.abs(dx * c - dz * s) - m.w / 2), Math.max(0, Math.abs(dx * s + dz * c) - m.f / 2));
}
/** Un punto a `d` metros del frente del mueble, corrido `lado` metros. */
export const alFrente = (m: Mueble, d = 0.45, lado = 0) => ({ x: m.x + Math.sin(m.r) * (m.f / 2 + d) + Math.cos(m.r) * lado, z: m.z + Math.cos(m.r) * (m.f / 2 + d) - Math.sin(m.r) * lado });

export const enCaja = (c: Interior, x: number, z: number): [u: number, v: number] => { const { cx, cz, ux, uz } = c.caja; return [(x - cx) * ux + (z - cz) * uz, -(x - cx) * uz + (z - cz) * ux]; };
export const deCaja = (c: Interior, u: number, v: number) => { const { cx, cz, ux, uz } = c.caja; return { x: cx + ux * u - uz * v, z: cz + uz * u + ux * v }; };
/** El número de cuarto de un punto, o -1. */
export function cuartoEn(c: Interior, x: number, z: number) {
  const [u, v] = enCaja(c, x, z);
  return c.cuartos.findIndex((q) => u >= q.u0 && u <= q.u1 && v >= q.v0 && v <= q.v1);
}
/** Las llaves de luz: una por cuarto, al costado de una de sus puertas. */
export interface Llave { cuarto: number; x: number; z: number; /** hacia el cuarto */ nx: number; nz: number }
const llaves = new WeakMap<Interior, Llave[]>();
export function llavesDe(c: Ciudad, casa: Interior): Llave[] {
  let l = llaves.get(casa);
  if (!l) {
    l = [];
    for (const [cuarto] of casa.cuartos.entries()) for (const id of casa.puertas) {
      const p = c.puertas[id], lado = [-1, 1].find((s) => cuartoEn(casa, p.x + p.nx * 0.7 * s, p.z + p.nz * 0.7 * s) === cuarto && dentroDe(casa.p, p.x + p.nx * 0.7 * s, p.z + p.nz * 0.7 * s));
      if (!lado) continue;
      l.push({ cuarto, x: p.x + p.ux * 0.88 + p.nx * lado * 0.2, z: p.z + p.uz * 0.88 + p.nz * lado * 0.2, nx: p.nx * lado, nz: p.nz * lado });
      break;
    }
    llaves.set(casa, l);
  }
  return l;
}
/** Por dónde sale la luz a la calle: las ventanas de verdad, o donde iría una. `n` mira hacia afuera. */
export interface Brillo { cuarto: number; x: number; z: number; ux: number; uz: number; nx: number; nz: number; ancho: number; /** la ventana de verdad, si la hay */ ventana?: number }
const brillos = new WeakMap<Interior, Brillo[]>();
export function brillosDe(c: Ciudad, casa: Interior): Brillo[] {
  let l = brillos.get(casa);
  if (l) return l;
  l = [];
  const sumar = (x: number, z: number, ux: number, uz: number, nx: number, nz: number, ancho: number, ventana?: number) => {
    const cuarto = cuartoEn(casa, x - nx * 0.8, z - nz * 0.8);
    if (cuarto >= 0) l!.push({ cuarto, x, z, ux, uz, nx, nz, ancho, ventana });
  };
  for (const id of casa.ventanas) { const v = c.ventanas[id]; if (v) sumar(v.x, v.z, v.ux, v.uz, v.nx, v.nz, v.ancho, id); }
  if (!l.length) for (let i = 0, p = casa.p; i < p.length; i += 2) {
    const ax = p[i], az = p[i + 1], dx = p[(i + 2) % p.length] - ax, dz = p[(i + 3) % p.length] - az, largo = Math.hypot(dx, dz);
    if (largo < 2.6) continue;
    const ux = dx / largo, uz = dz / largo, k = dentroDe(p, ax + ux * largo * 0.5 + uz * 0.3, az + uz * largo * 0.5 - ux * 0.3) ? -1 : 1, nx = uz * k, nz = -ux * k;
    for (let s = largo < 4 ? largo / 2 : 1.6; s < largo - 1.2; s += 3) {
      const x = ax + ux * s, z = az + uz * s;
      // que dé a un lugar abierto y no caiga en la puerta
      if (c.en(x + nx * 0.9, aTierra(z + nz * 0.9)) & (SOLIDO | DENTRO) || c.en(x + nx * 2, aTierra(z + nz * 2)) & (SOLIDO | DENTRO)) continue;
      if (casa.puertas.some((q) => Math.hypot(c.puertas[q].x - x, c.puertas[q].z - z) < 1.5)) continue;
      sumar(x, z, ux, uz, nx, nz, 1.1);
    }
  }
  brillos.set(casa, l);
  return l;
}
/** El mueble donde quedó la nota de la casa, o -1. */
export function dondeLaNota(c: Interior): number {
  if (c.clase !== 'casa' || c.abajo !== undefined) return -1;   // hay una por casa
  const dice = notaDe(c)?.[0] ?? '', antes = dice.includes('heladera') ? ['heladera'] : dice.includes('mesita') ? ['mesaluz'] : [];
  for (const t of [...antes, 'mesa', 'escritorio', 'mesaluz', 'heladera', 'mesada', 'comoda', 'alacena'] as TipoMueble[]) { const i = c.muebles.findIndex((m) => m.t === t); if (i >= 0) return i; }
  return c.muebles.length ? 0 : -1;
}
