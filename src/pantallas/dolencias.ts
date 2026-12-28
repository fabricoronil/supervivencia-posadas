/** Lo que se le oye a alguien que está mal, y las moscas. Las voces son las grabadas; lo demás se arma por código. */
import { MODELOS } from '../reglas/mundo';
import type { Grabados } from './grabados';

export interface Mesa { c: AudioContext; g: GainNode; ruido: AudioBuffer; voces: Grabados; tapa: BiquadFilterNode }
const ABIERTO = 20000;

export class Dolencias {
  private enjambre: { g: GainNode; p: StereoPannerNode } | null = null;
  private tapado = 0;
  /** `mesa` da null hasta que el navegador deja sonar. */
  constructor(private mesa: () => Mesa | null) {}

  private salida(m: Mesa, lado: number) {
    const p = m.c.createStereoPanner();
    p.pan.value = Math.max(-0.85, Math.min(0.85, lado));
    p.connect(m.g);
    return p;
  }
  /** Una bocanada de aire: sube y baja. */
  private aire(m: Mesa, f: number, f2: number, v: number, dura: number, espera: number, a: AudioNode, sube = 0.4) {
    if (v < 0.005) return;
    const t = m.c.currentTime + espera, s = m.c.createBufferSource(), b = m.c.createBiquadFilter(), g = m.c.createGain();
    s.buffer = m.ruido;
    b.type = 'bandpass';
    b.Q.value = 1.4;
    b.frequency.setValueAtTime(f, t);
    b.frequency.exponentialRampToValueAtTime(f2, t + dura);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + dura * sube);
    g.gain.exponentialRampToValueAtTime(0.0005, t + dura);
    s.connect(b).connect(g).connect(a);
    s.start(t, Math.random() * 1.2);
    s.stop(t + dura);
  }
  private grave(m: Mesa, f: number, f2: number, v: number, dura: number, espera: number, a: AudioNode) {
    if (v < 0.005) return;
    const t = m.c.currentTime + espera, o = m.c.createOscillator(), g = m.c.createGain();
    o.frequency.setValueAtTime(f, t);
    o.frequency.exponentialRampToValueAtTime(f2, t + dura);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + dura * 0.15);
    g.gain.exponentialRampToValueAtTime(0.0005, t + dura);
    o.connect(g).connect(a);
    o.start(t);
    o.stop(t + dura);
  }

  /** `peor`: de 0 a 1. Alterna quejidos con respiraciones, con otro tono y otra fuerza cada vez. */
  queja(modelo: number, peor: number, v: number, lado: number) {
    const m = this.mesa();
    if (!m || v < 0.02) return;
    const ella = MODELOS[modelo] === 'rosa' || MODELOS[modelo] === 'violeta', q = Math.random(), a = this.salida(m, lado);
    if (q < 0.72) m.voces.tocar(ella ? 'mujer' : 'hombre', v * (0.32 + 0.25 * peor + Math.random() * 0.12), lado, 0.8 + Math.random() * 0.16);
    if (q > 0.5) {   // el aire entre dientes
      this.aire(m, 1500, 2300, v * 0.16, 0.35, 0, a, 0.7);
      this.aire(m, 900, 420, v * (0.2 + 0.12 * peor), 0.6 + Math.random() * 0.4, 0.42, a, 0.2);
    }
  }
  jadeo(v: number, lado: number) {
    const m = this.mesa();
    if (!m || v < 0.02) return;
    const a = this.salida(m, lado), ritmo = 0.62 + Math.random() * 0.14;
    for (let i = 0; i < 3; i++) {
      this.aire(m, 1100, 1700, v * 0.13, ritmo * 0.42, i * ritmo, a, 0.6);
      this.aire(m, 1000, 520, v * 0.2, ritmo * 0.5, i * ritmo + ritmo * 0.45, a, 0.25);
    }
  }
  tos(modelo: number, v: number, lado: number) {
    const m = this.mesa();
    if (!m || v < 0.02) return;
    const a = this.salida(m, lado), f = MODELOS[modelo] === 'rosa' || MODELOS[modelo] === 'violeta' ? 1.35 : 1, veces = 2 + Math.floor(Math.random() * 3);
    let t = 0;
    for (let i = 0; i < veces; i++) {
      const k = 1 - i * 0.16;
      this.aire(m, 1250 * f, 480 * f, v * 0.75 * k, 0.2, t, a, 0.06);
      this.grave(m, 210 * f, 95 * f, v * 0.32 * k, 0.15, t, a);
      t += 0.24 + Math.random() * 0.16;
    }
    this.aire(m, 700, 1300, v * 0.16, 0.5, t + 0.1, a, 0.7);
  }
  /** Los dos golpes del corazón. Solo se oye el propio. */
  latido(v: number) {
    const m = this.mesa();
    if (!m) return;
    this.grave(m, 62, 38, v, 0.16, 0, m.g);
    this.grave(m, 54, 34, v * 0.7, 0.18, 0.21, m.g);
  }
  /** El oído tapado: 0 se oye todo, 1 como abajo del agua. */
  tapar(k: number) {
    const m = this.mesa();
    if (!m || Math.abs(k - this.tapado) < 0.02) return;
    this.tapado = k;
    m.tapa.frequency.setTargetAtTime(k < 0.03 ? ABIERTO : 6000 * (320 / 6000) ** k, m.c.currentTime, 0.25);
  }
  moscas(v: number, lado: number) {
    const m = this.mesa();
    if (!m || (!this.enjambre && v < 0.01)) return;
    if (!this.enjambre) {
      const g = m.c.createGain(), p = m.c.createStereoPanner(), b = m.c.createBiquadFilter();
      g.gain.value = 0;
      b.type = 'bandpass';
      b.frequency.value = 620;
      b.Q.value = 0.8;
      // tres moscas: cada una sube y baja a su ritmo
      for (const [f, va] of [[186, 0.37], [214, 0.61], [243, 0.23]]) {
        const o = m.c.createOscillator(), tiembla = m.c.createOscillator(), cuanto = m.c.createGain(), pasa = m.c.createOscillator(), acerca = m.c.createGain(), suya = m.c.createGain();
        o.type = 'sawtooth';
        o.frequency.value = f;
        tiembla.frequency.value = 5 + va * 9;
        cuanto.gain.value = 9;
        tiembla.connect(cuanto).connect(o.frequency);
        pasa.frequency.value = va;
        suya.gain.value = 0.4;
        acerca.gain.value = 0.38;
        pasa.connect(acerca).connect(suya.gain);
        o.connect(suya).connect(b);
        for (const q of [o, tiembla, pasa]) q.start();
      }
      b.connect(g).connect(p).connect(m.g);
      this.enjambre = { g, p };
    }
    this.enjambre.g.gain.setTargetAtTime(v * 0.12, m.c.currentTime, 0.3);
    this.enjambre.p.pan.setTargetAtTime(Math.max(-0.8, Math.min(0.8, lado)), m.c.currentTime, 0.2);
  }
  fuego(v: number, lado: number) {
    const m = this.mesa();
    if (!m || v < 0.02) return;
    const a = this.salida(m, lado);
    this.aire(m, 420, 260, v * 0.4, 0.9, 0, a, 0.4);
    for (let i = 0; i < 4; i++) this.aire(m, 2600, 1800, v * 0.3 * Math.random(), 0.04, Math.random() * 0.6, a, 0.1);
  }
  trapeada(v: number) {
    const m = this.mesa();
    if (!m) return;
    this.aire(m, 700, 1500, v * 0.2, 0.3, 0, m.g, 0.5);
    this.aire(m, 1500, 600, v * 0.2, 0.32, 0.32, m.g, 0.5);
  }
  callar() { this.tapar(0); this.moscas(0, 0); }
}
