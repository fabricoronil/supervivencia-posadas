import { expect, test } from 'vitest';
import { NIVELES, nivelSegun, ORDEN } from '../src/dibujo/calidad';

test('cada nivel de gráficos pide lo mismo o más que el anterior', () => {
  for (let i = 1; i < ORDEN.length; i++) {
    const antes = NIVELES[ORDEN[i - 1]], este = NIVELES[ORDEN[i]];
    for (const k of ['definicion', 'sombras', 'rincones', 'distancia', 'pasto'] as const) expect(este[k], `${ORDEN[i]} ${k}`).toBeGreaterThanOrEqual(antes[k]);
  }
});

test('el nivel automático baja cuanto más tarda la computadora', () => {
  const niveles = [2, 8, 18, 60].map((ms) => ORDEN.indexOf(nivelSegun(ms, false)));
  expect(niveles).toEqual([3, 2, 1, 0]);
});

test('un celular nunca arranca en alto', () => {
  for (const ms of [1, 10, 40]) expect(ORDEN.indexOf(nivelSegun(ms, true))).toBeLessThanOrEqual(1);
});
