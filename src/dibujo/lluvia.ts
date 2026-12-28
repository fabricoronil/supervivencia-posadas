import type { Clima } from '../reglas/clima';

/** La lluvia va por encima del dibujo en tres dimensiones, sin sumarle trabajo. */
export class Lluvia {
  private caja = document.createElement('div');
  private cortinas = [document.createElement('i'), document.createElement('i')];
  private rayo = document.createElement('b');
  private puesta = -1;
  private falta = 8;

  constructor(lienzo: HTMLElement) {
    this.caja.id = 'cielo';
    this.caja.hidden = true;
    this.cortinas.forEach((c, i) => { c.style.backgroundImage = `url(${gotas(i ? 46 : 70, i ? 0.3 : 0.5, i ? 16 : 28)})`; });
    this.caja.append(...this.cortinas, this.rayo);
    lienzo.after(this.caja);
  }

  /** Cada cuadro. Bajo techo no se ven las gotas. Devuelve `true` cuando cae un rayo, para que suene el trueno. */
  poner(c: Clima | null, dt: number, bajoTecho = false): boolean {
    for (const i of this.cortinas) i.hidden = bajoTecho;
    const fuerza = Math.round((c?.lluvia ?? 0) * 20) / 20;
    if (fuerza !== this.puesta) {
      this.puesta = fuerza;
      this.caja.hidden = fuerza <= 0;
      for (const i of this.cortinas) i.style.opacity = String(fuerza);
    }
    if (fuerza < 0.7 || (this.falta -= dt) > 0) return false;
    this.falta = 9 + Math.random() * 22;
    this.rayo.classList.remove('cae');
    void this.rayo.offsetWidth;
    this.rayo.classList.add('cae');
    return true;
  }
}

/** Un cuadrado de gotas que se repite sin que se note el borde. */
function gotas(cuantas: number, alfa: number, largo: number) {
  const L = 512, lienzo = document.createElement('canvas');
  lienzo.width = lienzo.height = L;
  const g = lienzo.getContext('2d')!;
  g.strokeStyle = `rgba(200, 214, 235, ${alfa})`;
  g.lineWidth = 1.2;
  for (let i = 0; i < cuantas; i++) {
    const x = Math.random() * L, y = Math.random() * L, l = largo * (0.6 + Math.random() * 0.8);
    for (const [ox, oy] of [[0, 0], [L, 0], [-L, 0], [0, L], [0, -L]]) {
      g.beginPath();
      g.moveTo(x + ox, y + oy);
      g.lineTo(x + ox - l / 8, y + oy + l);
      g.stroke();
    }
  }
  return lienzo.toDataURL();
}
