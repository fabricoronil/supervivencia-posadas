/**
 * El ruido: hasta dónde llega cada cosa, y cuánto tapan las paredes, las puertas y ventanas cerradas y la lluvia.
 * Los números son los metros a los que lo oye un zombi en la calle, de día, sin nada en el medio.
 */
import { clima } from './clima';
import { DENTRO, PUERTA, SOLIDO, TAPA, type Ciudad } from './ciudad';
import { CERRADA } from './interiores';

export const RUIDO = {
  paso: 4, correr: 12, golpe: 7, revisar: 3, puerta: 5, golpePuerta: 14, puertaRota: 22, vidrio: 22, hachazo: 25, martillar: 18,
  forzar: 8, motor: 18, choque: 16, alarma: 70, bocina: 60, tiro: 95, quejido: 8, gemido: 8, hablar: 10, radio: 60,
} as const;
/** El motor suena más cuanto más rápido va; el choque, cuanto más fuerte. */
export const ruidoDeMotor = (vel: number) => RUIDO.motor + Math.abs(vel) * 0.8;
export const ruidoDeChoque = (fuerza: number) => RUIDO.choque + fuerza * 1.6;

const PARED = 0.5, PUERTA_CERRADA = 0.7, VIDRIO = 0.75, EDIFICIO = 0.7;   // lo que queda después de cada una
const RODEA = 0.35, FONDO = 0.1;                           // en la calle el ruido da la vuelta a la manzana; adentro casi se pierde
const SALTO = 0.4, GRUESO = 2.5, LEJOS_PUERTA = 9;

/** De noche, sin tránsito ni gente, se oye un poco más; la lluvia tapa. */
export const alcanceDelRuido = (dia: number, hora: number) => (1 + 0.2 * (hora < 6 || hora > 21 ? 1 : 0)) * (1 - 0.5 * clima(dia, hora).lluvia);

/** Qué ventana hay en cada casillero. Se arma una sola vez por mapa. */
const vidrios = new WeakMap<Ciudad, Map<number, number>>();
function vidrioEn(c: Ciudad, x: number, z: number) {
  let q = vidrios.get(c);
  if (!q) vidrios.set(c, (q = new Map(c.ventanas.flatMap((v) => v.celdas.map((k) => [k, v.id] as [number, number])))));
  return q.get(c.celda(x, z));
}

/** Cuánto queda de un ruido (de 0 a 1) al ir derecho de un punto a otro. */
export function queda(c: Ciudad, ax: number, az: number, bx: number, bz: number) {
  const d = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(d / SALTO));
  const piso = (c.en(ax, az) | c.en(bx, bz)) & DENTRO ? FONDO : RODEA;
  let k = 1, tapado = 0, vidrio = -1;
  for (let i = 1; i < n && k > piso; i++) {
    const x = ax + ((bx - ax) * i) / n, z = az + ((bz - az) * i) / n, q = c.en(x, z);
    if (q & TAPA) {
      if (!tapado) k *= q & PUERTA && vidrioEn(c, x, z) === undefined ? PUERTA_CERRADA : PARED;   // una ventana con tablas tapa como la pared
      else if (tapado <= GRUESO && tapado + d / n > GRUESO) k *= EDIFICIO;
      tapado += d / n;
      continue;
    }
    tapado = 0;
    // un vidrio cerrado tapa un poco; abierto o roto, nada
    const v = q & SOLIDO ? vidrioEn(c, x, z) : undefined;
    if (v !== undefined && v !== vidrio && c.estadoVentana(v) === CERRADA) k *= VIDRIO;
    if (v !== undefined) vidrio = v;
  }
  return Math.max(piso, k);
}

type Hueco = { x: number; z: number; d: number };
/** Por dónde entra y sale el sonido cerca de un punto de adentro: puertas y ventanas abiertas o rotas. `d`: a cuántos metros suenan desde ahí. */
function huecos(c: Ciudad, x: number, z: number): Hueco[] {
  const l = [
    ...c.puertasCerca(x, z, LEJOS_PUERTA).filter((p) => c.estadoPuerta(p.id) !== CERRADA),
    ...c.ventanasCerca(x, z, LEJOS_PUERTA).filter((v) => c.estadoVentana(v.id) !== CERRADA && !c.ventanaTapada(v.id)),
  ];
  return l.map((p) => ({ x: p.x, z: p.z, d: Math.hypot(p.x - x, p.z - z) / queda(c, x, z, p.x, p.z) })).sort((a, b) => a.d - b.d).slice(0, 4);
}

/**
 * Quien hace ruido, o quien escucha: desde ese punto dice a cuántos metros "suena" cualquier otro, sumando lo que tapan
 * las paredes. El ruido también sale y entra de las casas por lo que esté abierto o roto.
 */
export function desdeAca(c: Ciudad, x: number, z: number) {
  const salidas = c.en(x, z) & DENTRO ? huecos(c, x, z) : [];
  /** `tope`: más lejos que esto no importa cuánto (así no se cuentan paredes de más). */
  return (bx: number, bz: number, tope: number) => {
    const d = Math.hypot(bx - x, bz - z);
    if (d >= tope) return Infinity;
    const derecho = queda(c, x, z, bx, bz);
    let mejor = d / derecho;
    if (derecho === 1) return mejor < tope ? mejor : Infinity;
    const por = (l: Hueco[], px: number, pz: number) => {
      for (const s of l) {
        const falta = Math.hypot(px - s.x, pz - s.z);
        if (s.d + falta < mejor) mejor = Math.min(mejor, s.d + falta / queda(c, s.x, s.z, px, pz));
      }
    };
    por(salidas, bx, bz);
    if (c.en(bx, bz) & DENTRO) por(huecos(c, bx, bz), x, z);
    return mejor < tope ? mejor : Infinity;
  };
}
