/** Guarda la partida sola en esta computadora y ofrece seguirla desde el menú. Solo la propia (solo o como anfitrión). */
import type { PartidaLocal } from '../red/partida';
import { esGuardado, guardar, type Guardado } from '../reglas/guardado';
import { $ } from './hud';

const CLAVE = 'partida';
const CADA = 10_000;       // cada cuánto se guarda, en milésimas
const DUDA = 5000;         // cuánto espera el segundo toque antes de olvidarse

export class Continuar {
  private partida: PartidaLocal | null = null;
  private reloj = 0;
  private aviso = false;

  constructor(private alSeguir: (g: Guardado) => void, private alFallar: (texto: string) => void) {
    $('continuar').onclick = () => {
      const g = this.leer();
      if (g) this.alSeguir(g);
      else this.mostrar();
    };
    this.confirmarNueva('solo');
    this.confirmarNueva('hospedar');
    addEventListener('pagehide', () => this.guardar());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.guardar(); });
    this.mostrar();
  }

  /** Empieza a guardar esta partida. */
  cuidar(p: PartidaLocal) {
    this.partida = p;
    this.aviso = false;
    clearInterval(this.reloj);
    this.reloj = window.setInterval(() => this.guardar(), CADA);
  }
  /** Se sale de la partida: última guardada. Va antes de cerrarla. */
  soltar() {
    this.guardar();
    this.partida = null;
    clearInterval(this.reloj);
    this.mostrar();
  }

  private guardar() {
    if (!this.partida) return;
    const g = guardar(this.partida.mundo, this.partida.yo);
    if (!g) return;
    try {
      localStorage.setItem(CLAVE, JSON.stringify(g));
    } catch {
      if (!this.aviso) this.alFallar('No se pudo guardar la partida en este navegador');
      this.aviso = true;
    }
  }
  private leer(): Guardado | null {
    try {
      const g: unknown = JSON.parse(localStorage.getItem(CLAVE) ?? 'null');
      return esGuardado(g) ? g : null;
    } catch { return null; }
  }
  private mostrar() {
    const g = this.leer();
    $('continuar').hidden = !g;
    if (!g) return;
    const minutos = Math.floor(g.hora * 60);
    const hora = `${Math.floor(minutos / 60)}:${String(minutos % 60).padStart(2, '0')}`;
    $('continuar').textContent = `Seguir mi partida · día ${g.dia}, ${hora}`;
  }

  /** Empezar otra partida borra la guardada: si hay una, hace falta tocar dos veces. */
  private confirmarNueva(id: string) {
    const b = $(id);
    const texto = b.textContent;
    let espera = 0;
    const olvidar = () => {
      clearTimeout(espera);
      espera = 0;
      b.textContent = texto;
    };
    // en captura: corre antes que el onclick que empieza la partida
    b.addEventListener('click', (e) => {
      if (espera || !this.leer()) { olvidar(); return; }
      e.stopImmediatePropagation();
      b.textContent = 'Se borra la guardada. Tocá otra vez';
      espera = window.setTimeout(olvidar, DUDA);
    }, { capture: true });
  }
}
