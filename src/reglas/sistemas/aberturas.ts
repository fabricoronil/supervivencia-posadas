/**
 * Ventanas, puertas y vallas: abrir, trabar, romper, trepar, llavear y reforzar. Dónde están lo decide reglas/aberturas.ts;
 * lo que se ve y suena, vistas/aberturas.ts. Las puertas de siempre se abren y se rompen en mundo.ts, que pregunta acá.
 */
import { LIMPIA, type Valla } from '../aberturas';
import { crearAzar, entre } from '../azar';
import { DENTRO } from '../ciudad';
import { DA } from '../habilidades';
import { ABIERTA, CERRADA, dentroDe, ROTA, type Puerta, type TipoMueble, type Ventana } from '../interiores';
import type { Jugador, Mundo, Punto, Zombi } from '../mundo';
import { cuantas, type Cosa } from '../objetos';
import type { Ciudad } from '../ciudad';
import type { Pedido, Sistema } from './index';

export const TREPA_VENTANA = 1.3, TREPA_VALLA = 1, MAX_TABLAS = 3;
const VIDRIO = 26, TABLA = 220;   // lo que aguantan: un golpe de zombi saca unos 11
const PESADOS = new Set<TipoMueble>(['sofa', 'cama', 'escritorio', 'mesa', 'exhibidora', 'cajas', 'banco']);

export const tieneLlaveDe = (mochila: Cosa[], casa: number) => mochila.some((c) => c.o === 'llavecasa' && c.de === casa);
/** De qué lado está: 1 afuera, -1 adentro. */
export const ladoDe = (q: { x: number; z: number; nx: number; nz: number }, p: Punto) => ((p.x - q.x) * q.nx + (p.z - q.z) * q.nz < 0 ? -1 : 1);
/** A cuánto está de frente a una abertura. Infinity: queda muy de costado. */
export function deFrente(q: { x: number; z: number; ux: number; uz: number; nx: number; nz: number }, medio: number, p: Punto) {
  return Math.abs((p.x - q.x) * q.ux + (p.z - q.z) * q.uz) > medio ? Infinity : Math.abs((p.x - q.x) * q.nx + (p.z - q.z) * q.nz);
}
/** Dónde se cae del otro lado, o null si no hay lugar. */
export function otroLado(c: Ciudad, q: Ventana | Valla, p: Punto): Punto | null {
  const lado = ladoDe(q, p), medio = ('ancho' in q ? q.ancho : q.largo) / 2 - 0.3, s = Math.max(-medio, Math.min(medio, (p.x - q.x) * q.ux + (p.z - q.z) * q.uz));
  for (const o of [0.8, 0.95, 1.1, 1.3]) for (const l of 'ancho' in q ? [0, s] : [s, s - 0.4, s + 0.4]) {
    const a = { x: q.x - q.nx * lado * o + q.ux * l, z: q.z - q.nz * lado * o + q.uz * l };
    if (c.entra(a.x, a.z)) return a;
  }
  return null;
}
/** El mueble pesado que se puede correr contra una puerta de calle: tiene que estar en la misma habitación. */
export function muebleParaTrabar(c: Ciudad, id: number): number {
  const p = c.puertas[id];
  if (!p?.calle || c.puertaTrabada(id)) return -1;
  const casa = c.casa(p.casa), cuarto = casa.cuartos.find((q) => q.p.length > 5 && dentroDe(q.p, p.x - p.nx * 0.9, p.z - p.nz * 0.9));
  let mejor = -1, dm = 8;
  casa.muebles.forEach((m, i) => {
    const d = Math.hypot(m.x - p.x, m.z - p.z);
    if (d < dm && cuarto && PESADOS.has(m.t) && dentroDe(cuarto.p, m.x, m.z) && !c.puertasTrabadas().some(([q, k]) => k === i && c.puertas[q].casa === p.casa)) { dm = d; mejor = i; }
  });
  return mejor;
}
/** ¿Hay una llave abajo del felpudo? Siempre lo mismo para la misma puerta. */
const enElFelpudo = (id: number) => crearAzar(id * 31 + 7)() < 0.35;

