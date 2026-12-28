/**
 * La banda sonora original del juego: las notas y los instrumentos, todo hecho por código.
 * La graba `herramientas/armar-musica.mjs`. No se carga en el juego.
 *
 * Los compases son de seis corcheas. Las notas van con números: 60 es el do del medio y cada uno es medio tono.
 */
const S = 44100, COLA = 7;
let semilla = 7;
const azar = () => { semilla = (semilla + 0x6d2b79f5) | 0; let t = Math.imul(semilla ^ (semilla >>> 15), 1 | semilla); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const entre = (a, b) => a + (b - a) * azar();
const hz = (n) => 440 * 2 ** ((n - 69) / 12);

// ---------- los instrumentos
class Orquesta {
  constructor(c) {
    this.c = c;
    this.cuerdasG = new Map();
    this.ruido = c.createBuffer(1, S * 4, S);
    const d = this.ruido.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = azar() * 2 - 1;
    // la sala: una ciudad vacía, con eco largo
    const b = c.createBuffer(2, S * 4, S);
    for (let k = 0; k < 2; k++) {
      const e = b.getChannelData(k);
      let suave = 0;
      for (let i = 0; i < e.length; i++) {
        const q = i / e.length;
        suave += (azar() * 2 - 1 - suave) * (0.55 - 0.48 * q);
        e[i] = suave * (1 - q) ** 3.2 * Math.min(1, i / (0.012 * S));
      }
    }
    const eco = c.createConvolver(), sinBarro = this.filtro('highpass', 170, 0.5, c.destination);
    eco.buffer = b;
    eco.connect(sinBarro);
    this.eco = eco;
  }
  /** Un canal: volumen directo y cuánto va a la sala. */
  canal(v, sala, lado = 0) {
    const g = this.c.createGain(), p = this.c.createStereoPanner(), e = this.c.createGain();
    g.gain.value = v; p.pan.value = lado; e.gain.value = sala;
    g.connect(p); p.connect(this.c.destination); p.connect(e).connect(this.eco);
    return g;
  }
  filtro(tipo, f, q, a) { const b = this.c.createBiquadFilter(); b.type = tipo; b.frequency.value = f; b.Q.value = q; b.connect(a); return b; }
  /** Volumen de una nota: sube, se queda y se apaga. */
  sobre(t, v, dura, sube, baja, a) {
    const g = this.c.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(v, t + sube);
    g.gain.setValueAtTime(v, Math.max(t + sube, t + dura));
    g.gain.linearRampToValueAtTime(0, Math.max(t + sube, t + dura) + baja);
    g.connect(a);
    return g;
  }
  onda(tipo, f, t, hasta, a, desafina = 0) {
    const o = this.c.createOscillator();
    o.type = tipo; o.frequency.value = f; o.detune.value = desafina;
    o.connect(a); o.start(t); o.stop(hasta);
    return o;
  }
  vibra(t, hasta, f, cuanto, ondas, entra = 0.25) {
    const g = this.c.createGain();
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(cuanto, t + entra);
    this.onda('sine', f, t, hasta, g);
    for (const o of ondas) g.connect(o.detune);
  }
  soplido(t, dura, a) { const s = this.c.createBufferSource(); s.buffer = this.ruido; s.loop = true; s.connect(a); s.start(t, azar() * 3); s.stop(t + dura); }

  /** Cuerda pulsada: un ruidito que da vueltas y se va gastando, con la caja de la guitarra. */
  guitarra(nota, t, v, a) {
    let b = this.cuerdasG.get(nota);
    if (!b) {
      const justo = S / hz(nota) - 0.5, largo = Math.floor(justo), resto = justo - largo, total = S * 4;
      b = this.c.createBuffer(1, total, S);
      const d = b.getChannelData(0), vuelta = new Float32Array(largo + 1);
      let antes = 0, suma = 0;
      for (let i = 0; i <= largo; i++) { antes = antes * 0.5 + (azar() * 2 - 1) * 0.5; vuelta[i] = antes; suma += antes; }
      for (let i = 0; i <= largo; i++) vuelta[i] -= suma / (largo + 1);
      // pulsada a un quinto de la cuerda
      const pulso = Math.round(largo / 5), excita = vuelta.map((q, i) => q - 0.8 * vuelta[(i + largo + 1 - pulso) % (largo + 1)]);
      const gasta = 0.997 - Math.max(0, nota - 60) * 0.0002;
      for (let i = 0; i < total; i++) {
        if (i <= largo) { d[i] = excita[i]; continue; }
        const x = d[i - largo] * (1 - resto) + d[i - largo - 1] * resto, y = i > largo + 1 ? d[i - largo - 1] * (1 - resto) + d[i - largo - 2] * resto : x;
        d[i] = gasta * 0.5 * (x + y);
      }
      let pico = 0;
      for (const m of d) pico = Math.max(pico, Math.abs(m));
      for (let i = 0; i < total; i++) d[i] *= Math.min(1, (total - i) / S) / pico;
      this.cuerdasG.set(nota, b);
    }
    const g = this.c.createGain(), s = this.c.createBufferSource(), caja = this.filtro('peaking', 215, 1.4, g), aire = this.filtro('peaking', 105, 1.6, caja);
    caja.gain.value = 5; aire.gain.value = 4;
    g.gain.value = v; g.connect(a);
    s.buffer = b; s.connect(aire); s.start(t + entre(0, 0.014));
  }
  /** Bandoneón: dos lengüetas y su octava, con el fuelle que empuja. */
  bandoneon(nota, t, v, dura, a) {
    const hasta = t + dura + 0.2, g = this.sobre(t, v, dura - 0.05, 0.09, 0.16, a), cuerpo = this.filtro('peaking', 780, 1.1, g), b = this.filtro('lowpass', 1500, 0.5, cuerpo);
    cuerpo.gain.value = 6;
    b.frequency.setValueAtTime(900, t); b.frequency.linearRampToValueAtTime(2100, t + Math.min(0.5, dura * 0.5)); b.frequency.linearRampToValueAtTime(1100, t + dura);
    const ondas = [];
    for (const [tipo, m, d, q] of [['sawtooth', 1, -7, 0.4], ['sawtooth', 1, 7, 0.4], ['square', 2, 2, 0.1], ['square', 1, 0, 0.18]]) { const p = this.c.createGain(); p.gain.value = q; p.connect(b); ondas.push(this.onda(tipo, hz(nota) * m, t, hasta, p, d)); }
    this.vibra(t, hasta, 5.1, 8, ondas, 0.5);
  }
  /** Una fila entera de cuerdas: cinco arcos que nunca afinan igual. */
  cuerdas(nota, t, v, dura, a, { brillo = 1200, sube = 0.9, baja = 1.2 } = {}) {
    const hasta = t + dura + baja, b = this.filtro('lowpass', brillo, 0.5, this.sobre(t, v, dura, sube, baja, a)), ondas = [];
    for (const d of [-14, -6, 0, 7, 13]) ondas.push(this.onda('sawtooth', hz(nota), t, hasta, b, d + entre(-2, 2)));
    this.vibra(t, hasta, entre(4.6, 5.6), 6, ondas, 1);
  }
  /** Un chelo solo, con la madera que resuena. */
  chelo(nota, t, v, dura, a) {
    const hasta = t + dura + 0.4, g = this.sobre(t, v, dura - 0.1, 0.16, 0.4, a), ondas = [], junta = this.c.createGain();
    for (const [f, q, k] of [[230, 2.2, 1.4], [480, 3, 0.9], [980, 3, 0.45], [2300, 2, 0.12]]) { const p = this.c.createGain(); p.gain.value = k; p.connect(g); junta.connect(this.filtro('bandpass', f, q, p)); }
    for (const d of [-3, 4]) ondas.push(this.onda('sawtooth', hz(nota), t, hasta, junta, d));
    this.vibra(t, hasta, 5.4, 16, ondas, 0.7);
    const arco = this.c.createGain(); arco.gain.value = 0.02; arco.connect(junta); this.soplido(t, dura, arco);
  }
  /** Voces que dicen "a", muy atrás. */
  coro(nota, t, v, dura, a) {
    const hasta = t + dura + 2, g = this.sobre(t, v, dura, 1.8, 2, a), junta = this.c.createGain(), ondas = [];
    for (const [f, q, k] of [[650, 7, 1], [1080, 9, 0.5], [2650, 9, 0.12]]) { const p = this.c.createGain(); p.gain.value = k * 3; p.connect(g); junta.connect(this.filtro('bandpass', f, q, p)); }
    for (const d of [-17, -6, 5, 15]) ondas.push(this.onda('sawtooth', hz(nota), t, hasta, junta, d));
    this.vibra(t, hasta, 4.7, 14, ondas, 1.5);
  }
  /** Un parche: el tono cae y la mano suena. */
  golpe(f, f2, t, v, dura, a, piel = 0.25) {
    const g = this.c.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0004, t + dura);
    g.connect(a);
    this.onda('sine', f, t, t + dura, g).frequency.exponentialRampToValueAtTime(f2, t + dura * 0.35);
    const p = this.c.createGain();
    p.gain.setValueAtTime(v * piel, t); p.gain.exponentialRampToValueAtTime(0.0004, t + Math.min(0.12, dura));
    p.connect(a); this.soplido(t, 0.13, this.filtro('bandpass', f * 7, 0.8, p));
  }
  bajo(nota, t, v, dura, a, brillo = 420) {
    const b = this.filtro('lowpass', brillo, 1.5, this.sobre(t, v, dura, 0.012, 0.09, a));
    b.frequency.setValueAtTime(brillo * 2.2, t); b.frequency.exponentialRampToValueAtTime(brillo, t + 0.12);
    this.onda('sawtooth', hz(nota), t, t + dura + 0.1, b, -5); this.onda('sawtooth', hz(nota), t, t + dura + 0.1, b, 5); this.onda('sine', hz(nota), t, t + dura + 0.1, b);
  }
  grave(nota, t, v, dura, a) { const g = this.sobre(t, v, dura, 0.03, 0.5, a); this.onda('triangle', hz(nota), t, t + dura + 0.5, g); this.onda('sine', hz(nota), t, t + dura + 0.5, g, 3); }
  /** El bronce que se abre: el susto grande. */
  bronce(notas, t, v, dura, a) {
    const g = this.sobre(t, v, dura * 0.35, 0.03, dura * 0.65, a), b = this.filtro('lowpass', 300, 1, g);
    b.frequency.setValueAtTime(180, t); b.frequency.exponentialRampToValueAtTime(1900, t + 0.12); b.frequency.exponentialRampToValueAtTime(160, t + dura);
    for (const n of notas) for (const d of [-12, 0, 11]) this.onda('sawtooth', hz(n), t, t + dura, b, d);
  }
  /** Un portón o una chapa, lejos. */
  chapa(f, t, v, a) {
    for (const [m, q] of [[1, 1], [2.76, 0.6], [5.4, 0.3], [8.93, 0.12]]) {
      const g = this.c.createGain(), dura = 4 / Math.sqrt(m);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v * q, t + 0.01); g.gain.exponentialRampToValueAtTime(0.00005, t + dura);
      g.connect(a); this.onda('sine', f * m, t, t + dura, g);
    }
  }
  /** Aire que crece y se corta. */
  marea(t, v, dura, a, f = 900) {
    const g = this.c.createGain(), b = this.filtro('bandpass', f, 0.9, g);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + dura * 0.92); g.gain.linearRampToValueAtTime(0, t + dura);
    b.frequency.setValueAtTime(f * 0.3, t); b.frequency.exponentialRampToValueAtTime(f * 2, t + dura);
    g.connect(a); this.soplido(t, dura, b);
  }
}

