/** Cómo se cuenta cada cosa de la mochila: para qué sirve, cuánto, y en qué orden conviene verla. */
import { objeto, type Cosa, type IdObjeto } from '../reglas/objetos';

export const GRUPOS = ['Armas', 'Para comer', 'Para tomar', 'Para curarse', 'Materiales y otras', 'Ropa'];
export function grupoDe(o: IdObjeto) {
  const c = objeto(o);
  if (c.arma || c.cargador || ['balas', 'cartuchos'].includes(o)) return 0;
  if (c.ropa) return 5;
  if (c.cura || c.venda || c.desinfecta || c.pastilla) return 3;
  if ((c.toma ?? 0) > (c.come ?? 0)) return 2;
  return c.come ? 1 : 4;
}
export function sirve(c: Cosa) {
  const o = objeto(c.o);
  if (o.fuego) return `${c.b ?? 0} de ${o.fuego.caben} ${o.fuego.cargador ? 'balas' : 'cartuchos'} puestos`.replace('balas puestos', 'balas puestas');
  if (o.cargador) return `${c.b ?? 0} de ${o.cargador} balas · tocá para cargarlo`;
  if (c.o === 'balas') return 'tocá: van a un cargador';
  if (c.o === 'cartuchos') return 'para la escopeta';
  if (c.o === 'llavearmero') return 'abre el armero de su comisaría';
  if (o.arma) return `daño ${o.arma.dano} · ${Math.round(((c.uso ?? o.arma.golpes) / o.arma.golpes) * 100)}%`;
  if (o.ropa) return o.ropa.carga ? `+${o.ropa.carga} kg` : `cuida ${Math.round((o.ropa.mordida + o.ropa.rasguno) * 50)}% · ${Math.round(c.uso ?? 100)}%`;
  if (o.pastilla || o.desinfecta) return 'baja infección';
  if (o.venda && !o.cura) return 'corta la sangre';
  if (c.o === 'llavecasa') return 'abre y cierra su casa';
  if (c.o === 'llaveauto') return 'tocá: dónde está';
  if (c.o === 'alambre') return 'abre autos sin ruido';
  const l: string[] = [];
  if (o.cura) l.push(`+${o.cura} vida`);
  if ((o.come ?? 0) > 0) l.push(`+${o.come} hambre`);
  if ((o.toma ?? 0) > 0) l.push(`+${o.toma} sed`);
  return l.slice(0, 2).join(' · ') || 'material';
}
/** La mochila ordenada por tipo. Cada cosa conserva su lugar verdadero, que es el que va en las órdenes. */
export function ordenada(l: Cosa[]) {
  return l.map((c, i) => ({ c, i, g: grupoDe(c.o) })).sort((a, b) => a.g - b.g || a.i - b.i);
}
/** ¿Es mejor arma que la que se tiene en la mano? */
export const mejora = (o: IdObjeto, enMano?: Cosa) => !(enMano && objeto(enMano.o).fuego) && (objeto(o).arma?.dano ?? 0) > ((enMano && objeto(enMano.o).arma?.dano) || 11);