interface Cruce { de: Punto; a: Punto; t: number; total: number; clave: string }
export interface FotoAberturas {
  /** Ventanas que no están como al empezar, y las que tienen tablas. */
  v: [id: number, estado: number][]; t: [id: number, capas: number][];
  /** Pestillos y cerraduras que cambiaron. */
  p: number[]; l: number[];
  /** Puertas trabadas con un mueble. */
  m: [puerta: number, mueble: number][];
  /** Zombis trepando. 1: ventana, 0: valla. */
  c: [zombi: number, ventana: number][];
  /** Felpudos ya mirados. */
  f: number[];
}

export class Aberturas implements Sistema {
  readonly tablas = new Map<number, number>();
  readonly aguantan = new Map<number, number>();   // vidrios y tablas golpeados
  readonly pestillos = new Set<number>();
  readonly llaves = new Set<number>();
  readonly mirados = new Set<number>();
  private cruces = new Map<number, Cruce>();
  constructor(private m: Mundo) {
    for (const v of m.ciudad.ventanas) if (v.cerrada && v.pestillo) this.pestillos.add(v.id);
    for (const p of m.ciudad.puertas) if (p.llave) this.llaves.add(p.id);
  }
  private avisa(que: string, p: Punto, mas: { id?: number; v?: number; quien?: string } = {}) { this.m.sucesos.push({ s: 'sis', de: 'aberturas', que, x: p.x, z: p.z, ...mas }); }

  // ---------- lo que piden los jugadores
  hacer(j: Jugador, { que, id, v }: Pedido) {
    if (j.auto >= 0 || !Number.isInteger(id) || id < 0) return;
    const c = this.m.ciudad;
    if (que === 'valla') { const q = c.vallas[id]; if (q && deFrente(q, q.largo / 2 + 0.3, j) < 1.5) this.trepar(j, q, v > 0); return; }
    if (['llave', 'forzar', 'felpudo', 'trabar'].includes(que)) {
      const p = c.puertas[id];
      if (p?.calle && Math.hypot(p.x - j.x, p.z - j.z) < 2.4) this.conPuerta(j, p, que);
      return;
    }
    const q = c.ventanas[id];
    if (q && this.aMano(j, q)) this.conVentana(j, q, que);
  }
  /** Al lado de la ventana y sin una pared en el medio. */
  private aMano(j: Jugador, q: Ventana) {
    const l = ladoDe(q, j);
    return deFrente(q, 1.5, j) < 1.8 && this.m.ciudad.seVe(j.x, j.z, q.x + q.nx * l * 0.75, q.z + q.nz * l * 0.75);
  }
  private conVentana(j: Jugador, q: Ventana, que: string) {
    const { m } = this, c = m.ciudad, estado = c.estadoVentana(q.id), adentro = ladoDe(q, j) < 0, capas = this.tablas.get(q.id) ?? 0;
    if (que === 'sacar') {
      if (capas) m.hacer(j, 'Sacar las tablas', 3, () => { if (!this.tablas.has(q.id)) return; this.sacarTablas(q); m.darle(j, 'tabla'); this.avisa('tablas', q); });
      return;
    }
    if (que === 'clavar') { this.clavar(j, q); return; }
    if (capas) { m.avisar(j, 'Está tapiada: primero sacá las tablas', 'mal'); return; }
    if (que === 'abrir' && estado === CERRADA) {
      if (!adentro && this.pestillos.has(q.id)) { m.avisar(j, 'Está trabada por dentro: hay que romper el vidrio', 'mal'); this.avisa('trabada', q); return; }
      this.pestillos.delete(q.id);
      c.ponerVentana(q.id, ABIERTA);
      this.avisa('abre', q);
      m.ruido(q.x, q.z, 4);
    } else if (que === 'cerrar' && estado === ABIERTA) {
      for (const [z, k] of this.cruces) if (k.clave === `v${q.id}`) this.voltear(z);
      c.ponerVentana(q.id, CERRADA);
      this.avisa('cierra', q);
      m.ruido(q.x, q.z, 4);
    } else if (que === 'pestillo' && estado === CERRADA && adentro) {
      if (!this.pestillos.delete(q.id)) this.pestillos.add(q.id);
      this.avisa('pestillo', q);
    } else if (que === 'romper' && estado === CERRADA) this.romper(q, j);
    else if (que === 'limpiar' && estado === ROTA) m.hacer(j, 'Sacar los vidrios', 2.5, () => { if (c.estadoVentana(q.id) === ROTA) { c.ponerVentana(q.id, LIMPIA); this.avisa('limpia', q); } });
    else if (que === 'trepar' && estado !== CERRADA) this.trepar(j, q, false);
  }
  /** El ruido del vidrio llama a todos los de alrededor. A mano limpia, además, te podés cortar. */
  romper(q: Ventana, j?: Jugador) {
    this.m.ciudad.ponerVentana(q.id, ROTA);
    this.aguantan.delete(q.id);
    this.pestillos.delete(q.id);
    this.avisa('vidrio', q, { id: q.id });
    this.m.ruido(q.x, q.z, 22);
    if (j && j.arma < 0 && this.m.r() < 0.35) this.cortar(j);
  }
  private cortar(j: Jugador) {
    j.vida -= 5;
    this.m.avisar(j, j.sangra ? 'Te cortaste con el vidrio' : 'Te cortaste con el vidrio: estás sangrando', 'mal');
    j.sangra = true;
  }
  private trepar(j: Jugador, q: Ventana | Valla, corriendo: boolean) {
    if (j.tarea?.nombre === 'Trepar') return;
    const { m } = this, a = otroLado(m.ciudad, q, j), ventana = 'ancho' in q;
    if (!a) { m.avisar(j, 'No hay lugar del otro lado', 'mal'); return; }
    if (j.aguante < 6) { m.avisar(j, 'Estás sin aire', 'mal'); return; }
    const segundos = ventana ? TREPA_VENTANA : corriendo && j.aguante > 15 ? 0.6 : TREPA_VALLA, lado = ladoDe(q, j);
    j.r = Math.atan2(a.x - j.x, a.z - j.z);
    m.hacer(j, 'Trepar', segundos, () => {
      if (ventana && (m.ciudad.estadoVentana(q.id) === CERRADA || this.tablas.has(q.id))) return;
      if (ladoDe(q, j) !== lado) return;
      j.aguante = Math.max(0, j.aguante - (segundos < TREPA_VALLA ? 9 : 5));
      m.llevar(j, a.x, a.z, j.r);
      m.ruido(a.x, a.z, 6);
      if (ventana && m.ciudad.estadoVentana(q.id) === ROTA && m.r() < 0.45) this.cortar(j);
    });
    this.avisa(ventana ? 'trepa' : 'trepaValla', a, { quien: j.id, v: segundos });
  }

