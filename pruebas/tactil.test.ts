import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CONTROLES, masCercano, palanca, RADIO } from '../src/pantallas/controles';

describe('jugar en el celular', () => {
  it('todo lo que se hace con una tecla se puede hacer también con los dedos', () => {
    const codigo = ['principal', 'pantallas/rapido', ...readdirSync('src/vistas').filter((f) => f.endsWith('.ts')).map((f) => `vistas/${f.slice(0, -3)}`)].map((f) => readFileSync(`src/${f}.ts`, 'utf8')).join('\n').replace(/(Digit\d)(?=:)/g, "'$1'");
    const usadas = new Set([...codigo.matchAll(/'((?:Key|Digit|Arrow|Shift|Control|Alt|Numpad)\w+|F\d+|Space|Tab|Escape|Enter)'/g)].map((q) => q[1]));
    expect(usadas.size).toBeGreaterThan(10);
    const anotadas = new Set(CONTROLES.flatMap((c) => c.teclas));
    expect([...usadas].filter((t) => !anotadas.has(t)), 'sumá estas teclas en src/pantallas/controles.ts, con su control táctil').toEqual([]);
    for (const c of CONTROLES) expect(c.tactil, c.hace).not.toBe('');
  });
  it('la palanca va para donde va el dedo y no se mueve con el temblor', () => {
    expect(palanca(3, -4)).toEqual({ ad: 0, la: 0, corre: false });
    expect(palanca(0, -40)).toMatchObject({ ad: 1, la: 0, corre: false });
    const q = palanca(30, 30);
    expect(q.la).toBeCloseTo(Math.SQRT1_2);
    expect(q.ad).toBeCloseTo(-Math.SQRT1_2);
  });
  it('se corre llevando el dedo bien afuera, sin entrecortarse en el borde', () => {
    expect(palanca(RADIO * 1.3, 0).corre).toBe(false);
    expect(palanca(RADIO * 1.5, 0).corre).toBe(true);
    expect(palanca(RADIO * 1.3, 0, true).corre).toBe(true);
    expect(palanca(RADIO, 0, true).corre).toBe(false);
  });
  it('el golpe busca al más cercano, y a nadie si están lejos', () => {
    const cerca = { x: 1, z: 1 }, medio = { x: -2, z: 0 }, lejos = { x: 9, z: 9 };
    expect(masCercano(0, 0, [lejos, medio, cerca])).toBe(cerca);
    expect(masCercano(0, 0, [lejos])).toBeNull();
  });
});
