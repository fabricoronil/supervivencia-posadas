/**
 * Armas de fuego, comisarías y hacha: disparar y recargar, el armero con llave, talar árboles y romper puertas.
 * Lo que se ve y suena está en src/vistas/armas.ts.
 */
import { crearAzar, entre } from '../azar';
import { TAPA, type Adorno, type Saqueable } from '../ciudad';
import { CERRADA, ROTA, type Interior } from '../interiores';
import { capacidad, oscuridad, type Jugador, type Mundo, type Zombi } from '../mundo';
import { cuantas, objeto, pesoDe, type Cosa, type Fuego, type IdObjeto } from '../objetos';
import { MEMORIA } from '../persecucion';
import type { Pedido, Sistema } from './index';

const angulo = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const corto = (v: number) => Math.round(v * 100) / 100;

// ---------- puntería
/** De 0 a 0,85: lo aprendido en Habilidades más la práctica de haber acertado. */
export const precision = (j: Pick<Jugador, 'saber'>) => 0.12 * j.saber.niveles.punteria + Math.min(0.25, (j.saber.tiros ?? 0) / 200);
/** Cuánto se puede ir el tiro para los costados, en radianes. */
export function desvio(j: Pick<Jugador, 'saber' | 'anim' | 'aguante' | 'luz' | 'salud'>, f: Fuego, hora: number) {
  const pulso = (j.anim === 'correr' ? 0.14 : j.anim === 'caminar' ? 0.04 : 0) + (j.aguante < 30 ? 0.04 : 0) + (j.salud.fiebre > 35 ? 0.03 : 0);
  return (f.desvio + pulso + (j.luz ? 0 : 0.06 * oscuridad(hora))) * (1 - precision(j));
}
/** Balas que quedan para un arma de fuego, sin contar las que tiene puestas. */
export function balasPara(mochila: Cosa[], f: Fuego) {
  return cuantas(mochila, f.bala) + (f.cargador ? mochila.reduce((s, c) => s + (c.o === f.cargador ? c.b ?? 0 : 0), 0) : 0);
}

// ---------- árboles
const ARBOLES = ['arbol', 'lapacho', 'palma'];
export const esArbol = (a?: Adorno): a is Adorno => !!a && ARBOLES.includes(a.t);
/** Cuánto agranda el dibujo a cada árbol (el mismo número que en dibujo/ciudad/arboles.ts). */
export const tamano = (a: Adorno) => 0.85 + a.e * (a.t === 'palma' ? 0.5 : 1.25);
export const altoDe = (a: Adorno) => (a.t === 'palma' ? 7.4 : 6) * tamano(a);
export const hachazosPara = (a: Adorno, fuerza = 0) => Math.max(4, Math.round((a.t === 'palma' ? 6 : 7) + a.e * 6) - fuerza);
const troncosDe = (a: Adorno) => (a.t === 'palma' ? 2 : 2 + Math.round(a.e * 2));
/** Dónde queda cada tronco cortado: en fila, para el lado que cayó. */
export const troncoEn = (a: { x: number; z: number }, r: number, k: number) => ({ x: a.x + Math.sin(r) * (1.4 + k * 1.5), z: a.z + Math.cos(r) * (1.4 + k * 1.5) });

/** Con qué se puede forzar el armero, y cuántos golpes lleva. */
const PARA_FORZAR: [IdObjeto, number][] = [['hacha', 6], ['martillo', 9], ['llave', 10], ['destornillador', 14]];
export const paraForzar = (mochila: Cosa[]) => PARA_FORZAR.find(([o]) => cuantas(mochila, o) > 0);
const CADA = 0.85;   // segundos entre golpe y golpe

type QueTrabajo = 'talar' | 'puerta' | 'armero';
const NOMBRE: Record<QueTrabajo, string> = { talar: 'Talando', puerta: 'Rompiendo la puerta', armero: 'Forzando el armero' };
interface Trabajo { que: QueTrabajo; id: number; falta: number; hechos: number; total: number; vida: number; x: number; z: number }
interface Recarga { c: Cosa; falta: number; total: number; n: number }
/** Lo que se manda a la pantalla. t: árboles talados, con hacia dónde cayeron y los troncos que quedan · a: armeros abiertos · b: lo que está haciendo (con segundos avanza solo; si no, `va` es la parte hecha). */
export interface FotoArmas { t: [id: number, r: number, troncos: number][]; a: number[]; b?: [texto: string, segundos: number, va: number] }

