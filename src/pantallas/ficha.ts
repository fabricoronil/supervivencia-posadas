/**
 * La mochila completa: tu personaje vestido, lo que llevás, tus heridas, lo que aprendiste y lo que podés fabricar.
 * Todo son botones comunes adentro de #bolsillos: andan igual con mouse y con los dedos.
 */
import './ficha.css';
import { Retrato } from '../dibujo/retrato';
import { cuesta, HABILIDADES, NIVEL_MAXIMO, POR_PUNTO, type Habilidad } from '../reglas/habilidades';
import { horasQueQuedan, riesgoTotal } from '../reglas/heridas';
import type { Foto, Orden } from '../reglas/mundo';
import { objeto, pesoDe, type Cosa, type IdObjeto } from '../reglas/objetos';
import { falta, RECETAS } from '../reglas/recetas';
import { abrigo, dePies, NOMBRE_PARTE, NOMBRE_ZONA, type Parte } from '../reglas/ropa';
import { icono } from './iconos';
import { GRUPOS, ordenada, sirve } from './mochila';
import { desgaste, dibujo, renglon } from './renglon';

type Yo = NonNullable<Foto['yo']>;
const PESTANIAS = [['cosas', 'mochila', 'Mochila'], ['salud', 'cruz', 'Salud'], ['saber', 'estrella', 'Habilidades'], ['fabricar', 'fabricar', 'Fabricar']] as const;
type Pestania = (typeof PESTANIAS)[number][0];
/** Los casilleros a cada lado del personaje, y el dibujo que se ve apagado cuando no hay nada. */
const LADOS: [Parte | 'mano', IdObjeto][][] = [[['cabeza', 'gorra'], ['torso', 'remera'], ['piernas', 'pantalon']], [['mano', 'bate'], ['espalda', 'mochilita'], ['pies', 'zapatillas']]];

const nuevo = (t: string, clase = '', texto = '') => {
  const e = document.createElement(t);
  if (clase) e.className = clase;
  if (texto) e.textContent = texto;
  return e;
};
const signo = (n: string, clase = 'dibujo') => {
  const e = nuevo('span', clase);
  e.innerHTML = icono(n);
  return e;
};
const boton = (clase: string, f: () => void) => {
  const b = nuevo('button', clase) as HTMLButtonElement;
  b.type = 'button';
  b.onclick = f;
  return b;
};

export class Ficha {
  private cual: Pestania = 'cosas';
  private firma = '';
  private cajas = {} as Record<Pestania, HTMLElement>;
  private botones = {} as Record<Pestania, HTMLButtonElement>;
  private bolsillos = document.getElementById('bolsillos')!;
  private retrato = new Retrato();
  private lados = [nuevo('div', 'lado'), nuevo('div', 'lado')];
  private marcas = nuevo('div', 'marcas');
  private abrigo = nuevo('p', 'ayuda');
  private barra = nuevo('div');
  private ultimo: [Yo, number] | null = null;
  private revisaba = false;

  constructor(private orden: (o: Orden) => void) {
    const casa = document.getElementById('mochila')!.parentElement!, cabeza = casa.querySelector('header')!, nav = nuevo('nav'), cuerpo = nuevo('div', 'cuerpo'), puesto = nuevo('div'), figura = nuevo('div', 'figura');
    casa.id = 'mia';
    nav.id = 'pestanias';
    puesto.id = 'puesto';
    for (const [id, dib, nombre] of PESTANIAS) {
      const b = boton('', () => {
        this.cual = id;
        this.firma = '';
        if (this.ultimo) this.actualizar(...this.ultimo);
      });
      b.append(signo(dib, 'signito'), nuevo('span', '', nombre));
      this.botones[id] = b;
      this.cajas[id] = nuevo('section');
      this.cajas[id].id = `p-${id}`;
      nav.append(b);
    }
    this.cajas.cosas.append(...[...casa.children].filter((e) => e !== cabeza && e.id !== 'carga'));
    figura.append(this.retrato.lienzo, this.marcas);
    puesto.append(this.lados[0], figura, this.lados[1], this.abrigo);
    cuerpo.append(puesto, ...Object.values(this.cajas));
    casa.append(nav, cuerpo);
    this.barra.id = 'tarea';
    this.barra.hidden = true;
    this.barra.append(nuevo('span'), nuevo('u'));
    document.getElementById('hud')!.append(this.barra);
    this.retrato.alDibujar = () => this.ubicarMarcas();
  }

