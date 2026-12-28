/** Todo lo que se puede llevar en la mochila. Para sumar un objeto: agregalo acá y, si se encuentra, en BOTIN. */
import { elegir, type Azar } from './azar';

export interface Objeto {
  nombre: string;
  icono: string;
  peso: number;
  come?: number;      // cuánta hambre saca
  toma?: number;      // cuánta sed saca
  cura?: number;      // cuánta vida devuelve
  venda?: boolean;    // corta la sangre
  aguante?: number;   // aire que devuelve
  arma?: { dano: number; alcance: number; cansa: number; golpes: number };
}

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
  palo: { nombre: 'Palo de escoba', icono: '🧹', peso: 0.8, arma: { dano: 22, alcance: 1.9, cansa: 7, golpes: 25 } },
  bate: { nombre: 'Bate', icono: '🏏', peso: 1.2, arma: { dano: 38, alcance: 1.9, cansa: 9, golpes: 60 } },
  llave: { nombre: 'Llave inglesa', icono: '🔧', peso: 1.4, arma: { dano: 34, alcance: 1.6, cansa: 8, golpes: 90 } },
  machete: { nombre: 'Machete', icono: '🔪', peso: 1, arma: { dano: 55, alcance: 1.8, cansa: 9, golpes: 50 } },
} satisfies Record<string, Objeto>;

export type IdObjeto = keyof typeof OBJETOS;
export const objeto = (id: IdObjeto): Objeto => OBJETOS[id];
export const esObjeto = (id: unknown): id is IdObjeto => typeof id === 'string' && Object.hasOwn(OBJETOS, id);
export const PUNOS = { dano: 11, alcance: 1.4, cansa: 5, golpes: Infinity };
export const PESO_MAXIMO = 14;

export interface Cosa { o: IdObjeto; n: number; uso?: number }   // uso: golpes que le quedan a un arma

/** Qué se puede encontrar en cada tipo de lugar (repetir uno lo hace más probable). */
export const BOTIN: Record<string, { nombre: string; cantidad: [number, number]; cosas: IdObjeto[] }> = {
  farmacia: { nombre: 'Farmacia', cantidad: [2, 4], cosas: ['venda', 'venda', 'venda', 'botiquin', 'agua', 'pilas'] },
  clinica: { nombre: 'Clínica', cantidad: [1, 4], cosas: ['venda', 'venda', 'botiquin', 'botiquin', 'agua'] },
  almacen: { nombre: 'Almacén', cantidad: [2, 5], cosas: ['chipa', 'lata', 'lata', 'galletitas', 'agua', 'agua', 'gaseosa', 'mandioca', 'pilas', 'terere', 'palo'] },
  comida: { nombre: 'Bar', cantidad: [1, 4], cosas: ['chipa', 'chipa', 'reviro', 'mandioca', 'gaseosa', 'agua', 'terere'] },
  ferreteria: { nombre: 'Ferretería', cantidad: [2, 4], cosas: ['llave', 'machete', 'palo', 'pilas', 'pilas', 'nafta', 'radio'] },
  policia: { nombre: 'Comisaría', cantidad: [2, 4], cosas: ['radio', 'radio', 'bate', 'botiquin', 'pilas', 'pilas'] },
  nafta: { nombre: 'Estación de servicio', cantidad: [2, 4], cosas: ['nafta', 'nafta', 'gaseosa', 'galletitas', 'llave'] },
  ropa: { nombre: 'Tienda', cantidad: [0, 2], cosas: ['venda', 'agua', 'galletitas', 'pilas', 'bate'] },
  auto: { nombre: 'Auto abandonado', cantidad: [0, 3], cosas: ['agua', 'galletitas', 'nafta', 'llave', 'pilas', 'venda', 'palo', 'radio'] },
  tacho: { nombre: 'Tacho', cantidad: [0, 2], cosas: ['chipa', 'gaseosa', 'palo', 'pilas'] },
  // adentro de las casas
  heladera: { nombre: 'Heladera', cantidad: [0, 2], cosas: ['agua', 'gaseosa', 'mandioca', 'reviro', 'terere', 'chipa'] },
  alacena: { nombre: 'Alacena', cantidad: [0, 2], cosas: ['lata', 'galletitas', 'chipa', 'lata', 'pilas'] },
  ropero: { nombre: 'Ropero', cantidad: [0, 1], cosas: ['venda', 'pilas', 'bate', 'palo', 'galletitas'] },
  banio: { nombre: 'Botiquín del baño', cantidad: [0, 2], cosas: ['venda', 'venda', 'venda', 'botiquin'] },
  cajonera: { nombre: 'Cajones', cantidad: [0, 1], cosas: ['pilas', 'galletitas', 'venda', 'radio'] },
  deposito: { nombre: 'Depósito', cantidad: [0, 2], cosas: ['lata', 'agua', 'llave', 'palo', 'nafta', 'pilas', 'machete'] },
  altar: { nombre: 'Altar', cantidad: [2, 3], cosas: ['agua', 'venda', 'chipa', 'chipa'] },
  bolso: { nombre: 'Bolso', cantidad: [0, 0], cosas: [] },
};

export function armarBotin(tipo: string, r: Azar): Cosa[] {
  const b = BOTIN[tipo]; const n = b.cantidad[0] + Math.floor(r() * (b.cantidad[1] - b.cantidad[0] + 1));
  const l: Cosa[] = [];
  for (let i = 0; i < n; i++) sumarCosa(l, { o: elegir(r, b.cosas), n: 1 });
  return l;
}
export const pesoDe = (l: Cosa[]) => l.reduce((s, c) => s + objeto(c.o).peso * c.n, 0);
export const cuantas = (l: Cosa[], o: IdObjeto) => l.reduce((s, c) => s + (c.o === o ? c.n : 0), 0);
export function sumarCosa(l: Cosa[], c: Cosa) {
  const igual = objeto(c.o).arma ? undefined : l.find((x) => x.o === c.o);
  if (igual) igual.n += c.n; else l.push({ ...c });
}
export function restarCosa(l: Cosa[], o: IdObjeto, n = 1) {
  for (let i = l.length - 1; i >= 0 && n > 0; i--) {
    if (l[i].o !== o) continue;
    const saco = Math.min(n, l[i].n); l[i].n -= saco; n -= saco;
    if (l[i].n <= 0) l.splice(i, 1);
  }
}
