import { clima } from '../src/reglas/clima';
import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import { AUTOS, conducir, toca } from '../src/reglas/autos';
import { crearAzar } from '../src/reglas/azar';
import { Ciudad, DENTRO, LLEGA, type MapaCrudo } from '../src/reglas/ciudad';
import { ABIERTA, CERRADA, ROTA } from '../src/reglas/interiores';
import { guiar } from '../src/reglas/guia';
import { esGuardado, guardar, restaurar } from '../src/reglas/guardado';
import { MISIONES } from '../src/reglas/misiones';
import { capacidad, MAX_JUGADORES, Mundo } from '../src/reglas/mundo';
import { cuantas, OBJETOS, pesoDe } from '../src/reglas/objetos';
import { AGONIA } from '../src/reglas/sistemas/agonia';
import { alAzar } from '../src/reglas/salidas';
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
    const otra = new Ciudad(ciudad.mapa); expect(otra.adornos).toEqual(ciudad.adornos); expect(otra.saqueables).toEqual(ciudad.saqueables); expect(otra.interiores.length).toBe(ciudad.interiores.length); expect(otra.puertas[otra.puertas.length - 1]).toEqual(ciudad.puertas[ciudad.puertas.length - 1]);
  }, 40000);   // arma la ciudad entera de nuevo: con la computadora ocupada tarda
});

