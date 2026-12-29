/** Todo lo que se puede llevar en la mochila. Para sumar un objeto: agregalo acá y, si se encuentra, en BOTIN. */
import { elegir, type Azar } from './azar';
import type { Parte, Zona } from './ropa';

export interface Objeto {
  nombre: string;
  icono: string;
  peso: number;
  come?: number;      // cuánta hambre saca
  toma?: number;      // cuánta sed saca
  cura?: number;      // cuánta vida devuelve
  venda?: boolean;    // corta la sangre
  aguante?: number;   // aire que devuelve
  desinfecta?: boolean;   // baja el riesgo de los rasguños
  pastilla?: boolean;     // también, y frena un poco la fiebre
  /** Cuánto cuida (de 0 a 1), qué partes cubre y, si es una mochila, cuántos kilos más deja llevar. */
  ropa?: { parte: Parte; cubre: Zona[]; rasguno: number; mordida: number; carga?: number };
  arma?: { dano: number; alcance: number; cansa: number; golpes: number };
  /** Un arma que dispara (`arma` es para llevarla en la mano). */
  fuego?: Fuego;
  /** Un cargador: cuántas balas le entran. */
  cargador?: number;
}
/** caben: balas que entran · cargador: con qué se recarga (si no tiene, van de a una) · desvio: cuánto se va el tiro, en radianes · empuje y tumba: al que le da. */
export interface Fuego { bala: 'balas' | 'cartuchos'; cargador?: 'cargador'; caben: number; dano: number; alcance: number; pausa: number; ruido: number; recarga: number; perdigones: number; desvio: number; empuje: number; tumba: number }

