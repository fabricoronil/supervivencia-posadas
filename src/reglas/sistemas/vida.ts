/**
 * La vida de cada casa: quiénes quedaron adentro, las luces, lo que se hace con los muebles y cómo se revisa.
 * Qué pasó en cada una sale de ../historias.ts. Los muebles se nombran con un número (casa × 1000 + su lugar).
 */
import { aTierra, lejania } from '../altura';
import { DENTRO, TAPA, type Saqueable } from '../ciudad';
import { AGUANTA_FRIO, COMIDAS, SE_PUDRE } from '../comidas';
import { azarDe, habitantesDe, historiaDe, historiaEn, lucesDe } from '../historias';
import { alFrente, brillosDe, cuartoEn, deCaja, dondeLaNota, hastaMueble, llavesDe, muebleDe } from '../hogar';
import { CERRADA, type Interior, type TipoMueble } from '../interiores';
import { SEGUNDOS_POR_HORA, oscuridad, type Jugador, type Mundo, type Zombi } from '../mundo';
import { armarBotin, cuantas, esObjeto, nueva, objeto, sumarCosa, type Cosa } from '../objetos';
import type { Pedido, Sistema } from './index';

const APARECEN = 34, SE_OLVIDAN = 72, TOPE = 16;   // metros, metros y cuántos zombis de casas a la vez
const DORMIDO = 1e6;                               // segundos en el piso de uno que todavía no te oyó
const VER = 85;                                    // hasta dónde se le cuenta a una pantalla cómo está una casa
export const HORAS_VELA = 6, VELOCIDAD_SUENO = 24;

export const SIENTA: TipoMueble[] = ['sofa', 'sillon', 'sillas', 'mesa', 'banco', 'inodoro'];
export const ACUESTA: TipoMueble[] = ['cama', 'catre', 'colchon', 'camilla'];
export const CANILLA: TipoMueble[] = ['mesada', 'lavabo', 'ducha'];
export const LAVA: TipoMueble[] = ['lavabo', 'ducha'];
export const COCINA: TipoMueble[] = ['hornalla', 'parrilla'];
export const SUENA: TipoMueble[] = ['tele', 'radio'];

/** Cuánto se tarda en abrir cada cosa y en sacar lo que tiene, en segundos. */
const TARDA: Record<string, [abrir: number, cosa: number]> = {
  heladera: [0.8, 0.5], alacena: [0.9, 0.55], ropero: [1.1, 0.8], banio: [0.7, 0.45], cajonera: [0.9, 0.6], mesaluz: [0.6, 0.4], deposito: [1.3, 0.9], altar: [0.9, 0.6], altarcito: [0.8, 0.6],
  lavarropas: [0.9, 0.6], taller: [1.1, 0.8], juguetes: [1, 0.6], valija: [1.1, 0.6], parrilla: [0.6, 0.6], auto: [1.6, 0.8], tacho: [1.1, 0.7],
};
const COMUN: [number, number] = [1.2, 0.65];
/** Lo que se busca más rápido sabiendo: mecánica en un taller, primeros auxilios en un botiquín. */
const SABE: Record<string, 'mecanica' | 'curar' | 'construir'> = { taller: 'mecanica', auto: 'mecanica', nafta: 'mecanica', ferreteria: 'construir', deposito: 'construir', banio: 'curar', farmacia: 'curar', clinica: 'curar' };

export interface FotoVida {
  /** 1 si todavía hay luz en la ciudad, y 1 si sale agua. */
  l: 0 | 1; a: 0 | 1;
  /** Casas que no tienen las luces como al empezar: un bit por cuarto. */
  c: [casa: number, cuartos: number][];
  v: [casa: number, cuarto: number, x: number, z: number][];
  /** Teles y radios que se prendieron, o se apagaron. */
  p: number[];
  /** Muebles que quedaron abiertos, y los que todavía tienen algo sin mirar. */
  b: number[]; q: number[];
  /** Quién está sentado (0) o acostado (1), y dónde. */
  u: [jugador: string, como: 0 | 1, mueble: number][];
  /** El tiempo está pasando rápido porque duermen todos. */
  d?: 1;
}

