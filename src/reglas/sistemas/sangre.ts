/**
 * La sangre que queda en el piso y en la ropa. Las gotas las deja el que sangra, según lo grave que está; los charcos,
 * los muertos. El rastro fresco lo siguen los zombis que andan cerca. Se limpia con un trapo o un lampazo.
 */
import { lejania } from '../altura';
import { DENTRO } from '../ciudad';
import type { Jugador, Mundo, Zombi } from '../mundo';
import { cuantas } from '../objetos';
import type { Pedido, Sistema } from './index';

const MAX = 260, DURA = 15 * 40, FRESCA = 35, HUELEN = 6;
export const A_MANO = 1.8;
export interface Mancha { id: number; x: number; z: number; /** en centímetros */ tam: number; t: number; /** gota de alguien vivo */ gota: boolean }
export interface FotoSangre {
  manchas: [id: number, x: number, z: number, tam: number][];
}
const corto = (v: number) => Math.round(v * 100) / 100;
const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

export class SangreEnElPiso implements Sistema {
  manchas: Mancha[] = [];
  private sig = 1;
  private gotas = new Map<string, { falta: number; x: number; z: number; ultima: number }>();
  private ropa = new Map<string, number>();
  private rastro = new Map<number, number>();
  private reloj = 0;
  constructor(private m: Mundo) {}

  dejar(x: number, z: number, tam: number, gota = false) {
    const q: Mancha = { id: this.sig++, x: corto(x), z: corto(z), tam: Math.round(tam), t: 0, gota };
    this.manchas.push(q);
    if (this.manchas.length > MAX) {
      const i = this.manchas.findIndex((k) => !(this.m.ciudad.en(k.x, k.z) & DENTRO));   // primero se borran las de la calle
      this.manchas.splice(Math.max(0, i), 1);
    }
    return q;
  }
  muere(z: Zombi) { this.dejar(z.x, z.z, 115 + this.m.azar() * 50); }

  /** De 0 a 2: se va de a poco cuando dejó de sangrar. */
  enLaRopa(j: Jugador) { const v = this.ropa.get(j.id) ?? 0; return v > 40 ? 2 : v > 6 ? 1 : 0; }
  /** Se lavó: la ropa también. */
  lavar(j: Jugador, todo: boolean) { const v = this.ropa.get(j.id) ?? 0; this.ropa.set(j.id, todo ? 0 : Math.min(v, 30)); }
  nace(j: Jugador) { this.ropa.delete(j.id); this.gotas.delete(j.id); }
  seVa(j: Jugador) { this.nace(j); }

  hacer(j: Jugador, q: Pedido) {
    if (q.que !== 'limpiar' || j.auto >= 0) return;
    const cerca = () => this.manchas.find((k) => Math.hypot(k.x - j.x, k.z - j.z) <= A_MANO + 0.4 && this.m.ciudad.seVe(j.x, j.z, k.x, k.z));
    const tiene = (o: 'lampazo' | 'trapo' | 'lavandina' | 'agua') => cuantas(j.mochila, o) > 0;
    const con = () => ({ pano: tiene('lampazo') ? 'lampazo' as const : tiene('trapo') ? 'trapo' as const : null, moja: tiene('lavandina') ? 'lavandina' as const : tiene('agua') ? 'agua' as const : null });
    const hay = con();
    if (!cerca()) return;
    if (!hay.pano || !hay.moja) {
      this.m.avisar(j, `Para limpiar te falta: ${[hay.pano ? '' : 'un trapo o un lampazo', hay.moja ? '' : 'agua o lavandina'].filter(Boolean).join(' y ')}`, 'mal');
      return;
    }
    this.m.hacer(j, 'Limpiar la sangre', hay.pano === 'lampazo' ? 2.5 : 4.5, () => {
      const { pano, moja } = con(), k = cerca();
      if (!pano || !moja || !k) return;
      if (pano === 'trapo') this.m.gastar(j, 'trapo');
      this.m.gastar(j, moja);
      const radio = (pano === 'lampazo' ? 2.6 : 1.8) + (moja === 'lavandina' ? 1.2 : 0);
      this.manchas = this.manchas.filter((q) => Math.hypot(q.x - k.x, q.z - k.z) > radio || !this.m.ciudad.seVe(k.x, k.z, q.x, q.z));
      this.m.suceder({ s: 'sis', de: 'sangre', que: 'limpia', x: k.x, z: k.z, v: radio });
      this.m.avisar(j, 'Quedó limpio', 'bien');
    });
  }

