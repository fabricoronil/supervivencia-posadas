/** La ciudad para las reglas: qué se puede pisar, qué tapa la vista y dónde hay algo para saquear. No dibuja nada. */
import { AUTOS, PINTURAS_POR_MODELO, type AutoEstacionado } from './autos';
import { crearAzar, entre } from './azar';
import { Paseos } from './lugares';
import { levantarVallas, sumarAberturas, type Valla } from './aberturas';
import { ABIERTA, CERRADA, dentroDe, hacerInteriores, type Escondite, type Interior, type Mueble, type Puerta, type Ventana } from './interiores';
import { aTierra, CORRIDO, esArriba } from './altura';
import { hacerPisos, type Escalera } from './pisos';

export interface MapaCrudo {
  limites: [number, number, number, number];
  rio: number[];
  calles: Calle[];
  edificios: Edificio[];
  verdes: { t: string; p: number[]; n?: string }[];
  lugares: { n: string; t: string; x: number; z: number }[];
  /** s: tiene semáforo · c: tiene sendas · b: calles que salen (rumbo x, rumbo z, ancho, nombre) */
  esquinas: { x: number; z: number; s: number; c: number; n: number; b: [number, number, number, string][] }[];
  /** x, z, alto en metros */
  arboles: [number, number, number][];
  paradas: [number, number][];
}
/** n nombre · t tipo · a ancho · p puntos · s pavimento · m mano única · k carriles */
export interface Calle { n: string; t: string; a: number; p: number[]; s: 'asfalto' | 'hormigon' | 'adoquin' | 'tierra'; m: number; k: number }
/** p contorno · h alto · n pisos · t tipo · e número para sortear detalles · s comercio · c color */
export interface Edificio { p: number[]; h: number; n: number; e: number; s?: string; c?: string; t: 'antigua' | 'casa' | 'local' | 'edificio' | 'publico' | 'galpon' | 'rosadita' | 'catedral' }
export interface Saqueable { id: number; tipo: string; x: number; z: number; /** adentro: de qué casa y de cuál de sus muebles */ casa?: number; mueble?: number }
export interface Adorno { t: 'auto' | 'arbol' | 'lapacho' | 'farol' | 'tacho' | 'banco' | 'barrera' | 'bolsa' | 'goma' | 'estatua' | 'palma' | 'semaforo' | 'poste' | 'bolardo' | 'cartel'; x: number; z: number; r: number; e: number }

export const PASO = 0.5;   // cada casillero mide medio metro
export const SOLIDO = 1, TAPA = 2, CALLE = 4, VERDE = 8, LLEGA = 16, PEATONAL = 32, DENTRO = 64, PUERTA = 128;   // LLEGA: se puede ir caminando desde la plaza
const DE_AUTOS = new Set(['primary', 'secondary', 'tertiary', 'residential']);

export class Ciudad {
  readonly x0: number; readonly z0: number; readonly x1: number; readonly z1: number;
  readonly ancho: number; readonly alto: number;
  readonly celdas: Uint8Array;
  readonly saqueables: Saqueable[] = [];
  readonly adornos: Adorno[] = [];
  /** Lo que hay en la plaza, la Costanera y las paradas (ver lugares.ts). */
  paseos!: Paseos;
  /** Casas y edificios a los que se puede entrar, y todas sus puertas (ver interiores.ts). */
  readonly interiores: Interior[] = [];
  readonly puertas: Puerta[] = [];
  /** Los pisos de arriba y las escaleras que llevan (ver pisos.ts). Los números siguen a los de `interiores`: buscarlos con `casa(id)`. */
  readonly altos: Interior[] = [];
  readonly escaleras: Escalera[] = [];
  /** Cuántas puertas y lugares para revisar hay sin contar los pisos de arriba, que van al final: con esos números se guardó antes de que existieran. */
  readonly deAbajo = { puertas: 0, saqueables: 0 };
  readonly ventanas: Ventana[] = [];
  /** Cercos bajos que se trepan (ver aberturas.ts). */
  readonly vallas: Valla[] = [];
  private estadosVentana: number[] = [];
  private ventanasMovidas_ = new Set<number>();
  private ventanasTapadas = new Set<number>();
  /** Muebles corridos contra una puerta: puerta → mueble y dónde estaba. */
  private trabas = new Map<number, { mueble: Mueble; i: number; antes: { x: number; z: number; r: number }; celdas: number[]; libres: number[] }>();
  private estados: number[] = [];
  private movidas = new Set<number>();
  private cercanas = new Map<string, { casas: Set<number>; puertas: number[]; ventanas: number[]; vallas: number[] }>();
  /** Autos que se pueden manejar. Los que tienen lona encima no están acá. */
  readonly autos: AutoEstacionado[] = [];
  /** Lo que ocupa cada auto en el piso, y dónde se revisa. */
  private lugarDeAuto: { celdas: number[]; saqueable: Saqueable | null; inicio: { x: number; z: number } | null; movido: boolean }[] = [];
  /** Tendidos entre postes: x, z de una punta y de la otra. */
  /** Plataforma redonda del monumento: centro, radio y punto de la orilla donde nace el puente. */
  readonly muelle = { x: 0, z: 0, r: 0, ox: 0, oz: 0 };
  readonly cables: [number, number, number, number][] = [];

