/**
 * Los muebles que hacen distinta a cada casa: cuartos que no están en todas y cosas sueltas que se sortean. Se suman a
 * las PIEZAS de interiores.ts. Van a mano [mueble, ancho, fondo, qué guarda].
 */
import type { Azar } from './azar';
import type { Historia } from './historias';
import type { TipoMueble, Uso } from './interiores';

type Pedido = [t: TipoMueble, w: number, f: number, guarda?: string, n?: number];
type Pieza = { pared: Pedido[]; medio: Pedido[] };

export const CUARTOS: Record<'comedor' | 'infantil' | 'lavadero' | 'patio' | 'taller', Pieza> = {
  comedor: { pared: [['alacena', 1.2, 0.4, 'alacena'], ['planta', 0.5, 0.5], ['sillas', 1.1, 0.55]], medio: [['mesa', 2, 0.95]] },
  infantil: { pared: [['cama', 0.95, 1.9], ['juguetes', 1, 0.6, 'juguetes'], ['comoda', 1.1, 0.5, 'cajonera'], ['cuna', 1.2, 0.7]], medio: [] },
  lavadero: { pared: [['lavarropas', 0.65, 0.62, 'lavarropas'], ['tender', 1.5, 0.5], ['estante', 1.3, 0.5, 'deposito'], ['cajas', 1, 0.9]], medio: [] },
  patio: { pared: [['parrilla', 1.4, 0.65, 'parrilla'], ['planta', 0.5, 0.5, undefined, 3], ['bici', 1.7, 0.5], ['tender', 1.5, 0.5]], medio: [['mesa', 1.4, 0.85]] },
  taller: { pared: [['taller', 1.9, 0.7, 'taller'], ['estante', 1.7, 0.5, 'deposito'], ['cajas', 1, 0.9], ['bici', 1.7, 0.5]], medio: [] },
};
/** Lo que puede haber de más en cualquier casa, con su chance. */
const EXTRAS: Partial<Record<Uso, [chance: number, p: Pedido][]>> = {
  living: [[0.35, ['sillon', 0.9, 0.9]], [0.3, ['radio', 0.5, 0.4]], [0.16, ['gauchito', 0.7, 0.4, 'altarcito']], [0.15, ['guitarra', 0.5, 0.4]], [0.12, ['bici', 1.7, 0.5]], [0.25, ['ventilador', 0.45, 0.45]], [0.12, ['juguetes', 1, 0.6, 'juguetes']]],
  cocina: [[0.4, ['alacena', 1, 0.4, 'alacena']], [0.22, ['lavarropas', 0.65, 0.62, 'lavarropas']], [0.2, ['radio', 0.5, 0.4]]],
  dormitorio: [[0.35, ['comoda', 1.1, 0.5, 'cajonera']], [0.22, ['escritorio', 1.3, 0.7, 'cajonera']], [0.2, ['ventilador', 0.45, 0.45]], [0.12, ['guitarra', 0.5, 0.4]]],
  banio: [[0.2, ['lavarropas', 0.65, 0.62, 'lavarropas']]],
  ambiente: [[0.3, ['radio', 0.5, 0.4]], [0.3, ['hornalla', 0.65, 0.6]], [0.3, ['comoda', 1.1, 0.5, 'cajonera']]],
  deposito: [[0.3, ['bici', 1.7, 0.5]], [0.2, ['canias', 0.8, 0.4]]],
};
/** Los muebles de un cuarto de una casa, según lo que pasó ahí. `r` es propio: no cambia el azar de lo demás. */
export function ajuar(uso: Uso, base: Pieza, h: Historia, r: Azar): Pieza {
  const pared = base.pared.map((q): Pedido => (q[0] === 'mesaluz' && !q[3] ? ['mesaluz', q[1], q[2], 'mesaluz'] : q[0] === 'biblioteca' && !q[3] ? ['biblioteca', q[1], q[2], 'cajonera'] : q));
  for (const [chance, p] of EXTRAS[uso] ?? []) if (r() < chance) pared.push(p);
  // lo de la historia va antes que lo suelto: si falta lugar, que quede
  pared.splice(2, 0, ...(h.suma?.[uso] ?? []));
  const queda = (q: Pedido) => !h.saca?.includes(q[0]);
  // en un dormitorio no hace falta siempre todo
  return { pared: pared.filter((q) => queda(q) && !(uso === 'dormitorio' && q[0] === 'tele' && r() < 0.5)), medio: base.medio.filter(queda) };
}
/** De los dormitorios que sobran salen los otros cuartos: con tres para dormir alcanza. */
export function variar(usos: Uso[], h: Historia, r: Azar) {
  const libres = usos.flatMap((u, i) => (u === 'dormitorio' ? [i] : []));
  const pone = (u: Uso) => { const i = libres.splice(Math.floor(r() * libres.length), 1)[0]; if (i !== undefined) usos[i] = u; };
  if (h.cambia && !usos.includes(h.cambia) && libres.length) pone(h.cambia);
  const otros = (['comedor', 'lavadero', 'patio', 'infantil', 'oficina', 'taller', 'living', 'deposito'] as Uso[]).filter((u) => u !== h.cambia);
  let i = Math.floor(r() * 3);
  while (libres.length > 1 && (libres.length > 3 || r() < 0.5) && i < otros.length) { pone(otros[i]); i += 1 + Math.floor(r() * 2); }
}
