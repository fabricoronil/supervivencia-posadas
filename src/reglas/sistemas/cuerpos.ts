/**
 * Los zombis muertos: se arrastran, huelen, se queman y se entierran.
 * El de la calle que nadie tocó se va solo. El que quedó adentro de una casa, o el que alguien movió, no: se guarda
 * aparte cuando no hay nadie cerca (o ya hay muchos dibujados) y vuelve a aparecer donde estaba.
 */
import { lejania } from '../altura';
import { CALLE, DENTRO, PEATONAL, VERDE, type Ciudad } from '../ciudad';
import { PATIO } from '../lugares';
import type { Jugador, Mundo, Zombi } from '../mundo';
import { cosasSanas } from '../guardado';
import { cuantas, type Cosa, type IdObjeto } from '../objetos';
import type { Pedido, Sistema } from './index';

const HORA = 40;                        // segundos de una hora del juego (SEGUNDOS_POR_HORA)
/** A las cuántas horas empieza a oler, y a las cuántas ya no se aguanta. */
export const HUELE = 3 * HORA, PODRIDO = 8 * HORA;
export const ALCANCE = 2.2;
const DIBUJADOS = 30;                   // el mismo tope que CUERPOS de mundo.ts
const CERCA = 80, MAX_GUARDADOS = 150, MAX_RESTOS = 80;
/** Se lo lleva de los pies. La mitad cae de cara y la otra mitad de espaldas (ver Zombi3D): cambia para qué lado queda la cabeza. */
const alReves = (z: { id: number }) => z.id % 2 === 0, tirante = (z: Zombi) => (alReves(z) ? 1.05 : 0.5);
export const ARDE = 14;

/** Un cuerpo que no está dibujado. */
interface Lejano { id: number; x: number; z: number; r: number; modelo: number; murio: number; movido: boolean; cosas: Cosa[] }
/** Lo que queda en el piso: 0 una tumba, 1 cenizas. */
export type Resto = [x: number, z: number, que: number];
export interface FotoCuerpos {
  /** Quién arrastra qué cuerpo. */
  lleva: [quien: string, zombi: number][];
  /** Los que huelen cerca de uno: 1 empieza, 2 ya está podrido. */
  huele: [zombi: number, cuanto: number][];
  fuegos: [x: number, z: number][];
  restos: Resto[];
}

const lista = Array.isArray;
const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const corto = (v: number) => Math.round(v * 100) / 100;

/** Tierra blanda, donde se puede cavar: ni la calle, ni una vereda, ni el patio de la plaza. */
export const esPasto = (c: Ciudad, x: number, z: number) => {
  const q = c.en(x, z);
  return !!(q & VERDE) && !(q & (CALLE | PEATONAL | DENTRO)) && Math.hypot(x - PATIO.x, z - PATIO.z) > PATIO.r && !c.paseos.enVereda(x, z);
};

export class Cuerpos implements Sistema {
  readonly carga = new Map<string, number>();
  readonly movidos = new Set<number>();
  readonly lejanos: Lejano[] = [];
  readonly restos: Resto[] = [];
  readonly fuegos: { x: number; z: number; falta: number }[] = [];
  private vidas = new Map<string, number>();
  private avisado = new Map<string, number>();
  private mareados = new Set<string>();
  private ultima = new Map<number, { x: number; z: number }>();
  private reloj = 0;
  constructor(private m: Mundo) {}

