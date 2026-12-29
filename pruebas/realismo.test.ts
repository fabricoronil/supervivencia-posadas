// Lo que hace más real al juego: heridas, ropa, habilidades, fabricar, tirar zombis y los autos que se rompen.
import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import { AUTOS } from '../src/reglas/autos';
import { comoEsta, desempacar, empacar, rinde } from '../src/reglas/averias';
import { crearAzar } from '../src/reglas/azar';
import { Ciudad, type MapaCrudo } from '../src/reglas/ciudad';
import { aprender, cuesta, mejorar, POR_PUNTO, sinSaber } from '../src/reglas/habilidades';
import { CICATRIZA, HASTA_MORIR, lastimar, pasoSalud, riesgoTotal, sano, tratar, zarpazo } from '../src/reglas/heridas';
import { CERRADA, ROTA } from '../src/reglas/interiores';
import { capacidad, Mundo, type Jugador } from '../src/reglas/mundo';
import { AGONIA } from '../src/reglas/sistemas/agonia';
import { BOTIN, cuantas, OBJETOS, type IdObjeto } from '../src/reglas/objetos';
import { RECETAS } from '../src/reglas/recetas';
import { cuida, encimaDe } from '../src/reglas/ropa';
import type { QueAuto } from '../src/reglas/taller';

const ciudad = new Ciudad(JSON.parse(readFileSync('public/mapa/posadas.json', 'utf8')) as MapaCrudo);
let m: Mundo, j: Jugador;
const correr = (s: number) => { for (let i = 0; i < s * 20; i++) m.paso(0.05); };
const cuidado = (s: number) => { for (let i = 0; i < s; i++) { Object.assign(j, { vida: 100, hambre: 90, sed: 90 }); correr(1); } };
const dar = (...l: IdObjeto[]) => { for (const o of l) j.mochila.push({ o, n: 1, ...('arma' in OBJETOS[o] ? { uso: 50 } : {}) }); };
beforeEach(() => {
  m = new Mundo(ciudad, 7);
  (m as unknown as { poblar: () => void }).poblar = () => {};
  j = m.sumar('a', 'Ana', 0)!;
});

describe('empezar sin nada', () => {
  it('sin mochila, sin arma y sin ropa encontrada; al revivir, igual', () => {
    for (let v = 0; v < 2; v++) {
      expect(j.mochila).toEqual([]);
      expect(j.arma).toBe(-1);
      expect(j.ropa).toEqual({});
      j.mochila.push({ o: 'bate', n: 1 }); j.ropa = { cabeza: { o: 'gorra', n: 1 } }; j.saber.puntos = 3; j.vida = -1;
      correr(AGONIA + 1);
      expect(j.muerto).toBe(true);
      expect([...m.sueltos.values()].at(-1)!.cosas.map((c) => c.o).sort()).toEqual(['bate', 'gorra']);
      m.orden('a', { o: 'revivir' });
    }
  });
});

