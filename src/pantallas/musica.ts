/**
 * La banda sonora. Son tres temas propios que repiten sin que se note el empalme:
 *
 * - `menu`: un chamamé lento y triste. Suena desde la pantalla de carga y cuando a uno lo matan.
 * - `calle`: casi nada, tensión baja. Suena mientras se juega.
 * - `caza`: tambores y cuerdas. Entra sola, encima de la calle, cuando te persiguen.
 *
 * Las notas están en `herramientas/partitura.js` y se graban con `herramientas/armar-musica.mjs`.
 */
import { ESTADOS, type Foto } from '../reglas/mundo';

type Tema = 'menu' | 'calle' | 'caza';
const SOBRA = 0.5;   // a cada punta del archivo le sobra este pedazo, repetido, para empalmar
const DURA: Record<Tema, number> = { menu: 61.44, calle: 72, caza: 28.8 };

/** Qué tan mal viene la mano, de 0 (tranquilo) a 1 (te están comiendo). */
export function peligro(zombis: Foto['zombis'], x: number, z: number) {
  let p = 0;
  for (const [, , zx, zz, , e] of zombis) {
    const d = Math.hypot(zx - x, zz - z), hace = ESTADOS[e];
    if (hace === 'morder' && d < 4) p += 0.7;
    else if (hace === 'correr' && d < 26) p += 0.35 + 0.35 * (1 - d / 26);
    else if (hace === 'caminar' && d < 11) p += 0.45 * (1 - d / 11);
  }
  return Math.min(1, p);
}

export class Musica {
  private final: GainNode;
  private listos = new Map<Tema, AudioBuffer>();
  private pedidos = new Map<Tema, number>();
  private suenan = new Map<Tema, { s: AudioBufferSourceNode; g: GainNode }>();
  private latido = 0;
  /** El peligro suavizado: sube rápido y baja despacio. */
  tension = 0;

  constructor(private c: BaseAudioContext, salida: AudioNode) {
    this.final = c.createGain();
    this.final.gain.value = 0;
    this.final.connect(salida);
  }

  prender(si: boolean) { this.final.gain.setTargetAtTime(si ? 1 : 0, this.c.currentTime, 0.25); }
  /** Qué temas están sonando (para las pruebas). */
  get sonando() { return [...this.suenan.keys()]; }

  /** Cada cuadro. `n` es la oscuridad y `riesgo`, lo que da `peligro`. */
  seguir(enMenu: boolean, n: number, riesgo: number, dt: number) {
    const meta = enMenu ? 0 : riesgo;
    this.tension += (meta - this.tension) * (1 - Math.exp(-dt / (meta > this.tension ? 0.7 : 5)));
    const k = this.tension;
    this.poner('menu', enMenu ? 1 : 0, 0.8);
    this.poner('calle', enMenu ? 0 : (0.6 + 0.2 * n) * (1 - 0.7 * k), 0.9);
    // con uno solo que se acerca alcanza el corazón; los tambores son para cuando hay que correr
    this.poner('caza', k < 0.24 ? 0 : Math.min(0.8, 0.25 + (k - 0.24) * 1.6), 0.35);
    if (!enMenu) this.pedir('caza');
    if (k > 0.08 && (this.latido -= dt) < 0) {
      this.latido = 1.05 - 0.5 * k;
      this.pum(0, 0.6 * Math.min(1, k * 2.5));
      this.pum(0.19, 0.4 * Math.min(1, k * 2.5));
    }
  }

  /** Lleva un tema a su volumen. Arranca desde el principio cuando hace falta y se apaga del todo al quedar mudo. */
  private poner(q: Tema, v: number, tarda: number) {
    const t = this.c.currentTime, ya = this.suenan.get(q);
    if (ya) {
      ya.g.gain.setTargetAtTime(v, t, tarda);
      if (v === 0 && ya.g.gain.value < 0.004) {
        ya.s.stop();
        ya.g.disconnect();
        this.suenan.delete(q);
        if (q === 'menu') this.listos.delete(q);   // en memoria ocupa bastante: si vuelve, se arma de nuevo
      }
      return;
    }
    if (v === 0) return;
    const b = this.listos.get(q);
    if (!b) { this.pedir(q); return; }
    const s = this.c.createBufferSource(), g = this.c.createGain();
    s.buffer = b;
    s.loop = true;
    s.loopStart = SOBRA;
    s.loopEnd = SOBRA + DURA[q];
    g.gain.setValueAtTime(0, t);
    g.gain.setTargetAtTime(v, t, q === 'caza' ? 0.06 : tarda);
    s.connect(g).connect(this.final);
    s.start(t, SOBRA);
    this.suenan.set(q, { s, g });
  }

  private pedir(q: Tema) {
    const ahora = performance.now();
    if (this.listos.has(q) || ahora < (this.pedidos.get(q) ?? 0)) return;
    this.pedidos.set(q, ahora + 20_000);   // si no hay internet, prueba de nuevo dentro de un rato
    fetch(`${import.meta.env.BASE_URL}sonidos/${q}.m4a`)
      .then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.arrayBuffer(); })
      .then((a) => this.c.decodeAudioData(a))
      .then((b) => { this.listos.set(q, b); this.pedidos.delete(q); })
      .catch((e) => console.warn(`No se pudo cargar la música (${q})`, e));
  }

  /** El corazón de uno. */
  private pum(espera: number, v: number) {
    const t = this.c.currentTime + espera, o = this.c.createOscillator(), g = this.c.createGain();
    o.frequency.setValueAtTime(78, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.1);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
    o.connect(g).connect(this.final);
    o.start(t);
    o.stop(t + 0.25);
  }
}
