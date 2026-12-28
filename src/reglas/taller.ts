/**
 * Todo lo que se le hace a un auto: abrirlo, forzarlo, hacerle el puente, sacarle nafta, cambiarle una rueda, arreglarle el motor.
 * `opciones` es la única lista: la usan la pantalla para mostrar los botones y las reglas para ver si se puede.
 */
import { RUIDO } from './ruidos';
import { AUTOS, BIDON, type AutoUsado } from './autos';
import { FUNDIDO, pinchadas, pinchar, type Visto } from './averias';
import { DA } from './habilidades';
import type { Jugador, Mundo } from './mundo';
import { cuantas, type Cosa } from './objetos';

export type QueAuto = 'abrir' | 'forzar' | 'romper' | 'puente' | 'sacarNafta' | 'cargar' | 'rueda' | 'sacarRueda' | 'motor';
export interface Opcion { que: QueAuto; icono: string; nombre: string; /** Por qué no se puede. Vacío: se puede. */ falta: string; segundos: number }
export const tieneLlave = (mochila: Cosa[], id: number) => mochila.some((c) => c.o === 'llaveauto' && c.de === id);

export function opciones(id: number, e: Pick<Visto, 'motor' | 'ruedas' | 'cerrado' | 'puente'>, nafta: number, mochila: Cosa[], mecanica: number, adentro: boolean): Opcion[] {
  const hay = (o: Cosa['o'], n = 1) => cuantas(mochila, o) >= n, llave = tieneLlave(mochila, id), l: Opcion[] = [];
  const pide = (...q: [boolean, string][]) => { const f = q.filter(([bien]) => !bien).map(([, t]) => t); return f.length ? `Te falta ${f.join(' y ')}` : ''; };
  const sumar = (que: QueAuto, icono: string, nombre: string, falta: string, segundos: number) => l.push({ que, icono, nombre, falta, segundos: segundos * (1 - 0.09 * mecanica) });
  if (e.cerrado && !adentro) {
    if (llave) sumar('abrir', 'llaveauto', 'Abrir con la llave', '', 0.6);
    sumar('forzar', 'destornillador', `Forzar la cerradura (${chanceForzar(mecanica)}%)`, pide([hay('destornillador'), 'un destornillador']), 6);
    sumar('romper', 'romper', 'Romper el vidrio (ruido y alarma)', '', 1.2);
  }
  if (adentro && !llave && !e.puente) sumar('puente', 'rayo', `Hacer el puente (${chancePuente(mecanica)}%)`, mecanica < 1 ? 'Te falta Mecánica nivel 1' : pide([hay('destornillador'), 'un destornillador']), 7);
  if (!e.cerrado) {
    sumar('sacarNafta', 'manguera', 'Sacarle nafta', pide([hay('manguera'), 'una manguera'], [hay('bidonvacio'), 'un bidón vacío']) || (nafta < BIDON ? 'No alcanza para llenar el bidón' : ''), 8);
    sumar('cargar', 'nafta', 'Cargarle nafta', pide([hay('nafta'), 'un bidón lleno']) || (nafta > 100 - BIDON / 3 ? 'El tanque está casi lleno' : ''), 5);
  }
  if (!adentro) {
    if (e.ruedas.some((q) => q > 0)) sumar('rueda', 'rueda', 'Poner una rueda sana', pide([hay('rueda'), 'una rueda de auxilio'], [hay('llave'), 'una llave inglesa']), 9);
    if (e.ruedas.includes(0)) sumar('sacarRueda', 'llave', 'Sacarle una rueda sana', pide([hay('llave'), 'una llave inglesa']), 8);
    if (!e.cerrado && e.motor < 95) sumar('motor', 'repuestos', `Arreglar el motor (+${arregla(mecanica)}%)`, pide([hay('repuestos'), 'repuestos'], [hay('llave'), 'una llave inglesa']), 10);
  }
  return l;
}
const chanceForzar = (n: number) => Math.min(95, 40 + 12 * n);
const chancePuente = (n: number) => Math.min(95, 35 + 13 * n);
const arregla = (n: number) => 25 + 8 * n;