describe('mordidas y rasguños', () => {
  it('una mordida mata siempre, y con pastillas solo tarda más', () => {
    const morir = (pastillas: boolean) => {
      const s = sano(), r = crearAzar(3); let t = 0;
      lastimar(s, 'brazos', true);
      while (s.fiebre < 100 && t < 9999) { if (pastillas && !s.alivio) tratar(s, 'pastilla'); pasoSalud(s, 1, r); t++; }
      return t;
    };
    expect(Math.abs(morir(false) - HASTA_MORIR)).toBeLessThan(3);
    expect(morir(true)).toBeGreaterThan(HASTA_MORIR * 1.4);
    expect(morir(true)).toBeLessThan(HASTA_MORIR * 2);
  });
  it('un rasguño infecta a veces, y curarlo baja mucho la posibilidad', () => {
    const infectados = (curar: boolean) => {
      let n = 0; const r = crearAzar(11);
      for (let i = 0; i < 2000; i++) {
        const s = sano(); lastimar(s, 'torso', false);
        if (curar) { tratar(s, 'limpia'); tratar(s, 'pastilla'); tratar(s, 'pastilla'); }
        pasoSalud(s, CICATRIZA + 1, r); if (s.infectado) n++;
      }
      return n / 20;
    };
    expect(Math.abs(infectados(false) - 25)).toBeLessThan(4);
    expect(infectados(true)).toBeLessThan(7);
    expect(infectados(true)).toBeGreaterThan(1);
  });
  it('en la partida: la mordida termina en muerte y el muerto se levanta', () => {
    lastimar(j.salud, 'brazos', true);
    cuidado(HASTA_MORIR - 20); expect(j.muerto).toBe(false);
    for (let i = 0; i < 60 && !j.muerto; i++) cuidado(1); expect(j.muerto).toBe(true);
    expect(m.zombis.some((z) => z.modelo === j.modelo && Math.hypot(z.x - j.x, z.z - j.z) < 3)).toBe(true);
  });
  it('el botón de curarse usa alcohol y antibióticos en un rasguño, una vez cada uno', () => {
    lastimar(j.salud, 'pies', false); j.mochila = [{ o: 'alcohol', n: 2 }, { o: 'pastillas', n: 2 }];
    const r0 = riesgoTotal(j.salud);
    for (let i = 0; i < 4; i++) m.orden('a', { o: 'rapido', que: 'cura' });
    expect(riesgoTotal(j.salud)).toBeLessThan(r0 * 0.3);
    expect(cuantas(j.mochila, 'alcohol') + cuantas(j.mochila, 'pastillas')).toBe(2);
  });
  it('los zombis golpean, rasguñan y cada tanto muerden; la ropa frena', () => {
    const contar = (o: IdObjeto | null) => { const r = crearAzar(5), l = { golpe: 0, rasguno: 0, mordida: 0 }; for (let i = 0; i < 4000; i++) l[zarpazo(r, cuida(o && { o, n: 1, uso: 100 }), 1)]++; return l; };
    const sin = contar(null), con = contar('chaleco');
    expect(sin.golpe).toBeGreaterThan(sin.rasguno); expect(sin.rasguno).toBeGreaterThan(sin.mordida); expect(sin.mordida).toBeGreaterThan(100);
    expect(con.mordida).toBeLessThan(sin.mordida * 0.3); expect(con.rasguno).toBeLessThan(sin.rasguno * 0.2);
  });
});

