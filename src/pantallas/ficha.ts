/**
 * La mochila completa: lo que llevás, lo que tenés puesto, tus heridas, lo que aprendiste y lo que podés fabricar.
 * Todo son botones comunes adentro de #bolsillos: andan igual con mouse y con los dedos.
 */
import './ficha.css';
import { cuesta, HABILIDADES, NIVEL_MAXIMO, POR_PUNTO, type Habilidad } from '../reglas/habilidades';
import { horasQueQuedan, riesgoTotal, type Herida } from '../reglas/heridas';
import type { Foto, Orden } from '../reglas/mundo';
import { objeto, pesoDe, type Cosa } from '../reglas/objetos';
import { falta, RECETAS } from '../reglas/recetas';
import { abrigo, NOMBRE_PARTE, NOMBRE_ZONA, PARTES, type Puesto, type Zona } from '../reglas/ropa';
import { GRUPOS, ordenada, sirve } from './mochila';

type Yo = NonNullable<Foto['yo']>;
const PESTANIAS = [['cosas', '🎒', 'Mochila'], ['salud', '🩺', 'Salud'], ['saber', '⭐', 'Habilidades'], ['fabricar', '🔨', 'Fabricar']] as const;
type Pestania = (typeof PESTANIAS)[number][0];

const nuevo = (t: string, clase = '', texto = '') => {
  const e = document.createElement(t);
  if (clase) e.className = clase;
  if (texto) e.textContent = texto;
  return e;
};
const boton = (clase: string, f: () => void) => {
  const b = nuevo('button', clase) as HTMLButtonElement;
  b.type = 'button';
  b.onclick = f;
  return b;
};
export const color = (c?: number) => `#${(c ?? 0x808080).toString(16).padStart(6, '0')}`;

/** El cuerpo visto de frente, con la ropa puesta y las heridas marcadas. */
function silueta(ropa: Puesto, heridas: Herida[]) {
  const piel = '#b98d6c', torso = ropa.torso, mangas = torso && objeto(torso.o).ropa!.cubre.includes('brazos'), de = (c?: Cosa) => (c ? color(c.c) : null);
  const zonas: Record<Zona, [number, number]> = { cabeza: [50, 17], torso: [50, 62], brazos: [25, 74], piernas: [42, 124], pies: [42, 163] };
  const tela = de(torso), pierna = de(ropa.piernas) ?? '#4b4a4d';
  const partes = [
    ropa.espalda ? `<rect x="27" y="36" width="46" height="48" rx="9" fill="${de(ropa.espalda)}"/>` : '',
    `<rect x="19" y="38" width="12" height="54" rx="6" fill="${mangas ? tela : piel}"/><rect x="69" y="38" width="12" height="54" rx="6" fill="${mangas ? tela : piel}"/>`,
    `<circle cx="25" cy="94" r="6" fill="${piel}"/><circle cx="75" cy="94" r="6" fill="${piel}"/>`,
    `<rect x="35" y="92" width="14" height="66" rx="6" fill="${pierna}"/><rect x="51" y="92" width="14" height="66" rx="6" fill="${pierna}"/>`,
    `<rect x="32" y="36" width="36" height="62" rx="9" fill="${tela ?? '#77706a'}"/>`,
    `<rect x="31" y="156" width="18" height="9" rx="4" fill="${de(ropa.pies) ?? '#2d2826'}"/><rect x="51" y="156" width="18" height="9" rx="4" fill="${de(ropa.pies) ?? '#2d2826'}"/>`,
    `<rect x="45" y="26" width="10" height="12" fill="${piel}"/><circle cx="50" cy="18" r="13" fill="${piel}"/>`,
    ropa.cabeza ? `<path d="M36 15a14 14 0 0 1 28 0z" fill="${de(ropa.cabeza)}"/><rect x="${ropa.cabeza.o === 'sombrero' ? 26 : 36}" y="13" width="${ropa.cabeza.o === 'sombrero' ? 48 : 33}" height="4" rx="2" fill="${de(ropa.cabeza)}"/>` : '',
    ...heridas.map((h, i) => `<circle cx="${zonas[h.zona][0] + (i % 3) * 5 - 4}" cy="${zonas[h.zona][1] + (i % 2) * 7}" r="4.5" fill="${h.mordida ? '#e0301a' : '#f08a4b'}" stroke="#1c1512" stroke-width="1.5"/>`),
  ];
  const d = nuevo('div', 'silueta');
  d.innerHTML = `<svg viewBox="10 0 80 170" role="img" aria-label="Tu personaje">${partes.join('')}</svg>`;   // solo números y colores propios
  return d;
}

