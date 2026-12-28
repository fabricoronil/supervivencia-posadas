import type { Ciudad } from '../reglas/ciudad';
import { LUGARES, metaDe, MISIONES, type Avance, type IdLugar } from '../reglas/misiones';
import type { Foto, Orden } from '../reglas/mundo';
import { Mapa, type Base, type Marca } from './mapas';
import { BOTIN, objeto, PESO_MAXIMO, pesoDe, type Cosa } from '../reglas/objetos';
import { Guia } from './guia';
import { GRUPOS, mejora, ordenada, sirve } from './mochila';
import { Rapido } from './rapido';
import { Animos } from './animos';
import { pintarCiudad } from './cartografia';
import { COMERCIOS, icono, vestir } from './iconos';
import { clima } from '../reglas/clima';

export const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const nuevo = (t: string, clase = '', texto = '') => { const e = document.createElement(t); if (clase) e.className = clase; if (texto) e.textContent = texto; return e; };
export const TECLAS: [string, string][] = [['WASD', 'moverse'], ['Mouse', 'mirar (atrás no se ve)'], ['Shift', 'correr (hace ruido)'], ['Clic', 'golpear'], ['R', 'empujar (o clic derecho)'], ['E', 'revisar y agarrar todo · abrir puertas'], ['1 2 3', 'comer, tomar, curarse'], ['4', 'cambiar de arma'], ['V', 'subir o bajar del auto'], ['W S A D', 'en auto: acelerar, frenar y doblar · Espacio: freno'], ['I', 'mochila'], ['F', 'linterna'], ['N', 'silenciar'], ['M', 'mapa: rueda acerca, arrastrar mueve, clic marca'], ['Q / C', 'girar la vista'], ['Rueda o + −', 'acercar o alejar la cámara'], ['Esc', 'pausa e invitar']];

