/** Lo que se ve, se oye y se puede hacer con los autos, además de manejarlos (`pantallas/manejo.ts`): acompañantes, dueños, bocina y arranque. */
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Viewport } from '@babylonjs/core/Maths/math.viewport';
import type { Accion } from '../pantallas/acciones';
import { $ } from '../pantallas/hud';
import { verAuto } from '../pantallas/taller';
import { AUTOS, hastaElAuto } from '../reglas/autos';
import { nombreAuto } from '../reglas/llaves';
import type { Foto } from '../reglas/mundo';
import type { FotoAutos } from '../reglas/sistemas/autos';
import { opciones, type QueAuto } from '../reglas/taller';
import type { Contexto, SucesoDeSistema, Vista } from './index';

/** Lo que se ofrece con la E y la T. Lo demás está en el panel (G). */
const A_PIE: QueAuto[] = ['abrir', 'forzar', 'palanca', 'alambre', 'romper', 'guantera'];
/** Al volante, con el motor apagado: lo que hace la E, si se puede. */
const PRIMERO: QueAuto[] = ['arrancar', 'puente', 'guantera', 'trabar'];
const SE_LEE = 11;   // a cuántos metros se reconoce al dueño de un auto

export class VistaAutos implements Vista {
  /** El auto en el que va de acompañante, o -1. */
  va = -1;
  pasajeros: ReadonlySet<string> = new Set();
  /** El auto que está a mano, según `Manejo`. */
  cerca = -1;
  private foto: Foto | null = null;
  private duenios: FotoAutos['d'] = [];
  private carteles = new Map<number, HTMLElement>();
  constructor(private c: Contexto) {}

  recibir(mio: unknown, f: Foto) {
    const { d = [], v = [] } = (mio ?? {}) as Partial<FotoAutos>;
    this.foto = f;
    this.duenios = d;
    if (v.length || this.pasajeros.size) this.pasajeros = new Set(v.map(([j]) => j));
    this.va = v.find(([j]) => j === this.c.partida?.yo)?.[1] ?? -1;
    const hay = new Set(d.map(([z]) => z));
    for (const [z, e] of this.carteles) if (!hay.has(z)) { e.remove(); this.carteles.delete(z); }
  }
  cuadro() {
    const a = this.va >= 0 ? this.c.autos.usados.get(this.va) : undefined;
    if (a) { this.c.yo.x = a.x; this.c.yo.z = a.z; }
    this.nombrarDuenios();
  }
  /** Un cartelito sobre el dueño de un auto, para no andar revisando a todos los zombis. */
  private nombrarDuenios() {
    if (!this.duenios.length) return;
    const { escena, horda, ciudad, yo } = this.c, vista = new Viewport(0, 0, innerWidth, innerHeight);
    for (const [z, auto] of this.duenios) {
      const q = horda.vivos.get(z), a = ciudad.autos[auto];
      let e = this.carteles.get(z);
      if (!q || !q.malla.isEnabled() || Math.hypot(q.x - yo.x, q.z - yo.z) > SE_LEE) { if (e) e.hidden = true; continue; }
      if (!e) {
        this.carteles.set(z, (e = document.createElement('div')));
        e.className = 'duenio';
        e.textContent = `Llaves del ${nombreAuto(a.modelo, a.color)}`;
        $('nombres').append(e);
      }
      const p = Vector3.Project(new Vector3(q.x, q.muerto ? 0.7 : 2.1, q.z), Matrix.IdentityReadOnly, escena.escena.getTransformMatrix(), vista);
      e.hidden = p.z <= 0 || p.z >= 1;
      e.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-50%, -100%)`;
    }
  }
  paso() { return this.va >= 0 ? 0 : 1; }

  acciones(): Accion[] {
    const f = this.foto, { c } = this;
    if (!f?.yo) return [];
    if (this.va >= 0) return this.deAcompanante(f);
    const l: Accion[] = [], adentro = c.auto >= 0, id = adentro ? c.auto : this.cerca;
    if (id >= 0) {
      const e = verAuto(f, c.ciudad, id);
      const hay = opciones(id, e, e.nafta, f.yo.mochila, f.yo.saber.niveles.mecanica, adentro).filter((o) => !o.falta && (adentro || A_PIE.includes(o.que) || (e.alarma && o.que === 'desconectar')));
      // adentro, la E arranca, y con el motor andando toca bocina
      const primera = !adentro ? 'desconectar' : e.prendido ? 'bocina' : PRIMERO.find((q) => hay.some((o) => o.que === q));
      hay.forEach((o, i) => l.push({
        id: `auto ${id} ${o.que}`, texto: o.nombre, icono: o.icono, d: o.que === primera ? 0.2 : 2.3 + i * 0.01, aparte: o.que !== primera,
        hacer: () => { c.orden({ o: 'auto', id, que: o.que }); c.sonido.revisar(); },
      }));
    }
    if (!adentro) for (const [auto, x, z, r, vel, quien] of f.autos) {
      if (!quien || Math.abs(vel) > 3 || Math.abs(x - c.yo.x) > 6 || Math.abs(z - c.yo.z) > 6) continue;
      const d = hastaElAuto({ x, z, r }, AUTOS[c.ciudad.autos[auto].modelo], c.yo.x, c.yo.z);
      if (d < 2.4) l.push({ id: `acompañar ${auto}`, texto: `Subir con ${f.jugadores.find((j) => j.id === quien)?.n ?? 'otro'}`, icono: 'auto', d, hacer: () => c.hacer('autos', 'acompanar', auto) });
    }
    return l;
  }
  private deAcompanante(f: Foto): Accion[] {
    const { c } = this, l: Accion[] = [{ id: 'bajarse', texto: 'Bajar del auto', icono: 'puerta', d: 1, hacer: () => c.orden({ o: 'bajar' }) }];
    if (!f.autos.find((a) => a[0] === this.va)?.[5]) l.push({ id: 'volante', texto: 'Pasarte al volante', icono: 'auto', d: 0.5, hacer: () => c.hacer('autos', 'pasar') });
    return l;
  }

  suceso(s: SucesoDeSistema) {
    const { sonido } = this.c, v = this.c.vol(s.x, s.z);
    if (s.que === 'arranca') sonido.arranque(v, s.v);
    else if (s.que === 'prende') sonido.prende(v);
    else if (s.que === 'apaga') sonido.apaga(v);
    else if (s.que === 'bocina') sonido.bocina(Math.min(1, v + 0.1));
    else if (s.que === 'chispa') sonido.chispa(v);
    else if (s.que === 'traba') sonido.traba(v);
  }
  terminar() {
    this.va = this.cerca = -1;
    this.foto = null;
    this.duenios = [];
    this.pasajeros = new Set();
    for (const e of this.carteles.values()) e.remove();
    this.carteles.clear();
  }
}
