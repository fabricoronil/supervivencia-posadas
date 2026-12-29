/**
 * El segundo piso de las casas que en el mapa tienen dos o más, y la escalera para subir. La planta baja ya está hecha
 * (interiores.ts): acá se le busca lugar a la escalera, sacando algún mueble si hace falta, y se arma el piso de arriba
 * con el mismo contorno. Dónde queda ese piso en el mapa y a qué altura se dibuja está en altura.ts.
 */
import { ALTO_PISO, CORRIDO } from './altura';
import { crearAzar, type Azar } from './azar';
import { azarDe, historiaEn, type Historia } from './historias';
import { DENTRO, LLEGA, PASO, PUERTA, SOLIDO, TAPA, type Ciudad, type Edificio } from './ciudad';
import { adentro, afuera, alBorde, amueblar, contiene, dentroDe, enTabique, enVanoDe, mide, MURO, Plano, recortar, type Caja, type Clase, type Escondite, type Interior, type Lote, type Mueble, type Puerta, type Puesto, type Uso } from './interiores';

/** `pie` es donde se para uno para subir, y `cima` donde aparece arriba (y se para para bajar). */
export interface Escalera {
  id: number;
  /** Números de casa: la planta baja y el piso de arriba. */
  abajo: number; arriba: number;
  pie: { x: number; z: number }; cima: { x: number; z: number };
  /** El medio del tramo, en la planta baja, y hacia dónde sube. */
  x: number; z: number; r: number;
  ancho: number; largo: number;
}

const ANCHO = 1, LARGOS = [3.1, 2.7];
const PARADO = 0.6;       // de la punta de la escalera a donde se para uno
const CORRE = 0.5;
const DESPEJADO = 0.95;   // aire delante de una puerta
const PIEZA = 17;         // metros cuadrados: más grande, se parte en dos (en una casa enorme, los cuartos son más grandes)
const DE_CASA = new Set<Clase>(['casa', 'comercio', 'bar']);   // arriba del negocio se vive

function lleva(e: Edificio, c: Interior) {
  if (e.n < 2 || e.h < ALTO_PISO + 2.6 || e.t === 'rosadita' || e.t === 'catedral') return false;
  const area = c.caja.largo * c.caja.ancho;
  if (c.clase === 'casa') return true;
  if (c.clase === 'comisaria' || c.clase === 'clinica') return area < 1200;
  return e.n <= 4 && area < 700;
}

/** Un tramo posible de escalera, en (u, v). (su, sv): hacia dónde sube. */
interface Tramo { u: number; v: number; du: number; dv: number; su: number; sv: number; largo: number; pared: number; nota: number; pie?: { x: number; z: number }; cima?: { x: number; z: number } }
/** `borde`: a cuánto está de la pared de afuera. `al`: sus vecinas en la lista, o -1. */
interface Celda { i: number; x: number; z: number; u: number; v: number; borde: number; al: number[] }

/** Va soltando la pantalla de carga: devuelve por dónde va, de 0 a 1. */
export function* hacerPisos(c: Ciudad): Generator<number> {
  const abajo = c.interiores.length;
  for (const casa of c.interiores) {
    if (casa.id % 40 === 39) yield casa.id / abajo;
    const e = c.mapa.edificios[casa.edificio];
    if (lleva(e, casa)) subirUno(c, casa, abajo + c.altos.length, crearAzar(e.e * 53 + casa.edificio * 29 + 11));
  }
}

function subirUno(c: Ciudad, casa: Interior, id: number, r: Azar) {
  const { caja } = casa;
  const p = aUV(caja, casa.p);
  const celdas = medir(c, casa, p);
  let pruebas = 0;
  for (const t of tramos(c, casa, p, r)) {
    if (pruebas++ > 9) return;
    const deshacer = poner(c, casa, celdas, t);
    if (!deshacer) continue;
    if (planear(c, casa, id, p, celdas, t, r)) return;
    deshacer();
  }
}

