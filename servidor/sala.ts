/**
 * Un servidor de la lista: un mundo que corre solo, con la gente que está conectada.
 * No sabe de puertos ni de WebSocket: recibe mensajes de texto y contesta por `Cable`. Así se puede probar sin red.
 */
import { LENTOS, SILENCIO, VERSION, type AlAnfitrion, type DelServidor, type FotoCorta, type Servidor } from '../src/red/mensajes';
import { Correo } from '../src/red/senales';
import { limpiarTexto } from '../src/reglas/charla';
import type { Ciudad } from '../src/reglas/ciudad';
import { Mundo, PASOS_POR_SEGUNDO, type Jugador, type Orden, type Suceso } from '../src/reglas/mundo';

const VACIA = 10 * 60_000;      // sin nadie por este rato, la partida vuelve a empezar
const TOPE_SUCESOS = 400;       // lo que se le guarda a alguien con mala conexión
const SE_ACUERDA = 30 * 24 * 3600_000, RECUERDOS = 3000;   // cuánto tiempo, y de cuánta gente, se guarda dónde quedó
const POR_SEGUNDO = 60;         // mensajes que se le aceptan a cada uno

export interface Cable { mandar(texto: string): void; atascado(): boolean; cerrar(): void }
interface Conectado { cable: Cable; id: string; clave: string; senal: number; ultimo: number; sucesos: Suceso[]; visto: Partial<Record<(typeof LENTOS)[number], string>>; vistoExtra: Record<string, string>; cuenta: number; desde: number }

/** Cómo quedó alguien que se fue: por la clave de su navegador. */
export type Recuerdos = [clave: string, r: { cuando: number; j: Jugador }][];
const claveSana = (k: unknown) => (typeof k === 'string' && /^[0-9a-f]{32}$/.test(k) ? k : '');

/** Lo que llega de afuera puede ser cualquier cosa: los números tienen que ser números. */
const ordenSana = (o: unknown): o is Orden => {
  if (!o || typeof o !== 'object') return false;
  const q = o as Record<string, unknown>;
  return typeof q.o === 'string'
    && ['id', 'i', 'r', 'f', 'v'].every((k) => !(k in q) || (typeof q[k] === 'number' && Number.isFinite(q[k])) || (k === 'id' && q.o === 'fabricar' && typeof q[k] === 'string'))
    && ['id', 'i'].every((k) => typeof q[k] !== 'number' || Number.isInteger(q[k]))
    && ['cosa', 'que', 'h', 'parte', 'texto', 's'].every((k) => !(k in q) || typeof q[k] === 'string');
};

export class Sala {
  mundo: Mundo;
  private con = new Set<Conectado>();
  private recuerdos = new Map<string, Recuerdos[number][1]>();
  private numero = 1;
  private n = 0;
  private antes = 0;
  private resto = 0;
  private solaDesde = 0;
  private usada = false;
  private dia = 1;
  /** Presenta a los que quieren hablar entre ellos. El audio no pasa por acá. */
  private correo: Correo;

  constructor(readonly id: string, readonly nombre: string, readonly detalle: string, private ciudad: Ciudad, readonly cupo: number, private ahora: () => number = () => performance.now()) {
    this.mundo = this.nuevo();
    this.correo = new Correo(() => this.mundo, (a, de, d) => { for (const k of this.con) if (k.id === a && !k.cable.atascado()) this.decir(k, { t: 'voz', de, d }); }, ahora);
    this.antes = ahora();
  }
  private nuevo() { return new Mundo(this.ciudad, Math.floor(Math.random() * 1e9), this.cupo); }
  get ficha(): Servidor { return { id: this.id, nombre: this.nombre, detalle: this.detalle, conectados: this.mundo.jugadores.size, cupo: this.cupo }; }

  /** Para guardar en el disco: los que se fueron y los que están jugando ahora. */
  guardar(): Recuerdos {
    for (const k of this.con) this.recordar(k);
    return [...this.recuerdos];
  }
  cargar(l: Recuerdos) { this.recuerdos = new Map(l.filter(([, r]) => Date.now() - r.cuando < SE_ACUERDA)); }
  private recordar(k: Conectado) {
    const j = this.mundo.jugadores.get(k.id);
    if (!k.clave || !j) return;
    this.recuerdos.delete(k.clave);   // así el más nuevo queda último
    if (j.muerto) return;             // el que murió vuelve a elegir
    this.recuerdos.set(k.clave, { cuando: Date.now(), j: { ...j, tarea: null } });
    if (this.recuerdos.size > RECUERDOS) this.recuerdos.delete(this.recuerdos.keys().next().value!);
  }

  /** Alguien abrió la conexión. Devuelve qué hacer con cada mensaje y cuándo se va. */
  conectar(cable: Cable) {
    const t = this.ahora();
    const k: Conectado = { cable, id: '', clave: '', senal: t, ultimo: t, sucesos: [], visto: {}, vistoExtra: {}, cuenta: 0, desde: t };
    this.con.add(k);
    return {
      recibir: (texto: string) => { try { this.recibir(k, JSON.parse(texto) as AlAnfitrion); } catch (e) { if (!(e instanceof SyntaxError)) console.error('mensaje que no se entendió:', e); } },
      irse: () => this.irse(k),
    };
  }
  private irse(k: Conectado) {
    if (!this.con.delete(k)) return;
    if (k.id) {
      const vuelve = !!k.clave;
      this.correo.olvidar(k.id);
      this.mundo.bajarDelAuto(k.id);   // se acuerda de dónde quedó parado, no del auto
      this.recordar(k);
      this.mundo.sacar(k.id, vuelve);
    }
    k.cable.cerrar();
  }
  private decir(k: Conectado, q: DelServidor) { k.cable.mandar(JSON.stringify(q)); }