describe('pelear a mano', () => {
  const enfrente = () => { const p = ciudad.libreCerca(j.x, j.z + 1), z = m.crearZombi(p.x, p.z); z.pausa = 9; return z; };
  const hacia = (z: { x: number; z: number }) => Math.atan2(z.x - j.x, z.z - j.z);
  it('un empujón puede tirarlos: en el piso no muerden, y después se levantan', () => {
    let cayeron = 0;
    for (let i = 0; i < 40; i++) { const z = enfrente(); j.aguante = 100; j.pausaGolpe = 0; m.orden('a', { o: 'empujar', r: hacia(z) }); if (z.estado === 'caido') cayeron++; m.zombis.length = 0; }
    expect(cayeron).toBeGreaterThan(8); expect(cayeron).toBeLessThan(32);
    const z = enfrente(); z.blanco = 'a'; z.estado = 'caido'; z.t = 0; z.piso = 2;
    correr(1.8); expect(j.vida).toBe(100); expect(z.estado).toBe('caido');
    correr(1.6); expect(['caido', 'levanta']).not.toContain(z.estado);
  });
  it('pisar al que está en el piso saca mucho más que una trompada', () => {
    const pegar = (caido: boolean) => { const z = enfrente(); z.vida = 1000; z.blanco = 'a'; if (caido) { z.estado = 'caido'; z.piso = 9; } j.aguante = 100; j.pausaGolpe = 0; m.orden('a', { o: 'golpe', r: hacia(z) }); m.zombis.length = 0; return 1000 - z.vida; };
    expect(pegar(true)).toBeGreaterThan(pegar(false) * 1.9);
  });
  it('del zombi caído se saca su ropa, y uno se la pone', () => {
    let ropa: IdObjeto | undefined;
    for (let i = 0; i < 12 && !ropa; i++) {
      const z = enfrente(); z.vida = 1; j.aguante = 100; j.pausaGolpe = 0; m.orden('a', { o: 'golpe', r: hacia(z) }); expect(z.estado).toBe('muerto');
      const c = m.sueltos.get(z.cuerpo); if (!c) continue;
      expect(m.foto('a', []).bolsos.find((b) => b.id === c.id)!.c).toBe(1);
      m.orden('a', { o: 'saquear', id: c.id }); correr(1.2); expect(m.foto('a', []).yo!.abierto!.tipo).toBe('cuerpo');
      m.orden('a', { o: 'tomarTodo', id: c.id });
      ropa = j.mochila.find((q) => 'ropa' in OBJETOS[q.o])?.o;
    }
    expect(ropa).toBeTruthy();
    const i = j.mochila.findIndex((c) => c.o === ropa), c = j.mochila[i]; expect(c.c).toBeTypeOf('number');
    m.orden('a', { o: 'usar', i }); expect(Object.values(j.ropa)).toContainEqual(c); expect(m.foto('a', []).jugadores[0].w).toContain(ropa);
    const [parte] = Object.keys(j.ropa) as (keyof typeof j.ropa)[]; m.orden('a', { o: 'desvestir', parte }); expect(j.ropa).toEqual({}); expect(j.mochila).toContainEqual(c);
  });
  it('todos los zombis llevan ropa que existe, y una mochila deja cargar más', () => {
    for (let k = 0; k < 200; k++) for (const c of encimaDe(k % 7, k, crearAzar(k))) expect(OBJETOS[c.o], c.o).toBeTruthy();
    const antes = capacidad(j); j.mochila = [{ o: 'mochilon', n: 1, uso: 100, c: 1 }]; m.orden('a', { o: 'usar', i: 0 }); expect(capacidad(j)).toBe(antes + 12);
    j.mochila = [{ o: 'nafta', n: 4 }]; m.orden('a', { o: 'desvestir', parte: 'espalda' }); expect(cuantas(j.mochila, 'nafta')).toBeLessThanOrEqual(2); expect(m.sueltos.size).toBe(1);
  });
});

