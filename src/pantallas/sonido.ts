import { aTierra, lejania } from '../reglas/altura';
import type { Clima } from '../reglas/clima';
import { MODELOS } from '../reglas/mundo';
import { Ambiente } from './ambiente';
import { Dolencias } from './dolencias';
import { Grabados } from './grabados';
import { Musica } from './musica';
/** A cuántos metros suena algo, contando las paredes (Infinity: no se oye). */
type Metros = (x: number, z: number, tope: number) => number;
const QUEJA = 16;   // más lejos que esto no se oye a un zombi quejarse
const vozDe = (id: number) => 0.8 + ((id * 7) % 10) * 0.032;   // de grave a casi normal

/** Golpes y voces grabados (`grabados.ts`); lo demás se arma por código. Arranca con la pantalla de carga; si el navegador no deja sonar todavía, con el primer toque o tecla. */
export class Sonido {
  private c: AudioContext | null = null; private g!: GainNode; private ruidoB!: AudioBuffer; private ambiente!: Ambiente; si = localStorage.getItem('sonido') !== 'no';
  private banda!: Musica;
  private volumenBanda!: GainNode;
  private vivo = false;
  private espera = 0;
  private voces!: Grabados;
  private tapa!: BiquadFilterNode;
  /** Quejidos, tos, latidos, moscas y el oído tapado. */
  readonly dolencias = new Dolencias(() => (this.c && (!this.vivo || this.c.state === 'running') ? { c: this.c, g: this.g, ruido: this.ruidoB, voces: this.voces, tapa: this.tapa } : null));
  private proximaQueja = 3;
  private ultimoDolor = -1;
  musica = localStorage.getItem('musica') !== 'no';
  /** Para la música: cuánto peligro hay cerca (de 0 a 1) y si uno está muerto. */
  riesgo = 0;
  caido = false;
  private mojado = 0; private pie = 1; private arrastrado = 0;
  /** `otro` sirve para las pruebas: arma los sonidos en un archivo, sin parlantes. */
  arrancar(otro?: AudioContext) {
    if (this.c) { this.despertar(); return; } const c = (this.c = otro ?? new AudioContext()); this.g = c.createGain(); this.g.gain.value = this.si ? 0.5 : 0;
    const tope = c.createDynamicsCompressor(), final = c.createGain(); final.gain.value = 0.7; const tapa = (this.tapa = c.createBiquadFilter()); tapa.type = 'lowpass'; tapa.frequency.value = 20000; tapa.Q.value = 0.3; this.g.connect(tapa).connect(tope).connect(final).connect(c.destination);   // para que muchos juntos no saturen
    this.ruidoB = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = this.ruidoB.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.ambiente = new Ambiente(c, this.g, this.ruidoB);
    this.voces = new Grabados(c, this.g);
    this.voces.cargar().catch((e) => console.warn('Sin grabaciones, quedan los sonidos por código', e));
    // la música va aparte de los demás sonidos, para no aplastarlos
    this.volumenBanda = c.createGain();
    this.volumenBanda.gain.value = 0.95;
    this.volumenBanda.connect(c.destination);
    this.banda = new Musica(c, this.volumenBanda);
    this.banda.prender(this.si && this.musica);
    this.vivo = !otro;
    // mientras carga todavía no hay cuadros: la música del menú se lleva con un reloj
    if (!otro) this.espera = window.setInterval(() => { if (c.state === 'running' && this.si && this.musica) this.banda.seguir(true, 0, 0, 0.1); }, 100);
    if (!otro) for (const q of ['pointerup', 'keydown']) addEventListener(q, () => this.despertar());
    // con el juego tapado no suena
    if (!otro) document.addEventListener('visibilitychange', () => void (document.hidden ? c.suspend() : c.resume()));
  }
  /** Los celulares cortan el sonido al recibir una llamada o cambiar de aplicación: con el próximo toque vuelve. */
  despertar() { if (this.c && this.c.state !== 'running') void this.c.resume(); }
  alternar() { this.si = !this.si; localStorage.setItem('sonido', this.si ? 'si' : 'no'); if (this.c) { this.g.gain.value = this.si ? 0.5 : 0; this.banda.prender(this.si && this.musica); } return this.si; }
  /** Si estaba todo en silencio, prender la música también prende el sonido. */
  alternarMusica() {
    this.musica = !(this.si && this.musica);
    localStorage.setItem('musica', this.musica ? 'si' : 'no');
    if (!this.si) this.alternar();
    if (this.c) this.banda.prender(this.musica);
  }
  /** El fondo de cada cuadro: `n` es la oscuridad; sin clima, es el menú. */
  cielo(n: number, k: Clima | null, dt: number) {
    if (!this.c || (this.vivo && this.c.state !== 'running')) return;   // parado, lo que se anote sonaría todo junto al volver
    if (this.espera) { clearInterval(this.espera); this.espera = 0; }
    this.mojado = k?.lluvia ?? 0; this.ambiente.seguir(n, k, dt);
    if (this.si && this.musica) this.banda.seguir(!k || this.caido, n, this.riesgo, dt);
  }
  trueno() { if (this.c && this.si) this.ambiente.trueno(); }
  /** De qué lado y con cuánta fuerza llega lo que suena en el piso, mirado desde la cámara. */
  private desde(lado: number) { if (!lado) return this.g; const p = this.c!.createStereoPanner(); p.pan.value = Math.max(-0.85, Math.min(0.85, lado)); p.connect(this.g); return p; }
  soplo(tipo: BiquadFilterType, f: number, v: number, dura: number, f2 = f, lado = 0, espera = 0) { const c = this.c; if (!c || v < 0.005) return; const t = c.currentTime + espera, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.ruidoB; b.type = tipo; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(f2, t + dura); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + dura); s.connect(b).connect(g).connect(this.desde(lado)); s.start(t, Math.random()); s.stop(t + dura); }
  tono(tipo: OscillatorType, f: number, f2: number, v: number, dura: number, espera = 0) { const c = this.c; if (!c || v < 0.005) return; const t = c.currentTime + espera, o = c.createOscillator(), g = c.createGain(), b = c.createBiquadFilter(); b.type = 'lowpass'; b.frequency.value = 700; o.type = tipo; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f2, t + dura); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + dura * 0.2); g.gain.exponentialRampToValueAtTime(0.001, t + dura); o.connect(b).connect(g).connect(this.g); o.start(t); o.stop(t + dura); }
  /** Voz de garganta: un zumbido áspero, temblón, pasado por dos resonancias como las de una boca. */
  private garganta(f: number, f2: number, v: number, dura: number, boca: number, lado = 0, temblor = 24) {
    const c = this.c; if (!c || v < 0.005) return; const t = c.currentTime, o = c.createOscillator(), lfo = c.createOscillator(), cuanto = c.createGain(), g = c.createGain();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f2, t + dura);
    lfo.type = 'square'; lfo.frequency.value = temblor; cuanto.gain.value = f * 0.12; lfo.connect(cuanto).connect(o.frequency);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + dura * 0.25); g.gain.exponentialRampToValueAtTime(0.001, t + dura);
    for (const [q, k] of [[boca, 1], [boca * 2.6, 0.5]]) { const b = c.createBiquadFilter(), n = c.createGain(); b.type = 'bandpass'; b.frequency.setValueAtTime(q, t); b.frequency.linearRampToValueAtTime(q * 0.7, t + dura); b.Q.value = 5; n.gain.value = 5 * k; o.connect(b).connect(n).connect(g); }
    g.connect(this.desde(lado)); o.start(t); lfo.start(t); o.stop(t + dura); lfo.stop(t + dura);
  }
  /** Un paso, según dónde se pise. Caminando apenas se oye; corriendo golpea más. */
  pisada(corre: boolean, piso: 'duro' | 'tierra' | 'madera' = 'duro') {
    this.pie = -this.pie;
    const v = (corre ? 0.5 : 0.3) * (0.85 + Math.random() * 0.3), lado = this.pie * 0.08, tono = corre ? 1.02 : 0.92;
    if (piso === 'tierra') this.voces?.tocar('pasoTierra', v, lado, tono);
    else if (piso === 'madera') { this.voces?.tocar('pasoMadera', v * 1.5, lado, tono); this.voces?.tocar('pasoDuro', v * 0.45, lado, tono * 0.9); }
    else this.voces?.tocar('pasoDuro', v, lado, tono);
    if (this.mojado > 0.2 && piso !== 'madera') this.soplo('bandpass', 1500, 0.22 * v * this.mojado, 0.12, 800, 0, 0.03);   // chapoteo
  }
  /** El comienzo de la partida: el viento de la bajada y el golpe grave al llegar. */
  llegada() {
    this.soplo('bandpass', 260, 0.1, 1.9, 520);
    this.soplo('lowpass', 900, 0.35, 1.9, 120, 0, 2.6);
    this.tono('sine', 72, 34, 0.7, 1.6, 0.1);
    this.tono('sine', 88, 36, 0.8, 1.1, 4.4);
  }
  /** Los zombis que caminan cerca arrastran los pies. */
  arrastre(zombis: Iterable<{ x: number; z: number; mx: number; mz: number; muerto: boolean }>, x: number, z: number, giro: number, dt: number, metros: Metros) {
    if (!this.c || (this.arrastrado -= dt) > 0) return; let cerca = 9, lado = 0;
    for (const q of zombis) { if (q.muerto || lejania(q, { x, z }) >= cerca || Math.hypot(q.mx - q.x, q.mz - q.z) <= 0.03) continue; const d = metros(q.x, q.z, 9); if (d < cerca) { cerca = d; lado = ((q.x - x) * Math.cos(giro) - (aTierra(q.z) - aTierra(z)) * Math.sin(giro)) / 9; } }
    if (cerca >= 9) { this.arrastrado = 0.3; return; }
    this.arrastrado = 0.4 + Math.random() * 0.35; this.voces.tocar('pasoTierra', 0.42 * (1 - cerca / 9), lado, 0.72);
  }
  /** Uno o dos de los que andan cerca se quejan cada tanto. Cada zombi tiene su voz, siempre la misma. */
  quejas(zombis: Iterable<{ id: number; x: number; z: number; muerto: boolean }>, x: number, z: number, giro: number, dt: number, metros: Metros) {
    if (!this.c || (this.proximaQueja -= dt) > 0) return;
    const cerca = [...zombis].filter((q) => !q.muerto && lejania(q, { x, z }) < QUEJA && metros(q.x, q.z, QUEJA) < QUEJA);
    this.proximaQueja = (2.2 + Math.random() * 4.5) / Math.min(2, 1 + cerca.length / 8);
    const q = cerca[Math.floor(Math.random() * cerca.length)];
    if (!q) return;
    const d = metros(q.x, q.z, QUEJA), lado = ((q.x - x) * Math.cos(giro) - (aTierra(q.z) - aTierra(z)) * Math.sin(giro)) / 14;
    this.voces.tocar(d < 5 && Math.random() < 0.5 ? 'ataque' : 'queja', 0.75 * (1 - d / QUEJA) ** 1.3, lado, vozDe(q.id));
  }
  swing(v = 1) { this.soplo('bandpass', 420, 0.3 * v, 0.2, 1500); this.soplo('highpass', 2200, 0.05 * v, 0.12, 3800, 0, 0.04); }
  /** El golpe que llega al cuerpo: la trompada, el peso abajo y el quejido del zombi. */
  impacto(v: number, fuerte: boolean, lado = 0, id = 0) {
    if (!this.voces?.tocar(fuerte ? 'golpeFuerte' : 'golpe', v, lado, fuerte ? 0.92 : 1)) { this.golpeArmado(v, fuerte); return; }
    this.tono('sine', 105, 42, (fuerte ? 0.5 : 0.28) * v, 0.14);
    if (fuerte) this.soplo('bandpass', 1500, 0.4 * v, 0.16, 500, lado, 0.04);   // lo húmedo
    else if (Math.random() < 0.7) this.voces.tocar('dolorZombi', 0.75 * v, lado, vozDe(id), 0.07);
  }
  private golpeArmado(v: number, fuerte: boolean) { this.tono('sine', 150, 45, 0.7 * v, 0.16); this.soplo('lowpass', fuerte ? 1500 : 900, 0.55 * v, fuerte ? 0.26 : 0.14, 200); this.soplo('highpass', 3200, 0.22 * v, 0.035); if (fuerte) this.soplo('bandpass', 1900, 0.3 * v, 0.06, 900, 0, 0.05); }
  /** Acaba de ver a alguien. */
  gemido(v: number, lado = 0) {
    if (this.voces?.tocar('ataque', 0.85 * v, lado, 0.85 + Math.random() * 0.2)) return;
    const f = 68 + Math.random() * 55, q = Math.random();
    if (q < 0.45) this.garganta(f, f * 0.72, 0.34 * v, 0.9 + Math.random() * 0.8, 420 + Math.random() * 200, lado, 7);        // quejido
    else if (q < 0.8) this.garganta(f * 1.2, f * 0.9, 0.3 * v, 0.6 + Math.random() * 0.4, 700 + Math.random() * 300, lado, 29);  // gruñido
    else this.soplo('bandpass', 1300, 1.1 * v, 0.7, 500, lado);                                                               // bufido
  }
  /** El zombi que alcanza a morder. */
  mordida() { if (this.voces?.tocar('ataque', 0.9, 0, 0.9)) { this.voces.tocar('golpe', 0.6, 0, 0.85, 0.05); return; } this.garganta(130, 75, 0.45, 0.45, 750, 0, 34); }
  muerte(v: number, lado = 0, id = 0) { if (this.voces?.tocar('muerteZombi', 0.85 * v, lado, vozDe(id) * 0.88, 0.05)) { this.soplo('lowpass', 420, 0.6 * v, 0.2, 90, lado, 0.6); return; } this.garganta(95, 38, 0.36 * v, 0.8, 380, lado, 15); this.soplo('lowpass', 420, 0.5 * v, 0.2, 90, lado, 0.45); }
  /** El quejido de una persona lastimada. `modelo` es el personaje: cada uno tiene su voz. */
  dolor(modelo: number, muere = false, v = 1, lado = 0) {
    const c = this.c;
    if (!c || (!muere && c.currentTime - this.ultimoDolor < 0.45)) return;
    this.ultimoDolor = c.currentTime;
    const ella = MODELOS[modelo] === 'rosa' || MODELOS[modelo] === 'violeta', tono = [1, 1.03, 0.93, 0.95, 1.07, 0.87][modelo] ?? 1;
    const grupo = ella ? (muere ? 'mujerMuere' : 'mujer') : (muere ? 'hombreMuere' : 'hombre');
    if (!this.voces.tocar(grupo, 0.95 * v, lado, tono, 0.06) && v > 0.5) this.dolorArmado();
  }
  private dolorArmado() { this.tono('sawtooth', 210, 120, 0.3, 0.28); this.soplo('lowpass', 1000, 0.35, 0.18); }
  // ---------- armas, hacha y árboles
  /** Un tiro: el chasquido, el golpe grave y la cola que rebota entre las casas. De lejos queda solo lo grave. */
  tiro(v: number, escopeta = false, lado = 0) {
    const cerca = v * v, k = escopeta ? 1.25 : 1;
    this.soplo('highpass', 2600, 1.1 * cerca, 0.05, 1200, lado);
    this.soplo('lowpass', escopeta ? 3200 : 4200, 1.5 * v * k, escopeta ? 0.32 : 0.2, 180, lado);
    this.tono('sine', escopeta ? 120 : 165, 38, 1.1 * v * k, escopeta ? 0.3 : 0.2);
    this.soplo('bandpass', 620, 0.55 * v, 0.9, 190, -lado, 0.07);
    this.soplo('lowpass', 420, 0.35 * v, 1.5, 90, lado * 0.5, 0.22);
    if (escopeta) { this.soplo('bandpass', 1500, 0.22 * cerca, 0.07, 900, lado, 0.42); this.soplo('bandpass', 1900, 0.26 * cerca, 0.06, 1200, lado, 0.58); }   // la corredera
  }
  clic(v = 1) { this.soplo('bandpass', 2600, 0.4 * v, 0.03, 1800); this.tono('square', 620, 300, 0.05 * v, 0.03); }
  /** Sacar el cargador (o meter un cartucho). */
  recarga(v: number, escopeta = false) {
    if (escopeta) { this.soplo('bandpass', 1300, 0.3 * v, 0.06, 700, 0, 0.35); this.clicEn(0.45, 0.5 * v); return; }
    this.clicEn(0.1, 0.6 * v); this.soplo('bandpass', 900, 0.16 * v, 0.16, 500, 0, 0.14); this.soplo('bandpass', 1100, 0.2 * v, 0.12, 1700, 0, 1.1);
  }
  /** Quedó lista: el cargador que entra y la corredera. */
  lista(v: number) { this.tono('square', 240, 130, 0.12 * v, 0.05); this.clicEn(0, 0.9 * v); this.soplo('bandpass', 1500, 0.28 * v, 0.08, 900, 0, 0.13); this.clicEn(0.24, 0.8 * v); }
  private clicEn(espera: number, v: number) { this.soplo('bandpass', 2300, 0.45 * v, 0.035, 1500, 0, espera); }
  hachazo(v: number, lado = 0) { this.tono('triangle', 230, 88, 0.75 * v, 0.13); this.soplo('bandpass', 1250, 0.75 * v, 0.07, 480, lado); this.soplo('highpass', 2400, 0.22 * v, 0.09, 3400, lado, 0.03); }
  /** El árbol que cede: cruje, silba entre las hojas y pega en el piso. */
  arbol(v: number, lado = 0) {
    for (let k = 0; k < 7; k++) this.soplo('bandpass', 700 + Math.random() * 900, (0.35 + Math.random() * 0.4) * v, 0.05, 400, lado, k * 0.11 + Math.random() * 0.06);
    this.tono('sawtooth', 95, 52, 0.22 * v, 0.9);
    this.soplo('bandpass', 1500, 0.4 * v, 1, 3200, lado, 0.55);
    this.tono('sine', 82, 30, 1.2 * v, 0.55, 1.48);
    this.soplo('lowpass', 1700, 1 * v, 0.7, 160, lado, 1.47);
    this.soplo('highpass', 2200, 0.35 * v, 1.1, 1500, lado, 1.52);
  }
  /** Hierro contra hierro: hacer palanca en el armero. */
  palanca(v: number, lado = 0) { this.tono('square', 520, 330, 0.16 * v, 0.16); this.soplo('bandpass', 2100, 0.7 * v, 0.1, 1300, lado); this.tono('sine', 160, 60, 0.6 * v, 0.12); }
  revisar() { this.soplo('highpass', 1800, 0.06, 0.14); }
  /** Ventanas, llaves, tablas, muebles que se arrastran y vallas. */
  abertura(v: number, que: string, lado = 0) {
    const chispas = (n: number, f: number, dura: number, k: number) => { for (let i = 0; i < n; i++) this.tono('sine', f + Math.random() * f, f * 0.9 + Math.random() * f, k * v * (0.5 + Math.random() * 0.5), 0.05 + Math.random() * 0.12, Math.random() * dura); };
    if (que === 'vidrio') { this.soplo('highpass', 2600, 1.1 * v, 0.14, 5200, lado); this.soplo('bandpass', 5200, 0.6 * v, 0.55, 3000, lado, 0.05); this.tono('sine', 170, 70, 0.4 * v, 0.1); chispas(13, 2300, 0.75, 0.1); }
    else if (que === 'golpeVidrio') { this.tono('sine', 210, 130, 0.5 * v, 0.16); this.soplo('bandpass', 1900, 0.4 * v, 0.08, 1200, lado); chispas(3, 1500, 0.1, 0.05); }
    else if (que === 'golpeTabla') { this.tono('triangle', 150, 70, 0.7 * v, 0.14); this.soplo('lowpass', 1300, 0.55 * v, 0.1, 300, lado); }
    else if (que === 'tablas') { for (const t of [0, 0.13, 0.3]) { this.soplo('bandpass', 1100, 0.6 * v, 0.12, 400, lado, t); this.tono('triangle', 190, 90, 0.35 * v, 0.1, t); } }
    else if (que === 'abre' || que === 'cierra') { this.soplo('bandpass', que === 'abre' ? 700 : 1300, 0.35 * v, 0.32, que === 'abre' ? 1400 : 750, lado); this.tono('sine', 260, 150, 0.3 * v, 0.07, 0.3); }
    else if (que === 'pestillo') { this.soplo('highpass', 2400, 0.35 * v, 0.03, 2400, lado); this.tono('square', 900, 600, 0.06 * v, 0.03); }
    else if (que === 'llave') for (const t of [0, 0.16, 0.3]) { this.soplo('highpass', 3000, 0.3 * v, 0.035, 2200, lado, t); this.tono('square', 720 - t * 600, 420, 0.07 * v, 0.04, t); }
    else if (que === 'trabada') for (const t of [0, 0.14]) { this.tono('sine', 130, 85, 0.4 * v, 0.08, t); this.soplo('bandpass', 950, 0.25 * v, 0.07, 700, lado, t); }
    else if (que === 'forzar') for (const t of [0, 0.35, 0.8]) { this.soplo('bandpass', 2700, 0.4 * v, 0.16, 1500, lado, t); this.tono('sawtooth', 340, 210, 0.08 * v, 0.14, t); }
    else if (que === 'clavar') for (const t of [0, 0.28, 0.56]) { this.tono('triangle', 420, 190, 0.6 * v, 0.07, t); this.soplo('bandpass', 2300, 0.5 * v, 0.05, 1200, lado, t); }
    else if (que === 'limpia') chispas(9, 2600, 0.6, 0.07);
    else if (que === 'arrastra') { this.soplo('bandpass', 330, 0.7 * v, 1.3, 260, lado); this.soplo('bandpass', 420, 0.6 * v, 1.2, 300, lado, 1.5); this.tono('sawtooth', 92, 78, 0.07 * v, 1.2); }
    else if (que === 'portazo') { this.tono('sine', 90, 36, 0.95 * v, 0.22); this.soplo('lowpass', 1500, 0.85 * v, 0.16, 180, lado); this.tono('triangle', 230, 120, 0.3 * v, 0.08, 0.05); }
    else if (que === 'trepa' || que === 'zombiTrepa') { this.soplo('bandpass', 520, 0.3 * v, 0.35, 800, lado); this.soplo('lowpass', 700, 0.35 * v, 0.14, 250, lado, 0.6); }
    else if (que === 'trepaValla' || que === 'zombiValla') { this.tono('sawtooth', 240, 330, 0.04 * v, 0.22); this.soplo('bandpass', 850, 0.35 * v, 0.2, 500, lado, 0.1); this.soplo('lowpass', 600, 0.4 * v, 0.12, 220, lado, 0.65); }
  }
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
  /** El burro de arranque, los segundos que tarde. */
  arranque(v = 1, segundos = 0.5) { for (let i = 0; i * 0.13 < segundos; i++) this.tono('sawtooth', 62, 48, 0.22 * v, 0.12, i * 0.13); }
  prende(v: number) { this.tono('sawtooth', 48, 92, 0.3 * v, 0.35); this.soplo('lowpass', 500, 0.3 * v, 0.4, 160); }
  apaga(v: number) { this.tono('sawtooth', 60, 28, 0.2 * v, 0.4); }
  bocina(v: number) { for (const f of [392, 494]) { this.tono('square', f, f, 0.16 * v, 0.55); this.tono('sawtooth', f, f, 0.1 * v, 0.55); } }
  chispa(v: number) { for (let i = 0; i < 3; i++) this.soplo('highpass', 4200, 0.4 * v, 0.05, 2600, 0, i * 0.07 + Math.random() * 0.03); }
  traba(v: number) { this.tono('square', 240, 130, 0.14 * v, 0.05); this.soplo('highpass', 2600, 0.12 * v, 0.03); }
  puertaAuto(v: number) { this.tono('sine', 120, 55, 0.5 * v, 0.12); this.soplo('lowpass', 900, 0.3 * v, 0.1, 250); }
  choque(v: number, fuerza: number) { const k = v * Math.min(1, 0.25 + fuerza / 12); this.tono('sine', 95, 34, 0.9 * k, 0.3); this.soplo('lowpass', 2600, 0.8 * k, 0.4, 180); this.soplo('bandpass', 3200, 0.3 * k, 0.25, 900); }
  frenada() { const c = this.c; if (!c || c.currentTime - this.ultimaFrenada < 0.3) return; this.ultimaFrenada = c.currentTime; this.soplo('bandpass', 1500, 0.16, 0.36, 1150); }
  alarma(v: number) { for (let i = 0; i < 2; i++) { this.tono('square', 620, 640, 0.13 * v, 0.28, i * 0.6); this.tono('square', 480, 470, 0.13 * v, 0.28, 0.3 + i * 0.6); } }
  pinchazo(v: number) { this.tono('sine', 180, 60, 0.6 * v, 0.1); this.soplo('highpass', 1800, 0.5 * v, 0.7, 700); }
  caida(v: number) { this.tono('sine', 85, 40, 0.5 * v, 0.16); this.soplo('lowpass', 500, 0.45 * v, 0.18, 120); }
  mision() { [262, 330, 392].forEach((f, i) => this.tono('triangle', f, f, 0.3, 0.55, i * 0.13)); }
}