  // ---------- quién queda y quién se va
  private antes = Infinity;
  private adentro(p: { x: number; z: number }) { return !!(this.m.ciudad.en(p.x, p.z) & DENTRO); }
  /** Este no desaparece solo. */
  queda(z: Zombi) { return z.estado === 'muerto' && (this.movidos.has(z.id) || this.adentro(z)); }
  /** El mundo deja de dibujarlo: si era de los que quedan, se anota dónde estaba. */
  sale(z: Zombi) {
    if (this.queda(z)) {
      this.lejanos.push(this.anotar(z));
      if (this.lejanos.length > MAX_GUARDADOS) this.lejanos.shift();
    }
    this.movidos.delete(z.id);
    this.ultima.delete(z.id);
    for (const [j, id] of this.carga) if (id === z.id) this.carga.delete(j);
  }
  private anotar(z: Zombi): Lejano {
    return { id: z.id, x: corto(z.x), z: corto(z.z), r: corto(z.r), modelo: z.modelo, murio: Math.round(this.m.segundos - z.t), movido: this.movidos.has(z.id), cosas: this.m.sueltos.get(z.cuerpo)?.cosas ?? [] };
  }
  /** Los guardados vuelven cuando alguien se acerca, de a poco y sin pasarse del tope. */
  private traer() {
    if (!this.lejanos.length) return;
    let lugar = DIBUJADOS - this.m.zombis.filter((z) => z.estado === 'muerto').length;
    if (lugar <= 0) return;
    const js = [...this.m.jugadores.values()].filter((j) => !j.muerto);
    const d = (q: Lejano) => Math.min(...js.map((j) => lejania(j, q)));
    const cerca = this.lejanos.map((q) => ({ q, d: d(q) })).filter((k) => k.d < CERCA).sort((a, b) => a.d - b.d);
    for (const { q } of cerca) {
      if (lugar-- <= 0) return;
      this.lejanos.splice(this.lejanos.indexOf(q), 1);
      const z = this.m.crearZombi(q.x, q.z);
      Object.assign(z, { id: q.id, r: q.r, modelo: q.modelo, estado: 'muerto', vida: 0, t: Math.max(0, this.m.segundos - q.murio) });
      if (q.movido) this.movidos.add(z.id);
      if (q.cosas.length) {
        z.cuerpo = this.m.sigSuelto++;
        this.m.sueltos.set(z.cuerpo, { id: z.cuerpo, x: q.x, z: q.z, cosas: q.cosas, tipo: 'cuerpo' });
      }
    }
  }
  /** Quemado o enterrado: no vuelve más. */
  private borrar(z: Zombi) {
    this.movidos.delete(z.id);
    const i = this.m.zombis.indexOf(z);
    if (i < 0) return;
    this.m.zombis.splice(i, 1);
    this.m.sueltos.delete(z.cuerpo);
    for (const [j, id] of this.carga) if (id === z.id) this.carga.delete(j);
  }

  // ---------- lo que se pide
  private alcanza(j: Jugador, id: number) {
    const z = this.m.zombis.find((q) => q.id === id);
    return z && z.estado === 'muerto' && Math.hypot(z.x - j.x, z.z - j.z) <= ALCANCE + 0.4 && this.m.ciudad.seVe(j.x, j.z, z.x, z.z) ? z : undefined;
  }
  private ajeno(z: Zombi, j: Jugador) { return [...this.carga].some(([q, id]) => id === z.id && q !== j.id); }
  ocupado(j: Jugador) { return this.carga.has(j.id); }
  /** Lo que se puede pedir mientras se arrastra un cuerpo: nada de trepar, disparar, dormir ni subir a un auto. */
  deja(q: { o: string; s?: string; que?: string }) {
    if (q.o === 'hacer') return q.s === 'cuerpos' || q.s === 'agonia' || (q.s === 'aberturas' && q.que === 'llave') || (q.s === 'vida' && q.que === 'luz');
    return !['golpe', 'empujar', 'saquear', 'subir', 'auto', 'fabricar', 'cambiarArma'].includes(q.o);
  }
  hacer(j: Jugador, q: Pedido) {
    if (q.que === 'soltar') { this.soltar(j); return; }
    const z = this.alcanza(j, q.id);
    if (!z || j.auto >= 0 || this.ajeno(z, j)) return;
    if (q.que === 'levantar') this.levantar(j, z);
    else if (q.que === 'quemar') this.quemar(j, z);
    else if (q.que === 'enterrar') this.enterrar(j, z);
  }
  private levantar(j: Jugador, z: Zombi) {
    if (this.carga.has(j.id) || j.tarea) return;
    if (j.aguante < 15) { this.m.avisar(j, 'Estás sin aire: descansá un poco antes', 'mal'); return; }
    this.m.sistemas.vida.cae(j);   // si estaba sentado, se para
    this.m.sistemas.armas.cae(j);
    this.m.hacer(j, 'Agarrar el cuerpo', 1.1, () => {
      const q = this.alcanza(j, z.id);
      if (!q || this.ajeno(q, j)) return;
      this.carga.set(j.id, q.id);
      this.movidos.add(q.id);
      this.vidas.set(j.id, j.vida);
      j.abierto = -1;
      for (const k of this.m.jugadores.values()) if (k.abierto === q.cuerpo) k.abierto = -1;
    });
  }
  soltar(j: Jugador, texto = '') {
    if (!this.carga.delete(j.id)) return;
    this.m.suceder({ s: 'sis', de: 'cuerpos', que: 'cae', x: corto(j.x), z: corto(j.z) });
    if (texto) this.m.avisar(j, texto, 'mal');
  }
  private quemar(j: Jugador, z: Zombi) {
    const con = (['nafta', 'alcohol'] as IdObjeto[]).find((o) => cuantas(j.mochila, o));
    if (!con || !cuantas(j.mochila, 'fosforos')) { this.m.avisar(j, `Para quemarlo te falta: ${[con ? '' : 'nafta o alcohol', cuantas(j.mochila, 'fosforos') ? '' : 'fósforos'].filter(Boolean).join(' y ')}`, 'mal'); return; }
    if (this.adentro(z)) { this.m.avisar(j, 'Acá adentro se prende fuego todo: sacalo afuera', 'mal'); return; }
    this.soltar(j);
    this.m.hacer(j, 'Prenderle fuego', 2.5, () => {
      const q = this.alcanza(j, z.id);
      if (!q || this.adentro(q) || !cuantas(j.mochila, con) || !cuantas(j.mochila, 'fosforos')) return;
      this.m.gastar(j, con);
      if (con === 'nafta') this.m.darle(j, 'bidonvacio');
      // con un bidón alcanza para la pila entera; con una botella, para uno
      const pila = con === 'nafta' ? this.m.zombis.filter((k) => k.estado === 'muerto' && Math.hypot(k.x - q.x, k.z - q.z) < 2 && !this.adentro(k)) : [q];
      for (const k of pila) this.borrar(k);
      this.fuegos.push({ x: corto(q.x), z: corto(q.z), falta: ARDE });
      this.m.ruido(q.x, q.z, 18);
      this.m.avisar(j, pila.length > 1 ? `Quemaste ${pila.length} cuerpos` : 'Quemaste el cuerpo', 'bien');
    });
  }
  private enPasto(p: { x: number; z: number }) { return esPasto(this.m.ciudad, p.x, p.z); }
  private enterrar(j: Jugador, z: Zombi) {
    if (!cuantas(j.mochila, 'pala')) { this.m.avisar(j, 'Para enterrarlo te falta una pala', 'mal'); return; }
    if (!this.enPasto(z)) { this.m.avisar(j, 'Acá está duro: llevalo hasta el pasto', 'mal'); return; }
    this.soltar(j);
    this.m.hacer(j, 'Enterrar el cuerpo', 9, () => {
      const q = this.alcanza(j, z.id);
      if (!q || !this.enPasto(q) || !cuantas(j.mochila, 'pala')) return;
      this.borrar(q);
      this.dejarResto(q.x, q.z, 0);
      j.aguante = Math.max(0, j.aguante - 30);
      this.m.avisar(j, 'Lo enterraste', 'bien');
    });
  }
  private dejarResto(x: number, z: number, que: number) {
    this.restos.push([corto(x), corto(z), que]);
    if (this.restos.length > MAX_RESTOS) this.restos.shift();
  }