export class Armas implements Sistema {
  readonly talados = new Map<number, { r: number; n: number }>();
  /** Armeros que ya se abrieron, por su número de saqueable. */
  readonly abiertos = new Set<number>();
  private reloj = 0;
  /** Cuándo fue el último clic sin balas de cada uno. */
  private avisado = new Map<string, number>();
  private marcas = new Map<number, number>();   // hachazos que ya tiene cada árbol
  private cayendo: { id: number; r: number; falta: number; de: string }[] = [];
  private trabajos = new Map<string, Trabajo>();
  private recargas = new Map<string, Recarga>();
  /** Comisarías con sus policías ya puestos: quién tiene la llave. */
  private guardias = new Map<number, number>();
  private policias = new Set<number>();
  /** Comisarías donde la llave ya apareció: no vuelven a llenarse. */
  private vencidas = new Set<number>();
  private bolsillos: { z: Zombi; cosas: Cosa[] }[] = [];
  private espera = 0;
  private cuenta = 0;
  constructor(private m: Mundo) {}

  hacer(j: Jugador, q: Pedido) {
    if (j.auto >= 0) return;
    if (q.que === 'recargar') this.recargar(j);
    else if (q.que === 'talar') this.talar(j, q.id);
    else if (q.que === 'puerta') this.hachar(j, q.id);
    else if (q.que === 'armero') this.forzar(j, q.id);
    else if (q.que === 'levantar') this.levantar(j, q.id);
  }
  private olvidar(j: Jugador) { this.trabajos.delete(j.id); this.recargas.delete(j.id); }
  cae(j: Jugador) { this.olvidar(j); }
  seVa(j: Jugador) { this.olvidar(j); }
  private suceso(que: string, x: number, z: number, id = 0, v = 0, quien?: string) { this.m.suceder({ s: 'sis', de: 'armas', que, x: corto(x), z: corto(z), id, v: corto(v), quien }); }