  /** Con `deAPoco` queda sin armar: la arma `Ciudad.deAPoco`, que va soltando la pantalla mientras tanto. */
  constructor(readonly mapa: MapaCrudo, deAPoco = false) {
    [this.x0, this.z0, this.x1, this.z1] = mapa.limites;
    this.ancho = Math.ceil((this.x1 - this.x0) / PASO); this.alto = Math.ceil((this.z1 - this.z0) / PASO);
    this.celdas = new Uint8Array(this.ancho * this.alto * 2);   // la segunda mitad es la de los pisos de arriba
    if (!deAPoco) for (const _ of this.armar()) { /* de corrido */ }
  }
  /** Lo mismo que `new Ciudad(mapa)`, en partes. `paso` recibe cuánto va, de 0 a 1. */
  static async deAPoco(mapa: MapaCrudo, paso: (va: number) => Promise<void>) {
    const c = new Ciudad(mapa, true);
    for (const va of c.armar()) await paso(va);
    return c;
  }
  private *armar(): Generator<number> {
    const { mapa } = this;
    for (const v of mapa.verdes) this.pintar(v.p, VERDE);
    for (const c of mapa.calles) if (DE_AUTOS.has(c.t)) this.pintarCalle(c.p, c.a / 2, CALLE); else if (c.t === 'pedestrian') this.pintarCalle(c.p, c.a / 2, PEATONAL);
    this.pintar(mapa.rio, SOLIDO);
    for (const e of mapa.edificios) this.pintar(e.p, SOLIDO | TAPA);
    this.adornar();
    yield 0.1;
    this.marcarAlcanzable();
    for (const va of hacerInteriores(this)) yield 0.2 + 0.6 * va;
    sumarAberturas(this);
    levantarVallas(this);
    this.deAbajo.puertas = this.puertas.length;
    for (const va of hacerPisos(this)) yield 0.8 + 0.17 * va;   // al final: los números de puertas y ventanas de siempre no cambian
    this.ordenarInteriores();
    this.ubicarSaqueables();
    yield 1;
  }

  /** Lo que hay en un punto. Fuera del mapa todo es sólido. */
  en(x: number, z: number): number {
    if (esArriba(z)) return this.enAlto(x, z - CORRIDO);
    const i = Math.floor((x - this.x0) / PASO), j = Math.floor((z - this.z0) / PASO);
    if (i < 2 || j < 2 || i >= this.ancho - 2 || j >= this.alto - 2) return SOLIDO;
    return this.celdas[j * this.ancho + i];
  }
  /** Arriba solo existe lo que está adentro de una casa: el resto es aire, y no se pisa. */
  private enAlto(x: number, z: number): number {
    const i = Math.floor((x - this.x0) / PASO);
    const j = Math.floor((z - this.z0) / PASO);
    if (i < 2 || j < 2 || i >= this.ancho - 2 || j >= this.alto - 2) return SOLIDO;
    return this.celdas[(j + this.alto) * this.ancho + i] || SOLIDO;
  }
  /** El número de la celda de un punto, en su piso. */
  celda(x: number, z: number) { return (Math.floor((aTierra(z) - this.z0) / PASO) + (esArriba(z) ? this.alto : 0)) * this.ancho + Math.floor((x - this.x0) / PASO); }
  solido(x: number, z: number) { return (this.en(x, z) & SOLIDO) !== 0; }
  entra(x: number, z: number, radio = 0.32) {
    const d = radio * 0.7;
    return !(this.solido(x, z) || this.solido(x + radio, z) || this.solido(x - radio, z) || this.solido(x, z + radio) || this.solido(x, z - radio) ||
      this.solido(x + d, z + d) || this.solido(x - d, z + d) || this.solido(x + d, z - d) || this.solido(x - d, z - d));
  }
  /** Lo mismo que entra(), como si todas las puertas estuvieran abiertas: por ahí buscan camino los zombis. */
  entraria(x: number, z: number, radio = 0.32) {
    const d = radio * 0.7, no = (a: number, b: number) => (this.en(a, b) & (SOLIDO | PUERTA)) === SOLIDO;
    return !(no(x, z) || no(x + radio, z) || no(x - radio, z) || no(x, z + radio) || no(x, z - radio) || no(x + d, z + d) || no(x - d, z + d) || no(x + d, z - d) || no(x - d, z - d));
  }