const aUV = (caja: Caja, p: number[]) => {
  const l: number[] = [];
  for (let i = 0; i < p.length; i += 2) l.push(...adentro(caja, p[i], p[i + 1]));
  return l;
};
/** Los casilleros de la planta baja. */
function medir(c: Ciudad, casa: Interior, p: number[]): Celda[] {
  const l: Celda[] = [], donde = new Map<number, number>(), { caja } = casa;
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (let i = 0; i < casa.p.length; i += 2) {
    x0 = Math.min(x0, casa.p[i]);
    x1 = Math.max(x1, casa.p[i]);
    z0 = Math.min(z0, casa.p[i + 1]);
    z1 = Math.max(z1, casa.p[i + 1]);
  }
  for (let j = Math.floor((z0 - c.z0) / PASO); j <= (z1 - c.z0) / PASO; j++) for (let k = Math.floor((x0 - c.x0) / PASO); k <= (x1 - c.x0) / PASO; k++) {
    const i = j * c.ancho + k;
    if (!(c.celdas[i] & DENTRO)) continue;
    const x = c.x0 + (k + 0.5) * PASO, z = c.z0 + (j + 0.5) * PASO, [u, v] = adentro(caja, x, z);
    if (!dentroDe(p, u, v)) continue;
    donde.set(i, l.length);
    l.push({ i, x, z, u, v, borde: alBorde(p, u, v), al: [] });
  }
  for (const q of l) q.al = [1, -1, c.ancho, -c.ancho].map((o) => donde.get(q.i + o) ?? -1);
  return l;
}

/** Los lugares donde entraría la escalera, del mejor al peor: contra una pared, lejos de las puertas y sin sacar muebles con cosas. */
function tramos(c: Ciudad, casa: Interior, p: number[], r: Azar): Tramo[] {
  const l: Tramo[] = [], { caja } = casa;
  const puertas = casa.puertas.map((k) => adentro(caja, c.puertas[k].x, c.puertas[k].z));
  const muebles = casa.muebles.map((m) => enLaCaja(caja, m));
  const ventanas = casa.ventanas.map((k) => { const v = c.ventanas[k]; return adentro(caja, v.x - v.nx * 0.7, v.z - v.nz * 0.7); });   // tiene que quedar lugar para saltar
  const guardan = casa.escondites.map((q) => adentro(caja, q.x, q.z));
  for (const q of casa.cuartos) {
    if (['banio', 'calabozo', 'nave'].includes(q.uso)) continue;
    const malo = q.uso === 'dormitorio' || q.uso === 'consultorio' ? 3 : q.uso === 'cocina' || q.uso === 'deposito' ? 1.5 : 0;
    for (const largo of LARGOS) for (const eje of [0, 1]) for (const lado of [0, 1]) for (const sube of [1, -1]) {
      const a0 = eje ? q.v0 : q.u0, a1 = eje ? q.v1 : q.u1, b0 = eje ? q.u0 : q.v0, b1 = eje ? q.u1 : q.v1;
      const b = lado ? b1 - ANCHO / 2 - 0.16 : b0 + ANCHO / 2 + 0.16;
      for (let a = a0 + largo / 2 + 0.16; a <= a1 - largo / 2 - 0.16; a += 0.4) {
        const t: Tramo = {
          u: eje ? b : a, v: eje ? a : b, du: (eje ? ANCHO : largo) / 2, dv: (eje ? largo : ANCHO) / 2,
          su: eje ? 0 : sube, sv: eje ? sube : 0, largo, pared: lado ? 1 : -1, nota: 0,
        };
        const pie = punta(t, -1), cima = punta(t, 1);
        if (!cabe(p, t) || ![pie, cima].every(([u, v]) => dentroDe(p, u, v) && alBorde(p, u, v) > MURO + 0.5)) continue;
        if (!contiene(q, ...pie) || puertas.some(([u, v]) => Math.abs(u - t.u) < t.du + DESPEJADO && Math.abs(v - t.v) < t.dv + DESPEJADO)) continue;
        if (ventanas.some(([u, v]) => Math.abs(u - t.u) < t.du + 0.65 && Math.abs(v - t.v) < t.dv + 0.65)) continue;
        const pisa = muebles.filter((m) => choca(t, m, 0.05) || corte(m, pie) < 0.45);
        const pierde = pisa.filter((m) => guardan.some(([u, v]) => corte(m, [u, v]) < 0.75)).length;
        if (pierde) continue;
        const sobra = Math.min(a - largo / 2 - a0, a1 - a - largo / 2);
        l.push({ ...t, nota: malo + pisa.length * 1.2 + Math.min(1.5, sobra) * 0.8 + (largo < 3 ? 0.8 : 0) + r() * 0.6 });
      }
    }
  }
  return l.sort((a, b) => a.nota - b.nota);
}
/** Dónde se para uno en una punta: 1 arriba, -1 abajo. Un poco corrido de la pared, que ahí no se entra. */
const punta = (t: Tramo, s: number): [number, number] => {
  const o = t.largo / 2 + PARADO;
  return t.su ? [t.u + t.su * s * o, t.v - t.pared * CORRE] : [t.u - t.pared * CORRE, t.v + t.sv * s * o];
};
const cabe = (p: number[], t: Tramo) => [[1, 1], [1, -1], [-1, 1], [-1, -1], [0, 1], [0, -1]].every(([a, b]) => { const u = t.u + a * t.du, v = t.v + b * t.dv; return dentroDe(p, u, v) && alBorde(p, u, v) > 0.13; });
interface Bulto { u: number; v: number; du: number; dv: number }
const choca = (a: Bulto, b: Bulto, aire: number) => Math.abs(a.u - b.u) < a.du + b.du + aire && Math.abs(a.v - b.v) < a.dv + b.dv + aire;
/** Los metros de un punto al borde de un mueble (0: adentro). */
const corte = (m: Bulto, [u, v]: readonly [number, number]) => Math.hypot(Math.max(0, Math.abs(u - m.u) - m.du), Math.max(0, Math.abs(v - m.v) - m.dv));
function enLaCaja(caja: Caja, m: Mueble): Bulto & { m: Mueble } {
  const [u, v] = adentro(caja, m.x, m.z), deFrente = Math.abs(Math.sin(m.r) * caja.ux + Math.cos(m.r) * caja.uz) < 0.7;   // mira a lo ancho de la casa
  return { m, u, v, du: (deFrente ? m.w : m.f) / 2, dv: (deFrente ? m.f : m.w) / 2 };
}