  // ---------- disparar
  /** Lo llama Mundo al golpear. Devuelve false si lo que tiene en la mano no es de fuego. */
  disparar(j: Jugador) {
    const { m } = this, c = j.mochila[j.arma], f = c && objeto(c.o).fuego;
    if (!f) return false;
    if (j.pausaGolpe > 0) return true;
    const recarga = this.recargas.get(j.id);
    if (recarga && (f.cargador || !c.b)) return true;   // sin el cargador puesto no sale; la escopeta corta la recarga y tira
    this.olvidar(j);
    j.saqueo = j.tarea = null;
    j.abierto = -1;
    if (!c.b) {
      j.pausaGolpe = 0.4;
      this.suceso('clic', j.x, j.z, 0, 0, j.id);
      // con el botón apretado sigue haciendo clic, pero el aviso no se repite
      if (this.reloj - (this.avisado.get(j.id) ?? -9) > 4) m.avisar(j, balasPara(j.mochila, f) ? 'Sin balas: recargá' : 'Te quedaste sin balas', 'mal');
      this.avisado.set(j.id, this.reloj);
      return true;
    }
    c.b--;
    j.pausaGolpe = f.pausa;
    const pulso = desvio(j, f, m.hora), sabe = precision(j), tocados = new Map<Zombi, { dano: number; cabeza: boolean }>();
    let lejos = 0;
    for (let k = 0; k < f.perdigones; k++) {
      const r = j.r + (m.azar() + m.azar() + m.azar() - 1.5) * 2 * pulso, s = Math.sin(r), q = Math.cos(r), pared = this.hastaLaPared(j.x, j.z, s, q, f.alcance);
      let cerca: Zombi | null = null, d = pared + 0.25;
      for (const z of m.zombis) {
        if (z.estado === 'muerto') continue;
        const dx = z.x - j.x, dz = z.z - j.z, t = dx * s + dz * q;
        if (t < 0.1 || t > (z.estado === 'caido' ? Math.min(d, 5) : d) || Math.abs(dx * q - dz * s) > 0.36) continue;
        cerca = z;
        d = t;
      }
      lejos = Math.max(lejos, Math.min(d, pared));
      if (!cerca) continue;
      const cabeza = f.perdigones === 1 && m.azar() < 0.1 + 0.35 * sabe + (d < 3 ? 0.15 : 0) + (cerca.estado === 'caido' ? 0.4 : 0), antes = tocados.get(cerca);
      const dano = f.dano * entre(m.azar, 0.8, 1.3) * (d > f.alcance * 0.6 ? 0.65 : 1);
      tocados.set(cerca, { dano: dano + (antes?.dano ?? 0), cabeza });
    }
    m.suceder({ s: 'sis', de: 'armas', que: 'tiro', x: corto(j.x), z: corto(j.z), id: Math.round(lejos * 10), v: f.perdigones > 1 ? 1 : 0, quien: j.id });
    m.ruido(j.x, j.z, f.ruido);
    if (tocados.size) j.saber.tiros = (j.saber.tiros ?? 0) + 1;
    for (const [z, { dano, cabeza }] of tocados) this.herir(j, z, cabeza ? z.vida : dano, f, cabeza);
    return true;
  }
  private herir(j: Jugador, z: Zombi, dano: number, f: Fuego, cabeza: boolean) {
    const { m } = this, d = Math.hypot(z.x - j.x, z.z - j.z) || 1, sorpresa = !z.blanco;
    z.vida -= dano;
    z.empuje = { x: ((z.x - j.x) / d) * f.empuje, z: ((z.z - j.z) / d) * f.empuje };
    z.pausa = 0.4;
    if (z.estado !== 'caido') { z.estado = 'quieto'; if (z.vida > 0 && m.azar() < f.tumba) m.tirar(z); }
    z.blanco = j.id;
    z.alerta = MEMORIA;
    m.suceder({ s: 'sangre', x: z.x, z: z.z, r: Math.atan2(z.x - j.x, z.z - j.z), fuerte: z.vida <= 0, id: z.id, queda: corto(Math.max(0, z.vida / z.vidaMax)), sorpresa, de: j.id });
    if (cabeza) this.suceso('cabeza', z.x, z.z, z.id, 0, j.id);
    if (z.vida <= 0) m.morir(z, j);
  }
  private hastaLaPared(x: number, z: number, s: number, q: number, tope: number) {
    for (let d = 0.2; d < tope; d += 0.2) if (this.m.ciudad.en(x + s * d, z + q * d) & TAPA) return d;
    return tope;
  }

