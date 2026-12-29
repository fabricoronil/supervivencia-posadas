// Levantar cuerpos, el olor, la sangre en el piso y la agonía.
import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import { Ciudad, DENTRO, type MapaCrudo } from '../src/reglas/ciudad';
import { guardar, restaurar } from '../src/reglas/guardado';
import { CUERPOS, Mundo, type Jugador, type Zombi } from '../src/reglas/mundo';
import { cuantas, type IdObjeto } from '../src/reglas/objetos';
import { AGONIA, AYUDAR } from '../src/reglas/sistemas/agonia';
import { ARDE, esPasto, HUELE } from '../src/reglas/sistemas/cuerpos';

const ciudad = new Ciudad(JSON.parse(readFileSync('public/mapa/posadas.json', 'utf8')) as MapaCrudo);
let m: Mundo, j: Jugador;
const correr = (s: number) => { for (let t = 0; t < s; t += 0.05) m.paso(0.05); };
const dar = (...l: IdObjeto[]) => { for (const o of l) j.mochila.push({ o, n: 1 }); };
const hacer = (s: string, que: string, id = 0, quien = 'a') => m.orden(quien, { o: 'hacer', s, que, id, v: 0 });
const matar = (x: number, z: number): Zombi => { const q = m.crearZombi(x, z); m.morir(q, j); return q; };
const muertos = () => m.zombis.filter((z) => z.estado === 'muerto');
/** Un punto de adentro de una casa con lugar alrededor, y uno de pasto. */
const adentro = (() => {
  for (const c of ciudad.interiores) for (const q of c.cuartos) {
    let x = 0, z = 0;
    for (let i = 0; i < q.p.length; i += 2) { x += q.p[i] / (q.p.length / 2); z += q.p[i + 1] / (q.p.length / 2); }
    if ([[0, 0], [0.6, 0], [-0.6, 0], [0, 0.6]].every(([a, b]) => ciudad.entra(x + a, z + b) && ciudad.en(x + a, z + b) & DENTRO)) return { x, z };
  }
  throw new Error('no hay casas');
})();
const pasto = (() => {
  for (let x = -300; x < 300; x += 3) for (let z = -300; z < 300; z += 3) if ([0, 1, 2, 3, 4].every((k) => { return esPasto(ciudad, x + k, z) && ciudad.entra(x + k, z); })) return { x: x + 1, z };
  throw new Error('no hay pasto');
})();
const ir = (p: { x: number; z: number }) => { j.x = p.x; j.z = p.z; };

beforeEach(() => {
  m = new Mundo(ciudad, 4);
  Object.assign(m, { poblar: () => {} });
  j = m.sumar('a', 'Ana', 0)!;
  j.gracia = 0;
});

