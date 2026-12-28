/** Elegir en el mapa dónde aparecer: se abre desde el menú y al morir. Se recuerda en esta computadora. */
import { LLEGA, type Ciudad } from '../reglas/ciudad';
import { LUGARES, type IdLugar } from '../reglas/misiones';
import type { Presente, Punto } from '../reglas/mundo';
import { $, type Hud } from './hud';

const CLAVE = 'aparecer';

export class Aparicion {
  /** Lugar guardado. null es la plaza, como siempre. */
  elegido: Punto | null = null;
  private marca: Punto | null = null;
  private alElegir: (p: Punto | null) => void = () => {};
  private alCancelar: () => void = () => {};
  /** Los demás jugadores. Se vuelve a preguntar mientras el mapa está abierto, así se los ve moverse. */
  private otros: () => Presente[] = () => [];
  private repaso = 0;

  constructor(private ciudad: Ciudad, private hud: Hud, private lugares: Record<IdLugar, Punto>) {
    this.elegido = this.leer();
    this.mostrarElegido();
    $('donde-boton').onclick = () => this.abrir(() => $('donde-boton').focus());
    $('donde-aca').onclick = () => { if (this.marca) this.confirmar(this.marca); };
    $('donde-plaza').onclick = () => this.confirmar(null);
    $('donde-cerrar').onclick = () => this.cancelar();
    $('donde-mapa').onclick = (e) => this.tocar(e);
    // primero que nadie: así Escape cierra el mapa y no abre la pausa
    addEventListener('keydown', (e) => {
      if ($('donde').hidden || e.code !== 'Escape') return;
      e.stopImmediatePropagation();
      this.cancelar();
    }, { capture: true });
  }

  abrir(alElegir: (p: Punto | null) => void, otros: () => Presente[] = () => [], alCancelar: () => void = () => {}) {
    this.alElegir = alElegir;
    this.otros = otros;
    this.alCancelar = alCancelar;
    this.marca = this.elegido;
    $('donde').hidden = false;
    this.avisar(this.marca ? this.nombre(this.marca) : 'Tocá una calle, una plaza o la Costanera.');
    this.dibujar();
    clearInterval(this.repaso);
    this.repaso = window.setInterval(() => { if ($('donde').hidden) clearInterval(this.repaso); else this.dibujar(); }, 500);
  }
  cerrar() { $('donde').hidden = true; clearInterval(this.repaso); }
  private cancelar() { this.cerrar(); this.alCancelar(); }

  /** El punto pisable más cercano, o null si por ahí no se puede caminar (el río, por ejemplo). */
  private pisable(x: number, z: number): Punto | null {
    const p = this.ciudad.libreCerca(x, z);
    return this.ciudad.en(p.x, p.z) & LLEGA ? { x: p.x, z: p.z } : null;
  }
  private tocar(e: MouseEvent) {
    const c = $<HTMLCanvasElement>('donde-mapa');
    const px = (e.offsetX / c.clientWidth) * c.width;
    const py = (e.offsetY / c.clientHeight) * c.height;
    const p = this.pisable(...this.hud.deMapa(px, py));
    if (!p) { this.avisar('Ahí no se puede caminar. Tocá una calle o una plaza.'); return; }
    this.marca = p;
    this.avisar(this.nombre(p));
    this.dibujar();
  }
  private confirmar(p: Punto | null) {
    this.elegido = p;
    try {
      if (p) localStorage.setItem(CLAVE, JSON.stringify(p));
      else localStorage.removeItem(CLAVE);
    } catch { /* sin lugar para guardar: vale para esta vez */ }
    this.mostrarElegido();
    this.cerrar();
    this.alElegir(p);
  }
  private leer(): Punto | null {
    try {
      const p = JSON.parse(localStorage.getItem(CLAVE) ?? 'null');
      return p && Number.isFinite(p.x) && Number.isFinite(p.z) ? this.pisable(p.x, p.z) : null;
    } catch { return null; }
  }
  private mostrarElegido() { $('donde-nombre').textContent = this.elegido ? this.nombre(this.elegido) : LUGARES.plaza.nombre; }
  private avisar(t: string) {
    $('donde-aviso').textContent = t;
    $<HTMLButtonElement>('donde-aca').disabled = !this.marca;
  }

