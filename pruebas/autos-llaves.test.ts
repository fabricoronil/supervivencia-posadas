import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import { AUTOS, conducir } from '../src/reglas/autos';
import { CARGADA, comoEsta, MUERTA, SIN_BATERIA, SUELTA } from '../src/reglas/averias';
import { CALLE, Ciudad, VERDE, type MapaCrudo } from '../src/reglas/ciudad';
import { guardar, restaurar } from '../src/reglas/guardado';
import { casasDeAutos, conAlarma, dondeLlave, nombreCosa, pista } from '../src/reglas/llaves';
import { Mundo, type Jugador, type Suceso } from '../src/reglas/mundo';
import { cuantas, type IdObjeto } from '../src/reglas/objetos';
import { opciones, queFalta, tieneLlave, type QueAuto } from '../src/reglas/taller';

const ciudad = new Ciudad(JSON.parse(readFileSync('public/mapa/posadas.json', 'utf8')) as MapaCrudo);
let m: Mundo, j: Jugador, sucesos: Suceso[];
const correr = (s: number) => { for (let i = 0; i < s * 20; i++) { m.paso(0.05); sucesos.push(...m.sacarSucesos()); } };
const quitarZombis = () => { m.poblar = () => {}; m.zombis.length = 0; };
const dar = (...l: IdObjeto[]) => l.forEach((o) => m.darle(j, o));
const alLado = (n: number, como = {}) => {
  const e = ciudad.autos[n], a = m.auto(n)!;
  Object.assign(j, ciudad.libreCerca(e.x, e.z));
  return Object.assign(a, { cerrado: false, puente: false, contacto: false, bateria: CARGADA, guantera: false, motor: 100, ruedas: [0, 0, 0, 0], nafta: 60 }, como);
};
const hacer = (que: QueAuto, n: number, s = 11) => { m.orden('a', { o: 'auto', id: n, que }); correr(s); };
const con = (d: string) => ciudad.autos.find((a) => dondeLlave(ciudad, a.id) === d)!.id;
const llevando = (modelo: (id: number) => boolean) => ciudad.autos.find((a) => modelo(a.id))!.id;
const siempre = (v: number) => { m.r = () => v; };

beforeEach(() => { m = new Mundo(ciudad, 5); j = m.sumar('a', 'Ana', 0)!; sucesos = []; quitarZombis(); });

