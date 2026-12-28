/**
 * Para hablar, los navegadores se conectan directo entre ellos (WebRTC), pero antes tienen que presentarse. Esas
 * presentaciones pasan por quien lleva la partida: el anfitrión o el servidor. El audio nunca pasa por ahí.
 */
import type { Mundo } from '../reglas/mundo';
import { distancia } from '../reglas/sistemas/voz';

/** `n` es el número de esa conexión: lo que llega tarde, de una anterior, se descarta. */
export type Senal = { k: 'oferta'; n: number; sdp: string } | { k: 'respuesta'; n: number; sdp: string } | { k: 'hielo'; n: number; c: Hielo[] } | { k: 'chau'; n: number };
export interface Hielo { candidate: string; sdpMid: string | null; sdpMLineIndex: number | null }

const LARGO = 6000, CAMINOS = 12, LEJOS = 90;   // letras de una presentación, caminos por mensaje, metros
const DE_GOLPE = 90, POR_SEGUNDO = 6;           // mensajes: al llegar a un lugar lleno se presenta con varios a la vez

const caminoSano = (h: unknown): h is Hielo => {
  const q = h as Hielo | null;
  return !!q && typeof q === 'object' && typeof q.candidate === 'string' && q.candidate.length < 400
    && (q.sdpMid === null || (typeof q.sdpMid === 'string' && q.sdpMid.length < 20))
    && (q.sdpMLineIndex === null || q.sdpMLineIndex === 0);
};
/** Lo que llega de otra computadora, revisado y sin nada de más. null: no sirve. Solo audio: ni video ni datos. */
export function senalSana(d: unknown): Senal | null {
  const q = d as Record<string, unknown> | null;
  if (!q || typeof q !== 'object' || !Number.isSafeInteger(q.n)) return null;
  const n = q.n as number;
  if (q.k === 'chau') return { k: q.k, n };
  if (q.k === 'hielo') return Array.isArray(q.c) && q.c.length <= CAMINOS && q.c.every(caminoSano) ? { k: q.k, n, c: q.c.map(({ candidate, sdpMid, sdpMLineIndex }) => ({ candidate, sdpMid, sdpMLineIndex })) } : null;
  if (q.k !== 'oferta' && q.k !== 'respuesta') return null;
  if (typeof q.sdp !== 'string' || q.sdp.length > LARGO || !q.sdp.startsWith('v=0')) return null;
  const medios = q.sdp.match(/^m=\w+/gm) ?? [];
  return medios.length === 1 && medios[0] === 'm=audio' ? { k: q.k, n, sdp: q.sdp } : null;
}

/** El cartero: lleva presentaciones solo entre dos que tienen la voz prendida y andan cerca, y frena al que abusa. */
export class Correo {
  private cupos = new Map<string, { quedan: number; cuando: number }>();
  constructor(private mundo: () => Mundo, private entregar: (a: string, de: string, d: Senal) => void, private ahora: () => number = () => performance.now()) {}
  mandar(de: string, a: unknown, d: unknown) {
    if (typeof a !== 'string' || a === de || !this.puede(de)) return false;
    const m = this.mundo(), { listos } = m.sistemas.voz, uno = m.jugadores.get(de), otro = m.jugadores.get(a);
    if (!uno || !otro) return false;
    const s = senalSana(d);
    if (!s) return false;
    // el "chau" pasa siempre: puede ser justo porque se alejó o porque apagó la voz
    if (s.k !== 'chau' && (!listos.has(de) || !listos.has(a) || distancia(uno, otro) > LEJOS)) return false;
    this.entregar(a, de, s);
    return true;
  }
  private puede(id: string) {
    const t = this.ahora(), c = this.cupos.get(id) ?? { quedan: DE_GOLPE, cuando: t };
    c.quedan = Math.min(DE_GOLPE, c.quedan + ((t - c.cuando) / 1000) * POR_SEGUNDO);
    c.cuando = t;
    this.cupos.set(id, c);
    if (c.quedan < 1) return false;
    c.quedan--;
    return true;
  }
  olvidar(id: string) { this.cupos.delete(id); }
}