  paso(dt: number) {
    for (const j of this.m.jugadores.values()) this.gotear(j, dt);
    if ((this.reloj -= dt) > 0) return;
    this.reloj = 0.5;
    for (const q of this.manchas) q.t += 0.5;
    if (this.manchas.some((q) => q.t > DURA)) this.manchas = this.manchas.filter((q) => q.t <= DURA || this.m.ciudad.en(q.x, q.z) & DENTRO);
    this.seguir();
  }
  private gotear(j: Jugador, dt: number) {
    const mancha = this.ropa.get(j.id) ?? 0;
    if (j.muerto || !j.sangra) {
      if (mancha > 0) this.ropa.set(j.id, Math.max(0, mancha - dt * 0.12));
      return;
    }
    this.ropa.set(j.id, Math.min(80, mancha + dt * (j.vida < 40 ? 2 : 1)));
    if (j.auto >= 0) return;
    let g = this.gotas.get(j.id);
    if (!g) this.gotas.set(j.id, (g = { falta: 0, x: j.x, z: j.z, ultima: -1 }));
    const grave = 1 - Math.max(0, Math.min(100, j.vida)) / 100;
    if ((g.falta -= dt) > 0) return;
    g.falta = 1.5 - grave * 0.9;
    // quieto, se va haciendo un charquito en el mismo lugar
    const misma = Math.hypot(j.x - g.x, j.z - g.z) < 0.35 ? this.manchas.find((q) => q.id === g!.ultima) : undefined;
    if (misma) { misma.tam = Math.min(55, Math.round(misma.tam + 3 + grave * 4)); misma.t = 0; return; }
    const nueva = this.dejar(j.x + (this.m.azar() - 0.5) * 0.3, j.z + (this.m.azar() - 0.5) * 0.3, 8 + grave * 12 + this.m.azar() * 5, true);
    Object.assign(g, { x: j.x, z: j.z, ultima: nueva.id });
  }
  /** Los que no persiguen a nadie van de gota en gota, siempre hacia la más nueva. */
  private seguir() {
    const frescas = this.manchas.filter((q) => q.gota && q.t < FRESCA);
    if (!frescas.length) { this.rastro.clear(); return; }
    for (const z of this.m.zombis) {
      if (z.blanco || !['quieto', 'caminar'].includes(z.estado)) continue;
      const antes = this.rastro.get(z.id) ?? 0;
      let va: Mancha | null = null;
      for (const q of frescas) if (q.id > antes && Math.hypot(q.x - z.x, q.z - z.z) < HUELEN && (!va || q.id > va.id) && this.m.ciudad.seVe(z.x, z.z, q.x, q.z)) va = q;
      if (!va) continue;
      this.rastro.set(z.id, va.id);
      z.destino = { x: va.x, z: va.z };
      z.pausa = 0;
    }
  }

  foto(j: Jugador | undefined): FotoSangre {
    const l = this.manchas.map((q) => ({ q, d: j ? lejania(q, j) : 0 })).filter((k) => k.d < 30);
    if (l.length > 90) { l.sort((a, b) => a.d - b.d); l.length = 90; l.sort((a, b) => a.q.id - b.q.id); }
    return { manchas: l.map(({ q }) => [q.id, q.x, q.z, q.tam]) };
  }
  guardar() { return this.manchas.map((q) => [q.x, q.z, q.tam, Math.round(q.t)]); }
  restaurar(g: unknown) {
    if (!Array.isArray(g)) return;
    for (const q of g.slice(-MAX)) if (Array.isArray(q) && q.length >= 4 && q.every(num)) this.dejar(q[0], q[1], Math.max(4, Math.min(170, q[2]))).t = Math.max(FRESCA, q[3]);
  }
}
