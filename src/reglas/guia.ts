/** Adónde conviene ir para cumplir el paso de una misión, también cuando hay que buscar cosas y nadie dijo dónde. */
import type { Saqueable } from './ciudad';
import { LUGARES, type IdLugar, type Paso } from './misiones';
import { BOTIN, cuantas, type Cosa, type IdObjeto } from './objetos';

export interface Guiado { x: number; z: number; nombre: string; id: number }   // id: lo que hay que revisar, o -1 si es un lugar
interface Donde { x: number; z: number; saqueables: Saqueable[]; lugares: Record<IdLugar, { x: number; z: number }>; mochila: Cosa[]; revisado: (id: number) => boolean }

/** De cada diez cosas que da ese tipo de lugar, qué parte sirve. */
const chance = (tipo: string, cosas: IdObjeto[]) => {
  const l = BOTIN[tipo].cosas;
  return l.length ? l.filter((o) => cosas.includes(o)).length / l.length : 0;
};
function dondeHay(cosas: IdObjeto[], q: Donde, antes: Guiado | null): Guiado | null {
  let mejor: Guiado | null = null, menos = Infinity;
  for (const s of q.saqueables) {
    const c = chance(s.tipo, cosas);
    if (!c || q.revisado(s.id)) continue;
    // cerca y con buena chance; al que ya se venía siguiendo se le da ventaja para que la flecha no salte
    const costo = ((Math.hypot(s.x - q.x, s.z - q.z) + 12) / Math.sqrt(c)) * (antes?.id === s.id ? 0.7 : 1);
    if (costo < menos) { menos = costo; mejor = { x: s.x, z: s.z, nombre: BOTIN[s.tipo].nombre, id: s.id }; }
  }
  return mejor;
}
export function guiar(p: Paso, cuenta: number, q: Donde, antes: Guiado | null = null): Guiado | null {
  if (p.tipo === 'juntar') return dondeHay(p.cosas, q, antes);
  if (p.tipo === 'entregar') {
    const tengo = p.cosas.reduce((s, o) => s + cuantas(q.mochila, o), 0);
    if (tengo < p.cantidad - cuenta) return dondeHay(p.cosas, q, antes);
  }
  if (!('lugar' in p) || !p.lugar) return null;
  return { ...q.lugares[p.lugar], nombre: LUGARES[p.lugar].nombre, id: -1 };
}