describe('levantar los cuerpos', () => {
  const levantar = () => { ir(pasto); const z = matar(pasto.x + 0.8, pasto.z); hacer('cuerpos', 'levantar', z.id); correr(1.3); return z; };
  it('va atrás del que lo arrastra, con lo que tenía encima, y queda donde lo suelta', () => {
    ir(pasto);
    let z = matar(pasto.x + 0.8, pasto.z);
    while (z.cuerpo < 0) z = matar(pasto.x + 0.8, pasto.z);
    hacer('cuerpos', 'levantar', z.id);
    correr(1.3);
    expect(m.sistemas.cuerpos.foto(j).lleva).toEqual([['a', z.id]]);
    const antes = j.aguante;
    for (let i = 0; i < 40; i++) { j.x += 0.05; j.anim = 'caminar'; m.paso(0.05); }
    expect(Math.hypot(z.x - j.x, z.z - j.z)).toBeLessThan(1.2);
    expect(m.sueltos.get(z.cuerpo)!.x).toBe(z.x);
    expect(j.aguante).toBeLessThan(antes);
    hacer('cuerpos', 'soltar');
    const x = z.x;
    j.x += 1;
    m.paso(0.05);
    expect(z.x).toBe(x);
  });
  it('arrastrando no se trepa, no se recarga, no se duerme ni se sube a un auto; la llave de la puerta sí', () => {
    const z = levantar(), { aberturas, armas, vida, autos } = m.sistemas, pedidos: string[] = [];
    for (const [n, s] of Object.entries({ aberturas, armas, vida, autos })) s.hacer = (_j: Jugador, q: { que: string }) => { pedidos.push(`${n} ${q.que}`); };
    for (const [s, que] of [['aberturas', 'trepar'], ['aberturas', 'valla'], ['armas', 'recargar'], ['armas', 'talar'], ['vida', 'acostar'], ['autos', 'acompanar'], ['aberturas', 'llave']]) hacer(s, que);
    m.orden('a', { o: 'subir', id: 0 });
    m.orden('a', { o: 'golpe', r: 0 });
    expect(pedidos).toEqual(['aberturas llave']);
    expect(j.auto).toBe(-1);
    expect(m.sistemas.cuerpos.carga.get('a')).toBe(z.id);
  });
  it('los de una familia quedan adentro y se sacan por la puerta', () => {
    const n = new Mundo(ciudad, 4), k = n.sumar('a', 'Ana', 0)!;
    j = k; m = n;
    let sacados = 0;
    for (const c of ciudad.interiores) {
      if (c.clase !== 'casa' || sacados >= 4) continue;
      const p = ciudad.puertas[c.puertas[0]], paso = (d: number) => ({ x: p.x + p.nx * d, z: p.z + p.nz * d });
      const dentro = [-1.4, 1.4].map(paso).find((q) => ciudad.interiorEn(q.x, q.z) === c && ciudad.entra(q.x, q.z)), fuera = [2.6, -2.6].map(paso).find((q) => !ciudad.interiorEn(q.x, q.z) && ciudad.entra(q.x, q.z));
      if (!dentro || !fuera) continue;
      n.zombis.length = 0;
      Object.assign(k, { ...dentro, aguante: 100, vida: 100 });
      const z = n.crearZombi(dentro.x, dentro.z);
      n.morir(z, k);
      z.t = 1000;
      expect(n.sistemas.cuerpos.queda(z)).toBe(true);
      Object.assign(n, { poblar: () => {} });
      ciudad.ponerPuerta(p.id, 1);
      hacer('cuerpos', 'levantar', z.id);
      correr(1.3);
      k.anim = 'caminar';
      for (let i = 1; i <= 80; i++) { k.x = dentro.x + ((fuera.x - dentro.x) * i) / 80; k.z = dentro.z + ((fuera.z - dentro.z) * i) / 80; k.aguante = 100; n.paso(0.05); }
      for (let i = 0; i < 30; i++) { k.x += (fuera.x - dentro.x) / 80; k.z += (fuera.z - dentro.z) / 80; n.paso(0.05); }
      hacer('cuerpos', 'soltar');
      expect(ciudad.interiorEn(z.x, z.z)).toBeNull();
      ciudad.ponerPuerta(p.id, 0);
      sacados++;
    }
    expect(sacados).toBe(4);
  });
  it('durmiendo al lado, el cuerpo envejece con el reloj', () => {
    ir(adentro);
    const z = matar(adentro.x, adentro.z);
    correr(1);
    const t = z.t;
    m.hora += 0.25;
    m.paso(0.05);
    expect(z.t - t).toBeGreaterThan(9);
  });
  it('con las manos ocupadas no se pega ni se revisa, y un golpe hace que se caiga', () => {
    levantar();
    m.sacarSucesos();
    m.orden('a', { o: 'golpe', r: 0 });
    expect(m.sacarSucesos().some((s) => s.s === 'golpe')).toBe(false);
    j.vida -= 6;
    m.paso(0.05);
    expect(m.sistemas.cuerpos.ocupado(j)).toBe(false);
  });
  it('no se alcanza de lejos, ni dos el mismo', () => {
    ir(pasto);
    const lejos = matar(pasto.x + 8, pasto.z);
    hacer('cuerpos', 'levantar', lejos.id);
    correr(1.3);
    expect(m.sistemas.cuerpos.ocupado(j)).toBe(false);
    const z = levantar(), b = m.sumar('b', 'Beto', 1)!;
    b.x = j.x; b.z = j.z;
    hacer('cuerpos', 'levantar', z.id, 'b');
    correr(1.3);
    expect(m.sistemas.cuerpos.ocupado(b)).toBe(false);
  });
  it('el de la calle se va solo; el de la casa y el que se movió, no', () => {
    const casa = matar(adentro.x, adentro.z), movido = levantar();
    hacer('cuerpos', 'soltar');
    const calle = matar(pasto.x + 1, pasto.z);
    correr(185);
    expect(m.zombis).toContain(casa);
    expect(m.zombis).toContain(movido);
    expect(m.zombis).not.toContain(calle);
  }, 20000);
  it('los que no entran en el tope se guardan y vuelven, y se recuperan otro día', () => {
    ir(adentro);
    for (let i = 0; i < CUERPOS + 5; i++) matar(adentro.x, adentro.z);
    correr(1);
    expect(muertos().length).toBe(CUERPOS);
    expect(m.sistemas.cuerpos.lejanos.length).toBe(5);
    const g = guardar(m, 'a')!, otro = new Mundo(ciudad, 9);
    Object.assign(otro, { poblar: () => {} });
    otro.sumar('b', 'Ana', 0);
    restaurar(otro, 'b', g);
    otro.paso(0.05);
    expect(otro.zombis.filter((z) => z.estado === 'muerto').length).toBe(CUERPOS);
    expect(otro.sistemas.cuerpos.lejanos.length).toBe(5);
    expect(new Set([...otro.zombis, ...otro.sistemas.cuerpos.lejanos].map((z) => z.id)).size).toBe(CUERPOS + 5);
  });
  it('lo guardado roto no rompe nada', () => {
    for (const g of [null, 3, { cuerpos: [null, { id: 'x' }, { id: 4, x: 1 }], restos: [1, ['a']] }]) m.sistemas.cuerpos.restaurar(g);
    m.sistemas.sangre.restaurar([null, [1], ['a', 1, 2, 3]]);
    m.sistemas.agonia.restaurar('hola');
    m.paso(0.05);
    expect(m.sistemas.cuerpos.lejanos.length + m.sistemas.sangre.manchas.length).toBe(0);
  });
});

