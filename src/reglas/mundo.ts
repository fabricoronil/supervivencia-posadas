/**
 * El corazón del juego: zombis, hambre, golpes, saqueo, noche y misiones.
 * No sabe nada de pantallas ni de internet: recibe lo que hace cada jugador, avanza el tiempo y devuelve una "foto".
 * Por eso el mismo mundo sirve para jugar solo, para varios en línea o para otra forma de dibujarlo.
 */
import { ALCANCE_AUTO, AUTOS, BIDON, desdeElAuto, GOLPE_FUERTE, hastaElAuto, NAFTA_POR_METRO, VEL_AUTO, type AutoUsado } from './autos';
import { aTierra, lejania, mismoPiso } from './altura';
import { limpiarTexto, Turnos } from './charla';
import { COMIDAS } from './comidas';
import { CARGADA, comoEsta, empacar, FUNDIDO, MUERTA, romper, rueda } from './averias';
import { crearAzar, entre, type Azar } from './azar';
import { aprender, DA, esHabilidad, mejorar, sinSaber, type Habilidad, type Saber } from './habilidades';
import { lastimar, pasoSalud, sano, sinTratar, tratar, zarpazo, type Salud } from './heridas';
import { falta, RECETAS } from './recetas';
import { cuida, dePies, encimaDe, NOMBRE_ZONA, PARTES, queCubre, zonaAlAzar, type Parte, type Puesto } from './ropa';
import { apagar, darArranque, desgastar, dondeQueda, prender, queFalta, tieneLlave, trabajar, type QueAuto } from './taller';
import { DENTRO, LLEGA, SOLIDO, type Ciudad } from './ciudad';
import { ABIERTA, CERRADA, ROTA, type Puerta } from './interiores';
import { LUGARES, metaDe, MISIONES, type Avance, type IdLugar } from './misiones';
import { cuantas, esObjeto, esUnica, nueva, objeto, PESO_BASE, pesoDe, PUNOS, restarCosa, sumarCosa, type Cosa, type IdObjeto } from './objetos';
import { avisoDe, CASI_NADA, conviene, FALTA, NECESIDADES, SOBRA, type Necesidad } from './necesidades';
import { APURO, ATENTO, BUSQUEDAS, dondeBuscar, dondeSono, MEMORIA, PIERDE, rumbo, VISTA, ZARPAZO } from './persecucion';
import { clima } from './clima';
import { alcanceDelRuido, desdeAca, RUIDO, ruidoDeChoque, ruidoDeMotor } from './ruidos';
import { alAzar, OTRO_LADO } from './salidas';
import { crearSistemas, listaDe, type Sistema, type Sistemas } from './sistemas';

export const PASOS_POR_SEGUNDO = 20;
export const MAX_JUGADORES = 8;
export const VEL_CAMINAR = 2.1, VEL_CORRER = 5;
export const SEGUNDOS_POR_HORA = 40;          // una hora del juego: 40 segundos (un día entero: 16 minutos)
const AGUANTA_CALLE = 170, AGUANTA_ADENTRO = 80;   // un golpe de zombi saca unos 11 puntos cada segundo y pico
export const MODELOS = ['campera', 'rosa', 'celeste', 'violeta', 'rayada', 'oficina'] as const;
export const MODELOS_ZOMBI = ['campera', 'rosa', 'celeste', 'violeta', 'rayada', 'oficina', 'policia'] as const;

export interface Jugador {
  id: string; nombre: string; modelo: number; x: number; z: number; r: number; anim: string; luz: boolean;
  vida: number; hambre: number; sed: number; aguante: number; sangra: boolean; muerto: boolean; matados: number;
  mochila: Cosa[]; arma: number;                // arma: lugar en la mochila, o -1 con las manos
  saqueo: { id: number; falta: number; total?: number } | null; abierto: number;   // abierto: lo que está revisando, o -1
  pausaGolpe: number; pisada: number; vistoEn: number;
  /** Dónde eligió aparecer. null: en la plaza. */
  salida: Punto | null;
  /** Un respiro después de cada mordida: varios zombis juntos no te bajan de golpe. */
  gracia?: number;
  /** El auto que está manejando, o -1 si va a pie. */
  auto: number;
  /** El auto en el que va de acompañante. */
  va?: number;
  salud: Salud;
  saber: Saber;
  ropa: Puesto;
  /** Algo que lleva unos segundos (fabricar, forzar un auto). Se corta al caminar o si lo golpean. */
  tarea: { nombre: string; falta: number; total: number; fin: () => void } | null;
  /** Lo acaba de mover el juego (trepó, subió una escalera): hasta que su pantalla se entere no vale lo que mande. */
  llevado?: { x: number; z: number; falta: number };
  /** Cayó y se está muriendo: los segundos que le quedan (sistemas/agonia.ts). */
  agonia?: number;
}
/** Un bolso en el piso, o lo que tiene encima un zombi caído. */
export interface Suelto { id: number; x: number; z: number; cosas: Cosa[]; tipo?: 'cuerpo' }
export interface Punto { x: number; z: number }
/** Alguien que ya está jugando, para mostrarlo en el mapa antes de entrar. */
export interface Presente extends Punto { n: string }
export type Orden =
  | { o: 'golpe'; r: number } | { o: 'saquear'; id: number } | { o: 'soltarSaqueo' } | { o: 'cerrar' }
  | { o: 'tomar'; id: number; cosa: IdObjeto } | { o: 'tomarTodo'; id: number } | { o: 'dejar'; i: number }
  | { o: 'empujar'; r: number } | { o: 'rapido'; que: Necesidad } | { o: 'cambiarArma' }
  | { o: 'usar'; i: number } | { o: 'puerta'; id: number } | { o: 'revivir'; salida?: Punto | null }
  | { o: 'decir'; texto: string }
  /** Para un sistema de src/reglas/sistemas/. */
  | { o: 'hacer'; s: string; que: string; id: number; v: number }
  | { o: 'subir'; id: number } | { o: 'bajar' } | { o: 'choque'; f: number }
  | { o: 'auto'; id: number; que: QueAuto } | { o: 'fabricar'; id: string } | { o: 'mejorar'; h: Habilidad } | { o: 'desvestir'; parte: Parte };

export type EstadoZombi = 'quieto' | 'caminar' | 'correr' | 'morder' | 'muerto' | 'caido' | 'levanta';
export interface Zombi {
  id: number; modelo: number; x: number; z: number; r: number; vida: number; estado: EstadoZombi; corre: boolean; vel: number;
  blanco: string | null; destino: { x: number; z: number } | null; pausa: number; mordio: boolean; t: number; empuje: { x: number; z: number }; rodeo: number;
  vidaMax: number;
  alerta: number;      // segundos que todavía se acuerda de su blanco sin verlo
  busca: number;       // lugares que le quedan por revisar después de perderlo
  piso: number;        // segundos que se queda en el piso si lo tiran
  cuerpo: number;      // el Suelto con lo que tiene encima, o -1
  /** Vino de la calle: al morir baja la cuenta de su zona (ver sistemas/poblacion.ts). */
  calle?: boolean;
  /** Oyó algo: primero mira para ese lado (`mira` segundos) y después, si sonó fuerte, va. `bordea`: por qué lado rodea la pared que se cruzó. */
  oye?: { x: number; z: number; fuerza: number; mira: number; bordea?: number } | null;
}
export type Suceso =
  | { s: 'sangre'; x: number; z: number; r: number; fuerte: boolean; id: number; queda: number; sorpresa: boolean; de: string }
  | { s: 'empujon'; id: number; r: number } | { s: 'muerte'; id: number; x: number; z: number }
  | { s: 'golpe'; id: string } | { s: 'mordida'; id: string; x: number; z: number; r: number } | { s: 'aviso'; texto: string; para?: string; clase?: 'bien' | 'mal' }
  | { s: 'charla'; texto: string; /** quién lo escribió; sin esto, es un aviso de quién entra o sale */ n?: string; id?: string }
  /** De un sistema (`de`) para su vista. Con `para`, lo recibe solo ese jugador. */
  | { s: 'sis'; de: string; que: string; x: number; z: number; id?: number; v?: number; quien?: string; para?: string }
  | { s: 'llevar'; x: number; z: number; r?: number; para: string }
  | { s: 'mision'; id: string } | { s: 'gemido'; x: number; z: number } | { s: 'rompe'; id: string }
  | { s: 'puerta'; x: number; z: number; que: 'abre' | 'cierra' | 'golpe' | 'rompe' }
  | { s: 'choque'; id: string; x: number; z: number; f: number } | { s: 'atropello'; id: string; x: number; z: number } | { s: 'puertaAuto'; x: number; z: number }
  | { s: 'alarma'; x: number; z: number } | { s: 'pinchazo'; x: number; z: number } | { s: 'cae'; x: number; z: number };

export interface FotoJugador { id: string; n: string; m: number; x: number; z: number; r: number; a: string; l: boolean; v: number; muerto: boolean; arma: IdObjeto | null; k: number; auto: number; /** la ropa puesta, para dibujarla */ w: string; /** está agonizando */ cae?: 1 }
export interface Foto {
  hora: number; dia: number;
  jugadores: FotoJugador[];
  zombis: [id: number, modelo: number, x: number, z: number, r: number, estado: number][];
  /** Los autos que alguien ya usó. Los demás están donde los puso la ciudad. */
  autos: [id: number, x: number, z: number, r: number, vel: number, quien: string, nafta: number, motor: number, chapa: number, estado: number][];
  sucesos: Suceso[]; misiones: Avance[]; vacios: number[]; bolsos: { id: number; x: number; z: number; /** es un zombi caído */ c?: 1 }[];
  /** Puertas que no están como al empezar la partida. */
  puertas: [id: number, estado: number][];
  /** Lo que manda cada sistema, por su nombre. */
  extra: Record<string, unknown>;
  /** Puertas tapiadas, con cuántas capas de tablas. */
  tapias: [id: number, capas: number][];
  yo: { vida: number; hambre: number; sed: number; aguante: number; sangra: boolean; mochila: Cosa[]; arma: number; saqueo: { id: number; falta: number; total?: number } | null; abierto: { id: number; tipo: string; cosas: Cosa[] } | null;
    salud: Salud; saber: Saber; ropa: Puesto; carga: number; tarea: { nombre: string; falta: number; total: number } | null;
    /** Segundos de agonía que le quedan, o -1. */
    agonia: number;
    /** Hay un cuerpo podrido en la casa. */
    nausea: boolean } | null;
}
/** Cuántos cuerpos quedan en el piso, como mucho. */
export const CUERPOS = 30;
export const ESTADOS: EstadoZombi[] = ['quieto', 'caminar', 'correr', 'morder', 'muerto', 'caido', 'levanta'];
export const oscuridad = (hora: number) => {
  const suave = (a: number, b: number) => { const t = Math.max(0, Math.min(1, (hora - a) / (b - a))); return t * t * (3 - 2 * t); };
  return hora < 12 ? 1 - suave(5, 7.5) : suave(18, 20.5);
};
const redondo = (v: number) => Math.round(v * 100) / 100;
const finito = (...v: unknown[]) => v.every((n) => typeof n === 'number' && Number.isFinite(n));
const angulo = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