export class Vida implements Sistema {
  /** Hora (contada desde el día 0) en que se corta la luz de la ciudad. */
  private corte = 0;
  readonly luces = new Map<number, number>();
  readonly velas = new Map<string, { casa: number; cuarto: number; x: number; z: number; hasta: number }>();
  readonly prendidos = new Set<number>();
  readonly muertos = new Map<number, number>();
  /** Lo que falta sacar de cada lugar que se empezó a revisar. */
  readonly resto = new Map<number, Cosa[]>();
  private leidos = new Set<number>();
  private preparadas = new Set<number>();
  readonly activas = new Map<number, Set<number>>();
  readonly usos = new Map<string, { como: 0 | 1; id: number; lleva: number }>();
  private hermanas: Map<number, number> | null = null;
  private espera = 0;
  private rapido = false;
  constructor(private m: Mundo) {}

  // ---------- la luz y el agua de la ciudad
  get ahora() { return this.m.dia * 24 + this.m.hora; }
  get cortan() { return (this.corte ||= 24 * (4 + Math.floor(this.m.r() * 4)) + this.m.r() * 24); }
  set cortan(h: number) { this.corte = h; }
  get hayLuz() { return this.ahora < this.cortan; }
  /** El agua del tanque alcanza un día más. */
  get hayAgua() { return this.ahora < this.cortan + 24; }
  private mascara(c: Interior) { return this.luces.get(c.id) ?? lucesDe(c); }
  prendida(c: Interior, cuarto: number) { return this.hayLuz && (this.mascara(c) >> cuarto & 1) === 1; }
  iluminado(c: Interior, cuarto: number) { return this.prendida(c, cuarto) || this.velas.has(`${c.id},${cuarto}`); }
  suena(id: number) { return this.hayLuz && this.prendidos.has(id); }