/** Todo lo que se ve encima del juego: estado, misiones, mochila, mapa y avisos. */
export class Hud {
  sigo = ''; readonly fondo: HTMLCanvasElement; private firma = ''; private firmaM = ''; private esc: number; mochilaAbierta = false; mapaAbierto = false;
  private rapido = new Rapido(); private animos = new Animos(); private cuento = { id: '', hasta: 0 }; private guia: Guia;
  private base: Base; private mini: Mapa; private grande: Mapa;
  constructor(private ciudad: Ciudad, private lugares: Record<IdLugar, { x: number; z: number }>, private orden: (o: Orden) => void) {
    this.guia = new Guia(ciudad, lugares);
    this.esc = 2800 / (ciudad.x1 - ciudad.x0); vestir(); this.barra(); this.leyenda();
    // en el celular, un dibujo más chico: cuida la memoria
    this.fondo = pintarCiudad(ciudad, matchMedia('(pointer: coarse)').matches ? 2800 : 4096);
    const calles: Base['calles'] = []; for (const c of ciudad.mapa.calles) if (c.n) for (let i = 0; i + 3 < c.p.length; i += 2) { const [ax, az, bx, bz] = c.p.slice(i, i + 4), largo = Math.hypot(bx - ax, bz - az); if (largo > 25) calles.push({ x: (ax + bx) / 2, z: (az + bz) / 2, a: Math.atan2(bz - az, bx - ax), n: c.n, largo }); }
    this.base = { fondo: this.fondo, esc: this.fondo.width / (ciudad.x1 - ciudad.x0), x0: ciudad.x0, z1: ciudad.z1, sitios: this.sitios(), calles: calles.sort((a, b) => b.largo - a.largo), marca: null, alMarcar: () => {} };
    const con = (id: string) => ({ volver: $(`${id}-volver`), mas: $(`${id}-mas`), menos: $(`${id}-menos`) });
    this.mini = new Mapa($<HTMLCanvasElement>('minimapa'), this.base, 1.3, { chico: true, gira: true, ...con('mini') }); this.grande = new Mapa($<HTMLCanvasElement>('mapa-lienzo'), this.base, 1.1, { chico: false, gira: false, ...con('mapa') });
    $('todo').onclick = () => { if (this.abierto >= 0) this.orden({ o: 'tomarTodo', id: this.abierto }); };
  }
  private abierto = -1;
  /** Los botones de la izquierda, en la computadora, mandan la misma tecla que dicen. */
  private barra() {
    for (const b of document.querySelectorAll<HTMLElement>('[data-tecla]')) {
      b.tabIndex = -1;
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        for (const t of ['keydown', 'keyup']) dispatchEvent(new KeyboardEvent(t, { code: b.dataset.tecla }));
      });
    }
  }
  /** La referencia del mapa grande: qué es cada marca, cada signo y cómo se usa. */
  private leyenda() {
    const l = $('leyenda'), fila = (muestra: HTMLElement, t: string) => { const d = nuevo('div', 'fila-mapa'); d.append(muestra, nuevo('span', '', t)); return d; };
    const punto = (color: string) => { const i = nuevo('i', 'punto'); i.style.background = color; return i; };
    l.append(nuevo('h3', '', 'Referencias'));
    for (const [c, t] of [['#f0573a', 'Vos'], ['#7cc4e4', 'Los demás'], ['#f0b541', 'Tu misión'], ['#ff8fc4', 'Tu marca']]) l.append(fila(punto(c), t));
    const p = nuevo('i', 'entrada'); l.append(fila(p, 'Se puede entrar'), nuevo('h3', '', 'Comercios'));
    for (const q of Object.values(COMERCIOS)) { const i = nuevo('i', 'comercio'); i.style.background = q.color; i.innerHTML = `<svg viewBox="0 0 24 24"><path d="${q.d}" fill="#f8f4ea"/></svg>`; l.append(fila(i, q.nombre)); }
    l.append(nuevo('p', 'ayuda', 'Acercá para ver más comercios.'), nuevo('h3', '', 'Cómo se usa'));
    for (const t of ['Rueda: acercar', 'Arrastrar: mover', 'Clic: poner o sacar tu marca', 'M: cerrar']) l.append(nuevo('p', 'ayuda', t));
  }
  /** Lo que el mapa nombra o marca con un signo: comercios, iglesias, museos y plazas. */
  private sitios(): Base['sitios'] {
    const l: Base['sitios'] = this.ciudad.mapa.lugares.map((q) => ({ x: q.x, z: q.z, t: q.t, n: q.n }));
    const conocidos = Object.values(this.lugares);
    return l.filter((q) => q.t !== 'referencia' || !conocidos.some((c) => Math.hypot(c.x - q.x, c.z - q.z) < 25));
  }
  /** El tamaño en que se cuentan `aMapa` y `deMapa`, que no depende de con cuánto detalle se pintó el fondo. */
  get medidas(): [number, number] { return [2800, Math.round((this.ciudad.z1 - this.ciudad.z0) * this.esc)]; }
  deMapa(px: number, py: number): [number, number] { return [px / this.esc + this.ciudad.x0, this.ciudad.z1 - py / this.esc]; }
  aMapa(x: number, z: number): [number, number] { return [(x - this.ciudad.x0) * this.esc, (this.ciudad.z1 - z) * this.esc]; }
  /** Adónde hay que ir para la misión que se está siguiendo. */
  destino(ms: Avance[]): { x: number; z: number; nombre: string } | null {
    const a = ms.find((m) => m.id === this.sigo && !m.hecha); return this.guia.destino(a);
  }
  /** El dibujito del tiempo, al lado de la hora. */
  private cielo(f: Foto) {
    const k = clima(f.dia, f.hora), n = k.lluvia > 0.15 ? 'lluvia' : k.nubes > 0.5 ? 'nube' : f.hora > 19.5 || f.hora < 6 ? 'luna' : 'sol', e = $('tiempo');
    if (e.dataset.ico === n) return;
    e.dataset.ico = n;
    e.innerHTML = icono(n);
  }
  actualizar(f: Foto, yoId: string, x: number, z: number, giro: number, mira: number) {
    const h = Math.floor(f.hora), m = Math.floor((f.hora - h) * 60); $('hora').textContent = `${h}:${String(m - (m % 5)).padStart(2, '0')}`; $('dia').textContent = `Día ${f.dia}`; this.cielo(f);
    if (f.yo) this.estado(f);
    this.guia.mirar(f, x, z); this.misiones(f.misiones); this.guia.dibujar(this.destino(f.misiones), giro);
    this.mapas(f, yoId, { x, z, giro, mira });
  }
  private estado(f: Foto) {
    const y = f.yo!, c = $('estado');
    const filas: [string, string, number][] = [['vida', 'Vida', y.vida], ['hambre', 'Hambre', y.hambre], ['sed', 'Sed', y.sed], ['aire', 'Aire', y.aguante]];
    if (!c.children.length) c.append(...filas.map(([id, n]) => {
      const e = nuevo('div', `signo ${id}`);
      e.innerHTML = `<u></u>${icono(id)}`;
      e.append(nuevo('span', '', n));
      return e;
    }));
    filas.forEach(([, n, v], i) => {
      const e = c.children[i] as HTMLElement, dice = `${n}: ${Math.round(v)} de 100`;
      if (e.title === dice) return;
      e.title = e.ariaLabel = dice;
      e.style.setProperty('--v', `${v}%`);
      e.classList.toggle('bajo', v < 25);
    });
    this.animos.actualizar(y);
    this.rapido.actualizar(y);
    const a = y.mochila[y.arma];
    if (!document.body.classList.contains('manejando')) this.enMano(a);
    this.abierto = y.abierto?.id ?? -1;
    $('bolsillos').hidden = !(this.mochilaAbierta || y.abierto);
    $('suelo').hidden = !y.abierto;
    const fi = JSON.stringify([y.mochila, y.arma, y.abierto]);
    if (fi === this.firma) return;
    this.firma = fi;
    if (y.abierto) {
      const id = y.abierto.id, cosas = y.abierto.cosas;
      $('suelo-nombre').textContent = BOTIN[y.abierto.tipo]?.nombre ?? 'Bolso';
      $('suelo-cosas').replaceChildren(...cosas.map((q) => {
        const pide = this.pide.includes(q.o), mejor = !!objeto(q.o).arma && mejora(q.o, a);
        const b = this.renglon(q, mejor ? `mejor que la tuya · ${sirve(q)}` : pide ? `para la misión · ${sirve(q)}` : sirve(q));
        b.classList.toggle('mejor', mejor);
        b.classList.toggle('pedida', pide);
        b.onclick = () => this.orden({ o: 'tomar', id, cosa: q.o });
        return b;
      }));
      if (!cosas.length) $('suelo-cosas').append(nuevo('p', 'ayuda', 'No queda nada.'));
    }
    const peso = pesoDe(y.mochila);
    $('peso').classList.toggle('lleno', peso > PESO_MAXIMO * 0.85);
    $('peso').textContent = `${peso.toFixed(1)} / ${PESO_MAXIMO} kg`;
    $('carga').style.setProperty('--v', `${Math.min(100, (peso / PESO_MAXIMO) * 100)}%`);
    $('mochila').replaceChildren(...ordenada(y.mochila).flatMap(({ c: q, i, g }, k, l) => {
      const b = this.renglon(q, (y.arma === i ? 'en la mano · ' : '') + sirve(q)), d = nuevo('button', 'dejar', 'Dejar');
      b.classList.toggle('puesta', y.arma === i);
      b.onclick = () => this.orden({ o: 'usar', i });
      b.oncontextmenu = (e) => { e.preventDefault(); if (!document.body.classList.contains('tactil')) this.orden({ o: 'dejar', i }); };
      d.ariaLabel = `Dejar ${objeto(q.o).nombre}`;
      d.onclick = () => this.orden({ o: 'dejar', i });
      return [...(k && l[k - 1].g === g ? [] : [nuevo('p', 'grupo', GRUPOS[g])]), b, d];
    }));
  }
  /** Un renglón de la mochila o de lo que se revisa: dibujo, nombre, para qué sirve y cuánto pesa. */
  private renglon(q: Cosa, detalle: string) {
    const b = nuevo('button'), o = objeto(q.o), d = nuevo('span', 'dibujo'), n = nuevo('span', 'cosa');
    d.innerHTML = icono(q.o);
    n.append(nuevo('b', '', o.nombre + (q.n > 1 ? ` ×${q.n}` : '')), nuevo('small', '', detalle));
    if (o.arma) { const u = nuevo('u', 'desgaste'); u.style.setProperty('--v', `${((q.uso ?? o.arma.golpes) / o.arma.golpes) * 100}%`); n.append(u); }
    b.append(d, n, nuevo('em', '', `${(o.peso * q.n).toFixed(1)} kg`));
    return b;
  }
  /** El arma que se tiene en la mano y cuánto le queda. */
  private enMano(a: Cosa | undefined) {
    const c = $('arma'), arma = a && objeto(a.o).arma, queda = arma ? Math.round(((a.uso ?? 0) / arma.golpes) * 100) : 0;
    const dice = arma ? `${objeto(a.o).nombre} · ${queda}%` : 'A mano limpia';
    if (c.textContent === dice) return;
    c.replaceChildren(nuevo('span', '', dice));
    if (!arma) return;
    const u = nuevo('u', 'desgaste');
    u.style.setProperty('--v', `${queda}%`);
    c.append(u);
  }
  /** Lo que pide el paso de la misión que se sigue. */
  private pide: string[] = [];
  private misiones(l: Avance[]) {
    const activas = l.filter((a) => !a.hecha && (() => { const r = MISIONES.find((m) => m.id === a.id)!.requiere; return !r || l.find((q) => q.id === r)!.hecha; })());
    if (!activas.some((a) => a.id === this.sigo)) this.sigo = activas[0]?.id ?? '';
    const sigue = activas.find((a) => a.id === this.sigo), paso = sigue && MISIONES.find((m) => m.id === sigue.id)!.pasos[sigue.paso];
    this.pide = paso && 'cosas' in paso ? paso.cosas : [];
    // la historia se lee al empezar cada misión y después se guarda; en la computadora vuelve al pasar el mouse
    const ahora = performance.now(); if (this.cuento.id !== this.sigo) this.cuento = { id: this.sigo, hasta: ahora + 14000 };
    $('misiones').classList.toggle('contada', ahora > this.cuento.hasta);
    const firma = JSON.stringify([activas, this.sigo]); if (firma === this.firmaM) return; this.firmaM = firma; const c = $('misiones');
    if (!activas.length) { c.replaceChildren(nuevo('h3', '', 'Cumplieron todas las misiones')); return; }
    c.replaceChildren(...activas.map((a) => { const m = MISIONES.find((q) => q.id === a.id)!, p = m.pasos[a.paso], art = nuevo('article', a.id === this.sigo ? 'sigo' : ''), t = nuevo('p', '', p.texto), meta = metaDe(p); if (meta > 1) t.prepend(nuevo('span', 'cuanto', `${a.cuenta}/${meta}${p.tipo === 'aguantar' ? ' s' : ''}`)); art.append(nuevo('h3', '', m.nombre)); if (a.id === this.sigo) art.append(nuevo('p', 'cuento', m.cuento)); art.append(t); art.onclick = () => { this.sigo = a.id; this.firmaM = ''; }; return art; }));
  }
  private mapas(f: Foto, yoId: string, yo: { x: number; z: number; giro: number; mira: number }) {
    const d = this.destino(f.misiones), otros = f.jugadores.filter((j) => j.id !== yoId).map((j): Marca => ({ x: j.x, z: j.z, color: '#7cc4e4', radio: 5, texto: j.n, borde: true })), meta: Marca[] = d ? [{ x: d.x, z: d.z, color: '#f0b541', radio: 6, texto: d.nombre, borde: true }] : [];
    this.mini.actualizar(yo, [...f.bolsos.map((b): Marca => ({ x: b.x, z: b.z, color: '#d8c9a8', radio: 3 })), ...meta, ...otros]);
    if (this.mapaAbierto) this.grande.actualizar(yo, [...(Object.keys(LUGARES) as IdLugar[]).filter((k) => LUGARES[k].nombre !== d?.nombre).map((k): Marca => ({ ...this.lugares[k], color: '#f4efe2', radio: 4, texto: LUGARES[k].nombre.replace(' (Costanera)', '') })), ...meta, ...otros]);
    const m = this.base.marca; $('mini-lejos').textContent = m ? `Tu marca: ${Math.round(Math.hypot(m.x - yo.x, m.z - yo.z))} m` : '';
  }
  /** El lugar que marcó el jugador en el mapa, si marcó alguno. */
  get marca() { return this.base.marca; }
  aviso(t: string, clase = '') { const e = nuevo('div', clase, t), c = $('avisos'); c.append(e); while (c.children.length > 4) c.firstChild!.remove(); setTimeout(() => e.remove(), clase === 'mision' ? 5500 : 3200); }
}
