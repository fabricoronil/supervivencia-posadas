/**
 * El minimapa y el mapa grande. Los dos funcionan igual: rueda o + y − para acercar, arrastrar para moverlo
 * (queda fijo en esa zona), ◎ para volver a seguir al personaje y un toque para clavar o sacar una marca.
 */
import { COMERCIOS } from './iconos';

export interface Punto { x: number; z: number }
export interface Marca extends Punto { color: string; radio: number; texto?: string; borde?: boolean }
/** Lo que comparten los mapas: el dibujo de fondo, los nombres de las calles y la marca del jugador. */
export interface Base { fondo: HTMLCanvasElement; esc: number; x0: number; z1: number; calles: { x: number; z: number; a: number; n: string; largo: number }[]; sitios: { x: number; z: number; t: string; n: string }[]; marca: Punto | null; alMarcar: () => void }

const CERCA = 6, LEJOS = 0.22;   // puntos de pantalla por metro
const LETRA = '"Barlow Condensed", system-ui, sans-serif';
const DIBUJOS = new Map(Object.entries(COMERCIOS).map(([t, q]) => [t, new Path2D(q.d)]));
type Caja = [number, number, number, number];
const chocan = (a: Caja, l: Caja[]) => l.some((b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]);
export class Mapa {
  /** Zona fijada; si es null, sigue al personaje. */
  fija: Punto | null = null;
  private yo = { x: 0, z: 0, giro: 0, mira: 0 };
  private marcas: Marca[] = [];
  private toque: { x: number; y: number; movido: boolean } | null = null;
  constructor(private c: HTMLCanvasElement, private base: Base, private escala: number, private o: { chico: boolean; gira: boolean; volver: HTMLElement; mas: HTMLElement; menos: HTMLElement }) {
    c.addEventListener('wheel', (e) => { e.preventDefault(); this.acercar(Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) * 0.006), e); }, { passive: false });
    c.addEventListener('pointerdown', (e) => { if (e.button) return; e.preventDefault(); c.setPointerCapture(e.pointerId); this.toque = { x: e.clientX, y: e.clientY, movido: false }; });
    c.addEventListener('pointermove', (e) => {
      const t = this.toque; if (!t || (!t.movido && Math.hypot(e.clientX - t.x, e.clientY - t.y) < 5)) return;
      const antes = this.enMundo(t.x, t.y), ahora = this.enMundo(e.clientX, e.clientY), m = this.medio(); this.fijar({ x: m.x + antes.x - ahora.x, z: m.z + antes.z - ahora.z });
      this.toque = { x: e.clientX, y: e.clientY, movido: true }; this.pintar();
    });
    c.addEventListener('pointerup', (e) => { const t = this.toque; this.toque = null; if (t && !t.movido) this.marcar(this.enMundo(e.clientX, e.clientY)); });
    c.addEventListener('pointercancel', () => { this.toque = null; });
    // sin esto el botón se queda con el teclado y la barra espaciadora lo vuelve a apretar
    for (const [b, f] of [[o.mas, () => this.acercar(1.5)], [o.menos, () => this.acercar(1 / 1.5)], [o.volver, () => { this.fijar(null); this.pintar(); }]] as const) { b.addEventListener('pointerdown', (e) => e.preventDefault()); b.addEventListener('click', f); }
    this.fijar(null);
  }
  actualizar(yo: Mapa['yo'], marcas: Marca[]) { this.yo = yo; this.marcas = marcas; this.pintar(); }
  private medio(): Punto {
    const p = this.fija ?? this.yo;
    if (this.o.chico) return p;
    // el mapa grande no se pasa del borde: nunca queda un pedazo vacío
    const { fondo, esc, x0, z1 } = this.base, w = fondo.width / esc, h = fondo.height / esc, a = this.c.clientWidth / this.escala / 2, b = this.c.clientHeight / this.escala / 2;
    return { x: a * 2 >= w ? x0 + w / 2 : Math.max(x0 + a, Math.min(x0 + w - a, p.x)), z: b * 2 >= h ? z1 - h / 2 : Math.min(z1 - b, Math.max(z1 - h + b, p.z)) };
  }
  /** Lo más lejos que se puede mirar: en el mapa grande, hasta que la ciudad llena el cuadro. */
  private lejos() { const { fondo, esc } = this.base; return this.o.chico ? LEJOS : Math.max(LEJOS, (this.c.clientWidth * esc) / fondo.width, (this.c.clientHeight * esc) / fondo.height); }
  private fijar(p: Punto | null) {
    const { fondo, esc, x0, z1 } = this.base; this.fija = p && { x: Math.max(x0, Math.min(x0 + fondo.width / esc, p.x)), z: Math.min(z1, Math.max(z1 - fondo.height / esc, p.z)) }; this.o.volver.hidden = !p;
  }
  private acercar(k: number, e?: { clientX: number; clientY: number }) {
    const antes = e && this.fija && this.enMundo(e.clientX, e.clientY); this.escala = Math.max(this.lejos(), Math.min(CERCA, this.escala * k));
    if (e && antes) { const a = this.enMundo(e.clientX, e.clientY), m = this.medio(); this.fijar({ x: m.x + antes.x - a.x, z: m.z + antes.z - a.z }); }   // se acerca hacia el puntero
    this.pintar();
  }
  private marcar(p: Punto) { const b = this.base, m = b.marca; b.marca = m && Math.hypot(m.x - p.x, m.z - p.z) * this.escala < 14 ? null : p; b.alMarcar(); this.pintar(); }
  private giro() { return this.o.gira ? this.yo.giro : 0; }
  private enMundo(cx: number, cy: number): Punto { const r = this.c.getBoundingClientRect(), a = (cx - r.left - r.width / 2) / this.escala, b = (cy - r.top - r.height / 2) / this.escala, g = this.giro(), m = this.medio(); return { x: m.x + a * Math.cos(g) - b * Math.sin(g), z: m.z - (a * Math.sin(g) + b * Math.cos(g)) }; }

  private pintar() {
    const { c, base } = this, an = c.clientWidth, al = c.clientHeight; if (!an) return;
    const chico = this.o.chico, escala = (this.escala = Math.max(this.lejos(), this.escala));
    const dpr = Math.min(2, devicePixelRatio || 1), W = Math.round(an * dpr), H = Math.round(al * dpr); if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    const g = c.getContext('2d')!, m = this.medio(), giro = this.giro(), cs = Math.cos(giro), sn = Math.sin(giro);
    const en = (p: Punto): [number, number] => { const a = (p.x - m.x) * escala, b = -(p.z - m.z) * escala; return [a * cs + b * sn, -a * sn + b * cs]; };
    g.setTransform(dpr, 0, 0, dpr, W / 2, H / 2); g.fillStyle = '#4a483f'; g.fillRect(-an, -al, an * 2, al * 2);
    g.save(); g.rotate(-giro); const k = escala / base.esc; g.imageSmoothingQuality = 'high'; g.drawImage(base.fondo, (base.x0 - m.x) * escala, -(base.z1 - m.z) * escala, base.fondo.width * k, base.fondo.height * k); g.restore();
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    this.calles(g, en, giro, an, al);
    const ocupado: Caja[] = this.marcas.flatMap((q): Caja[] => { const [a, b] = en(q), w = (q.texto?.length ?? 0) * 3.6 + 10; return [[a - w, b - 32, a + w, b + 8]]; });
    if (!chico) this.sitios(g, en, an, al, ocupado);

    const tx = an / 2 - 14, ty = al / 2 - 14, dentro = (a: number, b: number) => Math.abs(a) < tx && Math.abs(b) < ty;
    const flecha = (a: number, b: number, r: number, color: string, t: number) => {
      g.save(); g.translate(a, b); g.rotate(r); g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 4;
      g.beginPath(); g.moveTo(0, -t); g.lineTo(t * 0.72, t * 0.75); g.lineTo(0, t * 0.36); g.lineTo(-t * 0.72, t * 0.75); g.closePath();
      g.lineWidth = 3; g.strokeStyle = '#14110f'; g.stroke(); g.shadowBlur = 0; g.fillStyle = color; g.fill(); g.restore();
    };
    const dibujar = (q: Marca) => {
      const [a, b] = en(q);
      if (!dentro(a, b)) { if (q.borde) { const s = Math.min(tx / Math.abs(a || 1e-3), ty / Math.abs(b || 1e-3)); flecha(a * s, b * s, Math.atan2(b, a) + Math.PI / 2, q.color, 8); } return; }
      g.strokeStyle = '#14110f'; g.fillStyle = q.color; g.lineWidth = 3; g.beginPath(); g.arc(a, b, q.radio, 0, 6.29); g.stroke(); g.fill();
      if (!q.texto || chico) return;
      g.font = `600 14px ${LETRA}`;
      const w = g.measureText(q.texto).width + 14, x = Math.max(-an / 2 + w / 2 + 4, Math.min(an / 2 - w / 2 - 4, a)), y = b - q.radio - 15, caja: Caja = [x - w / 2, y - 11, x + w / 2, y + 11];
      if (chocan(caja, nombres)) return;
      nombres.push(caja);
      g.fillStyle = 'rgba(14, 15, 16, .86)'; g.fillRect(x - w / 2, y - 10, w, 20); g.fillStyle = q.color; g.fillRect(x - w / 2, y - 10, 2, 20); g.fillText(q.texto, x + 1, y + 0.5);
    };
    // de atrás para adelante: lo importante va último en la lista y arriba; los nombres que se taparían no se escriben
    const nombres: Caja[] = [];
    for (const q of [...this.marcas].reverse()) dibujar(q);
    if (base.marca) {
      const [a, b] = en(base.marca);
      if (!dentro(a, b)) dibujar({ ...base.marca, color: '#ff8fc4', radio: 5, borde: true });
      else { g.strokeStyle = '#14110f'; g.fillStyle = '#ff8fc4'; g.lineWidth = 3; g.beginPath(); g.moveTo(a, b); g.bezierCurveTo(a - 3, b - 6, a - 7, b - 8, a - 7, b - 13); g.arc(a, b - 13, 7, Math.PI, 0); g.bezierCurveTo(a + 7, b - 8, a + 3, b - 6, a, b); g.stroke(); g.fill(); g.fillStyle = '#3a1526'; g.beginPath(); g.arc(a, b - 13, 2.6, 0, 6.29); g.fill(); }
    }
    const [a, b] = en(this.yo);
    if (!dentro(a, b)) dibujar({ ...this.yo, color: '#f0573a', radio: 5, borde: true }); else flecha(a, b, this.yo.mira - giro, '#f0573a', 10);
    if (!chico) this.medidas(g, an, al);
  }
  /** Nombres de las calles, cuando entran. */
  private calles(g: CanvasRenderingContext2D, en: (p: Punto) => [number, number], giro: number, an: number, al: number) {
    if (this.escala <= 0.75) return;
    const letra = this.o.chico ? 11 : 13, puestos: [string, number, number][] = [];
    g.font = `600 ${letra}px ${LETRA}`; g.lineWidth = 3; g.strokeStyle = 'rgba(28, 26, 25, .82)'; g.fillStyle = '#f6f1e4';
    for (const q of this.base.calles) {
      const [a, b] = en(q);
      if (Math.abs(a) > an / 2 || Math.abs(b) > al / 2 || q.largo * this.escala < q.n.length * letra * 0.42 || puestos.some((p) => Math.hypot(p[1] - a, p[2] - b) < (p[0] === q.n ? 280 : letra * 2.5))) continue;
      puestos.push([q.n, a, b]);
      let r = -q.a - giro; r = Math.atan2(Math.sin(r), Math.cos(r)); if (r > 1.58) r -= Math.PI; else if (r < -1.56) r += Math.PI;
      g.save(); g.translate(a, b); g.rotate(r); g.strokeText(q.n, 0, 0); g.fillText(q.n, 0, 0); g.restore();
    }
  }
  /** Comercios con su signo, y los nombres de plazas, iglesias y museos. Lo que no entra, no se amontona. */
  private sitios(g: CanvasRenderingContext2D, en: (p: Punto) => [number, number], an: number, al: number, ocupado: Caja[]) {
    const afuera = (a: number, b: number) => Math.abs(a) > an / 2 + 10 || Math.abs(b) > al / 2 + 10;
    for (const [t, q] of Object.entries(COMERCIOS)) {
      if (this.escala < q.desde) continue;
      for (const s of this.base.sitios) {
        if (s.t !== t) continue;
        const [a, b] = en(s), caja: Caja = [a - 9, b - 9, a + 9, b + 9];
        if (afuera(a, b) || chocan(caja, ocupado)) continue;
        ocupado.push(caja);
        g.fillStyle = '#f4efe2'; g.beginPath(); g.roundRect(a - 9, b - 9, 18, 18, 4); g.fill();
        g.fillStyle = q.color; g.beginPath(); g.roundRect(a - 8, b - 8, 16, 16, 3); g.fill();
        g.save(); g.translate(a - 6.6, b - 6.6); g.scale(0.55, 0.55); g.fillStyle = '#f8f4ea'; g.fill(DIBUJOS.get(t)!); g.restore();
      }
    }
    if (this.escala < 1.2) return;
    g.font = `italic 600 13px ${LETRA}`; g.lineWidth = 3; g.strokeStyle = 'rgba(28, 26, 25, .82)'; g.fillStyle = '#e4ecc9';
    for (const s of this.base.sitios) {
      if (s.t !== 'referencia') continue;
      const [a, b] = en(s), w = g.measureText(s.n).width / 2 + 2, caja: Caja = [a - w, b - 8, a + w, b + 8];
      if (afuera(a, b) || chocan(caja, ocupado)) continue;
      ocupado.push(caja);
      g.strokeText(s.n, a, b); g.fillText(s.n, a, b);
    }
  }
  /** La regla en metros y el norte. */
  private medidas(g: CanvasRenderingContext2D, an: number, al: number) {
    const metros = [20, 50, 100, 200, 500].find((v) => v * this.escala > 70) ?? 500, l = metros * this.escala, x = -an / 2 + 16, y = al / 2 - 16;
    g.fillStyle = 'rgba(14, 15, 16, .8)'; g.fillRect(x - 8, y - 22, l + 16, 30);
    g.fillStyle = '#f4efe2'; g.fillRect(x, y - 3, l, 4); g.fillStyle = '#14110f'; g.fillRect(x + l / 2, y - 2, l / 2 - 1, 2);
    g.fillStyle = '#f4efe2'; g.font = `600 12px ${LETRA}`; g.textAlign = 'left'; g.fillText('0', x, y - 12); g.textAlign = 'right'; g.fillText(`${metros} m`, x + l, y - 12); g.textAlign = 'center';
    const nx = x + l + 32, ny = y - 7;
    g.fillStyle = 'rgba(14, 15, 16, .8)'; g.fillRect(nx - 15, ny - 15, 30, 30);
    g.fillStyle = '#f4efe2'; g.beginPath(); g.moveTo(nx, ny - 11); g.lineTo(nx + 5, ny + 1); g.lineTo(nx - 5, ny + 1); g.closePath(); g.fill(); g.fillText('N', nx, ny + 8);
  }
}