/** Pone la escalera en la planta baja. Si encierra algo, deja todo como estaba y devuelve null. Si no, devuelve cómo sacarla. */
function poner(c: Ciudad, casa: Interior, celdas: Celda[], t: Tramo): (() => void) | null {
  const antes = celdas.map((q) => c.celdas[q.i]), muebles = casa.muebles, { caja } = casa;
  const deshacer = () => {
    celdas.forEach((q, k) => { c.celdas[q.i] = antes[k]; });
    casa.muebles = muebles;
  };
  const pie = punta(t, -1), bultos = muebles.map((m) => enLaCaja(caja, m)), llegaban = celdas.map((q) => (c.celdas[q.i] & LLEGA) !== 0 && c.entra(q.x, q.z));
  const quedan = bultos.filter((m) => !choca(t, m, 0.05) && corte(m, pie) >= 0.45);
  for (const q of celdas) {
    if (c.celdas[q.i] & (TAPA | PUERTA)) { c.celdas[q.i] &= ~LLEGA; continue; }
    const enEscalera = Math.abs(q.u - t.u) < t.du && Math.abs(q.v - t.v) < t.dv;
    const deOtro = quedan.some((m) => m.m.t !== 'planta' && m.m.t !== 'sillas' && Math.abs(q.u - m.u) < m.du && Math.abs(q.v - m.v) < m.dv);
    c.celdas[q.i] = (c.celdas[q.i] & ~(SOLIDO | LLEGA)) | (enEscalera || deOtro ? SOLIDO : 0);
  }
  const siguen = new Set(quedan.map((m) => m.m));
  casa.muebles = muebles.map((m) => (siguen.has(m) ? m : { ...m, t: 'sacado', w: 0, f: 0 }));   // los números de los demás no cambian
  const calle = c.puertas[casa.puertas[0]];
  inundar(c, celdas, calle.x, calle.z, 0);
  const q = pisable(c, celdas, ...afuera(caja, ...pie), 0);
  const perdidas = celdas.filter((q, k) => llegaban[k] && c.entra(q.x, q.z) && !(c.celdas[q.i] & LLEGA)).length;
  const llega = (a: number, b: number) => c.entra(a, b) && (c.en(a, b) & LLEGA) !== 0;
  if (q) t.pie = q;
  if (perdidas > 3 || !q || casa.escondites.some((q) => !llega(q.x, q.z))) { deshacer(); return null; }
  return deshacer;
}

