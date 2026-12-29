/**
 * Las vistas: lo que cada sistema (`src/reglas/sistemas/`) dibuja, hace sonar y deja hacer. Una por archivo, anotada
 * acá con una línea. Así no hace falta tocar `principal.ts` para sumar algo.
 */
import type { Autos3D } from '../dibujo/autos';
import type { Ciudad3D } from '../dibujo/ciudad3d';
import type { Escena } from '../dibujo/escena';
import type { Gente, Horda } from '../dibujo/personajes';
import type { Sangre } from '../dibujo/sangre';
import type { Accion } from '../pantallas/acciones';
import type { Hud } from '../pantallas/hud';
import type { Sonido } from '../pantallas/sonido';
import type { Partida } from '../red/partida';
import type { Ciudad } from '../reglas/ciudad';
import type { Foto, Orden, Suceso } from '../reglas/mundo';
import { VistaVoz } from './voz';
import { VistaPoblacion } from './poblacion';
import { VistaAgonia } from './agonia';
import { VistaCuerpos } from './cuerpos';
import { VistaSangre } from './sangre';
import { VistaPisos } from './pisos';
import { VistaAutos } from './autos';
import { VistaArmas } from './armas';

import { VistaAberturas } from './aberturas';
import { VistaVida } from './vida';

export interface Contexto {
  ciudad: Ciudad; escena: Escena; ciudad3d: Ciudad3D; horda: Horda; gente: Gente; autos: Autos3D; sangre: Sangre; sonido: Sonido; hud: Hud;
  /** El nombre que se ve sobre cada uno de los demás. */
  etiquetas: ReadonlyMap<string, HTMLElement>;
  /** Dónde está el personaje de esta pantalla. */
  yo: { x: number; z: number; r: number; anim: string; luz: boolean };
  readonly partida: Partida | null;
  readonly foto: Foto | null;
  /** Vivo, sin pausa y sin la animación del comienzo. */
  readonly jugando: boolean;
  /** Qué auto maneja, o -1. */
  readonly auto: number;
  /** Se está jugando con los dedos. */
  readonly tactil: boolean;
  orden(o: Orden): void;
  /** Atajo para pedirle algo al sistema `s`. */
  hacer(s: string, que: string, id?: number, v?: number): void;
  /** Volumen (0 a 1) y lado (-1 a 1) de algo que suena en un punto. `alcance`: a cuántos metros se deja de oír en la calle (30 si no se dice). Las paredes ya lo apagan. */
  vol(x: number, z: number, alcance?: number): number;
  lado(x: number, z: number): number;
}
export type SucesoDeSistema = Extract<Suceso, { s: 'sis' }>;
export interface Vista {
  /** Llegó una foto del mundo; `mio` es lo que mandó su sistema. */
  recibir?(mio: unknown, f: Foto): void;
  /** Un suceso de su sistema (`de` es su nombre). */
  suceso?(s: SucesoDeSistema): void;
  /** Cada cuadro, jugando. */
  cuadro?(dt: number): void;
  /** Lo que se puede hacer acá: la más cercana queda en la E y las demás en el menú de la T. */
  acciones?(): Accion[];
  /** Una tecla apretada (o soltada). Devuelve true si era suya. */
  tecla?(code: string, baja: boolean): boolean;
  /** Cuánto camina: 1 normal, 0 clavado en el lugar (trepando, sentado). */
  paso?(): number;
  /** Tiene las manos ocupadas (arrastra algo, está en el piso): no pega, no empuja y no revisa. */
  manos?(): boolean;
  /** Si lo que hay en la mano dispara: hasta dónde llega y cuánto tarda en poder tirar de nuevo. Lo demás del golpe (apuntar, avisar) es igual. */
  tiro?(): { alcance: number; pausa: number } | null;
  /** Terminó la partida: dejar todo limpio para la próxima. */
  terminar?(): void;
}

export const crearVistas = (_c: Contexto): Record<string, Vista> => ({
  autos: new VistaAutos(_c),
  armas: new VistaArmas(_c),
  aberturas: new VistaAberturas(_c),
  // nombre: new ClaseVista(_c),   (el mismo nombre que su sistema)
  voz: new VistaVoz(_c),
  poblacion: new VistaPoblacion(),
  pisos: new VistaPisos(_c),
  vida: new VistaVida(_c),
  cuerpos: new VistaCuerpos(_c),
  sangre: new VistaSangre(_c),
  agonia: new VistaAgonia(_c),
});