  // ---------- el tiempo
  paso(dt: number) {
    // durmiendo el reloj vuela: los cuerpos envejecen con él
    const ahora = this.m.segundos, salto = Math.min(20, ahora - this.antes - dt);
    this.antes = ahora;
    if (salto > 0.01) for (const z of this.m.zombis) if (z.estado === 'muerto') z.t += salto;
    for (const [quien, id] of [...this.carga]) {
      const j = this.m.jugadores.get(quien), z = this.m.zombis.find((q) => q.id === id);
      if (!j || !z || j.muerto) { this.carga.delete(quien); continue; }
      this.arrastrar(j, z, dt);
    }
    for (const f of [...this.fuegos]) {
      if ((f.falta -= dt) > 0) continue;
      this.fuegos.splice(this.fuegos.indexOf(f), 1);
      this.dejarResto(f.x, f.z, 1);
    }
    if ((this.reloj -= dt) > 0) return;
    this.reloj = 0.5;
    this.traer();
    this.oler(0.5);
  }
  private arrastrar(j: Jugador, z: Zombi, dt: number) {
    const golpe = j.vida < (this.vidas.get(j.id) ?? j.vida) - 1.5;
    this.vidas.set(j.id, j.vida);
    if (golpe || j.agonia !== undefined || j.auto >= 0) { this.soltar(j, golpe ? 'Se te cayó el cuerpo' : ''); return; }
    if (j.anim !== 'quieto') j.aguante = Math.max(0, j.aguante - dt * 10);   // caminando se recuperan 7: igual se va cansando
    if (j.aguante <= 1) { this.soltar(j, 'No das más: soltaste el cuerpo'); return; }
    // va atrás, como atado con una soga corta
    const dx = j.x - z.x, dz = j.z - z.z, d = Math.hypot(dx, dz), largo = tirante(z);
    if (d > largo) {
      this.m.ciudad.mover(z, (dx / d) * (d - largo), (dz / d) * (d - largo), 0.15);
      if (Math.hypot(j.x - z.x, j.z - z.z) > largo + 0.7) { z.x = j.x; z.z = j.z; }   // se trabó en una esquina
      if (d > 0.3) z.r = alReves(z) ? Math.atan2(-dx, -dz) : Math.atan2(dx, dz);
      // el que murió hace poco va dejando una marca
      const u = this.ultima.get(z.id) ?? { x: z.x, z: z.z };
      this.ultima.set(z.id, u);
      if (z.t < 2 * HORA && Math.hypot(u.x - z.x, u.z - z.z) > 0.7) { this.m.sistemas.sangre.dejar(z.x, z.z, 12 + this.m.azar() * 8); Object.assign(u, { x: z.x, z: z.z }); }
    }
    const s = this.m.sueltos.get(z.cuerpo);
    if (s) { s.x = z.x; s.z = z.z; }
  }

