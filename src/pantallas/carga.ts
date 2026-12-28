/**
 * La pantalla de carga. El dibujo está en index.html y carga.css, así aparece antes de que baje el juego;
 * acá se le dice cuánto va. Todo lo que se mueve usa solo `transform` y `opacity`: eso lo anima el navegador
 * aparte, y no se traba aunque el juego esté armando la ciudad.
 */
const caja = document.getElementById('cargando');
const CONSEJOS = [
  'Correr hace ruido. Caminando se llega más lejos.',
  'Las puertas cerradas frenan a los zombis, pero no para siempre.',
  'De noche la linterna ayuda a ver, y también a que te vean.',
  'Un auto prendido se escucha desde muy lejos.',
  'Lo que queda a tu espalda no se ve: date vuelta seguido.',
  'Empujar da tiempo para escapar sin gastar el arma.',
  'En las heladeras queda comida. En las farmacias, vendas.',
];

export class Carga {
  private desde = 0;
  private hasta = 0;
  private consejo = Math.floor(Math.random() * CONSEJOS.length);
  private reloj = 0;

  constructor() {
    this.contar();
    this.reloj = window.setInterval(() => this.contar(), 5200);
  }
  private contar() {
    const e = document.getElementById('cargando-consejo');
    if (e) e.textContent = CONSEJOS[this.consejo++ % CONSEJOS.length];
  }
  private poner(v: number) {
    caja?.style.setProperty('--va', v.toFixed(3));
    const barra = document.getElementById('cargando-barra');
    if (barra) barra.ariaValueNow = String(Math.round(v * 100));
    const n = document.getElementById('cargando-cuanto');
    if (n) n.textContent = `${Math.round(v * 100)}%`;
  }
  /** Empieza una etapa, que va a llenar la barra hasta `hasta` (de 0 a 1). */
  async etapa(texto: string, hasta: number) {
    caja?.classList.add('avanza');
    this.desde = this.hasta;
    this.hasta = hasta;
    const e = document.getElementById('cargando-que');
    if (e) e.textContent = texto;
    await this.va(0);
  }
  /** Cuánto va de la etapa, de 0 a 1. Suelta la pantalla un instante para que se vea. */
  async va(f: number) {
    this.poner(this.desde + (this.hasta - this.desde) * Math.min(1, f));
    await respiro();
  }
  /** Va avanzando a medida que terminan. */
  async juntos(tareas: Promise<unknown>[]) {
    let listas = 0;
    await Promise.all(tareas.map(async (t) => { await t; await this.va(++listas / tareas.length); }));
  }
  listo() {
    clearInterval(this.reloj);
    this.poner(1);
    if (!caja) return;
    caja.classList.add('chau');
    setTimeout(() => caja.remove(), 900);
  }
  fallo(texto: string) {
    clearInterval(this.reloj);
    const e = document.getElementById('cargando-que'), b = document.createElement('button');
    if (!e || !caja) return;
    caja.classList.add('mal');
    e.textContent = texto;
    b.className = 'grande';
    b.textContent = 'Probar de nuevo';
    b.onclick = () => location.reload();
    e.after(b);
  }
}

/** Deja que el navegador pinte. Con un mensaje y no con un reloj: en una pestaña de fondo los relojes van a uno por segundo. */
const canal = new MessageChannel(), esperan: (() => void)[] = [];
canal.port1.onmessage = () => esperan.shift()?.();
export const respiro = () => new Promise<void>((ok) => { esperan.push(ok); canal.port2.postMessage(0); });
