import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Ciudad, type MapaCrudo } from '../src/reglas/ciudad';
import { guardar } from '../src/reglas/guardado';
import { Mundo } from '../src/reglas/mundo';

const ciudad = new Ciudad(JSON.parse(readFileSync('public/mapa/posadas.json', 'utf8')) as MapaCrudo);
const con = () => { const m = new Mundo(ciudad, 5); return { m, j: m.sumar('a', 'Ana', 0)! }; };

describe('la base de los sistemas', () => {
  it('un pedido a un sistema que no existe, o mal armado, no rompe nada', () => {
    const { m } = con();
    m.orden('a', { o: 'hacer', s: 'nada', que: 'x', id: 1, v: 0 });
    m.orden('a', { o: 'hacer', s: 'constructor', que: 'x', id: NaN, v: 0 });
    m.paso(0.05);
    expect(m.foto('a', []).extra).toBeTypeOf('object');
    expect(guardar(m, 'a')!.extra).toBeTypeOf('object');
  });
  it('al que lleva el juego no lo devuelve atrás un mensaje viejo', () => {
    const { m, j } = con(), antes = { x: j.x, z: j.z }, p = ciudad.libreCerca(j.x + 1, j.z + 0.8);
    m.llevar(j, p.x, p.z);
    m.mover('a', antes.x, antes.z, 0, 'quieto', false);
    expect(j).toMatchObject(p);
    expect(m.sacarSucesos().filter((s) => s.s === 'llevar')).toHaveLength(1);
    m.mover('a', p.x, p.z, 0, 'quieto', false);
    expect(j.llevado).toBeUndefined();
  });
});
