import type { Ciudad } from '../reglas/ciudad';
import { LUGARES, metaDe, MISIONES, type Avance, type IdLugar } from '../reglas/misiones';
import type { Foto, Orden } from '../reglas/mundo';
import { Mapa, type Base, type Marca } from './mapas';
import { BOTIN, objeto, type Cosa } from '../reglas/objetos';
import { color, Ficha } from './ficha';
import { Guia } from './guia';
import { mejora, sirve } from './mochila';
import { Rapido } from './rapido';

export const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const nuevo = (t: string, clase = '', texto = '') => { const e = document.createElement(t); if (clase) e.className = clase; if (texto) e.textContent = texto; return e; };
export const TECLAS: [string, string][] = [['WASD', 'moverse'], ['Mouse', 'mirar (atrás no se ve)'], ['Shift', 'correr (hace ruido)'], ['Clic', 'golpear'], ['R', 'empujar (o clic derecho)'], ['E', 'revisar y agarrar todo · abrir puertas'], ['1 2 3', 'comer, tomar, curarse'], ['4', 'cambiar de arma'], ['V', 'subir o bajar del auto'], ['G', 'mirar el auto: abrirlo, nafta, ruedas, motor'], ['W S A D', 'en auto: acelerar, frenar y doblar · Espacio: freno'], ['I', 'mochila, ropa, salud, habilidades y fabricar'], ['F', 'linterna'], ['N', 'silenciar'], ['M', 'mapa: rueda acerca, arrastrar mueve, clic marca'], ['Q / C', 'girar la vista'], ['Rueda', 'acercar'], ['Esc', 'pausa e invitar']];

