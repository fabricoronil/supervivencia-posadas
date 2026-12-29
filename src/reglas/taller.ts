/**
 * Todo lo que se le hace a un auto: abrirlo, forzarlo, hacerle el puente, sacarle nafta, cambiarle una rueda, arreglarle el motor.
 * `opciones` es la única lista: la usan la pantalla para mostrar los botones y las reglas para ver si se puede.
 */
import { RUIDO } from './ruidos';
import { AUTOS, BIDON, desdeElAuto, toca, type AutoUsado } from './autos';
import { CARGADA, FUNDIDO, MUERTA, pinchadas, pinchar, rueda, SIN_BATERIA, SUELTA, type Visto } from './averias';
import { DA } from './habilidades';
import { conAlarma, dondeLlave, llaveDe, nombreAuto, nombreCosa, rumboA } from './llaves';
import type { Jugador, Mundo } from './mundo';
import { cuantas, nueva, sumarCosa, type Cosa, type IdObjeto } from './objetos';

export type QueAuto = 'abrir' | 'forzar' | 'palanca' | 'alambre' | 'romper' | 'puente' | 'sacarNafta' | 'cargar' | 'rueda' | 'sacarRueda' | 'motor'
  | 'arrancar' | 'apagar' | 'bocina' | 'trabar' | 'guantera' | 'sacarLlave' | 'desconectar' | 'conectar' | 'sacarBateria' | 'ponerBateria' | 'empujar';
export interface Opcion { que: QueAuto; icono: string; nombre: string; /** Por qué no se puede. Vacío: se puede. */ falta: string; /** 0: es al toque */ segundos: number }
export const tieneLlave = (mochila: Cosa[], id: number) => mochila.some((c) => c.o === 'llaveauto' && c.de === id);
type Mirado = Pick<Visto, 'motor' | 'ruedas' | 'cerrado' | 'puente' | 'contacto' | 'bateria' | 'prendido' | 'guantera'> & { alarma: boolean | number };

/** Qué le falta a un auto para arrancar, y qué se puede hacer. Vacío: arranca. */
export function queFalta(e: Mirado, nafta: number, llave: boolean) {
  if (!llave && !e.contacto && !e.puente && !e.prendido) return 'Falta la llave: buscala o hacele el puente';
  if (e.motor <= FUNDIDO) return 'Motor fundido: arreglalo con repuestos';
  if (!rueda(e)) return 'Le falta una rueda: poné la de auxilio';
  if (nafta <= 0) return 'No tiene nafta: cargale un bidón';
  if (e.prendido || e.bateria === CARGADA) return '';
  if (e.bateria === SUELTA) return 'Batería desconectada: conectala en el capot';
  return e.bateria === MUERTA ? 'Batería muerta: empujalo o poné otra' : 'No tiene batería: poné una';
}