  // ---------- tablas
  /** La receta de tapiar, cuando lo que está más a mano es una ventana. Devuelve si se ocupó. */
  tapiarCerca(j: Jugador) {
    const c = this.m.ciudad, d = (q: Punto) => Math.hypot(q.x - j.x, q.z - j.z);
    const v = c.ventanasCerca(j.x, j.z, 2.2).filter((q) => this.aMano(j, q) && (this.tablas.get(q.id) ?? 0) < MAX_TABLAS).sort((a, b) => d(a) - d(b))[0];
    if (!v || c.puertasCerca(j.x, j.z, 2.4).some((p) => c.estadoPuerta(p.id) === CERRADA && (this.m.tapias.get(p.id) ?? 0) < MAX_TABLAS && d(p) < d(v))) return false;
    this.clavar(j, v);
    return true;
  }
  private clavar(j: Jugador, q: Ventana) {
    const { m } = this, falta = () => [cuantas(j.mochila, 'martillo') ? '' : 'un martillo', cuantas(j.mochila, 'tabla') > 1 ? '' : '2 tablas', cuantas(j.mochila, 'clavos') ? '' : 'clavos'].filter(Boolean);
    if ((this.tablas.get(q.id) ?? 0) >= MAX_TABLAS) { m.avisar(j, 'Ya no entran más tablas'); return; }
    if (falta().length) { m.avisar(j, `Te falta: ${falta().join(', ')}`, 'mal'); return; }
    m.hacer(j, 'Tapiar la ventana', 5 * (1 - 0.1 * j.saber.niveles.construir), () => {
      const capas = this.tablas.get(q.id) ?? 0;
      if (falta().length || capas >= MAX_TABLAS) return;
      for (const o of ['tabla', 'tabla', 'clavos'] as const) m.gastar(j, o);
      for (const [z, k] of this.cruces) if (k.clave === `v${q.id}`) this.voltear(z);
      this.tablas.set(q.id, capas + 1);
      this.aguantan.set(q.id, (capas ? this.aguantan.get(q.id) ?? TABLA : 0) + TABLA * (1 + 0.2 * j.saber.niveles.construir));
      m.ciudad.taparVentana(q.id, true);
      this.avisa('clavar', q);
      m.ruido(q.x, q.z, 18);
      m.avisar(j, 'Listo: ventana tapiada', 'bien');
      m.ganar(j, DA.tapiar);
    });
  }
  private sacarTablas(q: Ventana) { this.tablas.delete(q.id); this.aguantan.delete(q.id); this.m.ciudad.taparVentana(q.id, false); }