export class Ficha {
  private cual: Pestania = 'cosas';
  private firma = '';
  private cajas = {} as Record<Pestania, HTMLElement>;
  private botones = {} as Record<Pestania, HTMLButtonElement>;
  private puesto = nuevo('div');
  private barra = nuevo('div');
  private ultimo: Yo | null = null;

  constructor(private orden: (o: Orden) => void) {
    const mochila = document.getElementById('mochila')!, casa = mochila.parentElement!, nav = nuevo('nav');
    nav.id = 'pestanias';
    for (const [id, icono, nombre] of PESTANIAS) {
      const b = boton('', () => { this.cual = id; this.firma = ''; if (this.ultimo) this.actualizar(this.ultimo); });
      b.append(nuevo('span', '', icono), nuevo('small', '', nombre));
      b.ariaLabel = nombre;
      this.botones[id] = b;
      const c = nuevo('section');
      c.id = `p-${id}`;
      this.cajas[id] = c;
      nav.append(b);
    }
    this.puesto.id = 'puesto';
    this.cajas.cosas.append(...casa.children);
    this.cajas.cosas.querySelector('header')!.after(this.puesto);
    casa.append(nav, ...Object.values(this.cajas));
    this.barra.id = 'tarea';
    this.barra.hidden = true;
    this.barra.append(nuevo('span'), nuevo('u'));
    document.getElementById('hud')!.append(this.barra);
  }

  /** La barrita de lo que se está haciendo. */
  private tarea(t: Yo['tarea']) {
    this.barra.hidden = !t;
    if (!t) return;
    this.barra.firstChild!.textContent = `${t.nombre}…`;
    (this.barra.lastChild as HTMLElement).style.width = `${(1 - Math.max(0, t.falta) / t.total) * 100}%`;
  }
  actualizar(y: Yo) {
    this.ultimo = y;
    this.tarea(y.tarea);
    const salud = { ...y.salud, fiebre: Math.round(y.salud.fiebre), alivio: y.salud.alivio > 0, heridas: y.salud.heridas.map((h) => ({ ...h, falta: Math.ceil(h.falta / 10), riesgo: Math.round(h.riesgo) })) };
    const firma = JSON.stringify([this.cual, y.mochila, y.arma, y.ropa, y.carga, salud, y.saber, y.sangra, Math.round(y.vida / 5)]);
    if (firma === this.firma) return;
    this.firma = firma;
    for (const [id] of PESTANIAS) {
      this.cajas[id].hidden = id !== this.cual;
      this.botones[id].ariaPressed = String(id === this.cual);
    }
    this.botones.saber.classList.toggle('avisa', y.saber.puntos > 0);
    this.botones.salud.classList.toggle('avisa', y.sangra || y.salud.infectado || y.salud.heridas.length > 0);
    ({ cosas: () => this.cosas(y), salud: () => this.salud(y), saber: () => this.saber(y), fabricar: () => this.fabricar(y) })[this.cual]();
  }

