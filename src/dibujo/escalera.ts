/**
 * Los que están en la mitad de una escalera. Para las reglas siguen al pie hasta que llegan arriba; en la pantalla van
 * escalón por escalón. Todo lo que dibuja a una persona o a un zombi le pregunta a `dondeSeVe` en vez de a `enDibujo`.
 */
import { ALTO_PISO, enDibujo, esArriba } from '../reglas/altura';
import type { Escalera } from '../reglas/pisos';

interface Punto3 { x: number; y: number; z: number }
interface Trepada { camino: Punto3[]; largos: number[]; total: number; t: number; tarda: number; sube: boolean; r: number }
/** Por nombre de jugador o número de zombi. */
const trepadas = new Map<string | number, Trepada>();

/** `desde`: dónde se lo estaba dibujando. */
export function trepar(quien: string | number, e: Escalera, sube: boolean, tarda: number, desde: { x: number; z: number }) {
  const s = Math.sin(e.r), c = Math.cos(e.r), l = e.largo / 2;
  const abajo = { x: e.x - s * l, y: 0, z: e.z - c * l }, arriba = { x: e.x + s * l, y: ALTO_PISO, z: e.z + c * l };
  const camino = [enDibujo(desde.x, desde.z), ...(sube ? [abajo, arriba] : [arriba, abajo]), sube ? enDibujo(e.cima.x, e.cima.z) : enDibujo(e.pie.x, e.pie.z)];
  const largos = camino.slice(1).map((p, i) => Math.hypot(p.x - camino[i].x, p.y - camino[i].y, p.z - camino[i].z));
  trepadas.set(quien, { camino, largos, total: largos.reduce((a, b) => a + b, 0), t: 0, tarda, sube, r: sube ? e.r : e.r + Math.PI });
}
export const dejarDeTrepar = (quien: string | number) => { trepadas.delete(quien); };
export const nadieTrepa = () => { trepadas.clear(); };
export const trepa = (quien: string | number) => trepadas.get(quien);
export const losQueTrepan = () => trepadas.keys();
export function avanzarTrepadas(dt: number) {
  // al terminar espera un rato en la punta, hasta que las reglas lo pasen de piso
  for (const [k, q] of trepadas) if ((q.t += dt) > q.tarda + 0.6) trepadas.delete(k);
}

/** Dónde se dibuja a alguien que para las reglas está en (x, z). */
export function dondeSeVe(quien: string | number, x: number, z: number): Punto3 {
  const q = trepadas.get(quien);
  if (!q) return enDibujo(x, z);
  if (q.t >= q.tarda && esArriba(z) === q.sube) { trepadas.delete(quien); return enDibujo(x, z); }
  let va = Math.min(1, q.t / q.tarda) * q.total;
  for (let i = 0; i < q.largos.length; i++) {
    if (va > q.largos[i] && i < q.largos.length - 1) { va -= q.largos[i]; continue; }
    const k = Math.min(1, va / (q.largos[i] || 1)), a = q.camino[i], b = q.camino[i + 1];
    return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k };
  }
  return enDibujo(x, z);
}