  // ---------- casas y puertas
  /** Una casa o un piso de arriba, por su número. */
  casa(id: number): Interior { return this.interiores[id] ?? this.altos[id - this.interiores.length]; }
  /** La escalera que tiene una de sus puntas a menos de `radio`, en el piso en el que se está. */
  escaleraCerca(x: number, z: number, radio: number): Escalera | null {
    let mejor: Escalera | null = null;
    let d = radio;
    for (const c of this.interioresCerca(x, z, radio + 1)) {
      const e = c.escalera === undefined ? undefined : this.escaleras[c.escalera];
      if (!e) continue;
      const p = c.id === e.arriba ? e.cima : e.pie;
      const q = Math.hypot(p.x - x, p.z - z);
      if (q < d) { d = q; mejor = e; }
    }
    return mejor;
  }
  private ordenarInteriores() {
    const de = (x: number, z: number) => { const k = `${Math.floor(x / 20)},${Math.floor(z / 20)}`; let q = this.cercanas.get(k); if (!q) this.cercanas.set(k, (q = { casas: new Set(), puertas: [], ventanas: [], vallas: [] })); return q; };
    for (const c of [...this.interiores, ...this.altos]) {
      const { cx, cz, ux, uz, largo, ancho } = c.caja;
      for (let u = -largo / 2; ; u = Math.min(largo / 2, u + 5)) {
        for (let v = -ancho / 2; ; v = Math.min(ancho / 2, v + 5)) { de(cx + ux * u - uz * v, cz + uz * u + ux * v).casas.add(c.id); if (v >= ancho / 2) break; }
        if (u >= largo / 2) break;
      }
    }
    for (const p of this.puertas) { de(p.x, p.z).puertas.push(p.id); this.estados.push(ABIERTA); }
    for (const v of this.ventanas) { de(v.x, v.z).ventanas.push(v.id); this.estadosVentana.push(v.cerrada ? CERRADA : ABIERTA); }
    for (const v of this.vallas) de(v.x, v.z).vallas.push(v.id);
    this.reiniciarPuertas();
  }
  private *alrededor(x: number, z: number, radio: number) {
    for (let i = Math.floor((x - radio) / 20); i <= (x + radio) / 20; i++) for (let j = Math.floor((z - radio) / 20); j <= (z + radio) / 20; j++) { const q = this.cercanas.get(`${i},${j}`); if (q) yield q; }
  }
  /** En qué casa está ese punto, o null si está en la calle. */
  interiorEn(x: number, z: number): Interior | null {
    if (!(this.en(x, z) & DENTRO)) return null;
    for (const q of this.alrededor(x, z, 5)) for (const c of q.casas) if (dentroDe(this.casa(c).p, x, z)) return this.casa(c);
    return null;
  }
  interioresCerca(x: number, z: number, radio: number) {
    const l = new Set<Interior>();
    for (const q of this.alrededor(x, z, radio)) for (const c of q.casas) l.add(this.casa(c));
    return l;
  }
  /** Las casas de alrededor con sus pisos de arriba, se esté en el piso que se esté. */
  casasCerca(x: number, z: number, radio: number) {
    const l = this.interioresCerca(x, aTierra(z), radio);
    for (const c of [...l]) if (c.arriba !== undefined) l.add(this.casa(c.arriba));
    return l;
  }
  puertasCerca(x: number, z: number, radio: number) {
    const l: Puerta[] = [];
    for (const q of this.alrededor(x, z, radio)) for (const k of q.puertas) { const p = this.puertas[k]; if (Math.hypot(p.x - x, p.z - z) < radio) l.push(p); }
    return l;
  }
  /** La puerta que se puede abrir o cerrar desde un punto, si hay una más cerca que "radio". Las rotas ya no se usan. */
  puertaAMano(x: number, z: number, radio = 1.9): Puerta | null {
    let mejor: Puerta | null = null, d = radio;
    for (const p of this.puertasCerca(x, z, radio)) { const q = Math.hypot(p.x - x, p.z - z); if (q < d && this.estados[p.id] <= ABIERTA) { d = q; mejor = p; } }
    return mejor;
  }
  estadoPuerta(id: number) { return this.estados[id]; }
  ponerPuerta(id: number, estado: number) {
    const p = this.puertas[id];
    if (!p || this.estados[id] === estado) return;
    this.estados[id] = estado;
    if (estado === (p.cerrada ? CERRADA : ABIERTA)) this.movidas.delete(id); else this.movidas.add(id);
    for (const c of p.celdas) if (estado === CERRADA) this.celdas[c] |= SOLIDO | TAPA; else this.celdas[c] &= ~(SOLIDO | TAPA);
  }
  /** Las que no están como al empezar: con esto alcanza para que todas las pantallas vean lo mismo. */
  puertasMovidas(): [id: number, estado: number][] { return [...this.movidas].map((id) => [id, this.estados[id]]); }
  acomodarPuertas(l: [number, number][]) {
    const van = new Set(l.map(([id]) => id));
    for (const id of [...this.movidas]) if (!van.has(id)) this.ponerPuerta(id, this.puertas[id].cerrada ? CERRADA : ABIERTA);
    for (const [id, e] of l) this.ponerPuerta(id, e);
  }
  reiniciarPuertas() {
    this.acomodarTrabas([]);
    for (const p of this.puertas) this.ponerPuerta(p.id, p.cerrada ? CERRADA : ABIERTA);
    this.acomodarVentanas([], []);
  }