  // ---------- lo que pide un jugador
  hacer(j: Jugador, { que, id, v }: Pedido) {
    if (j.auto >= 0) return;
    if (que === 'levantar') { this.usos.delete(j.id); return; }
    if (que === 'luz' || que === 'vela') { this.luz(j, id, v, que === 'vela'); return; }
    const q = this.aMano(j, id);
    if (!q) return;
    const { m } = q, es = (l: TipoMueble[]) => l.includes(m.t);
    if (que === 'sentar' && es(SIENTA)) this.usar(j, id, 0);
    else if (que === 'acostar' && es(ACUESTA)) this.acostar(j, id);
    else if (que === 'aparato' && es(SUENA)) {
      if (!this.hayLuz) { this.m.avisar(j, 'No hay luz: no prende', 'mal'); return; }
      if (!this.prendidos.delete(id)) this.prendidos.add(id);
      this.avisa('aparato', m.x, m.z, id);
    } else if (que === 'agua' && es(CANILLA)) this.agua(j, m.x, m.z, v === 1);
    else if (que === 'lavar' && es(LAVA)) this.lavar(j, m.x, m.z, m.t === 'ducha');
    else if (que === 'cocinar' && es(COCINA)) this.cocinar(j, m, v);
    else if (que === 'nota') {
      if (dondeLaNota(q.casa) !== q.i) return;
      this.m.sucesos.push({ s: 'sis', de: 'vida', que: 'nota', x: m.x, z: m.z, id: q.casa.id, para: j.id });
      if (!this.leidos.has(id)) { this.leidos.add(id); this.m.ganar(j, 2); }
    } else if (que === 'libro' && m.t === 'biblioteca') {
      if (this.leidos.has(id)) { this.m.avisar(j, 'Ya leíste lo que valía la pena de acá'); return; }
      this.m.hacer(j, 'Leer un libro', 9, () => { this.leidos.add(id); this.m.ganar(j, 12); this.m.avisar(j, 'Aprendiste algo: +12 de experiencia', 'bien'); });
      this.avisa('hoja', m.x, m.z);
    }
  }
  /** El mueble, si está al alcance y sin una pared en el medio. */
  aMano(j: { x: number; z: number }, id: number) {
    const q = muebleDe(this.m.ciudad, id);
    if (!q || hastaMueble(q.m, j.x, j.z) > 1.5 || this.m.ciudad.interiorEn(j.x, j.z) !== q.casa) return null;
    const p = alFrente(q.m, 0.2);
    return this.m.ciudad.seVe(j.x, j.z, p.x, p.z) || this.m.ciudad.seVe(j.x, j.z, q.m.x, q.m.z) ? q : null;
  }
  private avisa(que: string, x: number, z: number, id?: number, v?: number) { this.m.sucesos.push({ s: 'sis', de: 'vida', que, x, z, id, v }); }
  private luz(j: Jugador, casa: number, cuarto: number, vela: boolean) {
    const c = this.m.ciudad.casa(casa);
    if (!c?.cuartos[cuarto]) return;
    if (vela) {
      const donde = this.m.ciudad.interiorEn(j.x, j.z) === c && cuartoEn(c, j.x, j.z) === cuarto, i = j.mochila.findIndex((q) => q.o === 'vela'), k = `${casa},${cuarto}`;
      if (!donde) return;
      if (this.velas.delete(k)) { this.avisa('llave', j.x, j.z); return; }
      if (i < 0) { this.m.avisar(j, 'No tenés velas', 'mal'); return; }
      this.m.quitarDeMochila(j, i);
      this.velas.set(k, { casa, cuarto, x: j.x + Math.sin(j.r) * 0.4, z: j.z + Math.cos(j.r) * 0.4, hasta: this.ahora + HORAS_VELA });
      this.avisa('fosforo', j.x, j.z);
      return;
    }
    const l = llavesDe(this.m.ciudad, c).find((q) => q.cuarto === cuarto);
    if (!l || Math.hypot(l.x - j.x, l.z - j.z) > 2.2 || !this.m.ciudad.seVe(j.x, j.z, l.x + l.nx * 0.4, l.z + l.nz * 0.4)) return;
    this.luces.set(casa, this.mascara(c) ^ (1 << cuarto));
    this.avisa('llave', l.x, l.z);
    if (!this.hayLuz) this.m.avisar(j, 'No pasa nada: cortaron la luz', 'mal');
  }
  private usar(j: Jugador, id: number, como: 0 | 1) {
    if ([...this.usos].some(([q, u]) => u.id === id && q !== j.id && como === 1)) { this.m.avisar(j, 'Ya hay alguien ahí'); return; }
    j.saqueo = j.tarea = null;
    j.abierto = -1;
    j.anim = 'quieto';
    this.usos.set(j.id, { como, id, lleva: 0 });
    this.avisa(como ? 'acuesta' : 'sienta', j.x, j.z);
  }
  private acostar(j: Jugador, id: number) {
    if (this.peligro(j)) { this.m.avisar(j, 'Hay zombis cerca: así no se puede dormir', 'mal'); return; }
    if (j.sangra) { this.m.avisar(j, 'Estás sangrando: vendate antes de dormir', 'mal'); return; }
    this.usar(j, id, 1);
  }
  private peligro(j: Jugador) {
    return this.m.zombis.some((z) => z.estado !== 'muerto' && (z.blanco === j.id || (Math.hypot(z.x - j.x, z.z - j.z) < 12 && this.m.ciudad.seVe(z.x, z.z, j.x, j.z))));
  }
  private agua(j: Jugador, x: number, z: number, llenar: boolean) {
    if (!this.hayAgua) { this.m.avisar(j, 'La canilla hace ruido y no sale nada', 'mal'); this.avisa('seca', x, z); return; }
    if (llenar && !cuantas(j.mochila, 'botella')) { this.m.avisar(j, 'No tenés botellas vacías', 'mal'); return; }
    if (!llenar && j.sed > 96) { this.m.avisar(j, 'No tenés sed'); return; }
    this.avisa('canilla', x, z);
    this.m.hacer(j, llenar ? 'Llenar las botellas' : 'Tomar agua', llenar ? 1 + 0.6 * cuantas(j.mochila, 'botella') : 1.6, () => {
      if (!llenar) { j.sed = Math.min(100, j.sed + 40); this.m.avisar(j, 'Tomaste agua de la canilla', 'bien'); return; }
      const n = cuantas(j.mochila, 'botella');
      for (let i = 0; i < n; i++) { this.m.gastar(j, 'botella'); this.m.darle(j, 'agua'); }
      this.m.avisar(j, n > 1 ? `Llenaste ${n} botellas` : 'Llenaste la botella', 'bien');
    });
  }
  private lavar(j: Jugador, x: number, z: number, ducha: boolean) {
    if (!this.hayAgua) { this.m.avisar(j, 'No sale agua', 'mal'); this.avisa('seca', x, z); return; }
    this.avisa(ducha ? 'ducha' : 'canilla', x, z);
    this.m.hacer(j, ducha ? 'Ducharte' : 'Lavarte', ducha ? 5 : 2.5, () => {
      let sirvio = false;
      for (const h of j.salud.heridas) if (!h.limpia && !h.mordida) { h.riesgo = Math.max(0, h.riesgo - (ducha ? 8 : 5)); sirvio = true; }
      if (ducha) { j.aguante = 100; j.salud.fiebre = j.salud.infectado ? j.salud.fiebre : Math.max(0, j.salud.fiebre - 6); }
      this.m.sistemas.sangre.lavar(j, ducha);
      this.m.sucesos.push({ s: 'sis', de: 'vida', que: 'limpio', x: j.x, z: j.z, quien: j.id });
      this.m.avisar(j, sirvio ? 'Te lavaste la sangre y las heridas: menos riesgo de infección' : ducha ? 'Una ducha: quedaste como nuevo' : 'Te lavaste la cara y las manos', 'bien');
    });
  }
  private cocinar(j: Jugador, q: { t: TipoMueble; x: number; z: number }, cual: number) {
    const c = COMIDAS[cual];
    if (!c || !(c.en as TipoMueble[]).includes(q.t)) return;
    const falta = () => c.pide.filter((o) => !cuantas(j.mochila, o));
    if (falta().length) { this.m.avisar(j, `Te falta: ${falta().map((o) => objeto(o).nombre.toLowerCase()).join(', ')}`, 'mal'); return; }
    this.avisa('fuego', q.x, q.z, undefined, c.segundos);
    this.m.hacer(j, `Cocinar: ${c.nombre}`, c.segundos, () => {
      if (falta().length) return;
      for (const o of c.pide) this.m.gastar(j, o);
      this.m.darle(j, c.da);
      if (c.vuelve) this.m.darle(j, c.vuelve);
      this.m.ganar(j, 4);
      this.m.ruido(q.x, q.z, 9);   // el olor también llama
      this.m.avisar(j, `Listo: ${c.nombre}`, 'bien');
    });
  }

