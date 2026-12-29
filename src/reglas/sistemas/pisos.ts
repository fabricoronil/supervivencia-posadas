/** Subir y bajar entre pisos: los jugadores, los zombis que los siguen y el ruido que pasa de uno al otro. */
import { aTierra, CORRIDO, esArriba, mismoPiso } from '../altura';
import { SOLIDO } from '../ciudad';
import type { Jugador, Mundo, Punto, Zombi } from '../mundo';
import { APURO, MEMORIA } from '../persecucion';
import type { Escalera } from '../pisos';
import type { Pedido, Sistema } from './index';

/** Segundos que se tarda. */
export const TARDA = 1.2, TARDA_ZOMBI = 4;
const ALCANCE = 2;           // a cuánto de la escalera se la puede usar
const ENTRE_PISOS = 0.55;    // cuánto del ruido pasa al otro piso
const FUERTE = 10;           // con un ruido así, van a ver qué fue aunque haya que usar la escalera
const TURNO = 1.4;           // segundos entre un zombi y el que lo sigue en la escalera

interface Yendo { e: Escalera; sube: boolean; tarea: Jugador['tarea'] }
interface Trepando { e: Escalera; sube: boolean; falta: number }

export class Pisos implements Sistema {
  private yendo = new Map<string, Yendo>();
  private trepan = new Map<number, Trepando>();
  /** Caminos hasta una escalera, y cuándo se usaron por última vez. */
  private caminos = new Map<string, number>();
  private reloj = 0;
  private repite = false;

  constructor(private m: Mundo) {}

  hacer(j: Jugador, q: Pedido) {
    const e = this.m.ciudad.escaleras[q.id];
    if (!e || (q.que !== 'subir' && q.que !== 'bajar') || j.auto >= 0 || this.yendo.has(j.id)) return;
    const sube = q.que === 'subir';
    const desde = sube ? e.pie : e.cima;
    const hasta = sube ? e.cima : e.pie;
    if (!mismoPiso(j, desde) || Math.hypot(desde.x - j.x, desde.z - j.z) > ALCANCE || !this.m.ciudad.seVe(j.x, j.z, desde.x, desde.z)) return;
    this.m.hacer(j, sube ? 'Subir la escalera' : 'Bajar la escalera', TARDA, () => {
      this.yendo.delete(j.id);
      this.m.llevar(j, hasta.x, hasta.z);
    });
    this.yendo.set(j.id, { e, sube, tarea: j.tarea });
    this.m.suceder({ s: 'sis', de: 'pisos', que: q.que, x: j.x, z: j.z, id: e.id, v: TARDA, quien: j.id });
    this.m.ruido(j.x, j.z, 6);
  }

  paso(dt: number) {
    this.reloj += dt;
    // le pegaron, caminó o se fue: queda donde estaba
    for (const [id, y] of this.yendo) {
      const j = this.m.jugadores.get(id);
      if (j && !j.muerto && j.tarea === y.tarea) continue;
      this.yendo.delete(id);
      this.m.suceder({ s: 'sis', de: 'pisos', que: 'corta', x: y.e.x, z: y.e.z, quien: id });
    }
    if (this.trepan.size) {
      const vivos = new Map(this.m.zombis.map((z) => [z.id, z]));
      for (const [id, t] of this.trepan) {
        const z = vivos.get(id);
        if (z && !['muerto', 'caido', 'levanta', 'morder'].includes(z.estado) && !z.empuje.x && !z.empuje.z) continue;
        this.trepan.delete(id);
        this.m.suceder({ s: 'sis', de: 'pisos', que: 'zcorta', x: t.e.x, z: t.e.z, id });
      }
    }
    for (const [id, cuando] of this.caminos) if (this.reloj - cuando > 5) {
      this.caminos.delete(id);
      this.m.rutas.delete(id);
    }
  }

