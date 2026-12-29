/** Los autos: qué modelos hay, cómo andan y contra qué chocan. No dibuja nada (eso está en `src/dibujo/autos.ts`). */
import type { Estado } from './averias';
import { CALLE, PEATONAL, VERDE, type Ciudad } from './ciudad';

export interface ModeloAuto {
  nombre: string;
  /** Medidas de verdad, en metros. */
  largo: number;
  ancho: number;
  alto: number;
  /** Distancia entre el eje de adelante y el de atrás. */
  ejes: number;
  /** Metros por segundo. */
  velocidad: number;
  arranque: number;
}
export const AUTOS: readonly ModeloAuto[] = [
  { nombre: 'Gol Trend', largo: 3.9, ancho: 1.66, alto: 1.45, ejes: 2.47, velocidad: 15, arranque: 5.2 },
  { nombre: 'Corolla', largo: 4.62, ancho: 1.78, alto: 1.46, ejes: 2.7, velocidad: 17, arranque: 5.6 },
  { nombre: 'Cronos', largo: 4.36, ancho: 1.73, alto: 1.51, ejes: 2.52, velocidad: 16, arranque: 5.4 },
  { nombre: 'Fiat Uno', largo: 3.69, ancho: 1.55, alto: 1.45, ejes: 2.36, velocidad: 13.5, arranque: 4.8 },
];
/** Cuántas pinturas distintas tiene cada modelo. */
export const PINTURAS_POR_MODELO = 3;

/** Un auto estacionado en la ciudad. */
export interface AutoEstacionado {
  id: number;
  modelo: number;
  color: number;
  x: number;
  z: number;
  r: number;
  /** Con cuánta nafta aparece, de 0 a 100. */
  nafta: number;
}
/** Un auto que alguien ya usó: puede estar en cualquier lado. */
export interface AutoUsado extends Estado {
  id: number;
  x: number;
  z: number;
  r: number;
  vel: number;
  nafta: number;
  quien: string | null;
  /** Segundos que faltan de arranque, y cuándo tocó bocina. */
  arranca?: number;
  bocina?: number;
  /** Zombis recién atropellados, para no contarlos dos veces en el mismo golpe. */
  tocados: Map<number, number>;
  antes: { x: number; z: number };
}

export const VEL_AUTO = Math.max(...AUTOS.map((a) => a.velocidad));
export const ALCANCE_AUTO = 2;               // a cuántos metros de la chapa se puede subir
export const BIDON = 45;                     // cuánto carga un bidón, de 100
export const NAFTA_POR_METRO = 1 / 42;       // un tanque lleno alcanza para unos 4 kilómetros
export const GOLPE_FUERTE = 6;               // metros por segundo: chocando a más, el que maneja se lastima
const MARCHA_ATRAS = 4.5;

/** Distancia de un punto a la chapa del auto. Adentro da 0. */
export function hastaElAuto(a: { x: number; z: number; r: number }, modelo: ModeloAuto, x: number, z: number) {
  const { adelante, costado } = desdeElAuto(a, x, z);
  return Math.hypot(Math.max(0, Math.abs(costado) - modelo.ancho / 2), Math.max(0, Math.abs(adelante) - modelo.largo / 2));
}
/** Dónde está un punto visto desde el auto: metros hacia adelante y hacia la derecha. */
export function desdeElAuto(a: { x: number; z: number; r: number }, x: number, z: number) {
  const dx = x - a.x, dz = z - a.z, s = Math.sin(a.r), c = Math.cos(a.r);
  return { adelante: dx * s + dz * c, costado: dx * c - dz * s };
}

export interface Mando {
  /** 1 acelera, -1 frena y después va marcha atrás. */
  pedal: number;
  /** 1 a la derecha, -1 a la izquierda. */
  volante: number;
  freno: boolean;
}
/** Tierra o pasto: ahí agarra menos y no toma velocidad. */
export const blando = (c: Ciudad, x: number, z: number) => { const q = c.en(x, z); return (q & VERDE) !== 0 && !(q & (CALLE | PEATONAL)); };
export interface EnMarcha { x: number; z: number; r: number; vel: number; giro: number }
export interface Obstaculo { x: number; z: number; radio: number }