  // ---------- puertas: llave, muebles y portazos
  private conPuerta(j: Jugador, p: Puerta, que: string) {
    const { m } = this, c = m.ciudad, adentro = ladoDe(p, j) < 0, llave = tieneLlaveDe(j.mochila, p.casa);
    if (c.estadoPuerta(p.id) !== CERRADA) return;
    if (que === 'llave') {
      if (!adentro && !llave) { m.avisar(j, 'No tenés la llave de esta casa', 'mal'); return; }
      if (!this.llaves.delete(p.id)) this.llaves.add(p.id);
      this.avisa('llave', p);
      m.avisar(j, this.llaves.has(p.id) ? 'Cerraste con llave' : 'Sacaste la llave');
    } else if (que === 'felpudo') {
      if (adentro || p.id !== c.casa(p.casa).puertas[0] || this.mirados.has(p.id)) return;
      m.hacer(j, 'Mirar abajo del felpudo', 1.2, () => {
        if (this.mirados.has(p.id)) return;
        this.mirados.add(p.id);
        if (!p.llave || !enElFelpudo(p.id)) { m.avisar(j, 'Abajo del felpudo no hay nada'); return; }
        this.darLlave(j, p.casa);
        m.avisar(j, '¡La llave estaba abajo del felpudo!', 'bien');
      });
    } else if (que === 'forzar') {
      if (adentro || !this.llaves.has(p.id)) return;
      const con = cuantas(j.mochila, 'llave') ? 'llave' : cuantas(j.mochila, 'destornillador') ? 'destornillador' : null;
      if (!con) { m.avisar(j, 'Necesitás un destornillador o una llave inglesa', 'mal'); return; }
      this.avisa('forzar', p);
      m.ruido(p.x, p.z, 10);
      m.hacer(j, 'Forzar la cerradura', (con === 'llave' ? 4 : 6) * (1 - 0.09 * j.saber.niveles.mecanica), () => {
        if (!this.llaves.has(p.id)) return;
        m.ruido(p.x, p.z, con === 'llave' ? 20 : 13);
        this.avisa('forzar', p);
        if (m.r() < (con === 'llave' ? 0.6 : 0.45) + 0.1 * j.saber.niveles.mecanica) {
          this.llaves.delete(p.id);
          m.avisar(j, 'La cerradura cedió', 'bien');
          m.ganar(j, DA.forzar);
        } else if (con === 'destornillador' && m.r() < 0.25) { m.gastar(j, con); m.avisar(j, 'No cedió y se te rompió el destornillador', 'mal'); }
        else m.avisar(j, 'No cedió. Probá de nuevo', 'mal');
      });
    } else if (que === 'trabar') {
      const i = muebleParaTrabar(c, p.id);
      if (!adentro || i < 0) return;
      this.avisa('arrastra', p);
      m.ruido(p.x, p.z, 12);
      m.hacer(j, 'Correr el mueble', 4 * (1 - 0.1 * j.saber.niveles.fuerza), () => {
        if (c.estadoPuerta(p.id) !== CERRADA || !c.trabarPuerta(p.id, i)) return;
        this.avisa('trabada', p);
        for (const q of [...m.jugadores.values(), ...m.zombis]) if (Math.hypot(q.x - p.x, q.z - p.z) < 4 && !c.entra(q.x, q.z)) this.correr(q, p, -1);
        m.avisar(j, 'Trabaste la puerta', 'bien');
      });
    }
  }
  private darLlave(j: Jugador, casa: number) { j.mochila.push({ o: 'llavecasa', n: 1, de: casa }); }
  /** Pregunta mundo.ts antes de abrir o cerrar. true: ya está resuelto, no se mueve. */
  puerta(j: Jugador, p: Puerta, abre: boolean) {
    const { m } = this, adentro = ladoDe(p, j) < 0;
    if (!abre) return !this.despejar(j, p);
    if (m.ciudad.puertaTrabada(p.id)) {
      if (!adentro) { m.avisar(j, 'No abre: algo la traba del otro lado', 'mal'); this.avisa('trabada', p); return true; }
      this.avisa('arrastra', p);
      m.hacer(j, 'Correr el mueble', 2.5, () => { m.ciudad.destrabarPuerta(p.id); m.ruido(p.x, p.z, 10); });
      return true;
    }
    if (this.llaves.has(p.id)) {
      if (!adentro && !tieneLlaveDe(j.mochila, p.casa)) { m.avisar(j, 'Está con llave: buscá la llave, forzala o rompela a golpes', 'mal'); this.avisa('trabada', p); return true; }
      this.llaves.delete(p.id);
      this.avisa('llave', p);
    }
    return false;
  }
  /** Saca del vano a los que estorban, para el lado contrario al del que cierra. false: no pudo. */
  private despejar(j: Jugador, p: Puerta) {
    const { m } = this, lado = ladoDe(p, j), hondo = p.calle ? 0.95 : 0.65;
    const en = (q: Punto, o = hondo) => { const n = (q.x - p.x) * p.nx + (q.z - p.z) * p.nz; return Math.abs((q.x - p.x) * p.ux + (q.z - p.z) * p.uz) < 1.15 && (Math.abs(n) < hondo || (n * lado < 0 && Math.abs(n) < o)); };
    const medio = m.zombis.filter((z) => z.estado !== 'muerto' && en(z)), empujan = m.zombis.filter((z) => z.estado !== 'muerto' && z.estado !== 'caido' && en(z, 1.7)).length;
    if (medio.length && empujan >= 3) {
      const cuesta = 10 + 5 * empujan;
      if (j.aguante < cuesta || m.r() < 0.12 * empujan - 0.06 * j.saber.niveles.fuerza) {
        j.aguante = Math.max(0, j.aguante - cuesta / 2);
        m.avisar(j, 'Empujan entre varios: no pudiste cerrar', 'mal');
        this.avisa('portazo', p);
        return false;
      }
      j.aguante -= cuesta;
    } else if (medio.length) j.aguante = Math.max(0, j.aguante - 4 * medio.length);
    for (const z of medio) {
      this.correr(z, p, -lado);
      z.empuje = { x: -p.nx * lado * 5, z: -p.nz * lado * 5 };
      z.pausa = 0.8;
      if (z.estado !== 'caido') { z.estado = 'quieto'; if (m.r() < 0.3) m.tirar(z); }
    }
    for (const q of m.jugadores.values()) if (!q.muerto && q.auto < 0 && en(q)) this.correr(q, p, q === j ? lado : -lado);
    if (medio.length) this.avisa('portazo', p);
    return true;
  }
  /** Lo deja parado de un lado de la puerta. */
  private correr(q: Jugador | Zombi, p: Puerta, lado: number) {
    const c = this.m.ciudad, s0 = Math.max(-0.5, Math.min(0.5, (q.x - p.x) * p.ux + (q.z - p.z) * p.uz));
    // la puerta todavía está abierta: se busca un lugar que quede libre también cerrada
    for (let o = 1; o < 3.2; o += 0.2) for (const s of [s0, 0, 0.5, -0.5, 1, -1]) {
      const x = p.x + p.nx * lado * o + p.ux * s, z = p.z + p.nz * lado * o + p.uz * s;
      if (!c.entra(x, z) || !c.seVe(p.x + p.nx * lado * 0.8, p.z + p.nz * lado * 0.8, x, z)) continue;
      if ('mochila' in q) this.m.llevar(q, x, z); else { q.x = x; q.z = z; }
      return;
    }
  }
  /** Cuánto le entra a cada golpe: con llave o con un mueble atrás resiste más. */
  firmeza(id: number) { return (this.llaves.has(id) ? 0.6 : 1) * (this.m.ciudad.puertaTrabada(id) ? 0.45 : 1); }
  rota(id: number) { this.llaves.delete(id); this.m.ciudad.destrabarPuerta(id); }

