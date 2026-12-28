/**
 * Lo que se puede hacer donde uno está parado. Lo más a mano va en el cartel y se hace con la E (o tocándolo);
 * si hay más de una cosa, la T (o el botón ⋯) abre la lista.
 */
import './acciones.css';
import { $ } from './hud';
import { icono } from './iconos';

export interface Accion {
  /** Único: `puerta 12`, `ventana 40 trepar`. */
  id: string;
  /** Lo que dice: "Abrir la ventana". */
  texto: string;
  /** Un dibujo de iconos.ts, para el celular y la lista. */
  icono: string;
  /** A cuántos metros está. Gana la E la de menor `d`; las demás van a la lista en ese orden. */
  d: number;
  /** No ocupa nunca la E: solo aparece en la lista. */
  aparte?: boolean;
  hacer(): void;
}

export class Acciones {
  lista: Accion[] = [];
  abierta = false;
  private menu = document.createElement('div');
  private mas = document.createElement('button');
  private firma = '';
  constructor(private tactil: () => boolean) {
    this.menu.id = 'acciones';
    this.menu.hidden = true;
    this.mas.id = 'mas-acciones';
    this.mas.type = 'button';
    this.mas.tabIndex = -1;
    this.mas.hidden = true;
    this.mas.title = this.mas.ariaLabel = 'Más cosas para hacer acá';
    this.mas.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.alternar(); });
    $('accion').after(this.menu, this.mas);
  }
  get principal(): Accion | null { return this.lista.find((a) => !a.aparte) ?? null; }
  alternar() { this.abierta = !this.abierta && this.lista.length > 0; this.firma = ''; this.dibujar(false); }
  cerrar() { if (this.abierta) this.alternar(); }
  /** Con la lista abierta, un número elige. Devuelve true si la tecla era de acá. */
  tecla(code: string) {
    const n = this.abierta && /^Digit([1-9])$/.exec(code);
    if (!n) return false;
    this.elegir(Number(n[1]) - 1);
    return true;
  }
  private elegir(i: number) { const a = this.lista[i]; if (!a) return; this.cerrar(); a.hacer(); }
  /** `ocupado`: está revisando algo o con algo abierto, y no se ofrece nada. */
  actualizar(l: Accion[], ocupado: boolean) {
    this.lista = ocupado ? [] : l.sort((a, b) => a.d - b.d).slice(0, 9);
    if (!this.lista.length) this.abierta = false;
    this.dibujar(ocupado);
  }
  private dibujar(ocupado: boolean) {
    const p = this.principal, otras = this.lista.length - (p ? 1 : 0), dedos = this.tactil();
    const firma = [ocupado, this.abierta, dedos, ...this.lista.map((a) => a.id + a.texto)].join('|');
    if (firma === this.firma) return;
    this.firma = firma;
    this.mas.hidden = !otras || this.abierta;
    this.mas.innerHTML = dedos ? '⋯' : `<b>T</b> ${p ? 'más' : 'opciones'} (${otras})`;
    this.menu.hidden = !this.abierta;
    if (this.abierta) this.menu.replaceChildren(...this.lista.map((a, i) => {
      const b = document.createElement('button'), n = document.createElement('b'), t = document.createElement('span');
      b.type = 'button';
      b.tabIndex = -1;
      n.innerHTML = dedos ? icono(a.icono) || '•' : String(i + 1);
      t.textContent = a.texto;
      b.append(n, t);
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.elegir(i); });
      return b;
    }));
  }
}