/** Marca con LLEGA lo que se camina desde un punto, sin salir de estos casilleros. `base`: 0 abajo, o donde empieza la grilla de arriba. Devuelve cuántos. */
function inundar(c: Ciudad, celdas: Celda[], x: number, z: number, base: number) {
  const dz = base ? CORRIDO : 0, cola: number[] = [];
  const pisar = (k: number) => {
    const q = celdas[k];
    if (!q || c.celdas[q.i + base] & (SOLIDO | LLEGA) || !c.entra(q.x, q.z + dz)) return;
    c.celdas[q.i + base] |= LLEGA;
    cola.push(k);
  };
  const lejos = (k: number) => Math.hypot(celdas[k].x - x, celdas[k].z + dz - z);
  const cerca = celdas.map((_, k) => k).filter((k) => lejos(k) < 1.1).sort((a, b) => lejos(a) - lejos(b));
  for (const k of cerca) { pisar(k); if (cola.length) break; }
  for (let n = 0; n < cola.length; n++) for (const k of celdas[cola[n]].al) pisar(k);
  return cola.length;
}

/** El casillero libre más cercano a un punto (a menos de 70 cm) al que se llega caminando, y donde no moleste una puerta cerrada. */
function pisable(c: Ciudad, celdas: Celda[], x: number, z: number, base: number) {
  const dz = base ? CORRIDO : 0;
  const enPuerta = (a: number, b: number) => [[0, 0], [0.45, 0], [-0.45, 0], [0, 0.45], [0, -0.45]].some(([i, j]) => c.en(a + i, b + j) & PUERTA);
  let mejor: { x: number; z: number } | null = null;
  let d = 0.7;
  for (const q of celdas) {
    const l = Math.hypot(q.x - x, q.z + dz - z);
    if (l < d && c.celdas[q.i + base] & LLEGA && c.entra(q.x, q.z + dz) && !enPuerta(q.x, q.z + dz)) { d = l; mejor = { x: q.x, z: q.z + dz }; }
  }
  return mejor;
}

/** Quién usa cada cuarto de arriba. El primero es al que se llega por la escalera. */
function repartir(clase: Clase, lotes: Lote[], cima: [number, number]): Uso[] {
  const hall = Math.max(0, lotes.findIndex((q) => contiene(q, ...cima)));
  const resto = lotes.map((_, i) => i).filter((i) => i !== hall).sort((a, b) => mide(lotes[a]) - mide(lotes[b]));
  const comun: Uso = DE_CASA.has(clase) ? 'dormitorio' : clase === 'clinica' ? 'consultorio' : 'oficina';
  const usos: Uso[] = lotes.map(() => comun);
  if (resto.length) usos[hall] = DE_CASA.has(clase) ? 'estar' : clase === 'clinica' ? 'recepcion' : 'oficina';
  if (resto.length > 1) for (let k = 0; k <= resto.length / 9; k++) usos[resto[k]] = 'banio';
  return usos;
}

/** Uno de los dormitorios que sobran puede ser otra cosa, según quién vivía ahí. */
function cambiar(usos: Uso[], h: Historia, r: Azar) {
  const libres = usos.flatMap((u, i) => (u === 'dormitorio' ? [i] : []));
  if (libres.length < 2) return;
  const van = (['infantil', 'consultorio', 'deposito', 'taller'] as Uso[]).filter((u) => u === h.cambia);
  usos[libres[Math.floor(r() * libres.length)]] = van[0] ?? (['infantil', 'oficina', 'deposito', 'dormitorio'] as Uso[])[Math.floor(r() * 4)];
}