// ---------- las partituras
const REm = [38, 57, 62, 65], SIb = [34, 58, 62, 65], SOLm = [43, 58, 62, 67], FA = [41, 57, 60, 65], LA = [33, 57, 61, 64], DO = [36, 55, 60, 64], MIb = [39, 58, 63, 67];
const ACORDES = [REm, REm, SIb, SOLm, REm, FA, SOLm, LA, REm, DO, SIb, LA, SOLm, REm, MIb, LA];
/** compás, corchea, cuántas corcheas dura y nota */
const MELODIA = [
  [0, 0, 4, 69], [0, 4, 1, 70], [0, 5, 1, 69], [1, 0, 4, 65], [1, 4, 2, 64], [2, 0, 3, 62], [2, 3, 3, 65], [3, 0, 5, 67], [3, 5, 1, 65],
  [4, 0, 6, 69], [5, 0, 3, 72], [5, 3, 3, 69], [6, 0, 3, 70], [6, 3, 3, 67], [7, 0, 3, 64], [7, 3, 3, 61],
  [8, 0, 4, 74], [8, 4, 2, 72], [9, 0, 3, 72], [9, 3, 3, 67], [10, 0, 4, 70], [10, 4, 2, 69], [11, 0, 3, 69], [11, 3, 3, 73],
  [12, 0, 3, 74], [12, 3, 3, 70], [13, 0, 3, 69], [13, 3, 3, 65], [14, 0, 3, 67], [14, 3, 3, 63], [15, 0, 2, 64], [15, 2, 4, 61],
];
/** Lo que contesta el chelo: compás, corchea, dura, nota. */
const CHELO = [[0, 0, 12, 50], [2, 0, 6, 53], [3, 0, 6, 55], [4, 0, 6, 57], [5, 0, 6, 53], [6, 0, 6, 50], [7, 0, 6, 49], [8, 0, 6, 53], [9, 0, 6, 52], [10, 0, 6, 50], [11, 0, 6, 49], [12, 0, 6, 46], [13, 0, 6, 45], [14, 0, 6, 51], [15, 0, 6, 49]];

