import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import { crearAzar } from '../src/reglas/azar';
import { Ciudad, SOLIDO, type MapaCrudo } from '../src/reglas/ciudad';
import { guardar, restaurar } from '../src/reglas/guardado';
import { CERRADA, ROTA } from '../src/reglas/interiores';
import { Mundo, type Jugador } from '../src/reglas/mundo';
import { armarBotin, cuantas, objeto, type Cosa } from '../src/reglas/objetos';
import { altoDe, balasPara, esArbol, hachazosPara, precision } from '../src/reglas/sistemas/armas';

const ciudad = new Ciudad(JSON.parse(readFileSync('public/mapa/posadas.json', 'utf8')) as MapaCrudo);
let m: Mundo, j: Jugador;
const correr = (s: number) => { for (let i = 0; i < s * 20; i++) m.paso(0.05); };
const pistola = (b: number): Cosa => ({ o: 'pistola', n: 1, uso: 100, b });
const pedir = (que: string, id = 0) => m.orden('a', { o: 'hacer', s: 'armas', que, id, v: 0 });
/** Un zombi quieto a `d` metros para el lado que mira. */
const blanco = (d: number, r = 0) => { const z = m.crearZombi(j.x + Math.sin(r) * d, j.z + Math.cos(r) * d); Object.assign(z, { corre: false, vel: 0, pausa: 999, r: 0 }); return z; };
/** Un lugar con `largo` metros libres hacia el norte. */
const despejado = (largo: number) => {
  for (let x = -40; x < 40; x += 2) for (let z = -40; z < 40; z += 2) if (Array.from({ length: largo }, (_, d) => ciudad.entra(x, z + d)).every(Boolean)) return { x, z };
  throw new Error('no hay lugar');
};
/** Un árbol sin nada alrededor, con el jugador al lado. */
const arbolSolo = () => {
  const id = ciudad.adornos.findIndex((a) => esArbol(a) && [0, 1, 2, 3, 4, 5, 6, 7].every((k) => [1.3, 4, 8].every((d) => ciudad.entra(a.x + Math.cos(k * 0.785) * d, a.z + Math.sin(k * 0.785) * d, 0.4))));
  const a = ciudad.adornos[id];
  Object.assign(j, { x: a.x, z: a.z - 1.3 });
  return { id, a };
};
beforeEach(() => {
  m = new Mundo(ciudad, 7);
  m.poblar = () => {};
  j = m.sumar('a', 'Ana', 0)!;
  Object.assign(j, despejado(20), { r: 0, luz: true, hambre: 100, sed: 100 });
  m.hora = 12;
});

