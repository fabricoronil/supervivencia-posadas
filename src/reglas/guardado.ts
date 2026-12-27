/**
 * Convertir la partida en algo que se puede guardar, y volver a armarla después.
 * Lo guardado puede ser viejo o estar roto: al leerlo se revisa todo y lo que no sirve se descarta.
 */
import { MISIONES } from './misiones';
import type { Mundo } from './mundo';
import { esObjeto, objeto, type Cosa } from './objetos';

export const VERSION_GUARDADO = 1;   // subila si cambia la forma de lo guardado: lo anterior deja de leerse
/** Los bolsos recuperados usan números desde acá: así no se pisan con los nuevos (100000 en adelante). */
const PRIMER_BOLSO = 50000;
const MAX_BOLSOS = 40000;

interface BolsoGuardado { x: number; z: number; cosas: Cosa[] }
interface JugadorGuardado {
  x: number;
  z: number;
  r: number;
  vida: number;
  hambre: number;
  sed: number;
  aguante: number;
  sangra: boolean;
  muerto: boolean;
  matados: number;
  mochila: Cosa[];
  arma: number;
}
export interface Guardado {
  version: number;
  hora: number;
  dia: number;
  jugador: JugadorGuardado;
  misiones: { id: string; paso: number; cuenta: number; hecha: boolean }[];
  bolsos: BolsoGuardado[];
  /** Cuántos lugares para revisar tenía la ciudad: si cambió el mapa, los números ya no son los mismos. */
  saqueables: number;
  revisados: [id: number, cosas: Cosa[]][];
}

/** Guarda el mundo y al jugador `id`. Los zombis no se guardan: al volver aparecen otros. */
export function guardar(m: Mundo, id: string): Guardado | null {
  const j = m.jugadores.get(id);
  if (!j) return null;
  const bolsos: BolsoGuardado[] = [...m.sueltos.values()].map(({ x, z, cosas }) => ({ x, z, cosas }));
  // lo que llevan los invitados queda en el piso, para que no se pierda
  for (const q of m.jugadores.values()) {
    if (q.id !== id && q.mochila.length) bolsos.push({ x: q.x, z: q.z, cosas: q.mochila });
  }
  const g: Guardado = {
    version: VERSION_GUARDADO,
    hora: m.hora,
    dia: m.dia,
    jugador: {
      x: j.x,
      z: j.z,
      r: j.r,
      vida: j.vida,
      hambre: j.hambre,
      sed: j.sed,
      aguante: j.aguante,
      sangra: j.sangra,
      muerto: j.muerto,
      matados: j.matados,
      mochila: j.mochila,
      arma: j.arma,
    },
    misiones: m.misiones,
    bolsos,
    saqueables: m.ciudad.saqueables.length,
    revisados: [...m.contenidos],
  };
  return JSON.parse(JSON.stringify(g)) as Guardado;   // copia: el mundo sigue andando
}

const esLista = Array.isArray;
const numero = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const entero = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0;
const barra = (v: unknown, siFalta: number) => (numero(v) ? Math.max(0, Math.min(100, v)) : siFalta);

function cosasSanas(l: unknown): Cosa[] {
  if (!esLista(l)) return [];
  const sanas: Cosa[] = [];
  for (const c of l) {
    if (!c || !esObjeto(c.o) || !entero(c.n) || c.n < 1) continue;
    const golpes = objeto(c.o).arma?.golpes;
    if (golpes === undefined) sanas.push({ o: c.o, n: c.n });
    else sanas.push({ o: c.o, n: 1, uso: entero(c.uso) && c.uso > 0 ? Math.min(c.uso, golpes) : golpes });
  }
  return sanas;
}

/** Dice si lo leído es una partida que esta versión del juego entiende. */
export function esGuardado(v: unknown): v is Guardado {
  const g = v as Guardado | null;
  return !!g && typeof g === 'object' && g.version === VERSION_GUARDADO
    && numero(g.hora) && g.hora >= 0 && g.hora < 24 && entero(g.dia) && g.dia >= 1
    && !!g.jugador && numero(g.jugador.x) && numero(g.jugador.z)
    && esLista(g.misiones) && esLista(g.bolsos) && esLista(g.revisados);
}

/** Pone lo guardado en un mundo recién creado, donde `id` ya entró. */
export function restaurar(m: Mundo, id: string, g: Guardado): boolean {
  const j = m.jugadores.get(id);
  if (!j || !esGuardado(g)) return false;
  m.hora = g.hora;
  m.dia = g.dia;

  const q = g.jugador;
  const donde = m.ciudad.entra(q.x, q.z) ? { x: q.x, z: q.z } : m.ciudad.libreCerca(q.x, q.z);
  j.x = donde.x;
  j.z = donde.z;
  j.r = numero(q.r) ? q.r : 0;
  j.vida = barra(q.vida, 100);
  j.hambre = barra(q.hambre, 70);
  j.sed = barra(q.sed, 70);
  j.aguante = barra(q.aguante, 100);
  j.sangra = q.sangra === true;
  j.muerto = q.muerto === true;
  j.matados = entero(q.matados) ? q.matados : 0;
  j.mochila = cosasSanas(q.mochila);
  const esArma = (c?: Cosa) => !!c && !!objeto(c.o).arma;
  j.arma = q.arma === -1 || esArma(j.mochila[q.arma]) ? q.arma : j.mochila.findIndex(esArma);

  for (const a of m.misiones) {
    const v = g.misiones.find((k) => k?.id === a.id);
    const pasos = MISIONES.find((k) => k.id === a.id)!.pasos.length;
    if (!v) continue;
    if (v.hecha === true) Object.assign(a, { hecha: true, paso: pasos, cuenta: 0 });
    else if (entero(v.paso) && v.paso < pasos) Object.assign(a, { paso: v.paso, cuenta: numero(v.cuenta) ? Math.max(0, v.cuenta) : 0 });
  }

  let sig = PRIMER_BOLSO;
  for (const b of g.bolsos.slice(0, MAX_BOLSOS)) {
    const cosas = cosasSanas(b?.cosas);
    if (!cosas.length || !numero(b.x) || !numero(b.z)) continue;
    m.sueltos.set(sig, { id: sig, x: b.x, z: b.z, cosas });
    sig++;
  }
  if (g.saqueables === m.ciudad.saqueables.length) {
    for (const r of g.revisados) {
      if (esLista(r) && entero(r[0]) && r[0] < g.saqueables) m.contenidos.set(r[0], cosasSanas(r[1]));
    }
  }
  return true;
}