/** `adentro`: está sentado al volante. */
export function opciones(id: number, e: Mirado, nafta: number, mochila: Cosa[], mecanica: number, adentro: boolean): Opcion[] {
  const hay = (o: Cosa['o'], n = 1) => cuantas(mochila, o) >= n, llave = tieneLlave(mochila, id), l: Opcion[] = [];
  const pide = (...q: [boolean, string][]) => { const f = q.filter(([bien]) => !bien).map(([, t]) => t); return f.length ? `Te falta ${f.join(' y ')}` : ''; };
  const sumar = (que: QueAuto, icono: string, nombre: string, falta: string, segundos: number) => l.push({ que, icono, nombre, falta, segundos: segundos * (1 - 0.09 * mecanica) });
  const entra = adentro || !e.cerrado;
  if (adentro) {
    if (e.prendido) sumar('apagar', 'cerrar', 'Apagar el motor', '', 0);
    else sumar('arrancar', 'rayo', 'Arrancar el motor', queFalta(e, nafta, llave), 0);
    if (!llave && !e.puente && !e.contacto) sumar('puente', 'rayo', `Hacer el puente (${chancePuente(mecanica)}%)`, mecanica < 1 ? 'Te falta Mecánica nivel 1' : pide([hay('destornillador'), 'un destornillador']), 7);
    sumar('bocina', 'sonido', 'Tocar bocina', e.bateria === CARGADA || e.prendido ? '' : 'Sin batería no suena', 0);
    sumar('trabar', 'puerta', e.cerrado ? 'Destrabar las puertas' : 'Trabar las puertas', '', 0);
    if (e.contacto && !e.prendido) sumar('sacarLlave', 'llaveauto', 'Sacar la llave y guardarla', '', 0);
  }
  if (!adentro && !e.cerrado && e.alarma) sumar('desconectar', 'bateria', 'Callar la alarma: desconectar la batería', '', 4);
  if (e.cerrado && !adentro) {
    if (llave) sumar('abrir', 'llaveauto', 'Abrir con la llave', '', 0.6);
    const con = (Object.keys(GANZUAS) as Ganzua[]).filter((q) => hay(GANZUAS[q].con));
    for (const q of con.length ? con : (['forzar'] as Ganzua[])) sumar(q, GANZUAS[q].con, `${GANZUAS[q].nombre} (${chanceForzar(mecanica, q)}%)`, con.length ? '' : 'Te falta un destornillador, una palanca o un alambre', GANZUAS[q].segundos);
    sumar('romper', 'romper', 'Romper el vidrio (ruido y alarma)', '', 1.2);
  }
  if (entra && !e.guantera) sumar('guantera', 'mano', 'Revisar la guantera y la visera', '', 2);
  if (entra) {
    sumar('sacarNafta', 'manguera', 'Sacarle nafta', pide([hay('manguera'), 'una manguera'], [hay('bidonvacio'), 'un bidón vacío']) || (nafta < BIDON ? 'No alcanza para llenar el bidón' : ''), 8);
    sumar('cargar', 'nafta', 'Cargarle nafta', pide([hay('nafta'), 'un bidón lleno']) || (nafta > 100 - BIDON / 3 ? 'El tanque está casi lleno' : ''), 5);
  }
  if (!adentro) {
    if (e.ruedas.some((q) => q > 0)) sumar('rueda', 'rueda', 'Poner una rueda sana', pide([hay('rueda'), 'una rueda de auxilio'], [hay('llave'), 'una llave inglesa']), 9);
    if (e.ruedas.includes(0)) sumar('sacarRueda', 'llave', 'Sacarle una rueda sana', pide([hay('llave'), 'una llave inglesa']), 8);
    if (!e.cerrado) {
      if (e.motor < 95) sumar('motor', 'repuestos', `Arreglar el motor (+${arregla(mecanica)}%)`, pide([hay('repuestos'), 'repuestos'], [hay('llave'), 'una llave inglesa']), 10);
      if (!e.prendido) sumar('empujar', 'fuerza', e.bateria === CARGADA ? 'Empujarlo unos metros' : `Empujarlo para que arranque (${chanceEmpujar(mecanica)}%)`, rueda(e) ? '' : 'Con una rueda menos no rueda', 5);
      if (e.bateria === SUELTA) sumar('conectar', 'bateria', 'Conectar la batería', '', 3);
      if (e.bateria === MUERTA || e.bateria === SIN_BATERIA) sumar('ponerBateria', 'bateria', 'Poner otra batería', pide([hay('bateria'), 'una batería (sacásela a otro auto)'], [hay('llave'), 'una llave inglesa']), 6);
      else {
        if (e.bateria === CARGADA && !e.alarma) sumar('desconectar', 'bateria', 'Desconectar la batería', '', 4);
        sumar('sacarBateria', 'bateria', 'Sacarle la batería', pide([hay('llave'), 'una llave inglesa']), 6);
      }
    }
  }
  return l;
}
/** Con qué se fuerza una cerradura: cuánto ayuda, cuánto tarda, cuánto se oye y qué chance hay de que salte la alarma. */
const GANZUAS = {
  forzar: { con: 'destornillador', nombre: 'Forzar la cerradura', suma: 0, segundos: 6, ruido: 8, alarma: 0.25 },
  palanca: { con: 'palanca', nombre: 'Hacer palanca en la puerta', suma: 25, segundos: 4, ruido: 14, alarma: 0.6 },
  alambre: { con: 'alambre', nombre: 'Pescar la traba con un alambre', suma: -10, segundos: 9, ruido: 3, alarma: 0.06 },
} as const satisfies Record<string, { con: IdObjeto; nombre: string; suma: number; segundos: number; ruido: number; alarma: number }>;
type Ganzua = keyof typeof GANZUAS;
const chanceForzar = (n: number, q: Ganzua) => Math.min(95, 40 + 12 * n + GANZUAS[q].suma);
const chancePuente = (n: number) => Math.min(95, 35 + 13 * n);
const chanceEmpujar = (n: number) => Math.min(95, 55 + 9 * n);
const arregla = (n: number) => 25 + 8 * n;
const AIRE_EMPUJAR = 30;