export const OBJETOS = {
  chipa: { nombre: 'Chipa', icono: '🥯', peso: 0.2, come: 18 },
  reviro: { nombre: 'Reviro', icono: '🍲', peso: 0.5, come: 35 },
  lata: { nombre: 'Lata de arvejas', icono: '🥫', peso: 0.5, come: 28 },
  mandioca: { nombre: 'Mandioca hervida', icono: '🥔', peso: 0.6, come: 30 },
  galletitas: { nombre: 'Galletitas', icono: '🍪', peso: 0.2, come: 14, toma: -4 },
  agua: { nombre: 'Botella de agua', icono: '💧', peso: 0.6, toma: 45 },
  gaseosa: { nombre: 'Gaseosa', icono: '🥤', peso: 0.6, toma: 30, come: 6 },
  terere: { nombre: 'Tereré', icono: '🧉', peso: 0.8, toma: 40, aguante: 60 },
  venda: { nombre: 'Venda', icono: '🩹', peso: 0.1, venda: true, cura: 8 },
  botiquin: { nombre: 'Botiquín', icono: '🧰', peso: 1, venda: true, cura: 55 },
  pilas: { nombre: 'Pilas', icono: '🔋', peso: 0.1 },
  radio: { nombre: 'Radio portátil', icono: '📻', peso: 1 },
  nafta: { nombre: 'Bidón de nafta', icono: '⛽', peso: 4 },
  bidonvacio: { nombre: 'Bidón vacío', icono: '🛢️', peso: 0.5 },
  manguera: { nombre: 'Manguera', icono: '➰', peso: 0.5 },
  trapo: { nombre: 'Trapo', icono: '🧻', peso: 0.1, venda: true },
  alcohol: { nombre: 'Alcohol', icono: '🧴', peso: 0.3, desinfecta: true },
  pastillas: { nombre: 'Antibióticos', icono: '💊', peso: 0.1, pastilla: true },
  fosforos: { nombre: 'Fósforos', icono: '🔥', peso: 0.1 },
  lavandina: { nombre: 'Lavandina', icono: '🧴', peso: 0.8 },
  lampazo: { nombre: 'Lampazo', icono: '🧹', peso: 1 },
  tabla: { nombre: 'Tabla', icono: '🪵', peso: 1 },
  clavos: { nombre: 'Clavos', icono: '📌', peso: 0.2 },
  rueda: { nombre: 'Rueda de auxilio', icono: '🛞', peso: 6 },
  repuestos: { nombre: 'Repuestos de motor', icono: '⚙️', peso: 2 },
  alambre: { nombre: 'Alambre', icono: '➰', peso: 0.1 },
  bateria: { nombre: 'Batería de auto', icono: '🔋', peso: 5 },
  llaveauto: { nombre: 'Llave de auto', icono: '🔑', peso: 0.1 },
  llavecasa: { nombre: 'Llave de casa', icono: '🗝️', peso: 0.1 },
  palo: { nombre: 'Palo de escoba', icono: '🧹', peso: 0.8, arma: { dano: 22, alcance: 1.9, cansa: 7, golpes: 25 } },
  bate: { nombre: 'Bate', icono: '🏏', peso: 1.2, arma: { dano: 38, alcance: 1.9, cansa: 9, golpes: 60 } },
  llave: { nombre: 'Llave inglesa', icono: '🔧', peso: 1.4, arma: { dano: 34, alcance: 1.6, cansa: 8, golpes: 90 } },
  machete: { nombre: 'Machete', icono: '🔪', peso: 1, arma: { dano: 55, alcance: 1.8, cansa: 9, golpes: 50 } },
  cuchillo: { nombre: 'Cuchillo', icono: '🔪', peso: 0.3, arma: { dano: 28, alcance: 1.5, cansa: 5, golpes: 20 } },
  destornillador: { nombre: 'Destornillador', icono: '🪛', peso: 0.2, arma: { dano: 24, alcance: 1.4, cansa: 5, golpes: 25 } },
  martillo: { nombre: 'Martillo', icono: '🔨', peso: 1, arma: { dano: 32, alcance: 1.5, cansa: 7, golpes: 80 } },
  palanca: { nombre: 'Palanca', icono: '🔧', peso: 1.3, arma: { dano: 36, alcance: 1.7, cansa: 8, golpes: 120 } },
  lanza: { nombre: 'Lanza', icono: '🔱', peso: 1.2, arma: { dano: 44, alcance: 2.5, cansa: 8, golpes: 18 } },
  hacha: { nombre: 'Hacha', icono: '🪓', peso: 1.8, arma: { dano: 64, alcance: 1.8, cansa: 12, golpes: 110 } },
  pistola: { nombre: 'Pistola 9 mm', icono: '🔫', peso: 1, arma: { dano: 14, alcance: 1.4, cansa: 5, golpes: 100 }, fuego: { bala: 'balas', cargador: 'cargador', caben: 15, dano: 42, alcance: 34, pausa: 0.34, ruido: 95, recarga: 1.8, perdigones: 1, desvio: 0.034, empuje: 2.5, tumba: 0.15 } },
  escopeta: { nombre: 'Escopeta', icono: '🔫', peso: 3.2, arma: { dano: 15, alcance: 1.6, cansa: 7, golpes: 100 }, fuego: { bala: 'cartuchos', caben: 5, dano: 21, alcance: 17, pausa: 0.95, ruido: 95, recarga: 0.7, perdigones: 8, desvio: 0.075, empuje: 8, tumba: 0.7 } },
  cargador: { nombre: 'Cargador 9 mm', icono: '▮', peso: 0.25, cargador: 15 },
  balas: { nombre: 'Balas 9 mm', icono: '•', peso: 0.012 },
  cartuchos: { nombre: 'Cartuchos de escopeta', icono: '▪', peso: 0.045 },
  llavearmero: { nombre: 'Llave del armero', icono: '🗝️', peso: 0.1 },
  tronco: { nombre: 'Tronco', icono: '🪵', peso: 4.5 },
  serrucho: { nombre: 'Serrucho', icono: '🪚', peso: 0.7 },
  batepuas: { nombre: 'Bate con clavos', icono: '🏏', peso: 1.4, arma: { dano: 50, alcance: 1.9, cansa: 9, golpes: 45 } },
  pala: { nombre: 'Pala', icono: '⛏️', peso: 1.8, arma: { dano: 40, alcance: 2, cansa: 11, golpes: 70 } },
  remera: { nombre: 'Remera', icono: '👕', peso: 0.2, ropa: { parte: 'torso', cubre: ['torso'], rasguno: 0.15, mordida: 0.05 } },
  camisa: { nombre: 'Camisa', icono: '👔', peso: 0.3, ropa: { parte: 'torso', cubre: ['torso', 'brazos'], rasguno: 0.25, mordida: 0.1 } },
  campera: { nombre: 'Campera', icono: '🧥', peso: 1.2, ropa: { parte: 'torso', cubre: ['torso', 'brazos'], rasguno: 0.55, mordida: 0.35 } },
  chaleco: { nombre: 'Chaleco policial', icono: '🦺', peso: 3, ropa: { parte: 'torso', cubre: ['torso'], rasguno: 0.95, mordida: 0.85 } },
  pantalon: { nombre: 'Pantalón', icono: '👖', peso: 0.6, ropa: { parte: 'piernas', cubre: ['piernas'], rasguno: 0.45, mordida: 0.25 } },
  zapatillas: { nombre: 'Zapatillas', icono: '👟', peso: 0.6, ropa: { parte: 'pies', cubre: ['pies'], rasguno: 0.5, mordida: 0.4 } },
  borcegos: { nombre: 'Borcegos', icono: '🥾', peso: 1.2, ropa: { parte: 'pies', cubre: ['pies'], rasguno: 0.95, mordida: 0.9 } },
  gorra: { nombre: 'Gorra', icono: '🧢', peso: 0.1, ropa: { parte: 'cabeza', cubre: ['cabeza'], rasguno: 0.2, mordida: 0.1 } },
  sombrero: { nombre: 'Sombrero de paja', icono: '👒', peso: 0.2, ropa: { parte: 'cabeza', cubre: ['cabeza'], rasguno: 0.3, mordida: 0.15 } },
  mochilita: { nombre: 'Mochila chica', icono: '🎒', peso: 0.5, ropa: { parte: 'espalda', cubre: [], rasguno: 0, mordida: 0, carga: 6 } },
  // para cocinar, y lo que sale (reglas/comidas.ts)
  arroz: { nombre: 'Arroz', icono: '🍚', peso: 0.5 },
  fideos: { nombre: 'Fideos', icono: '🍝', peso: 0.4 },
  huevos: { nombre: 'Huevos', icono: '🥚', peso: 0.4 },
  carne: { nombre: 'Carne cruda', icono: '🥩', peso: 0.8 },
  yerba: { nombre: 'Yerba', icono: '🌿', peso: 0.5 },
  botella: { nombre: 'Botella vacía', icono: '🍾', peso: 0.1 },
  vela: { nombre: 'Vela', icono: '🕯️', peso: 0.1 },
  guiso: { nombre: 'Guiso de arroz', icono: '🍲', peso: 0.8, come: 60, toma: 8 },
  tallarines: { nombre: 'Fideos con tuco', icono: '🍝', peso: 0.7, come: 48, toma: 5 },
  fritos: { nombre: 'Huevos fritos', icono: '🍳', peso: 0.3, come: 30 },
  asado: { nombre: 'Asado', icono: '🍖', peso: 0.7, come: 65 },
  mandiofrita: { nombre: 'Mandioca frita', icono: '🍟', peso: 0.5, come: 42 },
  mate: { nombre: 'Mate', icono: '🧉', peso: 0.6, toma: 40, aguante: 70 },
  mochilon: { nombre: 'Mochila de viaje', icono: '🎒', peso: 1, ropa: { parte: 'espalda', cubre: [], rasguno: 0, mordida: 0, carga: 12 } },
} satisfies Record<string, Objeto>;