describe('el olor', () => {
  it('un cuerpo viejo adentro da náuseas: no se cura, la comida cae mal, y sacándolo se pasa', () => {
    ir(adentro);
    const z = matar(adentro.x + 0.6, adentro.z);
    correr(1);
    expect(m.sistemas.cuerpos.nausea(j)).toBe(false);
    z.t = HUELE + 1;
    m.sacarSucesos();
    correr(1);
    expect(m.sistemas.cuerpos.nausea(j)).toBe(true);
    expect(m.sacarSucesos().some((s) => s.s === 'aviso' && /olor/.test(s.texto))).toBe(true);
    j.vida = 60;
    dar('lata');
    correr(3);
    expect(j.vida).toBeLessThanOrEqual(60);
    j.hambre = 50;
    m.orden('a', { o: 'usar', i: 0 });
    expect(j.vida).toBeLessThan(60);
    expect(j.hambre).toBeLessThan(65);
    z.x = pasto.x; z.z = pasto.z;
    correr(1);
    expect(m.sistemas.cuerpos.nausea(j)).toBe(false);
  });
  it('se quema afuera con nafta y fósforos, la pila entera; adentro no', () => {
    ir(adentro);
    dar('nafta', 'fosforos');
    const z = matar(adentro.x + 0.6, adentro.z);
    hacer('cuerpos', 'quemar', z.id);
    correr(3);
    expect(m.zombis).toContain(z);
    m.sacarZombi(m.zombis.indexOf(z));
    m.sistemas.cuerpos.lejanos.length = 0;
    ir(pasto);
    const uno = matar(pasto.x + 1, pasto.z);
    matar(pasto.x + 1.5, pasto.z);
    hacer('cuerpos', 'quemar', uno.id);
    correr(3);
    expect(muertos().length).toBe(0);
    expect(cuantas(j.mochila, 'nafta')).toBe(0);
    expect(cuantas(j.mochila, 'fosforos')).toBe(1);
    expect(m.sistemas.cuerpos.fuegos.length).toBe(1);
    correr(ARDE + 1);
    expect(m.sistemas.cuerpos.restos).toEqual([[expect.any(Number), expect.any(Number), 1]]);
  });
  it('se entierra con pala y en el pasto', () => {
    ir(pasto);
    const z = matar(pasto.x + 1, pasto.z);
    hacer('cuerpos', 'enterrar', z.id);
    correr(10);
    expect(m.zombis).toContain(z);
    j.mochila.push({ o: 'pala', n: 1, uso: 70 });
    hacer('cuerpos', 'enterrar', z.id);
    correr(10);
    expect(m.zombis).not.toContain(z);
    expect(m.sistemas.cuerpos.restos.length).toBe(1);
  });
});

describe('la sangre', () => {
  it('el que sangra deja un rastro, más seguido cuanto peor está, y quieto un charquito', () => {
    const gotas = (vida: number) => {
      m.sistemas.sangre.manchas = [];
      ir(pasto);
      j.sangra = true;
      for (let i = 0; i < 200; i++) { j.vida = vida; j.x = pasto.x + (i % 60) * 0.05; j.anim = 'caminar'; m.paso(0.05); }
      return m.sistemas.sangre.manchas.length;
    };
    expect(gotas(10)).toBeGreaterThan(gotas(90));
    m.sistemas.sangre.manchas = [];
    j.anim = 'quieto';
    for (let i = 0; i < 300; i++) { j.vida = 50; m.paso(0.05); }
    expect(m.sistemas.sangre.manchas.length).toBe(1);
    expect(m.sistemas.sangre.manchas[0].tam).toBeGreaterThan(35);
    expect(m.foto('a', []).jugadores[0].w).toMatch(/sangre:[12]/);
  });
  it('un zombi que no vio a nadie sigue el rastro fresco hacia lo más nuevo', () => {
    ir({ x: pasto.x + 200, z: pasto.z });
    const z = m.crearZombi(pasto.x, pasto.z);
    z.pausa = 60;
    for (let k = 0; k < 4; k++) m.sistemas.sangre.dejar(pasto.x + k, pasto.z, 10, true);
    correr(0.6);
    expect(z.destino!.x).toBeCloseTo(pasto.x + 3, 1);
  });
  it('se limpia con trapo y agua, y sin eso avisa qué falta', () => {
    ir(adentro);
    m.sistemas.sangre.dejar(adentro.x + 0.5, adentro.z, 100);
    hacer('sangre', 'limpiar');
    correr(5);
    expect(m.sistemas.sangre.manchas.length).toBe(1);
    dar('trapo', 'agua');
    hacer('sangre', 'limpiar');
    correr(5);
    expect(m.sistemas.sangre.manchas.length).toBe(0);
    expect(j.mochila).toEqual([]);
  });
});

