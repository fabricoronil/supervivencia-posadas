/** Edificios hechos a medida, mirando fotos: la Catedral y la Casa de Gobierno ("la Rosadita"). */
import type { Ciudad } from '../../reglas/ciudad';
import type { Atlas } from './atlas';
import { claro, type RGB } from './ajustes';
import { caja, centro, seccion, type Capas } from './edificios';
import { alturas } from '../corte';
import { Lado, obra, type Malla } from './malla';

const ROSA: RGB = [0.98, 0.62, 0.52], CREMA: RGB = [1, 0.9, 0.82], TEJADO: RGB = [0.5, 0.17, 0.13], SALMON: RGB = [0.98, 0.66, 0.58];
type Plano = (m: Malla, p: number[], y: number, c: readonly number[], uv: (x: number, z: number) => [number, number]) => void;
const lados = (p: number[]) => { const l: Lado[] = []; for (let i = 0; i < p.length; i += 2) { const q = Lado.entre(p[i], p[i + 1], p[(i + 2) % p.length], p[(i + 3) % p.length]); if (q.largo > 0.2) l.push(q); } return l; };
/** El lado más largo de los que miran a la plaza (0,0). */
const haciaPlaza = (l: Lado[]) => l.filter((q) => { const [x, , z] = q.p(q.largo / 2, 0); return -x * q.nx - z * q.nz > Math.hypot(x, z) * 0.6; }).sort((a, b) => b.largo - a.largo)[0];

