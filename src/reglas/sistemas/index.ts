/**
 * Los sistemas: cada parte grande del juego (ventanas, cuerpos, armas de fuego…) vive en su propio archivo de esta
 * carpeta y se anota acá con una línea. Así varios pueden sumar cosas sin tocar todos el mismo `mundo.ts`.
 *
 * Un sistema es una clase que recibe el Mundo y hace lo que necesite de todo lo de abajo (todo es opcional).
 * Lo que manda en `foto` llega a la pantalla en `foto.extra[nombre]`, y ahí lo usa su vista (`src/vistas/`).
 * Lo que pide la pantalla llega con `{ o: 'hacer', s: nombre, que, id, v }`: puede venir de otra computadora, así que
 * se revisa siempre (distancia, que exista, que esté vivo).
 */
import { Poblacion } from './poblacion';
import { Aberturas } from './aberturas';
import type { Jugador, Mundo, Zombi } from '../mundo';
import { Voz } from './voz';
import { Agonia } from './agonia';
import { Cuerpos } from './cuerpos';
import { SangreEnElPiso } from './sangre';
import { Pisos } from './pisos';
import { Autos } from './autos';
import { Armas } from './armas';
import { Vida } from './vida';

export interface Pedido { que: string; id: number; v: number }
export interface Sistema {
  /** Lo que pidió un jugador vivo. */
  hacer?(j: Jugador, q: Pedido): void;
  /** Pasa el tiempo: 20 veces por segundo. */
  paso?(dt: number): void;
  /** Lo que tiene que ver la pantalla de `j`. Va por internet a cada rato: corto, y siempre igual si nada cambió. */
  foto?(j: Jugador | undefined): unknown;
  /** Lo que se guarda para seguir otro día, y cómo se recupera. Lo guardado puede ser viejo o estar roto: revisarlo. */
  guardar?(): unknown;
  restaurar?(g: unknown): void;
  /** Un jugador entró o revivió, murió, o se fue. */
  nace?(j: Jugador): void;
  cae?(j: Jugador): void;
  seVa?(j: Jugador): void;
  /** Un zombi recién murió. */
  muere?(z: Zombi, j: Jugador): void;
  /** Algo sonó: `radio` es hasta dónde se oye en la calle, en metros. `llega`: cuánto se oye en otro lado (1 al lado, 0 nada), ya con las paredes. */
  ruido?(x: number, z: number, radio: number, llega: (x: number, z: number) => number): void;
}

export const crearSistemas = (_m: Mundo) => ({
  autos: new Autos(_m),
  aberturas: new Aberturas(_m),
  // nombre: new Clase(_m),
  pisos: new Pisos(_m),
  voz: new Voz(_m),
  armas: new Armas(_m),
  vida: new Vida(_m),
  poblacion: new Poblacion(_m),
  cuerpos: new Cuerpos(_m),
  sangre: new SangreEnElPiso(_m),
  agonia: new Agonia(_m),
});
export type Sistemas = ReturnType<typeof crearSistemas>;
export const listaDe = (s: Sistemas) => Object.entries(s) as [string, Sistema][];