  // ---------- mochila y ropa
  private cosas(y: Yo) {
    const peso = pesoDe(y.mochila), p = document.getElementById('peso')!;
    p.classList.toggle('lleno', peso > y.carga * 0.85);
    p.textContent = `${peso.toFixed(1)} / ${y.carga.toFixed(1)} kg`;
    const lugares = nuevo('div', 'lugares'), arma = y.mochila[y.arma];
    const lugar = (nombre: string, c: Cosa | undefined, sacar: () => void) => {
      const b = boton(c ? 'lugar' : 'lugar vacio', () => { if (c) sacar(); });
      b.append(nuevo('span', '', c ? objeto(c.o).icono : '·'), nuevo('b', '', c ? objeto(c.o).nombre : nombre), nuevo('small', '', c ? 'Sacar' : 'nada'));
      if (c?.c !== undefined) b.style.borderLeftColor = color(c.c);
      return b;
    };
    lugares.append(lugar('En la mano', arma, () => this.orden({ o: 'usar', i: y.arma })), ...PARTES.map((q) => lugar(NOMBRE_PARTE[q], y.ropa[q], () => this.orden({ o: 'desvestir', parte: q }))));
    this.puesto.replaceChildren(silueta(y.ropa, y.salud.heridas), lugares, nuevo('p', 'ayuda', `Tu ropa frena el ${Math.round(abrigo(y.ropa) * 100)}% de los rasguños y mordidas`));
    const l = ordenada(y.mochila);
    document.getElementById('mochila')!.replaceChildren(...(l.length ? l.flatMap(({ c, i, g }, k) => [...(k && l[k - 1].g === g ? [] : [nuevo('p', 'grupo', GRUPOS[g])]), this.celda(c, i, y.arma === i)]) : [nuevo('p', 'grupo vacia', 'No tenés nada encima. Revisá casas, tachos y zombis caídos.')]));
  }
  private celda(c: Cosa, i: number, enMano: boolean) {
    const o = objeto(c.o), d = nuevo('div', 'celda'), b = boton(enMano ? 'puesta' : '', () => this.orden({ o: 'usar', i }));
    b.title = `${o.nombre} · ${o.peso} kg`;
    b.append(nuevo('span', '', o.icono), nuevo('b', '', o.nombre), nuevo('small', '', sirve(c)));
    if (c.n > 1) b.append(nuevo('i', '', `×${c.n}`));
    if (c.c !== undefined) b.style.borderLeftColor = color(c.c);
    if (c.uso !== undefined) {
      const u = nuevo('u');
      u.style.width = `${Math.min(100, (c.uso / (o.arma?.golpes ?? 100)) * 100)}%`;
      b.append(u);
    }
    b.oncontextmenu = (e) => { e.preventDefault(); if (!document.body.classList.contains('tactil')) this.orden({ o: 'dejar', i }); };
    const dejar = boton('dejar', () => this.orden({ o: 'dejar', i }));
    dejar.textContent = 'Dejar';
    dejar.ariaLabel = `Dejar ${o.nombre}`;
    d.append(b, dejar);
    return d;
  }