  /** Un lugar conocido si está al lado; si no, la calle más cercana. */
  private nombre(p: Punto): string {
    for (const k of Object.keys(LUGARES) as IdLugar[]) {
      if (Math.hypot(this.lugares[k].x - p.x, this.lugares[k].z - p.z) < 30) return LUGARES[k].nombre;
    }
    let cerca = 'La ciudad', dm = Infinity;
    for (const c of this.ciudad.mapa.calles) {
      if (!c.n) continue;
      for (let i = 0; i + 3 < c.p.length; i += 2) {
        const [ax, az, bx, bz] = c.p.slice(i, i + 4), dx = bx - ax, dz = bz - az;
        const k = Math.max(0, Math.min(1, ((p.x - ax) * dx + (p.z - az) * dz) / (dx * dx + dz * dz || 1)));
        const d = Math.hypot(ax + dx * k - p.x, az + dz * k - p.z);
        if (d < dm) { dm = d; cerca = c.n; }
      }
    }
    return cerca;
  }
  private dibujar() {
    const c = $<HTMLCanvasElement>('donde-mapa');
    [c.width, c.height] = this.hud.medidas;
    const g = c.getContext('2d')!;
    g.drawImage(this.hud.fondo, 0, 0, c.width, c.height);
    // los tamaños son los que se ven en la pantalla, sin importar cuánto se achique el mapa
    const u = c.width / (c.clientWidth || c.width), alto = 15 * u;
    g.font = `600 ${alto}px "Barlow Condensed", system-ui`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.strokeStyle = '#000';
    const ocupado: [number, number, number, number][] = [];
    /** Pinta el punto y su nombre donde no tape a otro. Si no entra, el nombre queda afuera, salvo que sea importante. */
    const punto = (p: Punto, color: string, texto: string, r: number, importante: boolean) => {
      const [a, b] = this.hud.aMapa(p.x, p.z), radio = r * u, medio = g.measureText(texto).width / 2 + 3 * u;
      const x = Math.max(medio, Math.min(c.width - medio, a));
      g.fillStyle = color;
      g.lineWidth = 2 * u;
      g.beginPath();
      g.arc(a, b, radio, 0, Math.PI * 2);
      g.stroke();
      g.fill();
      ocupado.push([a - radio, b - radio, a + radio, b + radio]);
      for (let n = 0; n < (importante ? 8 : 2); n++) {
        const y = b + (n % 2 ? 1 : -1) * (radio + alto * (0.75 + Math.floor(n / 2) * 1.1));
        const caja: [number, number, number, number] = [x - medio, y - alto / 2, x + medio, y + alto / 2];
        if (y < alto || y > c.height - alto || ocupado.some((q) => q[0] < caja[2] && q[2] > caja[0] && q[1] < caja[3] && q[3] > caja[1])) continue;
        g.lineWidth = 4 * u;
        g.strokeText(texto, x, y);
        g.fillText(texto, x, y);
        ocupado.push(caja);
        return;
      }
    };
    if (this.marca) punto(this.marca, '#e6b655', 'Aparecés acá', 7, true);
    const otros = this.otros();
    for (const j of otros) punto(j, '#6cc3e8', j.n, 6, true);
    $('donde-otros').textContent = otros.length ? `Celeste: ${otros.map((j) => j.n).join(', ')}` : '';
    for (const k of Object.keys(LUGARES) as IdLugar[]) punto(this.lugares[k], '#e9dfcd', LUGARES[k].nombre.replace(' (Costanera)', ''), 3, false);
  }
}