  // ---------- recargar
  /** Cambia el cargador por el más lleno de la mochila; si no hay uno mejor, mete las balas sueltas. */
  recargar(j: Jugador) {
    const { m } = this, c = j.mochila[j.arma], f = c && objeto(c.o).fuego;
    if (!f) { if (!this.cargar(j)) m.avisar(j, 'Empuñá un arma de fuego para recargarla'); return; }
    if (this.recargas.has(j.id)) return;
    if ((c.b ?? 0) >= f.caben) { m.avisar(j, 'Ya está llena'); return; }
    if (f.cargador ? !this.masLleno(j, f, c) : !cuantas(j.mochila, f.bala)) { if (!f.cargador || !this.cargar(j)) m.avisar(j, 'No te quedan balas', 'mal'); return; }
    this.empezarRecarga(j, c, f);
  }
  private empezarRecarga(j: Jugador, c: Cosa, f: Fuego) {
    this.trabajos.delete(j.id);
    j.tarea = j.saqueo = null;
    const total = f.recarga * (1 - 0.06 * j.saber.niveles.punteria);
    this.recargas.set(j.id, { c, falta: total, total, n: ++this.cuenta });
    this.suceso('recarga', j.x, j.z, 0, f.cargador ? 0 : 1, j.id);
  }
  private masLleno(j: Jugador, f: Fuego, c: Cosa) {
    let mejor: Cosa | null = null;
    for (const q of j.mochila) if (q.o === f.cargador && (q.b ?? 0) > (mejor ?? c).b!) mejor = q;
    return mejor;
  }
  private recargo(j: Jugador, c: Cosa) {
    const f = objeto(c.o).fuego!;
    if (f.cargador) {
      const q = this.masLleno(j, f, c);
      if (q) [c.b, q.b] = [q.b, c.b];
    } else if (cuantas(j.mochila, f.bala)) {
      this.m.gastar(j, f.bala);
      c.b = (c.b ?? 0) + 1;
      if (c.b < f.caben && cuantas(j.mochila, f.bala)) { this.empezarRecarga(j, c, f); return; }
    }
    this.suceso('lista', j.x, j.z, 0, f.cargador ? 0 : 1, j.id);
  }
  /** Mete balas sueltas en un cargador. Devuelve false si no hay con qué. */
  cargar(j: Jugador, cual?: Cosa) {
    const hay = () => cuantas(j.mochila, 'balas'), tope = (c: Cosa) => objeto(c.o).cargador ?? (c.o === 'pistola' ? objeto(c.o).fuego!.caben : 0), entran = (c: Cosa) => tope(c) - (c.b ?? 0);
    // primero el que está por la mitad, así queda uno lleno cuanto antes
    const c = cual && entran(cual) > 0 ? cual : j.mochila.filter((q) => entran(q) > 0).sort((a, b) => +(a.o === 'pistola') - +(b.o === 'pistola') || (b.b ?? 0) - (a.b ?? 0))[0];
    if (!c || !hay()) return false;
    const n = Math.min(entran(c), hay());
    this.olvidar(j);
    this.suceso('meter', j.x, j.z, 0, 0, j.id);
    this.m.hacer(j, n === 1 ? 'Cargar una bala' : `Cargar ${n} balas`, 0.6 + n * 0.3, () => {
      if (!j.mochila.includes(c)) return;
      const pone = Math.min(entran(c), hay());
      for (let k = 0; k < pone; k++) this.m.gastar(j, 'balas');
      c.b = (c.b ?? 0) + pone;
      this.m.avisar(j, `${objeto(c.o).nombre}: ${c.b} balas`, 'bien');
    });
    return true;
  }
  /** Tocar balas o un cargador en la mochila. Devuelve true si era de acá. */
  usar(j: Jugador, i: number) {
    const c = j.mochila[i], o = objeto(c.o);
    if (c.o === 'balas' || o.cargador) {
      if (!this.cargar(j, o.cargador ? c : undefined)) this.m.avisar(j, !cuantas(j.mochila, 'balas') ? 'No tenés balas sueltas para cargarlo' : 'No tenés un cargador con lugar');
      return true;
    }
    if (c.o === 'cartuchos') {
      if (j.mochila[j.arma]?.o === 'escopeta') this.recargar(j); else this.m.avisar(j, 'Son para una escopeta');
      return true;
    }
    if (c.o === 'llavearmero') { this.m.avisar(j, 'Abre el armero de la comisaría donde la encontraste'); return true; }
    return false;
  }

