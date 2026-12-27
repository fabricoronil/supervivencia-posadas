/** Hambre, sed y curarse: cuándo avisar y qué conviene usar de la mochila. */
import { objeto, type Cosa, type IdObjeto } from './objetos';

export type Necesidad = 'come' | 'toma' | 'cura';
export const NECESIDADES: Necesidad[] = ['come', 'toma', 'cura'];
export const POCO = 30, CASI_NADA = 12;

export const FALTA: Record<Necesidad, string> = {
  come: 'No te queda comida: buscá en almacenes y bares',
  toma: 'No te queda nada para tomar: buscá en almacenes y bares',
  cura: 'No te queda con qué curarte: buscá en farmacias y clínicas',
};
export const SOBRA: Record<Necesidad, string> = { come: 'No tenés hambre', toma: 'No tenés sed', cura: 'No hace falta que te cures' };
export const sirvePara = (o: IdObjeto, q: Necesidad) => {
  const c = objeto(o);
  return q === 'cura' ? !!(c.cura || c.venda) : (c[q] ?? 0) >= 10;
};

/** El lugar en la mochila de lo que conviene usar: lo que más llena sin desperdiciar. -1 si no hay nada. */
export function conviene(mochila: Cosa[], q: Necesidad, falta: number) {
  let mejor = -1, puntos = -Infinity;
  mochila.forEach((c, i) => {
    if (!sirvePara(c.o, q)) return;
    const da = objeto(c.o)[q] ?? 0;
    const p = da <= falta + 5 ? da : falta - da;
    if (p > puntos) { puntos = p; mejor = i; }
  });
  return mejor;
}

const cruza = (antes: number, ahora: number, limite: number) => antes >= limite && ahora < limite;
/** El aviso que corresponde justo cuando una necesidad baja de un límite (una sola vez por bajada). */
export function avisoDe(q: 'come' | 'toma', antes: number, ahora: number): string | null {
  if (cruza(antes, ahora, CASI_NADA)) return q === 'come' ? 'Estás débil de hambre: pegás más flojo' : 'Te morís de sed: recuperás el aire muy lento';
  if (cruza(antes, ahora, POCO)) return q === 'come' ? 'Tenés hambre: comé algo' : 'Tenés sed: tomá algo';
  return null;
}
