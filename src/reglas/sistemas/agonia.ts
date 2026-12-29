/**
 * Estar mal, y no morirse de una. Con la vida en cero se cae al piso y empieza la agonía: queda un rato para vendarse
 * o para que un compañero lo levante. También los quejidos, la tos y el jadeo, que los zombis oyen.
 */
import type { Jugador, Mundo } from '../mundo';
import { cuantas, objeto, type IdObjeto } from '../objetos';
import type { Zona } from '../ropa';
import type { Pedido, Sistema } from './index';

/** Cuánto dura, y cuánto si lo que mata es la infección (esa no tiene vuelta). */
export const AGONIA = 40, AGONIA_INFECTADO = 25;
export const VENDARSE = 3, AYUDAR = 5, AYUDA_A = 2.2;
const POR_MORDIDA = 6, QUEJIDO = 8;
const NOMBRE_AYUDA = 'Ayudar a ';

export interface FotoAgonia {
  /** Los que están mal: cómo caminan y dónde se agarran. `queda` es la agonía que falta, en segundos, o -1. */
  mal: [quien: string, cojo: number, zona: Zona | '', queda: number][];
}

export class Agonia implements Sistema {
  private quejido = new Map<string, number>();
  constructor(private m: Mundo) {}

  /** El mundo quiere que muera: primero agoniza. Devuelve false cuando ya le toca. */
  entra(j: Jugador) {
    if (j.agonia !== undefined) return j.agonia > 0;
    const infectado = j.salud.fiebre >= 100;
    this.m.bajar(j);
    for (const s of ['vida', 'armas', 'cuerpos'] as const) this.m.sistemas[s].cae(j);   // ni duerme, ni recarga, ni arrastra nada
    j.agonia = infectado ? AGONIA_INFECTADO : AGONIA;
    j.vida = 0;
    j.saqueo = j.tarea = null;
    j.abierto = -1;
    this.m.suceder({ s: 'sis', de: 'agonia', que: 'cae', x: j.x, z: j.z, quien: j.id });
    this.m.avisar(j, infectado ? 'La infección te venció: ya no hay vuelta' : this.venda(j) ? 'Caíste. Vendate rápido o te morís' : 'Caíste y no tenés vendas: arrastrate y pedí ayuda', 'mal');
    for (const q of this.m.jugadores.values()) if (q !== j && !q.muerto) this.m.avisar(q, `${j.nombre} cayó: ${infectado ? 'la infección lo está matando' : 'ayudalo antes de que se muera'}`, 'mal');
    return true;
  }
  /** Lo único que se puede pedir desde el piso. */
  deja(q: { o: string; s?: string; que?: string }) { return ['usar', 'cerrar', 'soltarSaqueo'].includes(q.o) || (q.o === 'rapido' && q.que === 'cura'); }
  private venda(j: Jugador): IdObjeto | undefined { return (['venda', 'trapo', 'botiquin'] as IdObjeto[]).find((o) => cuantas(j.mochila, o)); }
  /** Usó algo estando en el piso. Vendarse tarda; con lo demás no se salva nadie. */
  usa(j: Jugador, i: number) {
    const o = j.mochila[i]?.o;
    if (j.agonia === undefined || !o) return false;
    if (!objeto(o).venda) { this.m.avisar(j, 'Con eso no te salvás: necesitás una venda, un trapo o un botiquín', 'mal'); return true; }
    if (j.salud.fiebre >= 100) { this.m.avisar(j, 'Contra la infección no hay nada que hacer', 'mal'); return true; }
    if (j.tarea) return true;
    this.m.hacer(j, 'Vendarte como podés', VENDARSE, () => {
      if (j.agonia === undefined || !cuantas(j.mochila, o)) return;
      this.m.gastar(j, o);
      this.salvar(j, o === 'botiquin' ? 45 : o === 'venda' ? 18 : 12);
    });
    return true;
  }
  private salvar(j: Jugador, vida: number) {
    j.agonia = undefined;
    j.vida = vida;
    j.sangra = false;
    j.gracia = 2;
    j.aguante = Math.max(j.aguante, 25);
    this.m.suceder({ s: 'sis', de: 'agonia', que: 'salvado', x: j.x, z: j.z, quien: j.id });
    this.m.avisar(j, 'Zafaste, pero quedaste muy débil: curate y comé algo', 'bien');
  }
  private caidoCerca(j: Jugador) {
    let mejor: Jugador | undefined, dm = AYUDA_A + 0.4;
    for (const q of this.m.jugadores.values()) {
      const d = Math.hypot(q.x - j.x, q.z - j.z);
      if (q !== j && !q.muerto && q.agonia !== undefined && d < dm && this.m.ciudad.seVe(j.x, j.z, q.x, q.z)) { mejor = q; dm = d; }
    }
    return mejor;
  }
  private ayudan = new Map<string, Jugador>();
  hacer(j: Jugador, q: Pedido) {
    if (q.que !== 'ayudar' || j.auto >= 0 || j.agonia !== undefined) return;
    const caido = this.caidoCerca(j);
    if (!caido) return;
    if (caido.salud.fiebre >= 100) { this.m.avisar(j, `A ${caido.nombre} lo mató la infección: no hay nada que hacer`, 'mal'); return; }
    this.m.sistemas.cuerpos.soltar(j);
    this.m.hacer(j, NOMBRE_AYUDA + caido.nombre, AYUDAR, () => {
      this.ayudan.delete(j.id);
      if (caido.agonia === undefined || caido.muerto || Math.hypot(caido.x - j.x, caido.z - j.z) > AYUDA_A + 1.2) return;
      const o = this.venda(j);
      if (o) this.m.gastar(j, o);
      this.salvar(caido, o ? 30 : 12);
      this.m.avisar(j, `Levantaste a ${caido.nombre}`, 'bien');
    });
    this.ayudan.set(j.id, caido);
  }

