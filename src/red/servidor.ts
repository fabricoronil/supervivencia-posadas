/** Jugar en un servidor: la partida corre ahí (carpeta `servidor/`) y sigue aunque se vaya cualquiera. */
import type { Foto, Orden, Presente, Punto } from '../reglas/mundo';
import type { Elegir } from './enlinea';
import { SILENCIO, VERSION, type AlAnfitrion, type DelServidor, type FotoCorta, type ListaServidores, type Servidor } from './mensajes';
import type { Senal } from './senales';
import { reloj, type Partida } from './partida';

/** Dónde está. Para la página publicada se escribe en `.env.production`; en tu computadora es el de `npm run servidor`. */
const DIRECCION = (import.meta.env.VITE_SERVIDOR || (import.meta.env.DEV ? `http://${location.hostname}:5895` : '')).replace(/\/+$/, '');

/** Con esto el servidor te reconoce cuando volvés, y aparecés donde quedaste. Es al azar: no dice nada de vos. */
function miClave() {
  let k = localStorage.getItem('clave-servidor');
  if (!k) {
    k = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
    localStorage.setItem('clave-servidor', k);
  }
  return k;
}

/** Los servidores prendidos, con cuánta gente tiene cada uno. Falla si no contesta. */
export async function listarServidores(): Promise<Servidor[]> {
  if (!DIRECCION) throw new Error('Todavía no hay ningún servidor prendido.');
  const r = await fetch(`${DIRECCION}/servidores`, { cache: 'no-store', signal: AbortSignal.timeout(7000) }).catch(() => null);
  if (!r?.ok) throw new Error('El servidor no contesta. Puede estar apagado: probá en un rato.');
  const l = await r.json() as ListaServidores;
  if (l.v !== VERSION) throw new Error('El juego y el servidor tienen versiones distintas. Recargá la página.');
  return l.servidores;
}

/** Entra a un servidor. Al que ya jugó lo deja donde quedó; al nuevo, o al que murió, antes le deja ver dónde están los demás y elegir el lugar, igual que con un código. */
export function entrarAServidor(s: Servidor, nombre: string, modelo: number, elegir: Elegir): Promise<Partida> {
  return new Promise((ok, mal) => {
    const c = new WebSocket(`${DIRECCION.replace(/^http/, 'ws')}/jugar/${encodeURIComponent(s.id)}`);
    let p: PartidaServidor | null = null;
    let presentes: Presente[] | null = null;
    const k = miClave();
    let mirando = 0;
    let limite = 0;
    const mandar = (q: AlAnfitrion) => { if (c.readyState === WebSocket.OPEN) c.send(JSON.stringify(q)); };
    const fallar = (motivo: string) => {
      clearTimeout(limite);
      clearInterval(mirando);
      if (p) p.cortar(motivo);
      else mal(new Error(motivo));
      c.close();
    };
    const esperar = () => { limite = window.setTimeout(() => fallar('El servidor tarda demasiado en contestar. Probá de nuevo.'), 15000); };
    const mirar = () => mandar({ t: 'mirar', v: VERSION, k });
    const alVerlos = async (js: Presente[], sigue = false) => {
      const primera = !presentes;
      presentes = js;
      if (!primera) return;
      const entrar = (donde: Punto | null) => mandar({ t: 'hola', v: VERSION, k, n: nombre, m: modelo, s: donde });
      if (sigue) { entrar(null); return; }
      clearTimeout(limite);
      mirando = window.setInterval(mirar, 1000);
      const donde = await elegir(() => presentes ?? []);
      clearInterval(mirando);
      if (donde === 'cancelar') { fallar(''); return; }
      esperar();
      entrar(donde);
    };
    esperar();
    c.onopen = mirar;
    c.onclose = () => fallar(p ? 'Se cortó la conexión con el servidor.' : 'No se pudo entrar al servidor. Probá de nuevo.');
    c.onmessage = (e) => {
      const q = JSON.parse(e.data as string) as DelServidor;
      if (q.t === 'presentes') void alVerlos(q.js, q.sigue);
      else if (q.t === 'no') fallar(q.motivo);
      else if (q.t === 'foto') p?.recibir(q.f);
      else if (q.t === 'voz') p?.alPresentarse?.(q.de, q.d);
      else if (q.t === 'bienvenida') {
        clearTimeout(limite);
        p = new PartidaServidor(q.id, s.nombre, c, mandar);
        ok(p);
      }
    };
  });
}

class PartidaServidor implements Partida {
  readonly codigo = null;
  alFoto: Partida['alFoto'] = () => {};
  alCortar: Partida['alCortar'] = () => {};
  private foto = {} as Foto;
  private ultimo = 0;
  private cerrada = false;
  private senal = performance.now();
  private parar: () => void;

  constructor(readonly yo: string, readonly servidor: string, private c: WebSocket, private mandar: (q: AlAnfitrion) => void) {
    this.parar = reloj(2000, () => {
      this.mandar({ t: 'aca' });
      if (performance.now() - this.senal > SILENCIO + 3000) this.cortar('Se cortó la conexión con el servidor.');
    });
  }
  recibir(f: FotoCorta) {
    this.senal = performance.now();
    this.foto = { ...this.foto, ...f, extra: { ...this.foto.extra, ...f.extra } };
    this.alFoto(this.foto);
  }
  cortar(motivo: string) {
    if (this.cerrada) return;
    this.cerrar();
    this.alCortar(motivo);
  }
  mover(x: number, z: number, r: number, a: string, l: boolean) {
    const t = performance.now();
    if (t - this.ultimo < 80) return;
    this.ultimo = t;
    const q = (v: number) => Math.round(v * 100) / 100;
    this.mandar({ t: 'yo', x: q(x), z: q(z), r: q(r), a, l });
  }
  alPresentarse?: (de: string, d: Senal) => void;
  presentar(a: string, d: Senal) { this.mandar({ t: 'voz', a, d }); }
  orden(o: Orden) { this.mandar({ t: 'orden', o }); }
  cerrar() {
    this.cerrada = true;
    this.parar();
    this.c.close();
  }
}
