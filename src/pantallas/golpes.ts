/** Que cada golpe se entienda: cuánto le queda al zombi, si fue por sorpresa y de qué lado te mordieron. */
import type { Suceso } from '../reglas/mundo';
import { $ } from './hud';

const DURA = 2.6;
interface Barra { e: HTMLElement; queda: number; x: number; z: number }
type Proyectar = (x: number, y: number, z: number) => { x: number; y: number; z: number };

export class Golpes {
  private barras = new Map<number, Barra>();
  private heridas: { e: HTMLElement; r: number; queda: number }[] = [];
  private nuevo(clase: string, texto = '') {
    const e = document.createElement('div');
    e.className = clase;
    e.textContent = texto;
    $('nombres').append(e);
    return e;
  }
  pego(s: Extract<Suceso, { s: 'sangre' }>) {
    let b = this.barras.get(s.id);
    if (!b) {
      b = { e: this.nuevo('vida-z'), queda: 0, x: s.x, z: s.z };
      b.e.append(document.createElement('i'));
      this.barras.set(s.id, b);
    }
    b.queda = s.fuerte ? 0.9 : DURA;
    (b.e.firstChild as HTMLElement).style.width = `${s.queda * 100}%`;
    b.e.dataset.dice = s.fuerte ? '¡Abajo!' : s.sorpresa ? '¡Por sorpresa!' : '';
    // vuelve a arrancar el salto aunque el golpe anterior siga a la vista
    b.e.classList.remove('salta');
    void b.e.offsetWidth;
    b.e.classList.add('salta');
  }
  mordieron(r: number) { this.heridas.push({ e: this.nuevo('mordida'), r, queda: 1.1 }); }
  limpiar() {
    for (const b of this.barras.values()) b.e.remove();
    for (const h of this.heridas) h.e.remove();
    this.barras.clear();
    this.heridas = [];
  }
  animar(dt: number, giro: number, yo: { x: number; z: number }, vivos: Map<number, { x: number; z: number; malla: { isEnabled(): boolean } }>, donde: Proyectar) {
    for (const [id, b] of this.barras) {
      const z = vivos.get(id);
      b.queda -= dt;
      if (b.queda <= 0 || !z) { b.e.remove(); this.barras.delete(id); continue; }
      const p = donde(z.x, 2.05, z.z);
      b.e.hidden = !z.malla.isEnabled();
      b.e.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px) translate(-50%,-100%)`;
    }
    const c = this.heridas.length ? donde(yo.x, 1, yo.z) : null;
    this.heridas = this.heridas.filter((h) => {
      h.queda -= dt;
      if (h.queda <= 0 || !c) { h.e.remove(); return false; }
      h.e.style.opacity = String(Math.min(1, h.queda * 1.6));
      h.e.style.transform = `translate(${c.x.toFixed(1)}px,${c.y.toFixed(1)}px) rotate(${(h.r - giro).toFixed(2)}rad) translate(-50%,-92px)`;
      return true;
    });
  }
}
