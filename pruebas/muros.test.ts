import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ALTA, corte, topeDeMuro } from '../src/dibujo/corte';
import { Ciudad, type MapaCrudo } from '../src/reglas/ciudad';

const ciudad = new Ciudad(JSON.parse(readFileSync('public/mapa/posadas.json', 'utf8')) as MapaCrudo);

describe('las paredes de adentro', () => {
  it('ninguna tapa al personaje, se gire la cámara como se gire y aunque esté bien baja', () => {
    let cruces = 0;
    for (const c of ciudad.interiores.filter((_, i) => i % 40 === 0)) {
      for (const q of c.cuartos) {
        const x = c.caja.cx + c.caja.ux * ((q.u0 + q.u1) / 2) - c.caja.uz * ((q.v0 + q.v1) / 2), z = c.caja.cz + c.caja.uz * ((q.u0 + q.u1) / 2) + c.caja.ux * ((q.v0 + q.v1) / 2);
        for (let g = 0; g < 32; g++) {
          const ux = Math.sin((g / 32) * Math.PI * 2), uz = Math.cos((g / 32) * Math.PI * 2);
          corte.jugador.set(x, 0, z);
          corte.camara.set(x + ux * 12, 4.5, z + uz * 12);
          for (const [ax, az, bx, bz] of c.tabiques) {
            // dónde cruza la pared la línea del personaje a la cámara
            const ex = bx - ax, ez = bz - az, d = ux * ez - uz * ex;
            if (Math.abs(d) < 1e-6) continue;
            const s = ((ax - x) * ez - (az - z) * ex) / d, t = ((ax - x) * uz - (az - z) * ux) / d;
            if (s < 0.4 || s > 12 || t < 0 || t > 1) continue;
            cruces++;
            expect(topeDeMuro((ax + bx) / 2, (az + bz) / 2, false, ex / 2, ez / 2)).toBeLessThan(ALTA / 2);
          }
        }
      }
    }
    expect(cruces).toBeGreaterThan(500);
  });
});