  // ---------- ventanas y vallas
  ventanasCerca(x: number, z: number, radio: number) {
    const l: Ventana[] = [];
    for (const q of this.alrededor(x, z, radio)) for (const k of q.ventanas) { const v = this.ventanas[k]; if (Math.hypot(v.x - x, v.z - z) < radio) l.push(v); }
    return l;
  }
  vallasCerca(x: number, z: number, radio: number) {
    const l: Valla[] = [];
    for (const q of this.alrededor(x, z, radio + 1.5)) for (const k of q.vallas) {
      const v = this.vallas[k], s = Math.max(-v.largo / 2, Math.min(v.largo / 2, (x - v.x) * v.ux + (z - v.z) * v.uz));
      if (Math.hypot(v.x + v.ux * s - x, v.z + v.uz * s - z) < radio) l.push(v);
    }
    return l;
  }
  /** seVe, pero para las manos: un vidrio cerrado deja ver y no deja tocar. */
  alcanza(ax: number, az: number, bx: number, bz: number) {
    if (!this.seVe(ax, az, bx, bz)) return false;
    return !this.ventanasCerca((ax + bx) / 2, (az + bz) / 2, 3).some((v) => {
      if (this.estadosVentana[v.id] !== CERRADA) return false;
      const a = (ax - v.x) * v.nx + (az - v.z) * v.nz, b = (bx - v.x) * v.nx + (bz - v.z) * v.nz;
      if (a * b >= 0) return false;
      const t = a / (a - b);
      return Math.abs((ax + (bx - ax) * t - v.x) * v.ux + (az + (bz - az) * t - v.z) * v.uz) < 1.1;
    });
  }
  estadoVentana(id: number) { return this.estadosVentana[id]; }
  /** Nunca se pasa caminando: abierta o rota, se trepa. */
  ponerVentana(id: number, estado: number) {
    const v = this.ventanas[id];
    if (!v) return;
    this.estadosVentana[id] = estado;
    if (estado === (v.cerrada ? CERRADA : ABIERTA)) this.ventanasMovidas_.delete(id); else this.ventanasMovidas_.add(id);
  }
  /** Con tablas no se ve de un lado al otro. */
  taparVentana(id: number, si: boolean) {
    if (!this.ventanas[id] || this.ventanasTapadas.has(id) === si) return;
    if (si) this.ventanasTapadas.add(id); else this.ventanasTapadas.delete(id);
    for (const c of this.ventanas[id].celdas) if (si) this.celdas[c] |= TAPA; else this.celdas[c] &= ~TAPA;
  }
  ventanaTapada(id: number) { return this.ventanasTapadas.has(id); }
  ventanasMovidas(): [id: number, estado: number][] { return [...this.ventanasMovidas_].map((id) => [id, this.estadosVentana[id]]); }
  acomodarVentanas(l: [number, number][], tapadas: number[]) {
    const van = new Set(l.map(([id]) => id)), tapa = new Set(tapadas);
    for (const id of [...this.ventanasMovidas_]) if (!van.has(id)) this.ponerVentana(id, this.ventanas[id].cerrada ? CERRADA : ABIERTA);
    for (const [id, e] of l) this.ponerVentana(id, e);
    for (const id of [...this.ventanasTapadas]) if (!tapa.has(id)) this.taparVentana(id, false);
    for (const id of tapadas) this.taparVentana(id, true);
  }
  // ---------- trabar una puerta con un mueble
  private celdasDeMueble(m: Mueble) {
    const l: number[] = [], s = Math.sin(m.r), c = Math.cos(m.r), R = Math.hypot(m.w, m.f) / 2;
    this.celdasDeCirculo(m.x, m.z, R + 0.3, (k) => {
      const i = k % this.ancho, x = this.x0 + (i + 0.5) * PASO - m.x, z = this.z0 + ((k - i) / this.ancho + 0.5) * PASO - m.z;
      if (Math.abs(x * c - z * s) < m.w / 2 && Math.abs(x * s + z * c) < m.f / 2 && (this.celdas[k] & (DENTRO | TAPA | PUERTA)) === DENTRO) l.push(k);
    });
    return l;
  }
  /** Corre el mueble `i` de la casa contra la puerta. Los demás muebles no se tocan. */
  trabarPuerta(id: number, i: number) {
    const p = this.puertas[id], mueble = p && this.casa(p.casa).muebles[i];
    if (!mueble || this.trabas.has(id) || [...this.trabas.values()].some((t) => t.mueble === mueble)) return false;
    const antes = { x: mueble.x, z: mueble.z, r: mueble.r }, libres = this.celdasDeMueble(mueble).filter((k) => this.celdas[k] & SOLIDO), o = mueble.f / 2 + (p.calle ? 0.3 : 0.2);
    for (const k of libres) this.celdas[k] = (this.celdas[k] & ~SOLIDO) | LLEGA;
    mueble.x = p.x - p.nx * o;
    mueble.z = p.z - p.nz * o;
    mueble.r = Math.atan2(-p.nx, -p.nz);
    const celdas = this.celdasDeMueble(mueble).filter((k) => !(this.celdas[k] & SOLIDO));
    for (const k of celdas) this.celdas[k] |= SOLIDO | PUERTA;   // para los zombis es parte de la puerta
    this.trabas.set(id, { mueble, i, antes, celdas, libres });
    return true;
  }
  destrabarPuerta(id: number) {
    const t = this.trabas.get(id);
    if (!t) return;
    for (const k of t.celdas) this.celdas[k] &= ~(SOLIDO | PUERTA);
    for (const k of t.libres) this.celdas[k] |= SOLIDO;
    Object.assign(t.mueble, t.antes);
    this.trabas.delete(id);
  }
  puertaTrabada(id: number) { return this.trabas.has(id); }
  puertasTrabadas(): [puerta: number, mueble: number][] { return [...this.trabas].map(([id, t]) => [id, t.i]); }
  /** Devuelve las casas donde se corrió algo, para volver a dibujarlas. */
  acomodarTrabas(l: [number, number][]) {
    const casas = new Set<number>(), van = new Map(l);
    for (const [id, t] of [...this.trabas]) if (van.get(id) !== t.i) { this.destrabarPuerta(id); casas.add(this.puertas[id].casa); }
    for (const [id, i] of l) if (!this.trabas.has(id) && this.trabarPuerta(id, i)) casas.add(this.puertas[id].casa);
    return casas;
  }

