/** El micrófono: se pide recién cuando hace falta y al apagarlo se suelta de verdad (se va el aviso del navegador). */
const PISO = -52;               // decibeles: más bajo que esto es el ruido de la habitación
const COLA = 450;               // milésimas que sigue abierto después de la última palabra

const esIphone = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
/** Por qué no se pudo, dicho para que se pueda arreglar. */
export function motivo(e: unknown): string {
  const n = (e as { name?: string } | null)?.name;
  if (n === 'NotAllowedError' || n === 'SecurityError') return esIphone()
    ? 'El micrófono está bloqueado. En el iPhone: Ajustes › Aplicaciones › Safari › Micrófono › Permitir, y recargá la página.'
    : 'El navegador no deja usar el micrófono. Tocá el candadito al lado de la dirección, permití el micrófono y probá de nuevo.';
  if (n === 'NotFoundError' || n === 'OverconstrainedError') return 'No encontré ningún micrófono conectado. Igual podés escuchar.';
  if (n === 'NotReadableError' || n === 'AbortError') return 'Otro programa está usando el micrófono. Cerralo y probá de nuevo.';
  return 'No se pudo prender el micrófono. Igual podés escuchar.';
}
export const sePuede = () => (!window.isSecureContext ? 'Para hablar hay que entrar por la página segura (la dirección empieza con https).'
  : !navigator.mediaDevices?.getUserMedia || !('RTCPeerConnection' in window) ? 'Este navegador no deja hablar. Probá con Chrome, o con Safari en el iPhone.' : '');

export class Microfono {
  private s: MediaStream | null = null;
  private fuente: MediaStreamAudioSourceNode | null = null;
  private medidor: AnalyserNode | null = null;
  private pedido = 0;
  private piso = PISO;
  private voz = -Infinity;
  private midio = 0;
  /** De 0 a 1: qué tan fuerte se está hablando. */
  nivel = 0;
  constructor(private alCortarse: () => void) {}

  get prendido() { return !!this.s; }
  get pista() { return this.s?.getAudioTracks()[0] ?? null; }
  /** Falla con el error del navegador. Devuelve false si mientras se esperaba el permiso se apagó. */
  async prender(c: AudioContext) {
    if (this.s) return true;
    const n = ++this.pedido;
    const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 }, video: false });
    if (n !== this.pedido) { for (const t of s.getTracks()) t.stop(); return false; }
    this.s = s;
    s.getAudioTracks()[0].onended = () => { this.apagar(); this.alCortarse(); };   // lo desenchufaron o le sacaron el permiso
    this.fuente = c.createMediaStreamSource(s);
    this.medidor = c.createAnalyser();   // no se conecta a la salida: uno no se oye a sí mismo
    this.medidor.fftSize = 1024;
    this.fuente.connect(this.medidor);
    this.piso = PISO;
    this.voz = -Infinity;
    return true;
  }
  apagar() {
    this.pedido++;
    for (const t of this.s?.getTracks() ?? []) { t.onended = null; t.stop(); }
    this.fuente?.disconnect();
    this.medidor?.disconnect();
    this.s = this.fuente = this.medidor = null;
    this.nivel = 0;
  }
  /** ¿Se está hablando? Compara con el ruido de fondo, que va aprendiendo. */
  hayVoz() {
    if (!this.medidor) return false;
    const t = performance.now();
    if (t - this.midio > 30) {
      const pasaron = Math.min(0.2, (t - this.midio) / 1000), d = new Float32Array(this.medidor.fftSize);
      this.midio = t;
      this.medidor.getFloatTimeDomainData(d);
      const db = 20 * Math.log10(Math.sqrt(d.reduce((s, v) => s + v * v, 0) / d.length) + 1e-6);
      this.piso = Math.max(-75, Math.min(-32, db < this.piso ? db : this.piso + pasaron * 1.5));
      if (db > Math.max(PISO, this.piso + 10)) this.voz = t;
      this.nivel += (Math.max(0, Math.min(1, (db + 45) / 30)) - this.nivel) * 0.35;
    }
    return t - this.voz < COLA;
  }
}
