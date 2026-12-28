/** Los avisos del cuerpo: aparecen solo cuando algo anda mal, con el dibujo y en dos palabras. */
import type { Foto } from '../reglas/mundo';
import { CASI_NADA, POCO } from '../reglas/necesidades';
import { pesoDe } from '../reglas/objetos';
import { $ } from './hud';
import { icono } from './iconos';

type Animo = [dibujo: string, dice: string, grave: boolean];

export class Animos {
  private firma = '';
  private caja = document.createElement('div');
  constructor() {
    this.caja.id = 'animos';
    $('estado').before(this.caja);
  }
  actualizar(y: NonNullable<Foto['yo']>) {
    const l: Animo[] = [];
    if (y.agonia >= 0) l.push(['vida', 'Agonizando', true]);
    if (y.nausea) l.push(['nausea', 'Náuseas: hay un cuerpo podrido acá', true]);
    if (y.sangra) l.push(['sangre', 'Sangrando: usá una venda', true]);
    if (y.salud.infectado && y.salud.fiebre >= 5) l.push(['fiebre', `Infectado: fiebre ${Math.round(y.salud.fiebre)}%`, true]);
    if (y.salud.heridas.some((h) => !h.mordida)) l.push(['rasguno', 'Rasguño: puede infectarse', false]);
    if (y.agonia < 0 && y.vida < 40) l.push(['vida', y.vida < 20 ? 'Al borde de la muerte' : 'Malherido', y.vida < 20]);
    if (y.sed < POCO) l.push(['sed', y.sed < CASI_NADA ? 'Deshidratado' : 'Con sed', y.sed < CASI_NADA]);
    if (y.hambre < POCO) l.push(['hambre', y.hambre < CASI_NADA ? 'Muerto de hambre' : 'Con hambre', y.hambre < CASI_NADA]);
    if (y.agonia < 0 && y.aguante < 20) l.push(['aire', 'Sin aire', false]);
    if (pesoDe(y.mochila) > y.carga * 0.85) l.push(['peso', 'Muy cargado', false]);
    const firma = JSON.stringify(l);
    if (firma === this.firma) return;
    this.firma = firma;
    this.caja.replaceChildren(...l.map(([dibujo, dice, grave]) => {
      const e = document.createElement('div'), s = document.createElement('span');
      e.className = grave ? 'grave' : '';
      e.innerHTML = icono(dibujo);
      s.textContent = dice;
      e.append(s);
      return e;
    }));
  }
}