  // ---------- trabajos a los golpes: talar, romper una puerta, forzar el armero
  private empezar(j: Jugador, que: QueTrabajo, id: number, hechos: number, total: number, con: IdObjeto) {
    const t = this.trabajos.get(j.id);
    if (t?.que === que && t.id === id) return;
    this.olvidar(j);
    j.tarea = j.saqueo = null;
    j.abierto = -1;
    const i = j.mochila.findIndex((c) => c.o === con);
    if (objeto(con).arma) j.arma = i;
    this.trabajos.set(j.id, { que, id, falta: 0.25, hechos, total, vida: j.vida, x: j.x, z: j.z });
  }
  private conHacha(j: Jugador) {
    if (cuantas(j.mochila, 'hacha')) return true;
    this.m.avisar(j, 'Te falta un hacha', 'mal');
    return false;
  }
  talar(j: Jugador, id: number) {
    const a = this.m.ciudad.adornos[id];
    if (!esArbol(a) || this.talados.has(id) || Math.hypot(a.x - j.x, a.z - j.z) > 2.4 || !this.m.ciudad.alcanza(j.x, j.z, a.x, a.z) || !this.conHacha(j)) return;
    this.empezar(j, 'talar', id, this.marcas.get(id) ?? 0, hachazosPara(a, j.saber.niveles.fuerza), 'hacha');
  }
  hachar(j: Jugador, id: number) {
    const { ciudad } = this.m, p = ciudad.puertas[id];
    if (!p || ciudad.estadoPuerta(id) !== CERRADA || Math.hypot(p.x - j.x, p.z - j.z) > 2.4 || !this.conHacha(j)) return;
    const saca = this.sacaHacha(j);
    this.empezar(j, 'puerta', id, 0, Math.ceil(this.aguante(id) / saca), 'hacha');
  }
  private aguante(id: number) { return this.m.aguantan.get(id) ?? (this.m.ciudad.puertas[id].calle ? 170 : 80); }
  private sacaHacha(j: Jugador) { return 34 * (1 + 0.1 * j.saber.niveles.fuerza); }
  forzar(j: Jugador, id: number) {
    const s = this.m.ciudad.saqueables[id], con = paraForzar(j.mochila);
    if (s?.tipo !== 'armero' || this.abiertos.has(id) || !this.alcanza(j, s)) return;
    if (!con) { this.m.avisar(j, 'Te falta algo para hacer palanca: hacha, martillo, llave inglesa o destornillador', 'mal'); return; }
    this.empezar(j, 'armero', id, 0, con[1], con[0]);
  }
  private alcanza(j: Jugador, p: { x: number; z: number }) { return Math.hypot(p.x - j.x, p.z - j.z) < 2.6 && this.m.ciudad.alcanza(j.x, j.z, p.x, p.z); }

