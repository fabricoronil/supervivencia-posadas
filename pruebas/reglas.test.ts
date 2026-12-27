import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import { Ciudad, type MapaCrudo } from '../src/reglas/ciudad';
import { esGuardado, guardar, restaurar } from '../src/reglas/guardado';
import { MISIONES } from '../src/reglas/misiones';
import { MAX_JUGADORES, Mundo } from '../src/reglas/mundo';
import { cuantas, OBJETOS, PESO_MAXIMO, pesoDe } from '../src/reglas/objetos';
import { enVision } from '../src/reglas/vision';

const ciudad = new Ciudad(JSON.parse(readFileSync('public/mapa/posadas.json', 'utf8')) as MapaCrudo);
let m: Mundo;
const correr = (s: number) => { for (let i = 0; i < s * 20; i++) m.paso(0.05); };
const ir = (id: string, l: { x: number; z: number }) => Object.assign(m.jugadores.get(id)!, { x: l.x, z: l.z });
const sinZombis = () => { m.zombis.length = 0; (m as unknown as { poblar: () => void }).poblar = () => {}; };
beforeEach(() => { m = new Mundo(ciudad, 7); });

describe('la ciudad', () => {
  it('el río y los edificios no se pisan, la plaza sí', () => {
    expect(ciudad.solido(900, 900)).toBe(true);
    const p = ciudad.libreCerca(0, 0); expect(ciudad.entra(p.x, p.z)).toBe(true); expect(Math.hypot(p.x, p.z)).toBeLessThan(5);
  });
  it('todas las misiones y lo saqueable quedan en lugares a los que se llega caminando', () => {
    for (const [n, l] of Object.entries(m.lugares)) expect(ciudad.en(l.x, l.z) & 16, n).toBeTruthy();
    expect(ciudad.saqueables.length).toBeGreaterThan(300);
    for (const s of ciudad.saqueables) expect(ciudad.en(s.x, s.z) & 16, `${s.tipo} ${s.id}`).toBeTruthy();
  });
  it('sale igual en todas las computadoras', () => {
    const otra = new Ciudad(ciudad.mapa); expect(otra.adornos).toEqual(ciudad.adornos); expect(otra.saqueables).toEqual(ciudad.saqueables);
  });
});

describe('elegir dónde aparecer', () => {
  it('se aparece en el lugar elegido, también al revivir', () => {
    const l = m.lugares.mensu, j = m.sumar('a', 'Ana', 0, l)!; expect(Math.hypot(j.x - l.x, j.z - l.z)).toBeLessThan(2);
    sinZombis(); j.muerto = true; m.orden('a', { o: 'revivir' }); expect(j.muerto).toBe(false); expect(Math.hypot(j.x - l.x, j.z - l.z)).toBeLessThan(2);
    const c = m.lugares.bosetti; j.muerto = true; m.orden('a', { o: 'revivir', salida: c }); expect(Math.hypot(j.x - c.x, j.z - c.z)).toBeLessThan(2);
  });
  it('un lugar imposible o roto termina en la plaza', () => {
    for (const [i, q] of [{ x: 900, z: 900 }, { x: NaN, z: 0 }, { x: 'a', z: 1 }, null].entries()) { const j = m.sumar(`j${i}`, 'Ana', 0, q as never)!; expect(Math.hypot(j.x, j.z)).toBeLessThan(30); }
  });
});

describe('sobrevivir', () => {
  it('da hambre y sed, y sin comer se pierde vida', () => {
    const j = m.sumar('a', 'Ana', 0)!; sinZombis(); correr(30); expect(j.hambre).toBeLessThan(80); expect(j.sed).toBeLessThan(75);
    j.hambre = 0; j.sed = 0; const v = j.vida; correr(10); expect(j.vida).toBeLessThan(v);
  });
  it('comer, tomar y vendarse sirven', () => {
    const j = m.sumar('a', 'Ana', 0)!; sinZombis(); j.hambre = 20; j.sangra = true; j.vida = 50;
    m.orden('a', { o: 'usar', i: j.mochila.findIndex((c) => c.o === 'chipa') }); expect(j.hambre).toBe(38);
    m.orden('a', { o: 'usar', i: j.mochila.findIndex((c) => c.o === 'venda') }); expect(j.sangra).toBe(false); expect(j.vida).toBe(58);
  });
  it('un zombi persigue y muerde; a golpes cae', () => {
    const j = m.sumar('a', 'Ana', 0)!; sinZombis(); const p = ciudad.libreCerca(j.x, j.z + 6), z = m.crearZombi(p.x, p.z); z.r = Math.atan2(j.x - z.x, j.z - z.z); z.pausa = 0; z.corre = false;
    correr(12); expect(j.vida).toBeLessThan(100);
    for (let i = 0; i < 40 && z.estado !== 'muerto'; i++) { j.aguante = 100; j.vida = 100; m.orden('a', { o: 'golpe', r: Math.atan2(z.x - j.x, z.z - j.z) }); correr(0.7); }
    expect(z.estado).toBe('muerto'); expect(j.matados).toBe(1);
  });
  it('de noche hay más zombis que de día', () => {
    m.sumar('a', 'Ana', 0); const j = m.jugadores.get('a')!; const contar = () => m.zombis.filter((z) => z.estado !== 'muerto').length;
    const quieto = () => { for (let i = 0; i < 600; i++) { j.vida = 100; j.sangra = false; m.paso(0.05); } };
    m.hora = 12; quieto(); const dia = contar(); m.hora = 1; quieto(); expect(contar()).toBeGreaterThan(dia);
  });
  it('al morir deja sus cosas en el piso y puede volver', () => {
    const j = m.sumar('a', 'Ana', 0)!; sinZombis(); j.vida = 0.01; j.sangra = true; correr(1); expect(j.muerto).toBe(true); expect(m.sueltos.size).toBe(1);
    m.orden('a', { o: 'revivir' }); expect(j.muerto).toBe(false); expect(j.vida).toBe(100);
  });
});

