/**
 * Los autos que más se ven en Posadas, hechos por código: silueta, vidrios, faros y ruedas de cada uno.
 * Son dibujos propios, sin logos ni letras de marca. Para corregir uno alcanza con tocar sus números.
 * "s" son los metros desde la punta de adelante hacia atrás; "y", la altura; "x", hacia el costado.
 */
import { AUTOS } from '../../reglas/autos';
import type { G } from '../pintura';
import { Malla, type UV } from './malla';

type Punto = readonly [number, number];
interface Forma {
  /** Contorno visto de costado, por el medio del auto. */
  techo: readonly Punto[];
  /** Línea donde termina la chapa y empiezan los vidrios. */
  cintura: readonly Punto[];
  /** Medio ancho, visto de arriba. */
  ancho: readonly Punto[];
  anchoTecho: number;
  /** Vidrio de adelante y de atrás: dónde empieza y dónde termina. */
  parabrisas: Punto;
  luneta: Punto;
  ventanas: readonly (readonly Punto[])[];
  /** Cortes de las puertas. */
  puertas: readonly number[];
  eje: number;
  rueda: number;
  pinturas: readonly string[];
  /** Lo propio de cada uno: x positivo, se repite del otro lado. */
  faro: readonly Punto[];
  faroCostado: readonly Punto[];
  stop: readonly Punto[];
  stopCostado: readonly Punto[];
  frente: (d: Dibujo) => void;
  cola: (d: Dibujo) => void;
  costado?: (d: Dibujo) => void;
}
interface Dibujo {
  poli(p: readonly Punto[], color: string, borde?: string, grosor?: number): void;
  linea(p: readonly Punto[], color: string, grosor: number): void;
}
const NEGRO = '#101113', CROMO = '#c9ccce', LINEA = 'rgba(0,0,0,.55)', FARO = '#e9eef0', ROJO = '#a30f12', VIDRIO = '#10161b';
const espejo = (p: readonly Punto[]): Punto[] => p.map(([x, y]) => [-x, y]);
const caja = (x0: number, y0: number, x1: number, y1: number): Punto[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const patente = (d: Dibujo, y: number) => { d.poli(caja(-0.2, y, 0.2, y + 0.12), '#e6e6e2', NEGRO, 0.012); d.poli(caja(-0.2, y + 0.095, 0.2, y + 0.12), '#2a4f96'); };

const FORMAS: readonly Forma[] = [
  // Gol Trend: corto, cinco puertas, trompa baja y parante de atrás bien ancho
  {
    techo: [[0, 0.7], [0.1, 0.78], [0.5, 0.88], [0.98, 0.97], [1.62, 1.37], [1.95, 1.44], [2.5, 1.45], [3.1, 1.41], [3.45, 1.34], [3.76, 1.03], [3.86, 0.97], [3.9, 0.86]],
    cintura: [[0, 0.65], [0.1, 0.73], [0.5, 0.83], [0.98, 0.91], [2.2, 0.96], [3.4, 1.02], [3.76, 1], [3.9, 0.82]],
    ancho: [[0, 0.62], [0.12, 0.74], [0.4, 0.81], [1, 0.83], [3.2, 0.83], [3.7, 0.79], [3.9, 0.7]],
    anchoTecho: 0.56, parabrisas: [0.98, 1.66], luneta: [3.42, 3.76],
    ventanas: [[[1.32, 0.98], [1.72, 1.32], [2.2, 1.36], [2.2, 1]], [[2.29, 1.01], [2.29, 1.36], [2.75, 1.33], [3.08, 1.24], [3.2, 1.06]]],
    puertas: [1.2, 2.25, 3.05], eje: 0.77, rueda: 0.3,
    pinturas: ['#e4e4e1', '#8f9396', '#a01418'],
    faro: [[0.36, 0.55], [0.34, 0.66], [0.62, 0.7], [0.66, 0.56]], faroCostado: [[0, 0.56], [0, 0.7], [0.34, 0.8], [0.26, 0.64]],
    stop: [[0.44, 0.72], [0.44, 0.88], [0.7, 0.9], [0.7, 0.66], [0.52, 0.66]], stopCostado: [[3.9, 0.66], [3.9, 0.92], [3.62, 0.96], [3.7, 0.7]],
    frente: (d) => { d.poli(caja(-0.33, 0.57, 0.33, 0.645), NEGRO); d.linea([[-0.33, 0.61], [0.33, 0.61]], '#5a5d60', 0.014); d.poli([[-0.42, 0.27], [0.42, 0.27], [0.36, 0.46], [-0.36, 0.46]], NEGRO); d.poli(caja(0.48, 0.32, 0.6, 0.42), NEGRO); d.poli(caja(-0.6, 0.32, -0.48, 0.42), NEGRO); patente(d, 0.4); },
    cola: (d) => { patente(d, 0.7); d.linea([[-0.62, 0.55], [0.62, 0.55]], LINEA, 0.014); d.poli(caja(-0.5, 0.26, 0.5, 0.35), NEGRO); },
  },
  // Corolla: el más largo, bajo y elegante, con el techo que cae de a poco hasta el baúl
  {
    techo: [[0, 0.68], [0.1, 0.76], [0.6, 0.87], [1.2, 0.97], [1.98, 1.38], [2.35, 1.45], [2.85, 1.45], [3.3, 1.38], [3.95, 1.1], [4.2, 1.07], [4.5, 1.05], [4.62, 0.94]],
    cintura: [[0, 0.63], [0.1, 0.71], [0.6, 0.82], [1.2, 0.9], [2.5, 0.95], [3.7, 1], [4.5, 0.99], [4.62, 0.89]],
    ancho: [[0, 0.6], [0.14, 0.76], [0.5, 0.86], [1.1, 0.89], [3.7, 0.89], [4.3, 0.84], [4.62, 0.72]],
    anchoTecho: 0.58, parabrisas: [1.2, 2.02], luneta: [3.28, 3.95],
    ventanas: [[[1.62, 0.97], [2.08, 1.31], [2.56, 1.37], [2.56, 0.99]], [[2.64, 0.99], [2.64, 1.37], [3.02, 1.34], [3.24, 1.27], [3.24, 1.02]], [[3.3, 1.03], [3.3, 1.25], [3.62, 1.09], [3.62, 1.05]]],
    puertas: [1.48, 2.6, 3.42], eje: 0.95, rueda: 0.32,
    pinturas: ['#a9acaf', '#15171a', '#e2e2df'],
    faro: [[0.3, 0.57], [0.3, 0.62], [0.62, 0.69], [0.66, 0.6]], faroCostado: [[0, 0.58], [0, 0.68], [0.56, 0.81], [0.4, 0.69]],
    stop: [[0.3, 0.8], [0.3, 0.89], [0.72, 0.93], [0.72, 0.76]], stopCostado: [[4.62, 0.75], [4.62, 0.92], [4.18, 0.96], [4.36, 0.79]],
    frente: (d) => { d.poli([[-0.32, 0.57], [0.32, 0.57], [0.32, 0.61], [-0.32, 0.61]], CROMO); d.poli([[-0.56, 0.25], [0.56, 0.25], [0.4, 0.53], [-0.4, 0.53]], NEGRO, '#6d7072', 0.016); for (const y of [0.31, 0.37, 0.47]) d.linea([[-0.48, y], [0.48, y]], '#3c3f42', 0.012); patente(d, 0.39); },
    cola: (d) => { d.poli(caja(-0.32, 0.86, 0.32, 0.9), CROMO); patente(d, 0.69); d.linea([[-0.64, 0.56], [0.64, 0.56]], LINEA, 0.014); d.poli(caja(-0.5, 0.25, 0.5, 0.33), NEGRO); },
    costado: (d) => { d.linea([[1.62, 0.955], [2.6, 0.977], [3.62, 1.035]], CROMO, 0.016); },
  },
  // Cronos: cola corta y alta, con la línea de los vidrios que sube hacia atrás
  {
    techo: [[0, 0.74], [0.08, 0.83], [0.5, 0.94], [1.02, 1.01], [1.7, 1.42], [2.1, 1.5], [2.6, 1.5], [3.05, 1.43], [3.62, 1.17], [3.8, 1.14], [4.24, 1.13], [4.3, 1.09], [4.36, 0.92]],
    cintura: [[0, 0.69], [0.08, 0.78], [0.5, 0.89], [1.02, 0.95], [2.2, 1], [3.4, 1.1], [4.24, 1.07], [4.36, 0.88]],
    ancho: [[0, 0.66], [0.12, 0.78], [0.42, 0.85], [1, 0.865], [3.6, 0.865], [4.1, 0.82], [4.36, 0.72]],
    anchoTecho: 0.58, parabrisas: [1.02, 1.75], luneta: [3.02, 3.6],
    ventanas: [[[1.38, 1.02], [1.8, 1.36], [2.27, 1.42], [2.27, 1.04]], [[2.35, 1.05], [2.35, 1.42], [2.78, 1.4], [3.12, 1.3], [3.36, 1.17], [3.2, 1.13]]],
    puertas: [1.26, 2.31, 3.14], eje: 0.86, rueda: 0.31,
    pinturas: ['#54585c', '#e3e3e0', '#1d3a66'],
    faro: [[0.38, 0.6], [0.38, 0.66], [0.68, 0.73], [0.71, 0.63]], faroCostado: [[0, 0.61], [0, 0.73], [0.5, 0.88], [0.34, 0.72]],
    stop: [[0.28, 0.85], [0.3, 0.92], [0.72, 0.97], [0.72, 0.78], [0.5, 0.8]], stopCostado: [[4.36, 0.78], [4.36, 0.98], [3.96, 1.03], [4.12, 0.84]],
    frente: (d) => { d.poli([[-0.4, 0.58], [0.4, 0.58], [0.36, 0.67], [-0.36, 0.67]], NEGRO); for (let i = -7; i < 8; i++) for (const y of [0.605, 0.64]) d.poli(caja(i * 0.047 - 0.011, y, i * 0.047 + 0.011, y + 0.012), CROMO); d.poli([[-0.58, 0.26], [0.58, 0.26], [0.46, 0.48], [-0.46, 0.48]], NEGRO); d.linea([[-0.5, 0.37], [0.5, 0.37]], '#3a3d40', 0.014); patente(d, 0.42); },
    cola: (d) => { d.linea([[-0.6, 0.76], [0.6, 0.76]], LINEA, 0.012); patente(d, 0.48); d.poli([[-0.56, 0.26], [0.56, 0.26], [0.44, 0.4], [-0.44, 0.4]], NEGRO); },
    costado: (d) => { d.linea([[1.3, 0.8], [2.4, 0.86], [3.9, 0.96]], 'rgba(0,0,0,.28)', 0.018); d.linea([[1.3, 0.815], [2.4, 0.875], [3.9, 0.975]], 'rgba(255,255,255,.28)', 0.012); },
  },
  // Fiat Uno: una cajita cuadrada, de paragolpes negros y cola casi vertical
  {
    techo: [[0, 0.76], [0.05, 0.83], [0.4, 0.89], [0.86, 0.95], [1.36, 1.38], [1.55, 1.43], [2.4, 1.45], [3.2, 1.43], [3.36, 1.4], [3.58, 0.98], [3.64, 0.92], [3.69, 0.86]],
    cintura: [[0, 0.72], [0.05, 0.79], [0.4, 0.85], [0.86, 0.9], [2.2, 0.92], [3.58, 0.95], [3.69, 0.82]],
    ancho: [[0, 0.71], [0.08, 0.75], [0.4, 0.77], [1, 0.775], [3.3, 0.775], [3.69, 0.73]],
    anchoTecho: 0.6, parabrisas: [0.86, 1.4], luneta: [3.34, 3.58],
    ventanas: [[[1.18, 0.96], [1.5, 1.34], [2.02, 1.37], [2.02, 0.96]], [[2.1, 0.96], [2.1, 1.37], [2.78, 1.35], [2.96, 1.24], [3, 0.98]]],
    puertas: [1.08, 2.06, 2.86], eje: 0.7, rueda: 0.28,
    pinturas: ['#dcdad0', '#2a5590', '#97231d'],
    faro: [[0.36, 0.57], [0.36, 0.7], [0.62, 0.7], [0.62, 0.57]], faroCostado: [[0, 0.57], [0, 0.7], [0.13, 0.7], [0.13, 0.57]],
    stop: [[0.54, 0.58], [0.54, 0.88], [0.72, 0.88], [0.72, 0.58]], stopCostado: [[3.69, 0.58], [3.69, 0.86], [3.56, 0.88], [3.56, 0.58]],
    frente: (d) => { d.poli(caja(-0.35, 0.58, 0.35, 0.69), NEGRO); for (const y of [0.615, 0.65]) d.linea([[-0.34, y], [0.34, y]], '#4a4d50', 0.01); d.poli(caja(-0.75, 0.24, 0.75, 0.53), '#1d1e20'); d.poli(caja(0.64, 0.57, 0.72, 0.7), '#c8661a'); d.poli(caja(-0.72, 0.57, -0.64, 0.7), '#c8661a'); patente(d, 0.36); },
    cola: (d) => { d.poli(caja(-0.75, 0.24, 0.75, 0.52), '#1d1e20'); patente(d, 0.62); d.linea([[-0.52, 0.56], [0.52, 0.56]], LINEA, 0.012); },
    costado: (d) => { d.poli(caja(0, 0.24, 0.34, 0.53), '#1d1e20'); d.poli(caja(3.36, 0.24, 3.69, 0.52), '#1d1e20'); d.poli(caja(1.08, 0.56, 2.66, 0.62), '#1d1e20'); },
  },
];

// ---------- la pintura: una hoja por auto, con el costado, lo de arriba, el frente, la cola y una rueda
const HOJA = 1024, E = 210, MEDIO = 0.92;
const PIE = { costado: 336, arriba: 340, frente: 1014 }, COLA_X = 400, RUEDA = { x: 912, y: 850, r: 100 };
type Lugar = (a: number, b: number) => Punto;
const enCostado: Lugar = (s, y) => [s * E, PIE.costado - y * E];
const enArriba: Lugar = (s, x) => [s * E, PIE.arriba + (x + MEDIO) * E];
const enFrente: Lugar = (x, y) => [(x + MEDIO) * E, PIE.frente - y * E];
const enCola: Lugar = (x, y) => [COLA_X + (x + MEDIO) * E, PIE.frente - y * E];
const uv = ([px, py]: Punto): Punto => [px / HOJA, 1 - py / HOJA];

function dibujo(g: G, lugar: Lugar): Dibujo {
  const trazo = (p: readonly Punto[]) => { g.beginPath(); for (const [a, b] of p) g.lineTo(...lugar(a, b)); };
  return {
    poli(p, color, borde, grosor = 0.02) {
      trazo(p); g.closePath(); g.fillStyle = color; g.fill();
      if (borde) { g.strokeStyle = borde; g.lineWidth = grosor * E; g.lineJoin = 'round'; g.stroke(); }
    },
    linea(p, color, grosor) { trazo(p); g.strokeStyle = color; g.lineWidth = grosor * E; g.lineJoin = g.lineCap = 'round'; g.stroke(); },
  };
}
export const HOJA_AUTO = HOJA;
export function pintarAuto(g: G, modelo: number, color: number) {
  const f = FORMAS[modelo], m = AUTOS[modelo], L = m.largo;
  g.fillStyle = f.pinturas[color]; g.fillRect(0, 0, HOJA, HOJA);
  const c = dibujo(g, enCostado), a = dibujo(g, enArriba), fr = dibujo(g, enFrente), co = dibujo(g, enCola);
  // la tierra colorada se pega abajo
  const tierra = (y0: number, y1: number, x: number, w: number) => { const q = g.createLinearGradient(0, y0, 0, y1); q.addColorStop(0, 'rgba(150,66,38,0)'); q.addColorStop(1, 'rgba(150,66,38,.62)'); g.fillStyle = q; g.fillRect(x, y0, w, y1 - y0); };

  // costado
  const luz = g.createLinearGradient(0, PIE.costado - 1 * E, 0, PIE.costado - 0.3 * E); luz.addColorStop(0, 'rgba(255,255,255,.2)'); luz.addColorStop(0.35, 'rgba(255,255,255,0)'); luz.addColorStop(1, 'rgba(0,0,0,.25)'); g.fillStyle = luz; g.fillRect(0, 0, HOJA, PIE.costado);
  f.costado?.(c);
  for (const s of f.puertas) c.linea([[s, 0.33], [s, 0.86], [s + 0.04, 0.97]], LINEA, 0.014);
  c.linea([[f.puertas[0], 0.33], [f.puertas[2], 0.33]], LINEA, 0.014);
  for (const s of [f.puertas[1], f.puertas[2]]) { c.poli(caja(s - 0.23, 0.83, s - 0.06, 0.865), 'rgba(0,0,0,.6)'); c.linea([[s - 0.22, 0.86], [s - 0.07, 0.86]], 'rgba(255,255,255,.4)', 0.012); }
  for (const v of f.ventanas) {
    c.poli(v, VIDRIO, NEGRO, 0.035);
    const [x0, y0] = v[0]; c.linea([[x0 + 0.16, y0 + 0.05], [x0 + 0.3, y0 + 0.22]], 'rgba(190,215,230,.3)', 0.04);
  }
  tierra(PIE.costado - 0.62 * E, PIE.costado - 0.2 * E, 0, L * E);
  c.poli(caja(0, 0.1, L, 0.285), '#17181a');
  c.poli(f.faroCostado, FARO, '#2a2c2e', 0.02);
  c.poli(f.stopCostado, ROJO, '#3a0708', 0.018);
  for (const s of [f.eje, f.eje + m.ejes]) { g.beginPath(); g.arc(...enCostado(s, 0.31), 0.42 * E, 0, 6.3); g.fillStyle = 'rgba(0,0,0,.5)'; g.fill(); }

  // de arriba: capó, parabrisas, techo, luneta y baúl
  const [p0, p1] = f.parabrisas, [l0, l1] = f.luneta, t = f.anchoTecho, wa = 0.84 * (m.ancho / 2), sedan = L - l1 > 0.4;
  a.linea([[0.3, -wa * 0.86], [p0 - 0.03, -wa * 0.95]], LINEA, 0.014); a.linea([[0.3, wa * 0.86], [p0 - 0.03, wa * 0.95]], LINEA, 0.014);
  a.linea([[0.4, -wa * 0.42], [p0 - 0.05, -wa * 0.6]], 'rgba(255,255,255,.22)', 0.03); a.linea([[0.4, wa * 0.42], [p0 - 0.05, wa * 0.6]], 'rgba(255,255,255,.22)', 0.03);
  a.linea([[0.09, -0.6], [0.09, 0.6]], LINEA, 0.014);
  a.poli([[p0 - 0.05, -wa], [p0 - 0.05, wa], [p1, t - 0.02], [p1, 0.02 - t]], VIDRIO, NEGRO, 0.03);
  a.poli([[p0 + 0.12, -0.5], [p0 + 0.12, -0.3], [p1 - 0.06, -0.12], [p1 - 0.06, -0.32]], 'rgba(170,200,220,.16)');
  a.linea([[p0 - 0.01, -0.5], [p0 + 0.03, 0.08]], '#050506', 0.022); a.linea([[p0 - 0.01, 0.02], [p0 + 0.03, 0.56]], '#050506', 0.022);
  for (const z of [-t + 0.03, t - 0.03]) a.linea([[p1 + 0.04, z], [l0 - 0.04, z]], 'rgba(0,0,0,.35)', 0.02);
  a.poli([[l1, -wa * 0.96], [l1, wa * 0.96], [l0, t - 0.03], [l0, 0.03 - t]], VIDRIO, NEGRO, 0.03);
  if (sedan) { a.linea([[l1 + 0.05, -wa * 0.82], [L - 0.07, -wa * 0.78], [L - 0.07, wa * 0.78], [l1 + 0.05, wa * 0.82]], LINEA, 0.014); }
  // faros y luces que se asoman para arriba
  for (const z of [1, -1]) { const s1 = f.faroCostado[2][0]; a.poli([[0, 0.38 * z], [0, 0.7 * z], [s1 * 0.8, 0.9 * z], [s1 * 0.62, 0.79 * z], [0.04, 0.46 * z]], FARO, '#2a2c2e', 0.016); const s2 = f.stopCostado[2][0]; if (sedan) a.poli([[L, 0.5 * z], [L, 0.9 * z], [s2, 0.9 * z], [s2 + 0.08, 0.76 * z]], ROJO); }

  // frente y cola
  for (const [d, x, pieza, luzFrente] of [[fr, 0, f.frente, f.faro], [co, COLA_X, f.cola, f.stop]] as const) {
    pieza(d);
    for (const p of [luzFrente, espejo(luzFrente)]) d.poli(p, luzFrente === f.faro ? FARO : ROJO, luzFrente === f.faro ? '#2a2c2e' : '#3a0708', 0.018);
    tierra(PIE.frente - 0.5 * E, PIE.frente - 0.2 * E, x, MEDIO * 2 * E);
  }
  // la rueda: cubierta, llanta de rayos y centro
  const { x, y, r } = RUEDA; g.fillStyle = '#121315'; g.fillRect(x - r - 10, y - r - 10, r * 2 + 20, r * 2 + 20);
  g.fillStyle = '#8d9093'; g.beginPath(); g.arc(x, y, r * 0.66, 0, 6.3); g.fill(); g.fillStyle = '#26282a'; const rayos = [10, 5, 7, 8][modelo];
  for (let i = 0; i < rayos; i++) { const b = (i / rayos) * 6.2832, an = (3.14 / rayos) * 0.55; g.beginPath(); g.arc(x, y, r * 0.58, b - an, b + an); g.arc(x, y, r * 0.2, b + an * 0.6, b - an * 0.6, true); g.fill(); }
  g.fillStyle = 'rgba(150,66,38,.12)'; g.beginPath(); g.arc(x, y, r * 0.95, 0, 6.3); g.fill();
}

// ---------- la forma
const leer = (p: readonly Punto[], s: number) => { for (let i = 1; i < p.length; i++) if (s <= p[i][0]) { const [a, b] = p[i - 1], [c, d] = p[i]; return b + (d - b) * Math.max(0, Math.min(1, (s - a) / (c - a))); } return p[p.length - 1][1]; };
const GOMA = uv([RUEDA.x - RUEDA.r - 4, RUEDA.y - RUEDA.r - 4]);
const PLANO: UV = [...GOMA, ...GOMA];

function rueda(m: Malla, modelo: number, cx: number, cz: number, lado: number) {
  const R = FORMAS[modelo].rueda, n = 14, x1 = cx + 0.1 * lado, x0 = cx - 0.1 * lado;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * 6.2832, b = ((k + 1) / n) * 6.2832, p = (g: number, x: number) => [x, R + Math.sin(g) * R, cz + Math.cos(g) * R];
    m.cuadro([p(a, x0), p(b, x0), p(b, x1), p(a, x1)], [0, Math.sin((a + b) / 2), Math.cos((a + b) / 2)], PLANO, [1, 1, 1]);
    const v = (g: number, x: number, q: number) => m.punto(x, R + Math.sin(g) * R * q, cz + Math.cos(g) * R * q, lado, 0, 0, ...uv([RUEDA.x + Math.cos(g) * RUEDA.r * q, RUEDA.y - Math.sin(g) * RUEDA.r * q]));
    const h = x1 - 0.025 * lado, i = [v(a, x1, 1), v(b, x1, 1), v(b, x1, 0.7), v(a, x1, 0.7), v(a, h, 0.62), v(b, h, 0.62), v(a, h, 0)];
    m.i.push(i[0], i[1], i[2], i[0], i[2], i[3], i[3], i[2], i[5], i[3], i[5], i[4], i[4], i[5], i[6]);
  }
}
/** Dónde va cada rueda: hacia el costado, hacia adelante y de qué lado. Las dos primeras son las que doblan. */
export function lugarDeRuedas(modelo: number) {
  const f = FORMAS[modelo], m = AUTOS[modelo];
  return [f.eje, f.eje + m.ejes].flatMap((s) => [1, -1].map((lado) => ({ x: (leer(f.ancho, s) - 0.125) * lado, z: m.largo / 2 - s, lado })));
}
export function mallaRueda(modelo: number, lado: number) { const m = new Malla(); rueda(m, modelo, 0, 0, lado); return m; }

