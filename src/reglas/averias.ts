/** El estado de cada auto: cerradura, llave, motor, ruedas, vidrios y chapa. Acá están los números; lo que se le hace está en taller.ts. */
import { crearAzar, entre, type Azar } from './azar';
import type { ModeloAuto } from './autos';
import { dondeQuedo } from './llaves';

export interface Estado {
  /** De 0 (fundido) a 100. */
  motor: number;
  /** De 0 (sana) a 100 (destrozada). Solo se ve. */
  chapa: number;
  /** Ruedas: adelante derecha e izquierda, atrás derecha e izquierda. 0 bien, 1 pinchada, 2 falta. */
  ruedas: number[];
  cerrado: boolean;
  vidrioRoto: boolean;
  /** Le hicieron el puente: arranca sin llave. */
  puente: boolean;
  /** La llave está puesta. */
  contacto: boolean;
  bateria: number;
  /** El motor está en marcha. */
  prendido: boolean;
  /** Ya revisaron la guantera y la visera. */
  guantera: boolean;
  /** Segundos que le quedan sonando a la alarma. */
  alarma: number;
}
/** Cómo puede estar la batería. */
export const MUERTA = 0, CARGADA = 1, SUELTA = 2, SIN_BATERIA = 3;
/** Cómo está cada auto al empezar. Sale del número del auto: todas las pantallas calculan lo mismo sin mandarse nada. */
export function comoEsta(id: number): Estado {
  const r = crearAzar(id * 7919 + 101), q = r();
  const ruedas = [0, 0, 0, 0];
  if (r() < 0.18) ruedas[Math.floor(r() * 4)] = 1;
  const llave = dondeQuedo(id), motor = Math.round(q < 0.12 ? entre(r, 0, 12) : entre(r, 45, 100));
  // el que dejó la llave adentro se fue corriendo: lo más seguro es que tampoco lo haya cerrado
  const cerrado = r() < (llave === 'contacto' ? 0.2 : llave === 'visera' || llave === 'guantera' ? 0.4 : 0.88);
  return { motor, chapa: 0, ruedas, cerrado, vidrioRoto: false, puente: false, contacto: llave === 'contacto', bateria: r() < 0.1 ? MUERTA : CARGADA, prendido: false, guantera: false, alarma: 0 };
}
export const pinchadas = (e: { ruedas: number[] }) => e.ruedas.filter((q) => q > 0).length;
/** Con una rueda de menos no se mueve; pinchadas sí, pero mal. */
export const rueda = (e: { ruedas: number[] }) => !e.ruedas.includes(2);
export const FUNDIDO = 5;

/** Cómo rinde ese modelo en el estado en que está, y para qué lado se va solo. */
export function rinde(m: ModeloAuto, e: { motor: number; ruedas: number[] }) {
  const mal = pinchadas(e), k = (e.motor > 50 ? 1 : 0.45 + e.motor / 91) * (1 - 0.2 * mal), lado = (i: number) => (e.ruedas[i] ? (i % 2 ? -1 : 1) : 0);
  return { modelo: { ...m, velocidad: m.velocidad * k, arranque: m.arranque * k } as ModeloAuto, tira: (lado(0) + lado(1)) * 0.3 + (lado(2) + lado(3)) * 0.12 };
}
/** Lo que rompe un choque a esa velocidad (metros por segundo). */
export function romper(e: Estado, f: number, adelante: boolean, r: Azar) {
  const l = { motor: 0, pincho: -1, vidrio: false };
  if (f < 3) return l;
  l.motor = (f - 3) * entre(r, 2.2, 3.8) * (adelante ? 1 : 0.35);
  e.motor = Math.max(0, e.motor - l.motor);
  e.chapa = Math.min(100, e.chapa + (f - 2) * 5);
  if (f > 6 && r() < (f - 4) * 0.06) l.pincho = pinchar(e, r, adelante ? 0 : 2);
  if (f > 9 && !e.vidrioRoto) l.vidrio = e.vidrioRoto = true;
  return l;
}
/** Pincha una rueda sana del eje pedido (0 adelante, 2 atrás). -1 si ya no quedaba ninguna. */
export function pinchar(e: Estado, r: Azar, eje = r() < 0.5 ? 0 : 2) {
  const i = eje + (r() < 0.5 ? 0 : 1);
  if (e.ruedas[i]) return -1;
  e.ruedas[i] = 1;
  return i;
}

// ---------- cómo viaja a las otras pantallas: tres números
export const empacar = (e: Estado, anda: boolean): [number, number, number] => [
  Math.ceil(e.motor), Math.round(e.chapa),
  e.ruedas.reduce((s, q, i) => s | (q << (i * 2)), 0) | (+e.cerrado << 8) | (+e.vidrioRoto << 9) | (+anda << 10) | (+(e.alarma > 0) << 11) | (+e.puente << 12)
    | (+e.prendido << 13) | (e.bateria << 14) | (+e.contacto << 16) | (+e.guantera << 17),
];
export interface Visto { motor: number; chapa: number; ruedas: number[]; cerrado: boolean; vidrioRoto: boolean; anda: boolean; alarma: boolean; puente: boolean; prendido: boolean; bateria: number; contacto: boolean; guantera: boolean }
export const desempacar = (motor: number, chapa: number, b: number): Visto => ({
  motor, chapa, ruedas: [0, 2, 4, 6].map((k) => (b >> k) & 3), cerrado: !!(b & 256), vidrioRoto: !!(b & 512), anda: !!(b & 1024), alarma: !!(b & 2048), puente: !!(b & 4096),
  prendido: !!(b & 8192), bateria: (b >> 14) & 3, contacto: !!(b & 65536), guantera: !!(b & 131072),
});