  /** Un golpe que no le dio a nadie: puede romper el vidrio o una puerta cerrada con llave. */
  golpea(j: Jugador, dano: number) {
    const { m } = this, c = m.ciudad, mira = (q: Punto) => ((q.x - j.x) * Math.sin(j.r) + (q.z - j.z) * Math.cos(j.r)) / (Math.hypot(q.x - j.x, q.z - j.z) || 1) > 0.75;
    const v = c.ventanasCerca(j.x, j.z, 1.5).find((q) => c.estadoVentana(q.id) === CERRADA && !this.tablas.has(q.id) && deFrente(q, q.ancho / 2, j) < 1.3 && mira(q));
    if (v) { this.romper(v, j); return; }
    const p = c.puertasCerca(j.x, j.z, 1.6).find((q) => c.estadoPuerta(q.id) === CERRADA && this.llaves.has(q.id) && ladoDe(q, j) > 0 && mira(q));
    if (!p) return;
    const falta = (m.aguantan.get(p.id) ?? 170) - dano * 0.45;
    m.ruido(p.x, p.z, 20);
    if (falta > 0) { m.aguantan.set(p.id, falta); m.sucesos.push({ s: 'puerta', x: p.x, z: p.z, que: 'golpe' }); return; }
    m.aguantan.delete(p.id);
    m.tapias.delete(p.id);
    this.rota(p.id);
    c.ponerPuerta(p.id, ROTA);
    m.sucesos.push({ s: 'puerta', x: p.x, z: p.z, que: 'rompe' });
  }

