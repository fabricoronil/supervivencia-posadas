/**
 * Jugar en línea sin servidor propio: los navegadores se conectan directo entre sí (WebRTC).
 * El servicio gratuito de PeerJS solo los presenta; la partida corre en la computadora del anfitrión.
 */
import { Peer, type DataConnection } from 'peerjs';
import { MAX_JUGADORES, type Foto, type Orden, type Presente, type Punto, type Suceso } from '../reglas/mundo';
import { SILENCIO, VERSION, type AlAnfitrion, type DelAnfitrion } from './mensajes';
import { Correo, type Senal } from './senales';
import { reloj, type Partida, type PartidaLocal } from './partida';

const PREFIJO = 'supervivencia-posadas-', LETRAS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

export const codigoValido = (c: string) => c.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
export const enlaceDe = (codigo: string) => `${location.origin}${location.pathname}?sala=${codigo}`;
const nuevoCodigo = () => { const b = crypto.getRandomValues(new Uint8Array(6)); return [...b].map((n) => LETRAS[n % LETRAS.length]).join(''); };

/** Abre la partida para que entren otros. Devuelve el código. */
export function abrirSala(p: PartidaLocal): Promise<string> {
  return new Promise((ok, mal) => {
    const codigo = nuevoCodigo(), peer = new Peer(PREFIJO + codigo), con = new Map<string, { c: DataConnection; s: Suceso[]; ultimo: number; senal: number; irse: () => void }>(); let n = 0, sig = 1, abierta = false;
    // las presentaciones para hablar: las lleva el anfitrión, que también puede ser uno de los dos
    const correo = new Correo(() => p.mundo, (a, de, d) => { if (a === p.yo) p.alPresentarse?.(de, d); else { const k = con.get(a); if (k?.c.open) k.c.send({ t: 'voz', de, d } satisfies DelAnfitrion); } });
    p.presentar = (a, d) => { correo.mandar(p.yo, a, d); };
    const limite = setTimeout(() => { if (!abierta) { peer.destroy(); mal(new Error('No se pudo abrir la sala. Fijate si hay internet y probá de nuevo.')); } }, 15000);
    peer.on('open', () => { abierta = true; clearTimeout(limite); p.codigo = codigo; ok(codigo); });
    peer.on('disconnected', () => { if (!peer.destroyed) setTimeout(() => { if (!peer.destroyed) peer.reconnect(); }, 2000); });
    peer.on('error', (e) => { if (!abierta) { clearTimeout(limite); mal(e); } });
    peer.on('connection', (c) => {
      let id = ''; const irse = () => { if (id) { p.mundo.sacar(id); con.delete(id); correo.olvidar(id); id = ''; } };
      c.on('data', (d) => {
        const q = d as AlAnfitrion; if (!q || typeof q !== 'object') return; const quien = con.get(id); if (quien) quien.senal = performance.now();
        if ((q.t === 'hola' || q.t === 'mirar') && !id) {
          const motivo = q.v !== VERSION ? 'Tienen versiones distintas del juego. Recarguen la página los dos.' : p.mundo.jugadores.size >= MAX_JUGADORES ? `La partida está llena (${MAX_JUGADORES} jugadores).` : '';
          if (motivo) { c.send({ t: 'no', motivo } satisfies DelAnfitrion); setTimeout(() => c.close(), 500); return; }
          if (q.t === 'mirar') { c.send({ t: 'presentes', js: p.mundo.presentes() } satisfies DelAnfitrion); return; }
          id = `invitado-${sig++}`; p.mundo.sumar(id, q.n, q.m, q.s); con.set(id, { c, s: [], ultimo: performance.now(), senal: performance.now(), irse: () => { irse(); c.close(); } }); c.send({ t: 'bienvenida', id } satisfies DelAnfitrion);
        } else if (id && q.t === 'yo') { const k = con.get(id)!, t = performance.now(); p.mundo.mover(id, q.x, q.z, q.r, q.a, q.l, (t - k.ultimo) / 1000); k.ultimo = t; }
        else if (id && q.t === 'orden') p.mundo.orden(id, q.o);
        else if (id && q.t === 'voz') correo.mandar(id, q.a, q.d);
        else if (quien && q.t === 'aca' && performance.now() - quien.ultimo > 1500) { const j = p.mundo.jugadores.get(id); if (j) j.anim = 'quieto'; }   // está en otra pestaña
      });
      c.on('close', irse); c.on('error', irse); c.on('iceStateChanged', (s) => { if (s === 'failed' || s === 'closed') irse(); });
    });
    p.alPaso = (s) => { n++; for (const k of [...con.values()]) if (performance.now() - k.senal > SILENCIO) k.irse(); for (const [id, k] of con) { k.s.push(...s); if (n % 2) continue; if (k.c.open && (k.c.dataChannel?.bufferedAmount ?? 0) < 200_000) { k.c.send({ t: 'foto', f: p.mundo.foto(id, k.s) } satisfies DelAnfitrion); k.s = []; } } };
    const salir = () => peer.destroy(); addEventListener('pagehide', salir); p.alCerrar = () => { removeEventListener('pagehide', salir); peer.destroy(); };
  });
}
/** Muestra el mapa con los que ya están y devuelve el lugar elegido (null: la plaza) o "cancelar". */
export type Elegir = (presentes: () => Presente[]) => Promise<Punto | null | 'cancelar'>;
/** Entra a la partida de otro con el código. Antes de entrar deja ver dónde están los demás y elegir el lugar. */
export function entrarASala(codigo: string, nombre: string, modelo: number, elegir: Elegir): Promise<Partida> {
  return new Promise((ok, mal) => {
    const peer = new Peer(); let p: PartidaRemota | null = null, presentes: Presente[] | null = null, mirando = 0;
    const fallar = (m: string) => { clearTimeout(limite); clearInterval(mirando); if (p) p.cortar(m); else mal(new Error(m)); peer.destroy(); };
    const esperar = () => setTimeout(() => fallar('No se pudo conectar. Revisá el código y que el anfitrión siga con el juego abierto. Algunas redes (de trabajo o de celular) no dejan conectar directo.'), 25000);
    let limite = esperar();
    peer.on('error', (e) => { if (p) return; fallar(e.type === 'peer-unavailable' ? 'No hay ninguna partida con ese código. Pedile uno nuevo al anfitrión.' : 'No se pudo conectar. Fijate si hay internet y probá de nuevo.'); });
    peer.on('open', () => {
      const c = peer.connect(PREFIJO + codigo, { reliable: true, serialization: 'json' });
      const mirar = () => { if (c.open) c.send({ t: 'mirar', v: VERSION } satisfies AlAnfitrion); };
      const alVerlos = async (js: Presente[]) => {
        const primera = !presentes;
        presentes = js;
        if (!primera) return;
        clearTimeout(limite);
        mirando = window.setInterval(mirar, 1000);
        const s = await elegir(() => presentes ?? []);
        clearInterval(mirando);
        if (s === 'cancelar') { fallar(''); return; }
        limite = esperar();
        if (c.open) c.send({ t: 'hola', v: VERSION, n: nombre, m: modelo, s } satisfies AlAnfitrion);
      };
      c.on('open', mirar);
      c.on('data', (d) => { const q = d as DelAnfitrion; if (q.t === 'presentes') void alVerlos(q.js); else if (q.t === 'bienvenida') { clearTimeout(limite); p = new PartidaRemota(q.id, codigo, c, peer); ok(p); } else if (q.t === 'foto') p?.recibir(q.f); else if (q.t === 'voz') p?.alPresentarse?.(q.de, q.d); else if (q.t === 'no') fallar(q.motivo); });
      const cortada = () => fallar('Se cortó la conexión con el anfitrión.'); c.on('close', cortada); c.on('iceStateChanged', (s) => { if (s === 'failed') cortada(); });
    });
  });
}
class PartidaRemota implements Partida {
  alFoto: Partida['alFoto'] = () => {}; alCortar: Partida['alCortar'] = () => {}; private ultimo = 0; private cerrada = false; private senal = performance.now(); private parar: () => void; private irse = () => this.cerrar();
  constructor(readonly yo: string, readonly codigo: string, private c: DataConnection, private peer: Peer) {
    this.parar = reloj(2000, () => { if (this.c.open) this.c.send({ t: 'aca' } satisfies AlAnfitrion); if (performance.now() - this.senal > SILENCIO + 3000) { this.cortar('Se cortó la conexión con el anfitrión.'); this.peer.destroy(); } });
    addEventListener('pagehide', this.irse);
  }
  recibir(f: Foto) { this.senal = performance.now(); this.alFoto(f); }
  cortar(m: string) { if (!this.cerrada) { this.cerrada = true; this.alCortar(m); } }
  mover(x: number, z: number, r: number, a: string, l: boolean) { const t = performance.now(); if (t - this.ultimo < 80 || !this.c.open) return; this.ultimo = t; const q = (v: number) => Math.round(v * 100) / 100; this.c.send({ t: 'yo', x: q(x), z: q(z), r: q(r), a, l } satisfies AlAnfitrion); }
  alPresentarse?: (de: string, d: Senal) => void;
  presentar(a: string, d: Senal) { if (this.c.open) this.c.send({ t: 'voz', a, d } satisfies AlAnfitrion); }
  orden(o: Orden) { if (this.c.open) this.c.send({ t: 'orden', o } satisfies AlAnfitrion); }
  cerrar() { this.cerrada = true; this.parar(); removeEventListener('pagehide', this.irse); this.peer.destroy(); }
}
