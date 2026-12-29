import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import { ALTO_PISO, aTierra, enDibujo, esArriba, lejania } from '../src/reglas/altura';
import { Campo } from '../src/reglas/campo';
import { Ciudad, DENTRO, LLEGA, type MapaCrudo } from '../src/reglas/ciudad';
import { guardar, restaurar } from '../src/reglas/guardado';
import { brillosDe, llavesDe, numeroDe } from '../src/reglas/hogar';
import { ABIERTA, CERRADA, dentroDe, type Puerta } from '../src/reglas/interiores';
import { Mundo, type Suceso, type Zombi } from '../src/reglas/mundo';
import { TARDA, TARDA_ZOMBI } from '../src/reglas/sistemas/pisos';

const ciudad = new Ciudad(JSON.parse(readFileSync('public/mapa/posadas.json', 'utf8')) as MapaCrudo);
const campo = new Campo(ciudad);
const de = (l: Suceso[], que: string) => l.filter((s) => s.s === 'sis' && s.de === 'pisos' && s.que === que);

describe('las casas de dos pisos', () => {
  it('hay muchas, y solo donde el edificio del mapa tiene dos o más', () => {
    const casas = ciudad.altos.filter((c) => c.clase === 'casa').length;
    console.log(`Con segundo piso: ${ciudad.altos.length} (${casas} casas)`);
    expect(casas).toBeGreaterThan(160);
    expect(ciudad.altos.length).toBeGreaterThan(300);
    for (const c of ciudad.altos) expect(ciudad.mapa.edificios[c.edificio].n).toBeGreaterThan(1);
  });
  it('cada una está enganchada con su planta baja y su escalera', () => {
    ciudad.altos.forEach((c, k) => {
      expect(c.id).toBe(ciudad.interiores.length + k);
      const abajo = ciudad.casa(c.abajo!), e = ciudad.escaleras[c.escalera!];
      expect(ciudad.casa(c.id)).toBe(c);
      expect([abajo.arriba, abajo.escalera, e.abajo, e.arriba]).toEqual([c.id, e.id, abajo.id, c.id]);
      expect(ciudad.interiorEn(e.pie.x, e.pie.z)?.id).toBe(abajo.id);
      expect(ciudad.interiorEn(e.cima.x, e.cima.z)?.id).toBe(c.id);
      expect(ciudad.entra(e.pie.x, e.pie.z) && ciudad.entra(e.cima.x, e.cima.z)).toBe(true);
    });
  });
  it('desde la calle se llega a la escalera, y de la escalera a todos los cuartos de arriba', () => {
    const caminar = (x: number, z: number, sigue: (x: number, z: number) => boolean) => {
      const visto = new Set<string>(), clave = (a: number, b: number) => `${Math.round(a * 4)},${Math.round(b * 4)}`, cola: [number, number][] = [[x, z]];
      visto.add(clave(x, z));
      for (let i = 0; i < cola.length; i++) for (const [a, b] of [[0.25, 0], [-0.25, 0], [0, 0.25], [0, -0.25]]) {
        const px = cola[i][0] + a, pz = cola[i][1] + b;
        if (visto.has(clave(px, pz)) || !sigue(px, pz) || !ciudad.entraria(px, pz)) continue;
        visto.add(clave(px, pz));
        cola.push([px, pz]);
      }
      return cola;
    };
    for (const c of ciudad.altos) {
      const e = ciudad.escaleras[c.escalera!], abajo = ciudad.casa(c.abajo!), calle = ciudad.puertas[abajo.puertas[0]];
      const desdeAbajo = caminar(e.pie.x, e.pie.z, (x, z) => Math.hypot(x - e.pie.x, z - e.pie.z) < 60 && (dentroDe(abajo.p, x, z) || Math.hypot(x - calle.x, z - calle.z) < 1.5));
      expect(desdeAbajo.some(([x, z]) => Math.hypot(x - calle.x - calle.nx * 0.8, z - calle.z - calle.nz * 0.8) < 0.5), `de la calle a la escalera de la casa ${abajo.id}`).toBe(true);
      const arriba = caminar(e.cima.x, e.cima.z, (x, z) => dentroDe(c.p, x, z));
      for (const q of c.cuartos) expect(arriba.filter(([x, z]) => dentroDe(q.p, x, z)).length, `${q.uso} de la casa ${c.id}`).toBeGreaterThan(3);
      for (const q of c.escondites) expect(ciudad.en(q.x, q.z) & LLEGA && ciudad.entraria(q.x, q.z), `escondite de la casa ${c.id}`).toBeTruthy();
    }
  }, 60000);
  it('arriba no se sale de la casa, y las puertas abren y cierran', () => {
    let pasan = 0, total = 0;
    const cruza = (q: Puerta) => {
      const p = { x: q.x - q.nx * 0.9, z: q.z - q.nz * 0.9 };
      ciudad.mover(p, q.nx * 1.8, q.nz * 1.8, 0.2);
      return (p.x - q.x) * q.nx + (p.z - q.z) * q.nz > 0.3;
    };
    for (const c of ciudad.altos.slice(0, 60)) {
      const e = ciudad.escaleras[c.escalera!], p = { ...e.cima };
      for (let k = 0; k < 8; k++) { ciudad.mover(p, Math.cos(k) * 30, Math.sin(k) * 30); expect(dentroDe(c.p, p.x, p.z)).toBe(true); }
      for (const id of c.puertas) {
        const q = ciudad.puertas[id], antes = ciudad.estadoPuerta(id);
        ciudad.ponerPuerta(id, CERRADA);
        expect(cruza(q)).toBe(false);
        ciudad.ponerPuerta(id, ABIERTA);
        pasan += +cruza(q);
        total++;
        ciudad.ponerPuerta(id, antes);
      }
    }
    expect(pasan / total).toBeGreaterThan(0.9);   // en el resto hay un mueble enfrente
    expect(ciudad.en(0, 2000) & DENTRO).toBe(0);
  });
  it('se dibuja justo encima de su casa', () => {
    const e = ciudad.escaleras[0], d = enDibujo(e.cima.x, e.cima.z);
    expect(d.y).toBe(ALTO_PISO);
    expect(dentroDe(ciudad.casa(e.abajo).p, d.x, d.z)).toBe(true);
    expect(lejania(e.pie, e.cima)).toBeLessThan(5);
    expect(enDibujo(e.pie.x, e.pie.z)).toEqual({ x: e.pie.x, y: 0, z: e.pie.z });
  });
  it('desde arriba no se ve la calle ni otra casa', () => {
    for (const e of ciudad.escaleras.slice(0, 40)) {
      campo.mirar(e.cima.x, e.cima.z);
      expect(campo.rayos.every((r) => r > 0), `escalera ${e.id}`).toBe(true);
      expect(campo.ve(e.pie.x, e.pie.z)).toBe(false);
      expect(ciudad.seVe(e.pie.x, e.pie.z, e.cima.x, e.cima.z)).toBe(false);
    }
  });
});

