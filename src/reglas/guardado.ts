/**
 * Convertir la partida en algo que se puede guardar, y volver a armarla después.
 * Lo guardado puede ser viejo o estar roto: al leerlo se revisa todo y lo que no sirve se descarta.
 */
import { comoEsta } from './averias';
import { sinSaber, type Saber } from './habilidades';
import { sano, type Salud } from './heridas';
import { ABIERTA, CERRADA, ROTA } from './interiores';
import { MISIONES } from './misiones';
import type { Mundo } from './mundo';
import { esObjeto, objeto, type Cosa } from './objetos';
import { PARTES, type Puesto } from './ropa';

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
  salud: Salud;
  saber: Saber;
  ropa: Puesto;
}
interface AutoGuardado {
  id: number; x: number; z: number; r: number; nafta: number;
  motor: number; chapa: number; ruedas: number[]; cerrado: boolean; vidrioRoto: boolean; puente: boolean;
  /** Desde la versión 10: lo guardado antes no los tiene. */
  bateria?: number; contacto?: boolean; guantera?: boolean;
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
  /** Con cuántas puertas y autos se guardó: por lo mismo, si cambió el mapa no se recuperan. */
  cuantas: [puertas: number, autos: number];
  puertas: [id: number, estado: number][];
  tapias: [id: number, capas: number][];
  aguantan: [id: number, fuerza: number][];
  autos: AutoGuardado[];
  /** Lo de cada sistema (src/reglas/sistemas/), por su nombre. */
  extra?: Record<string, unknown>;
}

/** Guarda el mundo y al jugador `id`. Los zombis no se guardan: al volver aparecen otros. */
export function guardar(m: Mundo, id: string): Guardado | null {
  const j = m.jugadores.get(id);
  if (!j) return null;
  const bolsos: BolsoGuardado[] = [...m.sueltos.values()].filter((b) => b.tipo !== 'cuerpo').map(({ x, z, cosas }) => ({ x, z, cosas }));   // los zombis caídos tampoco se guardan
  // lo que llevan los invitados queda en el piso, para que no se pierda
  for (const q of m.jugadores.values()) {
    const cosas = [...q.mochila, ...Object.values(q.ropa)];
    if (q.id !== id && !q.muerto && cosas.length) bolsos.push({ x: q.x, z: q.z, cosas });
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
      salud: j.salud,
      saber: j.saber,
      ropa: j.ropa,
    },
    misiones: m.misiones,
    bolsos,
    saqueables: m.ciudad.saqueables.length,
    revisados: [...m.contenidos],
    cuantas: [m.ciudad.puertas.length, m.ciudad.autos.length],
    puertas: m.ciudad.puertasMovidas(),
    tapias: [...m.tapias],
    aguantan: [...m.aguantan],
    autos: [...m.autos.values()].map(({ id: auto, x, z, r, nafta, motor, chapa, ruedas, cerrado, vidrioRoto, puente, bateria, contacto, guantera }) => ({ id: auto, x, z, r, nafta, motor, chapa, ruedas, cerrado, vidrioRoto, puente, bateria, contacto, guantera })),
  };
  g.extra = Object.fromEntries(m.listaSistemas.filter(([, s]) => s.guardar).map(([n, s]) => [n, s.guardar!()]));
  return JSON.parse(JSON.stringify(g)) as Guardado;   // copia: el mundo sigue andando
}

const esLista = Array.isArray;
const numero = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const entero = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0;
const barra = (v: unknown, siFalta: number) => (numero(v) ? Math.max(0, Math.min(100, v)) : siFalta);

export function cosasSanas(l: unknown): Cosa[] {
  if (!esLista(l)) return [];
  const sanas: Cosa[] = [];
  for (const c of l) {
    if (!c || !esObjeto(c.o) || !entero(c.n) || c.n < 1) continue;
    const golpes = objeto(c.o).arma?.golpes, caben = objeto(c.o).fuego?.caben ?? objeto(c.o).cargador, balas = caben ? { b: entero(c.b) ? Math.min(c.b, caben) : 0 } : {};
    if (objeto(c.o).ropa) sanas.push({ o: c.o, n: 1, uso: barra(c.uso, 100), ...(entero(c.c) ? { c: c.c } : {}) });
    else if (golpes === undefined) sanas.push({ o: c.o, n: caben ? 1 : c.n, ...(entero(c.de) ? { de: c.de } : {}), ...(entero(c.de) && entero(c.c) ? { c: c.c } : {}), ...balas });
    else sanas.push({ o: c.o, n: 1, uso: entero(c.uso) && c.uso > 0 ? Math.min(c.uso, golpes) : golpes, ...balas });
  }
  return sanas;
}

