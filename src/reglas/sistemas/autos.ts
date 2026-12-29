/** Lo de los autos que no es del auto: quién se llevó cada llave, los dueños que quedaron al lado y los acompañantes. */
import { AUTOS, hastaElAuto } from '../autos';
import { casasDeAutos, dondeLlave, llaveDe, nombreAuto } from '../llaves';
import type { Jugador, Mundo, Zombi } from '../mundo';
import type { Cosa } from '../objetos';
import { encimaDe } from '../ropa';
import type { Pedido, Sistema } from './index';

export const ASIENTOS = 3;             // sin contar al que maneja
const APARECE = 70, SIN_VER = 24;      // a cuántos metros aparece un dueño, y desde dónde ya se lo vería aparecer
export interface FotoAutos {
  /** Autos con la llave ya encontrada. */
  t: number[];
  /** Zombis (vivos o caídos) que son dueños de un auto. */
  d: [zombi: number, auto: number][];
  /** Quién va de acompañante, y en cuál. */
  v: [jugador: string, auto: number][];
}

export class Autos implements Sistema {
  readonly tomadas = new Set<number>();
  /** Zombi → auto. */
  readonly duenios = new Map<number, number>();
  private recien = new Map<string, number>();
  private deCasas: Map<number, number> | null = null;
  private conDuenio: number[] | null = null;
  constructor(private m: Mundo) {}

  // ---------- llaves
  /** Las llaves guardadas en un mueble: se suman a lo que haya la primera vez que se revisa. */
  llavesEn(saqueable: number): Cosa[] {
    this.deCasas ??= new Map([...casasDeAutos(this.m.ciudad)].map(([auto, c]) => [c.id, auto]));
    const auto = this.deCasas.get(saqueable);
    return auto === undefined || this.tomadas.has(auto) ? [] : [llaveDe(this.m.ciudad, auto)];
  }
  /** Las que tiene encima un zombi: solo el dueño de un auto. */
  llavesDe(z: Zombi): Cosa[] {
    const auto = this.duenios.get(z.id);
    return auto === undefined || this.tomadas.has(auto) ? [] : [llaveDe(this.m.ciudad, auto)];
  }
  muere(z: Zombi, j: Jugador) {
    const a = this.m.ciudad.autos[this.duenios.get(z.id) ?? -1];
    if (!a || this.tomadas.has(a.id)) return;
    this.m.avisar(j, `Era el dueño del ${nombreAuto(a.modelo, a.color)}: tiene las llaves encima`, 'bien');
  }
  /** Con los demás zombis (`Mundo.poblar`): el dueño de un auto anda al lado, o quedó tirado ahí. */
  poblar(vivos: Jugador[]) {
    const { m } = this;
    this.conDuenio ??= m.ciudad.autos.filter((a) => dondeLlave(m.ciudad, a.id) === 'duenio').map((a) => a.id);
    const porId = new Map(m.zombis.map((z) => [z.id, z]));
    for (const [z, auto] of this.duenios) {
      const q = porId.get(z), a = m.autos.get(auto) ?? m.ciudad.autos[auto];
      if (!q) this.duenios.delete(z);
      // si nada lo distrae, vuelve a su auto
      else if (q.estado !== 'muerto' && !q.blanco && !q.destino && Math.hypot(q.x - a.x, q.z - a.z) > 5) q.destino = { x: a.x, z: a.z };
    }
    const hay = new Set(this.duenios.values());
    for (const id of this.conDuenio) {
      const a = m.ciudad.autos[id];
      if (hay.has(id) || this.tomadas.has(id) || m.autos.get(id)?.quien) continue;
      const cerca = vivos.filter((j) => Math.hypot(j.x - a.x, j.z - a.z) < APARECE);
      if (!cerca.length || cerca.some((j) => !this.recien.has(j.id) && Math.hypot(j.x - a.x, j.z - a.z) < SIN_VER && m.ciudad.seVe(j.x, j.z, a.x, a.z))) continue;
      const p = m.ciudad.libreCerca(a.x - Math.cos(a.r) * 1.7, a.z + Math.sin(a.r) * 1.7), z = m.crearZombi(p.x, p.z);
      z.corre = false;
      z.vel = Math.min(z.vel, 1.3);
      z.pausa = 1e6;   // parado al lado, hasta que algo lo llame
      this.duenios.set(z.id, id);
      if (id % 5 > 1) continue;
      // dos de cada cinco quedaron tirados al lado del auto
      z.estado = 'muerto';
      z.vida = 0;
      z.t = -3000;
      z.cuerpo = m.sigSuelto++;
      m.sueltos.set(z.cuerpo, { id: z.cuerpo, x: z.x, z: z.z, cosas: [...encimaDe(z.modelo, z.id, m.r), ...this.llavesDe(z)], tipo: 'cuerpo' });
    }
  }