describe('dónde están las llaves', () => {
  it('hay de todas las formas, y las guardadas en una casa están cerca y una por mueble', () => {
    const l = ciudad.autos.map((a) => dondeLlave(ciudad, a.id)), parte = (d: string) => l.filter((q) => q === d).length / l.length;
    for (const d of ['contacto', 'visera', 'guantera', 'casa', 'duenio', 'perdida']) expect(parte(d), d).toBeGreaterThan(0.03);
    expect(parte('casa')).toBeGreaterThan(0.25);
    const casas = [...casasDeAutos(ciudad)];
    expect(new Set(casas.map(([, c]) => c.id)).size).toBe(casas.length);
    for (const [id, c] of casas) expect(Math.hypot(c.x - ciudad.autos[id].x, c.z - ciudad.autos[id].z)).toBeLessThan(60);
  });
  it('un zombi cualquiera no tiene llaves', () => {
    for (let i = 0; i < 150; i++) m.morir(m.crearZombi(j.x, j.z), j);
    expect([...m.sueltos.values()].flatMap((s) => s.cosas).filter((c) => c.o === 'llaveauto')).toEqual([]);
  });
  it('en el mueble de la casa del dueño está la suya, con nombre, una sola vez', () => {
    const id = con('casa'), c = casasDeAutos(ciudad).get(id)!;
    Object.assign(j, { x: c.x, z: c.z });
    m.orden('a', { o: 'saquear', id: c.id }); correr(2); m.orden('a', { o: 'tomarTodo', id: c.id });
    expect(tieneLlave(j.mochila, id)).toBe(true);
    expect(nombreCosa(j.mochila.find((q) => q.o === 'llaveauto')!)).toMatch(/^Llaves del (Gol|Corolla|Cronos|Fiat Uno) \S+/);
    expect(m.sistemas.autos.llavesEn(c.id)).toEqual([]);
    expect(pista(ciudad, id, j, comoEsta(id), true)).toContain('ya se la llevó');
  });
  it('en la guantera o la visera aparece al revisar; puesta, se arranca sin buscarla y se puede sacar', () => {
    for (const d of ['guantera', 'visera']) { const id = con(d); alLado(id); hacer('guantera', id, 3); expect(tieneLlave(j.mochila, id), d).toBe(true); }
    const id = con('contacto'), a = alLado(id, { contacto: comoEsta(con('contacto')).contacto });
    m.orden('a', { o: 'subir', id }); correr(1.5); expect(a.prendido).toBe(true);
    hacer('apagar', id, 0.1); hacer('sacarLlave', id, 0.1); expect(a.contacto).toBe(false); expect(tieneLlave(j.mochila, id)).toBe(true);
  });
  it('el dueño aparece al lado de su auto y solo él tiene las llaves', () => {
    const id = con('duenio'), e = ciudad.autos[id];
    Object.assign(j, ciudad.libreCerca(e.x + 6, e.z)); m.sistemas.autos.nace(j); m.sistemas.autos.poblar([j]); m.sistemas.autos.poblar([j]);
    const [zid] = [...m.sistemas.autos.duenios].find(([, a]) => a === id)!, z = m.zombis.find((q) => q.id === zid)!;
    expect([...m.sistemas.autos.duenios.values()].filter((a) => a === id)).toHaveLength(1);
    expect(Math.hypot(z.x - e.x, z.z - e.z)).toBeLessThan(5);
    if (z.estado !== 'muerto') { z.estado = 'quieto'; m.morir(z, j); }
    expect(m.sueltos.get(z.cuerpo)!.cosas.some((c) => c.o === 'llaveauto' && c.de === id)).toBe(true);
    Object.assign(j, { x: z.x, z: z.z }); m.orden('a', { o: 'saquear', id: z.cuerpo }); correr(1.5); m.orden('a', { o: 'tomarTodo', id: z.cuerpo });
    expect(tieneLlave(j.mochila, id)).toBe(true); expect(m.sistemas.autos.foto(j).d.some(([, a]) => a === id)).toBe(false);
  });
});