  private pasoTrabajo(j: Jugador, t: Trabajo, dt: number) {
    const { m } = this;
    if (j.muerto || j.auto >= 0 || j.anim !== 'quieto' || j.saqueo || j.tarea || Math.hypot(j.x - t.x, j.z - t.z) > 0.7 || j.vida < t.vida - 2) { this.trabajos.delete(j.id); return; }
    t.vida = Math.max(t.vida, j.vida);
    if ((t.falta -= dt) > 0) return;
    if (t.que !== 'armero' && !cuantas(j.mochila, 'hacha')) { this.trabajos.delete(j.id); return; }
    if (j.aguante < 6) { m.avisar(j, 'Estás sin aire', 'mal'); this.trabajos.delete(j.id); return; }
    t.falta = CADA;
    j.aguante -= (t.que === 'armero' ? 3.5 : 9) * (1 - 0.1 * j.saber.niveles.fisico);
    j.pausaGolpe = Math.max(j.pausaGolpe, 0.5);
    t.hechos++;
    ({ talar: () => this.hachazo(j, t), puerta: () => this.golpePuerta(j, t), armero: () => this.palanca(j, t) })[t.que]();
  }
  private gastarHacha(j: Jugador) {
    const c = j.mochila[j.arma];
    if (c?.o !== 'hacha' || this.m.azar() > 0.4 || (c.uso = (c.uso ?? 1) - 1) > 0) return;
    this.m.avisar(j, 'Se te rompió: Hacha', 'mal');
    this.m.suceder({ s: 'rompe', id: j.id });
    this.m.quitarDeMochila(j, j.arma);
  }
  private hachazo(j: Jugador, t: Trabajo) {
    const { m } = this, a = m.ciudad.adornos[t.id];
    if (this.talados.has(t.id)) { this.trabajos.delete(j.id); return; }   // lo terminó otro
    j.r = Math.atan2(a.x - j.x, a.z - j.z);
    t.hechos = (this.marcas.get(t.id) ?? 0) + 1;
    this.marcas.set(t.id, t.hechos);
    this.suceso('hachazo', a.x, a.z, t.id, j.r, j.id);
    m.ruido(a.x, a.z, 25);
    this.gastarHacha(j);
    if (t.hechos < t.total) return;
    this.trabajos.delete(j.id);
    this.voltear(t.id, this.paraDonde(a, j.r), j.id);
    m.ganar(j, 4);
  }
  /** Cae para el lado contrario al que hachó, esquivando las casas si se puede. */
  private paraDonde(a: Adorno, r: number) {
    const largo = altoDe(a) * 0.8, libre = (q: number) => this.hastaLaPared(a.x, a.z, Math.sin(q), Math.cos(q), largo), l = [0, 0.35, -0.35, 0.7, -0.7, 1.1, -1.1].map((k) => r + k + entre(this.m.azar, -0.08, 0.08));
    return angulo(l.reduce((mejor, q) => (libre(q) > libre(mejor) + 0.5 ? q : mejor)));
  }
  voltear(id: number, r: number, de: string) {
    const a = this.m.ciudad.adornos[id];
    this.marcas.delete(id);
    this.talados.set(id, { r: corto(r), n: troncosDe(a) });
    this.m.ciudad.talar(id, true);
    this.cayendo.push({ id, r, falta: 1.5, de });
  }
  /** El árbol llegó al piso: aplasta lo que haya abajo. */
  private aplastar(id: number, r: number, de: string) {
    const { m } = this, a = m.ciudad.adornos[id], alto = altoDe(a), s = Math.sin(r), q = Math.cos(r), largo = this.hastaLaPared(a.x, a.z, s, q, alto), quien = m.jugadores.get(de);
    /** 2: bajo el tronco · 1: bajo las ramas */
    const abajo = (p: { x: number; z: number }) => {
      const dx = p.x - a.x, dz = p.z - a.z, t = dx * s + dz * q, lado = Math.abs(dx * q - dz * s);
      return t < 0.3 || t > largo ? 0 : lado < 0.75 ? 2 : t > alto * 0.5 && lado < 1.7 ? 1 : 0;
    };
    for (const z of m.zombis) {
      const cuanto = z.estado === 'muerto' ? 0 : abajo(z);
      if (!cuanto) continue;
      z.vida -= cuanto === 2 ? 999 : 35;
      m.suceder({ s: 'sangre', x: z.x, z: z.z, r, fuerte: z.vida <= 0, id: z.id, queda: corto(Math.max(0, z.vida / z.vidaMax)), sorpresa: false, de });
      const por = quien ?? [...m.jugadores.values()][0];
      if (z.vida <= 0 && por) m.morir(z, por); else m.tirar(z);
    }
    for (const j of m.jugadores.values()) {
      const cuanto = j.muerto || j.auto >= 0 ? 0 : abajo(j);
      if (cuanto) { j.vida -= cuanto === 2 ? 55 : 15; m.avisar(j, 'Te cayó el árbol encima', 'mal'); }
    }
    m.ruido(a.x + s * alto * 0.5, a.z + q * alto * 0.5, 45);
  }
  levantar(j: Jugador, id: number) {
    const { m } = this, a = m.ciudad.adornos[id], t = this.talados.get(id);
    if (!t || t.n < 1 || this.cayendo.some((c) => c.id === id)) return;
    const cerca = [a, ...Array.from({ length: t.n }, (_, k) => troncoEn(a, t.r, k))].some((p) => Math.hypot(p.x - j.x, p.z - j.z) < 2.4);
    if (!cerca) return;
    if (pesoDe(j.mochila) + objeto('tronco').peso > capacidad(j)) { m.avisar(j, 'No podés con el tronco: dejá algo de la mochila', 'mal'); return; }
    t.n--;
    m.darle(j, 'tronco');
    this.suceso('levanta', j.x, j.z, id, 0, j.id);
  }
  private golpePuerta(j: Jugador, t: Trabajo) {
    const { m } = this, p = m.ciudad.puertas[t.id];
    if (m.ciudad.estadoPuerta(t.id) !== CERRADA) { this.trabajos.delete(j.id); return; }
    const queda = this.aguante(t.id) - this.sacaHacha(j);
    j.r = Math.atan2(p.x - j.x, p.z - j.z);
    this.suceso('astillas', p.x, p.z, t.id, j.r, j.id);
    m.ruido(p.x, p.z, 25);
    this.gastarHacha(j);
    if (queda > 0) { m.aguantan.set(t.id, queda); return; }
    this.trabajos.delete(j.id);
    m.aguantan.delete(t.id);
    m.tapias.delete(t.id);
    m.ciudad.ponerPuerta(t.id, ROTA);
    m.suceder({ s: 'puerta', x: p.x, z: p.z, que: 'rompe' });
  }
  private palanca(j: Jugador, t: Trabajo) {
    const { m } = this, s = m.ciudad.saqueables[t.id];
    if (this.abiertos.has(t.id) || !paraForzar(j.mochila)) { this.trabajos.delete(j.id); return; }
    this.suceso('palanca', s.x, s.z, t.id, 0, j.id);
    m.ruido(s.x, s.z, 30);
    if (t.hechos < t.total) return;
    this.trabajos.delete(j.id);
    this.abrir(t.id);
    m.avisar(j, 'El armero cedió', 'bien');
    m.ganar(j, 8);
  }