const TEMAS = {
  /** El menú: chamamé triste. Guitarra sola, después el bandoneón, y al final todos. */
  menu: { corchea: 0.32, compases: 32, tocar(o, c) {
    const t = (m, e = 0) => (m * 6 + e) * c, g1 = o.canal(0.5, 0.35, -0.22), g2 = o.canal(0.5, 0.35, 0.25), ban = o.canal(0.25, 0.5, 0.12), cu = o.canal(0.04, 0.7, -0.1), cu2 = o.canal(0.04, 0.7, 0.35), che = o.canal(0.32, 0.5, -0.3), per = o.canal(0.5, 0.35), gra = o.canal(0.12, 0.1), lejos = o.canal(0.02, 1.2, 0.5), voz = o.canal(0.035, 1.1);
    for (let m = 0; m < 32; m++) {
      const q = m % 16, parte = Math.floor(m / 8), a = ACORDES[q];
      [[a[0] + 12, 0.6], [a[1], 0.36], [a[2], 0.4], [a[3], 0.46], [a[2], 0.38], [a[1], 0.34]].forEach(([n, v], e) => o.guitarra(n, t(m, e), v * entre(0.85, 1.1) * [2.1, 1.45, 1.1, 1][parte], e % 2 ? g2 : g1));   // sola, la guitarra va más fuerte
      if (parte > 0) o.grave(a[0] < 36 ? a[0] + 12 : a[0], t(m), 0.7, c * 5, gra); else if (m % 4 === 0) o.grave(38, t(m), 0.4, c * 23, gra);
      if (parte >= 2) { a.slice(1).forEach((n, i) => o.cuerdas(n, t(m), 1, c * 5.4, i % 2 ? cu2 : cu, { brillo: 1000 + 350 * (parte - 2) })); }
      if (parte === 3) { o.cuerdas(a[2] + 12, t(m), 0.6, c * 5.4, cu2, { brillo: 2200 }); o.golpe(96, 44, t(m), 0.8, 0.7, per, 0.2); o.golpe(150, 80, t(m, 3), 0.28, 0.35, per, 0.4); o.golpe(150, 80, t(m, 5), 0.22, 0.3, per, 0.4); o.coro(a[2], t(m), 0.8, c * 5, voz); }
      else if (m % 4 === 0) o.golpe(88, 40, t(m), 0.6, 1, per, 0.12);
    }
    for (const [m, e, d, n] of MELODIA) { if (m >= 8) o.bandoneon(n, t(m, e), 0.8, d * c, ban); o.bandoneon(n, t(m + 16, e), m >= 8 ? 1 : 0.85, d * c, ban); }
    for (const [m, e, d, n] of CHELO) o.chelo(n, t(m + 16, e), 0.8, d * c, che);
    o.chapa(207, t(6), 1, lejos); o.chapa(155, t(23, 3), 0.8, lejos); o.marea(t(14, 3), 0.5, 1.92 * 1.5, lejos); o.marea(t(30), 0.7, 1.92 * 2, lejos);
  } },

  /** La calle: casi nada. Un fondo que respira, cosas que suenan lejos y pedacitos de la melodía del menú. */
  calle: { corchea: 0.3, compases: 40, tocar(o, c) {
    const t = (m, e = 0) => (m * 6 + e) * c, cu = o.canal(0.045, 0.8, -0.25), cu2 = o.canal(0.045, 0.8, 0.3), g1 = o.canal(0.36, 0.9, -0.3), g2 = o.canal(0.36, 0.9, 0.35), che = o.canal(0.27, 0.8, 0.2), voz = o.canal(0.05, 1.2), gra = o.canal(0.09, 0.1), per = o.canal(0.34, 0.6), i1 = o.canal(0.022, 1.3, -0.6), d1 = o.canal(0.022, 1.3, 0.6), aire = o.canal(0.03, 1);
    const fondo = [[50, 57, 64], [50, 58, 63], [50, 55, 58], [50, 57, 61], [46, 53, 62], [50, 57, 65], [49, 55, 58], [43, 58, 62], [51, 58, 67], [45, 57, 58]];
    fondo.forEach((a, i) => { a.forEach((n, k) => o.cuerdas(n, t(i * 4), 1, c * 22, k % 2 ? cu2 : cu, { brillo: 520 + 260 * (i % 3), sube: 3, baja: 3.2 })); o.grave(i === 4 ? 34 : 38, t(i * 4), 0.75, c * 22, gra); });
    for (const m of [0, 8, 18, 26, 34]) o.golpe(70, 32, t(m), 0.9, 2.2, per, 0.05);
    const frases = [[3, [69, 70, 69, 65]], [9, [62, 65, 64]], [16, [69, 72, 69]], [22, [74, 72, 70, 69]], [31, [67, 63, 62]], [37, [64, 61]]];
    for (const [m, f] of frases) f.forEach((n, i) => { o.guitarra(n, t(m, i * 3), 0.7, i % 2 ? g2 : g1); if (i === 0) o.guitarra(n - 24 < 40 ? 45 : n - 24, t(m), 0.5, g1); });
    for (const [m, d, n] of [[11, 9, 57], [12.5, 6, 58], [13.5, 15, 53], [28, 9, 50], [29.5, 6, 51], [30.5, 15, 49]]) o.chelo(n, t(m), 0.8, d * c, che);
    for (const [m, n] of [[19, 62], [21, 63], [23, 58], [25, 57]]) { o.coro(n, t(m), 1, c * 11, voz); o.coro(n + 7, t(m), 0.5, c * 11, voz); }
    for (const [m, f, v] of [[5.5, 233, 1], [14.7, 174, 0.8], [20.2, 311, 0.7], [27.3, 196, 1], [35.6, 262, 0.8]]) o.chapa(f, t(m), v, v === 1 ? i1 : d1);
    for (const m of [6, 16, 24, 32, 38]) o.marea(t(m), 1, c * 12, aire, 700);
  } },

  /** Te persiguen: tambores, bajo que no afloja y cuerdas que tiemblan. Arranca con el golpe. */
  caza: { corchea: 0.2, compases: 24, tocar(o, c) {
    const t = (m, e = 0) => (m * 6 + e) * c, per = o.canal(0.5, 0.3), pi = o.canal(0.42, 0.3, -0.4), pd = o.canal(0.42, 0.3, 0.4), ba = o.canal(0.17, 0.06), cu = o.canal(0.13, 0.4, -0.3), cu2 = o.canal(0.13, 0.4, 0.3), alto = o.canal(0.075, 0.7, 0.1), br = o.canal(0.15, 0.6), aire = o.canal(0.09, 0.5), voz = o.canal(0.05, 1);
    const raiz = [38, 38, 39, 38, 38, 38, 36, 37];
    for (let m = 0; m < 24; m++) {
      const r = raiz[m % 8], parte = Math.floor(m / 8), corte = m % 8 === 7;
      for (let e = 0; e < 6; e++) {
        if (!(corte && e > 3)) o.bajo(r + [0, 0, 12, 0, 0, corte ? 1 : 7][e], t(m, e), e % 3 ? 0.7 : 1, c * 0.75, ba);
        const lado = e % 2 ? pd : pi, v = [0.9, 0.35, 0.5, 0.8, 0.35, 0.6][e];
        o.golpe(e % 3 ? 165 : 128, e % 3 ? 95 : 72, t(m, e), v, 0.3, lado, 0.5);
        if (parte > 0 || m % 2) o.golpe(205, 120, t(m, e + 0.5), 0.26 * entre(0.7, 1.2), 0.18, e % 2 ? pi : pd, 0.8);
      }
      o.golpe(92, 38, t(m), 1, 0.75, per, 0.25); o.golpe(92, 40, t(m, 3), 0.7, 0.5, per, 0.25);
      if (m % 2) o.golpe(92, 40, t(m, 4.5), 0.6, 0.4, per, 0.25);
      if (corte) for (let i = 0; i < 6; i++) o.golpe(140 - i * 8, 60, t(m, 3 + i / 2), 0.5 + i * 0.08, 0.35, i % 2 ? pi : pd, 0.5);
      // el temblor: semicorcheas de arco corto
      const acorde = m % 4 === 2 ? [63, 67, 70] : m % 8 === 7 ? [61, 64, 70] : [62, 65, 69];
      for (let e = 0; e < 12; e++) acorde.forEach((n, i) => o.cuerdas(n, t(m, e / 2), e % 3 ? 0.55 : 1, c * 0.22, i % 2 ? cu2 : cu, { brillo: 1700 + 500 * parte, sube: 0.015, baja: 0.07 }));
      if (parte >= 1 && m % 2 === 0) for (const n of [81, 82]) o.cuerdas(n + (m % 4 ? 1 : 0), t(m), 1, c * 9, alto, { brillo: 4200, sube: 0.9, baja: 0.25 });
      if (parte === 2) { o.cuerdas([74, 75, 74, 72, 77, 75, 74, 73][m % 8], t(m), 1.2, c * 5.4, cu, { brillo: 2600, sube: 0.05, baja: 0.2 }); o.coro([62, 63, 62, 60, 65, 63, 62, 61][m % 8], t(m), 1, c * 5, voz); }
      if (m % 8 === 0) o.bronce([26, 38, 45], t(m), 1, 3.4, br); else if (m % 8 === 4) o.bronce([27, 39, 45], t(m), 0.7, 2.6, br);
      if (corte) o.marea(t(m), 1, c * 6, aire, 1400);
    }
  } },
};

