/** Los sonidos de adentro de las casas. Todo se arma por código: nada grabado. */
import type { Sonido } from './sonido';

/** Una polquita a la manera de acá, en seis por ocho: [nota, tiempos]. Compuesta para el juego. */
const MELODIA: [number, number][] = [[7, 1], [9, 1], [11, 1], [12, 2], [11, 1], [9, 1], [7, 1], [4, 1], [7, 3], [5, 1], [7, 1], [9, 1], [11, 2], [9, 1], [7, 1], [5, 1], [2, 1], [4, 3], [0, 1], [4, 1], [7, 1], [12, 2], [14, 1], [12, 1], [11, 1], [9, 1], [11, 3], [9, 1], [7, 1], [5, 1], [4, 1], [2, 1], [-1, 1], [0, 3], [0, 3]];
const TIEMPO = 0.19, BAJO = [0, 0, 5, 7, 5, 7, 0, 7];

export class SonidosHogar {
  private cual = 0;
  private falta = 0;
  private compas = 0;
  private charla = 0;
  private caen = 0;
  constructor(private s: Sonido) {}
  /** Cada mueble suena a lo suyo al abrirse. */
  abre(tipo: string, v: number) {
    const { s } = this;
    if (tipo === 'heladera') { s.tono('sine', 95, 60, 0.3 * v, 0.1); s.soplo('bandpass', 900, 0.14 * v, 0.22, 400); s.tono('triangle', 1900, 1700, 0.04 * v, 0.12, 0.12); s.tono('sawtooth', 58, 58, 0.05 * v, 1.2, 0.2); }
    else if (tipo === 'ropero' || tipo === 'alacena') { s.tono('sawtooth', 230, 420, 0.035 * v, 0.34); s.tono('sawtooth', 310, 260, 0.025 * v, 0.2, 0.3); s.soplo('lowpass', 500, 0.16 * v, 0.12, 200, 0, 0.42); }
    else if (['cajonera', 'mesaluz', 'taller', 'altarcito'].includes(tipo)) { s.soplo('bandpass', 620, 0.26 * v, 0.3, 950); s.tono('sine', 170, 90, 0.25 * v, 0.07, 0.28); }
    else if (['banio', 'lavarropas', 'auto', 'clinica', 'farmacia'].includes(tipo)) { s.tono('square', 840, 610, 0.05 * v, 0.05); s.tono('triangle', 2100, 1900, 0.05 * v, 0.14, 0.05); }
    else if (tipo === 'valija') { for (let k = 0; k < 6; k++) s.soplo('highpass', 2600 + k * 220, 0.09 * v, 0.05, 3200, 0, k * 0.045); }
    else { s.soplo('lowpass', 700, 0.3 * v, 0.24, 260); s.tono('sine', 130, 70, 0.2 * v, 0.1, 0.12); }
  }
  /** Revolver y sacar una cosa. */
  sale(tipo: string, v: number) {
    const { s } = this, k = 0.85 + Math.random() * 0.3;
    if (tipo === 'heladera' || tipo === 'alacena' || tipo === 'almacen') { s.tono('triangle', 1450 * k, 1250 * k, 0.09 * v, 0.09); s.soplo('highpass', 2400, 0.05 * v, 0.1); }
    else if (['ropero', 'valija', 'lavarropas', 'ropa'].includes(tipo)) { s.soplo('bandpass', 1300 * k, 0.16 * v, 0.24, 700); s.soplo('bandpass', 900 * k, 0.12 * v, 0.2, 1400, 0, 0.2); }
    else if (['deposito', 'taller', 'ferreteria', 'auto', 'nafta'].includes(tipo)) { s.tono('square', 520 * k, 380 * k, 0.05 * v, 0.08); s.tono('triangle', 1750 * k, 1600 * k, 0.08 * v, 0.22, 0.03); }
    else { s.soplo('highpass', 1900 * k, 0.12 * v, 0.14); s.tono('sine', 260 * k, 180 * k, 0.12 * v, 0.06, 0.09); }
  }
  /** Un sonido corto de los de la casa. */
  uno(que: string, v: number, id = 0, dura = 0) {
    const { s } = this;
    if (que === 'llave') { s.tono('square', 1700, 900, 0.09 * v, 0.025); s.soplo('highpass', 3000, 0.12 * v, 0.02); }
    else if (que === 'fosforo') { s.soplo('highpass', 2600, 0.24 * v, 0.35, 1400); s.soplo('lowpass', 500, 0.1 * v, 0.5, 200, 0, 0.15); }
    else if (que === 'sienta' || que === 'acuesta') { s.soplo('lowpass', 420, 0.36 * v, 0.28, 160); s.tono('sawtooth', 150, 110, 0.03 * v, 0.24, 0.08); }
    else if (que === 'despierta') { s.soplo('bandpass', 700, 0.24 * v, 0.4, 1500); s.tono('sine', 70, 50, 0.4 * v, 0.2); }
    else if (que === 'canilla') { for (let k = 0; k < 7; k++) s.soplo('bandpass', 1500 + (k % 3) * 260, 0.13 * v, 0.3, 1300, 0, k * 0.2); }
    else if (que === 'ducha') { for (let k = 0; k < 18; k++) s.soplo('highpass', 1500 + (k % 4) * 200, 0.12 * v, 0.42, 2100, 0, k * 0.27); }
    else if (que === 'seca') { s.tono('sawtooth', 90, 140, 0.09 * v, 0.5); s.tono('sawtooth', 130, 70, 0.07 * v, 0.4, 0.45); }
    else if (que === 'fuego') { s.soplo('highpass', 1800, 0.18 * v, 0.2); for (let k = 0; k < dura * 3; k++) s.soplo('bandpass', 2600 + Math.random() * 1500, 0.07 * v, 0.3, 2200, 0, 0.3 + k * 0.32); }
    else if (que === 'hoja' || que === 'nota') { s.soplo('highpass', 2800, 0.14 * v, 0.16, 4200); s.soplo('highpass', 3400, 0.1 * v, 0.12, 2400, 0, 0.14); }
    else if (que === 'aparato') { s.tono('square', 1300 + (id % 3) * 90, 700, 0.07 * v, 0.03); s.soplo('highpass', 2200, 0.12 * v, 0.3, 3600, 0, 0.05); }
  }
  /** Los aparatos prendidos, con el volumen de cada uno acá. */
  siguen(dt: number, radio: number, tele: number) {
    const { s } = this;
    if (radio > 0.02 && (this.falta -= dt) <= 0) {
      const [n, t] = MELODIA[this.cual++ % MELODIA.length], f = 392 * 2 ** (n / 12);
      this.falta = Math.max(0, this.falta) + t * TIEMPO;
      for (const k of [1, 1.006]) s.tono('sawtooth', f * k, f * k, 0.05 * radio, t * TIEMPO * 1.15);   // dos lengüetas apenas desafinadas: acordeón
      if (this.cual % 2 === 0) { const b = 98 * 2 ** (BAJO[this.compas++ % BAJO.length] / 12); s.tono('triangle', b, b, 0.16 * radio, 0.3); s.soplo('highpass', 4200, 0.03 * radio, 0.05, 4200, 0, TIEMPO); }
    }
    if (tele > 0.02 && (this.charla -= dt) <= 0) {
      this.charla = 0.11 + Math.random() * 0.16;
      if (Math.random() < 0.84) { const f = 130 + Math.sin(performance.now() / 900) * 34 + Math.random() * 24; s.tono('sawtooth', f, f * 0.94, 0.05 * tele, 0.12); s.soplo('bandpass', 600 + Math.random() * 1500, 0.1 * tele, 0.1); } else this.charla += 0.5;
    }
    if (tele > 0.02 && (this.caen -= dt) <= 0) { this.caen = 0.45; s.soplo('highpass', 5200, 0.018 * tele, 0.5); }
  }
}
