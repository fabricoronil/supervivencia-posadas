/**
 * Las conexiones de voz: una directa con cada persona que está cerca (WebRTC, solo audio). La abre siempre el de
 * nombre interno menor, así nunca se llaman los dos a la vez. No sabe de botones: eso está en `vistas/voz.ts`.
 */
import { util } from 'peerjs';
import { senalSana, type Hielo, type Senal } from '../red/senales';

const CONECTA = 45, SUELTA = 60;     // metros: con margen, para que no se corte y vuelva a cada paso
const TOPE = 10;                     // conversaciones a la vez: más no entran en un celular
const TARDA = 10000, INTENTOS = 3;

interface Otro { pc: RTCPeerConnection; n: number; inicia: boolean; desde: number; cola: Promise<unknown>; salen: Hielo[]; reloj: number; sale: RTCRtpSender | null; oido: Oido | null }
interface Oido { audio: HTMLAudioElement; fuente: MediaStreamAudioSourceNode; filtro: BiquadFilterNode; volumen: GainNode; lado: StereoPannerNode; medidor: AnalyserNode }
export interface Cercano { id: string; d: number }

export class Voces {
  private c: AudioContext | null = null;
  private general!: GainNode;
  private otros = new Map<string, Otro>();
  private fallas = new Map<string, { veces: number; hasta: number }>();
  private pista: MediaStreamTrack | null = null;
  private fuerza = 1;

  constructor(private mandar: (a: string, d: Senal) => void, private alFallar: (id: string) => void) {}

  /** Conviene llamarla en un clic o una tecla: si no, el navegador deja el sonido parado. */
  prender() {
    if (!this.c) {
      const c = (this.c = new AudioContext()), tope = c.createDynamicsCompressor();
      this.general = c.createGain();
      this.general.gain.value = this.fuerza;
      this.general.connect(tope).connect(c.destination);
    }
    if (this.c.state !== 'running') void this.c.resume().catch(() => {});
    return this.c;
  }
  /** Volumen de todas las voces, de 0 a 1.5. */
  volumen(v: number) { this.fuerza = v; if (this.c) this.general.gain.value = v; }
  /** Lo que se les manda a los demás. null: no sale nada. */
  hablar(pista: MediaStreamTrack | null) {
    if (pista === this.pista) return;
    this.pista = pista;
    for (const o of this.otros.values()) void o.sale?.replaceTrack(pista).catch(() => {});
  }

