/**
 * Hablar con el micrófono. Acá no hay audio: las reglas saben quién tiene la voz prendida y quién está hablando, para
 * mostrarlo y para que los zombis lo oigan. El audio va directo entre navegadores (`src/pantallas/voces.ts`).
 */
import { enDibujo } from '../altura';
import type { Jugador, Mundo } from '../mundo';
import type { Pedido, Sistema } from './index';

export const OIDO = 28;                      // metros a los que una persona escucha a otra
export const BAJITO = 8, FUERTE = 15;        // metros a los que oye un zombi, según qué tan fuerte se hable
const SIGUE = 0.9, CADA = 0.5;               // segundos que vale cada aviso de "estoy hablando", y entre ruido y ruido

/** Metros entre dos, contando si están en pisos distintos. */
export function distancia(a: { x: number; z: number }, b: { x: number; z: number }) {
  const p = enDibujo(a.x, a.z), q = enDibujo(b.x, b.z);
  return Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z);
}

/** l: los que tienen la voz prendida · h: los que están hablando y se llegan a oír */
export interface FotoVoz { l: string[]; h: string[] }

export class Voz implements Sistema {
  /** Los que aceptaron conectarse para hablar o escuchar. */
  readonly listos = new Set<string>();
  private hablan = new Map<string, { falta: number; ruido: number; fuerza: number }>();
  constructor(private m: Mundo) {}

  hacer(j: Jugador, { que, v }: Pedido) {
    if (que === 'lista') {
      if (v > 0) this.listos.add(j.id); else { this.listos.delete(j.id); this.callar(j.id); }
    } else if (que === 'habla' && this.listos.has(j.id)) {
      if (v < 0) { this.callar(j.id); return; }
      const h = this.hablan.get(j.id), fuerza = Math.min(1, v);
      // el ruido lleva su propio reloj: avisar mil veces por segundo no hace más ruido
      if (h) Object.assign(h, { falta: SIGUE, fuerza }); else this.hablan.set(j.id, { falta: SIGUE, ruido: 0, fuerza });
    }
  }
  private callar(id: string) { const h = this.hablan.get(id); if (h) h.falta = 0; }
  paso(dt: number) {
    for (const [id, h] of this.hablan) {
      h.falta -= dt;
      h.ruido -= dt;
      const j = this.m.jugadores.get(id);
      if (!j || (h.falta <= 0 && h.ruido <= 0)) { this.hablan.delete(id); continue; }
      if (h.falta <= 0 || h.ruido > 0) continue;
      h.ruido = CADA;
      this.m.ruido(j.x, j.z, BAJITO + (FUERTE - BAJITO) * h.fuerza);
    }
  }
  foto(j: Jugador | undefined): FotoVoz {
    const seOye = (id: string) => { const q = this.m.jugadores.get(id); return !!q && (!j || q === j || distancia(q, j) < OIDO); };
    return { l: [...this.listos], h: [...this.hablan].filter(([id, h]) => h.falta > 0 && seOye(id)).map(([id]) => id) };
  }
  cae(j: Jugador) { this.hablan.delete(j.id); }
  seVa(j: Jugador) { this.listos.delete(j.id); this.hablan.delete(j.id); }
}