  // ---------- revisar
  tiempo(j: Jugador, id: number): number {
    const s = this.m.sueltos.get(id);
    if (s) return s.tipo ? 0.9 : 0.3;
    if (this.m.contenidos.has(id) && !this.resto.has(id)) return 0.3;
    return this.tarda(j, this.m.ciudad.saqueables[id], this.resto.has(id) ? 1 : 0);
  }
  private tarda(j: Jugador, s: Saqueable, cual: 0 | 1) {
    const sabe = SABE[s.tipo], rapido = 1 - 0.09 * (sabe ? j.saber.niveles[sabe] : 0) - 0.03 * j.saber.niveles.fisico;
    return (TARDA[s.tipo] ?? COMUN)[cual] * Math.max(0.45, rapido) * (this.aOscuras(j) ? 1.5 : 1);
  }
  /** Sin luz y de noche se busca a tientas. */
  aOscuras(j: Jugador) {
    if (j.luz || oscuridad(this.m.hora) < 0.6) return false;
    const c = this.m.ciudad.interiorEn(j.x, j.z);
    return !!c && !this.iluminado(c, cuartoEn(c, j.x, j.z));
  }
  /** Pasó el tiempo: sale una cosa, y si queda algo se sigue buscando. */
  encontrar(j: Jugador) {
    const { m } = this, id = j.saqueo!.id;
    j.saqueo = null;
    if (!m.contenedor(id)) return;
    if (!m.sueltos.has(id)) {
      const s = m.ciudad.saqueables[id];
      if (!m.contenidos.has(id)) {
        m.contenidos.set(id, []);
        this.resto.set(id, this.botin(j, s));
        this.avisa('abre', s.x, s.z, id);
      }
      const l = this.resto.get(id), c = l?.shift();
      if (c) {
        sumarCosa(m.contenidos.get(id)!, c);
        this.avisa('sale', s.x, s.z, id);
        m.ruido(s.x, s.z, 3);
      }
      if (l?.length) { const t = this.tarda(j, s, 1); j.saqueo = { id, falta: t, total: t }; } else this.resto.delete(id);
    }
    if (m.cosasDe(id).length) j.abierto = id;
    else if (!j.saqueo) { j.abierto = -1; m.avisar(j, 'No quedó nada'); }
  }
  /** Lo que hay en un lugar que nadie revisó: según qué es y qué pasó en esa casa. */
  botin(j: Jugador, s: Saqueable): Cosa[] {
    const { m } = this, r = () => m.r(), casa = s.casa === undefined ? null : m.ciudad.casa(s.casa), h = casa && historiaEn(casa);
    let l = armarBotin(s.tipo, r);
    if (h) {
      if (h.saqueada) l = l.filter(() => r() > h.saqueada!);
      const seguro = h.hay?.[s.tipo] ?? [];
      for (const o of seguro) if (r() < 0.8 / Math.max(1, Math.sqrt(this.cuantosHay(casa, s.tipo)))) sumarCosa(l, nueva(o, r));
    }
    if (s.tipo === 'heladera' && this.ahora > this.cortan + AGUANTA_FRIO) {
      const antes = l.length;
      l = l.filter((c) => !SE_PUDRE.includes(c.o));
      if (l.length < antes) m.avisar(j, 'Qué olor: sin luz se pudrió la comida', 'mal');
    }
    l.push(...m.sistemas.autos.llavesEn(s.id));   // la del auto de esta casa
    return l;
  }
  private cuantosHay(c: Interior, tipo: string) { return c.escondites.filter((q) => q.tipo === tipo).length; }