export type IdObjeto = keyof typeof OBJETOS;
export const objeto = (id: IdObjeto): Objeto => OBJETOS[id];
export const esObjeto = (id: unknown): id is IdObjeto => typeof id === 'string' && Object.hasOwn(OBJETOS, id);
export const PUNOS = { dano: 11, alcance: 1.4, cansa: 5, golpes: Infinity };
export const PESO_BASE = 8;   // sin mochila: lo que entra en los bolsillos y las manos

/** uso: golpes que le quedan a un arma, o de 0 a 100 cómo está la ropa · c: color de la ropa, o qué auto abre una llave · de: el auto (o la comisaría) que abre una llave · b: balas que tiene adentro */
export interface Cosa { o: IdObjeto; n: number; uso?: number; c?: number; de?: number; b?: number }
/** Las cosas que no se apilan: cada una tiene su propio desgaste, color o cerradura. */
export const esUnica = (c: Cosa) => !!(objeto(c.o).arma || objeto(c.o).ropa || c.de !== undefined || c.b !== undefined);

/** Qué se puede encontrar en cada tipo de lugar (repetir uno lo hace más probable). */
export const BOTIN: Record<string, { nombre: string; cantidad: [number, number]; cosas: IdObjeto[] }> = {
  farmacia: { nombre: 'Farmacia', cantidad: [2, 4], cosas: ['venda', 'venda', 'venda', 'botiquin', 'agua', 'alcohol', 'alcohol', 'pastillas', 'pastillas'] },
  clinica: { nombre: 'Clínica', cantidad: [1, 4], cosas: ['venda', 'venda', 'botiquin', 'botiquin', 'agua', 'pastillas', 'pastillas', 'alcohol'] },
  almacen: { nombre: 'Almacén', cantidad: [2, 5], cosas: ['chipa', 'lata', 'lata', 'galletitas', 'agua', 'agua', 'gaseosa', 'mandioca', 'pilas', 'terere', 'palo', 'alcohol', 'cuchillo', 'fosforos', 'lavandina'] },
  comida: { nombre: 'Bar', cantidad: [1, 4], cosas: ['chipa', 'chipa', 'reviro', 'mandioca', 'gaseosa', 'agua', 'terere', 'lavandina'] },
  ferreteria: { nombre: 'Ferretería', cantidad: [3, 6], cosas: ['llave', 'machete', 'martillo', 'martillo', 'destornillador', 'destornillador', 'clavos', 'clavos', 'tabla', 'tabla', 'manguera', 'pilas', 'pilas', 'radio', 'bidonvacio', 'repuestos', 'palanca', 'alambre', 'hacha', 'hacha', 'serrucho', 'pala', 'lampazo'] },
  policia: { nombre: 'Comisaría', cantidad: [2, 4], cosas: ['radio', 'radio', 'bate', 'botiquin', 'pilas', 'pilas', 'chaleco', 'borcegos', 'balas'] },
  armero: { nombre: 'Armero', cantidad: [0, 0], cosas: [] },   // lo llena armarBotin
  locker: { nombre: 'Locker', cantidad: [1, 2], cosas: ['chaleco', 'borcegos', 'camisa', 'pantalon', 'balas', 'balas', 'cargador', 'pilas', 'venda', 'galletitas', 'mochilita'] },
  nafta: { nombre: 'Estación de servicio', cantidad: [2, 4], cosas: ['nafta', 'nafta', 'bidonvacio', 'manguera', 'rueda', 'repuestos', 'gaseosa', 'llave', 'bateria', 'palanca'] },
  ropa: { nombre: 'Tienda', cantidad: [1, 3], cosas: ['remera', 'camisa', 'campera', 'pantalon', 'zapatillas', 'gorra', 'mochilita', 'mochilon', 'agua', 'bate'] },
  auto: { nombre: 'Baúl del auto', cantidad: [0, 3], cosas: ['agua', 'galletitas', 'rueda', 'llave', 'pilas', 'venda', 'palo', 'radio', 'destornillador', 'bidonvacio', 'trapo', 'palanca'] },
  tacho: { nombre: 'Tacho', cantidad: [0, 2], cosas: ['chipa', 'gaseosa', 'palo', 'pilas', 'trapo', 'tabla'] },
  // adentro de las casas
  heladera: { nombre: 'Heladera', cantidad: [0, 2], cosas: ['agua', 'gaseosa', 'mandioca', 'reviro', 'terere', 'chipa', 'huevos', 'carne'] },
  alacena: { nombre: 'Alacena', cantidad: [0, 2], cosas: ['lata', 'galletitas', 'chipa', 'lata', 'pilas', 'cuchillo', 'arroz', 'fideos', 'yerba', 'vela', 'fosforos'] },
  ropero: { nombre: 'Ropero', cantidad: [0, 2], cosas: ['remera', 'camisa', 'campera', 'pantalon', 'zapatillas', 'gorra', 'mochilita', 'bate', 'trapo'] },
  banio: { nombre: 'Botiquín del baño', cantidad: [0, 2], cosas: ['venda', 'venda', 'trapo', 'botiquin', 'alcohol', 'pastillas', 'lavandina', 'lampazo'] },
  cajonera: { nombre: 'Cajones', cantidad: [0, 1], cosas: ['pilas', 'galletitas', 'venda', 'radio', 'destornillador', 'clavos', 'alambre', 'fosforos'] },
  deposito: { nombre: 'Depósito', cantidad: [0, 2], cosas: ['lata', 'llave', 'palo', 'nafta', 'machete', 'martillo', 'clavos', 'tabla', 'tabla', 'manguera', 'repuestos', 'rueda', 'palanca', 'alambre', 'hacha', 'serrucho', 'pala', 'lampazo'] },
  altar: { nombre: 'Altar', cantidad: [2, 3], cosas: ['agua', 'venda', 'chipa', 'chipa'] },
  mesaluz: { nombre: 'Mesita de luz', cantidad: [0, 1], cosas: ['pastillas', 'pilas', 'vela', 'galletitas', 'trapo'] },
  lavarropas: { nombre: 'Lavarropas', cantidad: [0, 2], cosas: ['remera', 'camisa', 'pantalon', 'trapo', 'trapo'] },
  taller: { nombre: 'Banco de trabajo', cantidad: [1, 3], cosas: ['martillo', 'destornillador', 'llave', 'clavos', 'clavos', 'tabla', 'manguera', 'repuestos'] },
  juguetes: { nombre: 'Baúl de juguetes', cantidad: [0, 1], cosas: ['pilas', 'galletitas', 'trapo', 'bate'] },
  valija: { nombre: 'Valija', cantidad: [1, 3], cosas: ['remera', 'pantalon', 'zapatillas', 'campera', 'agua', 'galletitas', 'venda'] },
  parrilla: { nombre: 'Parrilla', cantidad: [0, 1], cosas: ['carne', 'cuchillo', 'alcohol'] },
  altarcito: { nombre: 'Altar del Gauchito Gil', cantidad: [1, 2], cosas: ['vela', 'vela', 'agua', 'chipa'] },
  bolso: { nombre: 'Bolso', cantidad: [0, 0], cosas: [] },
  cuerpo: { nombre: 'Zombi caído', cantidad: [0, 0], cosas: [] },
};