  // ---------- zombis
  /** Se trabó yendo para (dx, dz): si es una ventana o una valla, la trepa o la golpea. */
  topa(z: Zombi, dx: number, dz: number) {
    const c = this.m.ciudad, l = Math.hypot(dx, dz) || 1, va = (q: Ventana | Valla) => (-ladoDe(q, z) * (dx * q.nx + dz * q.nz)) / l > 0.25;
    const v = c.vallasCerca(z.x, z.z, 1.1).find((q) => va(q) && deFrente(q, q.largo / 2 + 0.2, z) < 1.1);
    if (v) return this.cruzar(z, v);
    const q = c.ventanasCerca(z.x, z.z, 1.9).find((k) => va(k) && deFrente(k, k.ancho / 2 + 0.45, z) < 1.35);
    if (!q || c.puertasCerca(z.x, z.z, 1.5).some((p) => c.estadoPuerta(p.id) === CERRADA && Math.hypot(p.x - z.x, p.z - z.z) < Math.hypot(q.x - z.x, q.z - z.z))) return false;
    const tablas = this.tablas.has(q.id);
    if (c.estadoVentana(q.id) !== CERRADA && !tablas) return this.cruzar(z, q);
    z.r = Math.atan2(q.x - z.x, q.z - z.z);
    Object.assign(z, { estado: 'morder', t: 0, mordio: true, alerta: 12 });
    const falta = (this.aguantan.get(q.id) ?? (tablas ? TABLA : VIDRIO)) - entre(this.m.r, 8, 14);
    if (falta > 0) { this.aguantan.set(q.id, falta); this.avisa(tablas ? 'golpeTabla' : 'golpeVidrio', q); return true; }
    if (tablas) { this.sacarTablas(q); this.avisa('tablas', q); }
    if (c.estadoVentana(q.id) === CERRADA) this.romper(q);
    for (const j of this.m.jugadores.values()) if (Math.hypot(j.x - q.x, j.z - q.z) < 14) this.m.avisar(j, 'Rompieron una ventana', 'mal');
    return true;
  }
  /** Tiene al lado una ventana abierta y su presa está justo del otro lado: la trepa en vez de dar la vuelta por la puerta. */
  asoma(z: Zombi, j: { x: number; z: number }) {
    const c = this.m.ciudad;
    const q = c.ventanasCerca(z.x, z.z, 1.9).find((k) => c.estadoVentana(k.id) !== CERRADA && !this.tablas.has(k.id) && ladoDe(k, z) !== ladoDe(k, j)
      && deFrente(k, k.ancho / 2 + 0.45, z) < 1.35 && deFrente(k, k.ancho / 2 + 1.5, j) < 6);
    return !!q && this.cruzar(z, q);
  }
  private cruzar(z: Zombi, q: Ventana | Valla) {
    const ventana = 'ancho' in q, clave = `${ventana ? 'v' : 'c'}${q.id}`;
    z.alerta = Math.max(z.alerta, 6);
    if (ventana && [...this.cruces.values()].some((k) => k.clave === clave)) { z.estado = 'quieto'; z.pausa = 0.6; return true; }   // de a uno
    const a = otroLado(this.m.ciudad, q, z);
    if (!a) return false;
    this.cruces.set(z.id, { de: { x: z.x, z: z.z }, a, t: 0, total: ventana ? entre(this.m.r, 3.7, 4.6) : entre(this.m.r, 2.3, 3.2), clave });
    this.avisa(ventana ? 'zombiTrepa' : 'zombiValla', q);
    return true;
  }
  /** El que está trepando no hace otra cosa. Si le pegan, se cae para el lado de donde venía. */
  cruza(z: Zombi, dt: number) {
    const k = this.cruces.get(z.id);
    if (!k) return false;
    if (z.empuje.x || z.empuje.z || z.estado === 'caido') { this.voltear(z.id); return false; }
    k.t += dt;
    const f = Math.min(1, k.t / k.total), va = f < 0.3 ? f * 0.8 : f < 0.7 ? 0.24 + (f - 0.3) * 1.1 : 0.68 + ((f - 0.7) / 0.3) * 0.32;   // se cuelga en el medio
    z.x = k.de.x + (k.a.x - k.de.x) * va;
    z.z = k.de.z + (k.a.z - k.de.z) * va;
    z.r = Math.atan2(k.a.x - k.de.x, k.a.z - k.de.z) + Math.sin(k.t * 5 + z.id) * 0.18;
    z.estado = 'caminar';
    if (f < 1) return true;
    this.cruces.delete(z.id);
    this.m.tirar(z);
    z.piso = entre(this.m.r, 1.6, 2.8);
    this.m.ruido(z.x, z.z, 6);
    return true;
  }
  private voltear(id: number) {
    const k = this.cruces.get(id), z = this.m.zombis.find((q) => q.id === id);
    this.cruces.delete(id);
    if (!k || !z) return;
    const p = k.t / k.total > 0.8 ? k.a : k.de;
    Object.assign(z, { x: p.x, z: p.z, empuje: { x: 0, z: 0 } });
    this.m.tirar(z);
  }
  muere(z: Zombi) {
    const { m } = this, k = this.cruces.get(z.id);
    if (k) { this.cruces.delete(z.id); Object.assign(z, k.t / k.total > 0.6 ? k.a : k.de, { empuje: { x: 0, z: 0 } }); }
    // el que quedó encerrado en su casa tenía la llave
    if (!(m.ciudad.en(z.x, z.z) & DENTRO)) return;
    const casa = m.ciudad.interiorEn(z.x, z.z);
    if (!casa || !m.ciudad.puertas[casa.puertas[0]].llave || m.r() > 0.5 || [...m.jugadores.values()].some((j) => tieneLlaveDe(j.mochila, casa.id))) return;
    const id = m.sigSuelto++;
    m.sueltos.set(id, { id, x: z.x, z: z.z, cosas: [{ o: 'llavecasa', n: 1, de: casa.id }] });
  }
  paso() {
    if (this.cruces.size) { const hay = new Set(this.m.zombis.map((z) => z.id)); for (const id of this.cruces.keys()) if (!hay.has(id)) this.cruces.delete(id); }
  }