describe('saquear', () => {
  it('se abre, se saca y no se repite', () => {
    const j = m.sumar('a', 'Ana', 0)!; sinZombis(); const s = ciudad.saqueables.find((q) => q.tipo === 'farmacia')!; ir('a', s);
    m.orden('a', { o: 'saquear', id: s.id }); correr(2); const f = m.foto('a', []); expect(f.yo!.abierto!.cosas.length).toBeGreaterThan(0);
    const antes = pesoDe(j.mochila); m.orden('a', { o: 'tomarTodo', id: s.id }); expect(pesoDe(j.mochila)).toBeGreaterThan(antes); expect(m.foto('a', []).vacios).toContain(s.id);
  });
  it('no se puede desde lejos ni cargar de más', () => {
    const j = m.sumar('a', 'Ana', 0)!; sinZombis(); const s = ciudad.saqueables.find((q) => q.tipo === 'nafta')!;
    m.orden('a', { o: 'saquear', id: s.id }); expect(j.saqueo).toBeNull();
    j.mochila.push({ o: 'nafta', n: 3 }); const id = 100500; m.sueltos.set(id, { id, x: j.x, z: j.z, cosas: [{ o: 'nafta', n: 1 }] });
    m.orden('a', { o: 'saquear', id }); correr(1); m.orden('a', { o: 'tomarTodo', id }); expect(pesoDe(j.mochila)).toBeLessThanOrEqual(PESO_MAXIMO); expect(m.sueltos.has(id)).toBe(true);
  });
});

describe('guardar la partida', () => {
  /** Guarda, pasa por texto como en el navegador y lo abre en un mundo nuevo. */
  const volver = () => {
    const g = JSON.parse(JSON.stringify(guardar(m, 'a')));
    const otro = new Mundo(ciudad, 99);
    otro.sumar('a', 'Ana', 0);
    expect(restaurar(otro, 'a', g)).toBe(true);
    return otro;
  };
  it('se vuelve al mismo lugar, con lo mismo y a la misma hora', () => {
    const j = m.sumar('a', 'Ana', 0, m.lugares.mensu)!;
    sinZombis();
    Object.assign(j, { vida: 41, hambre: 22, sed: 33, sangra: true, matados: 7 });
    j.mochila.push({ o: 'bate', n: 1, uso: 5 });
    j.arma = j.mochila.length - 1;
    m.hora = 22.5;
    m.dia = 3;
    Object.assign(m.misiones[0], { paso: 1, cuenta: 1 });
    const otro = volver();
    const { x, z, vida, hambre, sed, sangra, matados, mochila, arma } = j;
    expect(otro.jugadores.get('a')).toMatchObject({ x, z, vida, hambre, sed, sangra, matados, mochila, arma });
    expect([otro.hora, otro.dia]).toEqual([22.5, 3]);
    expect(otro.misiones).toEqual(m.misiones);
  });
  it('lo ya revisado no se vuelve a llenar', () => {
    m.sumar('a', 'Ana', 0);
    sinZombis();
    const s = ciudad.saqueables.find((q) => q.tipo === 'farmacia')!;
    ir('a', s);
    m.orden('a', { o: 'saquear', id: s.id });
    correr(2);
    m.orden('a', { o: 'tomarTodo', id: s.id });
    expect(volver().foto('a', []).vacios).toContain(s.id);
  });
  it('los bolsos siguen en el piso, con lo de los invitados, y no se pisan con los nuevos', () => {
    const a = m.sumar('a', 'Ana', 0)!;
    const b = m.sumar('b', 'Beto', 1)!;
    sinZombis();
    m.orden('a', { o: 'dejar', i: 1 });
    const otro = volver();
    const cosas = [...otro.sueltos.values()].flatMap((q) => q.cosas);
    expect(otro.sueltos.size).toBe(2);
    expect(cuantas(cosas, 'chipa')).toBe(2);
    expect(b.mochila.length).toBe(4);
    const c = otro.jugadores.get('a')!;
    c.x = a.x + 30;
    otro.orden('a', { o: 'dejar', i: 0 });
    expect(otro.sueltos.size).toBe(3);
  });
  it('quien murió sigue muerto y puede volver a empezar', () => {
    const j = m.sumar('a', 'Ana', 0)!;
    sinZombis();
    j.vida = 0.01;
    j.sangra = true;
    correr(1);
    const otro = volver();
    expect(otro.jugadores.get('a')!.muerto).toBe(true);
    otro.orden('a', { o: 'revivir' });
    expect(otro.jugadores.get('a')!.vida).toBe(100);
  });
  it('lo roto o viejo se descarta sin romper el juego', () => {
    m.sumar('a', 'Ana', 0);
    const g = guardar(m, 'a')!;
    for (const q of [null, 5, {}, { ...g, version: 0 }, { ...g, hora: 'x' }, { ...g, jugador: null }]) expect(esGuardado(q)).toBe(false);
    const mal = { ...g, jugador: { ...g.jugador, vida: 'x', arma: 9, mochila: [null, { o: 'tanque', n: 1 }, { o: 'agua', n: -2 }, { o: 'palo', n: 1 }] }, bolsos: [null, { x: 'a' }], revisados: [null, [-1, []]], misiones: [null] };
    expect(restaurar(m, 'a', mal as never)).toBe(true);
    const j = m.jugadores.get('a')!;
    expect(j.mochila).toEqual([{ o: 'palo', n: 1, uso: OBJETOS.palo.arma.golpes }]);
    expect([j.vida, j.arma, m.sueltos.size]).toEqual([100, 0, 0]);
    correr(1);
  });
});