  // ---------- acompañantes
  pasajeros(auto: number) { return [...this.m.jugadores.values()].filter((j) => j.va === auto); }
  hacer(j: Jugador, q: Pedido) {
    const { m } = this, a = m.autos.get(q.que === 'pasar' ? j.va ?? -1 : q.id);
    if (!a) return;
    if (q.que === 'pasar') {
      if (a.quien) { m.avisar(j, 'Hay alguien al volante'); return; }
      j.va = undefined;
      const cerrado = a.cerrado;
      a.cerrado = false;
      m.subir(j, a.id);
      a.cerrado = cerrado;
      return;
    }
    if (q.que !== 'acompanar' || j.auto >= 0 || j.va !== undefined || !a.quien) return;
    if (hastaElAuto(a, AUTOS[m.ciudad.autos[a.id].modelo], j.x, j.z) > 2.8 || !m.ciudad.alcanza(j.x, j.z, a.x, a.z)) return;
    if (a.cerrado) { m.avisar(j, 'Tiene las puertas trabadas', 'mal'); return; }
    if (Math.abs(a.vel) > 3) { m.avisar(j, 'Va muy rápido para subirte', 'mal'); return; }
    if (this.pasajeros(a.id).length >= ASIENTOS) { m.avisar(j, 'No entra nadie más', 'mal'); return; }
    Object.assign(j, { va: a.id, x: a.x, z: a.z, anim: 'quieto', saqueo: null, abierto: -1, tarea: null });
    m.suceder({ s: 'puertaAuto', x: a.x, z: a.z });
  }
  paso(dt: number) {
    for (const [id, t] of this.recien) if (t > dt) this.recien.set(id, t - dt); else this.recien.delete(id);
    for (const j of this.m.jugadores.values()) {
      const a = j.va === undefined ? undefined : this.m.autos.get(j.va);
      if (a) { j.x = a.x; j.z = a.z; }
    }
  }
  nace(j: Jugador) { j.va = undefined; this.recien.set(j.id, 3); }
  seVa(j: Jugador) { this.recien.delete(j.id); }

  foto(j: Jugador | undefined): FotoAutos {
    const cerca = new Map(this.m.zombis.map((z) => [z.id, z]));
    return {
      t: [...this.tomadas],
      d: [...this.duenios].filter(([z, a]) => { const q = cerca.get(z); return q && !this.tomadas.has(a) && (!j || Math.hypot(q.x - j.x, q.z - j.z) < 30); }),
      v: [...this.m.jugadores.values()].flatMap((q) => (q.va === undefined ? [] : [[q.id, q.va] as [string, number]])),
    };
  }
  guardar() { return { tomadas: [...this.tomadas], autos: this.m.ciudad.autos.length }; }
  restaurar(g: unknown) {
    const { tomadas, autos } = (g ?? {}) as { tomadas?: unknown; autos?: unknown };
    if (!Array.isArray(tomadas) || autos !== this.m.ciudad.autos.length) return;
    for (const id of tomadas) if (Number.isInteger(id) && this.m.ciudad.autos[id]) this.tomadas.add(id);
  }
}