  // ---------- la comisaría
  private abrir(id: number) {
    const s = this.m.ciudad.saqueables[id];
    this.abiertos.add(id);
    this.suceso('abre', s.x, s.z, id);
  }
  /** Lo llama Mundo antes de revisar algo. El armero se abre con su llave o a la fuerza. */
  cerrado(j: Jugador, id: number) {
    const s: Saqueable | undefined = this.m.sueltos.has(id) ? undefined : this.m.ciudad.saqueables[id];
    if (s?.tipo !== 'armero' || this.abiertos.has(id) || !this.alcanza(j, s)) return false;
    const casa = this.m.ciudad.interiorEn(s.x, s.z)?.id, i = j.mochila.findIndex((c) => c.o === 'llavearmero' && c.de === casa);
    if (i < 0) { this.m.avisar(j, 'El armero tiene llave: la debe tener algún policía de acá. También se puede forzar, con ruido', 'mal'); return true; }
    this.m.quitarDeMochila(j, i);
    this.abrir(id);
    this.m.avisar(j, 'Abriste el armero con la llave', 'bien');
    return false;
  }
  private revisarComisarias() {
    const { m } = this, vivos = [...m.jugadores.values()].filter((j) => !j.muerto);
    for (const [casa, id] of this.guardias) if (!m.zombis.some((z) => z.id === id)) this.guardias.delete(casa);   // se fueron todos lejos y se guardaron: la próxima vez hay otra vez
    for (const j of vivos) for (const c of m.ciudad.interioresCerca(j.x, j.z, 45)) {
      if (c.clase === 'comisaria' && c.abajo === undefined && !this.guardias.has(c.id) && !this.vencidas.has(c.id)) this.llenar(c, vivos);
    }
  }
  /** Los policías que quedaron adentro, y alguno que nadie sacó del calabozo. */
  private llenar(c: Interior, vivos: Jugador[]) {
    const { m } = this, { cx, cz, ux, uz } = c.caja, r = crearAzar(c.edificio * 31 + m.dia);
    const lugar = (q: Interior['cuartos'][number]) => {
      const u = entre(r, q.u0 + 1, q.u1 - 1), v = entre(r, q.v0 + 1, q.v1 - 1), p = m.ciudad.libreCerca(cx + ux * u - uz * v, cz + uz * u + ux * v, 0.35);
      return vivos.some((j) => Math.hypot(j.x - p.x, j.z - p.z) < 5) ? null : p;
    };
    let conLlave = -1;
    const poner = (q: Interior['cuartos'][number], policia: boolean) => {
      const p = lugar(q);
      if (!p) return;
      const z = m.crearZombi(p.x, p.z);
      z.modelo = policia ? 6 : Math.floor(r() * 6);
      if (!policia) return;
      this.policias.add(z.id);
      if (conLlave < 0) conLlave = z.id;
    };
    const salas = c.cuartos.filter((q) => q.uso !== 'calabozo').sort((a, b) => +(b.uso === 'armeria') - +(a.uso === 'armeria') || r() - 0.5);
    for (let k = 0; k < Math.min(8, 3 + Math.round(salas.length / 3)); k++) poner(salas[k % salas.length], true);
    for (const q of c.cuartos) if (q.uso === 'calabozo' && r() < 0.75) poner(q, false);
    if (conLlave >= 0) this.guardias.set(c.id, conLlave);
  }
  muere(z: Zombi) {
    if (z.modelo !== 6) return;
    const { m } = this, r = m.azar, cosas: Cosa[] = [], deAca = this.policias.delete(z.id);
    for (const [casa, id] of this.guardias) if (id === z.id) { cosas.push({ o: 'llavearmero', n: 1, de: casa }); this.vencidas.add(casa); this.guardias.delete(casa); }
    // los de la comisaría todavía pueden tener el arma encima; los de la calle, casi nunca
    if (r() < (deAca ? 0.14 : 0.02)) cosas.push({ o: 'pistola', n: 1, uso: objeto('pistola').arma!.golpes, b: Math.floor(r() * 7) });
    if (r() < (deAca ? 0.3 : 0.06)) cosas.push({ o: 'cargador', n: 1, b: 2 + Math.floor(r() * 10) });
    if (cosas.length) this.bolsillos.push({ z, cosas });
  }

