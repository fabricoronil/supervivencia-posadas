/** Lo que se dicen el juego y quien lleva la partida: otro jugador (`enlinea.ts`) o un servidor (`servidor.ts`). */
import type { Foto, Orden, Presente, Punto } from '../reglas/mundo';
import type { Senal } from './senales';

export const VERSION = 10;   // subila si cambian los mensajes o el mapa: evita mezclar versiones distintas del juego
export const SILENCIO = 9000;    // si alguien no da señales por este rato (en milésimas), se fue
/** `k` es el secreto que guarda cada navegador para que un servidor lo reconozca al volver. Nunca se les manda a los demás. */
export type AlAnfitrion = { t: 'mirar'; v: number; k?: string } | { t: 'hola'; v: number; k?: string; n: string; m: number; s?: Punto | null } | { t: 'yo'; x: number; z: number; r: number; a: string; l: boolean } | { t: 'orden'; o: Orden } | { t: 'aca' } | { t: 'voz'; a: string; d: Senal };
export type DelAnfitrion = { t: 'presentes'; js: Presente[]; /** ya jugó acá: sigue donde quedó, sin elegir */ sigue?: boolean } | { t: 'bienvenida'; id: string } | { t: 'foto'; f: Foto } | { t: 'no'; motivo: string } | { t: 'voz'; de: string; d: Senal };

/** Lo que casi nunca cambia: un servidor lo manda solo cuando cambió, y el juego se queda con lo último que llegó. */
export const LENTOS = ['autos', 'misiones', 'vacios', 'puertas', 'tapias', 'bolsos'] as const;
export type FotoCorta = Omit<Foto, (typeof LENTOS)[number]> & Partial<Foto>;   // de `extra` van solo los sistemas que cambiaron
export type DelServidor = Exclude<DelAnfitrion, { t: 'foto' }> | { t: 'foto'; f: FotoCorta };

/** Un servidor, como sale en la lista para elegir. */
export interface Servidor { id: string; nombre: string; detalle: string; conectados: number; cupo: number }
export interface ListaServidores { v: number; servidores: Servidor[] }
