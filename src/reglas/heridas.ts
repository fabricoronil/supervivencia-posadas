/**
 * Mordidas, rasguños e infección.
 * Mordida: infecta siempre y no tiene cura; queda un tiempo contado.
 * Rasguño: puede infectar o no. Se sabe al cicatrizar, y hasta entonces se le puede bajar el riesgo.
 */
import type { Azar } from './azar';
import type { Zona } from './ropa';

export interface Herida { zona: Zona; mordida: boolean; riesgo: number; falta: number; limpia: boolean; pastilla: boolean; tapada: boolean }
export interface Salud { heridas: Herida[]; infectado: boolean; fiebre: number; alivio: number }

const HORA = 40;                           // segundos de una hora del juego (SEGUNDOS_POR_HORA)
export const RIESGO = 25;                  // de cada 100 rasguños sin tratar, cuántos infectan
export const CICATRIZA = 3 * HORA;         // lo que tarda en saberse
export const HASTA_MORIR = 20 * HORA;      // de la mordida al final, sin pastillas
export const ALIVIO = 4 * HORA;            // cuánto dura una pastilla
const LENTO = 0.6;                         // con pastillas la fiebre sube más despacio, pero sube
const BAJA = { limpia: 0.5, pastilla: 0.35, tapada: 0.8 };

export const sano = (): Salud => ({ heridas: [], infectado: false, fiebre: 0, alivio: 0 });

/** Qué hace un zombi que alcanzó a agarrarte, según lo que tenés puesto ahí y si te agarró mal parado. */
export function zarpazo(r: Azar, cuida: { rasguno: number; mordida: number }, apretado: number): 'golpe' | 'rasguno' | 'mordida' {
  const q = r(), muerde = 0.07 * apretado * (1 - cuida.mordida), raspa = 0.24 * apretado * (1 - cuida.rasguno);
  return q < muerde ? 'mordida' : q < muerde + raspa ? 'rasguno' : 'golpe';
}
export function lastimar(s: Salud, zona: Zona, mordida: boolean) {
  s.heridas.push({ zona, mordida, riesgo: mordida ? 100 : RIESGO, falta: CICATRIZA, limpia: false, pastilla: false, tapada: false });
  if (mordida) s.infectado = true;
}
/** Alcohol, pastilla o venda: cada cosa baja el riesgo una sola vez por herida. `mano`: lo que se sabe de curar. */
export function tratar(s: Salud, con: keyof typeof BAJA, mano = 0) {
  let sirvio = false;
  for (const h of s.heridas) {
    if (h.mordida || h[con]) continue;
    h[con] = true;
    h.riesgo *= BAJA[con] * (1 - 0.05 * mano);
    sirvio = true;
  }
  if (con === 'pastilla') s.alivio = ALIVIO;
  return sirvio;
}
/** Le falta alcohol o pastilla a algún rasguño. */
export const sinTratar = (s: Salud, con: 'limpia' | 'pastilla') => s.heridas.some((h) => !h.mordida && !h[con]);
/** La chance de estar infectado por todos los rasguños juntos, de 0 a 100. */
export const riesgoTotal = (s: Salud) => 100 * (1 - s.heridas.reduce((p, h) => (h.mordida ? p : p * (1 - h.riesgo / 100)), 1));
export const horasQueQuedan = (s: Salud) => ((100 - s.fiebre) / 100) * (HASTA_MORIR / HORA);

const AVISOS: [number, string][] = [
  [5, 'Te sube la fiebre: estás infectado y no hay cura'], [35, 'Tenés mucha fiebre: te cansás más rápido'],
  [65, 'La infección avanza: te queda poco'], [88, 'No das más: es cuestión de minutos'],
];
/** Pasa el tiempo. Devuelve lo que hay que avisar. Con la fiebre en 100, se termina. */
export function pasoSalud(s: Salud, dt: number, r: Azar): { texto: string; clase: 'bien' | 'mal' }[] {
  const l: { texto: string; clase: 'bien' | 'mal' }[] = [];
  s.alivio = Math.max(0, s.alivio - dt);
  if (s.infectado) {
    const antes = s.fiebre;
    s.fiebre = Math.min(100, s.fiebre + (dt / HASTA_MORIR) * 100 * (s.alivio > 0 ? LENTO : 1));
    for (const [n, texto] of AVISOS) if (antes < n && s.fiebre >= n) l.push({ texto, clase: 'mal' });
  }
  for (const h of s.heridas) {
    h.falta -= dt;
    if (h.falta > 0 || h.mordida) continue;
    // si se infectó, la persona recién se entera cuando le sube la fiebre
    if (r() * 100 < h.riesgo) s.infectado = true;
    else if (!s.infectado) l.push({ texto: 'Un rasguño cicatrizó bien', clase: 'bien' });
  }
  s.heridas = s.heridas.filter((h) => h.falta > 0);
  return l;
}
