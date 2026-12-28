/**
 * El comienzo de cada partida: la cámara llega volando sobre la ciudad, baja hasta el personaje, le da la vuelta y
 * se acomoda para jugar. Con cualquier tecla, clic o toque se saltea, y si se acerca un zombi se corta sola.
 */
import type { Escena } from '../dibujo/escena';
import type { Ciudad } from '../reglas/ciudad';
import { $ } from './hud';

const BAJA = 4.9, TOTAL = 7.2, LEJOS = 82, CERCA = 5.4, VUELO = 38;
const FRASES = ['No sabés cuántos quedan. Ellos tampoco.', 'Ayer había vecinos. Hoy hay silencio.', 'Comida, agua y una puerta que cierre. En ese orden.', 'Si escuchás pasos, que sean los tuyos.', 'La tierra es colorada. El resto, no preguntes.'];
const suave = (q: number) => { const u = Math.min(1, Math.max(0, q)); return u * u * u * (u * (u * 6 - 15) + 10); };

export class Entrada {
  activa = false;
  /** Corrimiento de la cámara respecto del personaje. */
  dx = 0;
  dz = 0;
  /** Cuánto se nota lo que el personaje no ve: durante el vuelo se ve todo. */
  vision = 1;
  private t = 0;
  private giro = 0;
  private distancia = 0;
  private pausar = false;
  private e = document.createElement('div');

  constructor(private escena: Escena, private ciudad: Ciudad) {
    this.e.id = 'entrada';
    this.e.hidden = true;
    this.e.innerHTML = '<i></i><i></i><div><p class="cuando"></p><h2></h2><p class="donde">Posadas, Misiones</p><p class="frase"></p></div><small><span class="solo-pc">Cualquier tecla para saltear</span><span class="solo-tactil">Tocá para saltear</span></small>';
    document.body.append(this.e);
    // no se comen la tecla ni el toque: saltean y además hacen lo suyo
    addEventListener('keydown', (e) => { if (!e.repeat && !['Meta', 'Control', 'Alt'].includes(e.key)) this.saltear(); }, { capture: true });
    addEventListener('pointerdown', () => this.saltear(), { capture: true });
  }

  /** Devuelve para dónde mira el personaje, así queda de frente a la cámara. null: sin animación. */
  empezar(x: number, z: number, dia: number, hora: number): number | null {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return null;
    this.activa = true;
    this.t = 0;
    this.giro = this.escena.giroMeta;
    this.distancia = this.escena.distanciaMeta;
    this.pausar = !$('pausa').hidden;   // el que crea una partida ve la invitación al terminar
    $('pausa').hidden = true;
    const m = Math.floor((hora % 1) * 60), q = (s: string) => this.e.querySelector(s)!;
    q('.cuando').textContent = `Día ${dia} · ${String(Math.floor(hora)).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    q('h2').textContent = this.calle(x, z);
    q('.frase').textContent = FRASES[Math.floor(Math.random() * FRASES.length)];
    this.e.hidden = false;
    this.e.className = '';
    void this.e.offsetWidth;   // para que la animación arranque de cero cada vez
    this.e.className = 'va';
    document.body.classList.add('en-entrada');
    this.avanzar(0, 0);
    return this.giro - 0.5 + Math.PI;
  }

  /** Cada cuadro, antes de mover la cámara. */
  avanzar(dt: number, riesgo: number) {
    if (!this.activa) {
      // al saltearla, la inclinación vuelve de a poco
      if (this.escena.toma) { this.escena.toma.cuanto -= dt * 3; if (this.escena.toma.cuanto <= 0) this.escena.toma = null; }
      const k = Math.max(0, 1 - dt * 7);
      this.dx *= k; this.dz *= k; this.vision += (1 - this.vision) * (1 - k);
      return;
    }
    this.t += Math.min(dt, 0.05);   // si se traba, la cámara no pega un salto
    if (riesgo > 0.35 && this.t > 1) { this.saltear(); return; }
    if (this.t >= TOTAL) { this.terminar(); return; }
    const a = suave(this.t / BAJA), b = suave((this.t - BAJA + 0.5) / (TOTAL - BAJA + 0.5)), s = this.escena;
    s.distancia = s.distanciaMeta = LEJOS * (CERCA / LEJOS) ** a * (this.distancia / CERCA) ** b;
    s.giro = s.giroMeta = this.giro - 2.7 * (1 - a) - 0.5 * (1 - b);
    s.toma = { incl: 0.62 - 0.3 * a, cuanto: 1 - b };
    const f = VUELO * (1 - a);
    this.dx = Math.sin(this.giro + 1.2) * f;
    this.dz = Math.cos(this.giro + 1.2) * f;
    this.vision = b;
  }

  saltear() { if (this.activa && this.t > 0.25) this.terminar(); }
  /** Al volver al menú en la mitad. */
  cortar() { this.pausar = false; if (this.activa) this.terminar(); this.dx = this.dz = 0; this.escena.toma = null; }

  private terminar() {
    this.activa = false;
    this.escena.giroMeta = this.giro;
    this.escena.distanciaMeta = this.distancia;
    document.body.classList.remove('en-entrada');
    this.e.className = 'va chau';
    setTimeout(() => { if (!this.activa) this.e.hidden = true; }, 700);
    if (this.pausar) $('pausa').hidden = false;
    this.pausar = false;
  }

  /** La calle con nombre que queda más cerca. */
  private calle(x: number, z: number) {
    let mejor = 'Posadas', dm = 90;
    for (const c of this.ciudad.mapa.calles) {
      if (!c.n) continue;
      for (let i = 0; i + 3 < c.p.length; i += 2) {
        const [ax, az, bx, bz] = c.p.slice(i, i + 4), l2 = (bx - ax) ** 2 + (bz - az) ** 2 || 1;
        const s = Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / l2)), d = Math.hypot(ax + (bx - ax) * s - x, az + (bz - az) * s - z);
        if (d < dm) { dm = d; mejor = c.n; }
      }
    }
    return mejor;
  }
}
