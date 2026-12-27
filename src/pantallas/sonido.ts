/** Sonidos armados por código (no hay archivos de audio). Arranca recién cuando el jugador toca "Jugar". */
export class Sonido {
  private c: AudioContext | null = null; private g!: GainNode; private ruidoB!: AudioBuffer; private grillos!: GainNode; private viento!: GainNode; si = localStorage.getItem('sonido') !== 'no';
  arrancar() {
    if (this.c) return; const c = (this.c = new AudioContext()); this.g = c.createGain(); this.g.gain.value = this.si ? 0.5 : 0; this.g.connect(c.destination);
    this.ruidoB = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = this.ruidoB.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.viento = this.fondo('lowpass', 320, 0.05); this.grillos = this.fondo('bandpass', 4300, 0, 22);
    const o = c.createOscillator(), m = c.createGain(); o.frequency.value = 17; m.gain.value = 0.012; o.connect(m); o.start(); this.grilloMod = m;
  }
  private grilloMod!: GainNode;
  /** Los celulares cortan el sonido al recibir una llamada o cambiar de aplicación: con el próximo toque vuelve. */
  despertar() { if (this.c && this.c.state !== 'running') void this.c.resume(); }
  private fondo(t: BiquadFilterType, f: number, v: number, q = 1) { const c = this.c!, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.ruidoB; s.loop = true; b.type = t; b.frequency.value = f; b.Q.value = q; g.gain.value = v; s.connect(b).connect(g).connect(this.g); s.start(); return g; }
  alternar() { this.si = !this.si; localStorage.setItem('sonido', this.si ? 'si' : 'no'); if (this.c) this.g.gain.value = this.si ? 0.5 : 0; return this.si; }
  noche(n: number) { if (this.c) { this.grillos.gain.value = 0.12 * n; this.viento.gain.value = 0.05 + 0.04 * n; } }
  private soplo(tipo: BiquadFilterType, f: number, v: number, dura: number, f2 = f) { const c = this.c; if (!c || v < 0.005) return; const t = c.currentTime, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.ruidoB; b.type = tipo; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(f2, t + dura); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + dura); s.connect(b).connect(g).connect(this.g); s.start(t, Math.random()); s.stop(t + dura); }
  private tono(tipo: OscillatorType, f: number, f2: number, v: number, dura: number, espera = 0) { const c = this.c; if (!c || v < 0.005) return; const t = c.currentTime + espera, o = c.createOscillator(), g = c.createGain(), b = c.createBiquadFilter(); b.type = 'lowpass'; b.frequency.value = 700; o.type = tipo; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f2, t + dura); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + dura * 0.2); g.gain.exponentialRampToValueAtTime(0.001, t + dura); o.connect(b).connect(g).connect(this.g); o.start(t); o.stop(t + dura); }
  pisada(corre: boolean) { this.soplo('lowpass', 480, corre ? 0.14 : 0.06, 0.09); }
  swing(v = 1) { this.soplo('bandpass', 500, 0.2 * v, 0.18, 1600); }
  impacto(v: number, fuerte: boolean) { this.tono('sine', 150, 45, 0.7 * v, 0.16); this.soplo('lowpass', fuerte ? 1500 : 900, 0.55 * v, fuerte ? 0.26 : 0.14, 200); }
  gemido(v: number) { const f = 70 + Math.random() * 50; this.tono('sawtooth', f, f * 0.7, 0.32 * v, 0.9 + Math.random() * 0.7); this.tono('sawtooth', f * 1.51, f * 0.98, 0.14 * v, 0.9); }
  dolor() { this.tono('sawtooth', 210, 120, 0.3, 0.28); this.soplo('lowpass', 1000, 0.35, 0.18); }
  revisar() { this.soplo('highpass', 1800, 0.06, 0.14); }
  puerta(v: number, que: 'abre' | 'cierra' | 'golpe' | 'rompe') {
    if (que === 'abre') { this.tono('sawtooth', 190, 320, 0.05 * v, 0.3); this.soplo('bandpass', 700, 0.12 * v, 0.2); }
    else if (que === 'cierra') { this.tono('sine', 120, 60, 0.45 * v, 0.12); this.soplo('lowpass', 900, 0.3 * v, 0.1); }
    else { this.tono('sine', 95, 50, 0.7 * v, 0.18); this.soplo('lowpass', que === 'rompe' ? 2600 : 700, (que === 'rompe' ? 0.8 : 0.35) * v, que === 'rompe' ? 0.5 : 0.12, 200); }
  }
  // ---------- autos
  private maquina: { a: OscillatorNode; b: OscillatorNode; filtro: BiquadFilterNode; g: GainNode } | null = null;
  private ultimaFrenada = 0;
  /** El motor. `marcha`: de 0 (quieto) a 1 (a fondo); menos de 0, apagado. */
  motor(marcha: number, vol: number, acelera = false) {
    const c = this.c;
    if (!c) return;
    if (!this.maquina) {
      if (marcha < 0) return;
      const a = c.createOscillator(), b = c.createOscillator(), filtro = c.createBiquadFilter(), g = c.createGain();
      a.type = 'sawtooth'; b.type = 'square'; filtro.type = 'lowpass'; g.gain.value = 0;
      a.connect(filtro); b.connect(filtro); filtro.connect(g).connect(this.g); a.start(); b.start();
      this.maquina = { a, b, filtro, g };
    }
    // cuatro cambios: el tono sube y cae como al pasar de marcha
    const q = Math.min(0.999, Math.max(0, marcha)) * 4, vueltas = marcha < 0.02 ? 0 : 0.25 + (q % 1) * 0.6 + Math.floor(q) * 0.06, f = 34 + vueltas * 74, t = c.currentTime, m = this.maquina;
    m.a.frequency.setTargetAtTime(f, t, 0.07); m.b.frequency.setTargetAtTime(f * 0.5, t, 0.07);
    m.filtro.frequency.setTargetAtTime(240 + vueltas * 520 + (acelera ? 260 : 0), t, 0.08);
    m.g.gain.setTargetAtTime(marcha < 0 ? 0 : (acelera ? 0.17 : 0.1) * vol, t, 0.08);
  }
  arranque() { for (let i = 0; i < 4; i++) this.tono('sawtooth', 62, 48, 0.22, 0.12, i * 0.13); }
  puertaAuto(v: number) { this.tono('sine', 120, 55, 0.5 * v, 0.12); this.soplo('lowpass', 900, 0.3 * v, 0.1, 250); }
  choque(v: number, fuerza: number) { const k = v * Math.min(1, 0.25 + fuerza / 12); this.tono('sine', 95, 34, 0.9 * k, 0.3); this.soplo('lowpass', 2600, 0.8 * k, 0.4, 180); this.soplo('bandpass', 3200, 0.3 * k, 0.25, 900); }
  frenada() { const c = this.c; if (!c || c.currentTime - this.ultimaFrenada < 0.3) return; this.ultimaFrenada = c.currentTime; this.soplo('bandpass', 1500, 0.16, 0.36, 1150); }
  mision() { [262, 330, 392].forEach((f, i) => this.tono('triangle', f, f, 0.3, 0.55, i * 0.13)); }
}