  /** Lo que se oye en el otro piso. */
  ruido(x: number, z: number, radio: number) {
    if (this.repite) return;
    const { ciudad, zombis, jugadores } = this.m, arriba = esArriba(z), llega = radio * ENTRE_PISOS;
    if (!arriba && !zombis.some((q) => esArriba(q.z)) && ![...jugadores.values()].some((j) => esArriba(j.z))) return;
    this.repite = true;
    const otro = arriba ? aTierra(z) : z + CORRIDO;
    this.m.ruido(x, otro, llega, null);
    this.repite = false;
    if (radio < FUERTE) return;
    const casa = ciudad.interiorEn(x, z);
    if (!casa) return;
    for (const q of zombis) {
      if (q.estado === 'muerto' || q.blanco || esArriba(q.z) === arriba || Math.hypot(q.x - x, q.z - otro) > llega) continue;
      const suya = ciudad.interiorEn(q.x, q.z);
      if (suya && (suya.arriba === casa.id || suya.abajo === casa.id)) { q.destino = { x, z }; q.oye = undefined; }
    }
  }

  /** Si lo que busca un zombi está en el otro piso, lo lleva por la escalera. Devuelve true si ya se ocupó de moverlo. */
  cambiaDePiso(z: Zombi, dt: number): boolean {
    const t = this.trepan.get(z.id);
    if (t) {
      this.trepar(z, t, dt);
      return true;
    }
    const presa = z.blanco ? this.m.jugadores.get(z.blanco) : undefined;
    const meta: Punto | null = presa && !presa.muerto ? presa : z.destino;
    if (!meta || mismoPiso(meta, z)) return false;
    const { ciudad } = this.m;
    const deCual = esArriba(z.z) ? ciudad.interiorEn(z.x, z.z) : ciudad.interiorEn(meta.x, meta.z);
    const e = deCual?.escalera === undefined ? undefined : ciudad.escaleras[deCual.escalera];
    if (!e) {
      z.destino = null;
      z.blanco = null;
      return false;
    }
    const sube = !esArriba(z.z), p = sube ? e.pie : e.cima;
    if (Math.hypot(p.x - z.x, p.z - z.z) < 0.8 && ciudad.seVe(z.x, z.z, p.x, p.z)) {
      const ocupada = [...this.trepan.values()].some((q) => q.e === e && TARDA_ZOMBI - q.falta < TURNO);
      z.estado = 'quieto';
      if (ocupada) return true;
      this.trepan.set(z.id, { e, sube, falta: TARDA_ZOMBI });
      this.m.suceder({ s: 'sis', de: 'pisos', que: sube ? 'zsube' : 'zbaja', x: z.x, z: z.z, id: z.id, v: e.id });
      return true;
    }
    this.ir(z, e, p, !!presa, dt);
    return true;
  }
  private trepar(z: Zombi, t: Trepando, dt: number) {
    z.estado = 'caminar';
    z.r = t.sube ? t.e.r : t.e.r + Math.PI;
    if ((t.falta -= dt) > 0) return;
    this.trepan.delete(z.id);
    const p = t.sube ? t.e.cima : t.e.pie;
    z.x = p.x;
    z.z = p.z;
    if (z.blanco) z.alerta = MEMORIA;
  }
  /** Camina hasta la escalera, por las puertas. Si persigue a alguien y hay una cerrada, la golpea. */
  private ir(z: Zombi, e: Escalera, p: Punto, persigue: boolean, dt: number) {
    let dx = p.x - z.x, dz = p.z - z.z;
    z.rodeo = Math.max(0, z.rodeo - dt);
    if (z.rodeo > 0 || !this.m.ciudad.seVe(z.x, z.z, p.x, p.z, SOLIDO)) {
      const id = `escalera ${e.id} ${p === e.pie ? 'pie' : 'cima'}`;
      this.caminos.set(id, this.reloj);
      const por = this.m.ruta({ id, x: p.x, z: p.z }).hacia(z.x, z.z);
      if (por) [dx, dz] = por;
    }
    const vel = !persigue ? Math.min(z.vel, 1.2) : z.corre ? z.vel : z.vel * APURO, x = z.x, y = z.z;
    this.m.andar(z, dx, dz, vel, dt);
    z.estado = persigue && z.corre ? 'correr' : 'caminar';
    if (Math.hypot(z.x - x, z.z - y) > 0.35 * vel * dt) return;
    // choca con algo: que lo rodee, y si es una puerta, que la rompa
    if (z.rodeo > 0 && persigue && this.m.golpearPuerta(z)) return;
    if (z.rodeo > 0 && !persigue && this.m.azar() < dt) z.destino = null;   // no hay por dónde: se cansa
    z.rodeo = 1.5;
  }
}
