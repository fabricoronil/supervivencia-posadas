/** Cuánto ruido estás haciendo: una oreja con cuatro rayitas. Cuantas más, de más lejos te oyen. */
import './poblacion.css';
import { $ } from '../pantallas/hud';
import type { Vista } from './index';

const TOPES = [1, 6, 14, 40];   // metros a los que se oye: callado · un paso · corriendo o una pelea · motor, vidrios · alarma, tiros
const DICE = ['No hacés ruido', 'Hacés poco ruido', 'Te oyen en la cuadra', 'Te oyen desde lejos', 'Te oye medio barrio'];

export class VistaPoblacion implements Vista {
  private caja = document.createElement('div');
  private nivel = -1;
  constructor() {
    this.caja.id = 'ruido';
    this.caja.setAttribute('role', 'img');
    this.caja.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 9.500a5 5 0 0 1 10 0c0 3.500-3.500 4-3.500 7a3 3 0 0 1-5.500 1.500M10 10a2 2 0 0 1 4 0c0 1.500-1.800 1.800-1.800 3.500" fill="none" stroke="currentColor" stroke-width="1.900" stroke-linecap="round"/></svg><i></i><i></i><i></i><i></i>';
    $('estado').after(this.caja);
    this.poner(0);
  }
  private poner(n: number) {
    if (n === this.nivel) return;
    this.nivel = n;
    this.caja.dataset.n = String(n);
    this.caja.title = this.caja.ariaLabel = DICE[n];
  }
  recibir(mio: unknown) {
    const m = typeof mio === 'number' ? mio : 0;
    this.poner(TOPES.filter((q) => m >= q).length);
  }
  terminar() { this.poner(0); }
}