const TELAS = [0x8c3a2e, 0x2f4a6b, 0x4d5b3a, 0x3a3a40, 0xb8a888, 0x6b4a34, 0x2f6b66, 0x7a5a86];
/** Una cosa sin usar. La ropa sale de cualquier color. */
export function nueva(o: IdObjeto, r: Azar): Cosa {
  const q = objeto(o);
  return { o, n: 1, ...(q.arma ? { uso: q.arma.golpes } : {}), ...(q.ropa ? { uso: 100, c: elegir(r, TELAS) } : {}), ...(q.fuego || q.cargador ? { b: Math.floor(r() * ((q.fuego?.caben ?? q.cargador!) + 1)) } : {}) };
}
export function armarBotin(tipo: string, r: Azar): Cosa[] {
  if (tipo === 'armero') return armarArmero(r);
  const b = BOTIN[tipo]; const n = b.cantidad[0] + Math.floor(r() * (b.cantidad[1] - b.cantidad[0] + 1));
  const l: Cosa[] = [];
  for (let i = 0; i < n; i++) {
    const c = nueva(elegir(r, b.cosas), r);
    if (c.o === 'balas') c.n = 4 + Math.floor(r() * 9);
    sumarCosa(l, c);
  }
  // rarísimo: alguien tenía una en su casa
  if ((tipo === 'cajonera' || tipo === 'ropero') && r() < 0.006) l.push({ ...nueva('pistola', r), b: 3 + Math.floor(r() * 6) });
  return l;
}
/** Lo que guarda el armero de una comisaría: es casi el único lugar con armas de fuego. */
function armarArmero(r: Azar): Cosa[] {
  const l: Cosa[] = [{ ...nueva('pistola', r), b: 15 }];
  for (let i = 0; i < 2; i++) l.push({ o: 'cargador', n: 1, b: 15 });
  sumarCosa(l, { o: 'balas', n: 12 + Math.floor(r() * 14) });
  if (r() < 0.65) l.push({ ...nueva('escopeta', r), b: 5 }, { o: 'cartuchos', n: 6 + Math.floor(r() * 7) });
  if (r() < 0.6) l.push(nueva('chaleco', r));
  return l;
}
export const pesoDe = (l: Cosa[]) => l.reduce((s, c) => s + objeto(c.o).peso * c.n, 0);
export const cuantas = (l: Cosa[], o: IdObjeto) => l.reduce((s, c) => s + (c.o === o ? c.n : 0), 0);
export function sumarCosa(l: Cosa[], c: Cosa) {
  const igual = esUnica(c) ? undefined : l.find((x) => x.o === c.o);
  if (igual) igual.n += c.n; else l.push({ ...c });
}
export function restarCosa(l: Cosa[], o: IdObjeto, n = 1) {
  for (let i = l.length - 1; i >= 0 && n > 0; i--) {
    if (l[i].o !== o) continue;
    const saco = Math.min(n, l[i].n); l[i].n -= saco; n -= saco;
    if (l[i].n <= 0) l.splice(i, 1);
  }
}