  // ---------- el tiempo
  paso(dt: number) {
    this.dormir(dt);
    if ((this.espera -= dt) > 0) return;
    this.espera = 0.25;
    for (const id of this.resto.keys()) if (!this.m.contenidos.has(id)) this.resto.delete(id);
    for (const [k, v] of this.velas) if (v.hasta < this.ahora) this.velas.delete(k);
    this.despertarCerca();
    this.llamar(0.25);
  }
  private dormir(dt: number) {
    const { m } = this;
    for (const [id, u] of this.usos) {
      const j = m.jugadores.get(id);
      if (!j || j.muerto || j.auto >= 0 || j.anim !== 'quieto' || (j.tarea && u.como) || j.saqueo || !this.aMano(j, u.id)) { this.usos.delete(id); continue; }
      u.lleva += dt;
      j.aguante = Math.min(100, j.aguante + dt * (u.como ? 14 : 10));   // descansando se recupera antes
      if (u.como && this.peligro(j)) this.despertar(j, 'Te despertaste: hay algo ahí');
    }
    const vivos = [...m.jugadores.values()].filter((j) => !j.muerto), duermen = vivos.filter((j) => this.usos.get(j.id)?.como === 1 && this.usos.get(j.id)!.lleva > 1.5);
    this.rapido = vivos.length > 0 && duermen.length === vivos.length;
    for (const j of duermen) {
      const u = this.usos.get(j.id)!, k = this.rapido ? VELOCIDAD_SUENO : 1;
      j.vida = Math.min(100, j.vida + dt * k * (j.hambre > 15 && j.sed > 15 ? 0.11 : 0));
      // con el tiempo rápido, el cuerpo gasta menos que despierto
      j.hambre = Math.max(0, j.hambre - dt * (k - 1) * 0.035);
      j.sed = Math.max(0, j.sed - dt * (k - 1) * 0.045);
      if (j.hambre <= 3 || j.sed <= 3) { this.despertar(j, j.sed <= 3 ? 'Te despertó la sed' : 'Te despertó el hambre'); continue; }
      const horas = ((u.lleva - 1.5) * k) / SEGUNDOS_POR_HORA;
      if (this.rapido && (horas >= 9 || (horas > 3 && m.hora >= 7 && m.hora < 12))) this.despertar(j, 'Dormiste bien', 'bien');
    }
    if (this.rapido) {
      const antes = m.hora;
      m.hora += (dt * (VELOCIDAD_SUENO - 1)) / SEGUNDOS_POR_HORA;
      if (antes < 7 && m.hora >= 7) m.hora = 6.9999;   //  el amanecer lo cuenta el mundo, que hay una misión que lo espera
      if (m.hora >= 24) { m.hora -= 24; m.dia++; }
    }
  }
  private despertar(j: Jugador, texto: string, clase: 'bien' | 'mal' = 'mal') {
    if (!this.usos.delete(j.id)) return;
    this.m.avisar(j, texto, clase);
    this.avisa('despierta', j.x, j.z);
  }
  /** Un ruido: levanta a los que estaban tirados y despierta a los que duermen. */
  ruido(_x: number, _z: number, radio: number, llega: (x: number, z: number) => number) {
    for (const q of this.m.zombis) if (q.estado === 'caido' && q.piso >= DORMIDO && llega(q.x, q.z) > 0.3) this.levantar(q);
    if (radio < 5) return;
    for (const [id, u] of this.usos) { const j = u.como === 1 && this.m.jugadores.get(id); if (j && llega(j.x, j.z) > 0.4) this.despertar(j, 'Te despertó un ruido'); }
  }
  private levantar(z: Zombi) { z.piso = z.t + 0.2 + this.m.r() * 0.9; }
  private despertarCerca() {
    // el que estaba quieto en su casa y vio a alguien, arranca
    for (const z of this.m.zombis) if (z.pausa > 100 && (z.blanco || z.destino)) z.pausa = 0;
    for (const z of this.m.zombis) if (z.estado === 'caido' && z.piso >= DORMIDO) {
      if (z.blanco) { this.levantar(z); continue; }
      for (const j of this.m.jugadores.values()) if (!j.muerto && Math.hypot(j.x - z.x, j.z - z.z) < (j.luz ? 3.2 : 1.9) && this.m.r() < 0.12 && this.m.ciudad.seVe(z.x, z.z, j.x, j.z)) { this.levantar(z); break; }
    }
  }
  private turno = 0;
  /** La luz prendida de noche y las teles llaman a los que andan cerca. */
  private llamar(dt: number) {
    if ((this.turno -= dt) > 0) return;
    this.turno = 1.5;
    const { m } = this, vivos = [...m.jugadores.values()].filter((j) => !j.muerto);
    for (const id of this.prendidos) {
      const q = this.hayLuz && muebleDe(m.ciudad, id);
      if (q && vivos.some((j) => Math.hypot(j.x - q.m.x, j.z - q.m.z) < 80)) m.ruido(q.m.x, q.m.z, q.m.t === 'radio' ? 20 : 16, null);
    }
    if (oscuridad(m.hora) < 0.5) return;
    const libres = m.zombis.filter((z) => z.estado !== 'muerto' && z.estado !== 'caido' && !z.blanco && !z.destino && !(m.ciudad.en(z.x, z.z) & DENTRO));
    for (const z of libres) {
      if (m.r() > 0.25) continue;
      let mejor: { x: number; z: number } | null = null, d = 26;
      for (const c of m.ciudad.casasCerca(z.x, z.z, 26)) for (const b of brillosDe(m.ciudad, c)) {
        const x = b.x + b.nx * 1.1, y = aTierra(b.z) + b.nz * 1.1, k = Math.hypot(x - z.x, y - z.z);
        if (k < d && (this.prendida(c, b.cuarto) || (k < 10 && this.iluminado(c, b.cuarto))) && m.ciudad.seVe(z.x, z.z, x, y, TAPA)) { d = k; mejor = { x, z: y }; }
      }
      if (mejor && d > 2) z.destino = mejor;
    }
  }

