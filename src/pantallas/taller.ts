/** El panel del auto que está al lado (o el que se maneja): cómo está y qué se le puede hacer. */
import type { Ciudad } from '../reglas/ciudad';
import { AUTOS } from '../reglas/autos';
import { comoEsta, desempacar, FUNDIDO, type Visto } from '../reglas/averias';
import type { Foto, Orden } from '../reglas/mundo';
import { opciones, tieneLlave } from '../reglas/taller';
import { $ } from './hud';
import { icono } from './iconos';

const RUEDAS = ['adelante derecha', 'adelante izquierda', 'atrás derecha', 'atrás izquierda'];
/** El estado de un auto según la foto, o el del principio si todavía nadie lo tocó. */
export function verAuto(f: Foto, ciudad: Ciudad, id: number): Visto & { nafta: number } {
  const a = f.autos.find((q) => q[0] === id);
  if (a) return { ...desempacar(a[7], a[8], a[9]), nafta: a[6] };
  return { ...comoEsta(id), anda: false, alarma: false, nafta: ciudad.autos[id].nafta };
}

export class PanelAuto {
  private caja = document.createElement('div');
  private firma = '';
  private id = -1;
  abierto = false;
  /** Cuándo se abrió: el mismo toque que lo abre no tiene que apretar un botón del panel. */
  private desde = 0;
  constructor(private ciudad: Ciudad, private orden: (o: Orden) => void) {
    this.caja.id = 'taller';
    this.caja.className = 'ventana';
    this.caja.hidden = true;
    $('hud').append(this.caja);
  }
  alternar() { if (this.abierto) this.cerrar(); else if (this.id >= 0) this.abrir(); }
  private abrir() { this.abierto = true; this.desde = performance.now(); }
  cerrar() { this.abierto = false; this.caja.hidden = true; this.firma = ''; }
  /** Quiso subir y está cerrado: que vea cómo abrirlo. */
  siEstaCerrado(f: Foto) {
    const y = f.yo;
    if (y && this.id >= 0 && verAuto(f, this.ciudad, this.id).cerrado && !tieneLlave(y.mochila, this.id)) this.abrir();
  }
  /** `id`: el auto que está a mano, o -1. */
  actualizar(f: Foto, id: number, adentro: boolean) {
    this.id = id;
    if (id < 0) { if (this.abierto) this.cerrar(); return; }
    this.caja.hidden = !this.abierto;
    if (!this.abierto || !f.yo) return;
    const e = verAuto(f, this.ciudad, id), y = f.yo, llave = tieneLlave(y.mochila, id);
    const l = opciones(id, e, e.nafta, y.mochila, y.saber.niveles.mecanica, adentro);
    const firma = JSON.stringify([id, e, l, llave]);
    if (firma === this.firma) return;
    this.firma = firma;
    const poner = (t: string, texto: string, clase = '') => { const q = document.createElement(t); q.textContent = texto; q.className = clase; return q; };
    const cab = document.createElement('header'), cerrar = poner('button', '') as HTMLButtonElement;
    cerrar.innerHTML = icono('cerrar');
    cerrar.ariaLabel = 'Cerrar';
    cerrar.onclick = () => performance.now() - this.desde > 400 && this.cerrar();
    cab.append(poner('b', AUTOS[this.ciudad.autos[id].modelo].nombre), cerrar);
    const datos = poner('div', '', 'datos'), dato = (n: string, v: string, mal: boolean) => datos.append(poner('span', n), poner('b', v, mal ? 'mal' : ''));
    const malas = e.ruedas.flatMap((q, i) => (q ? [`${RUEDAS[i]} ${q === 2 ? 'falta' : 'pinchada'}`] : []));
    if (!adentro) dato('Puertas', e.vidrioRoto ? 'Vidrio roto' : e.cerrado ? 'Cerradas con llave' : 'Abiertas', e.cerrado);
    dato('Llave', llave ? 'La tenés' : e.puente ? 'Arranca sin llave' : 'No la tenés', !llave && !e.puente);
    // desde afuera de un auto cerrado no se ve el tablero ni el motor
    if (!e.cerrado) { dato('Motor', e.motor <= FUNDIDO ? 'Fundido' : `${e.motor}%`, e.motor < 40); dato('Nafta', `${Math.ceil(e.nafta)}%`, e.nafta < 15); }
    dato('Ruedas', malas.join(', ') || 'Las cuatro bien', malas.length > 0);
    const hacer = poner('div', '', 'cosas');
    hacer.append(...l.map((o) => {
      const b = document.createElement('button');
      b.type = 'button';
      const d = poner('span', '', 'dibujo'), n = poner('span', '', 'cosa');
      d.innerHTML = icono(o.icono);
      n.append(poner('b', o.nombre), poner('small', o.falta));
      b.append(d, n);
      b.disabled = !!o.falta;
      b.onclick = () => performance.now() - this.desde > 400 && this.orden({ o: 'auto', id, que: o.que });
      return b;
    }));
    this.caja.replaceChildren(cab, datos, hacer);
  }
}