/** Cuántas partes del auto quedarían adentro de algo sólido. 0: entra bien. */
export function toca(ciudad: Ciudad, m: ModeloAuto, x: number, z: number, r: number, otros: readonly Obstaculo[] = []) {
  const radio = m.ancho / 2 - 0.05, punta = m.largo / 2 - radio;
  let n = 0;
  for (const k of [-1, -0.34, 0.34, 1]) {
    const px = x + Math.sin(r) * punta * k, pz = z + Math.cos(r) * punta * k;
    if (ciudad.solido(px, pz)) n += 3;
    for (let i = 0; i < 8; i++) if (ciudad.solido(px + Math.cos(i * 0.7854) * radio, pz + Math.sin(i * 0.7854) * radio)) n++;
    for (const o of otros) if (Math.hypot(o.x - px, o.z - pz) < o.radio + radio) n += 2;
  }
  return n;
}

/**
 * Avanza el auto un instante. Contra una pared de costado, dobla solo y la va rozando; de frente, rebota.
 * Devuelve a qué velocidad chocó (0 si no chocó).
 */
export function conducir(ciudad: Ciudad, m: ModeloAuto, a: EnMarcha, q: Mando, dt: number, conNafta: boolean, otros: readonly Obstaculo[] = []) {
  const hacia = Math.sign(a.vel), pasto = blando(ciudad, a.x, a.z), agarre = pasto ? 0.6 : 1, tope = m.velocidad * (pasto ? 0.6 : 1), rapido = Math.abs(a.vel);
  const quitar = (cuanto: number) => { a.vel = hacia * Math.max(0, Math.abs(a.vel) - cuanto * dt); };
  if (q.freno) quitar(11 * agarre);
  else if (q.pedal > 0 && a.vel < -0.3) quitar(13 * agarre);
  else if (q.pedal < 0 && a.vel > 0.3) quitar(12 * agarre);
  else if (rapido > tope) quitar(5);
  else if (q.pedal > 0 && conNafta) a.vel += m.arranque * agarre * (1 - (Math.max(0, a.vel) / tope) ** 2) * dt;
  else if (q.pedal < 0 && conNafta) a.vel = Math.max(-MARCHA_ATRAS, a.vel - 4 * dt);
  else quitar((pasto ? 2.6 : 1.4) + rapido * 0.1);

  // a más velocidad, el volante dobla menos y tarda más en responder; con el freno de mano se va de cola
  const cola = q.freno && rapido > 5 ? 1.7 : 1;
  a.giro += (q.volante * cola * (0.62 / (1 + rapido * 0.1)) - a.giro) * Math.min(1, dt * (8 - Math.min(4, rapido * 0.28)));
  let choque = 0;
  const pasos = Math.max(1, Math.ceil((Math.abs(a.vel) * dt) / 0.2)), t = dt / pasos;
  for (let i = 0; i < pasos && a.vel; i++) {
    const r = a.r + (a.vel / m.ejes) * Math.tan(a.giro) * t, ahora = toca(ciudad, m, a.x, a.z, a.r, otros);
    let paso = false;
    for (const d of [0, 0.05, -0.05, 0.12, -0.12]) {
      const x = a.x + Math.sin(r + d) * a.vel * t, z = a.z + Math.cos(r + d) * a.vel * t, n = toca(ciudad, m, x, z, r + d, otros);
      // si ya arrancó tocando algo, puede salir pero no meterse más
      if (n && n >= ahora + (ahora ? 1 : 0)) continue;
      a.x = x;
      a.z = z;
      a.r = r + d;
      if (d) a.vel *= 1 - Math.abs(d) * 0.6;
      paso = true;
      break;
    }
    if (paso) continue;
    choque = Math.abs(a.vel);
    a.vel *= choque > 1.5 ? -0.22 : 0;
    break;
  }
  a.r = Math.atan2(Math.sin(a.r), Math.cos(a.r));
  return choque;
}