/** Todo lo que se ve encima del juego: estado, misiones, mochila, mapa y avisos. */
export class Hud {
  sigo = ''; readonly fondo: HTMLCanvasElement; private firma = ''; private firmaM = ''; private esc: number; mochilaAbierta = false; mapaAbierto = false;
  private rapido = new Rapido(); private guia: Guia; private ficha: Ficha;
  private base: Base; private mini: Mapa; private grande: Mapa;
  constructor(private ciudad: Ciudad, private lugares: Record<IdLugar, { x: number; z: number }>, private orden: (o: Orden) => void) {
    this.guia = new Guia(ciudad, lugares);
    this.ficha = new Ficha((o) => this.orden(o));
    this.esc = 2800 / (ciudad.x1 - ciudad.x0); this.fondo = this.pintarMapa();
    const calles: Base['calles'] = []; for (const c of ciudad.mapa.calles) if (c.n) for (let i = 0; i + 3 < c.p.length; i += 2) { const [ax, az, bx, bz] = c.p.slice(i, i + 4), largo = Math.hypot(bx - ax, bz - az); if (largo > 25) calles.push({ x: (ax + bx) / 2, z: (az + bz) / 2, a: Math.atan2(bz - az, bx - ax), n: c.n, largo }); }
    this.base = { fondo: this.fondo, esc: this.esc, x0: ciudad.x0, z1: ciudad.z1, calles: calles.sort((a, b) => b.largo - a.largo), marca: null, alMarcar: () => {} };
    const con = (id: string) => ({ volver: $(`${id}-volver`), mas: $(`${id}-mas`), menos: $(`${id}-menos`) });
    this.mini = new Mapa($<HTMLCanvasElement>('minimapa'), this.base, 1.1, { redondo: true, gira: true, ...con('mini') }); this.grande = new Mapa($<HTMLCanvasElement>('mapa-lienzo'), this.base, 0.55, { redondo: false, gira: false, ...con('mapa') });
    $('todo').onclick = () => { if (this.abierto >= 0) this.orden({ o: 'tomarTodo', id: this.abierto }); };
  }
  private abierto = -1;
  private pintarMapa() {
    const c = document.createElement('canvas'), m = this.ciudad.mapa, s = this.esc; c.width = 2800; c.height = Math.round((this.ciudad.z1 - this.ciudad.z0) * s); const g = c.getContext('2d')!;
    const via = (p: number[], cerrar = false) => { g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo((p[i] - this.ciudad.x0) * s, (this.ciudad.z1 - p[i + 1]) * s); if (cerrar) g.closePath(); };
    g.fillStyle = '#3a2b23'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#4b5a37'; for (const v of m.verdes) { via(v.p, true); g.fill(); }
    g.fillStyle = '#28455a'; via(m.rio, true); g.fill(); g.lineJoin = g.lineCap = 'round'; for (const q of m.calles) { g.strokeStyle = { asfalto: '#8a8178', hormigon: '#9a9184', adoquin: '#a08a68', tierra: '#94634a' }[q.s]; g.lineWidth = Math.max(1, q.a * s * (q.a > 6 ? 1 : 0.6)); via(q.p); g.stroke(); }
    const conPuerta = new Set(this.ciudad.interiores.map((c) => m.edificios[c.edificio])); g.lineWidth = 1; g.strokeStyle = '#2a1f19'; for (const e of m.edificios) { g.fillStyle = conPuerta.has(e) ? '#8f6b4a' : e.t === 'rosadita' || e.t === 'catedral' ? '#c98472' : e.n > 4 ? '#8a7060' : '#66503f'; via(e.p, true); g.fill(); g.stroke(); }
    const k = this.ciudad.muelle; g.strokeStyle = g.fillStyle = '#b09a78'; g.lineWidth = 4 * s; via([k.x, k.z, k.ox, k.oz]); g.stroke(); g.beginPath(); g.arc((k.x - this.ciudad.x0) * s, (this.ciudad.z1 - k.z) * s, k.r * s, 0, 6.29); g.fill();
    return c;
  }
  deMapa(px: number, py: number): [number, number] { return [px / this.esc + this.ciudad.x0, this.ciudad.z1 - py / this.esc]; }
  aMapa(x: number, z: number): [number, number] { return [(x - this.ciudad.x0) * this.esc, (this.ciudad.z1 - z) * this.esc]; }
  /** Adónde hay que ir para la misión que se está siguiendo. */
  destino(ms: Avance[]): { x: number; z: number; nombre: string } | null {
    const a = ms.find((m) => m.id === this.sigo && !m.hecha); return this.guia.destino(a);
  }
  actualizar(f: Foto, yoId: string, x: number, z: number, giro: number, mira: number) {
    const h = Math.floor(f.hora), m = Math.floor((f.hora - h) * 60); $('hora').textContent = `${h}:${String(m - (m % 5)).padStart(2, '0')}`; $('dia').textContent = `Día ${f.dia}`;
    if (f.yo) this.estado(f);
    this.guia.mirar(f, x, z); this.misiones(f.misiones); this.guia.dibujar(this.destino(f.misiones), giro);
    this.mapas(f, yoId, { x, z, giro, mira });
  }
  private estado(f: Foto) {
    const y = f.yo!, filas: [string, number, string][] = [['Vida', y.vida, '#c8452f'], ['Hambre', y.hambre, '#c98d3f'], ['Sed', y.sed, '#4f93b8'], ['Aire', y.aguante, '#9aa96b']], males = this.males(y), firma = JSON.stringify([filas.map((q) => Math.round(q[1])), males.map((d) => d.textContent)]);
    const c = $('estado'); if (c.dataset.f !== firma) { c.dataset.f = firma; c.replaceChildren(...males, ...filas.flatMap(([n, v, col]) => { const i = nuevo('i'), u = nuevo('u'); u.style.cssText = `width:${v}%;background:${col}`; i.append(u); i.title = String(Math.round(v)); return [nuevo('span', v < 25 ? 'bajo' : '', n), i]; })); }
    this.rapido.actualizar(y);
    this.ficha.actualizar(y);
    const a = y.mochila[y.arma]; $('arma').textContent = a ? `${objeto(a.o).icono} ${objeto(a.o).nombre} · ${Math.round(((a.uso ?? 0) / objeto(a.o).arma!.golpes) * 100)}%` : '✊ A mano limpia';
    this.abierto = y.abierto?.id ?? -1; $('bolsillos').hidden = !(this.mochilaAbierta || y.abierto); $('suelo').hidden = !y.abierto;
    const fi = JSON.stringify([y.mochila, y.arma, y.abierto]); if (fi === this.firma) return; this.firma = fi;
    const boton = (q: Cosa, extra = '') => { const b = nuevo('button'), o = objeto(q.o); if (q.c !== undefined) b.style.borderLeft = `4px solid ${color(q.c)}`; b.append(nuevo('span', '', o.icono), nuevo('span', '', o.nombre + (q.n > 1 ? ` ×${q.n}` : '')), nuevo('small', '', extra)); return b; };
    if (y.abierto) { const id = y.abierto.id; $('suelo-nombre').textContent = BOTIN[y.abierto.tipo]?.nombre ?? 'Bolso'; $('suelo-cosas').replaceChildren(...y.abierto.cosas.map((q) => { const pide = this.pide.includes(q.o), mejor = !!objeto(q.o).arma && mejora(q.o, a), b = boton(q, mejor ? `mejor · daño ${objeto(q.o).arma!.dano}` : pide ? `★ ${sirve(q)}` : sirve(q)); b.classList.toggle('mejor', mejor); b.classList.toggle('pedida', pide); b.onclick = () => this.orden({ o: 'tomar', id, cosa: q.o }); return b; })); }
  }
  /** Lo que anda mal, en un renglón: en el celular quedan solo los dibujos. */
  private males(y: NonNullable<Foto['yo']>) {
    const l: [string, string][] = [];
    if (y.sangra) l.push(['🩸', 'Sangrando']);
    if (y.salud.infectado && y.salud.fiebre >= 5) l.push(['🤒', `Fiebre ${Math.round(y.salud.fiebre)}%`]);
    if (y.salud.heridas.some((h) => !h.mordida)) l.push(['🐾', 'Rasguño']);
    if (y.hambre < 25) l.push(['🍗', y.hambre < 12 ? 'Muerto de hambre' : 'Con hambre']);
    if (y.sed < 25) l.push(['💧', y.sed < 12 ? 'Muerto de sed' : 'Con sed']);
    if (!l.length) return [];
    const d = nuevo('div', 'sangra');
    for (const [icono, t] of l) { const s = nuevo('span', '', icono); s.title = t; s.append(nuevo('em', 'solo-pc', ` ${t}`)); d.append(s); }
    return [d];
  }
  /** Lo que pide el paso de la misión que se sigue. */
  private pide: string[] = [];
  private misiones(l: Avance[]) {
    const activas = l.filter((a) => !a.hecha && (() => { const r = MISIONES.find((m) => m.id === a.id)!.requiere; return !r || l.find((q) => q.id === r)!.hecha; })());
    if (!activas.some((a) => a.id === this.sigo)) this.sigo = activas[0]?.id ?? '';
    const sigue = activas.find((a) => a.id === this.sigo), paso = sigue && MISIONES.find((m) => m.id === sigue.id)!.pasos[sigue.paso];
    this.pide = paso && 'cosas' in paso ? paso.cosas : [];
    const firma = JSON.stringify([activas, this.sigo]); if (firma === this.firmaM) return; this.firmaM = firma; const c = $('misiones');
    if (!activas.length) { c.replaceChildren(nuevo('h3', '', 'Cumplieron todas las misiones')); return; }
    c.replaceChildren(...activas.map((a) => { const m = MISIONES.find((q) => q.id === a.id)!, p = m.pasos[a.paso], art = nuevo('article', a.id === this.sigo ? 'sigo' : ''), t = nuevo('p', '', p.texto), meta = metaDe(p); if (meta > 1) t.prepend(nuevo('span', 'cuanto', `${a.cuenta}/${meta}${p.tipo === 'aguantar' ? ' s' : ''}`)); art.append(nuevo('h3', '', m.nombre)); if (a.id === this.sigo) art.append(nuevo('p', 'cuento', m.cuento)); art.append(t); art.onclick = () => { this.sigo = a.id; this.firmaM = ''; }; return art; }));
  }
  private mapas(f: Foto, yoId: string, yo: { x: number; z: number; giro: number; mira: number }) {
    const d = this.destino(f.misiones), otros = f.jugadores.filter((j) => j.id !== yoId).map((j): Marca => ({ x: j.x, z: j.z, color: '#6cc3e8', radio: 5, texto: j.n, borde: true })), meta: Marca[] = d ? [{ x: d.x, z: d.z, color: '#e6b655', radio: 6, texto: d.nombre, borde: true }] : [];
    this.mini.actualizar(yo, [...f.bolsos.filter((b) => !b.c).map((b): Marca => ({ x: b.x, z: b.z, color: '#d8c9a8', radio: 3 })), ...meta, ...otros]);
    if (this.mapaAbierto) this.grande.actualizar(yo, [...(Object.keys(LUGARES) as IdLugar[]).filter((k) => LUGARES[k].nombre !== d?.nombre).map((k): Marca => ({ ...this.lugares[k], color: '#e9dfcd', radio: 4, texto: LUGARES[k].nombre })), ...meta, ...otros]);
    const m = this.base.marca; $('mini-lejos').textContent = m ? `Tu marca: ${Math.round(Math.hypot(m.x - yo.x, m.z - yo.z))} m` : '';
  }
  /** El lugar que marcó el jugador en el mapa, si marcó alguno. */
  get marca() { return this.base.marca; }
  aviso(t: string, clase = '') { const e = nuevo('div', clase, t), c = $('avisos'); c.append(e); while (c.children.length > 4) c.firstChild!.remove(); setTimeout(() => e.remove(), clase === 'mision' ? 5500 : 3200); }
}
