/**
 * El minimapa y el mapa grande. Los dos funcionan igual: rueda o + y − para acercar, arrastrar para moverlo
 * (queda fijo en esa zona), ◎ para volver a seguir al personaje y un toque para clavar o sacar una marca.
 */
export interface Punto { x: number; z: number }
export interface Marca extends Punto { color: string; radio: number; texto?: string; borde?: boolean }
/** Lo que comparten los mapas: el dibujo de fondo, los nombres de las calles y la marca del jugador. */
export interface Base { fondo: HTMLCanvasElement; esc: number; x0: number; z1: number; calles: { x: number; z: number; a: number; n: string; largo: number }[]; marca: Punto | null; alMarcar: () => void }

const CERCA = 6, LEJOS = 0.22;   // puntos de pantalla por metro
export class Mapa {
  /** Zona fijada; si es null, sigue al personaje. */
  fija: Punto | null = null;
  private yo = { x: 0, z: 0, giro: 0, mira: 0 };
  private marcas: Marca[] = [];
  private toque: { x: number; y: number; movido: boolean } | null = null;
  constructor(private c: HTMLCanvasElement, private base: Base, private escala: number, private o: { redondo: boolean; gira: boolean; volver: HTMLElement; mas: HTMLElement; menos: HTMLElement }) {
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
  private medio(): Punto { return this.fija ?? this.yo; }
  private fijar(p: Punto | null) {
    const { fondo, esc, x0, z1 } = this.base; this.fija = p && { x: Math.max(x0, Math.min(x0 + fondo.width / esc, p.x)), z: Math.min(z1, Math.max(z1 - fondo.height / esc, p.z)) }; this.o.volver.hidden = !p;
  }
  private acercar(k: number, e?: { clientX: number; clientY: number }) {
    const antes = e && this.fija && this.enMundo(e.clientX, e.clientY); this.escala = Math.max(LEJOS, Math.min(CERCA, this.escala * k));
    if (e && antes) { const a = this.enMundo(e.clientX, e.clientY), m = this.medio(); this.fijar({ x: m.x + antes.x - a.x, z: m.z + antes.z - a.z }); }   // se acerca hacia el puntero
    this.pintar();
  }
  private marcar(p: Punto) { const b = this.base, m = b.marca; b.marca = m && Math.hypot(m.x - p.x, m.z - p.z) * this.escala < 14 ? null : p; b.alMarcar(); this.pintar(); }
  private giro() { return this.o.gira ? this.yo.giro : 0; }
  private enMundo(cx: number, cy: number): Punto { const r = this.c.getBoundingClientRect(), a = (cx - r.left - r.width / 2) / this.escala, b = (cy - r.top - r.height / 2) / this.escala, g = this.giro(), m = this.medio(); return { x: m.x + a * Math.cos(g) - b * Math.sin(g), z: m.z - (a * Math.sin(g) + b * Math.cos(g)) }; }

  private pintar() {
    const { c, base, escala } = this, an = c.clientWidth, al = c.clientHeight; if (!an) return;
    const dpr = Math.min(2, devicePixelRatio || 1), W = Math.round(an * dpr), H = Math.round(al * dpr); if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    const g = c.getContext('2d')!, m = this.medio(), giro = this.giro(), cs = Math.cos(giro), sn = Math.sin(giro);
    const en = (p: Punto): [number, number] => { const a = (p.x - m.x) * escala, b = -(p.z - m.z) * escala; return [a * cs + b * sn, -a * sn + b * cs]; };
    g.setTransform(dpr, 0, 0, dpr, W / 2, H / 2); g.fillStyle = '#1c1512'; g.fillRect(-an, -al, an * 2, al * 2);
    g.save(); g.rotate(-giro); const k = escala / base.esc; g.imageSmoothingQuality = 'high'; g.drawImage(base.fondo, (base.x0 - m.x) * escala, -(base.z1 - m.z) * escala, base.fondo.width * k, base.fondo.height * k); g.restore();
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.strokeStyle = 'rgba(20,14,10,.85)';
    // nombres de calles, cuando entran
    const letra = this.o.redondo ? 9 : 11, puestos: [string, number, number][] = [];
    if (escala > 0.75) { g.font = `600 ${letra}px system-ui`; g.lineWidth = 3; for (const q of base.calles) {
      const [a, b] = en(q); if (Math.abs(a) > an / 2 || Math.abs(b) > al / 2 || q.largo * escala < q.n.length * letra * 0.55 || puestos.some((p) => Math.hypot(p[1] - a, p[2] - b) < (p[0] === q.n ? 240 : letra * 2.5))) continue; puestos.push([q.n, a, b]);
      let r = -q.a - giro; r = Math.atan2(Math.sin(r), Math.cos(r)); if (r > 1.58) r -= Math.PI; else if (r < -1.56) r += Math.PI; g.save(); g.translate(a, b); g.rotate(r); g.strokeText(q.n, 0, 0); g.fillStyle = '#efe4d2'; g.fillText(q.n, 0, 0); g.restore();
    } }
    const dibujar = (q: Marca) => {
      let [a, b] = en(q); const R = this.o.redondo ? an / 2 - 11 : 0, l = Math.hypot(a, b), tx = an / 2 - 14, ty = al / 2 - 14, fuera = R ? l > R : Math.abs(a) > tx || Math.abs(b) > ty;
      if (fuera) { if (!q.borde) return; const s = R ? R / l : Math.min(tx / Math.abs(a || 1e-3), ty / Math.abs(b || 1e-3)), r = Math.atan2(b, a); a *= s; b *= s; g.save(); g.translate(a, b); g.rotate(r); g.fillStyle = q.color; g.lineWidth = 2; g.beginPath(); g.moveTo(8, 0); g.lineTo(-5, -6); g.lineTo(-5, 6); g.closePath(); g.stroke(); g.fill(); g.restore(); return; }
      g.fillStyle = q.color; g.lineWidth = 2; g.beginPath(); g.arc(a, b, q.radio, 0, 6.29); g.stroke(); g.fill();
      if (q.texto && !this.o.redondo) { g.font = '600 13px system-ui'; g.lineWidth = 4; g.strokeText(q.texto, a, b - q.radio - 9); g.fillText(q.texto, a, b - q.radio - 9); }
    };
    this.marcas.forEach(dibujar);
    if (base.marca) { const [a, b] = en(base.marca), dentro = this.o.redondo ? Math.hypot(a, b) < an / 2 - 11 : Math.abs(a) < an / 2 - 14 && Math.abs(b) < al / 2 - 14; if (!dentro) dibujar({ ...base.marca, color: '#ff8fc4', radio: 5, borde: true }); else { g.fillStyle = '#ff8fc4'; g.lineWidth = 2; g.beginPath(); g.moveTo(a, b); g.bezierCurveTo(a - 3, b - 6, a - 7, b - 8, a - 7, b - 13); g.arc(a, b - 13, 7, Math.PI, 0); g.bezierCurveTo(a + 7, b - 8, a + 3, b - 6, a, b); g.stroke(); g.fill(); g.fillStyle = '#3a1526'; g.beginPath(); g.arc(a, b - 13, 2.6, 0, 6.29); g.fill(); } }
    const [a, b] = en(this.yo), adentro = this.o.redondo ? Math.hypot(a, b) < an / 2 - 9 : Math.abs(a) < an / 2 && Math.abs(b) < al / 2;
    if (!adentro) dibujar({ ...this.yo, color: '#e0563b', radio: 5, borde: true }); else { g.save(); g.translate(a, b); g.rotate(this.yo.mira - giro); g.fillStyle = '#e0563b'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -8); g.lineTo(6, 6); g.lineTo(0, 3); g.lineTo(-6, 6); g.closePath(); g.stroke(); g.fill(); g.restore(); }
  }
}