/** Arma el piso de arriba para esa escalera. Devuelve false si no hay manera de que se llegue a todos lados. */
function planear(c: Ciudad, casa: Interior, id: number, p: number[], celdas: Celda[], t: Tramo, r: Azar) {
  const { caja } = casa, base = c.ancho * c.alto, cima = punta(t, 1), h = historiaEn(casa), propio = azarDe(casa, 41);
  const cajaAlta: Caja = { ...caja, cz: caja.cz + CORRIDO };
  const todo: Lote = { u0: -caja.largo / 2, u1: caja.largo / 2, v0: -caja.ancho / 2, v1: caja.ancho / 2 };
  const [px, pz] = afuera(cajaAlta, ...cima);
  for (let intento = 0; intento < 5; intento++) {
    const plano = new Plano(p, cima, r);
    // el hueco, y el lugar para pararse al llegar
    plano.reservado = {
      u0: Math.min(t.u - t.du, cima[0] - 0.4), u1: Math.max(t.u + t.du, cima[0] + 0.4),
      v0: Math.min(t.v - t.dv, cima[1] - 0.4), v1: Math.max(t.v + t.dv, cima[1] + 0.4),
    };
    plano.dividir(todo, Math.max(PIEZA, Math.min(40, (caja.largo * caja.ancho) / 9)) + intento * 5, 2.5);
    const lotes = plano.lotes, usos = repartir(casa.clase, lotes, cima);
    if (h) cambiar(usos, h, propio);
    const vanos: [number, number][] = [cima, ...plano.tabiques.map((q): [number, number] => (q.eje ? [q.s, q.en] : [q.en, q.s]))];
    const hueco: Puesto = { t: 'hueco', u: t.u, v: t.v, du: t.du, dv: t.dv, mu: t.su, mv: t.sv, w: ANCHO, f: t.largo, e: baranda(t) };
    let puestos = amueblar(lotes, usos, p, vanos, r, h, propio, [hueco]);
    for (let k = 0; k < 6; k++) {
      const traba = asentar(c, celdas, base, t, plano, puestos, vanos, lotes, px, pz);
      if (!traba) { anotar(c, casa, id, cajaAlta, p, celdas, t, plano, lotes, usos, vanos, puestos, r); return true; }
      const quedan = puestos.filter((m) => m === hueco || Math.abs(m.u - traba[0]) > m.du + 1.7 || Math.abs(m.v - traba[1]) > m.dv + 1.7);
      if (quedan.length === puestos.length) break;
      puestos = quedan;
    }
  }
  for (const q of celdas) c.celdas[q.i + base] = 0;
  return false;
}
/** De qué lado lleva la baranda: el que no da a la pared. Mirando hacia donde sube, menos de 0,5 es la derecha. */
const baranda = (t: Tramo) => ((t.su ? -t.su * t.pared : t.sv * t.pared) > 0 ? 0.75 : 0.25);

/** Pasa el piso a la grilla de arriba. Devuelve null si desde la escalera se llega a todos los cuartos, o un punto (u, v) al que no. */
function asentar(c: Ciudad, celdas: Celda[], base: number, t: Tramo, plano: Plano, puestos: Puesto[], vanos: [number, number][], lotes: Lote[], px: number, pz: number): [number, number] | null {
  const bajos = puestos.filter((m) => m.t !== 'planta' && m.t !== 'sillas');
  for (const q of celdas) {
    let v = DENTRO;
    if (q.borde < MURO) v |= SOLIDO | TAPA;
    else {
      for (const w of plano.tabiques) if (enTabique(w, q.u, q.v)) { if (enVanoDe(w, q.u, q.v)) v |= PUERTA; else { v = DENTRO | SOLIDO | TAPA; break; } }
      if (!(v & (SOLIDO | PUERTA)) && bajos.some((m) => Math.abs(q.u - m.u) < m.du && Math.abs(q.v - m.v) < m.dv)) v |= SOLIDO;
    }
    c.celdas[q.i + base] = v;
  }
  const pisadas = inundar(c, celdas, px, pz, base);
  t.cima = pisable(c, celdas, px, pz, base) ?? undefined;
  if (!t.cima || pisadas < 12) return vanos[0];
  let falta = 0, su = 0, sv = 0;
  const pisado = lotes.map(() => 0);
  for (const q of celdas) {
    const v = c.celdas[q.i + base];
    if (v & LLEGA) lotes.forEach((l, k) => { if (contiene(l, q.u, q.v)) pisado[k]++; });
    else if (!(v & SOLIDO) && c.entra(q.x, q.z + CORRIDO)) { falta++; su = q.u; sv = q.v; }
  }
  // en cada cuarto tiene que haber por lo menos un par de pasos libres
  const vacio = pisado.findIndex((n) => n < 5);
  if (vacio >= 0) return [(lotes[vacio].u0 + lotes[vacio].u1) / 2, (lotes[vacio].v0 + lotes[vacio].v1) / 2];
  return falta > pisadas * 0.1 ? [su, sv] : null;
}