  private recibir(k: Conectado, q: AlAnfitrion) {
    if (!q || typeof q !== 'object' || !this.con.has(k)) return;
    const t = this.ahora();
    if (t - k.desde > 1000) { k.desde = t; k.cuenta = 0; }
    if (++k.cuenta > POR_SEGUNDO) return;
    k.senal = t;
    if (q.t === 'mirar' || q.t === 'hola') {
      if (k.id) return;
      const clave = claveSana(q.k);
      // si se le cortó y vuelve enseguida, todavía figura adentro: la conexión nueva reemplaza a la vieja
      if (q.t === 'hola' && clave) for (const o of [...this.con]) if (o !== k && o.clave === clave) this.irse(o);
      const motivo = q.v !== VERSION ? 'El juego y el servidor tienen versiones distintas. Recargá la página.'
        : this.mundo.jugadores.size >= this.cupo ? `El servidor está lleno (${this.cupo} jugadores). Probá en un rato.` : '';
      if (motivo) { this.decir(k, { t: 'no', motivo }); this.irse(k); return; }
      if (q.t === 'mirar') { this.decir(k, { t: 'presentes', js: this.mundo.presentes(), sigue: this.recuerdos.has(clave) || [...this.con].some((o) => !!clave && o.clave === clave && !this.mundo.jugadores.get(o.id)?.muerto) }); return; }
      const id = `invitado-${this.numero++}`;
      const antes = this.recuerdos.get(clave)?.j, nombre = this.sinRepetir(q.n);
      if (!(antes ? this.mundo.volver(id, antes, nombre, q.m) : this.mundo.sumar(id, nombre, q.m, q.s))) return;
      this.recuerdos.delete(clave);
      k.id = id;
      k.clave = clave;
      k.ultimo = t;
      this.usada = true;
      this.decir(k, { t: 'bienvenida', id });
    } else if (!k.id) return;
    else if (q.t === 'yo') {
      this.mundo.mover(k.id, q.x, q.z, q.r, q.a, q.l, (t - k.ultimo) / 1000);
      k.ultimo = t;
    } else if (q.t === 'orden') { if (ordenSana(q.o)) this.mundo.orden(k.id, q.o); }
    else if (q.t === 'voz') this.correo.mandar(k.id, q.a, q.d);
    else if (q.t === 'aca' && t - k.ultimo > 1500) {   // está en otra pestaña
      const j = this.mundo.jugadores.get(k.id);
      if (j) j.anim = 'quieto';
    }
  }
  /** Dos con el mismo nombre se confunden en el chat: el segundo queda "Fabri 2". */
  private sinRepetir(n: unknown) {
    const nombre = limpiarTexto(n, 16) || 'Alguien', usados = new Set([...this.mundo.jugadores.values()].map((j) => j.nombre.toLowerCase()));
    let q = nombre;
    for (let i = 2; usados.has(q.toLowerCase()); i++) q = `${nombre.slice(0, 15 - String(i).length)} ${i}`;
    return q;
  }

  /** Se llama muchas veces por segundo. Sin nadie jugando, el mundo queda quieto y no gasta. */
  paso() {
    const t = this.ahora(), dt = 1 / PASOS_POR_SEGUNDO;
    for (const k of [...this.con]) if (t - k.senal > SILENCIO) this.irse(k);
    this.resto = Math.min(0.5, this.resto + (t - this.antes) / 1000);
    this.antes = t;
    if (!this.mundo.jugadores.size) {
      this.resto = 0;
      this.solaDesde ||= t;
      if (this.usada && t - this.solaDesde > VACIA) { this.mundo = this.nuevo(); this.usada = false; this.dia = 1; }
      return;
    }
    this.solaDesde = 0;
    while (this.resto >= dt) {
      this.resto -= dt;
      this.mundo.paso(dt);
      if (this.mundo.dia !== this.dia) { this.dia = this.mundo.dia; this.mundo.renovar(); }
      this.repartir(++this.n % 2 === 0);
    }
  }
  private repartir(foto: boolean) {
    const s = this.mundo.sacarSucesos();
    for (const k of this.con) {
      if (!k.id) continue;
      k.sucesos.push(...s);
      if (!foto) continue;
      if (k.cable.atascado()) { k.sucesos.splice(0, k.sucesos.length - TOPE_SUCESOS); continue; }
      const f: FotoCorta = this.mundo.foto(k.id, k.sucesos);
      for (const c of LENTOS) {
        const va = JSON.stringify(f[c]);
        if (k.visto[c] === va) delete f[c];
        else k.visto[c] = va;
      }
      for (const [n, dato] of Object.entries(f.extra)) {
        const va = JSON.stringify(dato) ?? '';
        if (k.vistoExtra[n] === va) delete f.extra[n];
        else k.vistoExtra[n] = va;
      }
      k.sucesos = [];
      this.decir(k, { t: 'foto', f });
    }
  }
}
