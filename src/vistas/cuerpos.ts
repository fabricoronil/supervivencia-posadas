import { Podrido } from '../dibujo/podrido';
import type { Accion } from '../pantallas/acciones';
import { DENTRO } from '../reglas/ciudad';
import type { Foto } from '../reglas/mundo';
import { cuantas } from '../reglas/objetos';
import { ALCANCE, esPasto, type FotoCuerpos } from '../reglas/sistemas/cuerpos';
import type { Contexto, SucesoDeSistema, Vista } from './index';

/** Los cuerpos: arrastrarlos, que huelan, quemarlos y enterrarlos. */
export class VistaCuerpos implements Vista {
  private que: FotoCuerpos = { lleva: [], huele: [], fuegos: [], restos: [] };
  private podrido: Podrido;
  private llevo = -1;
  private crepita = 0;
  private roza = 0;
  constructor(private c: Contexto) { this.podrido = new Podrido(c.escena); }

  recibir(mio: unknown, f: Foto) {
    const antes = this.que;
    this.que = (mio as FotoCuerpos | undefined) ?? this.que;
    this.llevo = this.que.lleva.find(([q]) => q === this.c.partida?.yo)?.[1] ?? -1;
    for (const z of this.c.horda.vivos.values()) if (z.muerto) z.llevar(this.que.lleva.some(([, k]) => k === z.id));
    for (const j of f.jugadores) { const p = this.c.gente.vivos.get(j.id); if (p) p.tira = this.que.lleva.some(([q]) => q === j.id); }
    if (this.que !== antes) this.podrido.poner([...this.que.restos, ...this.que.fuegos.map(([x, z]) => [x, z, 1] as [number, number, number])]);   // abajo del fuego ya se va quemando el piso
    this.podrido.arder(this.que.fuegos);
  }
  suceso(s: SucesoDeSistema) { if (s.que === 'cae') this.c.sonido.caida(0.7 * this.c.vol(s.x, s.z)); }

  cuadro(dt: number) {
    const { yo, sonido } = this.c;
    const l = this.que.huele.flatMap(([id, cuanto]) => { const z = this.c.horda.vivos.get(id); return z?.visto ? [{ x: z.x, z: z.z, cuanto, d: Math.hypot(z.x - yo.x, z.z - yo.z) }] : []; }).filter((q) => q.d < 22).sort((a, b) => a.d - b.d);
    this.podrido.oler(l);
    const q = l[0];
    sonido.dolencias.moscas(q ? Math.max(0, 1 - q.d / 9) * (0.4 + 0.3 * q.cuanto) : 0, q ? this.c.lado(q.x, q.z) : 0);
    if (this.que.fuegos.length && (this.crepita -= dt) <= 0) {
      this.crepita = 0.55;
      for (const [x, z] of this.que.fuegos) sonido.dolencias.fuego(this.c.vol(x, z) ** 2, this.c.lado(x, z));
    }
    if (this.llevo >= 0 && yo.anim !== 'quieto' && (this.roza -= dt) <= 0) { this.roza = 0.62; sonido.dolencias.trapeada(0.55); }
  }
  manos() { return this.llevo >= 0; }
  paso() { return this.llevo < 0 ? 1 : this.c.yo.anim === 'correr' ? 0.26 : 0.52; }

  acciones(): Accion[] {
    const { yo, foto, ciudad } = this.c;
    if (!foto?.yo || foto.yo.tarea) return [];
    if (this.llevo >= 0) return [{ id: 'cuerpo soltar', texto: 'Soltar el cuerpo', icono: 'soltar', d: 1, hacer: () => this.c.hacer('cuerpos', 'soltar') }, ...this.conEl(this.llevo)];
    let id = -1, d = ALCANCE;
    for (const z of this.c.horda.vivos.values()) {
      const q = Math.hypot(z.mx - yo.x, z.mz - yo.z);
      if (z.muerto && q < d && !this.que.lleva.some(([, k]) => k === z.id) && ciudad.seVe(yo.x, yo.z, z.mx, z.mz)) { id = z.id; d = q; }
    }
    if (id < 0) return [];
    // revisarlo va primero: levantarlo queda en la lista si todavía tiene algo encima
    return [{ id: `cuerpo ${id}`, texto: 'Levantar el cuerpo', icono: 'cuerpo', d: d + 0.05, hacer: () => this.c.hacer('cuerpos', 'levantar', id) }, ...this.conEl(id)];
  }
  /** Quemarlo o enterrarlo: se ofrece donde se puede, y al tocarlo dice qué falta. */
  private conEl(id: number): Accion[] {
    const z = this.c.horda.vivos.get(id), m = this.c.foto?.yo?.mochila ?? [];
    if (!z) return [];
    const l: Accion[] = [];
    if (this.c.ciudad.en(z.mx, z.mz) & DENTRO) return l;
    const d = 5;
    if (cuantas(m, 'fosforos') || cuantas(m, 'nafta')) l.push({ id: `cuerpo ${id} quemar`, texto: 'Quemar el cuerpo', icono: 'fuego', d, aparte: true, hacer: () => this.c.hacer('cuerpos', 'quemar', id) });
    if (esPasto(this.c.ciudad, z.mx, z.mz)) l.push({ id: `cuerpo ${id} enterrar`, texto: cuantas(m, 'pala') ? 'Enterrar el cuerpo' : 'Enterrar el cuerpo (te falta una pala)', icono: 'pala', d: d + 1, aparte: true, hacer: () => this.c.hacer('cuerpos', 'enterrar', id) });
    return l;
  }
  terminar() {
    this.que = { lleva: [], huele: [], fuegos: [], restos: [] };
    this.llevo = -1;
    this.podrido.limpiar();
    this.c.sonido.dolencias.callar();
  }
}
