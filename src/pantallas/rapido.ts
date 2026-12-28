/**
 * Comer, tomar, curarse, cambiar de arma y empujar sin abrir la mochila: una tecla o un toque.
 * Los botones mandan la misma tecla que el teclado, así la acción se programa una sola vez.
 */
import './jugabilidad.css';
import type { Foto, Orden } from '../reglas/mundo';
import { POCO, sirvePara, type Necesidad } from '../reglas/necesidades';
import { objeto } from '../reglas/objetos';
import { $ } from './hud';
import { icono } from './iconos';

const ORDENES: Record<string, Orden> = {
  Digit1: { o: 'rapido', que: 'come' },
  Digit2: { o: 'rapido', que: 'toma' },
  Digit3: { o: 'rapido', que: 'cura' },
  Digit4: { o: 'cambiarArma' },
};
/** La orden de una tecla rápida, o null si esa tecla no es de acá. */
export const ordenRapida = (code: string): Orden | null => ORDENES[code] ?? null;

const BOTONES: [id: string, code: string, dibujo: string, nombre: string, que: Necesidad | null][] = [
  ['q-comer', 'Digit1', 'chipa', 'Comer', 'come'],
  ['q-tomar', 'Digit2', 'agua', 'Tomar', 'toma'],
  ['q-curar', 'Digit3', 'venda', 'Curarse', 'cura'],
  ['q-arma', 'Digit4', 'puno', 'Cambiar de arma', null],
];

export class Rapido {
  private firma = '';
  private caja = document.createElement('div');
  constructor() {
    this.caja.id = 'rapido';
    for (const [id, code, dibujo, nombre] of BOTONES) this.caja.append(this.boton(id, code, dibujo, nombre));
    $('hud').append(this.caja, this.boton('t-empujar', 'KeyR', 'mano', 'Empujar'));
    // en la computadora, el clic derecho también empuja
    $('lienzo').addEventListener('pointerdown', (e) => { if (e.button === 2 && e.pointerType === 'mouse') this.mandar('KeyR'); });
  }
  private mandar(code: string) {
    dispatchEvent(new KeyboardEvent('keydown', { code }));
    dispatchEvent(new KeyboardEvent('keyup', { code }));
  }
  private boton(id: string, code: string, dibujo: string, nombre: string) {
    const b = document.createElement('button'), k = document.createElement('kbd'), d = document.createElement('span'), n = document.createElement('small');
    b.id = id;
    b.type = 'button';
    b.title = b.ariaLabel = nombre;
    b.tabIndex = -1;
    k.textContent = code.slice(-1);
    d.innerHTML = icono(dibujo);
    b.append(k, d, n);
    // al apoyar y no al soltar: así anda con el otro pulgar caminando
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); this.mandar(code); });
    return b;
  }
  actualizar(y: NonNullable<Foto['yo']>) {
    const cuantos = (q: Necesidad) => y.mochila.reduce((s, c) => s + (sirvePara(c.o, q) ? c.n : 0), 0);
    const pide = { come: y.hambre < POCO, toma: y.sed < POCO, cura: y.sangra || y.vida < 40 };
    const arma = y.mochila[y.arma], armas = y.mochila.filter((c) => objeto(c.o).arma).length;
    const estado = BOTONES.map(([, , , , q]) => (q ? [cuantos(q), pide[q]] : [armas, arma?.o]));
    const firma = JSON.stringify(estado);
    if (firma === this.firma) return;
    this.firma = firma;
    BOTONES.forEach(([id, , dibujo, , q]) => {
      const b = $(id), n = q ? cuantos(q) : armas;
      b.querySelector('span')!.innerHTML = icono(q || !arma ? dibujo : arma.o);
      b.querySelector('small')!.textContent = String(n);
      b.classList.toggle('nada', !n);
      b.classList.toggle('pide', !!q && pide[q]);
    });
  }
}