export function levantarHitos(ciudad: Ciudad, atlas: Atlas, capas: Capas, plano: Plano, franjas: [Lado, number][]) {
  const W = atlas.en('blanco'), arco = atlas.en('arco0'), puerta = atlas.en('arco1'), B = [1, 1, 1] as const;
  let frenteCatedral: Lado | undefined;
  for (const e of ciudad.mapa.edificios) {
    if (e.t !== 'rosadita' && e.t !== 'catedral') continue; obra.id = alturas.sumar(e.p, e.h, e.t === 'catedral' ? 4.6 : 1.5); obra.alto = e.h;
    const [cx, cz] = centro(e.p), m = capas.revoque.en(cx, cz), d = capas.detalle.en(cx, cz), ll = lados(e.p), eje = caja(e.p), uv = (x: number, z: number): [number, number] => [(x * eje.ux + z * eje.uz) / 2, (-x * eje.uz + z * eje.ux) / 2];
    seccion(m, e.p, plano);
    if (e.t === 'rosadita') {
      const f = Math.hypot(cx, cz) < 80 ? haciaPlaza(ll) : undefined;   // el frente con frontón es el que da a la plaza
      for (const l of ll) {
        l.pared(m, 0, l.largo, 0, e.h, 5, ROSA); if (l.largo < 5) continue;
        l.caja(d, 0, l.largo, 0, 0.9, 0, 0.12, W, [0.78, 0.36, 0.24]); l.caja(d, -0.1, l.largo + 0.1, 4.7, 5, 0, 0.45, W, claro(CREMA, 0.96)); l.caja(d, 0, l.largo, 4.35, 4.7, 0, 0.18, W, ROSA);
        l.plancha(d, 0, l.largo, 5, 6, 0.1, [atlas.en('balaustre')[0], atlas.en('balaustre')[1], atlas.en('balaustre')[2], atlas.en('balaustre')[3]], CREMA);
        const n = Math.max(1, Math.round(l.largo / 3.5)), w = l.largo / n;
        for (let k = 0; k <= n; k++) { const s = Math.min(l.largo - 0.25, Math.max(0.25, k * w)); l.caja(d, s - 0.24, s + 0.24, 0.9, 4.4, 0, 0.2, W, CREMA); l.caja(d, s - 0.3, s + 0.3, 5, 6.25, 0, 0.25, W, CREMA); }
        const medio = Math.floor(n / 2);
        for (let k = 0; k < n; k++) { const s = (k + 0.5) * w, esta = l === f && k === medio; l.plancha(d, s - 0.95, s + 0.95, 0.95, 4.1, 0.03, W, CREMA); l.plancha(d, s - 0.75, s + 0.75, esta ? 0.05 : 1, 3.9, 0.05, esta ? puerta : arco, B); }
        if (l === f) { const s = (medio + 0.5) * w, a = 7.5, z = 14; for (let k = 0; k < z; k++) { const x0 = -a + (2 * a * k) / z, x1 = -a + (2 * a * (k + 1)) / z, y = (x: number) => 5 + 2.6 * Math.sqrt(Math.max(0, 1 - (x / a) ** 2)); d.cuadro([l.p(s + x0, 5, 0.35), l.p(s + x1, 5, 0.35), l.p(s + x1, y(x1), 0.35), l.p(s + x0, y(x0), 0.35)], [l.nx, 0, l.nz], W, ROSA); d.cuadro([l.p(s + x0, y(x0), 0.6), l.p(s + x1, y(x1), 0.6), l.p(s + x1, y(x1) + 0.02, -0.3), l.p(s + x0, y(x0) + 0.02, -0.3)], [0, 1, 0], W, CREMA); d.cuadro([l.p(s + x0, y(x0) - 0.35, 0.58), l.p(s + x1, y(x1) - 0.35, 0.58), l.p(s + x1, y(x1), 0.58), l.p(s + x0, y(x0), 0.58)], [l.nx, 0, l.nz], W, CREMA); } l.plancha(d, s - 0.6, s + 0.6, 5.5, 6.8, 0.38, W, [0.35, 0.5, 0.65]); }
      }
      plano(capas.terraza.en(cx, cz), e.p, e.h - 0.9, [1.2, 1.15, 1.1], uv);
    } else if (e.t === 'catedral') {
      frenteCatedral = haciaPlaza(ll); if (frenteCatedral) franjas.push([frenteCatedral, 9]);   // el atrio
      for (const l of ll) { l.pared(m, 0, l.largo, 0, e.h, 5, SALMON); if (l.largo < 4) continue; l.caja(d, 0, l.largo, 0, 1, 0, 0.1, W, TEJADO); l.caja(d, 0, l.largo, e.h - 0.4, e.h, 0, 0.35, W, CREMA); l.caja(d, 0, l.largo, 5.6, 5.9, 0, 0.12, W, CREMA); const n = Math.max(1, Math.round(l.largo / 4)), w = l.largo / n; for (let k = 0; k < n; k++) { const s = (k + 0.5) * w; l.plancha(d, s - 0.6, s + 0.6, 6.6, 9.4, 0.04, arco, B); if (l !== frenteCatedral) l.plancha(d, s - 0.6, s + 0.6, 2, 4.8, 0.04, arco, B); } }
      const g = eje, t = capas.teja.en(cx, cz), en = (a: number, c: number, y: number): [number, number, number] => [g.cx + g.ux * a - g.uz * c, y, g.cz + g.uz * a + g.ux * c], L = g.largo / 2 + 0.3, A = Math.min(g.ancho / 2, 11), y1 = e.h + 4.2;
      t.cuadro([en(-L, -A, e.h), en(L, -A, e.h), en(L, 0, y1), en(-L, 0, y1)], [g.uz * 0.4, 0.9, -g.ux * 0.4], [0, 0, L / 1.2, 5], [0.85, 0.75, 0.75]); t.cuadro([en(L, A, e.h), en(-L, A, e.h), en(-L, 0, y1), en(L, 0, y1)], [-g.uz * 0.4, 0.9, g.ux * 0.4], [0, 0, L / 1.2, 5], [0.85, 0.75, 0.75]); plano(capas.terraza.en(cx, cz), e.p, e.h - 0.05, [1, 0.8, 0.75], uv);
      const l = frenteCatedral; if (l) for (const q of [2.2, l.largo - 2.2]) { const [x, , z] = l.p(q, 0, -1.7); torre({ ux: l.ux, uz: l.uz, cx: x, cz: z }, atlas, m, d); } obra.alto = e.h;
      if (l) { const s = l.largo / 2, f = Math.min(6.5, l.largo / 2);   // frontón y las tres puertas
        const i0 = d.punto(...l.p(s - f, e.h, 0.1), l.nx, 0, l.nz, W[0], W[1], SALMON), i1 = d.punto(...l.p(s + f, e.h, 0.1), l.nx, 0, l.nz, W[2], W[1], SALMON), i2 = d.punto(...l.p(s, e.h + 4.6, 0.1), l.nx, 0, l.nz, W[2], W[3], SALMON); d.i.push(i0, i1, i2);
        for (const k of [-1, 1]) d.cuadro([l.p(s + k * f, e.h, 0.5), l.p(s, e.h + 4.6, 0.5), l.p(s, e.h + 4.95, 0.1), l.p(s + k * f, e.h + 0.35, 0.1)], [l.nx * 0.6, 0.8, l.nz * 0.6], W, TEJADO);
        for (const k of [-1, 0, 1]) { l.plancha(d, s + k * 3.4 - 1.25, s + k * 3.4 + 1.25, 0.05, 5.1, 0.12, W, CREMA); l.plancha(d, s + k * 3.4 - 1, s + k * 3.4 + 1, 0.05, 4.6, 0.15, k ? arco : puerta, B); } l.plancha(d, s - 0.8, s + 0.8, e.h + 0.6, e.h + 2.8, 0.13, arco, B); }
    }
  }
  obra.id = 0;
}
/** Una de las dos torres de la Catedral: base con arcos, reloj, campanario y aguja. */
function torre(g: { ux: number; uz: number; cx: number; cz: number }, atlas: Atlas, m: Malla, d: Malla) {
  obra.alto = 99;   // la torre no tiene techo que baje: si tapa, se saca
  const W = atlas.en('blanco'), arco = atlas.en('arco0'), B = [1, 1, 1] as const;
  const a = 2.45, cuerpo = (y0: number, y1: number, r: number, f: (l: Lado) => void) => { for (const [ux, uz] of [[g.ux, g.uz], [-g.uz, g.ux], [-g.ux, -g.uz], [g.uz, -g.ux]]) { const l = new Lado(g.cx - ux * r + uz * r, g.cz - uz * r - ux * r, ux, uz, 2 * r); l.pared(m, 0, 2 * r, y0, y1, 5, CREMA); f(l); } };
  cuerpo(0, 15, a, (l) => { l.caja(d, 0, 2 * a, 0, 1, 0, 0.1, W, TEJADO); for (const y of [5.7, 10.6, 14.7]) l.caja(d, -0.2, 2 * a + 0.2, y, y + 0.35, 0, 0.3, W, y > 14 ? TEJADO : CREMA); for (const y of [1.8, 6.8]) { l.plancha(d, a - 1.1, a + 1.1, y - 0.3, y + 3.4, 0.03, W, SALMON); l.plancha(d, a - 0.7, a + 0.7, y, y + 2.9, 0.06, arco, B); } l.plancha(d, a - 1, a + 1, 11.2, 14.2, 0.05, arco, B); l.plancha(d, a - 0.7, a + 0.7, 15.1, 16.5, 0.03, atlas.en('reloj'), B); });
  cuerpo(15, 20, 1.75, (l) => { l.plancha(d, 1.75 - 0.75, 1.75 + 0.75, 16.4, 19.4, 0.05, arco, B); l.caja(d, -0.15, 3.65, 19.7, 20, 0, 0.25, W, TEJADO); });
  for (let k = 0; k < 8; k++) { const q = (i: number) => { const t = (i / 8) * 6.2832 + Math.PI / 8; return [g.cx + Math.cos(t) * 2, g.cz + Math.sin(t) * 2]; }, [x0, z0] = q(k), [x1, z1] = q(k + 1), nx = (x0 + x1) / 2 - g.cx, nz = (z0 + z1) / 2 - g.cz, n = Math.hypot(nx, nz), i0 = d.punto(x0, 20, z0, nx / n, 0.15, nz / n, W[0], W[1], TEJADO), i1 = d.punto(x1, 20, z1, nx / n, 0.15, nz / n, W[2], W[1], TEJADO), i2 = d.punto(g.cx, 32, g.cz, nx / n, 0.15, nz / n, W[2], W[3], claro(TEJADO, 1.25)); d.i.push(i0, i1, i2); }
  const l = new Lado(g.cx - g.ux * 0.06, g.cz - g.uz * 0.06, g.ux, g.uz, 0.12); l.caja(d, 0, 0.12, 31.8, 33.6, -0.06, 0.06, W, [0.3, 0.3, 0.3]); l.caja(d, -0.4, 0.52, 32.8, 32.95, -0.06, 0.06, W, [0.3, 0.3, 0.3]);
}