describe('armas de fuego', () => {
  it('un tiro gasta una bala, mata de lejos y se oye desde lejos', () => {
    j.mochila = [pistola(15)]; j.arma = 0; j.saber.niveles.punteria = 5;
    const z = blanco(8), oye = m.crearZombi(j.x, j.z + 60);
    oye.destino = null;
    m.orden('a', { o: 'golpe', r: 0 });
    expect(oye.destino).not.toBeNull();
    correr(0.4);
    for (let k = 0; k < 8 && z.estado !== 'muerto'; k++) { m.orden('a', { o: 'golpe', r: Math.atan2(z.x - j.x, z.z - j.z) }); correr(0.4); }
    expect(z.estado).toBe('muerto');
    expect(j.mochila[0].b).toBeLessThan(15);
    expect(j.saber.tiros).toBeGreaterThan(0);
  });
  it('no atraviesa paredes', () => {
    const c = ciudad.interiores.find((q) => q.clase === 'casa')!, p = ciudad.puertas[c.puertas[0]];
    ciudad.ponerPuerta(p.id, CERRADA);
    Object.assign(j, { x: p.x + p.nx * 2, z: p.z + p.nz * 2, r: Math.atan2(-p.nx, -p.nz) });
    j.mochila = [pistola(15)]; j.arma = 0;
    const z = m.crearZombi(p.x - p.nx * 1.2, p.z - p.nz * 1.2), vida = z.vida;
    for (let k = 0; k < 6; k++) { j.pausaGolpe = 0; m.golpear(j); }
    expect(z.vida).toBe(vida);
    expect(j.mochila[0].b).toBe(9);
  });
  it('sin balas hace clic y no lastima', () => {
    j.mochila = [pistola(0)]; j.arma = 0;
    const z = blanco(1.2), vida = z.vida;
    m.golpear(j);
    expect(m.sucesos.some((s) => s.s === 'sis' && s.que === 'clic')).toBe(true);
    expect(z.vida).toBe(vida);
  });
  it('corriendo y sin saber le erra mucho más', () => {
    const aciertos = (anim: string, nivel: number) => {
      m.r = crearAzar(5);
      let n = 0;
      for (let k = 0; k < 80; k++) {
        m.zombis.length = 0;
        const z = blanco(12);
        z.vida = z.vidaMax = 1e6;
        Object.assign(j, { anim, pausaGolpe: 0, r: 0 });
        j.saber.niveles.punteria = nivel; j.saber.tiros = 0;
        j.mochila = [pistola(1)]; j.arma = 0;
        m.golpear(j);
        if (z.vida < 1e6) n++;
      }
      return n;
    };
    const novato = aciertos('quieto', 0), corriendo = aciertos('correr', 0), experto = aciertos('quieto', 5);
    expect(corriendo).toBeLessThan(novato * 0.6);
    expect(experto).toBeGreaterThan(novato);
    expect(novato).toBeGreaterThan(25);
  });
  it('la práctica mejora la puntería', () => {
    const antes = precision(j);
    j.saber.tiros = 40;
    expect(precision(j)).toBeGreaterThan(antes);
  });
  it('recargar pone el cargador más lleno y tarda', () => {
    j.mochila = [pistola(2), { o: 'cargador', n: 1, b: 6 }, { o: 'cargador', n: 1, b: 14 }]; j.arma = 0;
    pedir('recargar');
    expect(j.mochila[0].b).toBe(2);
    m.golpear(j);
    expect(j.mochila[0].b).toBe(2);   // recargando no dispara
    correr(2);
    expect(j.mochila.map((c) => c.b)).toEqual([14, 6, 2]);
  });
  it('las balas sueltas entran de a una, quieto, y no sobran ni faltan', () => {
    j.mochila = [pistola(0), { o: 'cargador', n: 1, b: 3 }, { o: 'balas', n: 20 }]; j.arma = 0;
    m.orden('a', { o: 'usar', i: 1 });
    correr(5);
    expect(j.mochila[1].b).toBe(15);
    expect(cuantas(j.mochila, 'balas')).toBe(8);
    expect(balasPara(j.mochila, objeto('pistola').fuego!)).toBe(23);
  });
  it('la escopeta se carga de a un cartucho y le pega a varios', () => {
    j.mochila = [{ o: 'escopeta', n: 1, uso: 100, b: 0 }, { o: 'cartuchos', n: 7 }]; j.arma = 0;
    pedir('recargar');
    correr(4.5);
    expect(j.mochila[0].b).toBe(5);
    expect(cuantas(j.mochila, 'cartuchos')).toBe(2);
    const l = [blanco(3, -0.12), blanco(3, 0.12)], vidas = l.map((z) => z.vida);
    m.golpear(j);
    expect(l.every((z, i) => z.vida < vidas[i])).toBe(true);
  });
  it('un arma de fuego no se apila, y en el piso y guardada conserva sus balas', () => {
    j.mochila = [pistola(4), pistola(9), { o: 'cargador', n: 1, b: 7 }, { o: 'balas', n: 5 }]; j.arma = 0;
    m.orden('a', { o: 'dejar', i: 1 });
    expect([...m.sueltos.values()][0].cosas[0]).toMatchObject({ o: 'pistola', b: 9 });
    const g = guardar(m, 'a')!, otro = new Mundo(ciudad, 3);
    otro.sumar('b', 'Ana', 0);
    restaurar(otro, 'b', g);
    expect(otro.jugadores.get('b')!.mochila).toEqual([pistola(4), { o: 'cargador', n: 1, b: 7 }, { o: 'balas', n: 5 }]);
    (g.jugador.mochila[0] as { b: unknown }).b = 9999;
    restaurar(otro, 'b', g);
    expect(otro.jugadores.get('b')!.mochila[0].b).toBe(15);
  });
  it('casi no hay armas de fuego en las casas', () => {
    const r = crearAzar(3);
    let n = 0;
    for (let k = 0; k < 4000; k++) for (const t of ['cajonera', 'ropero', 'alacena', 'deposito']) n += cuantas(armarBotin(t, r), 'pistola');
    expect(n).toBeGreaterThan(0);
    expect(n).toBeLessThan(90);
  });
});