/** Graba un tema que repite sin que se note: la cola del final se suma al principio, y a cada punta le sobra medio segundo. */
globalThis.grabar = async (nombre) => {
  const { corchea, compases, tocar } = TEMAS[nombre], dura = Math.round(corchea * 6 * compases * S), sobra = S / 2;
  const c = new OfflineAudioContext(2, dura + COLA * S, S);
  semilla = 7;
  tocar(new Orquesta(c), corchea);
  const b = await c.startRendering(), lados = [0, 1].map((k) => { const d = b.getChannelData(k), r = d.slice(0, dura); for (let i = dura; i < d.length; i++) r[i - dura] += d[i]; return r; });
  let suma = 0, pico = 0;
  for (const l of lados) for (const q of l) suma += q * q;
  const k = 0.13 / Math.sqrt(suma / (2 * dura)), sale = new Int16Array(2 * (dura + 2 * sobra));   // todos con el mismo volumen
  for (let i = 0; i < dura + 2 * sobra; i++) for (let l = 0; l < 2; l++) { const q = Math.tanh(lados[l][(i - sobra + dura) % dura] * k * 1.05) / 1.05; pico = Math.max(pico, Math.abs(q)); sale[2 * i + l] = q * 32767; }
  const u = new Uint8Array(sale.buffer);
  let texto = '';
  for (let i = 0; i < u.length; i += 32768) texto += String.fromCharCode(...u.subarray(i, i + 32768));
  return { datos: btoa(texto), dura: dura / S, pico };
};