  paso(dt: number) {
    for (const [id] of this.ayudan) if (!this.m.jugadores.get(id)?.tarea?.nombre.startsWith(NOMBRE_AYUDA)) this.ayudan.delete(id);
    for (const j of [...this.m.jugadores.values()]) {
      if (j.muerto) continue;
      if (j.agonia !== undefined) this.agonizar(j, dt);
      if (!j.muerto) this.quejarse(j, dt);
    }
  }
  private agonizar(j: Jugador, dt: number) {
    if (j.vida < -1) j.agonia! -= POR_MORDIDA;   // lo siguen mordiendo
    j.vida = 0;
    j.aguante = Math.min(j.aguante, 2);
    if (![...this.ayudan.values()].includes(j)) j.agonia! -= dt;   // mientras lo atienden, aguanta
    if (j.agonia! <= 0) { j.agonia = 0; this.m.caer(j); }
  }
  /** Cada cuánto y cómo se queja: cuanto peor está, más seguido. */
  private quejarse(j: Jugador, dt: number) {
    const que = j.agonia !== undefined ? 'queja' : j.salud.fiebre >= 35 && this.m.azar() < 0.6 ? 'tos' : j.vida < 40 || j.sangra ? 'queja' : j.aguante < 12 ? 'jadeo' : '';
    let falta = (this.quejido.get(j.id) ?? 4) - dt;
    if (que === 'jadeo') falta = Math.min(falta, 1);
    if (falta > 0 || !que) { this.quejido.set(j.id, Math.max(falta, que ? 0 : 2)); return; }
    const peor = Math.max(1 - j.vida / 60, j.salud.fiebre / 130, 0);
    this.quejido.set(j.id, que === 'jadeo' ? 2.6 + this.m.azar() : (15 - 9 * peor) * (0.6 + this.m.azar() * 0.8));
    this.m.suceder({ s: 'sis', de: 'agonia', que, x: Math.round(j.x * 10) / 10, z: Math.round(j.z * 10) / 10, quien: j.id, v: Math.round(peor * 10) / 10 });
    this.m.ruido(j.x, j.z, que === 'jadeo' ? 5 : QUEJIDO);
  }
  seVa(j: Jugador) { this.quejido.delete(j.id); this.ayudan.delete(j.id); }
  cae(j: Jugador) { this.seVa(j); }

  foto(): FotoAgonia {
    const mal: FotoAgonia['mal'] = [];
    for (const j of this.m.jugadores.values()) {
      if (j.muerto) continue;
      const pierna = j.salud.heridas.some((h) => h.zona === 'piernas' || h.zona === 'pies'), cojo = j.vida < 25 ? 2 : j.vida < 45 || pierna ? 1 : 0;
      const zona = j.salud.heridas.at(-1)?.zona ?? (j.sangra || j.vida < 45 ? 'torso' : ''), queda = j.agonia === undefined ? -1 : Math.ceil(j.agonia);
      if (cojo || zona || queda >= 0) mal.push([j.id, cojo, zona, queda]);
    }
    return { mal };
  }
  /** Cerrar el juego no salva a nadie: al volver sigue agonizando con lo que le quedaba. */
  guardar() { return [...this.m.jugadores.values()][0]?.agonia ?? null; }
  restaurar(g: unknown) {
    const j = [...this.m.jugadores.values()][0];
    if (j && typeof g === 'number' && g > 0) j.agonia = Math.min(AGONIA, g);
  }
}