function anotar(c: Ciudad, casa: Interior, id: number, caja: Caja, p: number[], celdas: Celda[], t: Tramo, plano: Plano, lotes: Lote[], usos: Uso[], vanos: [number, number][], puestos: Puesto[], r: Azar) {
  const base = c.ancho * c.alto, puertas: number[] = [], escondites: Escondite[] = [], como = historiaEn(casa)?.puertas;
  plano.tabiques.forEach((q, n) => {
    const [x, z] = afuera(caja, ...vanos[n + 1]), a = q.eje ? [caja.ux, caja.uz] : [-caja.uz, caja.ux];
    const puerta: Puerta = {
      id: c.puertas.length, casa: id, x, z, ux: a[0], uz: a[1], nx: a[1], nz: -a[0], calle: false,
      celdas: celdas.filter((k) => c.celdas[k.i + base] & PUERTA && enVanoDe(q, k.u, k.v)).map((k) => k.i + base), cerrada: como === 'abiertas' ? false : como === 'cerradas' || como === 'atrincherada' ? true : r() < 0.4,
    };
    c.puertas.push(puerta);
    puertas.push(puerta.id);
  });
  for (const [mueble, m] of puestos.entries()) {
    if (!m.guarda) continue;
    const [x, z] = afuera(caja, m.u + m.mu * (m.f / 2 + 0.5), m.v + m.mv * (m.f / 2 + 0.5)), q = c.libreCerca(x, z, 0.32);
    // arriba no hay ningún comercio del mapa: en esos muebles hay papeles
    if (c.en(q.x, q.z) & DENTRO && !(c.en(q.x, q.z) & PUERTA) && Math.hypot(q.x - x, q.z - z) < 1.2) escondites.push({ tipo: m.guarda === 'comercio' ? 'cajonera' : m.guarda, ...q, casa: id, mueble });
  }
  const rumbo = (mu: number, mv: number) => { const [x, z] = afuera(caja, mu, mv); return Math.atan2(x - caja.cx, z - caja.cz); };
  const contorno: number[] = [];
  for (let i = 0; i < p.length; i += 2) contorno.push(...afuera(caja, p[i], p[i + 1]));
  c.altos.push({
    id, edificio: casa.edificio, clase: casa.clase, rubro: casa.rubro, caja, p: contorno, puertas, ventanas: [], escondites, abajo: casa.id, escalera: c.escaleras.length,
    tabiques: plano.tabiques.map((q) => (q.eje ? [...afuera(caja, q.desde, q.en), ...afuera(caja, q.hasta, q.en)] : [...afuera(caja, q.en, q.desde), ...afuera(caja, q.en, q.hasta)])),
    cuartos: lotes.map((q, i) => {
      const s = recortar(p, q), w: number[] = [];
      for (let n = 0; n < s.length; n += 2) w.push(...afuera(caja, s[n], s[n + 1]));
      return { ...q, uso: usos[i], p: w };
    }),
    muebles: puestos.map((m) => { const [x, z] = afuera(caja, m.u, m.v); return { t: m.t, x, z, r: rumbo(m.mu, m.mv), w: m.w, f: m.f, e: m.e }; }),
  });
  const [x, z] = afuera(casa.caja, t.u, t.v), giro = rumbo(t.su, t.sv);
  casa.muebles = [...casa.muebles, { t: 'escalera', x, z, r: giro, w: ANCHO, f: t.largo, e: baranda(t) }];
  casa.arriba = id;
  casa.escalera = c.escaleras.length;
  c.escaleras.push({ id: c.escaleras.length, abajo: casa.id, arriba: id, pie: t.pie!, cima: t.cima!, x, z, r: giro, ancho: ANCHO, largo: t.largo });
}
