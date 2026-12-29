/** Una partida vista desde una pantalla. Da igual si el mundo corre acá (solo o anfitrión) o en la computadora de otro. */
import { Ciudad } from '../reglas/ciudad';
import { Mundo, PASOS_POR_SEGUNDO, type Foto, type Orden, type Punto, type Suceso } from '../reglas/mundo';
import type { Senal } from './senales';

export interface Partida {
  readonly yo: string; readonly codigo: string | null;
  /** El nombre del servidor, si se juega en uno. */
  readonly servidor?: string;
  mover(x: number, z: number, r: number, anim: string, luz: boolean): void;
  orden(o: Orden): void;
  alFoto: (f: Foto) => void; alCortar: (motivo: string) => void;
  /** Para hablar: presentarse con otro jugador (`senales.ts`), y lo que llega de los demás. */
  presentar?(a: string, d: Senal): void;
  alPresentarse?: (de: string, d: Senal) => void;
  cerrar(): void;
}
/** Reloj en un hilo aparte: si el anfitrión cambia de pestaña, el navegador no frena la partida de los demás. */
export function reloj(ms: number, f: () => void) {
  const u = URL.createObjectURL(new Blob([`setInterval(()=>postMessage(0),${ms})`], { type: 'text/javascript' })), w = new Worker(u); w.onmessage = f;
  return () => { w.terminate(); URL.revokeObjectURL(u); };
}
export class PartidaLocal implements Partida {
  readonly yo = 'anfitrion'; readonly servidor = undefined; codigo: string | null = null; readonly mundo: Mundo; alFoto: Partida['alFoto'] = () => {}; alCortar: Partida['alCortar'] = () => {};
  presentar?: (a: string, d: Senal) => void; alPresentarse?: (de: string, d: Senal) => void;   // las pone la sala en línea
  /** Lo usa la sala en línea para mandarles la foto a los demás. */
  alPaso: (sucesos: Suceso[]) => void = () => {}; alCerrar: () => void = () => {};
  private parar: () => void; private antes = performance.now(); private resto = 0;
  constructor(ciudad: Ciudad, nombre: string, modelo: number, salida: Punto | null = null, semilla = Math.floor(Math.random() * 1e9)) {
    this.mundo = new Mundo(ciudad, semilla); this.mundo.sumar(this.yo, nombre, modelo, salida); this.parar = reloj(1000 / PASOS_POR_SEGUNDO, () => this.paso());
  }
  private paso() {
    const t = performance.now(); this.resto = Math.min(0.5, this.resto + (t - this.antes) / 1000); this.antes = t; const dt = 1 / PASOS_POR_SEGUNDO; let hubo = false;
    while (this.resto >= dt) { this.mundo.paso(dt); this.resto -= dt; hubo = true; }
    if (!hubo) return; const s = this.mundo.sacarSucesos(); this.alPaso(s); this.alFoto(this.mundo.foto(this.yo, s));
  }
  mover(x: number, z: number, r: number, anim: string, luz: boolean) { this.mundo.mover(this.yo, x, z, r, anim, luz); }
  orden(o: Orden) { this.mundo.orden(this.yo, o); }
  cerrar() { this.parar(); this.alCerrar(); }
}