describe('las comisarías', () => {
  const comisarias = () => ciudad.interiores.filter((c) => c.clase === 'comisaria');
  const armeroDe = (id: number) => ciudad.saqueables.find((s) => s.tipo === 'armero' && ciudad.interiorEn(s.x, s.z)?.id === id)!;
  it('tienen guardia, calabozos con la puerta cerrada y sala de armas', () => {
    expect(comisarias().length).toBeGreaterThan(1);
    for (const c of comisarias()) {
      const usos = c.cuartos.map((q) => q.uso);
      for (const u of ['guardia', 'calabozo', 'armeria', 'oficina'] as const) expect(usos, `falta ${u}`).toContain(u);
      expect(c.muebles.map((q) => q.t)).toEqual(expect.arrayContaining(['armero', 'locker', 'radiopolicial']));
      expect(armeroDe(c.id)).toBeTruthy();
    }
  });
  it('se llenan de policías al acercarse, y uno tiene la llave del armero', () => {
    const c = comisarias()[0], s = armeroDe(c.id);
    Object.assign(j, { x: s.x, z: s.z, gracia: 1e6 });
    correr(1.2);
    const policias = m.zombis.filter((z) => z.modelo === 6);
    expect(policias.length).toBeGreaterThan(2);
    m.orden('a', { o: 'saquear', id: s.id });
    expect(j.saqueo).toBeNull();
    for (const z of policias) if (z.estado !== 'muerto') { z.vida = 0; m.morir(z, j); }
    correr(0.1);
    const llave = [...m.sueltos.values()].flatMap((b) => b.cosas).filter((q) => q.o === 'llavearmero');
    expect(llave).toContainEqual({ o: 'llavearmero', n: 1, de: c.id });   // las dos del centro están a media cuadra: puede haber otra
    m.zombis.length = 0;
    j.mochila = [...llave];
    Object.assign(j, { x: s.x, z: s.z });
    m.orden('a', { o: 'saquear', id: s.id });
    correr(2);
    expect(j.abierto).toBe(s.id);
    expect(cuantas(m.cosasDe(s.id), 'pistola')).toBe(1);
    expect(cuantas(j.mochila, 'llavearmero')).toBe(llave.length - 1);
  });
  it('sin la llave, el armero se fuerza con ruido', () => {
    const c = comisarias()[1], s = armeroDe(c.id);
    Object.assign(j, { x: s.x, z: s.z, gracia: 1e6 });
    pedir('armero', s.id);
    correr(1);
    expect(m.sistemas.armas.abiertos.has(s.id)).toBe(false);   // a mano limpia no
    m.sistemas.armas['revisarComisarias'] = () => {};
    m.zombis.length = 0;
    j.mochila = [{ o: 'martillo', n: 1, uso: 50 }];
    m.sucesos = [];
    pedir('armero', s.id);
    correr(10);
    expect(m.sucesos.filter((q) => q.s === 'sis' && q.que === 'palanca').length).toBe(9);
    expect(m.sistemas.armas.abiertos.has(s.id)).toBe(true);
  });
});