describe('forzar, alarma y batería', () => {
  const conA = llevando((id) => conAlarma(id, ciudad.autos[id].modelo)), sinA = llevando((id) => !conAlarma(id, ciudad.autos[id].modelo));
  it('romper el vidrio hace sonar la alarma si tiene; los viejos no suenan', () => {
    const a = alLado(conA, { cerrado: true }), b = alLado(sinA, { cerrado: true });
    siempre(0.5); hacer('romper', sinA, 2); expect(b.vidrioRoto).toBe(true); expect(b.alarma).toBe(0);
    alLado(conA, { cerrado: true }); hacer('romper', conA, 2); expect(a.alarma).toBeGreaterThan(60);
  });
  it('la alarma llama a zombis de 65 metros y se corta en el capot', () => {
    const a = alLado(conA, { alarma: 75 }), z = m.crearZombi(a.x + 65, a.z), lejos = m.crearZombi(a.x + 90, a.z);
    z.pausa = lejos.pausa = 1e6; z.destino = lejos.destino = null;
    m.percibe = () => false; correr(2); expect(z.destino).not.toBeNull(); expect(lejos.destino).toBeNull();
    hacer('desconectar', conA, 5); expect(a.alarma).toBe(0); expect(a.bateria).toBe(SUELTA); correr(3);
    expect(sucesos.filter((s) => s.s === 'alarma').length).toBeGreaterThan(1);
  });
  it('se calla sola al rato, o con la llave', () => {
    const a = alLado(conA, { alarma: 75, cerrado: true }); correr(76); expect(a.alarma).toBe(0);
    a.alarma = 75; j.mochila.push({ o: 'llaveauto', n: 1, de: conA }); hacer('abrir', conA, 1); expect(a.alarma).toBe(0); expect(a.cerrado).toBe(false);
  });
  it('sin herramienta dice qué falta; con palanca es más fácil y con alambre no se oye', () => {
    const e = { ...comoEsta(conA), cerrado: true }, l = (...o: IdObjeto[]) => opciones(conA, e, 50, o.map((q) => ({ o: q, n: 1 })), 0, false);
    expect(l().find((o) => o.que === 'forzar')!.falta).toContain('un alambre');
    expect(l('palanca', 'alambre').map((o) => o.que)).toEqual(['palanca', 'alambre', 'romper', 'sacarRueda']);
    const a = alLado(sinA, { cerrado: true }); dar('palanca'); siempre(0.1); hacer('palanca', sinA, 5); expect(a.cerrado).toBe(false);
  });
  it('el puente puede dar un chispazo', () => {
    const a = alLado(sinA); j.saber.niveles.mecanica = 1; dar('destornillador'); m.orden('a', { o: 'subir', id: sinA });
    let v = 0.99; m.azar = () => (v === 0.99 ? ((v = 0.1), 0.99) : v); const vida = j.vida; m.orden('a', { o: 'auto', id: sinA, que: 'puente' }); j.tarea!.fin(); j.tarea = null; sucesos.push(...m.sacarSucesos());
    expect(a.puente).toBe(false); expect(j.vida).toBeLessThan(vida); expect(sucesos.some((s) => s.s === 'sis' && s.que === 'chispa')).toBe(true);
    m.azar = () => 0.1; hacer('puente', sinA, 9); expect(a.puente).toBe(true); expect(a.prendido).toBe(true);
  });
  it('con la batería muerta no arranca ni suena: se empuja o se le pone otra', () => {
    const a = alLado(conA, { bateria: MUERTA, cerrado: true, contacto: true }); siempre(0.1);
    hacer('romper', conA, 2); expect(a.alarma).toBe(0);
    m.orden('a', { o: 'subir', id: conA }); correr(2); expect(a.prendido).toBe(false); expect(queFalta(a, a.nafta, false)).toContain('empujalo');
    m.orden('a', { o: 'bajar' }); dar('llave', 'bateria'); hacer('ponerBateria', conA, 7); expect(a.bateria).toBe(CARGADA);
    hacer('sacarBateria', conA, 7); expect(a.bateria).toBe(SIN_BATERIA); expect(cuantas(j.mochila, 'bateria')).toBe(1);
  });
  it('empujado se mueve y arranca; subiéndose enseguida sigue en marcha', () => {
    const libre = ciudad.autos.find((e) => { ciudad.sacarAuto(e.id); const q = { x: e.x, z: e.z, r: e.r, vel: 6, giro: 0 }; let ok = true; for (let i = 0; i < 40; i++) ok &&= !conducir(ciudad, AUTOS[e.modelo], q, { pedal: 1, volante: 0, freno: false }, 0.05, true); ciudad.dejarAuto(e.id, e.x, e.z, e.r); return ok; })!;
    const a = alLado(libre.id, { bateria: MUERTA, contacto: true });
    Object.assign(j, ciudad.libreCerca(libre.x - Math.sin(libre.r) * 2.8, libre.z - Math.cos(libre.r) * 2.8)); siempre(0.1); hacer('empujar', libre.id, 5.2);
    expect(Math.hypot(a.x - libre.x, a.z - libre.z)).toBeGreaterThan(1.4); expect(a.prendido).toBe(true); expect(ciudad.entra(j.x, j.z)).toBe(true);
    m.orden('a', { o: 'subir', id: libre.id }); expect(j.auto).toBe(libre.id); expect(a.prendido).toBe(true);
  });
});