function saludSana(v?: Salud): Salud {
  const s = sano();
  if (!v || typeof v !== 'object') return s;
  s.infectado = v.infectado === true;
  if (numero(v.fiebre)) s.fiebre = Math.max(0, v.fiebre);
  if (numero(v.alivio)) s.alivio = Math.max(0, v.alivio);
  if (esLista(v.heridas)) for (const h of v.heridas) {
    if (!h || !['cabeza', 'torso', 'brazos', 'piernas', 'pies'].includes(h.zona) || !numero(h.riesgo) || !numero(h.falta)) continue;
    s.heridas.push({ zona: h.zona, mordida: h.mordida === true, riesgo: h.riesgo, falta: h.falta, limpia: h.limpia === true, pastilla: h.pastilla === true, tapada: h.tapada === true });
  }
  return s;
}
function saberSano(v?: Saber): Saber {
  const s = sinSaber();
  if (!v || typeof v !== 'object') return s;
  if (numero(v.exp)) s.exp = Math.max(0, v.exp);
  if (entero(v.puntos)) s.puntos = v.puntos;
  if (entero(v.tiros)) s.tiros = v.tiros;
  for (const h of Object.keys(s.niveles) as (keyof Saber['niveles'])[]) { const n = v.niveles?.[h]; if (entero(n)) s.niveles[h] = Math.min(5, n); }
  return s;
}
function ropaSana(v?: Puesto): Puesto {
  const s: Puesto = {};
  for (const parte of PARTES) {
    const [c] = cosasSanas([v?.[parte]]);
    if (c && objeto(c.o).ropa?.parte === parte) s[parte] = c;
  }
  return s;
}
/** Las puertas abiertas, rotas o tapiadas y los autos usados quedan como estaban. */
function restaurarCiudad(m: Mundo, g: Guardado) {
  const { puertas, autos } = m.ciudad;
  if (!esLista(g.cuantas) || (g.cuantas[0] !== puertas.length && g.cuantas[0] !== m.ciudad.deAbajo.puertas) || g.cuantas[1] !== autos.length) return;
  const pares = (l: unknown) => (esLista(l) ? (l as unknown[]).filter((q): q is [number, number] => esLista(q) && entero(q[0]) && q[0] < puertas.length && numero(q[1])) : []);
  for (const [id, e] of pares(g.puertas)) if ([ABIERTA, CERRADA, ROTA].includes(e)) m.ciudad.ponerPuerta(id, e);
  for (const [id, capas] of pares(g.tapias)) if (entero(capas) && capas > 0) m.tapias.set(id, capas);
  for (const [id, f] of pares(g.aguantan)) m.aguantan.set(id, f);
  if (esLista(g.autos)) for (const q of g.autos) {
    if (!q || !entero(q.id) || q.id >= autos.length || !numero(q.x) || !numero(q.z) || !numero(q.r)) continue;
    const a = m.auto(q.id)!, antes = comoEsta(q.id);
    Object.assign(a, {
      x: q.x, z: q.z, r: q.r, antes: { x: q.x, z: q.z }, nafta: barra(q.nafta, a.nafta), motor: barra(q.motor, antes.motor), chapa: barra(q.chapa, 0),
      ruedas: esLista(q.ruedas) && q.ruedas.length === 4 && q.ruedas.every((k) => k === 0 || k === 1 || k === 2) ? [...q.ruedas] : antes.ruedas,
      cerrado: q.cerrado === true, vidrioRoto: q.vidrioRoto === true, puente: q.puente === true,
      bateria: [0, 1, 2, 3].includes(q.bateria!) ? q.bateria : antes.bateria, contacto: typeof q.contacto === 'boolean' ? q.contacto : antes.contacto, guantera: q.guantera === true,
    });
    m.ciudad.dejarAuto(q.id, q.x, q.z, q.r);
  }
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

  restaurarCiudad(m, g);   // antes que el jugador: puede haber quedado detrás de una puerta o al lado de un auto

  if (g.extra && typeof g.extra === 'object') for (const [n, s] of m.listaSistemas) {
    try { if (n in g.extra) s.restaurar?.(g.extra[n]); } catch (e) { console.error(`no se pudo recuperar ${n}:`, e); }
  }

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
  j.salud = saludSana(q.salud);
  j.saber = saberSano(q.saber);
  j.ropa = ropaSana(q.ropa);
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
  if (g.saqueables === m.ciudad.saqueables.length || g.saqueables === m.ciudad.deAbajo.saqueables) {
    for (const r of g.revisados) {
      if (esLista(r) && entero(r[0]) && r[0] < g.saqueables) m.contenidos.set(r[0], cosasSanas(r[1]));
    }
  }
  return true;
}