describe('aprender y construir', () => {
  it('la experiencia da puntos y los puntos suben niveles, cada vez más caros', () => {
    const s = sinSaber(); expect(mejorar(s, 'pelea')).toBe(false); aprender(s, POR_PUNTO * 3); expect(s.puntos).toBe(3);
    expect(mejorar(s, 'pelea')).toBe(true); expect(cuesta(1)).toBe(2); expect(mejorar(s, 'pelea')).toBe(true); expect(s.puntos).toBe(0); expect(s.niveles.pelea).toBe(2);
    m.orden('a', { o: 'mejorar', h: 'constructor' as never }); m.orden('a', { o: 'fabricar', id: 'x' }); m.orden('a', { o: 'desvestir', parte: 'x' as never });
  });
  it('todas las recetas usan cosas que se pueden encontrar o fabricar', () => {
    const hay = new Set([...Object.values(BOTIN).flatMap((b) => b.cosas), ...RECETAS.flatMap((r) => (r.da ? [r.da.o] : [])), 'tronco']);   // los troncos salen de los árboles
    for (const r of RECETAS) for (const o of [...r.pide.map((p) => p.o), ...(r.con ? [r.con] : [])]) expect(hay.has(o), `${r.id}: ${o}`).toBe(true);
  });
  it('fabricar gasta lo que pide, lleva tiempo y se corta al caminar', () => {
    dar('palo', 'cuchillo', 'trapo'); m.orden('a', { o: 'fabricar', id: 'lanza' }); correr(1); m.mover('a', j.x, j.z, 0, 'caminar', false); expect(j.tarea).toBeNull();
    m.mover('a', j.x, j.z, 0, 'quieto', false); m.orden('a', { o: 'fabricar', id: 'lanza' }); correr(4.3);
    expect(j.mochila.map((c) => c.o)).toEqual(['lanza']); expect(j.saber.exp).toBeGreaterThan(0);
  });
  it('una puerta tapiada aguanta más, da experiencia y se puede destapiar; una rota se rehace', () => {
    const p = ciudad.puertas[ciudad.interiores[0].puertas[0]]; ciudad.ponerPuerta(p.id, CERRADA); Object.assign(j, { x: p.x + p.nx * 1.2, z: p.z + p.nz * 1.2 });
    dar('martillo'); j.mochila.push({ o: 'tabla', n: 5 }, { o: 'clavos', n: 2 });
    m.orden('a', { o: 'fabricar', id: 'tapiar' }); correr(5.2); expect(m.foto('a', []).tapias).toEqual([[p.id, 1]]); expect(cuantas(j.mochila, 'tabla')).toBe(3); expect(j.saber.exp).toBe(14);
    m.orden('a', { o: 'puerta', id: p.id }); expect(ciudad.estadoPuerta(p.id)).toBe(CERRADA); correr(3.2); expect(m.tapias.size).toBe(0);
    ciudad.ponerPuerta(p.id, ROTA); m.orden('a', { o: 'fabricar', id: 'reparar' }); correr(7.2); expect(ciudad.estadoPuerta(p.id)).toBe(CERRADA);
  });
});

