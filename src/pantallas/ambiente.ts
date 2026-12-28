import type { Clima } from '../reglas/clima';

/** El fondo sonoro: viento, lluvia, truenos y los bichos del día y de la noche. Todo armado por código. */
export class Ambiente {
  private viento: GainNode; private lluvia: GainNode; private techo: GainNode;
  private grillos = 0; private pajaros = 2; private ranas = 4; private perro = 25; private gota = 0;

  constructor(private c: BaseAudioContext, private salida: AudioNode, private ruido: AudioBuffer) {
    this.viento = this.fondo('lowpass', 320, 0.05);
    this.lluvia = this.fondo('highpass', 1400, 0);   // el siseo de las gotas
    this.techo = this.fondo('lowpass', 650, 0);      // el agua contra las chapas y el piso
  }
  private fondo(tipo: BiquadFilterType, f: number, v: number) {
    const s = this.c.createBufferSource(), b = this.c.createBiquadFilter(), g = this.c.createGain();
    s.buffer = this.ruido; s.loop = true; b.type = tipo; b.frequency.value = f; g.gain.value = v;
    s.connect(b).connect(g).connect(this.salida); s.start(0, Math.random());
    return g;
  }
  /** Un silbidito que sube o baja: sirve para pájaros, grillos, ranas, gotas y ladridos. */
  private nota(f: number, f2: number, v: number, dura: number, espera = 0, lado = 0, tipo: OscillatorType = 'sine') {
    const c = this.c, t = c.currentTime + espera, o = c.createOscillator(), g = c.createGain(), p = c.createStereoPanner();
    o.type = tipo; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f2, t + dura);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + Math.min(0.02, dura / 3)); g.gain.exponentialRampToValueAtTime(0.0001, t + dura);
    p.pan.value = lado; o.connect(g).connect(p).connect(this.salida); o.start(t); o.stop(t + dura);
  }
  private lado() { return Math.random() * 1.6 - 0.8; }

  /** Cada cuadro. `n` es la oscuridad (0 de día, 1 de noche); sin clima, es el menú. */
  seguir(n: number, k: Clima | null, dt: number) {
    const t = this.c.currentTime, agua = k?.lluvia ?? 0;
    this.viento.gain.setTargetAtTime(0.05 + 0.04 * n + 0.09 * agua, t, 0.4);
    this.lluvia.gain.setTargetAtTime(0.11 * agua, t, 0.4);
    this.techo.gain.setTargetAtTime(0.22 * agua, t, 0.4);
    if (agua > 0.1 && (this.gota -= dt) < 0) {
      this.gota = 0.06 + Math.random() * 0.2;
      this.nota(1500 + Math.random() * 1800, 600, 0.012 * agua, 0.04, 0, this.lado());
    }
    if (agua > 0.35) return;   // con lluvia fuerte los bichos se callan
    if (n > 0.5 && (this.grillos -= dt) < 0) {
      this.grillos = 0.25 + Math.random() * 0.6;
      const f = 4100 + Math.random() * 600, l = this.lado();
      for (let i = 0; i < 4; i++) this.nota(f, f, 0.022 * n, 0.028, i * 0.045, l);
    }
    if (n > 0.5 && (this.ranas -= dt) < 0) {
      this.ranas = 3 + Math.random() * 7;
      const l = this.lado();
      for (let i = 0; i < 2 + Math.random() * 3; i++) this.nota(420, 300, 0.035 * n, 0.09, i * 0.16, l, 'triangle');
    }
    if (n < 0.3 && (this.pajaros -= dt) < 0) {
      this.pajaros = 1.5 + Math.random() * 5;
      const f = 2200 + Math.random() * 1600, l = this.lado(), sube = Math.random() < 0.5 ? 1.35 : 0.75;
      for (let i = 0; i < 2 + Math.random() * 4; i++) this.nota(f, f * sube, 0.028 * (1 - n), 0.09, i * 0.13, l);
    }
    if (n > 0.7 && (this.perro -= dt) < 0) {
      this.perro = 30 + Math.random() * 50;
      const l = this.lado();
      for (const e of [0, 0.34]) this.nota(520, 270, 0.022, 0.17, e, l, 'triangle');   // un perro, muy lejos
    }
  }

  /** El trueno llega un rato después del relámpago. */
  trueno() {
    const c = this.c, t = c.currentTime + 0.4 + Math.random() * 1.6, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.ruido; s.loop = true; b.type = 'lowpass'; b.frequency.setValueAtTime(420, t); b.frequency.exponentialRampToValueAtTime(70, t + 3);
    g.gain.value = 0; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.9, t + 0.08); g.gain.exponentialRampToValueAtTime(0.2, t + 0.5); g.gain.exponentialRampToValueAtTime(0.5, t + 0.9); g.gain.exponentialRampToValueAtTime(0.001, t + 3.2);
    s.connect(b).connect(g).connect(this.salida); s.start(t); s.stop(t + 3.3);
  }
}