describe('misiones', () => {
  it('están bien armadas', () => {
    const ids = MISIONES.map((q) => q.id); expect(new Set(ids).size).toBe(ids.length);
    for (const q of MISIONES) { expect(q.pasos.length).toBeGreaterThan(0); if (q.requiere) expect(ids).toContain(q.requiere); for (const p of q.premio) expect(OBJETOS[p.o]).toBeTruthy(); }
  });
  it('se pueden terminar todas, de a dos y sumando entre los dos', () => {
    const a = m.sumar('a', 'Ana', 0)!, b = m.sumar('b', 'Beto', 1)!; sinZombis();
    const cuidar = (s: number) => { for (let i = 0; i < s; i++) { for (const j of [a, b]) Object.assign(j, { vida: 100, hambre: 100, sed: 100 }); correr(1); } };
    const matar = (n: number) => { for (let i = 0; i < n; i++) { const z = m.crearZombi(a.x, a.z + 1); z.vida = 1; z.pausa = 9; a.aguante = 100; a.pausaGolpe = 0; m.orden('a', { o: 'golpe', r: 0 }); expect(z.estado).toBe('muerto'); } };
    const hecha = (id: string) => m.misiones.find((q) => q.id === id)!.hecha;
    a.mochila.push({ o: 'lata', n: 1 }); b.mochila.push({ o: 'gaseosa', n: 1 }); cuidar(1); matar(3); cuidar(1); expect(hecha('provisiones')).toBe(true);
    expect(cuantas(a.mochila, 'bate') + cuantas(b.mochila, 'bate')).toBe(2);
    a.mochila.push({ o: 'botiquin', n: 1 }); ir('a', m.lugares.catedral); cuidar(1); ir('b', m.lugares.catedral); cuidar(1); expect(hecha('catedral')).toBe(true);
    ir('a', m.lugares.bosetti); cuidar(1); matar(8); cuidar(1); expect(hecha('bosetti')).toBe(true);
    m.hora = 6.95; cuidar(4); expect(hecha('amanecer')).toBe(true);
    b.mochila = [{ o: 'radio', n: 1 }, { o: 'pilas', n: 2 }]; cuidar(1); ir('b', m.lugares.andresito); cuidar(50); expect(hecha('radio')).toBe(true);
    b.mochila = [{ o: 'nafta', n: 2 }]; ir('b', m.lugares.mensu); cuidar(65); expect(hecha('lancha')).toBe(true);
  });
});

describe('en línea', () => {
  it('no deja atravesar paredes, volar ni entrar de más', () => {
    const j = m.sumar('a', 'Ana', 0)!; const x = j.x, z = j.z;
    m.mover('a', x + 300, z, 0, 'correr', false); expect(j.x).toBe(x); m.mover('a', NaN, z, 0, 'correr', false); expect(j.x).toBe(x);
    m.orden('a', { o: 'usar', i: 99 }); m.orden('a', { o: 'dejar', i: -1 }); m.orden('a', null as never);
    for (let i = 0; i < 12; i++) m.sumar('j' + i, 'X', i); expect(m.jugadores.size).toBe(MAX_JUGADORES);
  });
});

describe('la vista', () => {
  it('lo de adelante se ve, lo de la espalda no, salvo que esté pegado', () => {
    expect(enVision(0, 0, 0, 0, 8)).toBe(true); expect(enVision(0, 0, 0, 0, -8)).toBe(false); expect(enVision(0, 0, 0, 0, -1.5)).toBe(true);
    expect(enVision(0, 0, Math.PI, 0, -8)).toBe(true);   // se dio vuelta a mirar
  });
});