  /** La barrita de lo que se está haciendo. */
  private tarea(t: Yo['tarea']) {
    this.barra.hidden = !t;
    if (!t) return;
    this.barra.firstChild!.textContent = `${t.nombre}…`;
    (this.barra.lastChild as HTMLElement).style.width = `${(1 - Math.max(0, t.falta) / t.total) * 100}%`;
  }
  /** `modelo`: qué personaje eligió. */
  actualizar(y: Yo, modelo: number) {
    this.ultimo = [y, modelo];
    this.tarea(y.tarea);
    if (this.bolsillos.hidden) { this.retrato.parar(); return; }
    // al revisar algo, conviene ver la mochila
    if (y.abierto && !this.revisaba) this.cual = 'cosas';
    this.revisaba = !!y.abierto;
    const arma = y.mochila[y.arma];
    if (this.retrato.lienzo.clientWidth) this.retrato.mostrar(modelo, dePies(y.ropa), arma?.o ?? null); else this.retrato.parar();
    const salud = { ...y.salud, fiebre: Math.round(y.salud.fiebre), alivio: y.salud.alivio > 0, heridas: y.salud.heridas.map((h) => ({ ...h, falta: Math.ceil(h.falta / 10), riesgo: Math.round(h.riesgo) })) };
    const firma = JSON.stringify([this.cual, y.mochila, y.arma, y.ropa, y.carga, salud, y.saber, y.sangra]);
    if (firma === this.firma) return;
    this.firma = firma;
    for (const [id] of PESTANIAS) {
      this.cajas[id].hidden = id !== this.cual;
      this.botones[id].ariaPressed = String(id === this.cual);
    }
    this.bolsillos.dataset.ve = this.cual;
    this.botones.saber.classList.toggle('avisa', y.saber.puntos > 0);
    this.botones.salud.classList.toggle('avisa', y.sangra || y.salud.infectado || y.salud.heridas.length > 0);
    this.puesto(y, arma);
    ({ cosas: () => this.cosas(y), salud: () => this.salud(y), saber: () => this.saber(y), fabricar: () => this.fabricar(y) })[this.cual]();
  }

  // ---------- el personaje y lo que tiene puesto
  private puesto(y: Yo, arma: Cosa | undefined) {
    const peso = pesoDe(y.mochila), p = document.getElementById('peso')!;
    p.classList.toggle('lleno', peso > y.carga * 0.85);
    p.textContent = `${peso.toFixed(1)} / ${y.carga.toFixed(1)} kg`;
    document.getElementById('carga')!.style.setProperty('--v', `${Math.min(100, (peso / y.carga) * 100)}%`);
    LADOS.forEach((l, k) => this.lados[k].replaceChildren(...l.map(([parte, vacio]) => {
      const c = parte === 'mano' ? arma : y.ropa[parte], nombre = parte === 'mano' ? 'En la mano' : NOMBRE_PARTE[parte];
      const b = boton(c ? 'lugar' : 'lugar vacio', () => {
        if (!c) return;
        this.orden(parte === 'mano' ? { o: 'usar', i: y.arma } : { o: 'desvestir', parte });
      });
      b.title = c ? `${objeto(c.o).nombre} · ${sirve(c)} · tocá para ${parte === 'mano' ? 'guardarla' : 'sacarte esto'}` : `${nombre}: nada`;
      b.ariaLabel = b.title;
      b.append(dibujo(c ?? { o: vacio, n: 1 }), nuevo('small', '', c ? objeto(c.o).nombre : nombre));
      if (c) b.append(desgaste(c));
      return b;
    })));
    this.abrigo.textContent = `Tu ropa frena el ${Math.round(abrigo(y.ropa) * 100)}% de rasguños y mordidas`;
    this.marcas.replaceChildren(...y.salud.heridas.map((h) => {
      const m = nuevo('i', h.mordida ? 'mordida' : '');
      m.dataset.zona = h.zona;
      return m;
    }));
  }
  private ubicarMarcas() {
    [...this.marcas.children].forEach((e, i) => {
      const m = e as HTMLElement, q = this.retrato.lugar(m.dataset.zona as never);
      m.hidden = !q;
      if (!q) return;
      m.style.left = `${q.x * 100 + (i % 3) * 3 - 3}%`;
      m.style.top = `${q.y * 100 + (i % 2) * 2}%`;
    });
  }

  // ---------- mochila
  private cosas(y: Yo) {
    const l = ordenada(y.mochila), caja = document.getElementById('mochila')!;
    if (!l.length) { caja.replaceChildren(nuevo('p', 'ayuda', 'No tenés nada encima. Revisá casas, tachos y zombis caídos.')); return; }
    caja.replaceChildren(...l.flatMap(({ c, i, g }, k) => {
      const b = renglon(c, (y.arma === i ? 'en la mano · ' : '') + sirve(c)), d = boton('dejar', () => this.orden({ o: 'dejar', i }));
      b.classList.toggle('puesta', y.arma === i);
      b.onclick = () => this.orden({ o: 'usar', i });
      b.oncontextmenu = (e) => {
        e.preventDefault();
        if (!document.body.classList.contains('tactil')) this.orden({ o: 'dejar', i });
      };
      d.textContent = 'Dejar';
      d.ariaLabel = `Dejar ${objeto(c.o).nombre}`;
      return [...(k && l[k - 1].g === g ? [] : [nuevo('p', 'grupo', GRUPOS[g])]), b, d];
    }));
  }