  // ---------- el tiempo
  paso(dt: number) {
    this.reloj += dt;
    const { m } = this;
    // el cuerpo aparece recién después de morir
    for (const { z, cosas } of this.bolsillos.splice(0)) {
      const b = m.sueltos.get(z.cuerpo);
      if (b) b.cosas.push(...cosas);
      else { z.cuerpo = m.sigSuelto++; m.sueltos.set(z.cuerpo, { id: z.cuerpo, x: z.x, z: z.z, cosas, tipo: 'cuerpo' }); }
    }
    for (const [id, q] of this.recargas) {
      const j = m.jugadores.get(id);
      if (!j || j.auto >= 0 || j.mochila[j.arma] !== q.c) { this.recargas.delete(id); continue; }
      if (j.anim === 'correr' || (q.falta -= dt) > 0) continue;   // corriendo no se puede: queda esperando
      this.recargas.delete(id);
      this.recargo(j, q.c);
    }
    for (const [id, t] of this.trabajos) {
      const j = m.jugadores.get(id);
      if (j) this.pasoTrabajo(j, t, dt); else this.trabajos.delete(id);
    }
    for (const c of this.cayendo) if ((c.falta -= dt) <= 0) this.aplastar(c.id, c.r, c.de);
    if (this.cayendo.length) this.cayendo = this.cayendo.filter((c) => c.falta > 0);
    if ((this.espera -= dt) <= 0) { this.espera = 1; this.revisarComisarias(); }
  }

  // ---------- pantalla y guardado
  foto(j: Jugador | undefined): FotoArmas {
    const q = j && this.recargas.get(j.id), t = j && this.trabajos.get(j.id);
    return {
      t: this.lista(),
      a: [...this.abiertos],
      ...(q ? { b: ['Recargando', corto(q.total), q.n] as [string, number, number] } : t ? { b: [NOMBRE[t.que], 0, corto(t.hechos / t.total)] as [string, number, number] } : {}),
    };
  }
  private lista() { return [...this.talados].map(([id, { r, n }]): [number, number, number] => [id, r, n]); }
  guardar() { return { adornos: this.m.ciudad.adornos.length, talados: this.lista(), marcas: [...this.marcas], abiertos: [...this.abiertos], vencidas: [...this.vencidas] }; }
  restaurar(g: unknown) {
    const { ciudad } = this.m, v = (g && typeof g === 'object' ? g : {}) as Record<string, unknown>, lista = (q: unknown): unknown[] => (Array.isArray(q) ? q : []);
    const numeros = (q: unknown, n: number): q is number[] => Array.isArray(q) && q.length === n && q.every((k) => typeof k === 'number' && Number.isFinite(k));
    // si cambió el mapa, los números ya no son los mismos árboles
    if (v.adornos === ciudad.adornos.length) {
      for (const q of lista(v.talados)) if (numeros(q, 3) && esArbol(ciudad.adornos[q[0]])) {
        this.talados.set(q[0], { r: q[1], n: Math.max(0, Math.min(troncosDe(ciudad.adornos[q[0]]), Math.floor(q[2]))) });
        ciudad.talar(q[0], true);
      }
      for (const q of lista(v.marcas)) if (numeros(q, 2) && esArbol(ciudad.adornos[q[0]]) && !this.talados.has(q[0])) this.marcas.set(q[0], Math.max(0, Math.floor(q[1])));
    }
    for (const id of lista(v.abiertos)) if (typeof id === 'number' && ciudad.saqueables[id]?.tipo === 'armero') this.abiertos.add(id);
    for (const id of lista(v.vencidas)) if (typeof id === 'number' && ciudad.interiores[id]?.clase === 'comisaria') this.vencidas.add(id);
  }
}