describe('entrar a las casas', () => {
  const casa = () => ciudad.interiores.filter((c) => c.clase === 'casa' && c.cuartos.length > 3 && c.caja.largo < 20).sort((a, b) => Math.hypot(a.caja.cx, a.caja.cz) - Math.hypot(b.caja.cx, b.caja.cz))[0];
  /** Un punto a "d" metros de la puerta: positivo afuera, negativo adentro. */
  const frente = (id: number, d: number) => { const p = ciudad.puertas[id]; return { x: p.x + p.nx * d, z: p.z + p.nz * d }; };
  const caminar = (p: { x: number; z: number }, a: { x: number; z: number }) => { for (let i = 0; i < 80; i++) { const d = Math.hypot(a.x - p.x, a.z - p.z); if (d < 0.1) break; ciudad.mover(p, ((a.x - p.x) / d) * 0.1, ((a.z - p.z) / d) * 0.1); } return Math.hypot(a.x - p.x, a.z - p.z); };
  it('se puede entrar a muchas casas y a los edificios importantes', () => {
    expect(ciudad.interiores.filter((c) => c.clase === 'casa').length).toBeGreaterThan(900);
    for (const n of ['Catedral San José', 'Municipalidad de Posadas', 'Honorable Concejo Deliberante']) { const l = ciudad.mapa.lugares.find((q) => q.n === n)!; expect(ciudad.interiorEn(l.x, l.z), n).toBeTruthy(); }
    expect(ciudad.interiores.some((c) => ciudad.mapa.edificios[c.edificio].t === 'rosadita')).toBe(true);
    for (const t of ['farmacia', 'policia', 'clinica', 'almacen', 'ferreteria']) expect(ciudad.interiores.some((c) => c.rubro === t), t).toBe(true);
  });
  it('toda puerta de calle deja pasar abierta y frena cerrada', () => {
    m.sumar('a', 'Ana', 0);
    let pasan = 0;
    for (const c of ciudad.interiores) {
      const id = c.puertas[0], a = frente(id, 0.9);
      ciudad.ponerPuerta(id, CERRADA); expect(caminar({ ...a }, frente(id, -1.2)), `puerta ${id}`).toBeGreaterThan(0.9);
      ciudad.ponerPuerta(id, ABIERTA); if (caminar({ ...a }, frente(id, -1.2)) < 0.5) pasan++;
    }
    expect(pasan / ciudad.interiores.length).toBeGreaterThan(0.93);   // en el resto hay un mueble enfrente: se esquiva
  });
  it('la puerta se abre y se cierra de cerca, no de lejos ni con alguien en el medio', () => {
    const j = m.sumar('a', 'Ana', 0)!; sinZombis(); const id = casa().puertas[0]; ciudad.ponerPuerta(id, CERRADA);
    m.orden('a', { o: 'puerta', id }); expect(ciudad.estadoPuerta(id)).toBe(CERRADA);
    ir('a', frente(id, 1.3)); m.orden('a', { o: 'puerta', id }); expect(ciudad.estadoPuerta(id)).toBe(ABIERTA);
    ir('a', frente(id, 0)); m.orden('a', { o: 'puerta', id }); expect(ciudad.estadoPuerta(id)).toBe(ABIERTA);
    ir('a', frente(id, 1.3)); m.orden('a', { o: 'puerta', id }); expect(ciudad.estadoPuerta(id)).toBe(CERRADA);
    m.orden('a', { o: 'puerta', id: 1e9 }); expect(j.muerto).toBe(false);
  });
  it('un zombi no muerde a través de la puerta: primero la rompe y después entra', () => {
    const j = m.sumar('a', 'Ana', 0)!, c = casa(), id = c.puertas[0]; sinZombis();
    for (const p of c.puertas) ciudad.ponerPuerta(p, p === id ? CERRADA : ABIERTA);
    const a = ciudad.libreCerca(frente(id, -1.6).x, frente(id, -1.6).z), f = frente(id, 1.2); ir('a', a);
    const z = m.crearZombi(f.x, f.z); z.blanco = 'a'; z.pausa = 0; z.corre = false; z.vel = 1.4;
    correr(8); expect(j.vida).toBe(100); expect(ciudad.estadoPuerta(id)).toBe(CERRADA); expect(ciudad.interiorEn(z.x, z.z)).toBeNull();
    let rota = false; for (let i = 0; i < 60 && j.vida === 100; i++) { correr(1); Object.assign(j, { hambre: 90, sed: 90 }); rota ||= ciudad.estadoPuerta(id) === ROTA; }
    expect(rota).toBe(true); expect(j.vida).toBeLessThan(100); expect(ciudad.interiorEn(z.x, z.z)).toBe(c);
    ir('a', frente(id, 1.3)); m.orden('a', { o: 'puerta', id }); expect(ciudad.estadoPuerta(id)).toBe(ROTA);
  });
  it('un zombi de la calle llega hasta el fondo de la casa por las puertas', () => {
    const c = casa(); sinZombis(); for (const p of c.puertas) ciudad.ponerPuerta(p, ABIERTA);
    const lejos = [...c.escondites].sort((a, b) => Math.hypot(b.x - ciudad.puertas[c.puertas[0]].x, b.z - ciudad.puertas[c.puertas[0]].z) - Math.hypot(a.x - ciudad.puertas[c.puertas[0]].x, a.z - ciudad.puertas[c.puertas[0]].z))[0];
    const j = m.sumar('a', 'Ana', 0)!; ir('a', lejos); const f = frente(c.puertas[0], 3), z = m.crearZombi(f.x, f.z); z.blanco = 'a'; z.pausa = 0; z.vel = 1.4;
    for (let i = 0; i < 30; i++) { z.alerta = 6; correr(1); }   // sin olvidarse: acá se prueba que encuentra el camino
    expect(j.vida).toBeLessThan(100);
  });
  it('adentro hay cosas para juntar y no se agarran a través de una pared', () => {
    m.sumar('a', 'Ana', 0); sinZombis(); const s = ciudad.saqueables.find((q) => q.tipo === 'heladera')!; ir('a', s); m.orden('a', { o: 'saquear', id: s.id }); expect(m.jugadores.get('a')!.saqueo).toBeTruthy();
    const c = casa(), id = c.puertas[0]; ciudad.ponerPuerta(id, CERRADA); const b = frente(id, -0.95); m.sueltos.set(100900, { id: 100900, ...b, cosas: [{ o: 'agua', n: 1 }] });
    ir('a', frente(id, 0.9)); m.orden('a', { o: 'saquear', id: 100900 }); expect(m.jugadores.get('a')!.saqueo?.id).not.toBe(100900);
  });
  it('lo que hace uno con las puertas les llega a los demás', () => {
    m.sumar('a', 'Ana', 0); const id = casa().puertas[0]; ciudad.ponerPuerta(id, ROTA); const l = m.foto('a', []).puertas; expect(l).toContainEqual([id, ROTA]);
    ciudad.reiniciarPuertas(); ciudad.acomodarPuertas(l); expect(ciudad.estadoPuerta(id)).toBe(ROTA); ciudad.acomodarPuertas([]); expect(ciudad.puertasMovidas()).toEqual([]);
  });
});