  // ---------- foto y guardado
  private cambios(ahora: Set<number>, l: { id: number }[], antes: (id: number) => boolean) { return l.filter((q) => ahora.has(q.id) !== antes(q.id)).map((q) => q.id); }
  private llavesCambiadas() { return this.cambios(this.llaves, this.m.ciudad.puertas, (id) => !!this.m.ciudad.puertas[id].llave); }
  private pestillosCambiados() { const v = this.m.ciudad.ventanas; return this.cambios(this.pestillos, v, (id) => !!(v[id].cerrada && v[id].pestillo)); }
  private armada: Omit<FotoAberturas, 'c'> | null = null; private firma = '';
  foto(): FotoAberturas {
    const c = this.m.ciudad, firma = `${this.sello(this.llaves)} ${this.sello(this.pestillos)} ${this.mirados.size}`;
    if (firma !== this.firma || !this.armada) { this.firma = firma; this.armada = { v: [], t: [], m: [], p: this.pestillosCambiados(), l: this.llavesCambiadas(), f: [...this.mirados] }; }
    return { ...this.armada, v: c.ventanasMovidas(), t: [...this.tablas], m: c.puertasTrabadas(), c: [...this.cruces].map(([id, k]) => [id, k.clave[0] === 'v' ? 1 : 0]) };
  }
  /** Un número que cambia si cambia el conjunto, sin recorrer todas las puertas de la ciudad. */
  private sello(s: Set<number>) { let k = s.size; for (const id of s) k = (k + Math.imul(id + 1, 2654435761)) | 0; return k; }
  guardar() {
    const c = this.m.ciudad;
    return { cuantas: [c.ventanas.length, c.puertas.length], v: c.ventanasMovidas(), t: [...this.tablas], a: [...this.aguantan], p: this.pestillosCambiados(), l: this.llavesCambiadas(), m: c.puertasTrabadas(), f: [...this.mirados] };
  }
  restaurar(g: unknown) {
    const c = this.m.ciudad, q = g as Partial<ReturnType<Aberturas['guardar']>> | null;
    if (!q || typeof q !== 'object' || q.cuantas?.[0] !== c.ventanas.length || (q.cuantas[1] !== c.puertas.length && q.cuantas[1] !== c.deAbajo.puertas)) return;
    const id = (v: unknown, n: number): v is number => Number.isInteger(v) && (v as number) >= 0 && (v as number) < n;
    const pares = (l: unknown, n: number) => (Array.isArray(l) ? l.filter((k): k is [number, number] => Array.isArray(k) && id(k[0], n) && Number.isFinite(k[1])) : []);
    const sueltos = (l: unknown, n: number) => (Array.isArray(l) ? l.filter((k): k is number => id(k, n)) : []);
    const nv = c.ventanas.length, np = c.puertas.length, cambiar = (s: Set<number>, k: number) => { if (!s.delete(k)) s.add(k); };
    for (const [k, e] of pares(q.t, nv)) if (Number.isInteger(e) && e > 0 && e <= MAX_TABLAS) this.tablas.set(k, e);
    c.acomodarVentanas(pares(q.v, nv).filter(([, e]) => [CERRADA, ABIERTA, ROTA, LIMPIA].includes(e)), [...this.tablas.keys()]);
    for (const [k, f] of pares(q.a, nv)) if (f > 0) this.aguantan.set(k, f);
    for (const k of sueltos(q.p, nv)) cambiar(this.pestillos, k);
    for (const k of sueltos(q.l, np)) if (c.puertas[k].calle) cambiar(this.llaves, k);
    for (const k of sueltos(q.f, np)) this.mirados.add(k);
    c.acomodarTrabas(pares(q.m, np).filter(([p, i]) => c.puertas[p].calle && c.estadoPuerta(p) === CERRADA && Number.isInteger(i) && i >= 0));
  }
}