  // ---------- el olor
  /** Está en una casa con un cuerpo viejo. */
  nausea(j: Jugador) { return this.mareados.has(j.id); }
  private oler(dt: number) {
    const viejos = this.m.zombis.filter((z) => z.estado === 'muerto' && z.t > HUELE && this.adentro(z)).map((z) => ({ z, casa: this.m.ciudad.interiorEn(z.x, z.z) }));
    for (const j of this.m.jugadores.values()) {
      const casa = !j.muerto && viejos.length && this.adentro(j) ? this.m.ciudad.interiorEn(j.x, j.z) : null;
      const cuantos = casa ? viejos.filter((v) => v.casa === casa).length : 0, espera = (this.avisado.get(j.id) ?? 0) - dt;
      this.avisado.set(j.id, espera);
      if (!cuantos) {
        if (this.mareados.delete(j.id)) this.m.avisar(j, 'Aire limpio: se te pasan las náuseas', 'bien');
        continue;
      }
      this.mareados.add(j.id);
      j.aguante = Math.max(Math.min(j.aguante, 35), j.aguante - dt * 6);   // el aire se recupera a la mitad
      if (espera > 0) continue;
      this.avisado.set(j.id, 60);
      this.m.avisar(j, `Hay ${cuantos > 1 ? `${cuantos} cuerpos podridos` : 'un cuerpo podrido'} acá adentro: el olor te da náuseas. Sacalo afuera`, 'mal');
    }
  }
  seVa(j: Jugador) { this.soltar(j); this.olvidar(j); }
  cae(j: Jugador) { this.soltar(j); this.olvidar(j); }
  private olvidar(j: Jugador) { this.mareados.delete(j.id); this.avisado.delete(j.id); this.vidas.delete(j.id); }

  // ---------- la foto y lo guardado
  foto(j: Jugador | undefined): FotoCuerpos {
    const cerca = (x: number, z: number, d: number) => !j || lejania(j, { x, z }) < d;
    return {
      lleva: [...this.carga],
      huele: this.m.zombis.filter((z) => z.estado === 'muerto' && z.t > HUELE && cerca(z.x, z.z, 40)).map((z) => [z.id, z.t > PODRIDO ? 2 : 1]),
      fuegos: this.fuegos.map((f) => [f.x, f.z]),
      restos: this.restos.filter(([x, z]) => cerca(x, z, 90)),
    };
  }
  guardar() {
    return { cuerpos: [...this.lejanos, ...this.m.zombis.filter((z) => this.queda(z)).map((z) => this.anotar(z))], restos: [...this.restos, ...this.fuegos.map((f) => [f.x, f.z, 1])] };
  }
  restaurar(g: unknown) {
    const q = g as { cuerpos?: unknown; restos?: unknown } | null;
    if (!q || typeof q !== 'object') return;
    if (lista(q.cuerpos)) for (const c of q.cuerpos.slice(-MAX_GUARDADOS) as Partial<Lejano>[]) {
      if (!c || !Number.isInteger(c.id) || c.id! < 1 || !num(c.x) || !num(c.z) || !num(c.murio) || this.lejanos.some((l) => l.id === c.id)) continue;
      this.lejanos.push({ id: c.id!, x: c.x, z: c.z, r: num(c.r) ? c.r : 0, modelo: Number.isInteger(c.modelo) ? Math.abs(c.modelo!) % 7 : 0, murio: c.murio, movido: c.movido === true, cosas: cosasSanas(c.cosas) });
      this.m.sigZombi = Math.max(this.m.sigZombi, c.id! + 1);
    }
    if (lista(q.restos)) for (const r of q.restos.slice(-MAX_RESTOS)) if (lista(r) && num(r[0]) && num(r[1])) this.restos.push([r[0], r[1], r[2] === 1 ? 1 : 0]);
  }
}
