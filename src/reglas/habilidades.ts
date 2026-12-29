/** Lo que se aprende: matar, construir y arreglar da experiencia; cada tanto, un punto para gastar. */
export const HABILIDADES = {
  pelea: { nombre: 'Pelea', icono: 'puno', hace: '+10% de daño y las armas duran más' },
  fuerza: { nombre: 'Fuerza', icono: 'fuerza', hace: '+1,5 kg de carga y empujás más fuerte' },
  fisico: { nombre: 'Estado físico', icono: 'correr', hace: 'te cansás menos y recuperás el aire antes' },
  curar: { nombre: 'Primeros auxilios', icono: 'cruz', hace: 'curás más y bajás mejor el riesgo de infección' },
  mecanica: { nombre: 'Mecánica', icono: 'herramienta', hace: 'forzar, hacer puente y arreglar autos sale mejor' },
  punteria: { nombre: 'Puntería', icono: 'mira', hace: 'los tiros se desvían menos, y más van a la cabeza' },
  construir: { nombre: 'Construcción', icono: 'fabricar', hace: 'tapiás más rápido y aguanta más' },
} as const;
export type Habilidad = keyof typeof HABILIDADES;
export const esHabilidad = (h: unknown): h is Habilidad => typeof h === 'string' && Object.hasOwn(HABILIDADES, h);
export const NIVEL_MAXIMO = 5;
export const POR_PUNTO = 40;
/** Cuánta experiencia da cada cosa. */
export const DA = { matar: 10, atropellar: 4, fabricar: 8, tapiar: 14, arreglar: 16, forzar: 8, puente: 14, curar: 4 };

export interface Saber { niveles: Record<Habilidad, number>; exp: number; puntos: number; /** disparos que acertó: la práctica también mejora la puntería */ tiros?: number }
export const sinSaber = (): Saber => ({ niveles: { pelea: 0, fuerza: 0, fisico: 0, curar: 0, mecanica: 0, punteria: 0, construir: 0 }, exp: 0, puntos: 0 });
/** Suma experiencia. Devuelve cuántos puntos nuevos salieron. */
export function aprender(s: Saber, cuanto: number) {
  s.exp += cuanto;
  const n = Math.floor(s.exp / POR_PUNTO);
  s.exp -= n * POR_PUNTO;
  s.puntos += n;
  return n;
}
/** El primer nivel cuesta 1 punto; el segundo, 2; y así. */
export const cuesta = (nivel: number) => nivel + 1;
export function mejorar(s: Saber, h: Habilidad) {
  const n = s.niveles[h];
  if (n >= NIVEL_MAXIMO || s.puntos < cuesta(n)) return false;
  s.puntos -= cuesta(n);
  s.niveles[h]++;
  return true;
}