describe('el hacha', () => {
  const hacha = (): Cosa => ({ o: 'hacha', n: 1, uso: 110 });
  it('tala un árbol: cae, deja pasar y quedan troncos', () => {
    const { id, a } = arbolSolo();
    pedir('talar', id);
    correr(1);
    expect(ciudad.talados.has(id)).toBe(false);   // sin hacha no
    j.mochila = [hacha()];
    pedir('talar', id);
    for (let k = 0; k < 20; k++) { j.aguante = 100; correr(1); }
    expect(ciudad.talados.has(id)).toBe(true);
    expect(ciudad.en(a.x, a.z) & SOLIDO).toBe(0);
    const t = m.sistemas.armas.talados.get(id)!, habia = t.n;
    expect(habia).toBeGreaterThan(1);
    pedir('levantar', id);
    expect(cuantas(j.mochila, 'tronco')).toBe(1);
    expect(t.n).toBe(habia - 1);
    m.orden('a', { o: 'fabricar', id: 'tablas2' });
    correr(9);
    expect(cuantas(j.mochila, 'tabla')).toBe(2);
    // otra partida empieza con todos en pie
    new Mundo(ciudad, 1);
    expect(ciudad.en(a.x, a.z) & SOLIDO).toBe(SOLIDO);
  });
  it('si se camina, para; y los hachazos dados quedan', () => {
    const { id, a } = arbolSolo();
    j.mochila = [hacha()];
    pedir('talar', id);
    correr(2);
    j.anim = 'caminar';
    correr(0.2);
    j.anim = 'quieto';
    expect(m.sistemas.armas.foto(j).b).toBeUndefined();
    m.sucesos = [];
    pedir('talar', id);
    for (let k = 0; k < 20; k++) { j.aguante = 100; correr(1); }
    const n = m.sucesos.filter((q) => q.s === 'sis' && q.que === 'hachazo').length;
    expect(n).toBeGreaterThan(0);
    expect(n).toBeLessThan(hachazosPara(a));
  });
  it('el árbol que cae aplasta al zombi que está abajo', () => {
    const { id, a } = arbolSolo(), z = m.crearZombi(a.x, a.z + altoDe(a) * 0.5), lejos = m.crearZombi(a.x + 7, a.z);
    for (const q of [z, lejos]) Object.assign(q, { vel: 0, pausa: 999 });
    m.sistemas.armas.voltear(id, 0, 'a');
    correr(1);
    expect(z.estado).not.toBe('muerto');
    correr(1);
    expect(z.estado).toBe('muerto');
    expect(lejos.estado).not.toBe('muerto');
  });
  it('rompe una puerta cerrada', () => {
    const p = ciudad.puertas.find((q) => q.calle)!;
    ciudad.ponerPuerta(p.id, CERRADA);
    m.tapias.set(p.id, 1);
    Object.assign(j, { x: p.x + p.nx * 1.2, z: p.z + p.nz * 1.2, mochila: [hacha()] });
    pedir('puerta', p.id);
    for (let k = 0; k < 8; k++) { j.aguante = 100; correr(1); }
    expect(ciudad.estadoPuerta(p.id)).toBe(ROTA);
    expect(m.tapias.has(p.id)).toBe(false);
  });
  it('lo talado se guarda; lo guardado roto no molesta', () => {
    const { id, a } = arbolSolo();
    m.sistemas.armas.voltear(id, 1, 'a');
    const g = guardar(m, 'a')!, otro = new Mundo(ciudad, 3);
    otro.sumar('b', 'Ana', 0);
    expect(ciudad.talados.has(id)).toBe(false);
    restaurar(otro, 'b', g);
    expect(ciudad.talados.has(id)).toBe(true);
    expect(ciudad.en(a.x, a.z) & SOLIDO).toBe(0);
    for (const malo of [null, 5, { adornos: ciudad.adornos.length, talados: [[1e9, 0, 1], 'x', [id]], abiertos: [0, 'a'], marcas: 3 }]) expect(() => new Mundo(ciudad, 1).sistemas.armas.restaurar(malo)).not.toThrow();
  });
  it('de lejos no se tala ni se levanta nada', () => {
    const { id, a } = arbolSolo();
    j.mochila = [hacha()];
    j.z = a.z - 6;
    pedir('talar', id);
    correr(2);
    expect(m.sistemas.armas.foto(j).b).toBeUndefined();
    m.sistemas.armas.voltear(id, 0, 'a');
    correr(2);
    pedir('levantar', id);
    expect(cuantas(j.mochila, 'tronco')).toBe(0);
  });
});
