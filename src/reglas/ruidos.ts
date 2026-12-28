/**
 * El ruido: hasta dónde llega cada cosa, y cuánto tapan las paredes, las puertas cerradas y la lluvia.
 * Los números son los metros a los que lo oye un zombi en la calle, de día, sin nada en el medio.
 */
import { clima } from './clima';
import { DENTRO, PUERTA, TAPA, type Ciudad } from './ciudad';
import { CERRADA } from './interiores';

export const RUIDO = {
  paso: 4, correr: 12, golpe: 7, revisar: 3, puerta: 5, golpePuerta: 14, puertaRota: 22, vidrio: 22, hachazo: 25, martillar: 18,
  forzar: 8, motor: 18, choque: 16, alarma: 70, tiro: 95, quejido: 8, gemido: 8, hablar: 10, radio: 60,
} as const;
/** El motor suena más cuanto más rápido va; el choque, cuanto más fuerte. */
export const ruidoDeMotor = (vel: number) => RUIDO.motor + Math.abs(vel) * 0.8;
export const ruidoDeChoque = (fuerza: number) => RUIDO.choque + fuerza * 1.6;

const PARED = 0.5, PUERTA_CERRADA = 0.7, EDIFICIO = 0.7;   // lo que queda después de cada una
const RODEA = 0.35, FONDO = 0.1;                           // en la calle el ruido da la vuelta a la manzana; adentro casi se pierde
const SALTO = 0.4, GRUESO = 2.5, LEJOS_PUERTA = 9;

/** De noche, sin tránsito ni gente, se oye un poco más; la lluvia tapa. */
export const alcanceDelRuido = (dia: number, hora: number) => (1 + 0.2 * (hora < 6 || hora > 21 ? 1 : 0)) * (1 - 0.5 * clima(dia, hora).lluvia);

/** Cuánto queda de un ruido (de 0 a 1) al ir derecho de un punto a otro. */
export function queda(c: Ciudad, ax: number, az: number, bx: number, bz: number) {
  const d = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(d / SALTO));
  const piso = (c.en(ax, az) | c.en(bx, bz)) & DENTRO ? FONDO : RODEA;
  let k = 1, tapado = 0;
  for (let i = 1; i < n && k > piso; i++) {
    const q = c.en(ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n);
    if (!(q & TAPA)) { tapado = 0; continue; }
    if (!tapado) k *= q & PUERTA ? PUERTA_CERRADA : PARED;
    else if (tapado <= GRUESO && tapado + d / n > GRUESO) k *= EDIFICIO;
    tapado += d / n;
  }
  return Math.max(piso, k);
}

/**
 * Quien hace ruido, o quien escucha: desde ese punto dice a cuántos metros "suena" cualquier otro, sumando lo que tapan
 * las paredes. Si está adentro, el ruido también se escapa por las puertas abiertas.
 */
export function desdeAca(c: Ciudad, x: number, z: number) {
  const salidas = c.en(x, z) & DENTRO
    ? c.puertasCerca(x, z, LEJOS_PUERTA).filter((p) => c.estadoPuerta(p.id) !== CERRADA)
      .map((p) => ({ x: p.x, z: p.z, d: Math.hypot(p.x - x, p.z - z) / queda(c, x, z, p.x, p.z) })).sort((a, b) => a.d - b.d).slice(0, 4)
    : [];
  /** `tope`: más lejos que esto no importa cuánto (así no se cuentan paredes de más). */
  return (bx: number, bz: number, tope: number) => {
    const d = Math.hypot(bx - x, bz - z);
    if (d >= tope) return Infinity;
    let mejor = d / queda(c, x, z, bx, bz);
    for (const s of salidas) {
      const l = s.d + Math.hypot(bx - s.x, bz - s.z);
      if (l < mejor) mejor = Math.min(mejor, s.d + (l - s.d) / queda(c, s.x, s.z, bx, bz));
    }
    return mejor < tope ? mejor : Infinity;
  };
}
