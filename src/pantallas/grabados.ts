import { CORTES } from './cortes';

export type Grupo = keyof typeof CORTES;
const JUNTOS = 20;   // con más voces a la vez es solo barullo

/** Las grabaciones de golpes y voces: vienen todas en un archivo y de ahí se toca cada pedacito. */
export class Grabados {
  private b: AudioBuffer | null = null;
  private ultimo = new Map<Grupo, number>();
  private cuando = new Map<Grupo, number>();
  private sonando = 0;

  constructor(private c: BaseAudioContext, private salida: AudioNode) {}

  async cargar() {
    const r = await fetch(`${import.meta.env.BASE_URL}sonidos/voces.m4a`);
    if (!r.ok) throw new Error(`voces.m4a: ${r.status}`);
    this.b = await this.c.decodeAudioData(await r.arrayBuffer());
  }

  /**
   * `v` es la fuerza (de 0 a 1 según la distancia), `tono` la hace más grave (menos de 1) o más aguda.
   * Devuelve false si todavía no se bajaron: ahí quedan los sonidos hechos por código.
   */
  tocar(grupo: Grupo, v: number, lado = 0, tono = 1, espera = 0) {
    if (!this.b) return false;
    const c = this.c, t = c.currentTime + espera;
    if (!(v > 0.01) || this.sonando >= JUNTOS || Math.abs(t - (this.cuando.get(grupo) ?? -1)) < 0.05) return true;
    this.cuando.set(grupo, t);
    // nunca dos veces seguidas la misma
    const hay = CORTES[grupo], antes = this.ultimo.get(grupo) ?? -1;
    let i = Math.floor(Math.random() * hay.length);
    if (i === antes) i = (i + 1) % hay.length;
    this.ultimo.set(grupo, i);
    const [desde, dura] = hay[i], r = tono * (0.94 + Math.random() * 0.12);
    const s = c.createBufferSource(), lejos = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner();
    s.buffer = this.b;
    s.playbackRate.value = r;
    lejos.type = 'lowpass';
    lejos.frequency.value = 900 + 15000 * Math.min(1, v) ** 2;   // de lejos se oye apagado
    g.gain.value = v;
    p.pan.value = Math.max(-0.85, Math.min(0.85, lado));
    s.connect(lejos).connect(g).connect(p).connect(this.salida);
    this.sonando++;
    s.onended = () => { this.sonando--; p.disconnect(); };
    s.start(t, desde, dura + 0.03);
    return true;
  }
}