export function trabajar(m: Mundo, j: Jugador, id: number, que: QueAuto) {
  if (!m.alcanzaAuto(j, id)) return;
  const a = m.auto(id)!, adentro = j.auto === id;
  if (a.quien && !adentro) { m.avisar(j, 'Hay alguien en ese auto'); return; }
  const cual = () => opciones(id, a, a.nafta, j.mochila, j.saber.niveles.mecanica, adentro).find((o) => o.que === que);
  const o = cual();
  if (!o) return;
  if (o.falta) { m.avisar(j, o.falta, 'mal'); return; }
  m.hacer(j, o.nombre.replace(/ \(.*/, ''), o.segundos, () => { if (!cual()?.falta && (j.auto === id) === adentro) TERMINA[que](m, j, a); });
}
const TERMINA: Record<QueAuto, (m: Mundo, j: Jugador, a: AutoUsado) => void> = {
  abrir(m, j, a) { a.cerrado = false; m.avisar(j, 'Lo abriste con la llave', 'bien'); },
  forzar(m, j, a) {
    m.ruido(a.x, a.z, RUIDO.forzar);
    if (m.azar() * 100 < chanceForzar(j.saber.niveles.mecanica)) { a.cerrado = false; m.avisar(j, 'La cerradura cedió', 'bien'); m.ganar(j, DA.forzar); return; }
    if (m.azar() < 0.3) { m.gastar(j, 'destornillador'); m.avisar(j, 'No cedió y se te rompió el destornillador', 'mal'); } else m.avisar(j, 'No cedió. Probá de nuevo', 'mal');
    if (m.azar() < 0.2) sonar(m, j, a);
  },
  romper(m, j, a) {
    a.cerrado = false;
    a.vidrioRoto = true;
    m.suceder({ s: 'choque', id: '', x: a.x, z: a.z, f: 3 });
    m.ruido(a.x, a.z, RUIDO.vidrio);
    if (j.arma < 0 && m.azar() < 0.5) { j.sangra = true; j.vida -= 4; m.avisar(j, 'Te cortaste con el vidrio', 'mal'); }
    if (m.azar() < 0.55) sonar(m, j, a);
  },
  puente(m, j, a) {
    if (m.azar() * 100 < chancePuente(j.saber.niveles.mecanica)) { a.puente = true; m.avisar(j, a.motor > FUNDIDO ? '¡Arrancó!' : 'Hay contacto, pero el motor está fundido', 'bien'); m.ganar(j, DA.puente); return; }
    m.avisar(j, 'No hizo contacto. Probá de nuevo', 'mal');
    if (m.azar() < 0.25) sonar(m, j, a);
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
function sonar(m: Mundo, j: Jugador, a: AutoUsado) { a.alarma = 14; m.avisar(j, '¡Saltó la alarma!', 'mal'); }

/** Lo que se gasta solo al andar: cada tanto se pincha una rueda, más si se pisa algo. */
export function desgastar(m: Mundo, j: Jugador, a: AutoUsado, andado: number, piso: boolean) {
  if (m.azar() > andado / 5000 + (piso ? 0.05 : 0)) return;
  if (pinchar(a, m.azar) >= 0) { m.avisar(j, 'Pinchaste una rueda', 'mal'); m.suceder({ s: 'pinchazo', x: a.x, z: a.z }); }
}
/** Para dónde queda el auto de una llave. */
export function dondeQueda(m: Mundo, j: Jugador, id: number) {
  const e = m.ciudad.autos[id], a = m.autos.get(id) ?? e, dx = a.x - j.x, dz = a.z - j.z, d = Math.hypot(dx, dz);
  const lados = ['norte', 'noreste', 'este', 'sureste', 'sur', 'suroeste', 'oeste', 'noroeste'];
  return `El ${AUTOS[e.modelo].nombre} de esta llave está a ${Math.round(d)} m, al ${lados[Math.round((Math.atan2(dx, dz) / Math.PI) * 4 + 8) % 8]}`;
}
