/**
 * La cámara con el mouse y con el touchpad: clic derecho y arrastrar (o dos dedos en el touchpad) gira e inclina, la
 * rueda (o pellizcar) acerca. Un clic derecho corto, sin arrastrar, sigue empujando.
 */
import { esTouchpad } from './controles';

const QUIETO = 6, CORTO = 350;   // píxeles y milésimas: más que eso ya no es un clic

export class Camara {
  /** Mientras se gira, el personaje no sigue al puntero. */
  girando = false;
  private boton: { id: number; x: number; y: number; t: number } | null = null;
  private gesto = { t: -Infinity, touchpad: false };

  constructor(lienzo: HTMLElement, girar: (dx: number, dy: number) => void, acercar: (k: number) => void) {
    lienzo.addEventListener('pointerdown', (e) => {
      if (e.button !== 2 || e.pointerType === 'touch') return;
      this.boton = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now() };
      lienzo.setPointerCapture(e.pointerId);   // para seguir girando aunque el puntero pase por arriba de un cartel
    });
    // antes que nadie: el que apunta con el mouse tiene que saber si se está girando
    addEventListener('pointermove', (e) => {
      const b = this.boton;
      if (!b || e.pointerId !== b.id) return;
      if (!(e.buttons & 2)) { this.soltar(); return; }
      const dx = e.clientX - b.x, dy = e.clientY - b.y;
      if (!this.girando && Math.hypot(dx, dy) < QUIETO) return;
      this.girando = true;
      b.x = e.clientX;
      b.y = e.clientY;
      girar(dx, dy);
    }, { capture: true });
    addEventListener('pointerup', (e) => {
      const b = this.boton;
      if (!b || e.pointerId !== b.id || e.buttons & 2) return;
      const clic = !this.girando && performance.now() - b.t < CORTO;
      this.soltar();
      if (clic) for (const t of ['keydown', 'keyup']) dispatchEvent(new KeyboardEvent(t, { code: 'KeyR' }));
    });
    addEventListener('pointercancel', () => this.soltar());
    addEventListener('blur', () => this.soltar());

    lienzo.addEventListener('wheel', (e) => {
      e.preventDefault();
      // un mismo envión no cambia de aparato a mitad de camino
      if (e.timeStamp - this.gesto.t > 250) this.gesto.touchpad = esTouchpad(e);
      this.gesto.t = e.timeStamp;
      if (this.gesto.touchpad && !e.ctrlKey) { girar(-e.deltaX, -e.deltaY); return; }
      // pellizcar en el touchpad llega como rueda con Control. Es proporcional a lo que se giró
      const d = e.deltaY * (e.deltaMode ? 30 : 1) * (e.ctrlKey ? 4 : 1);
      acercar(Math.exp(Math.max(-100, Math.min(100, d)) * 0.0016));
    }, { passive: false });
  }
  private soltar() { this.boton = null; this.girando = false; }
}