describe('la agonía', () => {
  const caer = () => { j.vida = -0.5; m.paso(0.05); };
  it('con la vida en cero no muere enseguida: tiene un rato, y después sí', () => {
    caer();
    expect(j.muerto).toBe(false);
    expect(m.foto('a', []).yo!.agonia).toBe(AGONIA);
    correr(AGONIA - 2);
    expect(j.muerto).toBe(false);
    correr(3);
    expect(j.muerto).toBe(true);
  });
  it('se salva vendándose quieto; con comida no, y no puede pegar', () => {
    caer();
    dar('lata', 'venda');
    m.orden('a', { o: 'usar', i: 0 });
    correr(4);
    expect(j.agonia).toBeDefined();
    m.sacarSucesos();
    m.orden('a', { o: 'golpe', r: 0 });
    expect(m.sacarSucesos().some((s) => s.s === 'golpe')).toBe(false);
    m.orden('a', { o: 'rapido', que: 'cura' });
    correr(4);
    expect(j.agonia).toBeUndefined();
    expect(j.vida).toBeGreaterThan(10);
    expect(j.sangra).toBe(false);
  });
  it('un compañero lo levanta, y mientras lo atiende el tiempo no corre', () => {
    const b = m.sumar('b', 'Beto', 1)!;
    caer();
    j.agonia = 2;
    hacer('agonia', 'ayudar', 0, 'b');
    expect(b.tarea).toBeNull();   // está lejos
    b.x = j.x; b.z = j.z;
    hacer('agonia', 'ayudar', 0, 'b');
    correr(AYUDAR + 0.5);
    expect(j.muerto).toBe(false);
    expect(j.agonia).toBeUndefined();
  });
  it('si lo siguen mordiendo se acorta, y la infección no se cura', () => {
    caer();
    j.vida = -10;
    m.paso(0.05);
    expect(j.agonia).toBeLessThan(AGONIA - 5);
    const b = m.sumar('b', 'Beto', 1)!;
    b.salud.fiebre = 100; b.salud.infectado = true;
    b.mochila.push({ o: 'botiquin', n: 1 });
    m.paso(0.05);
    m.orden('b', { o: 'usar', i: 0 });
    correr(26);
    expect(b.muerto).toBe(true);
  });
  it('en el piso no se duerme, no se trepa, no se dispara ni se sube a un auto', () => {
    const { vida, armas } = m.sistemas;
    Object.assign(vida, { usos: new Map([['a', { como: 1, id: 1, lleva: 5 }]]) });
    caer();
    expect((vida as unknown as { usos: Map<string, unknown> }).usos.size).toBe(0);
    const pedidos: string[] = [];
    for (const s of [vida, armas, m.sistemas.aberturas, m.sistemas.autos]) s.hacer = (_j: Jugador, q: { que: string }) => { pedidos.push(q.que); };
    for (const [s, que] of [['vida', 'acostar'], ['armas', 'recargar'], ['aberturas', 'trepar'], ['autos', 'acompanar']]) hacer(s, que);
    m.orden('a', { o: 'golpe', r: 0 });
    m.orden('a', { o: 'subir', id: 0 });
    expect(pedidos).toEqual([]);
    expect(j.auto).toBe(-1);
  });
  it('salir y volver a entrar no salva', () => {
    caer();
    correr(20);
    const g = guardar(m, 'a')!, otro = new Mundo(ciudad, 9), q = otro.sumar('b', 'Ana', 0)!;
    restaurar(otro, 'b', g);
    otro.paso(0.05);
    expect(q.agonia).toBeLessThan(21);
  });
  it('el que está mal se queja y los zombis lo oyen; el sano no', () => {
    const quejas = () => { m.sacarSucesos(); correr(40); return m.sacarSucesos().filter((s) => s.s === 'sis' && s.de === 'agonia').length; };
    expect(quejas()).toBe(0);
    let radio = 0;
    m.ruido = (_x, _z, r) => { radio = r; };
    j.vida = 20; j.hambre = 30;
    expect(quejas()).toBeGreaterThan(2);
    expect(radio).toBe(8);
  });
});
