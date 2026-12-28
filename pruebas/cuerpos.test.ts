// Matar a muchos no puede ir trabando el juego: los cuerpos tienen un máximo.
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { Ciudad, type MapaCrudo } from '../src/reglas/ciudad';
import { CUERPOS, Mundo } from '../src/reglas/mundo';

const ciudad = new Ciudad(JSON.parse(readFileSync('public/mapa/posadas.json', 'utf8')) as MapaCrudo);

it('hay un máximo de cuerpos, quedan los nuevos y el que se está revisando no desaparece', () => {
  const m = new Mundo(ciudad, 5), j = m.sumar('a', 'Ana', 0)!;
  Object.assign(m, { poblar: () => {} });
  const matar = () => {
    const z = m.crearZombi(j.x, j.z);
    (m as unknown as { morir: (z: unknown, j: unknown) => void }).morir(z, j);
    return z;
  };
  let revisado = matar();
  while (revisado.cuerpo < 0) revisado = matar();
  j.abierto = revisado.cuerpo;
  let ultimo = revisado;
  for (let i = 0; i < CUERPOS * 2; i++) {
    ultimo = matar();
    m.paso(0.05);
    j.abierto = revisado.cuerpo;
  }
  expect(m.zombis.filter((z) => z.estado === 'muerto').length).toBe(CUERPOS);
  expect(m.zombis).toContain(revisado);
  expect(m.zombis).toContain(ultimo);
  expect(m.sueltos.size).toBeLessThanOrEqual(CUERPOS);
});
