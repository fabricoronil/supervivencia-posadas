/**
 * El tiempo que hace. Sale solo del día y la hora del juego: así todos los que juegan juntos ven
 * el mismo cielo sin mandar nada por la red.
 */
export interface Clima {
  /** 0 despejado, 1 tapado. */
  nubes: number;
  /** 0 seco, 1 tormenta. */
  lluvia: number;
  /** Bruma del río al amanecer. */
  niebla: number;
}

/** Cuánto dura cada tramo, en horas del juego (3 horas = 2 minutos de verdad). */
const TRAMO = 3;
/** Cuánto tarda en cambiar, para que no salte. */
const CAMBIO = 0.6;

const sorteo = (n: number) => {
  const s = Math.sin(n * 12.9898 + 4.1414) * 43758.5453;
  return s - Math.floor(s);
};

function tramo(n: number): Clima {
  // el primer día arranca despejado y se larga a llover al atardecer: así se conoce la lluvia enseguida
  const dia = Math.floor(n / (24 / TRAMO)) + 1, hora = (n % (24 / TRAMO)) * TRAMO;
  const q = sorteo(n);
  let nubes = q < 0.55 ? 0 : q < 0.75 ? 0.6 : 1;
  let lluvia = q < 0.75 ? 0 : 0.45 + (q - 0.75) * 2.2;
  if (dia === 1 && hora === 15) [nubes, lluvia] = [0, 0];
  if (dia === 1 && hora === 18) [nubes, lluvia] = [1, 0.85];
  const niebla = hora === 6 && sorteo(n + 71) < 0.5 ? 1 : 0;
  return { nubes, lluvia: Math.min(1, lluvia), niebla };
}

export function clima(dia: number, hora: number): Clima {
  const horas = (dia - 1) * 24 + hora, n = Math.floor(horas / TRAMO);
  const t = Math.min(1, (horas - n * TRAMO) / CAMBIO), antes = tramo(Math.max(0, n - 1)), ahora = tramo(n);
  const entre = (a: number, b: number) => a + (b - a) * t;
  return { nubes: entre(antes.nubes, ahora.nubes), lluvia: entre(antes.lluvia, ahora.lluvia), niebla: entre(antes.niebla, ahora.niebla) };
}