describe('autos de verdad', () => {
  const alLado = (n = 0) => { const e = ciudad.autos[n], a = m.auto(n)!; Object.assign(j, ciudad.libreCerca(e.x, e.z)); Object.assign(a, { cerrado: true, puente: false, contacto: false, bateria: 1, motor: 100, ruedas: [0, 0, 0, 0], nafta: 60 }); return a; };
  const anda = (n = 0) => { const q = m.foto('a', []).autos.find((x) => x[0] === n)!; return desempacar(q[7], q[8], q[9]).anda; };
  const hacer = (que: QueAuto, n = 0) => { m.orden('a', { o: 'auto', id: n, que }); correr(11); };
  it('la mayoría está cerrada; cerrado no se sube ni se revisa', () => {
    const l = ciudad.autos.map((a) => comoEsta(a.id)), cerrados = l.filter((e) => e.cerrado).length / l.length;
    expect(cerrados).toBeGreaterThan(0.65); expect(cerrados).toBeLessThan(0.85); expect(l.some((e) => e.ruedas.includes(1))).toBe(true); expect(l.some((e) => e.motor < 5)).toBe(true);
    alLado(); m.orden('a', { o: 'subir', id: 0 }); expect(j.auto).toBe(-1);
    const s = ciudad.saqueables.find((q) => q.tipo === 'auto' && Math.hypot(q.x - ciudad.autos[0].x, q.z - ciudad.autos[0].z) < 3.6);
    if (s) { Object.assign(j, { x: s.x, z: s.z }); m.orden('a', { o: 'saquear', id: s.id }); expect(j.saqueo).toBeNull(); }
  });
  it('con su llave abre y anda; con la de otro, no', () => {
    alLado(); j.mochila = [{ o: 'llaveauto', n: 1, de: 5 }]; m.orden('a', { o: 'subir', id: 0 }); expect(j.auto).toBe(-1);
    j.mochila.push({ o: 'llaveauto', n: 1, de: 0 }); m.orden('a', { o: 'subir', id: 0 }); expect(j.auto).toBe(0); expect(anda()).toBe(true);
  });
  it('sin llave: se rompe el vidrio, y el puente pide destornillador y saber mecánica', () => {
    const a = alLado(); hacer('romper'); expect(a.cerrado).toBe(false); expect(a.vidrioRoto).toBe(true);
    m.orden('a', { o: 'subir', id: 0 }); expect(j.auto).toBe(0); expect(anda()).toBe(false);
    hacer('puente'); expect(a.puente).toBe(false); dar('destornillador'); hacer('puente'); expect(a.puente).toBe(false);
    j.saber.niveles.mecanica = 3; for (let i = 0; i < 12 && !a.puente; i++) { j.vida = 100; j.sangra = false; hacer('puente'); } expect(a.puente).toBe(true); expect(anda()).toBe(true);
  });
  it('la nafta no se saca así nomás: abierto, con manguera y bidón vacío', () => {
    const a = alLado(); dar('manguera', 'bidonvacio'); hacer('sacarNafta'); expect(a.nafta).toBe(60);
    a.cerrado = false; hacer('sacarNafta'); expect(a.nafta).toBe(15); expect(cuantas(j.mochila, 'nafta')).toBe(1); expect(cuantas(j.mochila, 'bidonvacio')).toBe(0);
    hacer('sacarNafta'); expect(a.nafta).toBe(15); hacer('cargar'); expect(a.nafta).toBe(60); expect(cuantas(j.mochila, 'bidonvacio')).toBe(1);
  });
  it('los choques rompen el motor, pinchan ruedas y lo dejan sin andar; se arregla', () => {
    const a = alLado(); a.puente = true; a.cerrado = false; m.orden('a', { o: 'subir', id: 0 }); expect(anda()).toBe(true);
    m.orden('a', { o: 'choque', f: 8 }); expect(a.motor).toBeLessThan(92); expect(a.motor).toBeGreaterThan(70); expect(j.vida).toBeLessThan(100);
    for (let i = 0; i < 6; i++) { j.pausaGolpe = 0; j.vida = 100; m.orden('a', { o: 'choque', f: 14 }); } j.vida = 100; j.sangra = false;
    expect(a.motor).toBeLessThanOrEqual(5); expect(a.ruedas.some((q) => q === 1)).toBe(true); expect(anda()).toBe(false);
    m.orden('a', { o: 'bajar' }); dar('llave', 'repuestos', 'rueda', 'rueda'); hacer('motor'); expect(a.motor).toBeGreaterThan(20);
    while (a.ruedas.includes(1) && cuantas(j.mochila, 'rueda')) hacer('rueda'); expect(a.ruedas).toEqual([0, 0, 0, 0]);
  });
  it('pinchado anda peor y se va para un lado; el estado viaja entero', () => {
    const bien = rinde(AUTOS[0], { motor: 100, ruedas: [0, 0, 0, 0] }), mal = rinde(AUTOS[0], { motor: 100, ruedas: [1, 0, 0, 0] });
    expect(bien.tira).toBe(0); expect(mal.tira).toBeGreaterThan(0); expect(mal.modelo.velocidad).toBeLessThan(bien.modelo.velocidad);
    const e = { motor: 37, chapa: 20, ruedas: [1, 0, 2, 0], cerrado: true, vidrioRoto: true, puente: false, contacto: true, bateria: 2, prendido: false, guantera: true, alarma: 3 };
    expect(desempacar(...empacar(e, true))).toEqual({ ...e, alarma: true, anda: true });
  });
  it('adentro, primero tienen que romper el vidrio', () => {
    const a = alLado(); a.puente = true; a.cerrado = false; m.orden('a', { o: 'subir', id: 0 }); a.cerrado = true;   // trabado: sin traba, le pueden abrir la puerta
    const z = m.crearZombi(a.x, a.z), agarrar = () => (m as unknown as { agarrar: (z: unknown, j: unknown) => boolean }).agarrar(z, j);
    for (let i = 0; i < 100 && !a.vidrioRoto; i++) { agarrar(); expect(j.vida).toBe(100); }
    expect(a.vidrioRoto).toBe(true); agarrar(); expect(j.vida).toBeLessThan(100);
  });
});
