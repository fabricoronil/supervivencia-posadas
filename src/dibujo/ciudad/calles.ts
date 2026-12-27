/** Calzadas, cordones, veredas, sendas peatonales y pintura vial. */
import { crearAzar, entre } from '../../reglas/azar';
import { CALLE, SOLIDO, type Ciudad } from '../../reglas/ciudad';
import { AMARILLO_CORDON, BALDOSAS, claro, sortear, VEREDA_ANCHO, type RGB } from './ajustes';
import type { Atlas } from './atlas';
import { Lado, Trozos, type Malla } from './malla';
import { ruido } from './ruido';

export interface CapasCalle { asfalto: Trozos; hormigon: Trozos; adoquin: Trozos; tierra: Trozos; vainilla: Trozos; cemento: Trozos; pintura: Trozos; polvo: Trozos }
export const nuevasCalles = (): CapasCalle => ({ asfalto: new Trozos(), hormigon: new Trozos(), adoquin: new Trozos(), tierra: new Trozos(), vainilla: new Trozos(), cemento: new Trozos(), pintura: new Trozos(), polvo: new Trozos() });
const DE_AUTOS = new Set(['primary', 'secondary', 'tertiary', 'residential', 'service', 'secondary_link']);
const BLANCO: RGB = [0.86, 0.86, 0.82], AMARILLO: RGB = [0.86, 0.68, 0.2];

/** Recorre una calle tramo por tramo. "s0" es lo que ya se anduvo: así el dibujo no salta en las curvas. */
function* tramos(p: number[]) { let s0 = 0; for (let k = 0; k + 3 < p.length; k += 2) { const [ax, az, bx, bz] = p.slice(k, k + 4), l = Math.hypot(bx - ax, bz - az); if (l < 0.05) continue; yield { ax, az, ux: (bx - ax) / l, uz: (bz - az) / l, l, s0 }; s0 += l; } }
type Tramo = { ax: number; az: number; ux: number; uz: number; l: number; s0: number };
/** El piso se pinta según el lugar del mapa y no según cada calle: así dos calles que se cruzan no hacen costura. */
const GIRO = (83 * Math.PI) / 180, COS = Math.cos(GIRO), SEN = Math.sin(GIRO);   // el rumbo de la cuadrícula del centro
export const uvSuelo = (x: number, z: number, metros: number): [number, number] => [(x * COS + z * SEN) / metros, (z * COS - x * SEN) / metros];
const desgaste = ruido(63);
/** Una franja a lo largo de la calle, entre las distancias o0 y o1 del eje (positivo: a la izquierda). */
function franja(m: Malla, t: Tramo, s0: number, s1: number, o0: number, o1: number, y: number, metros: number, c0: readonly number[], c1 = c0) {
  const punto = (s: number, o: number, c: readonly number[]) => {
    const x = t.ax + t.ux * s - t.uz * o, z = t.az + t.uz * s + t.ux * o, k = 0.9 + desgaste(x / 17, z / 17) * 0.2;
    return m.punto(x, y, z, 0, 1, 0, ...uvSuelo(x, z, metros), [c[0] * k, c[1] * k, c[2] * k, c[3] ?? 1]);
  };
  const a = punto(s0, o0, c0), b = punto(s1, o0, c0), c = punto(s1, o1, c1), d = punto(s0, o1, c1);
  if (o1 > o0) m.i.push(a, b, c, a, c, d); else m.i.push(a, c, b, a, d, c);
}

