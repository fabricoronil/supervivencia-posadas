/** El chat de la partida: qué se puede escribir y cada cuánto. */
export const LARGO_CHARLA = 160;
const DE_CORRIDO = 5, DESCANSO = 2;   // hasta 5 mensajes seguidos; después, uno cada 2 segundos

/** Deja el texto en un renglón, sin caracteres invisibles y sin pasarse de largo. */
export const limpiarTexto = (t: unknown, largo = LARGO_CHARLA) =>
  typeof t === 'string' ? [...t.slice(0, largo * 4).replace(/[\p{C}\p{Z}\s]+/gu, ' ').trim()].slice(0, largo).join('') : '';

/** Frena al que manda mensajes sin parar. `ahora` va en segundos. */
export class Turnos {
  private libres = new Map<string, number>();
  puede(id: string, ahora: number) {
    const desde = Math.max(ahora, this.libres.get(id) ?? 0);
    if (desde - ahora >= DE_CORRIDO * DESCANSO) return false;
    this.libres.set(id, desde + DESCANSO);
    return true;
  }
  olvidar(id: string) { this.libres.delete(id); }
}