  // ---------- salud
  private salud(y: Yo) {
    const s = y.salud, l = nuevo('div', 'renglones'), decir = (icono: string, t: string, detalle: string, clase = '') => { const p = nuevo('div', `renglon ${clase}`); p.append(nuevo('span', '', icono), nuevo('b', '', t), nuevo('small', '', detalle)); l.append(p); };
    if (y.sangra) decir('🩸', 'Sangrando', 'Perdés vida: usá una venda o un trapo', 'mal');
    if (s.infectado && s.fiebre >= 5) decir('🤒', `Infectado · fiebre ${Math.round(s.fiebre)}%`, `No tiene cura. Te quedan unas ${Math.max(1, Math.round(horasQueQuedan(s)))} horas${s.alivio > 0 ? ' (las pastillas la frenan un poco)' : ''}`, 'mal');
    for (const h of s.heridas) {
      if (h.mordida) decir('🦷', `Mordida en ${NOMBRE_ZONA[h.zona]}`, 'Infecta siempre', 'mal');
      else decir('🐾', `Rasguño en ${NOMBRE_ZONA[h.zona]} · riesgo ${Math.round(h.riesgo)}%`, [h.limpia ? 'desinfectado' : 'sin desinfectar', h.pastilla ? 'con antibióticos' : 'sin antibióticos', `se sabe en ${Math.max(1, Math.round(h.falta / 40))} h`].join(' · '));
    }
    if (!l.children.length) decir('💚', 'Estás entero', 'Sin heridas');
    const r = riesgoTotal(s), botones = nuevo('div', 'acciones');
    y.mochila.forEach((c, i) => {
      const o = objeto(c.o);
      if (!(o.venda || o.cura || o.desinfecta || o.pastilla)) return;
      const b = boton('', () => this.orden({ o: 'usar', i }));
      b.textContent = `${o.icono} ${o.nombre}${c.n > 1 ? ` ×${c.n}` : ''}`;
      botones.append(b);
    });
    this.cajas.salud.replaceChildren(silueta(y.ropa, s.heridas), l, ...(r > 0 ? [nuevo('p', 'ayuda', `Riesgo de infectarte por los rasguños: ${Math.round(r)}%. Baja con alcohol, antibióticos y vendas.`)] : []), botones.children.length ? botones : nuevo('p', 'ayuda', 'No tenés remedios: hay en farmacias, clínicas y baños.'));
  }

  // ---------- habilidades
  private saber(y: Yo) {
    const s = y.saber, cab = nuevo('div', 'puntos'), u = nuevo('u'), i = nuevo('i');
    u.style.width = `${(s.exp / POR_PUNTO) * 100}%`;
    i.append(u);
    cab.append(nuevo('b', '', s.puntos === 1 ? '1 punto para gastar' : `${s.puntos} puntos para gastar`), i, nuevo('small', '', 'Matar zombis, tapiar puertas, fabricar y arreglar autos te da experiencia'));
    this.cajas.saber.replaceChildren(cab, ...(Object.keys(HABILIDADES) as Habilidad[]).map((h) => {
      const q = HABILIDADES[h], n = s.niveles[h], d = nuevo('div', 'renglon'), b = boton('mas', () => this.orden({ o: 'mejorar', h }));
      b.textContent = n >= NIVEL_MAXIMO ? 'Máximo' : `+ (${cuesta(n)})`;
      b.disabled = n >= NIVEL_MAXIMO || s.puntos < cuesta(n);
      b.ariaLabel = `Mejorar ${q.nombre}: cuesta ${cuesta(n)}`;
      const t = nuevo('b', '', q.nombre);
      t.append(nuevo('em', '', ` ${'●'.repeat(n)}${'○'.repeat(NIVEL_MAXIMO - n)}`));
      d.append(nuevo('span', '', q.icono), t, nuevo('small', '', q.hace), b);
      return d;
    }));
  }

  // ---------- fabricar
  private fabricar(y: Yo) {
    this.cajas.fabricar.replaceChildren(...RECETAS.map((r) => {
      const f = falta(r, y.mochila), d = nuevo('div', 'renglon'), b = boton('mas', () => this.orden({ o: 'fabricar', id: r.id }));
      b.textContent = 'Hacer';
      b.disabled = f.length > 0;
      const pide = [...r.pide.map((p) => `${p.n > 1 ? `${p.n} ` : ''}${objeto(p.o).nombre.toLowerCase()}`), ...(r.con ? [objeto(r.con).nombre.toLowerCase()] : [])].join(' + ');
      d.append(nuevo('span', '', r.icono), nuevo('b', '', r.nombre), nuevo('small', f.length ? 'bajo' : '', f.length ? `Te falta: ${f.join(', ')}` : r.ayuda ?? pide), b);
      d.title = pide;
      return d;
    }));
  }
}