  // ---------- renglones de las otras pestañas
  private fila(dib: string, nombre: string, detalle: string, clase = '') {
    const d = nuevo('div', `fila-ficha ${clase}`), n = nuevo('span', 'cosa');
    n.append(nuevo('b', '', nombre), nuevo('small', '', detalle));
    d.append(signo(dib), n);
    return d;
  }
  private salud(y: Yo) {
    const s = y.salud, l: HTMLElement[] = [], riesgo = Math.round(riesgoTotal(s));
    if (y.sangra) l.push(this.fila('sangre', 'Sangrando', 'Perdés vida: usá una venda o un trapo', 'mal'));
    if (s.infectado && s.fiebre >= 5) l.push(this.fila('fiebre', `Infectado · fiebre ${Math.round(s.fiebre)}%`, `No tiene cura. Te quedan unas ${Math.max(1, Math.round(horasQueQuedan(s)))} horas${s.alivio > 0 ? ' (las pastillas la frenan un poco)' : ''}`, 'mal'));
    for (const h of s.heridas) {
      if (h.mordida) l.push(this.fila('mordida', `Mordida en ${NOMBRE_ZONA[h.zona]}`, 'Infecta siempre', 'mal'));
      else l.push(this.fila('rasguno', `Rasguño en ${NOMBRE_ZONA[h.zona]} · riesgo ${Math.round(h.riesgo)}%`, [h.limpia ? 'desinfectado' : 'sin desinfectar', h.pastilla ? 'con antibióticos' : 'sin antibióticos', `se sabe en ${Math.max(1, Math.round(h.falta / 40))} h`].join(' · '), 'ojo'));
    }
    if (!l.length) l.push(this.fila('vida', 'Estás entero', 'Sin heridas', 'sano'));
    if (riesgo > 0) l.push(nuevo('p', 'ayuda', `Riesgo de infectarte por los rasguños: ${riesgo}%. Baja con alcohol, antibióticos y vendas.`));
    const remedios = y.mochila.flatMap((c, i) => {
      const o = objeto(c.o);
      if (!(o.venda || o.cura || o.desinfecta || o.pastilla)) return [];
      const b = renglon(c, sirve(c));
      b.onclick = () => this.orden({ o: 'usar', i });
      return [b];
    });
    const caja = nuevo('div', 'cosas');
    caja.append(...remedios);
    this.cajas.salud.replaceChildren(...l, nuevo('p', 'grupo', 'Tus remedios'), remedios.length ? caja : nuevo('p', 'ayuda', 'No tenés. Hay en farmacias, clínicas y baños.'));
  }
  private saber(y: Yo) {
    const s = y.saber, cab = nuevo('div', 'puntos'), u = nuevo('u', 'desgaste');
    u.style.setProperty('--v', `${(s.exp / POR_PUNTO) * 100}%`);
    cab.append(nuevo('b', '', s.puntos === 1 ? '1 punto para gastar' : `${s.puntos} puntos para gastar`), u, nuevo('small', '', 'Matar zombis, tapiar puertas, fabricar y arreglar autos te da experiencia.'));
    this.cajas.saber.replaceChildren(cab, ...(Object.keys(HABILIDADES) as Habilidad[]).map((h) => {
      const q = HABILIDADES[h], n = s.niveles[h], d = this.fila(q.icono, q.nombre, q.hace), b = boton('mas', () => this.orden({ o: 'mejorar', h })), nivel = nuevo('span', 'nivel');
      nivel.append(...Array.from({ length: NIVEL_MAXIMO }, (_, i) => nuevo('i', i < n ? 'si' : '')));
      nivel.title = `Nivel ${n} de ${NIVEL_MAXIMO}`;
      d.querySelector('.cosa')!.append(nivel);
      b.textContent = n >= NIVEL_MAXIMO ? 'Máximo' : `Subir · ${cuesta(n)}`;
      b.disabled = n >= NIVEL_MAXIMO || s.puntos < cuesta(n);
      b.ariaLabel = `Mejorar ${q.nombre}: cuesta ${cuesta(n)}`;
      d.append(b);
      return d;
    }));
  }
  private fabricar(y: Yo) {
    this.cajas.fabricar.replaceChildren(...RECETAS.map((r) => {
      const f = falta(r, y.mochila), pide = [...r.pide.map((p) => `${p.n > 1 ? `${p.n} ` : ''}${objeto(p.o).nombre.toLowerCase()}`), ...(r.con ? [objeto(r.con).nombre.toLowerCase()] : [])].join(' + ');
      const d = this.fila(r.icono, r.nombre, f.length ? `Te falta: ${f.join(', ')}` : r.ayuda ?? pide, f.length ? 'no' : ''), b = boton('mas', () => this.orden({ o: 'fabricar', id: r.id }));
      b.textContent = 'Hacer';
      b.disabled = f.length > 0;
      d.title = pide;
      d.append(b);
      return d;
    }));
  }
}