export function trabajar(m: Mundo, j: Jugador, id: number, que: QueAuto) {
  if (j.va !== undefined || !m.alcanzaAuto(j, id)) return;
  const a = m.auto(id)!, adentro = j.auto === id;
  if (a.quien && !adentro) { m.avisar(j, 'Hay alguien en ese auto'); return; }
  const cual = () => opciones(id, a, a.nafta, j.mochila, j.saber.niveles.mecanica, adentro).find((o) => o.que === que);
  const o = cual();
  if (!o) return;
  if (o.falta) { m.avisar(j, o.falta, 'mal'); return; }
  if (que === 'empujar' && j.aguante < AIRE_EMPUJAR) { m.avisar(j, 'Estás sin aire para empujar', 'mal'); return; }
  if (!o.segundos) { TERMINA[que](m, j, a); return; }
  m.hacer(j, o.nombre.replace(/ \(.*/, ''), o.segundos, () => { if (cual()?.falta === '' && (!a.quien || a.quien === j.id) && (j.auto === id) === adentro) TERMINA[que](m, j, a); });
}
const contar = (m: Mundo, a: AutoUsado, que: string, v?: number) => m.suceder({ s: 'sis', de: 'autos', que, x: a.x, z: a.z, id: a.id, v });
/** Da arranque. El motor cansado tarda más y a veces no prende. */
export function darArranque(m: Mundo, a: AutoUsado) {
  if (a.prendido || a.arranca) return;
  a.arranca = 0.6 + Math.max(0, 60 - a.motor) / 40;
  contar(m, a, 'arranca', a.arranca);
}
/** Termina de dar arranque. */
export function prender(m: Mundo, a: AutoUsado) {
  const j = a.quien ? m.jugadores.get(a.quien) : undefined;
  a.arranca = 0;
  if (!m.anda(a)) return;
  if (a.motor < 60 && m.azar() > 0.4 + a.motor / 100) { if (j) m.avisar(j, 'Tosió y no arrancó: probá de nuevo', 'mal'); return; }
  a.prendido = true;
  contar(m, a, 'prende');
}
export function apagar(m: Mundo, a: AutoUsado) {
  a.arranca = 0;
  if (!a.prendido) return;
  a.prendido = false;
  contar(m, a, 'apaga');
}
function forzar(m: Mundo, j: Jugador, a: AutoUsado, q: Ganzua) {
  const g = GANZUAS[q];
  m.ruido(a.x, a.z, g.ruido);
  if (m.azar() * 100 < chanceForzar(j.saber.niveles.mecanica, q)) {
    a.cerrado = false;
    m.avisar(j, 'La cerradura cedió', 'bien');
    m.ganar(j, DA.forzar);
    sonar(m, j, a, g.alarma / 2);
    return;
  }
  if (q !== 'palanca' && m.azar() < 0.3) { m.gastar(j, g.con); m.avisar(j, `No cedió y se te rompió el ${g.con}`, 'mal'); } else m.avisar(j, 'No cedió. Probá de nuevo', 'mal');
  sonar(m, j, a, g.alarma);
}
const TERMINA: Record<QueAuto, (m: Mundo, j: Jugador, a: AutoUsado) => void> = {
  arrancar(m, _j, a) { darArranque(m, a); },
  apagar(m, _j, a) { apagar(m, a); },
  bocina(m, _j, a) {
    if (m.segundos - (a.bocina ?? -9) < 0.5) return;
    a.bocina = m.segundos;
    contar(m, a, 'bocina');
    m.ruido(a.x, a.z, RUIDO.bocina);
  },
  trabar(m, _j, a) { a.cerrado = !a.cerrado; contar(m, a, 'traba'); },
  sacarLlave(m, j, a) { a.contacto = false; sumarCosa(j.mochila, llaveDe(m.ciudad, a.id)); m.sistemas.autos.tomadas.add(a.id); m.avisar(j, 'Guardaste la llave', 'bien'); },
  guantera(m, j, a) {
    const donde = dondeLlave(m.ciudad, a.id), autos = m.sistemas.autos;
    a.guantera = true;
    if ((donde === 'visera' || donde === 'guantera') && !autos.tomadas.has(a.id)) {
      autos.tomadas.add(a.id);
      sumarCosa(j.mochila, llaveDe(m.ciudad, a.id));
      m.avisar(j, donde === 'visera' ? '¡Las llaves estaban en la visera!' : '¡Las llaves estaban en la guantera!', 'bien');
      return;
    }
    if (m.azar() < 0.45) { m.avisar(j, 'Papeles viejos, nada que sirva'); return; }
    const o = GUANTERA[Math.floor(m.azar() * GUANTERA.length)];
    m.darle(j, o);
    m.avisar(j, `En la guantera había: ${nombreSuelto(o)}`, 'bien');
  },
  desconectar(m, j, a) {
    const sonaba = a.alarma > 0;
    apagar(m, a);
    a.bateria = SUELTA;
    a.alarma = 0;
    m.avisar(j, sonaba ? 'Se calló. Para arrancar, volvé a conectarla' : 'Batería desconectada: ya no suena la alarma', 'bien');
  },
  conectar(m, j, a) { a.bateria = CARGADA; m.avisar(j, 'Batería conectada', 'bien'); },
  sacarBateria(m, j, a) { apagar(m, a); a.bateria = SIN_BATERIA; a.alarma = 0; m.darle(j, 'bateria'); m.avisar(j, 'Sacaste la batería', 'bien'); },
  ponerBateria(m, j, a) { a.bateria = CARGADA; m.gastar(j, 'bateria'); m.avisar(j, 'Batería puesta: ya puede arrancar', 'bien'); m.ganar(j, DA.arreglar); },
  empujar,
  abrir(m, j, a) { a.cerrado = false; a.alarma = 0; m.avisar(j, 'Lo abriste con la llave', 'bien'); },
  forzar(m, j, a) { forzar(m, j, a, 'forzar'); },
  palanca(m, j, a) { forzar(m, j, a, 'palanca'); },
  alambre(m, j, a) { forzar(m, j, a, 'alambre'); },
  romper(m, j, a) {
    a.cerrado = false;
    a.vidrioRoto = true;
    m.suceder({ s: 'choque', id: '', x: a.x, z: a.z, f: 3 });
    m.ruido(a.x, a.z, RUIDO.vidrio);
    if (j.arma < 0 && m.azar() < 0.5) { j.sangra = true; j.vida -= 4; m.avisar(j, 'Te cortaste con el vidrio', 'mal'); }
    sonar(m, j, a, 0.9);
  },
  puente(m, j, a) {
    if (m.azar() * 100 < chancePuente(j.saber.niveles.mecanica)) {
      a.puente = true;
      const falta = queFalta(a, a.nafta, false);
      m.avisar(j, falta ? `Hiciste el puente. ${falta}` : '¡Hizo contacto!', falta ? 'mal' : 'bien');
      m.ganar(j, DA.puente);
      if (!falta) darArranque(m, a);
      return;
    }
    contar(m, a, 'chispa');
    if (a.bateria === CARGADA && m.azar() < 0.35) { j.vida -= 3; m.avisar(j, 'Chispazo: te quemaste los dedos', 'mal'); } else m.avisar(j, 'No hizo contacto. Probá de nuevo', 'mal');
    sonar(m, j, a, 0.25);
  },
  sacarNafta(m, j, a) { a.nafta -= BIDON; m.gastar(j, 'bidonvacio'); m.darle(j, 'nafta'); m.avisar(j, 'Llenaste el bidón', 'bien'); },
  cargar(m, j, a) { a.nafta = Math.min(100, a.nafta + BIDON); m.gastar(j, 'nafta'); m.darle(j, 'bidonvacio'); m.avisar(j, `Cargaste nafta: ${Math.round(a.nafta)}%`, 'bien'); },
  rueda(m, j, a) {
    // primero la que falta, después una pinchada
    const i = a.ruedas.includes(2) ? a.ruedas.indexOf(2) : a.ruedas.indexOf(1);
    a.ruedas[i] = 0;
    m.gastar(j, 'rueda');
    m.avisar(j, pinchadas(a) ? 'Rueda cambiada. Queda otra mal' : 'Rueda cambiada', 'bien');
    m.ganar(j, DA.arreglar);
  },
  sacarRueda(m, j, a) { a.ruedas[a.ruedas.lastIndexOf(0)] = 2; m.darle(j, 'rueda'); m.avisar(j, 'Sacaste una rueda', 'bien'); },
  motor(m, j, a) { a.motor = Math.min(100, a.motor + arregla(j.saber.niveles.mecanica)); m.gastar(j, 'repuestos'); m.avisar(j, `El motor quedó al ${Math.round(a.motor)}%`, 'bien'); m.ganar(j, DA.arreglar); },
};
const GUANTERA: IdObjeto[] = ['pilas', 'venda', 'trapo', 'destornillador', 'galletitas', 'alambre', 'alcohol'];
const nombreSuelto = (o: IdObjeto) => nombreCosa(nueva(o, () => 0)).toLowerCase();
/** Cuánto suena la alarma si nadie la corta, en segundos. */
export const DURA_ALARMA = 75;
function sonar(m: Mundo, j: Jugador, a: AutoUsado, chance: number) {
  if (a.alarma > 0 || a.bateria !== CARGADA || !conAlarma(a.id, m.ciudad.autos[a.id].modelo) || m.azar() >= chance) return;
  a.alarma = DURA_ALARMA;
  m.avisar(j, '¡Saltó la alarma! Se calla desconectando la batería', 'mal');
}
/** Lo empuja unos metros, para el lado contrario al que está parado. Sin batería, así puede arrancar. */
function empujar(m: Mundo, j: Jugador, a: AutoUsado) {
  const modelo = AUTOS[m.ciudad.autos[a.id].modelo], lado = desdeElAuto(a, j.x, j.z).adelante > 0 ? -1 : 1, dx = Math.sin(a.r) * lado * 0.25, dz = Math.cos(a.r) * lado * 0.25;
  let n = 0;
  j.aguante -= AIRE_EMPUJAR;
  m.ciudad.sacarAuto(a.id);
  while (n < 18 && !toca(m.ciudad, modelo, a.x + dx, a.z + dz, a.r)) { a.x += dx; a.z += dz; n++; }
  m.ciudad.dejarAuto(a.id, a.x, a.z, a.r);
  a.antes = { x: a.x, z: a.z };
  const p = { x: j.x, z: j.z };
  m.ciudad.mover(p, dx * n, dz * n);
  if (!m.ciudad.entra(p.x, p.z)) Object.assign(p, m.ciudad.libreCerca(p.x, p.z));
  m.llevar(j, p.x, p.z);
  m.ruido(a.x, a.z, 10);
  if (n < 6) { m.avisar(j, 'Hay algo en el medio: no se mueve', 'mal'); return; }
  if (a.bateria === CARGADA) return;
  const falta = queFalta({ ...a, bateria: CARGADA }, a.nafta, tieneLlave(j.mochila, a.id));
  if (falta) { m.avisar(j, falta, 'mal'); return; }
  if (m.azar() * 100 >= chanceEmpujar(j.saber.niveles.mecanica)) { m.avisar(j, 'Tosió y no arrancó. Empujá de nuevo', 'mal'); return; }
  a.prendido = true;
  contar(m, a, 'prende');
  m.avisar(j, '¡Arrancó empujado! Subite antes de que se apague', 'bien');
  m.ganar(j, DA.arreglar);
}

/** Lo que se gasta solo al andar: cada tanto se pincha una rueda, más si se pisa algo. */
export function desgastar(m: Mundo, j: Jugador, a: AutoUsado, andado: number, piso: boolean) {
  if (m.azar() > andado / 5000 + (piso ? 0.05 : 0)) return;
  if (pinchar(a, m.azar) >= 0) { m.avisar(j, 'Pinchaste una rueda', 'mal'); m.suceder({ s: 'pinchazo', x: a.x, z: a.z }); }
}
/** Para dónde queda el auto de una llave. */
export function dondeQueda(m: Mundo, j: Jugador, id: number) {
  const e = m.ciudad.autos[id];
  return e ? `El ${nombreAuto(e.modelo, e.color)} de esta llave está ${rumboA(j, m.autos.get(id) ?? e)}` : 'Esta llave no es de ningún auto de acá';
}