export function mallaAuto(modelo: number, conRuedas: boolean): Malla {
  const f = FORMAS[modelo], { largo: L, ejes, alto } = AUTOS[modelo], m = new Malla(), arco = f.rueda + 0.07, ruedas = [f.eje, f.eje + ejes];
  const cortes = new Set<number>(); const sumar = (s: number) => { if (s >= 0 && s <= L && ![...cortes].some((c) => Math.abs(c - s) < 0.022)) cortes.add(s); };
  [0, L].forEach(sumar); for (const [s] of f.techo) sumar(s);
  for (const c of ruedas) for (let i = 0; i <= 8; i++) sumar(c + Math.cos((i / 8) * Math.PI) * arco);
  for (let s = 0; s < L; s += 0.16) sumar(s);
  const S = [...cortes].sort((a, b) => a - b);
  const costilla = (s: number) => {
    const t = leer(f.techo, s), c = Math.min(leer(f.cintura, s), t - 0.02), w = leer(f.ancho, s), q = Math.max(0, Math.min(1, (t - c - 0.06) / (alto - c - 0.06))), entre = (a: number, b: number) => a + (b - a) * q;
    let piso = s < 0.2 || s > L - 0.2 ? 0.26 : 0.22; for (const r of ruedas) { const d = Math.abs(s - r); if (d <= arco + 0.001) piso = Math.max(piso, f.rueda + Math.sqrt(Math.max(0, arco * arco - d * d))); }
    const medio = Math.max(0.5, piso + 0.01), hombro = Math.max(medio + 0.01, c - 0.12);
    const l: Punto[] = [[w * 0.95, piso], [w, medio], [w, hombro], [w * 0.955, c], [entre(w * 0.86, f.anchoTecho + 0.02), entre(c + (t - c) * 0.5, t - 0.06)], [entre(w * 0.5, f.anchoTecho * 0.75), t - 0.008], [0, t]];
    return { q, p: [...l, ...l.slice(0, 6).reverse().map(([x, y]): Punto => [-x, y])] };
  };
  const C = S.map(costilla), N = 13, P = C.map((c, i) => c.p.map(([x, y]) => [x, y, L / 2 - S[i]]));
  // normales suaves: cada punto promedia las caras que lo rodean
  const normal = P.map((l) => l.map(() => [0, 0, 0]));
  for (let i = 0; i + 1 < P.length; i++) for (let k = 0; k + 1 < N; k++) {
    const [a, b, c, d] = [P[i][k], P[i + 1][k], P[i + 1][k + 1], P[i][k + 1]], u = [0, 1, 2].map((j) => c[j] - a[j]), v = [0, 1, 2].map((j) => d[j] - b[j]);
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], h = Math.hypot(...n) || 1, mx = a[0] + c[0], my = a[1] + c[1] - 1.1, sg = (n[0] * mx + n[1] * my < 0 ? -1 : 1) / h;
    for (const q of [normal[i][k], normal[i + 1][k], normal[i + 1][k + 1], normal[i][k + 1]]) for (let j = 0; j < 3; j++) q[j] += n[j] * sg;
  }
  for (let i = 0; i + 1 < P.length; i++) for (let k = 0; k + 1 < N; k++) {
    const j = Math.min(k, 11 - k), costado = j < 3 || (j === 3 && Math.max(C[i].q, C[i + 1].q) > 0.02);
    const v = [[i, k], [i + 1, k], [i + 1, k + 1], [i, k + 1]].map(([a, b]) => { const p = P[a][b], n = normal[a][b], h = Math.hypot(...n) || 1; return m.punto(p[0], p[1], p[2], n[0] / h, n[1] / h, n[2] / h, ...uv(costado ? enCostado(S[a], p[1]) : enArriba(S[a], p[0]))); });
    m.i.push(v[0], v[1], v[2], v[0], v[2], v[3]);
  }
  // tapas de adelante y de atrás
  for (const [l, lugar, z] of [[P[0], enFrente, 1], [P[P.length - 1], enCola, -1]] as const) {
    const v = l.map((p) => m.punto(p[0], p[1], p[2], p[0] * 0.3, 0.12, z, ...uv(lugar(p[0], p[1]))));
    for (let k = 0; k < 6; k++) m.i.push(v[k], v[k + 1], v[11 - k], v[k], v[11 - k], v[12 - k]);
  }
  // lo negro de abajo, para que no se vea hueco por los guardabarros
  const x = 0.52, y0 = 0.17, y1 = 0.72, z0 = -L / 2 + 0.12, z1 = L / 2 - 0.12;
  for (const s of [x, -x]) m.cuadro([[s, y0, z0], [s, y0, z1], [s, y1, z1], [s, y1, z0]], [Math.sign(s), 0, 0], PLANO, [1, 1, 1]);
  m.cuadro([[-x, y0, z0], [x, y0, z0], [x, y0, z1], [-x, y0, z1]], [0, -1, 0], PLANO, [1, 1, 1]);
  // espejos
  const se = f.ventanas[0][0][0] + 0.1, ye = f.ventanas[0][0][1], we = leer(f.ancho, se) * 0.95, color = uv(enArriba(f.parabrisas[1] + 0.4, 0)), chapa: UV = [...color, ...color];
  for (const l of [1, -1]) {
    const a = we * l, b = (we + 0.17) * l, z = L / 2 - se, q = (xx: number, y: number, zz: number) => [xx, ye + y, z + zz];
    m.cuadro([q(a, 0, 0.09), q(b, 0, 0.04), q(b, 0.12, 0.04), q(a, 0.13, 0.09)], [0, 0, 1], chapa, [1, 1, 1]);
    m.cuadro([q(a, 0, -0.03), q(b, 0, -0.03), q(b, 0.12, -0.03), q(a, 0.13, -0.03)], [0, 0, -1], PLANO, [1, 1, 1]);
    m.cuadro([q(a, 0.13, 0.09), q(b, 0.12, 0.04), q(b, 0.12, -0.03), q(a, 0.13, -0.03)], [0, 1, 0], chapa, [1, 1, 1]);
    m.cuadro([q(b, 0, 0.04), q(b, 0, -0.03), q(b, 0.12, -0.03), q(b, 0.12, 0.04)], [l, 0, 0], chapa, [1, 1, 1]);
  }
  if (conRuedas) for (const r of lugarDeRuedas(modelo)) rueda(m, modelo, r.x, r.z, r.lado);
  return m;
}