export function trazar(ciudad: Ciudad, atlas: Atlas, capas: CapasCalle) {
  const { mapa } = ciudad, W = atlas.en('blanco'), tapa = atlas.en('tapa'), r = crearAzar(1919);
  const cercaEsquina = (x: number, z: number, d: number) => mapa.esquinas.some((e) => Math.hypot(e.x - x, e.z - z) < d);
  const enPlaza = (x: number, z: number) => mapa.verdes.some(({ p }) => { let d = false; for (let i = 0; i < p.length; i += 2) { const bx = p[(i + 2) % p.length], bz = p[(i + 3) % p.length]; if (p[i + 1] > z !== bz > z && x < p[i] + ((z - p[i + 1]) / (bz - p[i + 1])) * (bx - p[i])) d = !d; } return d; });
  mapa.calles.forEach((c, n) => {
    const medio = c.a / 2, deAutos = DE_AUTOS.has(c.t);
    if (!deAutos) { for (const t of tramos(c.p)) for (let s = -medio * 0.3; s < t.l + medio * 0.3; s += 8) franja(capas.cemento.en(t.ax + t.ux * s, t.az + t.uz * s), t, s, Math.min(t.l + medio * 0.3, s + 8), -medio, medio, 0.05 + (n % 9) * 0.0015, 2.4, [0.82, 0.78, 0.72]); return; }
    const y = 0.066 + (n % 23) * 0.0026 + (c.t === 'primary' || c.t === 'secondary' ? 0.02 : 0), piso = capas[c.s], metros = { asfalto: 6, hormigon: 7, adoquin: 2.2, tierra: 5 }[c.s], gris: RGB = [1, 1, 1];
    for (const t of tramos(c.p)) {
      const d0 = -medio * 0.35, d1 = t.l + medio * 0.35;
      for (let s = d0; s < d1; s += 8) franja(piso.en(t.ax + t.ux * s, t.az + t.uz * s), t, s, Math.min(d1, s + 8), -medio, medio, y, metros, gris);
      // cordón y vereda, salvo donde cruza otra calle
      for (const h of [-1, 1]) {
        const libre = (s: number, o: number) => { const x = t.ax + t.ux * s - t.uz * o * h, z = t.az + t.uz * s + t.ux * o * h; return !(ciudad.en(x, z) & CALLE); };
        let desde = -1; const cortar = (a: number, b: number) => {
          if (b - a < 0.6) return;
          for (let s = a; s < b; s += 6) {
            const e = Math.min(b, s + 6), x = t.ax + t.ux * s - t.uz * medio * h, z = t.az + t.uz * s + t.ux * medio * h, am = c.t !== 'service' && cercaEsquina(x, z, 15), col: RGB = am ? claro(AMARILLO_CORDON, 0.92) : [0.66, 0.64, 0.6];
            const l = h > 0 ? new Lado(x, z, t.ux, t.uz, e - s) : new Lado(x + t.ux * (e - s), z + t.uz * (e - s), -t.ux, -t.uz, e - s);   // mira a la calzada
            if (c.s === 'asfalto' || c.s === 'adoquin') franja(capas.hormigon.en(x, z), t, s, e, h * medio, h * (medio - 0.38), y + 0.003, 7, [0.8, 0.8, 0.8]);   // cuneta
            if (c.s !== 'tierra') franja(capas.polvo.en(x, z), t, s, e, h * medio, h * (medio - 0.8), y + 0.006, 4, [1, 1, 1, 0.34], [1, 1, 1, 0]);   // tierra colorada contra el cordón
            l.caja(capas.pintura.en(x, z), 0, e - s, 0, 0.2, -0.17, 0, W, col);
          }
          if (c.t === 'service') { for (let s = a; s < b; s += 8) franja(capas.cemento.en(t.ax + t.ux * s, t.az + t.uz * s), t, s, Math.min(b, s + 8), h * medio, h * (medio + 1), 0.045, 2.4, [0.75, 0.72, 0.68]); return; }
          // la misma baldosa en toda la cuadra, sin retazos
          const cual = crearAzar(n * 977 + h * 31 + Math.floor((t.s0 + (a + b) / 2) / 90) * 131 + 5000); cual(); cual();
          const medioTramo = (a + b) / 2, plaza = enPlaza(t.ax + t.ux * medioTramo - t.uz * h * (medio + 7), t.az + t.uz * medioTramo + t.ux * h * (medio + 7));
          const q = plaza ? { vainilla: true, color: [0.72, 0.66, 0.58] as RGB } : sortear(cual, BALDOSAS), cantero = Math.hypot(t.ax, t.az) > 480 && cual() < 0.3;
          for (let s = a; s < b; s += 8) franja((q.vainilla ? capas.vainilla : capas.cemento).en(t.ax + t.ux * s, t.az + t.uz * s), t, s, Math.min(b, s + 8), h * (medio + (cantero ? 1.5 : 0.1)), h * (medio + VEREDA_ANCHO), 0.05 + (n % 11) * 0.0012, q.vainilla ? 1.6 : 2.4, q.color);
        };
        // dónde empieza y termina la vereda, con precisión, para que las esquinas cierren
        const borde = (si: number, no: number) => { for (let k = 0; k < 5; k++) { const m = (si + no) / 2; if (libre(m, medio + 0.5)) si = m; else no = m; } return si; };
        for (let s = 0; s <= t.l + 0.01; s += 0.75) {
          const q = Math.min(s, t.l), si = libre(q, medio + 0.5);
          if (si && desde < 0) desde = q > 0 ? borde(q, Math.max(0, q - 0.75)) : 0;
          if ((!si || s + 0.75 > t.l) && desde >= 0) { cortar(desde, si ? t.l : borde(Math.max(desde, q - 0.75), q)); desde = -1; }
        }
      }
      // pintura
      const pin = (s0: number, s1: number, o: number, a: number, col: RGB) => { const x = t.ax + t.ux * s0, z = t.az + t.uz * s0; if (!cercaEsquina(x, z, 11) && !cercaEsquina(t.ax + t.ux * s1, t.az + t.uz * s1, 11)) franjaLisa(capas.pintura.en(x, z), t, s0, s1, o - a, o + a, y + 0.008, W, col); };
      const carriles = c.k || (c.a > 9.5 ? 3 : 2);
      if (c.s !== 'adoquin' && c.s !== 'tierra' && c.t !== 'service') {
        if (!c.m) for (let s = 0; s < t.l; s += 6) { pin(s, Math.min(t.l, s + 6), 0.12, 0.05, AMARILLO); pin(s, Math.min(t.l, s + 6), -0.12, 0.05, AMARILLO); }
        else if (c.t !== 'residential') for (let k = 1; k < carriles; k++) for (let s = 0; s + 2.5 < t.l; s += 6) pin(s, s + 2.5, -medio + (c.a * k) / carriles, 0.06, BLANCO);
        if (c.m && t.l > 45) flecha(capas.pintura.en(t.ax, t.az), t, 22, 0, y + 0.008, W);
      }
      for (let s = entre(r, 8, 40); s < t.l; s += entre(r, 30, 70)) { const o = entre(r, -medio * 0.5, medio * 0.5), m = capas.pintura.en(t.ax + t.ux * s, t.az + t.uz * s), q = (a: number, b: number): [number, number, number] => [t.ax + t.ux * (s + a) - t.uz * (o + b), y + 0.006, t.az + t.uz * (s + a) + t.ux * (o + b)]; m.cuadro([q(-0.35, 0.35), q(-0.35, -0.35), q(0.35, -0.35), q(0.35, 0.35)], [0, 1, 0], tapa, [1, 1, 1]); }
    }
  });
  sendas(ciudad, capas, W);
}
function franjaLisa(m: Malla, t: Tramo, s0: number, s1: number, o0: number, o1: number, y: number, uv: ReturnType<Atlas['en']>, c: RGB) {
  const q = (s: number, o: number): [number, number, number] => [t.ax + t.ux * s - t.uz * o, y, t.az + t.uz * s + t.ux * o]; m.cuadro([q(s0, o0), q(s1, o0), q(s1, o1), q(s0, o1)], [0, 1, 0], uv, c);
}
function flecha(m: Malla, t: Tramo, s: number, o: number, y: number, uv: ReturnType<Atlas['en']>) {
  franjaLisa(m, t, s, s + 2.2, o - 0.09, o + 0.09, y, uv, BLANCO); const q = (a: number, b: number): [number, number, number] => [t.ax + t.ux * (s + a) - t.uz * (o + b), y, t.az + t.uz * (s + a) + t.ux * (o + b)];
  const i = [q(2.1, -0.45), q(3.4, 0), q(2.1, 0.45)].map((p) => m.punto(...p, 0, 1, 0, uv[0], uv[1], BLANCO)); m.i.push(i[0], i[1], i[2]);
}
/** Sendas peatonales y línea de frenado, en las esquinas que las tienen. */
function sendas(ciudad: Ciudad, capas: CapasCalle, W: ReturnType<Atlas['en']>) {
  const hechas: [number, number][] = [], { esquinas } = ciudad.mapa;
  for (const e of esquinas) {
    if (!e.c) continue;
    for (const [ux, uz, ancho] of e.b) {
      const cruza = Math.max(0, ...e.b.filter((b) => Math.abs(b[0] * ux + b[1] * uz) < 0.75).map((b) => b[2])); if (!cruza) continue;
      const d = cruza / 2 + 1, x = e.x + ux * (d + 1.4), z = e.z + uz * (d + 1.4);
      if (hechas.some((h) => Math.hypot(h[0] - x, h[1] - z) < 6.8) || esquinas.some((o) => o !== e && Math.hypot(o.x - x, o.z - z) < 6.5) || ciudad.en(x, z) & SOLIDO) continue;
      hechas.push([x, z]); const t = { ax: e.x, az: e.z, ux, uz, l: 99, s0: 0 }, m = capas.pintura.en(x, z);
      for (let o = -ancho / 2 + 0.55; o < ancho / 2 - 0.3; o += 0.95) franjaLisa(m, t, d, d + 2.8, o - 0.24, o + 0.24, 0.148, W, claro(BLANCO, 0.88 + ((o * 7) % 1) * 0.06));
      if (e.s) franjaLisa(m, t, d + 3.7, d + 4.05, -ancho / 2 + 0.3, ancho / 2 - 0.3, 0.148, W, BLANCO);
    }
  }
}