  /** Conecta con los que están cerca y suelta a los que se alejaron. `yo` y `cerca`: solo gente con la voz prendida. */
  acomodar(yo: string, cerca: Cercano[]) {
    const t = performance.now(), van = new Map(cerca.map((q) => [q.id, q.d]));
    for (const [id, o] of this.otros) {
      if ((van.get(id) ?? Infinity) > SUELTA) this.soltar(id);
      else if (o.pc.connectionState !== 'connected' && t - o.desde > TARDA && o.pc.connectionState !== 'disconnected') this.fallo(id);
    }
    for (const id of this.fallas.keys()) if (!van.has(id)) this.fallas.delete(id);
    for (const { id, d } of cerca.sort((a, b) => a.d - b.d).slice(0, TOPE)) {
      if (d > CONECTA || yo > id || this.otros.has(id) || this.otros.size >= TOPE) continue;
      const f = this.fallas.get(id);
      if (f && (f.veces >= INTENTOS || t < f.hasta)) continue;
      this.llamar(id);
    }
  }
  private abrir(id: string, n: number, inicia: boolean): Otro {
    this.soltar(id, false);
    const pc = new RTCPeerConnection(util.defaultConfig as unknown as RTCConfiguration);   // los mismos servicios que presentan a las partidas con código
    const o: Otro = { pc, n, inicia, desde: performance.now(), cola: Promise.resolve(), salen: [], reloj: 0, sale: null, oido: null };
    this.otros.set(id, o);
    pc.onicecandidate = ({ candidate: h }) => {
      if (!h?.candidate) return;
      o.salen.push({ candidate: h.candidate, sdpMid: h.sdpMid, sdpMLineIndex: h.sdpMLineIndex });
      o.reloj ||= window.setTimeout(() => {   // de a varios, para no llenar de mensajes
        o.reloj = 0;
        while (o.salen.length && this.otros.get(id) === o) this.mandar(id, { k: 'hielo', n, c: o.salen.splice(0, 10) });
      }, 150);
    };
    pc.ontrack = ({ track }) => { o.oido ??= this.escuchar(new MediaStream([track])); };
    pc.onconnectionstatechange = () => {
      if (this.otros.get(id) !== o) return;
      if (pc.connectionState === 'failed') this.fallo(id);
      else if (pc.connectionState === 'connected') this.fallas.delete(id);
    };
    return o;
  }
  /** Los pasos de una conexión van de a uno; si algo sale mal, se da por fallida y el juego sigue. */
  private seguir(id: string, o: Otro, f: () => Promise<unknown>) {
    o.cola = o.cola.then(() => (this.otros.get(id) === o ? f() : undefined)).catch((e) => { console.warn('voz:', e); if (this.otros.get(id) === o) this.fallo(id); });
  }
  private llamar(id: string) {
    const n = crypto.getRandomValues(new Uint32Array(1))[0], o = this.abrir(id, n, true);
    o.sale = o.pc.addTransceiver('audio', { direction: 'sendrecv' }).sender;
    this.seguir(id, o, async () => {
      await o.sale!.replaceTrack(this.pista);
      await o.pc.setLocalDescription(await o.pc.createOffer());
      this.mandar(id, { k: 'oferta', n, sdp: o.pc.localDescription!.sdp });
    });
  }
  /** Llegó una presentación. `acepta`: esa persona tiene la voz prendida y está cerca. */
  recibir(yo: string, de: string, dato: unknown, acepta: boolean) {
    const d = senalSana(dato);
    if (!d) return;
    if (d.k === 'oferta') {
      if (!acepta || de > yo || (!this.otros.has(de) && this.otros.size >= TOPE + 2)) return;
      const o = this.abrir(de, d.n, false);
      this.seguir(de, o, async () => {
        await o.pc.setRemoteDescription({ type: 'offer', sdp: d.sdp });
        const t = o.pc.getTransceivers()[0];
        t.direction = 'sendrecv';
        o.sale = t.sender;
        await o.sale.replaceTrack(this.pista);
        await o.pc.setLocalDescription(await o.pc.createAnswer());
        this.mandar(de, { k: 'respuesta', n: d.n, sdp: o.pc.localDescription!.sdp });
      });
      return;
    }
    const o = this.otros.get(de);
    if (!o || o.n !== d.n) return;
    if (d.k === 'chau') this.soltar(de, false);
    else if (d.k === 'hielo') this.seguir(de, o, () => Promise.all(d.c.map((h) => o.pc.addIceCandidate(h).catch(() => {}))));   // un camino que no sirve no corta los demás
    else if (o.inicia) this.seguir(de, o, () => o.pc.setRemoteDescription({ type: 'answer', sdp: d.sdp }));
  }
  private fallo(id: string) {
    const f = this.fallas.get(id) ?? { veces: 0, hasta: 0 };
    f.veces++;
    f.hasta = performance.now() + 5000 * f.veces;
    this.fallas.set(id, f);
    this.soltar(id);
    if (f.veces === 2) this.alFallar(id);
  }
  private soltar(id: string, avisar = true) {
    const o = this.otros.get(id);
    if (!o) return;
    this.otros.delete(id);
    clearTimeout(o.reloj);
    if (avisar) this.mandar(id, { k: 'chau', n: o.n });
    o.pc.onicecandidate = o.pc.ontrack = o.pc.onconnectionstatechange = null;
    o.pc.close();
    if (o.oido) {
      o.oido.audio.srcObject = null;
      for (const q of [o.oido.fuente, o.oido.medidor, o.oido.filtro, o.oido.volumen, o.oido.lado]) q.disconnect();
    }
  }
  /** Corta todo y libera el sonido. */
  cerrar(avisar = true) {
    for (const id of [...this.otros.keys()]) this.soltar(id, avisar);
    this.fallas.clear();
    this.pista = null;
    void this.c?.close().catch(() => {});
    this.c = null;
  }

  private escuchar(s: MediaStream): Oido {
    const c = this.prender(), audio = new Audio();
    // Chrome no entrega el audio de una llamada si no está puesto también en un reproductor, aunque esté mudo
    audio.srcObject = s;
    audio.muted = true;
    void audio.play().catch(() => {});
    const fuente = c.createMediaStreamSource(s), medidor = c.createAnalyser(), filtro = c.createBiquadFilter(), volumen = c.createGain(), lado = c.createStereoPanner();
    filtro.type = 'lowpass';
    filtro.frequency.value = 9000;
    volumen.gain.value = 0;   // hasta saber dónde está
    medidor.fftSize = 512;
    fuente.connect(filtro).connect(volumen).connect(lado).connect(this.general);
    volumen.connect(medidor);
    return { audio, fuente, filtro, volumen, lado, medidor };
  }
  /** Dónde se oye a alguien: volumen de 0 a 1, lado de -1 a 1, y si hay una pared en el medio. */
  ubicar(id: string, volumen: number, lado: number, tapado: boolean) {
    const o = this.otros.get(id)?.oido;
    if (!o || !this.c) return;
    const t = this.c.currentTime;
    o.volumen.gain.setTargetAtTime(volumen, t, 0.08);
    o.lado.pan.setTargetAtTime(Math.max(-0.85, Math.min(0.85, lado)), t, 0.08);
    o.filtro.frequency.setTargetAtTime(tapado ? 650 : 9000, t, 0.12);
  }
  /** Para la pantalla y las pruebas: con quién hay conexión y cuánto se lo está oyendo. */
  estado() {
    return [...this.otros].map(([id, o]) => {
      const d = new Float32Array(512);
      o.oido?.medidor.getFloatTimeDomainData(d);
      return { id, estado: o.pc.connectionState, suena: Math.sqrt(d.reduce((s, v) => s + v * v, 0) / d.length), volumen: o.oido?.volumen.gain.value ?? 0, lado: o.oido?.lado.pan.value ?? 0, tono: o.oido?.filtro.frequency.value ?? 0 };
    });
  }
  /** Solo para las pruebas: cuántos datos de audio salieron hacia cada uno. */
  async mandado() {
    let n = 0;
    for (const o of this.otros.values()) for (const q of (await o.pc.getStats()).values()) if (q.type === 'outbound-rtp') n += q.bytesSent as number;
    return n;
  }
}
