import type { Ciudad } from '../reglas/ciudad';
import { LUGARES, metaDe, MISIONES, type Avance, type IdLugar } from '../reglas/misiones';
import type { Foto, Orden } from '../reglas/mundo';
import { BOTIN, objeto, PESO_MAXIMO, pesoDe, type Cosa } from '../reglas/objetos';

export const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const nuevo = (t: string, clase = '', texto = '') => { const e = document.createElement(t); if (clase) e.className = clase; if (texto) e.textContent = texto; return e; };
export const TECLAS: [string, string][] = [['WASD', 'moverse'], ['Mouse', 'mirar (atrás no se ve)'], ['Shift', 'correr (hace ruido)'], ['Clic', 'golpear'], ['E', 'revisar'], ['I', 'mochila'], ['F', 'linterna'], ['M', 'mapa'], ['Q / C', 'girar la vista'], ['Rueda', 'acercar'], ['Esc', 'pausa e invitar']];

/** Todo lo que se ve encima del juego: estado, misiones, mochila, mapa y avisos. */
export class Hud {
  sigo = ''; readonly fondo: HTMLCanvasElement; private firma = ''; private firmaM = ''; private esc: number; mochilaAbierta = false; mapaAbierto = false;
  constructor(private ciudad: Ciudad, private lugares: Record<IdLugar, { x: number; z: number }>, private orden: (o: Orden) => void) {
    this.esc = 1400 / (ciudad.x1 - ciudad.x0); this.fondo = this.pintarMapa();
    $('todo').onclick = () => { if (this.abierto >= 0) this.orden({ o: 'tomarTodo', id: this.abierto }); };
  }
  private abierto = -1;
  private pintarMapa() {
    const c = document.createElement('canvas'), m = this.ciudad.mapa, s = this.esc; c.width = 1400; c.height = Math.round((this.ciudad.z1 - this.ciudad.z0) * s); const g = c.getContext('2d')!;
    const via = (p: number[], cerrar = false) => { g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo((p[i] - this.ciudad.x0) * s, (this.ciudad.z1 - p[i + 1]) * s); if (cerrar) g.closePath(); };
    g.fillStyle = '#3a2b23'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#4b5a37'; for (const v of m.verdes) { via(v.p, true); g.fill(); }
    g.fillStyle = '#28455a'; via(m.rio, true); g.fill(); g.lineJoin = g.lineCap = 'round'; g.strokeStyle = '#8b7d6c'; for (const q of m.calles) { g.lineWidth = Math.max(1, q.a * s * (q.a > 6 ? 1 : 0.6)); via(q.p); g.stroke(); }
    g.fillStyle = '#5e493d'; for (const e of m.edificios) { via(e.p, true); g.fill(); }
    return c;
  }
  deMapa(px: number, py: number): [number, number] { return [px / this.esc + this.ciudad.x0, this.ciudad.z1 - py / this.esc]; }
  aMapa(x: number, z: number): [number, number] { return [(x - this.ciudad.x0) * this.esc, (this.ciudad.z1 - z) * this.esc]; }
  /** Adónde hay que ir para la misión que se está siguiendo. */
  destino(ms: Avance[]): { x: number; z: number; nombre: string } | null {
    const a = ms.find((m) => m.id === this.sigo && !m.hecha), p = a && MISIONES.find((m) => m.id === a.id)!.pasos[a.paso]; if (!p || !('lugar' in p) || !p.lugar) return null; return { ...this.lugares[p.lugar], nombre: LUGARES[p.lugar].nombre };
  }
  actualizar(f: Foto, yoId: string, x: number, z: number, giro: number) {
    const h = Math.floor(f.hora), m = Math.floor((f.hora - h) * 60); $('hora').textContent = `${h}:${String(m - (m % 5)).padStart(2, '0')}`; $('dia').textContent = `Día ${f.dia}`;
    if (f.yo) this.estado(f); this.misiones(f.misiones); this.mini(f, yoId, x, z, giro); if (this.mapaAbierto) this.grande(f, yoId, x, z);
  }
  private estado(f: Foto) {
    const y = f.yo!, filas: [string, number, string][] = [['Vida', y.vida, '#c8452f'], ['Hambre', y.hambre, '#c98d3f'], ['Sed', y.sed, '#4f93b8'], ['Aire', y.aguante, '#9aa96b']], firma = JSON.stringify([filas.map((q) => Math.round(q[1])), y.sangra]);
    const c = $('estado'); if (c.dataset.f !== firma) { c.dataset.f = firma; c.replaceChildren(...(y.sangra ? [nuevo('div', 'sangra', 'Sangrando: usá una venda')] : []), ...filas.flatMap(([n, v, col]) => { const i = nuevo('i'), u = nuevo('u'); u.style.cssText = `width:${v}%;background:${col}`; i.append(u); i.title = String(Math.round(v)); return [nuevo('span', v < 25 ? 'bajo' : '', n), i]; })); }
    const a = y.mochila[y.arma]; $('arma').textContent = a ? `${objeto(a.o).icono} ${objeto(a.o).nombre} · ${Math.round(((a.uso ?? 0) / objeto(a.o).arma!.golpes) * 100)}%` : '✊ A mano limpia';
    this.abierto = y.abierto?.id ?? -1; $('bolsillos').hidden = !(this.mochilaAbierta || y.abierto); $('suelo').hidden = !y.abierto;
    const fi = JSON.stringify([y.mochila, y.arma, y.abierto]); if (fi === this.firma) return; this.firma = fi;
    const boton = (q: Cosa, extra = '') => { const b = nuevo('button'), o = objeto(q.o); b.append(nuevo('span', '', o.icono), nuevo('span', '', o.nombre + (q.n > 1 ? ` ×${q.n}` : '')), nuevo('small', '', extra)); return b; };
    if (y.abierto) { const id = y.abierto.id; $('suelo-nombre').textContent = BOTIN[y.abierto.tipo]?.nombre ?? 'Bolso'; $('suelo-cosas').replaceChildren(...y.abierto.cosas.map((q) => { const b = boton(q, `${objeto(q.o).peso * q.n} kg`); b.onclick = () => this.orden({ o: 'tomar', id, cosa: q.o }); return b; })); }
    $('peso').textContent = `${pesoDe(y.mochila).toFixed(1)} / ${PESO_MAXIMO} kg`;
    $('mochila').replaceChildren(...y.mochila.flatMap((q, i) => { const o = objeto(q.o), b = boton(q, o.arma ? (y.arma === i ? 'en la mano' : 'empuñar') : [o.come && o.come > 0 && 'comer', o.toma && o.toma > 0 && 'tomar', (o.cura || o.venda) && 'curarse'].filter(Boolean)[0] || 'misión'); if (y.arma === i) b.classList.add('puesta'); b.onclick = () => this.orden({ o: 'usar', i }); b.oncontextmenu = (e) => { e.preventDefault(); if (!document.body.classList.contains('tactil')) this.orden({ o: 'dejar', i }); }; const d = nuevo('button', 'dejar', 'Dejar'); d.ariaLabel = `Dejar ${o.nombre}`; d.onclick = () => this.orden({ o: 'dejar', i }); return [b, d]; }));
  }
  private misiones(l: Avance[]) {
    const activas = l.filter((a) => !a.hecha && (() => { const r = MISIONES.find((m) => m.id === a.id)!.requiere; return !r || l.find((q) => q.id === r)!.hecha; })());
    if (!activas.some((a) => a.id === this.sigo)) this.sigo = activas[0]?.id ?? '';
    const firma = JSON.stringify([activas, this.sigo]); if (firma === this.firmaM) return; this.firmaM = firma; const c = $('misiones');
    if (!activas.length) { c.replaceChildren(nuevo('h3', '', 'Cumplieron todas las misiones')); return; }
    c.replaceChildren(...activas.map((a) => { const m = MISIONES.find((q) => q.id === a.id)!, p = m.pasos[a.paso], art = nuevo('article', a.id === this.sigo ? 'sigo' : ''), t = nuevo('p', '', p.texto), meta = metaDe(p); if (meta > 1) t.prepend(nuevo('span', 'cuanto', `${a.cuenta}/${meta}${p.tipo === 'aguantar' ? ' s' : ''}`)); art.append(nuevo('h3', '', m.nombre)); if (a.id === this.sigo) art.append(nuevo('p', 'cuento', m.cuento)); art.append(t); art.onclick = () => { this.sigo = a.id; this.firmaM = ''; }; return art; }));
  }
  private mini(f: Foto, yo: string, x: number, z: number, giro: number) {
    const c = $<HTMLCanvasElement>('minimapa'), g = c.getContext('2d')!, k = 1.7; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#1c1512'; g.fillRect(0, 0, 360, 360); const [mx, mz] = this.aMapa(x, z);
    g.translate(180, 180); g.rotate(-giro); g.scale(k, k); g.drawImage(this.fondo, -mx, -mz);
    const punto = (px: number, pz: number, r: number, col: string) => { const [a, b] = this.aMapa(px, pz); g.fillStyle = col; g.beginPath(); g.arc(a - mx, b - mz, r, 0, 6.29); g.fill(); };
    for (const b of f.bolsos) punto(b.x, b.z, 2.5, '#d8c9a8'); for (const j of f.jugadores) if (j.id !== yo) punto(j.x, j.z, 4, '#6cc3e8');
    const d = this.destino(f.misiones); if (d) { const dx = (d.x - x) * this.esc, dz = -(d.z - z) * this.esc, l = Math.hypot(dx, dz), q = Math.min(1, 95 / (l || 1)); g.fillStyle = '#e6b655'; g.beginPath(); g.arc(dx * q, dz * q, 6, 0, 6.29); g.fill(); }
    g.setTransform(1, 0, 0, 1, 180, 180); g.fillStyle = '#e0563b'; g.beginPath(); g.moveTo(0, -11); g.lineTo(8, 9); g.lineTo(-8, 9); g.fill();
  }
  private grande(f: Foto, yo: string, x: number, z: number) {
    const c = $<HTMLCanvasElement>('mapa-lienzo'); c.height = this.fondo.height; const g = c.getContext('2d')!; g.drawImage(this.fondo, 0, 0); const letra = Math.max(30, 11 * (c.width / (c.clientWidth || c.width))); g.font = `600 ${letra}px system-ui`; g.textAlign = 'center';
    const marca = (px: number, pz: number, col: string, t: string, r = 9) => { const [a, b] = this.aMapa(px, pz); g.fillStyle = col; g.strokeStyle = '#000'; g.lineWidth = 3; g.beginPath(); g.arc(a, b, (r * letra) / 30, 0, 6.29); g.stroke(); g.fill(); if (t) { g.lineWidth = 5; g.strokeText(t, a, b - letra / 2); g.fillText(t, a, b - letra / 2); } };
    const d = this.destino(f.misiones); for (const k of Object.keys(LUGARES) as IdLugar[]) { const l = this.lugares[k], n = LUGARES[k].nombre; if (d?.nombre !== n) marca(l.x, l.z, '#e9dfcd', n, 5); } if (d) marca(d.x, d.z, '#e6b655', d.nombre, 11);
    for (const j of f.jugadores) if (j.id !== yo) marca(j.x, j.z, '#6cc3e8', j.n); marca(x, z, '#e0563b', 'Vos');
  }
  aviso(t: string, clase = '') { const e = nuevo('div', clase, t), c = $('avisos'); c.append(e); while (c.children.length > 4) c.firstChild!.remove(); setTimeout(() => e.remove(), clase === 'mision' ? 5500 : 3200); }
}