  /** Mueve algo resbalando contra las paredes. */
  mover(p: { x: number; z: number }, dx: number, dz: number, radio = 0.32) {
    const pasos = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.25));
    for (let i = 0; i < pasos; i++) {
      if (this.entra(p.x + dx / pasos, p.z, radio)) p.x += dx / pasos;
      if (this.entra(p.x, p.z + dz / pasos, radio)) p.z += dz / pasos;
    }
  }
  /** ¿Se ve de un punto al otro sin un edificio en el medio? */
  seVe(ax: number, az: number, bx: number, bz: number, mascara = TAPA) {
    if (esArriba(az) !== esArriba(bz)) return false;
    const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / 0.3);   // las paredes de adentro son finas
    for (let i = 1; i < n; i++) if (this.en(ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n) & mascara) return false;
    return true;
  }
  /** El lugar libre más cercano (para que nada quede adentro de una pared). */
  libreCerca(x: number, z: number, radio = 0.45): { x: number; z: number } {
    const dentro = this.en(x, z) & DENTRO;   // si el lugar está en la calle, no se busca adentro de una casa (ni al revés)
    for (let r = 0; r < 60; r += 0.5) {
      const n = Math.max(1, Math.ceil(r * 5));
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
        const q = this.en(px, pz); if (q & LLEGA && (q & DENTRO) === dentro && this.entra(px, pz, radio)) return { x: px, z: pz };
      }
    }
    return { x, z };
  }
  lugar(nombre: string) {
    const l = this.mapa.lugares.find((q) => q.n === nombre);
    if (!l) throw new Error(`No está en el mapa: ${nombre}`);
    return this.libreCerca(l.x, l.z);
  }

  /** Recorre la ciudad desde la plaza, así nada importante queda en un patio cerrado. */
  private marcarAlcanzable() {
    let ci = Math.floor(-this.x0 / PASO), cj = Math.floor(-this.z0 / PASO);
    const libre = (i: number, j: number) => this.entra(this.x0 + (i + 0.5) * PASO, this.z0 + (j + 0.5) * PASO);
    while (!libre(ci, cj)) ci++;
    const cola = new Int32Array(this.ancho * this.alto); let ini = 0, fin = 0;
    cola[fin++] = cj * this.ancho + ci; this.celdas[cola[0]] |= LLEGA;
    while (ini < fin) {
      const c = cola[ini++], i = c % this.ancho, j = (c - i) / this.ancho;
      for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) {
        const k = b * this.ancho + a;
        if (a < 2 || b < 2 || a >= this.ancho - 2 || b >= this.alto - 2 || this.celdas[k] & (LLEGA | SOLIDO) || !libre(a, b)) continue;
        this.celdas[k] |= LLEGA; cola[fin++] = k;
      }
    }
  }

  // ---------- autos que se mueven
  private ocuparConAuto(x: number, z: number, r: number) {
    const nuevas: number[] = [];
    for (const k of [-1.2, 0, 1.2]) this.marcarCirculo(x + Math.sin(r) * k, z + Math.cos(r) * k, 0.95, SOLIDO, nuevas);
    return nuevas;
  }
  private sumarAuto(x: number, z: number, r: number, e: number, celdas: number[]) {
    const n = Math.floor(e * 100000), id = this.autos.length;
    this.autos.push({ id, modelo: n % AUTOS.length, color: Math.floor(n / 7) % PINTURAS_POR_MODELO, x, z, r, nafta: 20 + (Math.floor(n / 31) % 56) });
    this.lugarDeAuto.push({ celdas, saqueable: null, inicio: null, movido: false });
  }
  /** Saca del piso un auto que arranca: donde estaba ya se puede pasar. */
  sacarAuto(id: number) {
    const l = this.lugarDeAuto[id];
    if (!l) return;
    for (const k of l.celdas) this.celdas[k] = (this.celdas[k] & ~SOLIDO) | LLEGA;
    l.celdas = [];
    l.movido = true;
    if (l.saqueable) l.saqueable.x = l.saqueable.z = 1e9;   // andando no se revisa
  }
  /** Lo deja estacionado: vuelve a tapar el paso y se puede revisar ahí. */
  dejarAuto(id: number, x: number, z: number, r: number) {
    const l = this.lugarDeAuto[id];
    if (!l) return;
    this.sacarAuto(id);
    l.celdas = this.ocuparConAuto(x, z, r);
    if (l.saqueable) Object.assign(l.saqueable, this.libreCerca(x, z));
  }
  /** Todos los autos a su lugar del principio, para empezar otra partida. */
  reponerAutos() {
    this.lugarDeAuto.forEach((l, id) => { if (l.movido) this.sacarAuto(id); });
    this.lugarDeAuto.forEach((l, id) => {
      if (!l.movido) return;
      const a = this.autos[id];
      l.celdas = this.ocuparConAuto(a.x, a.z, a.r);
      l.movido = false;
      if (l.saqueable && l.inicio) Object.assign(l.saqueable, l.inicio);
    });
  }

  // ---------- árboles que se talan
  readonly talados = new Set<number>();
  /** Saca (o vuelve a poner) el árbol `id` de `adornos`: donde estaba el tronco ya se puede pasar. */
  talar(id: number, cae: boolean) {
    const a = this.adornos[id];
    if (!a || this.talados.has(id) === cae) return;
    if (cae) this.talados.add(id); else this.talados.delete(id);
    this.marcarCirculo(a.x, a.z, a.t === 'palma' ? 0.35 : 0.4, cae ? 0 : SOLIDO);
  }
  /** Todos los árboles en pie, para empezar otra partida. */
  reponerArboles() { for (const id of [...this.talados]) this.talar(id, false); }

  celdasDeCirculo(x: number, z: number, r: number, f: (celda: number) => void) {
    for (let j = Math.floor((z - r - this.z0) / PASO); j <= (z + r - this.z0) / PASO; j++)
      for (let i = Math.floor((x - r - this.x0) / PASO); i <= (x + r - this.x0) / PASO; i++)
        if (i >= 0 && j >= 0 && i < this.ancho && j < this.alto && Math.hypot((i + 0.5) * PASO + this.x0 - x, (j + 0.5) * PASO + this.z0 - z) <= r) f(j * this.ancho + i);
  }
  private marcarCirculo(x: number, z: number, r: number, v: number, nuevas?: number[]) {
    for (let j = Math.floor((z - r - this.z0) / PASO); j <= (z + r - this.z0) / PASO; j++)
      for (let i = Math.floor((x - r - this.x0) / PASO); i <= (x + r - this.x0) / PASO; i++)
        if (i >= 0 && j >= 0 && i < this.ancho && j < this.alto && Math.hypot((i + 0.5) * PASO + this.x0 - x, (j + 0.5) * PASO + this.z0 - z) <= r) { const c = j * this.ancho + i; if (nuevas && !(this.celdas[c] & v)) nuevas.push(c); if (v) this.celdas[c] |= v; else this.celdas[c] &= ~SOLIDO; }   // v = 0: despeja
  }
  private pintarCalle(p: number[], medio: number, v: number) {
    for (let k = 0; k + 3 < p.length; k += 2) {
      const [ax, az, bx, bz] = p.slice(k, k + 4), l = Math.hypot(bx - ax, bz - az) || 1;
      const nx = (-(bz - az) / l) * medio, nz = ((bx - ax) / l) * medio;
      this.pintar([ax + nx, az + nz, bx + nx, bz + nz, bx - nx, bz - nz, ax - nx, az - nz], v);
    }
  }
  private pintar(p: number[], v: number) {
    let zMin = Infinity, zMax = -Infinity;
    for (let i = 1; i < p.length; i += 2) { zMin = Math.min(zMin, p[i]); zMax = Math.max(zMax, p[i]); }
    const j0 = Math.max(0, Math.floor((zMin - this.z0) / PASO)), j1 = Math.min(this.alto - 1, Math.ceil((zMax - this.z0) / PASO));
    for (let j = j0; j <= j1; j++) {
      const z = this.z0 + (j + 0.5) * PASO, cruces: number[] = [];
      for (let i = 0; i < p.length; i += 2) {
        const ax = p[i], az = p[i + 1], bx = p[(i + 2) % p.length], bz = p[(i + 3) % p.length];
        if (az > z !== bz > z) cruces.push(ax + ((z - az) / (bz - az)) * (bx - ax));
      }
      cruces.sort((a, b) => a - b);
      for (let c = 0; c + 1 < cruces.length; c += 2) {
        const i0 = Math.max(0, Math.round((cruces[c] - this.x0) / PASO)), i1 = Math.min(this.ancho, Math.round((cruces[c + 1] - this.x0) / PASO));
        for (let i = i0; i < i1; i++) this.celdas[j * this.ancho + i] |= v;
      }
    }
  }

  /** La plataforma del monumento a Andresito está sobre el río: se abre el paso por un puente hasta la orilla. */
  private hacerMuelle() {
    const a = this.mapa.lugares.find((l) => l.n === 'Monumento Andrés Guacurarí'); if (!a) return;
    const { x, z } = a, r = 13.5, m = this.muelle; Object.assign(m, { x, z, r });
    busca: for (let d = r + 3; d < 90; d += 0.5) for (let k = 0; k < 120; k++) {
      const px = x + Math.cos(k / 19.1) * d, pz = z + Math.sin(k / 19.1) * d; if (this.entra(px, pz, 2)) { m.ox = px; m.oz = pz; break busca; }
    }
    const largo = Math.hypot(m.ox - x, m.oz - z); for (let d = 0; d <= largo; d += 0.4) this.marcarCirculo(x + ((m.ox - x) * d) / largo, z + ((m.oz - z) * d) / largo, 1.9, 0);
    this.marcarCirculo(x, z, r - 0.2, 0); this.marcarCirculo(x, z, 5.7, SOLIDO);
    this.adornos.push({ t: 'estatua', x, z, r: Math.atan2(m.ox - x, m.oz - z), e: 0 });
  }
  private adornar() {
    this.hacerMuelle();
    this.paseos = new Paseos(this, (x, z) => (this.en(x, z) & CALLE) !== 0, (x, z, radio) => this.marcarCirculo(x, z, radio, SOLIDO));
    const r = crearAzar(1870);   // año de la fundación de Posadas: la ciudad sale siempre igual
    const poner = (t: Adorno['t'], x: number, z: number, rumbo: number, radio: number, e = r()) => {
      if (!this.entra(x, z, radio + 0.3)) return false;
      if (t !== 'auto' && !this.paseos.libre(x, z)) return false;
      this.adornos.push({ t, x, z, r: rumbo, e });
      if (radio > 0) {
        if (t === 'auto') {
          const celdas = this.ocuparConAuto(x, z, rumbo);
          if (e >= 0.18) this.sumarAuto(x, z, rumbo, e, celdas);
        }
        else if (t === 'barrera') for (const k of [-0.5, 0, 0.5]) this.marcarCirculo(x + Math.cos(rumbo) * k, z - Math.sin(rumbo) * k, 0.4, SOLIDO);
        else this.marcarCirculo(x, z, radio, SOLIDO);
      }
      return true;
    };
    this.equipar(poner);
    for (const c of this.mapa.calles) {
      if (!DE_AUTOS.has(c.t)) continue;
      let resto = entre(r, 5, 20);
      for (let k = 0; k + 3 < c.p.length; k += 2) {
        const [ax, az, bx, bz] = c.p.slice(k, k + 4), l = Math.hypot(bx - ax, bz - az); if (l < 0.5) continue;
        const ux = (bx - ax) / l, uz = (bz - az) / l, rumbo = Math.atan2(ux, uz);
        for (; resto < l; resto += entre(r, 7, 13)) {
          const px = ax + ux * resto, pz = az + uz * resto, lado = r() < 0.5 ? 1 : -1, q = r();
          const al = (d: number): [number, number] => [px - uz * d * lado, pz + ux * d * lado];
          const cordon = c.a / 2 + 1.1;
          if (q < 0.2) poner('auto', ...al(c.a / 2 - entre(r, 1.2, 2.6)), rumbo + entre(r, -0.35, 0.35) + (r() < 0.12 ? 1.2 : 0) + (r() < 0.5 ? Math.PI : 0), 1.2);
          else if (q < 0.27) { const [x, z] = al(cordon); if (!(this.en(x, z) & CALLE)) poner(r() < 0.3 ? 'lapacho' : 'arbol', x, z, r() * 6.28, 0.4, r() * 0.4); }
          else if (q < 0.4) { const [x, z] = al(cordon); if (!(this.en(x, z) & CALLE)) poner('farol', x, z, Math.atan2(uz * lado, -ux * lado), 0.25); }
          else if (q < 0.47) { const [x, z] = al(cordon + 0.4); if (!(this.en(x, z) & CALLE)) poner('tacho', x, z, r() * 6.28, 0.4); }
          else if (q < 0.53) poner('bolsa', ...al(cordon), r() * 6.28, 0);
          else if (q < 0.55) poner('barrera', ...al(entre(r, 0, 2)), rumbo + entre(r, -0.4, 0.4), 0.6);
          else if (q < 0.58) poner('goma', ...al(entre(r, 1, 4)), r() * 6.28, 0);
        }
        resto -= l;
      }
    }
    for (const v of this.mapa.verdes) {
      if (v.t !== 'pasto') continue;
      let xa = Infinity, xb = -Infinity, za = Infinity, zb = -Infinity;
      for (let i = 0; i < v.p.length; i += 2) { xa = Math.min(xa, v.p[i]); xb = Math.max(xb, v.p[i]); za = Math.min(za, v.p[i + 1]); zb = Math.max(zb, v.p[i + 1]); }
      const n = Math.min(190, ((xb - xa) * (zb - za)) / 48);
      for (let i = 0; i < n; i++) {
        const x = entre(r, xa, xb), z = entre(r, za, zb), q = r();
        if (!(this.en(x, z) & VERDE) || this.en(x, z) & CALLE) continue;
        if (q < 0.22) poner(r() < 0.4 ? 'lapacho' : 'arbol', x, z, r() * 6.28, 0.4);
        else if (q < 0.3) poner('palma', x, z, r() * 6.28, 0.35);
        else if (q < 0.7) continue;
        else if (q < 0.92) poner('banco', x, z, r() * 6.28, 0.5);
        else poner('farol', x, z, r() * 6.28, 0.25);
      }
    }
  }
  /** Lo que está donde está en la ciudad de verdad: semáforos, carteles, árboles, postes y bolardos. */
  private equipar(poner: (t: Adorno['t'], x: number, z: number, rumbo: number, radio: number, e?: number) => boolean) {
    const G = 32, grilla = new Map<string, [number, number][]>(), puestos = { push: ([x, z, t]: [number, number, string]) => { const k = `${t} ${Math.floor(x / G)} ${Math.floor(z / G)}`; (grilla.get(k) ?? grilla.set(k, []).get(k)!).push([x, z]); } };
    const lejosDe = (t: string, x: number, z: number, d: number) => { for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) if (grilla.get(`${t} ${Math.floor(x / G) + i} ${Math.floor(z / G) + j}`)?.some((q) => Math.hypot(q[0] - x, q[1] - z) < d)) return false; return true; };
    const vereda = (x: number, z: number) => !(this.en(x, z) & CALLE);
    this.mapa.esquinas.forEach((q, i) => {
      const medio = Math.max(...q.b.map((b) => b[2])) / 2;
      for (const [ux, uz, ancho] of q.b) for (const lado of [1, -1]) {
        const d = medio + 0.9, l = ancho / 2 + 0.8, x = q.x + ux * d + uz * l * lado, z = q.z + uz * d - ux * l * lado;
        if (!vereda(x, z)) continue;
        // el semáforo mira a los que llegan por esa calle; el cartel va en la esquina de enfrente
        if (q.s && lado === 1 && lejosDe('semaforo', x, z, 6) && poner('semaforo', x, z, Math.atan2(ux, uz), 0.15)) puestos.push([x, z, 'semaforo']);
        else if (q.n > 1 && lado === -1 && lejosDe('cartel', x, z, 26) && poner('cartel', x, z, 0, 0.1, i)) puestos.push([x, z, 'cartel']);
      }
    });
    for (const [n, c] of this.mapa.calles.entries()) {
      if (!DE_AUTOS.has(c.t) || c.t === 'service') continue;
      let resto = 9, sigue = 6; const lado = n % 2 ? 1 : -1; let antes: [number, number] | null = null;
      for (let k = 0; k + 3 < c.p.length; k += 2) {
        const [ax, az, bx, bz] = c.p.slice(k, k + 4), l = Math.hypot(bx - ax, bz - az); if (l < 0.5) continue;
        const ux = (bx - ax) / l, uz = (bz - az) / l, o = c.a / 2 + 0.75;
        if (c.s !== 'adoquin') for (; resto < l; resto += 31) {
          for (const corre of [0, 2, -2, 4]) { const s = resto + corre, x = ax + ux * s - uz * o * lado, z = az + uz * s + ux * o * lado; if (!vereda(x, z) || !lejosDe('poste', x, z, 14) || !poner('poste', x, z, Math.atan2(ux, uz), 0.2)) continue; puestos.push([x, z, 'poste']); if (antes && Math.hypot(antes[0] - x, antes[1] - z) < 48) this.cables.push([antes[0], antes[1], x, z]); antes = [x, z]; break; }
        } else for (; sigue < l - 5; sigue += 2.4) for (const h of [1, -1]) { const x = ax + ux * sigue - uz * (c.a / 2 + 0.4) * h, z = az + uz * sigue + ux * (c.a / 2 + 0.4) * h; if (vereda(x, z)) poner('bolardo', x, z, 0, 0.1); }
        resto -= l; sigue = 6;
      }
    }
    const bolivar = this.mapa.calles.filter((c) => c.s === 'adoquin');
    const cercaDe = (x: number, z: number) => bolivar.some((c) => { for (let k = 0; k + 3 < c.p.length; k += 2) { const [ax, az, bx, bz] = c.p.slice(k, k + 4), dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); if (Math.hypot(ax + dx * t - x, az + dz * t - z) < 11) return true; } return false; });
    const azar = crearAzar(3300);   // el código postal
    for (const c of bolivar) for (let k = 0; k + 3 < c.p.length; k += 2) { const [ax, az, bx, bz] = c.p.slice(k, k + 4), l = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / l, uz = (bz - az) / l; for (let s = 9; s < l - 7; s += 13) for (const h of [1, -1]) { const x = ax + ux * s - uz * (c.a / 2 + 1.6) * h, z = az + uz * s + ux * (c.a / 2 + 1.6) * h; if (vereda(x, z)) poner('palma', x, z, azar() * 6.28, 0.35); } }
    for (const [x0, z0, alto] of this.mapa.arboles) {
      // el satélite ve la copa: si cae sobre la calle, el tronco está en la vereda más cercana
      let x = x0, z = z0, va = vereda(x, z) && this.entra(x, z, 0.7);
      for (let d = 1; d < 6 && !va; d++) for (let k = 0; k < 8 && !va; k++) { x = x0 + Math.cos(k * 0.785) * d; z = z0 + Math.sin(k * 0.785) * d; va = vereda(x, z) && this.entra(x, z, 0.7); }
      if (!va || !lejosDe('arbol', x, z, 3.4)) continue;
      const q = azar(), t = cercaDe(x, z) && q < 0.6 ? 'palma' : q < 0.1 ? 'palma' : q < 0.24 ? 'lapacho' : 'arbol';
      if (poner(t, x, z, azar() * 6.28, t === 'palma' ? 0.35 : 0.4, Math.min(1, (alto - 3) / 13))) puestos.push([x, z, 'arbol']);
    }
  }
  private ubicarSaqueables() {
    const usados = new Set<string>();
    const sumar = (tipo: string, x: number, z: number) => {
      const p = this.libreCerca(x, z), c = `${Math.round(p.x / 3)},${Math.round(p.z / 3)}`;
      if (usados.has(c)) return null; usados.add(c);
      const s: Saqueable = { id: this.saqueables.length, tipo, x: p.x, z: p.z };
      this.saqueables.push(s); return s;
    };
    const adentro = (tipo: string, p: Escondite) => this.saqueables.push({ id: this.saqueables.length, tipo, x: p.x, z: p.z, casa: p.casa, mueble: p.mueble });
    // los comercios a los que se puede entrar tienen lo suyo adentro, en el mostrador o en los estantes
    const huecos = new Map(this.interiores.map((c) => [c.id, c.escondites.filter((q) => !q.tipo)]));
    for (const l of this.mapa.lugares) {
      if (l.t === 'referencia') continue;
      const casa = this.interiorEn(l.x, l.z), q = casa && huecos.get(casa.id)?.shift();
      if (q) adentro(l.t, q); else sumar(l.t, l.x, l.z);
    }
    let auto = 0;
    for (const a of this.adornos) if (a.t === 'auto' || a.t === 'tacho') {
      const s = sumar(a.t, a.x, a.z);
      if (a.t !== 'auto' || a.e < 0.18) continue;
      const l = this.lugarDeAuto[auto++];
      l.saqueable = s;
      l.inicio = s && { x: s.x, z: s.z };
    }
    for (const c of this.interiores) for (const q of c.escondites) if (q.tipo) adentro(q.tipo, q);
    this.deAbajo.saqueables = this.saqueables.length;
    for (const c of this.altos) for (const q of c.escondites) if (q.tipo) adentro(q.tipo, q);
  }
}