const nuevoCuerpo = () => ({ salud: sano(), saber: sinSaber(), ropa: {} as Puesto, tarea: null, agonia: undefined });
export const capacidad = (j: Pick<Jugador, 'ropa' | 'saber'>) => PESO_BASE + ((j.ropa.espalda && objeto(j.ropa.espalda.o).ropa!.carga) ?? 0) + 1.5 * j.saber.niveles.fuerza;

export class Mundo {
  hora = 16; dia = 1;
  readonly jugadores = new Map<string, Jugador>();
  readonly zombis: Zombi[] = [];
  readonly misiones: Avance[] = MISIONES.map((m) => ({ id: m.id, paso: 0, cuenta: 0, hecha: false }));
  readonly lugares = {} as Record<IdLugar, { x: number; z: number }>;
  readonly sueltos = new Map<number, Suelto>();   // bolsos en el piso
  readonly autos = new Map<number, AutoUsado>();
  readonly tapias = new Map<number, number>();
  readonly contenidos = new Map<number, Cosa[]>();   // lo que queda en cada lugar ya revisado
  sucesos: Suceso[] = [];
  r: Azar; sigZombi = 1; sigSuelto = 100000; rutas = new Map<string, Ruta>();
  readonly aguantan = new Map<number, number>();   // cuánto le falta a cada puerta golpeada para romperse

  turnos = new Turnos();
  readonly sistemas: Sistemas;   // se crean en el constructor: antes todavía no hay ciudad
  readonly listaSistemas: [string, Sistema][];

  constructor(readonly ciudad: Ciudad, semilla = 1, readonly cupo = MAX_JUGADORES) {
    this.r = crearAzar(semilla);
    ciudad.reiniciarPuertas();
    ciudad.reponerAutos();
    ciudad.reponerArboles();
    for (const k of Object.keys(LUGARES) as IdLugar[]) this.lugares[k] = ciudad.lugar(LUGARES[k].osm);
    this.sistemas = crearSistemas(this);
    this.listaSistemas = listaDe(this.sistemas);
  }

  // ---------- jugadores
  sumar(id: string, nombre: string, modelo: number, donde?: Punto | null) {
    if (this.jugadores.size >= this.cupo || this.jugadores.has(id)) return null;
    const salida = this.salidaValida(donde), p = this.puntoDeSalida(salida);
    const j: Jugador = {
      id, nombre: limpiarTexto(nombre, 16) || 'Alguien', modelo: Math.abs(Math.trunc(modelo) || 0) % MODELOS.length, ...p, r: 0, anim: 'quieto', luz: false,
      ...nuevoCuerpo(),
      vida: 100, hambre: 80, sed: 75, aguante: 100, sangra: false, muerto: false, matados: 0,
      mochila: [], arma: -1,   // se arranca sin nada: a mano limpia
      saqueo: null, abierto: -1, pausaGolpe: 0, pisada: 0, vistoEn: 0,
      salida,
      auto: -1,
    };
    this.jugadores.set(id, j);
    for (const [, s] of this.listaSistemas) s.nace?.(j);
    this.sucesos.push({ s: 'charla', texto: `${j.nombre} se conectó` });
    return j;
  }
  presentes(): Presente[] {
    return [...this.jugadores.values()].filter((j) => !j.muerto).map((j) => ({ n: j.nombre, x: redondo(j.x), z: redondo(aTierra(j.z)) }));
  }
  /** Con `vuelve` se lleva sus cosas, para seguir después con `volver`. Si no, quedan en un bolso. */
  sacar(id: string, vuelve = false) {
    const j = this.jugadores.get(id); if (!j) return;
    this.bajar(j);
    for (const [, s] of this.listaSistemas) s.seVa?.(j);
    if (!j.muerto && !vuelve) this.soltarBolso(j);
    this.jugadores.delete(id); this.rutas.delete(id); this.turnos.olvidar(id); this.sucesos.push({ s: 'charla', texto: `${j.nombre} se desconectó` });
  }
  /** Alguien que ya había jugado sigue donde quedó, como estaba. */
  volver(id: string, antes: Jugador, nombre: string, modelo: number) {
    const j = this.sumar(id, nombre, modelo);
    if (!j) return null;
    const p = this.ciudad.entra(antes.x, antes.z) ? antes : this.ciudad.libreCerca(antes.x, antes.z);
    // unos segundos sin que lo muerdan: puede haber alguno justo ahí y todavía está cargando
    return Object.assign(j, antes, { id, nombre: j.nombre, modelo: j.modelo, x: p.x, z: p.z, anim: 'quieto', auto: -1, va: undefined, saqueo: null, abierto: -1, tarea: null, gracia: 4 });
  }
  /** Lo elegido puede venir de otra computadora: se acomoda a un lugar pisable, y si no hay ninguno cerca vale la plaza. */
  salidaValida(q?: Punto | null): Punto | null {
    if (!q || !finito(q.x, q.z)) return null;
    const p = this.ciudad.libreCerca(q.x, q.z);
    return this.ciudad.en(p.x, p.z) & LLEGA ? p : null;
  }
  /** Después de morir no se vuelve al mismo lugar: vale lo elegido si queda lejos del cuerpo, y si no, uno al azar. */
  otroLado(j: Jugador, elegida?: Punto | null): Punto {
    const p = this.salidaValida(elegida);
    return p && lejania(p, j) >= OTRO_LADO ? p : alAzar(this.ciudad, this.r, j);
  }
  puntoDeSalida(salida: Punto | null) {
    // en el lugar elegido; si hay zombis encima, cada vez un poco más lejos
    if (salida) for (let i = 0; i < 40; i++) {
      const lejos = i * 0.6, p = this.ciudad.libreCerca(salida.x + entre(this.r, -lejos, lejos), salida.z + entre(this.r, -lejos, lejos));
      if (this.ciudad.en(p.x, p.z) & LLEGA && this.zombis.every((z) => z.estado === 'muerto' || Math.hypot(z.x - p.x, z.z - p.z) > 14)) return p;
    }
    if (salida) return { ...salida };
    for (let i = 0; i < 40; i++) {
      const p = this.ciudad.libreCerca(entre(this.r, -14, 14), entre(this.r, -14, 14));
      if (this.zombis.every((z) => z.estado === 'muerto' || Math.hypot(z.x - p.x, z.z - p.z) > 14)) return p;
    }
    return this.ciudad.libreCerca(0, 0);
  }
  /** Cada jugador mueve lo suyo; acá se controla que no atraviese paredes ni vaya a una velocidad imposible. */
  mover(id: string, x: number, z: number, r: number, anim: string, luz: boolean, dt = 0.1) {
    const j = this.jugadores.get(id); if (!j || j.muerto || !finito(x, z, r)) return;
    if (j.va !== undefined) { j.r = r; j.luz = !!luz; return; }   // de acompañante lo lleva el auto
    // lo que llega tarde, de antes de subir o de bajar, no cuenta
    if ((j.auto >= 0) !== (anim === 'manejar')) return;
    const d = Math.hypot(x - j.x, z - j.z);
    if (j.auto >= 0) {
      const a = this.autos.get(j.auto)!;
      if (d < VEL_AUTO * Math.min(dt, 1.5) * 1.6 + 1.2 && !this.ciudad.solido(x, z)) { a.x = j.x = x; a.z = j.z = z; }
      a.r = j.r = r; j.luz = !!luz; j.anim = 'manejar';
      return;
    }
    if (j.llevado) {
      if (Math.hypot(x - j.llevado.x, z - j.llevado.z) > 0.9) return;
      j.llevado = undefined;
    }
    if (d < VEL_CORRER * Math.min(dt, 1.5) * 1.6 + 1.2 && !this.ciudad.solido(x, z)) { j.x = x; j.z = z; }
    j.r = r; j.luz = !!luz; j.anim = ['quieto', 'caminar', 'correr'].includes(anim) ? anim : 'quieto';
    if (j.anim !== 'quieto') { j.saqueo = j.tarea = null; if (j.abierto >= 0) { const c = this.contenedor(j.abierto); if (!c || Math.hypot(c.x - j.x, c.z - j.z) > 3) j.abierto = -1; } }
  }