describe('usarlo', () => {
  it('subir da arranque, uno cansado a veces no prende, y bajar lo apaga', () => {
    const a = alLado(1, { contacto: true }); m.orden('a', { o: 'subir', id: 1 }); expect(a.prendido).toBe(false); correr(1); expect(a.prendido).toBe(true);
    m.orden('a', { o: 'bajar' }); expect(a.prendido).toBe(false);
    a.motor = 20; siempre(0.99); m.orden('a', { o: 'subir', id: 1 }); correr(3); expect(a.prendido).toBe(false); siempre(0.1); hacer('arrancar', 1, 3); expect(a.prendido).toBe(true);
  });
  it('la bocina llama zombis y necesita batería', () => {
    const a = alLado(1); m.orden('a', { o: 'subir', id: 1 }); const z = m.crearZombi(a.x + 50, a.z); z.pausa = 1e6; m.percibe = () => false;
    a.bateria = MUERTA; m.orden('a', { o: 'auto', id: 1, que: 'bocina' }); expect(z.destino).toBeNull(); a.bateria = CARGADA; m.orden('a', { o: 'auto', id: 1, que: 'bocina' }); expect(z.destino).not.toBeNull();
  });
  it('suben hasta tres acompañantes, van con el auto y no con las puertas trabadas', () => {
    const a = alLado(1, { contacto: true }); m.orden('a', { o: 'subir', id: 1 });
    const otros = ['b', 'c', 'd', 'e'].map((id) => Object.assign(m.sumar(id, id, 0)!, ciudad.libreCerca(a.x, a.z))), sube = (id: string) => m.orden(id, { o: 'hacer', s: 'autos', que: 'acompanar', id: 1, v: 0 });
    a.cerrado = true; sube('b'); expect(otros[0].va).toBeUndefined(); a.cerrado = false; for (const q of otros) sube(q.id);
    expect(otros.map((q) => q.va)).toEqual([1, 1, 1, undefined]); expect(m.foto('b', []).extra.autos).toMatchObject({ v: [['b', 1], ['c', 1], ['d', 1]] });
    m.mover('b', a.x + 1, a.z, 0, 'caminar', false); a.x += 0.5; m.paso(0.05); expect([otros[0].x, otros[0].z]).toEqual([a.x, a.z]);
    m.orden('b', { o: 'hacer', s: 'autos', que: 'pasar', id: 0, v: 0 }); expect(otros[0].auto).toBe(-1);
    m.orden('a', { o: 'bajar' }); expect(otros[0].va).toBe(1); m.orden('b', { o: 'hacer', s: 'autos', que: 'pasar', id: 0, v: 0 }); expect(otros[0]).toMatchObject({ auto: 1, va: undefined });
    m.orden('c', { o: 'bajar' }); expect(otros[1].va).toBeUndefined(); expect(ciudad.entra(otros[1].x, otros[1].z)).toBe(true); expect(a.quien).toBe('b');
  });
  it('de lejos no se sube nadie de acompañante', () => {
    alLado(1); m.orden('a', { o: 'subir', id: 1 }); const b = Object.assign(m.sumar('b', 'b', 0)!, ciudad.libreCerca(j.x + 25, j.z)); m.orden('b', { o: 'hacer', s: 'autos', que: 'acompanar', id: 1, v: 0 }); expect(b.va).toBeUndefined();
  });
  it('en el pasto va más despacio que en el asfalto', () => {
    const vacia = (tipo: number) => ({ en: () => tipo, solido: () => false }) as unknown as Ciudad;
    const anda = (tipo: number) => { const q = { x: 0, z: 0, r: 0, vel: 0, giro: 0 }; for (let i = 0; i < 600; i++) conducir(vacia(tipo), AUTOS[0], q, { pedal: 1, volante: 0, freno: false }, 1 / 60, true); return q.vel; };
    expect(anda(VERDE)).toBeLessThan(anda(CALLE) * 0.7);
  });
  it('se guarda todo, y una partida vieja igual se abre', () => {
    const a = alLado(2, { bateria: SUELTA, contacto: true, guantera: true }), id = con('casa'); m.sistemas.autos.tomadas.add(id);
    const g = guardar(m, 'a')!, abrir = () => { const o = new Mundo(ciudad, 1); o.sumar('a', 'Ana', 0); restaurar(o, 'a', g); return o; };
    let o = abrir(); expect(o.auto(2)).toMatchObject({ bateria: SUELTA, contacto: true, guantera: true, prendido: false }); expect(o.sistemas.autos.tomadas.has(id)).toBe(true);
    for (const q of g.autos) { delete q.bateria; delete q.contacto; delete q.guantera; } g.extra = {};
    o = abrir(); expect(o.auto(2)).toMatchObject({ bateria: comoEsta(2).bateria, contacto: comoEsta(2).contacto, nafta: a.nafta });
  });
});
