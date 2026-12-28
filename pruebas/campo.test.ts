import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { esTouchpad } from '../src/pantallas/controles';
import { Campo } from '../src/reglas/campo';
import { Ciudad, type MapaCrudo } from '../src/reglas/ciudad';
import { ABIERTA, CERRADA } from '../src/reglas/interiores';

const ciudad = new Ciudad(JSON.parse(readFileSync('public/mapa/posadas.json', 'utf8')) as MapaCrudo), campo = new Campo(ciudad);

describe('lo que ve el personaje', () => {
  it('por una puerta cerrada no se ve, y al abrirla sí', () => {
    let probadas = 0;
    // una de cada seis, y las que en el mapa tienen la puerta corrida de la pared
    for (const c of ciudad.interiores.filter((c, i) => i % 6 === 0 || [152, 3699, 5038, 7275].includes(c.puertas[0]))) {
      const p = ciudad.puertas[c.puertas[0]], antes = ciudad.estadoPuerta(p.id);
      const adentro = [p.x - p.nx * 0.9, p.z - p.nz * 0.9] as const;
      campo.mirar(p.x + p.nx, p.z + p.nz);
      ciudad.ponerPuerta(p.id, CERRADA); campo.mirar(p.x + p.nx, p.z + p.nz);
      expect(campo.ve(...adentro, 0.2), `puerta ${p.id} cerrada`).toBe(false);
      ciudad.ponerPuerta(p.id, ABIERTA); campo.mirar(p.x + p.nx, p.z + p.nz);
      expect(campo.ve(...adentro, 0.2), `puerta ${p.id} abierta`).toBe(true);
      ciudad.ponerPuerta(p.id, antes); probadas++;
    }
    expect(probadas).toBeGreaterThan(200);
  });
  it('una pared de adentro tapa la otra habitación', () => {
    let tapan = 0;
    for (const c of ciudad.interiores.slice(0, 80)) for (const [ax, az, bx, bz] of c.tabiques) {
      const l = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / l, uz = (bz - az) / l;
      const x = ax + ux * 0.35, z = az + uz * 0.35;   // la punta de un tabique nunca es puerta
      campo.mirar(x - uz * 0.8, z + ux * 0.8);
      if (!campo.ve(x + uz * 0.8, z - ux * 0.8, 0.05)) tapan++;
      else throw new Error(`se ve a través del tabique de la casa ${c.id}`);
    }
    expect(tapan).toBeGreaterThan(30);
  });
  it('en la calle dice casi siempre lo mismo que las reglas', () => {
    let igual = 0, total = 0;
    for (let i = 0; i < 40; i++) {
      const a = ciudad.libreCerca(Math.cos(i) * i * 4, Math.sin(i) * i * 4);
      campo.mirar(a.x, a.z);
      for (let k = 0; k < 24; k++) {
        const b = ciudad.libreCerca(a.x + Math.cos(k) * (4 + k), a.z + Math.sin(k) * (4 + k));
        total++;
        if (campo.ve(b.x, b.z) === ciudad.seVe(a.x, a.z, b.x, b.z)) igual++;
      }
    }
    expect(igual / total).toBeGreaterThan(0.93);
  });
  it('medir la vista no cuesta casi nada', () => {
    const t = performance.now();
    for (let i = 0; i < 200; i++) campo.mirar(i * 0.3, 5);
    expect((performance.now() - t) / 200).toBeLessThan(2);
  });
});

describe('la cámara con el touchpad', () => {
  const e = (deltaX: number, deltaY: number, wheelDeltaY: number, deltaMode = 0) => ({ deltaX, deltaY, wheelDeltaY, deltaMode });
  it('distingue dos dedos de la rueda', () => {
    expect(esTouchpad(e(0, 3, -9))).toBe(true);
    expect(esTouchpad(e(-5, 1, -3))).toBe(true);
    expect(esTouchpad(e(0, 100, -120))).toBe(false);
    expect(esTouchpad(e(0, 4.000244140625, -12))).toBe(false);
    expect(esTouchpad(e(0, 3, -120, 1))).toBe(false);
  });
});