  // ---------- quiénes quedaron adentro
  private hermanasDe(edificio: number) {
    if (!this.hermanas) { this.hermanas = new Map(); for (const c of [...this.m.ciudad.interiores, ...this.m.ciudad.altos]) this.hermanas.set(c.edificio, (this.hermanas.get(c.edificio) ?? 0) + 1); }
    return this.hermanas.get(edificio) ?? 1;
  }
  /** Lo llama Mundo.poblar: los de cada casa aparecen cuando alguien se acerca. */
  poblar(vivos: Jugador[]) {
    const { m } = this, vistas = new Set<Interior>();
    for (const j of vivos) for (const c of m.ciudad.casasCerca(j.x, j.z, APARECEN)) if (c.clase === 'casa') vistas.add(c);
    let hay = 0;
    const porId = new Map(m.zombis.map((z) => [z.id, z]));
    for (const [casa, ids] of this.activas) {
      const c = m.ciudad.casa(casa), lejos = vivos.every((j) => lejania({ x: c.caja.cx, z: c.caja.cz }, j) > SE_OLVIDAN);
      for (const id of ids) {
        const z = porId.get(id);
        if (!z || z.estado === 'muerto') { ids.delete(id); continue; }
        if (lejos && vivos.every((j) => lejania(z, j) > 45)) { m.sacarZombi(m.zombis.indexOf(z)); ids.delete(id); } else hay++;
      }
      if (lejos && !ids.size) this.activas.delete(casa);
    }
    for (const c of vistas) {
      if (this.activas.has(c.id) || vivos.every((j) => lejania({ x: c.caja.cx, z: c.caja.cz }, j) - c.caja.largo / 2 > APARECEN)) continue;
      this.preparar(c);
      const n = habitantesDe(c, this.hermanasDe(c.edificio)) - (this.muertos.get(c.id) ?? 0);
      // si alguien ya está adentro, no le aparecen en la cara
      if (n > 0 && !vivos.some((j) => m.ciudad.interiorEn(j.x, j.z) === c)) {
        if (hay + n > TOPE) continue;
        hay += n;
        this.activas.set(c.id, new Set(this.ubicar(c, n)));
      } else this.activas.set(c.id, new Set());
    }
  }
  /** La primera vez que alguien se acerca: las tablas de las que se atrincheraron. */
  private preparar(c: Interior) {
    if (this.preparadas.has(c.id)) return;
    this.preparadas.add(c.id);
    const h = historiaEn(c), { ciudad, tapias } = this.m;
    if (h?.puertas === 'atrincherada') for (const id of c.puertas.slice(0, 2)) if (ciudad.estadoPuerta(id) === CERRADA && !tapias.has(id)) tapias.set(id, 1);
  }
  private ubicar(c: Interior, n: number): number[] {
    const { m } = this, h = historiaDe(c.edificio), r = azarDe(c, 6), ids: number[] = [];
    const donde = c.cuartos.map((q, i) => ({ q, i })).filter(({ q }) => !h.donde || h.donde.includes(q.uso)), lista = donde.length ? donde : c.cuartos.map((q, i) => ({ q, i }));
    // una familia queda junta: todos en uno o dos cuartos
    const juntos = [lista[Math.floor(r() * lista.length)], lista[Math.floor(r() * lista.length)]];
    for (let k = 0; k < n; k++) for (let intento = 0; intento < 14; intento++) {
      const { q, i } = juntos[r() < 0.75 ? 0 : 1], p = deCaja(c, q.u0 + 0.6 + r() * Math.max(0.1, q.u1 - q.u0 - 1.2), q.v0 + 0.6 + r() * Math.max(0.1, q.v1 - q.v0 - 1.2));
      if (!m.ciudad.entra(p.x, p.z) || cuartoEn(c, p.x, p.z) !== i || m.ciudad.interiorEn(p.x, p.z) !== c) continue;
      const z = m.crearZombi(p.x, p.z);
      z.pausa = DORMIDO;   // se queda donde está hasta que ve u oye algo
      if (r() < (h.tirados ?? 0)) { z.estado = 'caido'; z.piso = DORMIDO; }
      ids.push(z.id);
      break;
    }
    return ids;
  }
  muere(z: Zombi) { for (const [casa, ids] of this.activas) if (ids.delete(z.id)) this.muertos.set(casa, (this.muertos.get(casa) ?? 0) + 1); }
  cae(j: Jugador) { this.usos.delete(j.id); }
  seVa(j: Jugador) { this.usos.delete(j.id); }

