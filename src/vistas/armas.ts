/** Lo que se ve, suena y se puede hacer con armas de fuego y hacha. Las reglas están en src/reglas/sistemas/armas.ts. */
import './armas.css';
import { enDibujo } from '../reglas/altura';
import { culatazo, posar } from '../dibujo/apuntar';
import { Disparos } from '../dibujo/disparos';
import { Tala } from '../dibujo/tala';
import type { Accion } from '../pantallas/acciones';
import { icono } from '../pantallas/iconos';
import { CERRADA } from '../reglas/interiores';
import type { Foto } from '../reglas/mundo';
import { cuantas, objeto } from '../reglas/objetos';
import { balasPara, esArbol, paraForzar, troncoEn, type FotoArmas } from '../reglas/sistemas/armas';
import type { Contexto, SucesoDeSistema, Vista } from './index';

const CUADRO = 10;   // metros: para no recorrer los miles de árboles en cada cuadro
const ARBOL = { arbol: 'el árbol', lapacho: 'el lapacho', palma: 'la palmera' } as Record<string, string>;

export class VistaArmas implements Vista {
  private disparos: Disparos;
  private tala: Tala;
  private arboles = new Map<string, number[]>();
  private armeros: number[];
  private talados: FotoArmas['t'] = [];
  private abiertos: number[] = [];
  private primera = true;
  private boton = document.createElement('button');
  private labor = document.createElement('div');
  private barra = document.createElement('u');
  private texto = document.createElement('span');
  /** La recarga avanza sola entre foto y foto: cuál es y cuándo empezó. */
  private hace: { n: number; desde: number } | null = null;
  private t = 0;
  constructor(private c: Contexto) {
    const { ciudad, escena } = c;
    this.disparos = new Disparos(escena);
    this.tala = new Tala(escena, ciudad, (id, r) => this.pego(id, r));
    ciudad.adornos.forEach((a, id) => {
      if (!esArbol(a)) return;
      const k = this.clave(a.x, a.z), l = this.arboles.get(k);
      if (l) l.push(id); else this.arboles.set(k, [id]);
    });
    this.armeros = ciudad.saqueables.filter((s) => s.tipo === 'armero').map((s) => s.id);
    // los brazos se acomodan después de que la animación movió los huesos
    let antes = performance.now();
    escena.escena.onAfterAnimationsObservable.add(() => {
      const ya = performance.now(), dt = Math.min(0.1, (ya - antes) / 1000);
      antes = ya;
      for (const p of c.gente.vivos.values()) if (p.armaId && objeto(p.armaId).fuego && p.nodo.isEnabled()) posar(p, dt);
    });
    this.labor.id = 'labor';
    this.labor.hidden = true;
    this.labor.append(this.texto, this.barra);
    this.boton.id = 't-recargar';
    this.boton.type = 'button';
    this.boton.hidden = true;
    this.boton.tabIndex = -1;
    this.boton.title = this.boton.ariaLabel = 'Recargar';
    this.boton.innerHTML = icono('recargar');
    // al apoyar, así anda con el otro pulgar caminando
    this.boton.addEventListener('pointerdown', (e) => { e.preventDefault(); dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyH' })); dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyH' })); });
    document.getElementById('hud')!.append(this.labor, this.boton);
  }
  private clave(x: number, z: number) { return `${Math.floor(x / CUADRO)},${Math.floor(z / CUADRO)}`; }
  private get enMano() { const y = this.c.foto?.yo; return y?.mochila[y.arma]; }

  tiro() {
    const a = this.enMano, f = a && objeto(a.o).fuego;
    return f ? { alcance: f.alcance, pausa: f.pausa } : null;
  }
  tecla(code: string, baja: boolean) {
    if (code !== 'KeyH') return false;
    if (baja && this.c.auto < 0) this.c.hacer('armas', 'recargar');
    return true;
  }

  recibir(mio: unknown, f: Foto) {
    const q = mio as FotoArmas | undefined;
    if (!q) return;
    this.abiertos = q.a;
    if (q.t !== this.talados) {
      this.talados = q.t;
      const van = new Set(q.t.map(([id]) => id));
      for (const id of [...this.tala.ids]) if (!van.has(id)) { this.tala.sacar(id); this.c.ciudad.talar(id, false); }
      for (const [id, r, n] of q.t) {
        const nuevo = !this.primera && ![...this.tala.ids].includes(id), a = this.c.ciudad.adornos[id];
        if (!esArbol(a)) continue;
        this.c.ciudad.talar(id, true);   // en línea, la ciudad de esta computadora todavía no lo sabe
        this.tala.poner(id, r, n, nuevo);
        if (nuevo) this.c.sonido.arbol(Math.max(0.1, this.c.vol(a.x, a.z)), this.c.lado(a.x, a.z));
      }
    }
    this.primera = false;
    this.mostrarLabor(q.b);
    const y = f.yo, a = y?.mochila[y.arma], fuego = a && objeto(a.o).fuego;
    this.boton.hidden = !fuego;
    this.boton.classList.toggle('pide', !!fuego && !a.b && balasPara(y!.mochila, fuego) > 0);
  }
  private mostrarLabor(b: FotoArmas['b']) {
    this.labor.hidden = !b;
    if (!b) { this.hace = null; return; }
    const [texto, segundos, va] = b;
    if (this.texto.textContent !== texto) this.texto.textContent = texto;
    if (segundos && this.hace?.n !== va) this.hace = { n: va, desde: this.t };
    this.barra.style.width = `${Math.min(1, segundos ? (this.t - this.hace!.desde) / segundos : va) * 100}%`;
  }

  private quien(id?: string) {
    const p = id ? this.c.gente.vivos.get(id) : undefined, mio = !!id && id === this.c.partida?.yo;
    return { p, mio, r: mio ? this.c.yo.r : p?.mr ?? 0 };
  }
  suceso(s: SucesoDeSistema) {
    const { sonido, escena } = this.c, v = this.c.vol(s.x, s.z), lado = this.c.lado(s.x, s.z), { p, mio, r } = this.quien(s.quien), d = enDibujo(s.x, s.z);
    if (s.que === 'tiro') {
      const escopeta = s.v === 1, largo = (s.id ?? 0) / 10, f = objeto(escopeta ? 'escopeta' : 'pistola').fuego!, lejos = Math.hypot(s.x - this.c.yo.x, s.z - this.c.yo.z);
      const boca = escopeta ? 1.15 : 0.95, desde = p ? { x: p.x, z: p.z } : d, en = enDibujo(desde.x, desde.z);
      if (!p || p.nodo.isEnabled()) this.disparos.tiro(en.x + Math.sin(r) * boca, en.y + 1.42, en.z + Math.cos(r) * boca, r, Math.max(0.2, largo - boca), escopeta, largo < f.alcance - 0.5, lejos < 25);
      if (p) culatazo(p, escopeta ? 1.4 : 1);
      sonido.tiro(mio ? 1 : Math.max(0.12, 1 - lejos / 120), escopeta, mio ? 0 : lado);   // un tiro se oye mucho más lejos que lo demás
      if (mio) escena.temblar(escopeta ? 0.34 : 0.17);
    } else if (s.que === 'clic') sonido.clic(v);
    else if (s.que === 'recarga') sonido.recarga(0.8 * v, s.v === 1);
    else if (s.que === 'lista') sonido.lista(0.8 * v);
    else if (s.que === 'meter') sonido.recarga(0.6 * v, true);
    else if (s.que === 'hachazo' || s.que === 'astillas') {
      p?.golpe();
      const atras = (s.v ?? 0) + Math.PI;
      if (v > 0) this.disparos.astillas(d.x + Math.sin(atras) * 0.3, d.y + 0.95, d.z + Math.cos(atras) * 0.3, atras);
      sonido.hachazo(v, lado);
      if (mio) escena.temblar(0.1);
    } else if (s.que === 'palanca') { p?.golpe(); sonido.palanca(v, lado); if (mio) escena.temblar(0.08); }
    else if (s.que === 'abre') sonido.lista(v);
    else if (s.que === 'levanta') sonido.revisar();
    else if (s.que === 'cabeza') { this.c.sangre.salpicar(s.x, s.z, r, true); }
  }
  /** Un árbol llegó al piso. */
  private pego(id: number, r: number) {
    const a = this.c.ciudad.adornos[id], lejos = 4.6, x = a.x + Math.sin(r) * lejos, z = a.z + Math.cos(r) * lejos, v = this.c.vol(x, z), d = enDibujo(x, z);
    if (v <= 0) return;
    this.disparos.hojas(d.x, d.z);
    this.c.escena.temblar(0.45 * v);
  }

  cuadro(dt: number) {
    this.t += dt;
    this.disparos.animar(dt);
    this.tala.animar(dt, this.c.yo);
  }
  acciones(): Accion[] {
    const { yo, ciudad, foto } = this.c, y = foto?.yo, l: Accion[] = [];
    if (!y || !this.labor.hidden) return l;
    const a = (p: { x: number; z: number }) => Math.hypot(p.x - yo.x, p.z - yo.z), hacer = (que: string, id: number) => () => this.c.hacer('armas', que, id);
    if (cuantas(y.mochila, 'hacha')) {
      let id = -1, d = 2;
      for (let i = -1; i <= 1; i++) for (let k = -1; k <= 1; k++) for (const q of this.arboles.get(this.clave(yo.x + i * CUADRO, yo.z + k * CUADRO)) ?? []) if (!ciudad.talados.has(q) && a(ciudad.adornos[q]) < d) { id = q; d = a(ciudad.adornos[q]); }
      if (id >= 0 && ciudad.alcanza(yo.x, yo.z, ciudad.adornos[id].x, ciudad.adornos[id].z)) l.push({ id: `talar ${id}`, texto: `Talar ${ARBOL[ciudad.adornos[id].t]}`, icono: 'hacha', d, hacer: hacer('talar', id) });
      const p = ciudad.puertaAMano(yo.x, yo.z, 1.9);
      if (p && ciudad.estadoPuerta(p.id) === CERRADA) l.push({ id: `hachar ${p.id}`, texto: 'Romper la puerta a hachazos', icono: 'romper', d: a(p) + 0.01, aparte: true, hacer: hacer('puerta', p.id) });
    }
    for (const [id, r, n] of this.talados) {
      const t = ciudad.adornos[id];
      if (!n || a(t) > 9 || this.tala.cayendo(id)) continue;
      const d = Math.min(...Array.from({ length: n }, (_, k) => a(troncoEn(t, r, k))));
      if (d < 1.9) l.push({ id: `levantar ${id}`, texto: `Levantar un tronco (${n})`, icono: 'tronco', d, hacer: hacer('levantar', id) });
    }
    for (const id of this.armeros) {
      const s = ciudad.saqueables[id], d = a(s);
      if (d < 2.2 && !this.abiertos.includes(id) && paraForzar(y.mochila) && ciudad.alcanza(yo.x, yo.z, s.x, s.z)) l.push({ id: `armero ${id}`, texto: 'Forzar el armero (hace ruido)', icono: 'herramienta', d: d + 0.01, aparte: true, hacer: hacer('armero', id) });
    }
    return l;
  }
  terminar() {
    this.tala.limpiar();
    for (const [id] of this.talados) this.c.ciudad.talar(id, false);
    this.talados = [];
    this.abiertos = [];
    this.primera = true;
    this.hace = null;
    this.labor.hidden = this.boton.hidden = true;
    this.disparos.limpiar();
  }
}