describe('elegir dónde aparecer', () => {
  it('se aparece en el lugar elegido, y al morir siempre en otro lado', () => {
    const l = m.lugares.mensu, j = m.sumar('a', 'Ana', 0, l)!; expect(Math.hypot(j.x - l.x, j.z - l.z)).toBeLessThan(2);
    sinZombis(); j.muerto = true; m.orden('a', { o: 'revivir' }); expect(j.muerto).toBe(false); expect(Math.hypot(j.x - l.x, j.z - l.z)).toBeGreaterThan(100);
    ir('a', l); const c = m.lugares.bosetti; j.muerto = true; m.orden('a', { o: 'revivir', salida: c }); expect(Math.hypot(j.x - c.x, j.z - c.z)).toBeLessThan(2);
  });
  it('al morir no se puede elegir el mismo lugar, ni mandando la orden a mano', () => {
    const l = m.lugares.mensu;
    const j = m.sumar('a', 'Ana', 0, l)!;
    sinZombis();
    for (const salida of [l, { x: l.x + 20, z: l.z }, { x: NaN, z: 0 }, null]) {
      ir('a', l);
      j.muerto = true;
      m.orden('a', { o: 'revivir', salida });
      expect(j.muerto).toBe(false);
      expect(Math.hypot(j.x - l.x, j.z - l.z)).toBeGreaterThan(100);
    }
  });
  it('al azar cae en la calle, donde se puede caminar, y no siempre en el mismo lado', () => {
    const azar = crearAzar(3);
    const l = Array.from({ length: 60 }, () => alAzar(ciudad, azar));
    for (const p of l) {
      expect(ciudad.en(p.x, p.z) & (LLEGA | DENTRO)).toBe(LLEGA);
      expect(ciudad.entra(p.x, p.z)).toBe(true);
    }
    expect(new Set(l.map((p) => `${Math.round(p.x / 50)},${Math.round(p.z / 50)}`)).size).toBeGreaterThan(30);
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
    const j = m.sumar('a', 'Ana', 0)!; sinZombis(); j.mochila = [{ o: 'chipa', n: 1 }, { o: 'venda', n: 1 }]; j.hambre = 20; j.sangra = true; j.vida = 50;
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
    const j = m.sumar('a', 'Ana', 0)!; sinZombis(); j.mochila = [{ o: 'agua', n: 1 }]; j.vida = 0.01; j.sangra = true; correr(1); expect(j.muerto).toBe(false); expect(j.agonia).toBeGreaterThan(30); correr(AGONIA); expect(j.muerto).toBe(true); expect(m.sueltos.size).toBe(1);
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
    j.mochila.push({ o: 'nafta', n: 2 }); const id = 100500; m.sueltos.set(id, { id, x: j.x, z: j.z, cosas: [{ o: 'nafta', n: 1 }] });
    m.orden('a', { o: 'saquear', id }); correr(1); m.orden('a', { o: 'tomarTodo', id }); expect(pesoDe(j.mochila)).toBeLessThanOrEqual(capacidad(j)); expect(m.sueltos.has(id)).toBe(true);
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
    a.mochila.push({ o: 'agua', n: 2 }, { o: 'chipa', n: 1 });
    b.mochila.push({ o: 'chipa', n: 1 });
    m.orden('a', { o: 'dejar', i: 1 });
    const otro = volver();
    const cosas = [...otro.sueltos.values()].flatMap((q) => q.cosas);
    expect(otro.sueltos.size).toBe(2);
    expect(cuantas(cosas, 'chipa')).toBe(2);
    expect(b.mochila.length).toBe(1);
    const c = otro.jugadores.get('a')!;
    c.x = a.x + 30;
    otro.orden('a', { o: 'dejar', i: 0 });
    expect(otro.sueltos.size).toBe(3);
  });
  it('la ropa, las heridas, lo aprendido, las puertas y los autos quedan como estaban', () => {
    const j = m.sumar('a', 'Ana', 0)!;
    sinZombis();
    j.ropa = { torso: { o: 'campera', n: 1, uso: 70, c: 0x345c3c } };
    j.salud.heridas.push({ zona: 'brazos', mordida: false, riesgo: 12, falta: 50, limpia: true, pastilla: false, tapada: true });
    j.saber.niveles.mecanica = 2;
    j.saber.puntos = 1;
    j.mochila.push({ o: 'llaveauto', n: 1, de: 3 });
    const p = ciudad.puertas.find((q) => q.cerrada)!;
    ciudad.ponerPuerta(p.id, 2);
    m.tapias.set(p.id + 1, 2);
    m.aguantan.set(p.id + 1, 440);
    const lejos = ciudad.libreCerca(0, 0);
    Object.assign(m.auto(3)!, { x: lejos.x, z: lejos.z, motor: 33, cerrado: false, puente: true });
    const estado = ciudad.estadoPuerta(p.id), { ropa, salud, saber, mochila } = j, otro = volver();
    expect(otro.jugadores.get('a')).toMatchObject({ ropa, salud, saber, mochila });
    expect(ciudad.estadoPuerta(p.id)).toBe(estado);
    expect([otro.tapias.get(p.id + 1), otro.aguantan.get(p.id + 1)]).toEqual([2, 440]);
    expect(otro.auto(3)).toMatchObject({ x: lejos.x, z: lejos.z, motor: 33, cerrado: false, puente: true });
    ciudad.reiniciarPuertas();
    ciudad.reponerAutos();
  });
  it('quien murió sigue muerto y puede volver a empezar', () => {
    const j = m.sumar('a', 'Ana', 0)!;
    sinZombis();
    j.vida = 0.01;
    j.sangra = true;
    correr(AGONIA + 1);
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
    a.mochila.push({ o: 'lata', n: 3 }); b.mochila.push({ o: 'gaseosa', n: 2 }); cuidar(1); matar(3); cuidar(1); expect(hecha('provisiones')).toBe(true);
    expect(cuantas(a.mochila, 'bate') + cuantas(b.mochila, 'bate')).toBe(2);
    a.mochila.push({ o: 'botiquin', n: 1 }, { o: 'venda', n: 2 }); ir('a', m.lugares.catedral); cuidar(1); ir('b', m.lugares.catedral); cuidar(1); expect(hecha('catedral')).toBe(true);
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

describe('el tiempo', () => {
  it('el primer día arranca despejado y al atardecer llueve', () => {
    expect(clima(1, 16)).toEqual({ nubes: 0, lluvia: 0, niebla: 0 });
    expect(clima(1, 19.5).lluvia).toBeGreaterThan(0.7);
  });
  it('siempre queda entre 0 y 1, cambia de a poco y no siempre llueve', () => {
    let antes = clima(1, 0), secos = 0, total = 0;
    for (let h = 0; h < 24 * 30; h += 0.05) {
      const k = clima(1 + Math.floor(h / 24), h % 24);
      for (const v of Object.values(k)) expect(v >= 0 && v <= 1).toBe(true);
      expect(Math.abs(k.lluvia - antes.lluvia)).toBeLessThan(0.1);
      antes = k; total++; if (!k.lluvia) secos++;
    }
    expect(secos / total).toBeGreaterThan(0.5);
  });
});

describe('pelear y sobrevivir mejor', () => {
  const solo = () => { const j = m.sumar('a', 'Ana', 0)!; sinZombis(); return j; };
  const enfrente = (d: number) => { const j = m.jugadores.get('a')!, p = ciudad.libreCerca(j.x, j.z + d), z = m.crearZombi(p.x, p.z); z.pausa = 0; z.corre = false; z.vel = 1.2; z.r = Math.atan2(j.x - z.x, j.z - z.z); return z; };
  it('empujar aleja sin lastimar y corta el mordisco', () => {
    const j = solo(), z = enfrente(1.1), vida = z.vida; z.blanco = 'a'; z.estado = 'morder'; z.t = 0;
    m.orden('a', { o: 'empujar', r: Math.atan2(z.x - j.x, z.z - j.z) }); correr(0.6);
    expect(Math.hypot(z.x - j.x, z.z - j.z)).toBeGreaterThan(1.8); expect(z.vida).toBe(vida); expect(j.vida).toBe(100);
  });
  it('por sorpresa pega más fuerte', () => {
    const j = solo(), pegar = (blanco: string | null) => { const z = enfrente(1.2); z.vida = 1000; z.blanco = blanco; j.pausaGolpe = 0; j.aguante = 100; m.orden('a', { o: 'golpe', r: Math.atan2(z.x - j.x, z.z - j.z) }); const saco = 1000 - z.vida; m.zombis.length = 0; return saco; };
    let sorpresa = 0, avisado = 0; for (let i = 0; i < 20; i++) { sorpresa += pegar(null); avisado += pegar('a'); }
    expect(sorpresa).toBeGreaterThan(avisado * 1.3);
  });
  it('varios zombis juntos no bajan de golpe', () => {
    const j = solo(); for (let i = 0; i < 8; i++) { const z = enfrente(1); z.blanco = 'a'; z.estado = 'morder'; z.t = 0.4; }
    correr(0.5); expect(j.vida).toBeGreaterThan(85); expect(j.vida).toBeLessThan(100);
  });
  it('al perderte te sigue un rato, busca y se rinde', () => {
    const j = solo(), z = enfrente(8); z.blanco = 'a'; z.alerta = 6; Object.assign(j, ciudad.libreCerca(j.x + 200, j.z));
    correr(1); expect(z.blanco).toBeNull(); expect(z.busca).toBeGreaterThan(0); correr(60); expect(z.busca).toBe(0);
  });
  it('un botón elige qué comer, y avisa si falta o sobra', () => {
    const j = solo(); j.mochila = [{ o: 'chipa', n: 1 }, { o: 'reviro', n: 1 }]; j.arma = -1; j.hambre = 40;
    m.orden('a', { o: 'rapido', que: 'come' }); expect(j.hambre).toBe(75); expect(j.mochila.map((c) => c.o)).toEqual(['chipa']);
    m.sacarSucesos(); m.orden('a', { o: 'rapido', que: 'toma' }); j.hambre = 100; m.orden('a', { o: 'rapido', que: 'come' });
    expect(j.mochila.length).toBe(1); expect(m.sacarSucesos().filter((s) => s.s === 'aviso').length).toBe(2);
    m.orden('a', { o: 'rapido', que: 'x' as never });
  });
  it('avisa una sola vez cuando empieza el hambre', () => {
    const j = solo(); j.hambre = 30.5; m.sacarSucesos(); correr(20);
    expect(m.sacarSucesos().filter((s) => s.s === 'aviso' && /hambre/.test(s.texto)).length).toBe(1);
  });
  it('agarrar un arma mejor la empuña', () => {
    const j = solo(); j.mochila = [{ o: 'palo', n: 1, uso: 25 }]; j.arma = 0; m.sueltos.set(100500, { id: 100500, x: j.x, z: j.z, cosas: [{ o: 'machete', n: 1, uso: 50 }] });
    m.orden('a', { o: 'saquear', id: 100500 }); correr(1); m.orden('a', { o: 'tomarTodo', id: 100500 }); expect(j.mochila[j.arma].o).toBe('machete');
    m.orden('a', { o: 'cambiarArma' }); expect(j.mochila[j.arma].o).toBe('palo');
  });
  it('la guía lleva a donde puede haber lo que falta, sin repetir lo revisado', () => {
    const q = { x: 0, z: 0, saqueables: ciudad.saqueables, lugares: m.lugares, mochila: [], revisado: () => false }, paso = MISIONES.find((k) => k.id === 'catedral')!.pasos[0];
    const uno = guiar(paso, 0, q)!; expect(uno.id).toBeGreaterThanOrEqual(0);
    expect(guiar(paso, 0, { ...q, revisado: (id) => id === uno.id })!.id).not.toBe(uno.id);
    expect(guiar(paso, 0, { ...q, mochila: [{ o: 'venda', n: 3 }] })!.nombre).toMatch(/Catedral/);
  });
});

describe('los autos', () => {
  const subir = (n = 0) => {
    const j = m.sumar('a', 'Fabri', 0)!, e = ciudad.autos[n];
    Object.assign(m.auto(n)!, { cerrado: false, puente: true, motor: 100, ruedas: [0, 0, 0, 0] });   // listo para andar: cómo abrirlo se prueba en realismo.test.ts
    ir('a', ciudad.libreCerca(e.x, e.z)); m.orden('a', { o: 'subir', id: n });
    return { j, e, a: m.autos.get(n)! };
  };
  it('hay de los cuatro modelos, estacionados y con nafta', () => {
    expect(new Set(ciudad.autos.map((a) => a.modelo)).size).toBe(AUTOS.length);
    expect(ciudad.autos.length).toBeGreaterThan(300);
    for (const a of ciudad.autos) { expect(ciudad.solido(a.x, a.z)).toBe(true); expect(a.nafta).toBeGreaterThan(10); }
  });
  it('al subir deja libre el lugar, al bajar lo ocupa y uno queda parado al lado', () => {
    sinZombis(); const { j, e } = subir(); expect(j.auto).toBe(0); expect(ciudad.solido(e.x, e.z)).toBe(false);
    m.orden('a', { o: 'golpe', r: 0 }); expect(j.pausaGolpe).toBe(0);
    m.orden('a', { o: 'bajar' }); expect(j.auto).toBe(-1); expect(ciudad.solido(e.x, e.z)).toBe(true); expect(ciudad.entra(j.x, j.z)).toBe(true);
    expect(Math.hypot(j.x - e.x, j.z - e.z)).toBeLessThan(6);
  });
  it('de lejos no se sube, y dos no manejan el mismo', () => {
    const { a } = subir(); m.sumar('b', 'Primo', 1); m.orden('b', { o: 'subir', id: 0 }); expect(m.jugadores.get('b')!.auto).toBe(-1);
    ir('b', a); m.orden('b', { o: 'subir', id: 0 }); expect(m.jugadores.get('b')!.auto).toBe(-1); expect(a.quien).toBe('a');
  });
  it('atropella zombis, gasta nafta y se carga con un bidón', () => {
    sinZombis(); const { j, a } = subir(), z = m.crearZombi(a.x + Math.sin(a.r) * 4, a.z + Math.cos(a.r) * 4); z.vida = 50; z.pausa = 9;
    const antes = a.nafta;
    for (let i = 0; i < 14; i++) { Object.assign(j, { x: a.x + Math.sin(a.r) * 0.6, z: a.z + Math.cos(a.r) * 0.6 }); a.x = j.x; a.z = j.z; m.paso(0.05); }
    expect(z.estado).toBe('muerto'); expect(j.matados).toBe(1); expect(a.nafta).toBeLessThan(antes);
    a.nafta = 5; j.mochila.push({ o: 'nafta', n: 1 }); m.orden('a', { o: 'usar', i: j.mochila.length - 1 }); expect(a.nafta).toBe(50); expect(cuantas(j.mochila, 'nafta')).toBe(0);
  });
  it('contra una pared frena y no la atraviesa; un choque fuerte lastima', () => {
    const t = AUTOS[0]; let chocaron = 0;
    for (const e of ciudad.autos.slice(0, 40)) {
      ciudad.sacarAuto(e.id); const q = { x: e.x, z: e.z, r: e.r + 0.9, vel: 0, giro: 0 }; if (toca(ciudad, t, q.x, q.z, q.r)) continue;
      for (let i = 0; i < 240; i++) { if (conducir(ciudad, t, q, { pedal: 1, volante: 0, freno: false }, 1 / 60, true) > 1.5) chocaron++; expect(toca(ciudad, t, q.x, q.z, q.r)).toBe(0); }
    }
    expect(chocaron).toBeGreaterThan(5);
    const { j } = subir(60); m.orden('a', { o: 'choque', f: 14 }); expect(j.vida).toBeLessThan(90);
  });
  it('sin nafta no acelera, y otra partida empieza con todo en su lugar', () => {
    const e = ciudad.autos[3], q = { x: e.x, z: e.z, r: e.r, vel: 0, giro: 0 }; conducir(ciudad, AUTOS[0], q, { pedal: 1, volante: 0, freno: false }, 0.1, false); expect(q.vel).toBe(0);
    const { j } = subir(3); j.vida = -5; m.paso(0.05); expect(j.agonia).toBeGreaterThan(0); expect(j.auto).toBe(-1);
    ciudad.dejarAuto(3, 0, 0, 0); new Mundo(ciudad, 1); expect(ciudad.solido(e.x, e.z)).toBe(true); expect(ciudad.saqueables).toEqual(new Ciudad(ciudad.mapa).saqueables);
  }, 40000);
});

describe('los lugares conocidos', () => {
  const { hitos, costanera } = ciudad.paseos;
  it('la plaza, la Costanera y las paradas tienen lo suyo, y nada se atraviesa', () => {
    const cuantos = (t: string) => hitos.filter((h) => h.t === t).length;
    for (const t of ['libertad', 'madre', 'dorados', 'matero', 'letras']) expect(cuantos(t), t).toBe(1);
    expect(cuantos('farola')).toBeGreaterThan(20);
    expect(cuantos('colectivo')).toBeGreaterThan(5);
    for (const h of hitos) expect(ciudad.solido(h.x, h.z), h.t).toBe(true);
  });
  it('se puede caminar toda la vereda de la Costanera y rodear cada cosa', () => {
    const anchos = costanera.filter((p) => p.ancho > 4), llega = (x: number, z: number) => { const q = ciudad.libreCerca(x, z); return Math.hypot(q.x - x, q.z - z) < 3; };
    expect(anchos.length).toBeGreaterThan(200);
    for (const p of anchos) expect(llega(p.x + p.nx * p.ancho * 0.6, p.z + p.nz * p.ancho * 0.6)).toBe(true);
    for (const h of hitos) { const q = ciudad.libreCerca(h.x, h.z); expect(Math.hypot(q.x - h.x, q.z - h.z), h.t).toBeLessThan(5); }
  });
});