  // ---------- la foto y lo que se guarda
  foto(j: Jugador | undefined): FotoVida {
    const { ciudad, contenidos } = this.m, cerca = (casa: number) => { const c = ciudad.casa(casa)?.caja; return !!c && (!j || lejania({ x: c.cx, z: c.cz }, j) < VER); };
    const deCasa = (id: number) => { const s = ciudad.saqueables[id]; return !!s && (!j || Math.hypot(s.x - j.x, s.z - j.z) < 45); };
    return {
      l: this.hayLuz ? 1 : 0, a: this.hayAgua ? 1 : 0,
      c: [...this.luces].filter(([c]) => cerca(c)),
      v: [...this.velas.values()].filter((v) => cerca(v.casa)).map((v) => [v.casa, v.cuarto, Math.round(v.x * 100) / 100, Math.round(v.z * 100) / 100]),
      p: this.hayLuz ? [...this.prendidos].filter((id) => cerca(Math.floor(id / 1000))) : [],
      b: [...contenidos.keys()].filter((id) => ciudad.saqueables[id]?.mueble !== undefined && deCasa(id)),
      q: [...this.resto.keys()].filter(deCasa),
      u: [...this.usos].map(([k, u]) => [k, u.como, u.id]),
      ...(this.rapido ? { d: 1 as const } : {}),
    };
  }
  guardar() {
    return { corte: Math.round(this.cortan * 100) / 100, casas: this.m.ciudad.interiores.length, luces: [...this.luces], velas: [...this.velas.values()], prendidos: [...this.prendidos], muertos: [...this.muertos], resto: [...this.resto], leidos: [...this.leidos], preparadas: [...this.preparadas] };
  }
  restaurar(g: unknown) {
    const v = g as Partial<ReturnType<Vida['guardar']>> | null;
    if (!v || typeof v !== 'object') return;
    if (typeof v.corte === 'number' && v.corte > 0) this.corte = v.corte;
    const n = this.m.ciudad.interiores.length;
    if (v.casas !== n) return;   // otro mapa: los números de casa ya no son los mismos
    const casa = (x: unknown): x is number => Number.isInteger(x) && (x as number) >= 0 && (x as number) < n + this.m.ciudad.altos.length, lista = (l: unknown) => (Array.isArray(l) ? l : []) as unknown[];
    const pares = (l: unknown) => lista(l).filter((q): q is [number, number] => Array.isArray(q) && casa(q[0]) && Number.isInteger(q[1]) && q[1] >= 0);
    for (const [c, k] of pares(v.luces)) this.luces.set(c, k);
    for (const [c, k] of pares(v.muertos)) this.muertos.set(c, k);
    for (const q of lista(v.velas) as { casa: number; cuarto: number; x: number; z: number; hasta: number }[]) if (q && casa(q.casa) && [q.cuarto, q.x, q.z, q.hasta].every((k) => Number.isFinite(k))) this.velas.set(`${q.casa},${q.cuarto}`, { ...q });
    for (const [de, a] of [[v.prendidos, this.prendidos], [v.leidos, this.leidos]] as const) for (const id of lista(de)) if (muebleDe(this.m.ciudad, id as number)) a.add(id as number);
    for (const id of lista(v.preparadas)) if (casa(id)) this.preparadas.add(id);
    for (const q of lista(v.resto) as [number, Cosa[]][]) if (Array.isArray(q) && this.m.ciudad.saqueables[q[0]] && Array.isArray(q[1])) this.resto.set(q[0], q[1].filter((c) => c && esObjeto(c.o) && Number.isInteger(c.n) && c.n > 0));
  }
}
