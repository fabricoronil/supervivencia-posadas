/** Cómo se cuenta cada cosa de la mochila: para qué sirve, cuánto, y en qué orden conviene verla. */
import { objeto, type Cosa, type IdObjeto } from '../reglas/objetos';

export const GRUPOS = ['Armas', 'Para comer', 'Para tomar', 'Para curarse', 'Para misiones'];
export function grupoDe(o: IdObjeto) {
  const c = objeto(o);
  if (c.arma) return 0;
  if (c.cura || c.venda) return 3;
  if ((c.toma ?? 0) > (c.come ?? 0)) return 2;
  return c.come ? 1 : 4;
}
export function sirve(c: Cosa) {
  const o = objeto(c.o);
  if (o.arma) return `daño ${o.arma.dano} · ${Math.round(((c.uso ?? o.arma.golpes) / o.arma.golpes) * 100)}%`;
  const l: string[] = [];
  if (o.cura) l.push(`+${o.cura} vida`);
  if ((o.come ?? 0) > 0) l.push(`+${o.come} hambre`);
  if ((o.toma ?? 0) > 0) l.push(`+${o.toma} sed`);
  return l.slice(0, 2).join(' · ') || 'misión';
}
/** La mochila ordenada por tipo. Cada cosa conserva su lugar verdadero, que es el que va en las órdenes. */
export function ordenada(l: Cosa[]) {
  return l.map((c, i) => ({ c, i, g: grupoDe(c.o) })).sort((a, b) => a.g - b.g || a.i - b.i);
}
/** ¿Es mejor arma que la que se tiene en la mano? */
export const mejora = (o: IdObjeto, enMano?: Cosa) => (objeto(o).arma?.dano ?? 0) > ((enMano && objeto(enMano.o).arma?.dano) || 11);