  orden(id: string, q: Orden) {
    const j = this.jugadores.get(id); if (!j || !q || typeof q !== 'object') return;
    if (q.o === 'decir') { this.decir(j, q.texto); return; }   // también se puede escribir caído
    if (j.muerto) { if (q.o === 'revivir') { j.salida = this.otroLado(j, q.salida); this.revivir(j); } return; }
    if (j.agonia !== undefined && !this.sistemas.agonia.deja(q)) return;
    if (this.sistemas.cuerpos.ocupado(j) && !this.sistemas.cuerpos.deja(q)) return;   // con un cuerpo a la rastra no quedan manos
    if (j.auto >= 0 && ['golpe', 'saquear', 'tomar', 'tomarTodo', 'dejar'].includes(q.o)) return;   // manejando, las manos en el volante
    if (j.va !== undefined && ['golpe', 'saquear', 'tomar', 'tomarTodo', 'dejar', 'empujar', 'puerta', 'fabricar', 'subir'].includes(q.o)) return;
    switch (q.o) {
      case 'subir': this.subir(j, q.id); break;
      case 'bajar': if (j.va !== undefined && Math.abs(this.autoDe(j)?.vel ?? 0) > 4) this.avisar(j, 'Esperá a que frene'); else this.bajar(j); break;
      case 'auto': trabajar(this, j, q.id, q.que); break;
      case 'fabricar': this.fabricar(j, q.id); break;
      case 'mejorar': if (esHabilidad(q.h)) mejorar(j.saber, q.h); break;
      case 'desvestir': if (PARTES.includes(q.parte)) this.desvestir(j, q.parte); break;
      case 'choque': this.chocar(j, q.f); break;
      case 'golpe': if (finito(q.r)) { j.r = q.r; this.golpear(j); } break;
      case 'saquear': {
        const c = this.contenedor(q.id);
        if (c && this.bajoLlave(j, q.id)) break;
        if (c && Math.hypot(c.x - j.x, c.z - j.z) < 2.6 && this.ciudad.alcanza(j.x, j.z, c.x, c.z) && j.saqueo?.id !== q.id) { const t = this.sistemas.vida.tiempo(j, q.id); j.saqueo = { id: q.id, falta: t, total: t }; j.abierto = -1; j.tarea = null; }
        break;
      }
      case 'soltarSaqueo': j.saqueo = null; break;
      case 'cerrar': j.abierto = -1; j.saqueo = null; break;   // si siguiera buscando, se volvería a abrir solo
      case 'tomar': if (j.abierto === q.id && esObjeto(q.cosa)) this.tomar(j, q.id, q.cosa); break;
      case 'tomarTodo': if (j.abierto === q.id) this.tomarTodo(j, q.id); break;
      case 'dejar': this.dejar(j, q.i); break;
      case 'usar': this.usar(j, q.i); break;
      case 'puerta': this.moverPuerta(j, q.id); break;
      case 'empujar': if (finito(q.r)) { j.r = q.r; this.empujar(j); } break;
      case 'rapido': if (NECESIDADES.includes(q.que)) this.usarRapido(j, q.que); break;
      case 'cambiarArma': this.cambiarArma(j); break;
      case 'hacer':
        if (typeof q.que === 'string' && finito(q.id, q.v)) this.listaSistemas.find(([n]) => n === q.s)?.[1].hacer?.(j, { que: q.que, id: q.id, v: q.v });
        break;
    }
  }
  /** Pone a un jugador en otro lugar (trepó una ventana, subió una escalera) y se lo avisa a su pantalla. */
  llevar(j: Jugador, x: number, z: number, r?: number) {
    j.x = x;
    j.z = z;
    if (r !== undefined) j.r = r;
    j.llevado = { x, z, falta: 1.5 };
    this.sucesos.push({ s: 'llevar', x, z, r, para: j.id });
  }
  get segundos() { return (this.dia * 24 + this.hora) * SEGUNDOS_POR_HORA; }
  decir(j: Jugador, dicho: string) {
    const texto = limpiarTexto(dicho);
    if (!texto) return;
    if (!this.turnos.puede(j.id, this.segundos)) { this.avisar(j, 'Esperá un poco para escribir de nuevo', 'mal'); return; }
    this.sucesos.push({ s: 'charla', texto, n: j.nombre, id: j.id });
  }
  /** Para un servidor que no se apaga: vuelve a haber cosas donde no hay nadie cerca, y se juntan los bolsos viejos. */
  renovar() {
    const lejos = (p: Punto) => [...this.jugadores.values()].every((j) => lejania(j, p) > 60);
    for (const id of [...this.contenidos.keys()]) if (lejos(this.ciudad.saqueables[id])) this.contenidos.delete(id);
    const bolsos = [...this.sueltos.values()].filter((b) => !b.tipo && lejos(b));
    for (const b of bolsos.slice(0, Math.max(0, bolsos.length - 150))) this.sueltos.delete(b.id);
  }
  moverPuerta(j: Jugador, id: number) {
    const p = this.ciudad.puertas[id], estado = this.ciudad.estadoPuerta(id);
    if (!p || estado === ROTA || Math.hypot(p.x - j.x, p.z - j.z) > 2.4) return;
    const abre = estado === CERRADA;
    if (this.tapias.has(id)) {
      this.hacer(j, 'Sacar las tablas', 3, () => { this.tapias.delete(id); this.aguantan.delete(id); this.darle(j, 'tabla'); });
      return;
    }
    if (this.sistemas.aberturas.puerta(j, p, abre)) return;   // con llave, trabada, o no pudo sacar a los del medio
    this.ciudad.ponerPuerta(id, abre ? ABIERTA : CERRADA);
    this.sucesos.push({ s: 'puerta', x: p.x, z: p.z, que: abre ? 'abre' : 'cierra' });
    this.ruido(p.x, p.z, RUIDO.puerta);
  }
  enElVano(p: Puerta) {
    const en = (q: Punto) => Math.abs((q.x - p.x) * p.ux + (q.z - p.z) * p.uz) < 1.15 && Math.abs((q.x - p.x) * p.nx + (q.z - p.z) * p.nz) < (p.calle ? 0.95 : 0.65);
    return [...this.jugadores.values()].some((q) => !q.muerto && en(q)) || this.zombis.some((z) => z.estado !== 'muerto' && en(z));
  }
  /** Un zombi trabado contra una puerta cerrada la golpea hasta romperla. */
  golpearPuerta(z: Zombi) {
    const p = this.ciudad.puertasCerca(z.x, z.z, 1.5).find((q) => this.ciudad.estadoPuerta(q.id) === CERRADA);
    if (!p) return false;
    const falta = (this.aguantan.get(p.id) ?? (p.calle ? AGUANTA_CALLE : AGUANTA_ADENTRO)) - entre(this.r, 8, 14) * this.sistemas.aberturas.firmeza(p.id);
    z.r = Math.atan2(p.x - z.x, p.z - z.z); z.estado = 'morder'; z.t = 0; z.mordio = true; z.alerta = MEMORIA;   // el mismo manotazo, pero a la puerta; mientras golpea no se olvida
    if (falta > 0) { this.aguantan.set(p.id, falta); this.sucesos.push({ s: 'puerta', x: p.x, z: p.z, que: 'golpe' }); return true; }
    this.aguantan.delete(p.id);
    this.tapias.delete(p.id);
    this.sistemas.aberturas.rota(p.id);
    this.ciudad.ponerPuerta(p.id, ROTA);
    this.sucesos.push({ s: 'puerta', x: p.x, z: p.z, que: 'rompe' });
    for (const j of this.jugadores.values()) if (lejania(j, p) < 14) this.avisar(j, 'Rompieron una puerta', 'mal');
    return true;
  }
  contenedor(id: number) { return this.sueltos.get(id) ?? this.ciudad.saqueables[id]; }
  cosasDe(id: number) { return this.sueltos.get(id)?.cosas ?? this.contenidos.get(id) ?? []; }
  tomarTodo(j: Jugador, id: number) {
    let quedo = false;
    for (const c of [...this.cosasDe(id)]) for (let n = c.n; n > 0; n--) if (!this.tomar(j, id, c.o, true)) { quedo = true; break; }
    if (quedo) this.avisar(j, 'No te entra todo: dejá algo de la mochila', 'mal');
  }
  tomar(j: Jugador, id: number, o: IdObjeto, callado = false) {
    const l = this.cosasDe(id), c = l.find((q) => q.o === o); if (!c) return false;
    if (pesoDe(j.mochila) + objeto(o).peso > capacidad(j)) { if (!callado) this.avisar(j, 'No te entra más peso en la mochila', 'mal'); return false; }
    const arma = objeto(o).arma, uso = c.uso ?? arma?.golpes;
    if (esUnica(c)) l.splice(l.indexOf(c), 1); else restarCosa(l, o);
    sumarCosa(j.mochila, esUnica(c) ? { ...c, n: 1, uso } : { o, n: 1 });
    const enMano = j.mochila[j.arma];
    if (arma && !(enMano && objeto(enMano.o).fuego) && arma.dano > ((enMano && objeto(enMano.o).arma) || PUNOS).dano) {
      j.arma = j.mochila.length - 1;
      this.avisar(j, `Empuñás: ${objeto(o).nombre}`, 'bien');
    }
    if (c.o === 'llaveauto') { this.sistemas.autos.tomadas.add(c.de!); this.avisar(j, dondeQueda(this, j, c.de!), 'bien'); }
    if (!l.length) { this.sueltos.delete(id); j.abierto = -1; }
    return true;
  }
  quitarDeMochila(j: Jugador, i: number, n = 1) {
    const c = j.mochila[i]; c.n -= n;
    if (c.n <= 0) { j.mochila.splice(i, 1); if (j.arma === i) j.arma = -1; else if (j.arma > i) j.arma--; }
  }
  dejar(j: Jugador, i: number) {
    const c = j.mochila[i]; if (!c) return;
    let b = [...this.sueltos.values()].find((q) => !q.tipo && Math.hypot(q.x - j.x, q.z - j.z) < 1.5);
    if (!b) { b = { id: this.sigSuelto++, x: j.x, z: j.z, cosas: [] }; this.sueltos.set(b.id, b); }
    sumarCosa(b.cosas, { ...c, n: 1 }); this.quitarDeMochila(j, i);
  }
  soltarBolso(j: Jugador) {
    j.mochila.push(...Object.values(j.ropa)); j.ropa = {};
    if (!j.mochila.length) return;
    const id = this.sigSuelto++; this.sueltos.set(id, { id, x: j.x, z: j.z, cosas: j.mochila }); j.mochila = []; j.arma = -1;
  }
  usar(j: Jugador, i: number) {
    const c = j.mochila[i]; if (!c) return; const o = objeto(c.o);
    if (this.sistemas.agonia.usa(j, i)) return;
    if (this.sistemas.armas.usar(j, i)) return;
    if (c.o === 'nafta' && j.auto >= 0) { this.cargarNafta(j, i); return; }
    if (o.arma) { j.arma = j.arma === i ? -1 : i; return; }
    if (o.ropa) { this.vestir(j, i); return; }
    if (c.o === 'llavecasa') { this.avisar(j, 'Es la llave de una casa: sirve para abrirla y cerrarla desde afuera'); return; }
    if (c.o === 'llaveauto') { this.avisar(j, dondeQueda(this, j, c.de!)); return; }
    if (o.desinfecta || o.pastilla) { this.medicar(j, i); return; }
    if (!(o.come || o.toma || o.cura || o.venda)) { this.avisar(j, c.o === 'nafta' ? 'Bidón de nafta: cargalo en un auto o guardalo para una misión' : COMIDAS.some((k) => k.pide.includes(c.o)) ? `${o.nombre}: cocinalo en una hornalla` : `${o.nombre}: te sirve para fabricar, arreglar o una misión`); return; }
    const m = (v: number, s = 0) => Math.max(0, Math.min(100, v + s));
    j.hambre = m(j.hambre, o.come); j.sed = m(j.sed, o.toma); j.vida = m(j.vida, o.cura && o.cura * (1 + 0.15 * j.saber.niveles.curar)); j.aguante = m(j.aguante, o.aguante);
    if ((o.come ?? 0) > 0 && this.sistemas.cuerpos.nausea(j)) { j.hambre = m(j.hambre, -o.come! * 0.6); j.vida = Math.max(1, j.vida - 4); this.avisar(j, 'Con este olor a podrido la comida te cayó mal', 'mal'); }
    if (o.venda) { if (j.sangra) this.ganar(j, DA.curar); j.sangra = false; tratar(j.salud, 'tapada', j.saber.niveles.curar); }
    this.avisar(j, `${o.cura || o.venda ? 'Te curaste' : (o.toma ?? 0) > (o.come ?? 0) ? 'Tomaste' : 'Comiste'}: ${o.nombre}`, 'bien');
    const vacia = c.o === 'agua';   // después de quitar, el lugar puede ser de otra cosa
    this.quitarDeMochila(j, i);
    if (vacia) this.darle(j, 'botella');
  }
  /** Un solo botón para comer, tomar o curarse: elige lo que conviene. */
  usarRapido(j: Jugador, que: Necesidad) {
    if (que === 'cura' && !j.sangra && j.agonia === undefined) {
      const i = j.mochila.findIndex((c) => (objeto(c.o).desinfecta && sinTratar(j.salud, 'limpia')) || (objeto(c.o).pastilla && sinTratar(j.salud, 'pastilla')));
      if (i >= 0) { this.medicar(j, i); return; }
    }
    const falta = 100 - { come: j.hambre, toma: j.sed, cura: j.vida }[que];
    if (falta < 5 && !(que === 'cura' && j.sangra)) { this.avisar(j, SOBRA[que]); return; }
    const i = conviene(j.mochila, que, falta);
    if (i < 0) this.avisar(j, FALTA[que], 'mal'); else this.usar(j, i);
  }
  cambiarArma(j: Jugador) {
    const armas = j.mochila.flatMap((c, i) => (objeto(c.o).arma ? [i] : []));
    if (!armas.length) { this.avisar(j, 'No tenés otra arma'); return; }
    j.arma = armas[(armas.indexOf(j.arma) + 1) % armas.length];
  }
  // ---------- ropa, remedios, fabricar y aprender
  vestir(j: Jugador, i: number) {
    const c = j.mochila[i], parte = objeto(c.o).ropa!.parte, antes = j.ropa[parte];
    this.quitarDeMochila(j, i);
    j.ropa[parte] = c;
    if (antes) j.mochila.push(antes);
    this.avisar(j, `Te pusiste: ${objeto(c.o).nombre}`, 'bien');
  }
  desvestir(j: Jugador, parte: Parte) {
    const c = j.ropa[parte];
    if (!c) return;
    delete j.ropa[parte];
    j.mochila.push(c);
    // sin la mochila capaz no entra todo: lo que sobra va al piso
    while (pesoDe(j.mochila) > capacidad(j) && j.mochila.length) this.dejar(j, j.mochila.length - 1);
  }
  medicar(j: Jugador, i: number) {
    const o = objeto(j.mochila[i].o), con = o.pastilla ? 'pastilla' : 'limpia';
    if (!sinTratar(j.salud, con) && !(o.pastilla && j.salud.infectado && !j.salud.alivio)) { this.avisar(j, 'No tenés ningún rasguño para tratar con eso'); return; }
    const sirvio = tratar(j.salud, con, j.saber.niveles.curar);
    this.quitarDeMochila(j, i);
    if (sirvio) this.ganar(j, DA.curar);
    this.avisar(j, sirvio ? 'Bajaste el riesgo de infección' : 'Te baja un poco la fiebre, pero no te cura', sirvio ? 'bien' : undefined);
  }
  fabricar(j: Jugador, id: string) {
    const q = RECETAS.find((k) => k.id === id);
    if (!q || j.auto >= 0) return;
    if (q.obra === 'tapiar' && this.sistemas.aberturas.tapiarCerca(j)) return;
    const f = falta(q, j.mochila);
    if (f.length) { this.avisar(j, `Te falta: ${f.join(', ')}`, 'mal'); return; }
    const puerta = () => {
      const l = this.ciudad.puertasCerca(j.x, j.z, 2.4).filter((p) => this.ciudad.estadoPuerta(p.id) === (q.obra === 'tapiar' ? CERRADA : ROTA) && (this.tapias.get(p.id) ?? 0) < 3);
      return l.sort((a, b) => Math.hypot(a.x - j.x, a.z - j.z) - Math.hypot(b.x - j.x, b.z - j.z)).find((p) => q.obra === 'tapiar' || !this.enElVano(p));
    };
    if (q.obra && !puerta()) { this.avisar(j, q.obra === 'tapiar' ? 'Parate al lado de una ventana o de una puerta cerrada' : 'Parate al lado de una puerta rota, sin nadie en el medio', 'mal'); return; }
    this.hacer(j, q.nombre.replace(/ \(.*/, ''), q.segundos * (1 - 0.1 * j.saber.niveles.construir), () => {
      const p = q.obra ? puerta() : undefined;
      if (falta(q, j.mochila).length || (q.obra && !p)) return;
      for (const c of q.pide) for (let n = 0; n < c.n; n++) this.gastar(j, c.o);
      if (q.da) for (let n = 0; n < q.da.n; n++) this.darle(j, q.da.o);
      if (p) {
        const fuerza = 220 * (1 + 0.2 * j.saber.niveles.construir);
        if (q.obra === 'tapiar') { this.aguantan.set(p.id, (this.aguantan.get(p.id) ?? (p.calle ? AGUANTA_CALLE : AGUANTA_ADENTRO)) + fuerza); this.tapias.set(p.id, (this.tapias.get(p.id) ?? 0) + 1); }
        else this.ciudad.ponerPuerta(p.id, CERRADA);
        this.sucesos.push({ s: 'puerta', x: p.x, z: p.z, que: 'cierra' });
        this.ruido(p.x, p.z, RUIDO.martillar);
      }
      this.avisar(j, `Listo: ${q.nombre.replace(/ \(.*/, '')}`, 'bien');
      this.ganar(j, q.obra ? DA.tapiar : DA.fabricar);
    });
  }
  /** Empieza algo que lleva tiempo. */
  hacer(j: Jugador, nombre: string, segundos: number, fin: () => void) {
    j.saqueo = null;
    j.abierto = -1;
    j.tarea = { nombre, falta: segundos, total: segundos, fin };
  }
  ganar(j: Jugador, exp: number) {
    if (aprender(j.saber, exp)) this.avisar(j, 'Ganaste un punto: gastalo en Mochila › Habilidades', 'bien');
  }
  gastar(j: Jugador, o: IdObjeto) {
    // si hay dos iguales, se gasta la que no está en la mano
    let i = j.mochila.findIndex((c, k) => c.o === o && k !== j.arma);
    if (i < 0) i = j.mochila.findIndex((c) => c.o === o);
    if (i >= 0) this.quitarDeMochila(j, i);
  }
  azar = () => this.r();
  suceder(s: Suceso) { this.sucesos.push(s); }
  /** Un auto cerrado no se revisa: hay que abrirlo primero. */
  bajoLlave(j: Jugador, id: number) {
    if (this.sistemas.armas.cerrado(j, id)) return true;
    const s = this.sueltos.has(id) ? undefined : this.ciudad.saqueables[id];
    if (s?.tipo !== 'auto') return false;
    const e = this.ciudad.autos.map((q) => this.autos.get(q.id) ?? q).find((q) => Math.hypot(q.x - s.x, q.z - s.z) < 3.6);
    if (!e || !this.auto(e.id)!.cerrado) return false;
    this.avisar(j, 'Está cerrado con llave: mirá cómo abrirlo', 'mal');
    return true;
  }
  avisar(j: Jugador, texto: string, clase?: 'bien' | 'mal') { this.sucesos.push({ s: 'aviso', texto, para: j.id, clase }); }

  /** Hace lugar: no lastima, pero los tira para atrás y corta el mordisco. */
  empujar(j: Jugador) {
    if (j.pausaGolpe > 0 || j.auto >= 0) return;
    if (j.aguante < 8) { this.avisar(j, 'Estás sin aire', 'mal'); return; }
    j.pausaGolpe = 0.55; j.aguante -= 8 * (1 - 0.1 * j.saber.niveles.fisico); j.saqueo = j.tarea = null; j.abierto = -1;
    const fuerza = j.saber.niveles.fuerza;
    this.sucesos.push({ s: 'golpe', id: j.id });
    for (const z of this.zombis) {
      const dx = z.x - j.x, dz = z.z - j.z, d = Math.hypot(dx, dz) || 1;
      if (z.estado === 'muerto' || d > 1.9 || !this.ciudad.alcanza(j.x, j.z, z.x, z.z) || Math.abs(angulo(Math.atan2(dx, dz) - j.r)) > 1.25) continue;
      z.empuje = { x: (dx / d) * (9 + fuerza * 0.6), z: (dz / d) * (9 + fuerza * 0.6) };
      z.pausa = 1.2; if (z.estado !== 'caido') z.estado = 'quieto'; if (this.r() < 0.4 + 0.08 * fuerza) this.tirar(z);
      z.blanco = j.id; z.alerta = MEMORIA;
      this.sucesos.push({ s: 'empujon', id: z.id, r: j.r });
    }
  }
  /** Lo manda al piso un rato: ahí no muerde, y se lo puede pisar. */
  tirar(z: Zombi) {
    if (z.estado === 'muerto' || z.estado === 'caido') return;
    z.estado = 'caido';
    z.t = 0;
    z.piso = entre(this.r, 2.2, 3.8);
    this.sucesos.push({ s: 'cae', x: z.x, z: z.z });
  }
  // ---------- autos
  /** El auto, con su estado. Hasta que alguien lo toca, está como lo dejó la ciudad. */
  auto(id: number): AutoUsado | undefined {
    const e = this.ciudad.autos[id];
    if (!e) return undefined;
    let a = this.autos.get(id);
    if (!a) this.autos.set(id, (a = { id, x: e.x, z: e.z, r: e.r, vel: 0, nafta: e.nafta, quien: null, tocados: new Map(), antes: { x: e.x, z: e.z }, ...comoEsta(id) }));
    return a;
  }
  alcanzaAuto(j: Jugador, id: number) {
    const e = this.ciudad.autos[id];
    if (!e) return false;
    const a = this.autos.get(id) ?? e;
    return j.auto === id || (j.auto < 0 && hastaElAuto(a, AUTOS[e.modelo], j.x, j.z) <= ALCANCE_AUTO + 0.5 && this.ciudad.alcanza(j.x, j.z, a.x, a.z));
  }
  anda(a: AutoUsado) {
    const j = a.quien ? this.jugadores.get(a.quien) : undefined;
    return !queFalta(a, a.nafta, !!j && tieneLlave(j.mochila, a.id));
  }
  subir(j: Jugador, id: number) {
    const e = this.ciudad.autos[id];
    if (!e || j.auto >= 0) return;
    if (!this.alcanzaAuto(j, id)) return;
    const a = this.auto(id)!;
    if (a.quien) { this.avisar(j, 'Ese auto ya tiene quien lo maneje'); return; }
    if (a.cerrado) {
      if (!tieneLlave(j.mochila, id)) { this.avisar(j, 'Está cerrado con llave', 'mal'); return; }
      a.cerrado = false;
      a.alarma = 0;
    }
    a.quien = j.id;
    j.tarea = null;
    a.vel = 0;
    a.antes = { x: a.x, z: a.z };
    this.ciudad.sacarAuto(id);
    Object.assign(j, { auto: id, x: a.x, z: a.z, r: a.r, anim: 'manejar', saqueo: null, abierto: -1 });
    this.sucesos.push({ s: 'puertaAuto', x: a.x, z: a.z });
    const no = queFalta(a, a.nafta, tieneLlave(j.mochila, id));
    if (no) this.avisar(j, no, 'mal'); else darArranque(this, a);
  }
  bajarDelAuto(id: string) { const j = this.jugadores.get(id); if (j) this.bajar(j); }
  /** El auto en el que está, manejando o de acompañante. */
  autoDe(j: Jugador) { return this.autos.get(j.va ?? j.auto); }
  bajar(j: Jugador) {
    const a = this.autoDe(j), maneja = j.va === undefined;
    j.auto = -1;
    j.va = undefined;
    j.tarea = null;
    if (!a) return;
    j.anim = 'quieto';
    if (maneja) {
      a.quien = null;
      a.vel = 0;
      a.cerrado = false;
      apagar(this, a);
    }
    const m = AUTOS[this.ciudad.autos[a.id].modelo], s = Math.sin(a.r), c = Math.cos(a.r);
    if (maneja) this.ciudad.dejarAuto(a.id, a.x, a.z, a.r);
    // primero por la puerta del que maneja, si no por la otra, y si no por donde se pueda
    const libre = (maneja ? [-1, 1] : [1, -1]).flatMap((lado) => [0.3, 0, -0.8].map((k) => ({ x: a.x + c * lado * (m.ancho / 2 + 0.75) + s * k, z: a.z - s * lado * (m.ancho / 2 + 0.75) + c * k })))
      .find((p) => this.ciudad.entra(p.x, p.z) && (this.ciudad.en(p.x, p.z) & (LLEGA | DENTRO)) === LLEGA);
    const p = libre ?? this.ciudad.libreCerca(a.x, a.z);
    j.x = p.x;
    j.z = p.z;
    if (!maneja) this.llevar(j, p.x, p.z);
    // nadie queda trabado abajo del auto
    for (const z of this.zombis) if (z.estado !== 'muerto' && !this.ciudad.entra(z.x, z.z)) Object.assign(z, this.ciudad.libreCerca(z.x, z.z));
    this.sucesos.push({ s: 'puertaAuto', x: a.x, z: a.z });
  }
  chocar(j: Jugador, f: number) {
    if (j.auto < 0 || !finito(f) || j.pausaGolpe > 0) return;
    j.pausaGolpe = 0.5;
    const fuerza = Math.max(0, Math.min(VEL_AUTO, f));
    this.sucesos.push({ s: 'choque', id: j.id, x: j.x, z: j.z, f: fuerza });
    this.ruido(j.x, j.z, ruidoDeChoque(fuerza));
    const a = this.autos.get(j.auto)!, vivo = a.motor > FUNDIDO, q = romper(a, fuerza, a.vel >= 0, this.r);
    if (q.pincho >= 0) { this.sucesos.push({ s: 'pinchazo', x: a.x, z: a.z }); this.avisar(j, 'Reventó una rueda', 'mal'); }
    if (vivo && a.motor <= FUNDIDO) this.avisar(j, 'El motor no va más: hay que arreglarlo', 'mal');
    else if (q.motor > 8) this.avisar(j, `Se golpeó el motor: queda al ${Math.round(a.motor)}%`, 'mal');
    if (fuerza > 9 && a.prendido && this.r() < 0.4) { apagar(this, a); this.avisar(j, 'Se te paró el motor', 'mal'); }
    if (fuerza > GOLPE_FUERTE) for (const q of [j, ...this.sistemas.autos.pasajeros(a.id)]) q.vida -= (fuerza - GOLPE_FUERTE) * 3;
    if (fuerza > 11 && !j.sangra) { j.sangra = true; this.avisar(j, 'Te cortaste en el choque: estás sangrando', 'mal'); }
  }
  cargarNafta(j: Jugador, i: number) {
    const a = this.autos.get(j.auto)!;
    if (a.nafta > 100 - BIDON / 3) { this.avisar(j, 'El tanque ya está casi lleno'); return; }
    a.nafta = Math.min(100, a.nafta + BIDON);
    this.quitarDeMochila(j, i);
    this.darle(j, 'bidonvacio');
    this.avisar(j, `Cargaste nafta: ${Math.round(a.nafta)}%`, 'bien');
  }
  pasoAuto(a: AutoUsado, dt: number) {
    for (const [id, t] of a.tocados) if (t > dt) a.tocados.set(id, t - dt); else a.tocados.delete(id);
    if (a.alarma > 0) {
      const antes = a.alarma;
      a.alarma = Math.max(0, a.alarma - dt);
      if (Math.floor(antes / 1.2) !== Math.floor(a.alarma / 1.2)) { this.sucesos.push({ s: 'alarma', x: a.x, z: a.z }); this.ruido(a.x, a.z, RUIDO.alarma, null); }
    }
    if (a.arranca && (a.arranca -= dt) <= 0) prender(this, a);
    if (a.prendido) {
      if (a.motor <= FUNDIDO || a.nafta <= 0) apagar(this, a);
      else if (a.bateria === MUERTA && this.r() < dt / 40) a.bateria = CARGADA;   // andando se carga
      if (Math.floor(this.segundos) !== Math.floor(this.segundos - dt)) this.ruido(a.x, a.z, ruidoDeMotor(a.vel), this.jugadores.get(a.quien ?? '') ?? null);
      a.nafta = Math.max(0, a.nafta - dt * 0.01);
    }
    const j = a.quien ? this.jugadores.get(a.quien) : undefined;
    if (!j) return;
    const m = AUTOS[this.ciudad.autos[a.id].modelo], dx = a.x - a.antes.x, dz = a.z - a.antes.z, andado = Math.hypot(dx, dz);
    const sentido = dx * Math.sin(a.r) + dz * Math.cos(a.r) < 0 ? -1 : 1;
    a.vel += (sentido * Math.min(VEL_AUTO, andado / dt) - a.vel) * Math.min(1, dt * 7);
    a.antes = { x: a.x, z: a.z };
    desgastar(this, j, a, andado, false);
    if (a.nafta > 0) {
      a.nafta = Math.max(0, a.nafta - andado * NAFTA_POR_METRO);
      if (a.nafta <= 0) this.avisar(j, 'Te quedaste sin nafta', 'mal');
    }
    const fuerza = Math.abs(a.vel);
    for (const z of this.zombis) {
      if (z.estado === 'muerto' || Math.hypot(z.x - a.x, z.z - a.z) > 3.2 || hastaElAuto(a, m, z.x, z.z) > 0.32) continue;
      const p = desdeElAuto(a, z.x, z.z), lado = p.costado < 0 ? -1 : 1, s = Math.sin(a.r), c = Math.cos(a.r);
      if (fuerza > 2.5 && !a.tocados.has(z.id)) {
        a.tocados.set(z.id, 0.7);
        z.vida -= fuerza * 10;
        z.empuje = { x: s * a.vel * 1.1 + c * lado * 2.5, z: c * a.vel * 1.1 - s * lado * 2.5 };
        z.pausa = 1.2;
        this.tirar(z);
        z.blanco = j.id;
        a.motor = Math.max(0, a.motor - fuerza * 0.12);
        a.chapa = Math.min(100, a.chapa + 2);
        desgastar(this, j, a, 0, true);
        this.sucesos.push({ s: 'sangre', x: z.x, z: z.z, r: a.r, fuerte: z.vida <= 0, id: z.id, queda: redondo(Math.max(0, z.vida / z.vidaMax)), sorpresa: false, de: j.id }, { s: 'atropello', id: j.id, x: z.x, z: z.z });
        if (z.vida <= 0) this.morir(z, j);
      } else {
        // despacio, la chapa lo corre: por el costado o por la punta, lo que quede más cerca
        const porLado = m.ancho / 2 + 0.34 - Math.abs(p.costado), porPunta = m.largo / 2 + 0.34 - Math.abs(p.adelante), punta = p.adelante < 0 ? -1 : 1;
        if (porLado < porPunta) this.ciudad.mover(z, c * lado * porLado, -s * lado * porLado);
        else this.ciudad.mover(z, s * punta * porPunta, c * punta * porPunta);
      }
    }
  }
  /** A cuánto está un zombi de poder morder. Al que va en auto lo alcanza por la ventanilla. */
  aMano(z: Zombi, j: Jugador) {
    const a = this.autoDe(j);
    return a ? hastaElAuto(a, AUTOS[this.ciudad.autos[a.id].modelo], z.x, z.z) + 0.7 : Math.hypot(j.x - z.x, j.z - z.z);
  }

  golpear(j: Jugador) {
    if (this.sistemas.armas.disparar(j)) return;
    if (j.pausaGolpe > 0) return;
    const c = j.mochila[j.arma], a = (c && objeto(c.o).arma) || PUNOS;
    if (j.aguante < a.cansa) { this.avisar(j, 'Estás sin aire', 'mal'); return; }
    const { pelea, fisico } = j.saber.niveles;
    j.pausaGolpe = 0.65; j.aguante -= a.cansa * (1 - 0.1 * fisico); j.saqueo = j.tarea = null; j.abierto = -1;
    this.sucesos.push({ s: 'golpe', id: j.id }); this.ruido(j.x, j.z, RUIDO.golpe);
    const cerca = this.zombis.filter((z) => z.estado !== 'muerto' && Math.hypot(z.x - j.x, z.z - j.z) < a.alcance + 0.3 && Math.abs(angulo(Math.atan2(z.x - j.x, z.z - j.z) - j.r)) < 0.95 && this.ciudad.alcanza(j.x, j.z, z.x, z.z))
      .sort((p, q) => Math.hypot(p.x - j.x, p.z - j.z) - Math.hypot(q.x - j.x, q.z - j.z)).slice(0, 2);
    for (const z of cerca) {
      const cansado = (j.aguante < 20 ? 0.6 : 1) * (j.hambre < CASI_NADA ? 0.8 : 1), sorpresa = !z.blanco, enPiso = z.estado === 'caido'; z.vida -= (enPiso ? Math.max(32, a.dano * 1.5) : a.dano) * (1 + 0.1 * pelea) * entre(this.r, 0.85, 1.3) * cansado * (sorpresa ? 1.6 : 1);
      const d = Math.hypot(z.x - j.x, z.z - j.z) || 1, f = 3.2; z.empuje = { x: ((z.x - j.x) / d) * f, z: ((z.z - j.z) / d) * f }; z.pausa = 0.45; if (enPiso) z.empuje = { x: 0, z: 0 }; else { z.estado = 'quieto'; if (a.dano > 30 && this.r() < 0.22) this.tirar(z); }
      z.blanco = j.id; z.alerta = MEMORIA;
      this.sucesos.push({ s: 'sangre', x: z.x, z: z.z, r: j.r, fuerte: z.vida <= 0, id: z.id, queda: redondo(Math.max(0, z.vida / z.vidaMax)), sorpresa, de: j.id });
      if (z.vida <= 0) this.morir(z, j);
    }
    if (!cerca.length) this.sistemas.aberturas.golpea(j, a.dano);
    if (cerca.length && c && c.uso !== undefined && this.r() >= 0.12 * pelea && --c.uso <= 0) {
      this.avisar(j, `Se te rompió: ${objeto(c.o).nombre}`, 'mal'); this.sucesos.push({ s: 'rompe', id: j.id });
      this.quitarDeMochila(j, j.arma); j.arma = j.mochila.findIndex((q) => objeto(q.o).arma);
    }
  }
  morir(z: Zombi, j: Jugador) {
    z.estado = 'muerto'; z.t = 0; j.matados++;
    for (const [, s] of this.listaSistemas) s.muere?.(z, j);
    this.ganar(j, j.auto >= 0 ? DA.atropellar : DA.matar);
    const cosas = encimaDe(z.modelo, z.id, this.r), deAuto = this.sistemas.autos.llavesDe(z);
    cosas.push(...deAuto);
    if (deAuto.length) z.t = -3000;   // el dueño de un auto espera ahí con sus llaves
    if (cosas.length) { z.cuerpo = this.sigSuelto++; this.sueltos.set(z.cuerpo, { id: z.cuerpo, x: z.x, z: z.z, cosas, tipo: 'cuerpo' }); }
    this.sucesos.push({ s: 'muerte', id: z.id, x: z.x, z: z.z });
    for (const m of this.activas()) {
      const p = MISIONES.find((q) => q.id === m.id)!.pasos[m.paso];
      if (p.tipo === 'matar' && (!p.lugar || this.enLugar(z, p.lugar, p.radio ?? 40))) m.cuenta++;
    }
  }
  revivir(j: Jugador) {
    Object.assign(j, this.puntoDeSalida(j.salida), { vida: 100, hambre: 70, sed: 70, aguante: 100, sangra: false, muerto: false, abierto: -1, saqueo: null, anim: 'quieto', arma: -1, mochila: [], ...nuevoCuerpo() });
    j.llevado = undefined;
    for (const [, s] of this.listaSistemas) s.nace?.(j);
    this.sucesos.push({ s: 'aviso', texto: `${j.nombre} vuelve a empezar` });
  }
  /**
   * Algo sonó. `radio`: a cuántos metros se oye en la calle sin nada en el medio (ver RUIDO en ruidos.ts); las paredes,
   * las puertas cerradas y la lluvia lo tapan. `de`: quién lo hizo, para mostrarle cuánto ruido hace (null: nadie).
   */
  ruido(x: number, z: number, radio: number, de?: Jugador | null) {
    const quien = de === undefined ? [...this.jugadores.values()].find((j) => !j.muerto && Math.hypot(j.x - x, j.z - z) < 2.6) : de;
    if (quien) this.sistemas.poblacion.sono(quien, radio);
    this.sistemas.poblacion.oyeron(x, z, radio);
    const llega = radio * alcanceDelRuido(this.dia, this.hora);
    let suena: ReturnType<typeof desdeAca> | null = null;
    const cuanto = (bx: number, bz: number) => Math.abs(bx - x) > llega || Math.abs(bz - z) > llega ? 0 : Math.max(0, 1 - (suena ??= desdeAca(this.ciudad, x, z))(bx, bz, llega) / llega);
    for (const [, s] of this.listaSistemas) s.ruido?.(x, z, radio, cuanto);
    for (const q of this.zombis) {
      if (q.estado === 'muerto' || q.blanco) continue;
      const fuerza = cuanto(q.x, q.z);
      // uno más flojo que el que ya le llamó la atención no lo distrae
      if (!(fuerza > 0) || (q.oye && q.oye.fuerza > fuerza + 0.1)) continue;
      const donde = dondeSono(q.x, q.z, x, z, fuerza, this.r), yendo = !!q.oye && q.oye.mira <= 0;
      if (yendo) q.destino = { ...donde };   // ya venía: corrige el rumbo sin frenar
      q.oye = { ...donde, fuerza, mira: yendo ? 0 : q.oye?.mira ?? entre(this.r, ...ATENTO), bordea: q.oye?.bordea };
    }
  }

  // ---------- el tiempo
  paso(dt: number) {
    const antes = this.hora; this.hora += dt / SEGUNDOS_POR_HORA;
    if (this.hora >= 24) { this.hora -= 24; this.dia++; }
    const amanecio = antes < 7 && this.hora >= 7;
    for (const j of this.jugadores.values()) if (!j.muerto) this.pasoJugador(j, dt);
    for (const a of this.autos.values()) this.pasoAuto(a, dt);
    for (const [, s] of this.listaSistemas) s.paso?.(dt);
    this.poblar(dt);
    for (const z of this.zombis) this.pasoZombi(z, dt);
    this.separar();
    for (let i = this.zombis.length - 1; i >= 0; i--) if (this.zombis[i].estado === 'muerto' && this.zombis[i].t > 180 && !this.sistemas.cuerpos.queda(this.zombis[i])) this.sacarZombi(i);
    this.juntarCuerpos();
    this.pasoMisiones(dt, amanecio);
  }
  /** Con muchos cuerpos en el piso se van primero los más lejanos y viejos, menos el que alguien está revisando: cada uno pesa como un zombi parado. */
  juntarCuerpos() {
    const cuerpos = this.zombis.filter((z) => z.estado === 'muerto');
    if (cuerpos.length <= CUERPOS) return;
    const revisan = new Set([...this.jugadores.values()].flatMap((j) => [j.abierto, j.saqueo?.id ?? -1]).filter((id) => id >= 0)), llevan = new Set(this.sistemas.cuerpos.carga.values());
    const lejos = (z: Zombi) => Math.min(...[...this.jugadores.values()].map((j) => lejania(j, z))) + z.t * 0.1;
    const sobran = cuerpos.filter((z) => !revisan.has(z.cuerpo) && !llevan.has(z.id)).sort((a, b) => lejos(b) - lejos(a));
    for (const z of sobran.slice(0, cuerpos.length - CUERPOS)) this.sacarZombi(this.zombis.indexOf(z));
  }
  sacarZombi(i: number) {
    const [z] = this.zombis.splice(i, 1);
    this.sistemas.cuerpos.sale(z);
    this.sueltos.delete(z.cuerpo);
  }
  pasoJugador(j: Jugador, dt: number) {
    j.pausaGolpe = Math.max(0, j.pausaGolpe - dt); j.vistoEn = Math.max(0, j.vistoEn - dt);
    const corre = j.anim === 'correr', hambre = j.hambre, sed = j.sed;
    j.gracia = Math.max(0, (j.gracia ?? 0) - dt);
    if (j.llevado && (j.llevado.falta -= dt) <= 0) j.llevado = undefined;
    j.hambre = Math.max(0, j.hambre - dt * (corre ? 0.17 : 0.1)); j.sed = Math.max(0, j.sed - dt * (corre ? 0.24 : 0.13));
    const fisico = 0.1 * j.saber.niveles.fisico, mal = j.salud.fiebre > 35 ? 1.35 : 1;
    j.aguante = Math.max(0, Math.min(100, j.aguante + dt * (corre ? -7 * (1 - fisico) * mal : ((j.anim === 'caminar' ? 7 : 12) * (1 + fisico)) / mal) * (corre || j.sed > 15 ? 1 : 0.5)));
    for (const a of pasoSalud(j.salud, dt, this.r)) this.avisar(j, a.texto, a.clase);
    for (const texto of [avisoDe('come', hambre, j.hambre), avisoDe('toma', sed, j.sed)]) if (texto) this.avisar(j, texto, 'mal');
    let cambio = 0;
    if (j.sangra) cambio -= 0.8;
    if (j.hambre <= 0) cambio -= 0.6;
    if (j.sed <= 0) cambio -= 0.9;
    if (!cambio && j.hambre > 45 && j.sed > 45 && j.salud.fiebre < 50 && !this.sistemas.cuerpos.nausea(j)) cambio = 0.35;
    j.vida = Math.min(100, j.vida + cambio * dt);
    if (j.anim !== 'quieto' && j.auto < 0 && (j.pisada -= dt) <= 0) { j.pisada = 0.5; this.ruido(j.x, j.z, corre ? RUIDO.correr : RUIDO.paso, j); }
    if (j.tarea && (j.tarea.falta -= dt) <= 0) {
      const { fin } = j.tarea;
      j.tarea = null;
      fin();
    }
    if (j.saqueo && (j.saqueo.falta -= dt) <= 0) this.sistemas.vida.encontrar(j);
    if (j.vida <= 0 || j.salud.fiebre >= 100) this.caer(j);
  }
  /** Se quedó sin vida: primero agoniza, y si nadie lo salva, muere. */
  caer(j: Jugador) {
    if (this.sistemas.agonia.entra(j)) return;
    this.bajar(j);
    for (const [, s] of this.listaSistemas) s.cae?.(j);
    const infectado = j.salud.infectado;
    j.vida = 0; j.muerto = true; j.anim = 'quieto'; j.saqueo = null; j.abierto = -1; this.soltarBolso(j);
    this.sucesos.push({ s: 'aviso', texto: infectado ? `${j.nombre} murió infectado… y se levanta` : `${j.nombre} no aguantó`, clase: 'mal' });
    if (infectado) {
      const z = this.crearZombi(j.x, j.z);
      z.modelo = j.modelo;
      this.tirar(z);
    }
  }

  /** Cuántos y dónde: src/reglas/sistemas/poblacion.ts. */
  poblar(dt: number) { this.sistemas.poblacion.poblar(dt); }
  crearZombi(x: number, z: number, osc = 0): Zombi {
    const corre = this.r() < 0.05 + 0.13 * osc;
    const modelo = Math.floor(this.r() * MODELOS_ZOMBI.length), r = this.r() * 6.28, vida = entre(this.r, 45, 95);
    const q: Zombi = { id: this.sigZombi++, modelo, x, z, r, vida, vidaMax: vida, alerta: 0, busca: 0, estado: 'quieto', corre, vel: corre ? entre(this.r, 3, 3.7) : entre(this.r, 0.95, 1.55), blanco: null, destino: null, pausa: entre(this.r, 0, 4), mordio: false, t: 0, empuje: { x: 0, z: 0 }, rodeo: 0, piso: 0, cuerpo: -1 };
    this.zombis.push(q); return q;
  }
  /** ¿Lo ve? Bien de frente y cerca, enseguida; de lejos o de costado tarda en darse cuenta. */
  percibe(z: Zombi, j: Jugador) {
    const d = Math.hypot(j.x - z.x, j.z - z.z), osc = oscuridad(this.hora), k = clima(this.dia, this.hora);
    // de noche, casi nada; pero una linterna prendida se ve de lejos
    let vista = VISTA.dia + ((j.luz ? VISTA.linterna : VISTA.noche) - VISTA.dia) * osc;
    vista *= (1 - 0.3 * Math.max(k.lluvia, k.niebla)) * (j.anim === 'quieto' ? 0.65 : j.anim === 'correr' ? 1.15 : 1);
    if (d > vista) return false;
    const costado = Math.abs(angulo(Math.atan2(j.x - z.x, j.z - z.z) - z.r));
    if (d > VISTA.pegado && costado > VISTA.angulo) return false;
    if (!this.ciudad.seVe(z.x, z.z, j.x, j.z)) return false;
    return this.r() < 1.25 - d / vista - (costado > VISTA.angulo / 2 ? 0.3 : 0);
  }
  pasoZombi(z: Zombi, dt: number) {
    z.t += dt; if (z.estado === 'muerto' || this.sistemas.aberturas.cruza(z, dt)) return;
    if (z.empuje.x || z.empuje.z) {
      this.ciudad.mover(z, z.empuje.x * dt, z.empuje.z * dt); const f = Math.max(0, 1 - dt * 7); z.empuje.x *= f; z.empuje.z *= f;
      if (Math.hypot(z.empuje.x, z.empuje.z) < 0.1) z.empuje = { x: 0, z: 0 };
    }
    if (z.estado === 'caido' || z.estado === 'levanta') {
      if (z.estado === 'caido' && z.t > z.piso) { z.estado = 'levanta'; z.t = 0; }
      else if (z.estado === 'levanta' && z.t > 1) { z.estado = 'quieto'; z.pausa = 0.2; }
      return;
    }
    if (z.estado === 'morder') {
      const j = z.blanco ? this.jugadores.get(z.blanco) : undefined;
      if (j && !j.muerto && mismoPiso(j, z)) z.r = Math.atan2(j.x - z.x, j.z - z.z);
      // se tira encima: caminando para atrás ya no alcanza, hay que correr, empujarlo o pegarle
      if (j && !j.muerto && !z.mordio && this.aMano(z, j) > 1) this.andar(z, j.x - z.x, j.z - z.z, z.corre ? ZARPAZO.corre : ZARPAZO.camina, dt);
      if (!z.mordio && z.t > 0.45) {
        z.mordio = true;
        if (j && !j.muerto && !j.gracia && this.aMano(z, j) < 1.45 && this.ciudad.alcanza(z.x, z.z, j.x, j.z)) {
          j.gracia = 0.6;
          if (!this.agarrar(z, j)) return;
          this.sucesos.push({ s: 'mordida', id: j.id, x: j.x, z: j.z, r: redondo(Math.atan2(z.x - j.x, z.z - j.z)) }); if (j.vida <= 0) { this.caer(j); z.blanco = null; }
        }
      }
      if (z.t > 1) { z.estado = 'quieto'; z.pausa = entre(this.r, 0.1, 0.5); }
      return;
    }
    if (z.pausa > 0) { z.pausa -= dt; if (z.empuje.x || z.blanco) { z.estado = 'quieto'; if (z.pausa > 0) return; } }
    // ¿a quién persigue?
    if ((z.id + Math.floor(z.t * PASOS_POR_SEGUNDO)) % 6 === 0) {
      let mejor: Jugador | null = null, dm = Infinity;
      const presa = z.blanco ? this.jugadores.get(z.blanco) : undefined;
      z.alerta = presa && this.ciudad.seVe(z.x, z.z, presa.x, presa.z) ? MEMORIA : Math.max(0, z.alerta - 6 / PASOS_POR_SEGUNDO);
      for (const j of this.jugadores.values()) { if (j.muerto) continue; const d = lejania(j, z); if (d < dm && (j.id === z.blanco ? d < PIERDE && (z.alerta > 0 || (d < 3.5 && mismoPiso(j, z))) : this.percibe(z, j))) { mejor = j; dm = d; } }
      if (mejor && !z.blanco && this.r() < 0.5) this.sucesos.push({ s: 'gemido', x: z.x, z: z.z });
      if (mejor && mejor.id !== z.blanco) { this.ruido(z.x, z.z, RUIDO.gemido, null); z.alerta = MEMORIA; z.busca = 0; z.oye = null; }
      if (!mejor && z.blanco) { const v = this.jugadores.get(z.blanco); if (v && !v.muerto) { z.destino = { x: v.x, z: v.z }; z.busca = BUSQUEDAS; } }
      z.blanco = mejor?.id ?? null;
    }
    if (this.sistemas.pisos.cambiaDePiso(z, dt)) return;
    const j = z.blanco ? this.jugadores.get(z.blanco) : undefined;
    if (j && !j.muerto) {
      const d = this.aMano(z, j);
      if (d < (z.rodeo > 0 ? 1.44 : 1.15) && this.ciudad.alcanza(z.x, z.z, j.x, j.z)) { z.estado = 'morder'; z.t = 0; z.mordio = false; return; }
      let [dx, dz] = rumbo(z.id, j.x - z.x, j.z - z.z);
      z.rodeo = Math.max(0, z.rodeo - dt);
      if (z.rodeo > 0 || !this.ciudad.seVe(z.x, z.z, j.x, j.z, SOLIDO)) { if ((z.id + Math.floor(z.t * PASOS_POR_SEGUNDO)) % 6 === 0 && this.sistemas.aberturas.asoma(z, j)) return; const p = this.ruta(j).hacia(z.x, z.z); if (p) [dx, dz] = p; }
      const ax = z.x, az = z.z; this.andar(z, dx, dz, z.corre ? z.vel : z.vel * APURO, dt);
      if (Math.hypot(z.x - ax, z.z - az) < 0.35 * z.vel * dt) { if (z.rodeo > 0 && (this.sistemas.aberturas.topa(z, dx, dz) || this.golpearPuerta(z))) return; z.rodeo = 1.5; }   // choca con algo: que lo rodee, y si es una puerta, que la rompa
      z.estado = z.corre ? 'correr' : 'caminar'; return;
    }
    if (z.oye) {
      if (z.oye.mira > 0) {
        z.oye.mira -= dt;
        z.r += angulo(Math.atan2(z.oye.x - z.x, z.oye.z - z.z) - z.r) * Math.min(1, dt * 4);
        z.estado = 'quieto';
        if (z.oye.mira > 0) return;
        // apenas se oyó: capaz mira nomás
        if (this.r() < 0.35 + z.oye.fuerza * 1.6) { z.destino = { x: z.oye.x, z: z.oye.z }; z.busca = z.oye.fuerza > 0.5 ? 2 : 1; z.pausa = 0; } else { z.oye = null; if (z.pausa < 100) z.pausa = entre(this.r, 1, 3); }
      } else if ((z.oye.fuerza -= dt * 0.03) <= 0) z.oye = null;   // con el rato deja de interesarle
    }
    if (z.destino) {
      const dx = z.destino.x - z.x, dz = z.destino.z - z.z;
      z.rodeo = Math.max(0, z.rodeo - dt);
      const g = z.oye && z.rodeo > 0 ? (z.oye.bordea ?? 0) : 0, co = Math.cos(g), se = Math.sin(g);
      const antes = [z.x, z.z]; this.andar(z, dx * co + dz * se, dz * co - dx * se, Math.min(z.vel, z.oye && z.oye.fuerza > 0.4 ? 2 : 1.2), dt); z.estado = 'caminar';   // si sonó fuerte, se apura
      // va para un ruido y se cruzó una pared: la bordea, y si por ahí tampoco, para el otro lado
      if (z.oye && z.oye.fuerza > 0.15 && Math.hypot(dx, dz) > 2 && Math.hypot(z.x - antes[0], z.z - antes[1]) < 0.35 * Math.min(z.vel, 1.2) * dt) {
        z.oye.bordea = z.rodeo > 0 && z.oye.bordea ? -z.oye.bordea : z.id % 2 ? 1.5 : -1.5;
        z.oye.fuerza -= 0.03;
        z.rodeo = entre(this.r, 2, 5);
        return;
      }
      if (Math.hypot(dx, dz) < 0.8 || Math.hypot(z.x - antes[0], z.z - antes[1]) < 0.1 * dt) {
        z.destino = null; z.oye = null; z.pausa = entre(this.r, 1, 6);
        if (z.busca > 0) { z.busca--; z.pausa = entre(this.r, 0.3, 1.1); z.destino = dondeBuscar(z.x, z.z, this.r); }
      }
      return;
    }
    z.estado = 'quieto';
    if (z.pausa <= 0 && this.r() < 0.4) {
      // cada tanto se arriman a otro: por eso andan de a varios
      const otro = this.zombis.find((q) => q !== z && q.estado !== 'muerto' && !q.blanco && Math.abs(q.x - z.x) < 14 && Math.abs(q.z - z.z) < 14 && Math.hypot(q.x - z.x, q.z - z.z) > 3);
      if (otro) { z.destino = { x: otro.x + entre(this.r, -2, 2), z: otro.z + entre(this.r, -2, 2) }; return; }
    }
    if (z.pausa <= 0) { const a = this.r() * 6.28, d = entre(this.r, 3, 14); z.destino = { x: z.x + Math.cos(a) * d, z: z.z + Math.sin(a) * d }; }
  }
  /** Un zombi alcanzó a alguien: golpe, rasguño o mordida. Devuelve false si lo frenó el vidrio del auto. */
  agarrar(z: Zombi, j: Jugador) {
    const a = this.autoDe(j);
    if (a && !a.vidrioRoto && !a.cerrado && Math.abs(a.vel) < 1.5 && this.r() < 0.08) { this.avisar(j, 'Te abrió la puerta: trabalas o arrancá', 'mal'); this.sucesos.push({ s: 'puertaAuto', x: a.x, z: a.z }); } else if (a && !a.vidrioRoto) {
      this.sucesos.push({ s: 'puerta', x: z.x, z: z.z, que: 'golpe' });
      if (this.r() < 0.12) { a.vidrioRoto = true; this.avisar(j, 'Rompieron el vidrio', 'mal'); this.sucesos.push({ s: 'choque', id: '', x: a.x, z: a.z, f: 3 }); }
      return false;
    }
    const encima = this.zombis.filter((q) => q.blanco === j.id && q.estado !== 'muerto' && q.estado !== 'caido' && Math.hypot(q.x - j.x, q.z - j.z) < 1.7).length;
    const espalda = Math.abs(angulo(Math.atan2(z.x - j.x, z.z - j.z) - j.r)) > 2;
    const zona = a ? 'brazos' : zonaAlAzar(this.r), prenda = queCubre(j.ropa, zona), que = zarpazo(this.r, cuida(prenda), (1 + 0.25 * Math.max(0, encima - 1)) * (espalda ? 1.5 : 1));
    j.saqueo = j.tarea = null;
    j.vida -= { golpe: entre(this.r, 3, 7), rasguno: entre(this.r, 6, 10), mordida: entre(this.r, 9, 14) }[que] * (a ? 0.6 : 1);
    if (prenda) {
      prenda.uso = (prenda.uso ?? 100) - { golpe: 2, rasguno: 9, mordida: 16 }[que];
      if (prenda.uso <= 0) { delete j.ropa[objeto(prenda.o).ropa!.parte]; this.avisar(j, `Se te rompió: ${objeto(prenda.o).nombre}`, 'mal'); }
    }
    if (que === 'golpe') return true;
    const yaEstaba = j.salud.infectado;
    lastimar(j.salud, zona, que === 'mordida');
    if (que === 'mordida') this.avisar(j, yaEstaba ? `Te mordieron ${NOMBRE_ZONA[zona]}` : `Te mordieron ${NOMBRE_ZONA[zona]}: no tiene cura, te queda menos de un día`, 'mal');
    else this.avisar(j, `Te rasguñaron ${NOMBRE_ZONA[zona]}: desinfectate o tomá antibióticos`, 'mal');
    if (que === 'mordida' || this.r() < 0.4) { if (!j.sangra) this.avisar(j, 'Estás sangrando: usá una venda', 'mal'); j.sangra = true; }
    return true;
  }
  andar(z: Zombi, dx: number, dz: number, vel: number, dt: number) {
    const d = Math.hypot(dx, dz) || 1, meta = Math.atan2(dx, dz); z.r += angulo(meta - z.r) * Math.min(1, dt * 7);
    this.ciudad.mover(z, (dx / d) * vel * dt, (dz / d) * vel * dt);
  }
  separar() {
    const l = this.zombis.filter((z) => z.estado !== 'muerto');
    for (let i = 0; i < l.length; i++) for (let k = i + 1; k < l.length; k++) {
      const a = l[i], b = l[k], dx = b.x - a.x, dz = b.z - a.z; if (Math.abs(dx) > 0.7 || Math.abs(dz) > 0.7) continue;
      const d = Math.hypot(dx, dz) || 0.01; if (d > 0.7) continue; const e = (0.7 - d) * 0.25;
      this.ciudad.mover(a, (-dx / d) * e, (-dz / d) * e); this.ciudad.mover(b, (dx / d) * e, (dz / d) * e);
    }
  }
  ruta(j: { id: string; x: number; z: number }) {
    let r = this.rutas.get(j.id);
    if (!r) this.rutas.set(j.id, (r = new Ruta(this.ciudad)));
    r.actualizar(j.x, j.z, this.dia * 24 * SEGUNDOS_POR_HORA + this.hora * SEGUNDOS_POR_HORA); return r;
  }

  // ---------- misiones
  enLugar(p: { x: number; z: number }, l: IdLugar, radio: number) { return lejania(p, this.lugares[l]) < radio; }
  activas() { return this.misiones.filter((m) => { if (m.hecha) return false; const q = MISIONES.find((k) => k.id === m.id)!.requiere; return !q || this.misiones.find((k) => k.id === q)!.hecha; }); }
  pasoMisiones(dt: number, amanecio: boolean) {
    const vivos = [...this.jugadores.values()].filter((j) => !j.muerto); if (!vivos.length) return;
    for (const m of this.activas()) {
      const def = MISIONES.find((q) => q.id === m.id)!, p = def.pasos[m.paso]; let listo = false;
      if (p.tipo === 'ir') listo = vivos.some((j) => this.enLugar(j, p.lugar, p.radio ?? 12));
      else if (p.tipo === 'juntar') { m.cuenta = Math.min(p.cantidad, vivos.reduce((s, j) => s + p.cosas.reduce((t, o) => t + cuantas(j.mochila, o), 0), 0)); listo = m.cuenta >= p.cantidad; }
      else if (p.tipo === 'entregar') {
        for (const j of vivos) if (this.enLugar(j, p.lugar, 7)) for (const o of p.cosas) while (m.cuenta < p.cantidad && cuantas(j.mochila, o) > 0) { this.quitarDeMochila(j, j.mochila.findIndex((c) => c.o === o)); m.cuenta++; this.avisar(j, `Entregaste: ${objeto(o).nombre}`, 'bien'); }
        listo = m.cuenta >= p.cantidad;
      } else if (p.tipo === 'matar') listo = m.cuenta >= p.cantidad;
      else if (p.tipo === 'aguantar') {
        if (vivos.some((j) => this.enLugar(j, p.lugar, p.radio ?? 20))) { m.cuenta += dt; if (Math.floor(m.cuenta / 6) !== Math.floor((m.cuenta - dt) / 6)) this.ruido(this.lugares[p.lugar].x, this.lugares[p.lugar].z, RUIDO.radio, null); }
        listo = m.cuenta >= p.segundos;
      } else listo = amanecio;
      if (!listo) continue;
      m.paso++; m.cuenta = 0;
      if (m.paso < def.pasos.length) { this.sucesos.push({ s: 'aviso', texto: `Listo. Ahora: ${def.pasos[m.paso].texto}`, clase: 'bien' }); continue; }
      m.hecha = true; this.sucesos.push({ s: 'mision', id: m.id });
      for (const j of vivos) for (const q of def.premio) for (let i = 0; i < q.n; i++) this.darle(j, q.o);
    }
  }
  darle(j: Jugador, o: IdObjeto) {
    const c = nueva(o, this.r);
    if (pesoDe(j.mochila) + objeto(o).peso <= capacidad(j)) { sumarCosa(j.mochila, c); return; }
    const b = [...this.sueltos.values()].find((q) => !q.tipo && Math.hypot(q.x - j.x, q.z - j.z) < 2);
    if (b) sumarCosa(b.cosas, c); else { const id = this.sigSuelto++; this.sueltos.set(id, { id, x: j.x, z: j.z, cosas: [c] }); }
  }

  // ---------- la foto que recibe cada pantalla
  sacarSucesos() { const s = this.sucesos; this.sucesos = []; return s; }
  foto(para: string, sucesos: Suceso[]): Foto {
    const j = this.jugadores.get(para), cont = j && j.abierto >= 0 ? this.contenedor(j.abierto) : undefined;
    return {
      hora: redondo(this.hora), dia: this.dia,
      jugadores: [...this.jugadores.values()].map((q) => ({ id: q.id, n: q.nombre, m: q.modelo, x: redondo(q.x), z: redondo(q.z), r: redondo(q.r), a: q.saqueo || (q.tarea && q.auto < 0) ? 'saquear' : q.anim, l: q.luz, v: Math.round(q.vida), muerto: q.muerto, arma: q.mochila[q.arma]?.o ?? null, k: q.matados, auto: q.auto, w: dePies(q.ropa, this.sistemas.sangre.enLaRopa(q)), ...(q.agonia === undefined || q.muerto ? {} : { cae: 1 as const }) })),
      autos: [...this.autos.values()].map((a) => [a.id, redondo(a.x), redondo(a.z), redondo(a.r), redondo(a.vel), a.quien ?? '', Math.ceil(a.nafta), ...empacar(a, this.anda(a))]),
      zombis: this.zombis.filter((z) => !j || lejania(z, j) < 90).map((z) => [z.id, z.modelo, redondo(z.x), redondo(z.z), redondo(z.r), ESTADOS.indexOf(z.estado)]),
      sucesos: sucesos.filter((s) => !('para' in s && s.para && s.para !== para)),
      extra: Object.fromEntries(this.listaSistemas.filter(([, s]) => s.foto).map(([n, s]) => [n, s.foto!(j)])),
      misiones: this.misiones.map((m) => ({ ...m, cuenta: Math.floor(m.cuenta) })),
      vacios: [...this.contenidos].filter(([id, c]) => !c.length && !this.sistemas.vida.resto.has(id)).map(([id]) => id),
      puertas: this.ciudad.puertasMovidas(),
      tapias: [...this.tapias],
      bolsos: [...this.sueltos.values()].map(({ id, x, z, tipo }) => ({ id, x: redondo(x), z: redondo(z), ...(tipo ? { c: 1 as const } : {}) })),
      yo: j ? {
        vida: j.vida, hambre: j.hambre, sed: j.sed, aguante: j.aguante, sangra: j.sangra, mochila: j.mochila.map((c) => ({ ...c })), arma: j.arma, saqueo: j.saqueo && { ...j.saqueo },
        abierto: cont ? { id: j.abierto, tipo: 'tipo' in cont ? (cont.tipo as string) : 'bolso', cosas: this.cosasDe(j.abierto).map((c) => ({ ...c })) } : null,
        salud: { ...j.salud, heridas: j.salud.heridas.map((h) => ({ ...h })) }, saber: { ...j.saber, niveles: { ...j.saber.niveles } }, ropa: Object.fromEntries(Object.entries(j.ropa).map(([p, c]) => [p, { ...c }])) as Puesto,
        carga: capacidad(j), tarea: j.tarea && { nombre: j.tarea.nombre, falta: j.tarea.falta, total: j.tarea.total },
        agonia: j.agonia === undefined ? -1 : Math.ceil(j.agonia), nausea: this.sistemas.cuerpos.nausea(j),
      } : null,
    };
  }
}

/** Camino más corto hasta un jugador, para que los zombis den la vuelta a las manzanas y entren por las puertas en lugar de chocar la pared. */
class Ruta {
  private static readonly N = 104; private static readonly L = 0.5;   // casilleros de medio metro: con más grandes no pasan por una puerta
  private dist = new Int16Array(Ruta.N * Ruta.N); private libre = new Int8Array(Ruta.N * Ruta.N); private x0 = 0; private z0 = 0; private cuando = -99;
  constructor(private ciudad: Ciudad) {}
  /** Las puertas cerradas cuentan como paso: hasta ahí van, y las golpean. */
  private pasa(a: number, b: number) {
    const q = b * Ruta.N + a;
    return (this.libre[q] ||= this.ciudad.entraria(this.x0 + (a + 0.5) * Ruta.L, this.z0 + (b + 0.5) * Ruta.L) ? 1 : -1) > 0;
  }
  actualizar(x: number, z: number, t: number) {
    if (Math.abs(t - this.cuando) < 0.5) return; this.cuando = t;
    const N = Ruta.N, L = Ruta.L, c = this.ciudad; this.x0 = c.x0 + (Math.floor((x - c.x0) / L) - N / 2) * L; this.z0 = c.z0 + (Math.floor((z - c.z0) / L) - N / 2) * L; this.dist.fill(-1); this.libre.fill(0);
    const olas: number[][] = [[((N / 2) * N) + N / 2]]; this.dist[olas[0][0]] = 0;
    // pasar por algo cerrado, una ventana o una valla lleva su tiempo: cuesta más que caminar (de a olas, por distancia)
    for (let n = 0; n < olas.length; n++) for (const c of olas[n] ?? []) {
      if (this.dist[c] !== n) continue;
      const i = c % N, j = (c - i) / N;
      for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) {
        const q = b * N + a;
        if (a < 0 || b < 0 || a >= N || b >= N || (this.dist[q] >= 0 && this.dist[q] <= n + 1) || !this.pasa(a, b)) continue;
        const v = n + (this.ciudad.solido(this.x0 + (a + 0.5) * L, this.z0 + (b + 0.5) * L) ? 5 : 1);
        if (this.dist[q] >= 0 && this.dist[q] <= v) continue;
        this.dist[q] = v; (olas[v] ??= []).push(q);
      }
    }
  }
  hacia(x: number, z: number): [number, number] | null {
    const N = Ruta.N, L = Ruta.L, i = Math.floor((x - this.x0) / L), j = Math.floor((z - this.z0) / L); let mejor = Infinity, r: [number, number] | null = null;
    for (let b = j - 1; b <= j + 1; b++) for (let a = i - 1; a <= i + 1; a++) {
      if (a < 0 || b < 0 || a >= N || b >= N) continue; const d = this.dist[b * N + a]; if (d < 0) continue;
      if (a !== i && b !== j && (!this.pasa(a, j) || !this.pasa(i, b))) continue;
      const v = d + (a !== i && b !== j ? 0.4 : 0); if (v < mejor) { mejor = v; r = [this.x0 + (a + 0.5) * L - x, this.z0 + (b + 0.5) * L - z]; }
    }
    return r;
  }
}