describe('subir y bajar', () => {
  let m: Mundo;
  const e = ciudad.escaleras.find((q) => ciudad.casa(q.abajo).clase === 'casa' && ciudad.casa(q.arriba).cuartos.length > 2)!;
  const pasar = (seg: number) => { for (let i = 0; i < seg * 20; i++) m.paso(0.05); };
  const jugador = (donde: { x: number; z: number }) => { const j = m.sumar('a', 'Ana', 0)!; Object.assign(j, { x: donde.x, z: donde.z }); return j; };
  const zombi = (donde: { x: number; z: number }): Zombi => Object.assign(m.crearZombi(donde.x, donde.z), { corre: false, vel: 1.3, pausa: 0 });
  const abrirTodo = () => { for (const id of [...ciudad.casa(e.abajo).puertas, ...ciudad.casa(e.arriba).puertas]) ciudad.ponerPuerta(id, ABIERTA); };
  beforeEach(() => { m = new Mundo(ciudad, 7); m.poblar = () => {}; });

  it('sube en poco más de un segundo y después baja', () => {
    const j = jugador(e.pie);
    m.orden('a', { o: 'hacer', s: 'pisos', que: 'subir', id: e.id, v: 0 });
    expect(de(m.sucesos, 'subir')).toHaveLength(1);
    pasar(TARDA - 0.3);
    expect(esArriba(j.z)).toBe(false);
    pasar(0.5);
    expect([j.x, j.z]).toEqual([e.cima.x, e.cima.z]);
    m.orden('a', { o: 'hacer', s: 'pisos', que: 'bajar', id: e.id, v: 0 });
    pasar(TARDA + 0.2);
    expect([j.x, j.z]).toEqual([e.pie.x, e.pie.z]);
  });
  it('de lejos, del otro piso o con algo inventado no se puede', () => {
    const j = jugador(e.pie);
    for (const q of [{ que: 'bajar', id: e.id }, { que: 'subir', id: 99999 }, { que: 'subir', id: -1 }, { que: 'volar', id: e.id }, { que: 'subir', id: 0.5 }]) m.orden('a', { o: 'hacer', s: 'pisos', v: 0, ...q });
    expect(j.tarea).toBeNull();
    Object.assign(j, m.lugares.plaza);
    m.orden('a', { o: 'hacer', s: 'pisos', que: 'subir', id: e.id, v: 0 });
    expect(j.tarea).toBeNull();
  });
  it('si lo frenan, se queda donde estaba y las pantallas se enteran', () => {
    const j = jugador(e.pie);
    m.orden('a', { o: 'hacer', s: 'pisos', que: 'subir', id: e.id, v: 0 });
    pasar(0.4);
    j.tarea = null;
    pasar(2);
    expect(esArriba(j.z)).toBe(false);
    expect(de(m.sucesos, 'corta')).toHaveLength(1);
  });
  it('el zombi que lo persigue sube atrás, despacio, y también baja', () => {
    abrirTodo();
    const j = jugador(e.cima), z = zombi(e.pie);
    j.gracia = 999;
    Object.assign(z, { blanco: 'a', alerta: 6 });
    pasar(TARDA_ZOMBI - 0.5);
    expect(esArriba(z.z)).toBe(false);
    pasar(1.5);
    expect(esArriba(z.z)).toBe(true);
    expect(de(m.sucesos, 'zsube')).toHaveLength(1);
    Object.assign(j, { x: e.pie.x, z: e.pie.z });
    Object.assign(z, { blanco: 'a', alerta: 6, estado: 'quieto', pausa: 0 });
    pasar(TARDA_ZOMBI + 6);
    expect(esArriba(z.z)).toBe(false);
  });
  it('desde la calle encuentra la puerta, la escalera y al que está arriba', () => {
    abrirTodo();
    const p = ciudad.puertas[ciudad.casa(e.abajo).puertas[0]], j = jugador(e.cima), z = zombi({ x: p.x + p.nx * 2, z: p.z + p.nz * 2 });
    j.gracia = 999;
    for (let i = 0; i < 40 && !esArriba(z.z); i++) { Object.assign(z, { blanco: 'a', alerta: 6 }); pasar(1); }
    expect(esArriba(z.z)).toBe(true);
  });
  it('un golpe tira al zombi de la escalera', () => {
    const j = jugador(e.cima), z = zombi(e.pie);
    j.gracia = 999;
    Object.assign(z, { blanco: 'a', alerta: 6 });
    pasar(2);
    m.tirar(z);
    pasar(0.2);
    expect(de(m.sucesos, 'zcorta')).toHaveLength(1);
    expect(esArriba(z.z)).toBe(false);
  });
  it('el ruido pasa al otro piso apagado, y si es fuerte van a ver', () => {
    abrirTodo();
    const z = zombi(e.pie);
    m.ruido(e.cima.x, e.cima.z, 4);
    expect(z.destino).toBeNull();
    m.ruido(e.cima.x, e.cima.z, 25);
    expect(z.destino).toEqual({ x: e.cima.x, z: e.cima.z });
    for (let i = 0; i < 12 && !esArriba(z.z); i++) { z.destino = { x: e.cima.x, z: e.cima.z }; pasar(1); }
    expect(esArriba(z.z)).toBe(true);
    z.destino = null;
    m.ruido(e.pie.x, e.pie.z, 25);
    expect(z.destino).toEqual({ x: e.pie.x, z: e.pie.z });
  });
  it('desde arriba los zombis de alrededor de la casa siguen estando', () => {
    const j = jugador(e.cima), z = zombi(ciudad.libreCerca(e.pie.x + 20, e.pie.z));
    const n = m.zombis.length;
    Mundo.prototype.poblar.call(m, 1);
    expect(m.zombis).toContain(z);
    expect(m.foto('a', []).zombis.some((q) => q[0] === z.id)).toBe(true);
    expect(n).toBeGreaterThan(0);
    expect(m.presentes()[0].z).toBeCloseTo(aTierra(j.z), 1);
    expect(m.zona(j.x, j.z)).toBe(m.zona(e.cima.x, aTierra(e.cima.z)));
  });
  it('se guarda estando arriba y al volver sigue ahí', () => {
    jugador(e.cima);
    const g = guardar(m, 'a')!, otro = new Mundo(ciudad, 8), j = otro.sumar('a', 'Ana', 0)!;
    expect(restaurar(otro, 'a', g)).toBe(true);
    expect([j.x, j.z]).toEqual([e.cima.x, e.cima.z]);
  });
  it('se revisa lo que hay arriba', () => {
    const s = ciudad.saqueables.find((q) => esArriba(q.z))!, j = jugador(s);
    m.orden('a', { o: 'saquear', id: s.id });
    pasar(2);
    expect(m.contenidos.has(s.id)).toBe(true);
    expect(j.vida).toBeGreaterThan(0);
  });
  it('una partida guardada antes de que hubiera pisos conserva puertas y cosas revisadas', () => {
    jugador(e.pie);
    const puerta = ciudad.casa(e.abajo).puertas[0], antes = ciudad.estadoPuerta(puerta);
    ciudad.ponerPuerta(puerta, antes === ABIERTA ? CERRADA : ABIERTA);
    m.contenidos.set(5, []);
    const g = guardar(m, 'a')!;
    g.cuantas[0] = ciudad.deAbajo.puertas;
    g.saqueables = ciudad.deAbajo.saqueables;
    const otro = new Mundo(ciudad, 8);
    otro.sumar('a', 'Ana', 0);
    expect(restaurar(otro, 'a', g)).toBe(true);
    expect(ciudad.estadoPuerta(puerta)).not.toBe(antes);
    expect(otro.contenidos.has(5)).toBe(true);
    expect(ciudad.saqueables.slice(0, ciudad.deAbajo.saqueables).every((s) => !esArriba(s.z))).toBe(true);
    expect(ciudad.puertas.slice(0, ciudad.deAbajo.puertas).every((p) => !esArriba(p.z))).toBe(true);
  });
  it('arriba se prende la luz, se duerme y viven los de la casa', () => {
    const alto = ciudad.casa(e.arriba), l = llavesDe(ciudad, alto)[0], { vida } = m.sistemas;
    expect(l).toBeDefined();
    const j = jugador({ x: l.x + l.nx * 0.5, z: l.z + l.nz * 0.5 }), habia = vida.prendida(alto, l.cuarto);
    m.orden('a', { o: 'hacer', s: 'vida', que: 'luz', id: alto.id, v: l.cuarto });
    expect(vida.prendida(alto, l.cuarto)).toBe(!habia);
    expect(vida.foto(undefined).c.some(([c]) => c === alto.id)).toBe(true);
    expect(ciudad.altos.filter((c) => brillosDe(ciudad, c).length).length).toBeGreaterThan(ciudad.altos.length / 2);
    const con = ciudad.altos.find((c) => c.muebles.some((q) => q.t === 'cama'))!, i = con.muebles.findIndex((q) => q.t === 'cama'), cama = con.muebles[i];
    Object.assign(j, ciudad.libreCerca(cama.x, cama.z));
    m.orden('a', { o: 'hacer', s: 'vida', que: 'acostar', id: numeroDe(con.id, i), v: 0 });
    expect(vida.usos.get('a')?.como).toBe(1);
    let arriba = 0;
    for (const c of ciudad.altos.filter((q) => q.clase === 'casa').slice(0, 25)) {
      m.zombis.length = 0;
      vida.activas.clear();
      const p = ciudad.puertas[ciudad.casa(c.abajo!).puertas[0]];
      Object.assign(j, { x: p.x + p.nx, z: p.z + p.nz });
      vida.poblar([j]);
      arriba += m.zombis.filter((z) => esArriba(z.z)).length;
    }
    expect(arriba).toBeGreaterThan(3);
  });
});
