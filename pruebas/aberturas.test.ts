import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import { LIMPIA } from '../src/reglas/aberturas';
import { Campo } from '../src/reglas/campo';
import { Ciudad, DENTRO, PASO, PUERTA, SOLIDO } from '../src/reglas/ciudad';
import { guardar, restaurar } from '../src/reglas/guardado';
import { ABIERTA, CERRADA, ROTA } from '../src/reglas/interiores';
import { Mundo, type Jugador } from '../src/reglas/mundo';
import { muebleParaTrabar } from '../src/reglas/sistemas/aberturas';

const ciudad = new Ciudad(JSON.parse(readFileSync('public/mapa/posadas.json', 'utf8')));
let m: Mundo, j: Jugador;
const correr = (s: number) => { for (let i = 0; i < s * 20; i++) m.paso(0.05); };
const a = (q: { x: number; z: number; nx: number; nz: number }, o: number) => ({ x: q.x + q.nx * o, z: q.z + q.nz * o });
const pedir = (que: string, id: number, v = 0) => m.orden('a', { o: 'hacer', s: 'aberturas', que, id, v });
const lado = (q: { x: number; z: number; nx: number; nz: number }, p: { x: number; z: number }) => Math.sign((p.x - q.x) * q.nx + (p.z - q.z) * q.nz);
const dichos = () => m.sucesos.flatMap((s) => (s.s === 'aviso' ? [s.texto] : []));
const calles = (c: (typeof ciudad.interiores)[number]) => c.puertas.filter((p) => ciudad.puertas[p].calle);
/** Una ventana cerrada, sin pestillo y con lugar de los dos lados. */
const ventana = () => ciudad.ventanas.find((v) => v.cerrada && !v.pestillo && ciudad.interiores[v.casa].clase === 'casa' && [1, -1].every((o) => ciudad.entra(a(v, o).x, a(v, o).z)))!;
const zombi = (x: number, z: number) => { const q = m.crearZombi(x, z); Object.assign(q, { blanco: 'a', pausa: 0, corre: false, vel: 1.4, alerta: 60, vida: 90 }); return q; };

beforeEach(() => {
  m = new Mundo(ciudad, 7);
  m.poblar = () => { /* sin nadie más */ };
  j = m.sumar('a', 'Ana', 0)!;
  Object.assign(j, { vida: 100, aguante: 100 });
});

describe('cómo quedó la ciudad', () => {
  it('la mayoría de las casas tiene dos salidas o más', () => {
    const n = ciudad.interiores.length, conAtras = ciudad.interiores.filter((c) => calles(c).length > 1).length, dos = ciudad.interiores.filter((c) => calles(c).length + c.ventanas.length > 1).length;
    console.log(`${n} casas: ${conAtras} con otra puerta, ${dos} con dos salidas o más; ${ciudad.ventanas.length} ventanas y ${ciudad.vallas.length} tramos de valla`);
    expect(conAtras / n).toBeGreaterThan(0.55);
    expect(dos / n).toBeGreaterThan(0.75);   // las demás están pegadas a los vecinos por los otros tres lados
  });
  it('por la ventana se ve y no se camina; con tablas tampoco se ve', () => {
    const campo = new Campo(ciudad);
    let ven = 0, total = 0;
    for (const v of ciudad.ventanas) {
      const p = a(v, 0.9), q = a(v, -0.9);
      let pasa = true; for (let o = -0.8; o <= 0.8; o += 0.1) pasa &&= ciudad.entra(a(v, o).x, a(v, o).z);
      expect(pasa, `ventana ${v.id}`).toBe(false);
      total++;
      campo.mirar(p.x, p.z);
      if (ciudad.seVe(p.x, p.z, q.x, q.z) && campo.ve(q.x, q.z, 0.05)) ven++;
    }
    expect(ven / total).toBeGreaterThan(0.97);
    const v = ventana(), p = a(v, 0.9), q = a(v, -0.9);
    ciudad.taparVentana(v.id, true);
    campo.mirar(p.x, p.z);
    expect(ciudad.seVe(p.x, p.z, q.x, q.z)).toBe(false);
    expect(campo.ve(q.x, q.z, 0.05)).toBe(false);
    ciudad.taparVentana(v.id, false);
    expect(ciudad.seVe(p.x, p.z, q.x, q.z)).toBe(true);
    expect(ciudad.alcanza(p.x, p.z, q.x, q.z)).toBe(false);   // el vidrio no deja tocar
  });
  it('las vallas no encierran nada: todo se alcanza sin trepar', () => {
    const w = ciudad.ancho, libre = (k: number) => ciudad.entra(ciudad.x0 + ((k % w) + 0.5) * PASO, ciudad.z0 + (Math.floor(k / w) + 0.5) * PASO);
    const llegan = () => {
      const p = ciudad.libreCerca(0, 0), vista = new Uint8Array(ciudad.celdas.length), cola = [Math.floor((p.z - ciudad.z0) / PASO) * w + Math.floor((p.x - ciudad.x0) / PASO)];
      vista[cola[0]] = 1;
      while (cola.length) { const k = cola.pop()!; for (const q of [k + 1, k - 1, k + w, k - w]) if (!vista[q] && !(ciudad.celdas[q] & SOLIDO) && libre(q)) { vista[q] = 1; cola.push(q); } }
      return vista;
    };
    const con = llegan(), entran = con.map((v, k) => +(!v && !(ciudad.celdas[k] & SOLIDO) && libre(k))), vallas = [...ciudad.celdas.keys()].filter((k) => (ciudad.celdas[k] & (SOLIDO | PUERTA | DENTRO)) === (SOLIDO | PUERTA));
    for (const k of vallas) ciudad.celdas[k] &= ~SOLIDO;
    const sin = llegan();
    for (const k of vallas) ciudad.celdas[k] |= SOLIDO;
    expect(vallas.length).toBeGreaterThan(5000);
    expect(entran.reduce((n, v, k) => n + (v && sin[k] ? 1 : 0), 0)).toBe(0);
    for (const s of ciudad.saqueables) expect(ciudad.en(s.x, s.z) & SOLIDO, `${s.tipo} ${s.id}`).toBeFalsy();
  }, 40000);
});

describe('ventanas', () => {
  it('se abre, se trepa en poco más de un segundo y se cierra', () => {
    const v = ventana(); Object.assign(j, a(v, 1));
    pedir('trepar', v.id); expect(j.tarea).toBeNull();   // cerrada no
    pedir('abrir', v.id); expect(ciudad.estadoVentana(v.id)).toBe(ABIERTA);
    pedir('trepar', v.id); correr(1); expect(lado(v, j)).toBe(1);
    correr(0.5); expect(lado(v, j)).toBe(-1); expect(ciudad.interiorEn(j.x, j.z)?.id).toBe(v.casa); expect(j.llevado).toBeTruthy();
    pedir('cerrar', v.id); expect(ciudad.estadoVentana(v.id)).toBe(CERRADA);
  });
  it('con el pestillo puesto, de afuera hay que romper el vidrio y eso se escucha', () => {
    const v = ventana(), z = m.crearZombi(a(v, 15).x, a(v, 15).z); z.pausa = 99;
    Object.assign(j, a(v, -1)); pedir('pestillo', v.id);
    Object.assign(j, a(v, 1)); pedir('abrir', v.id); expect(ciudad.estadoVentana(v.id)).toBe(CERRADA); expect(dichos().join()).toContain('trabada por dentro');
    z.destino = null; pedir('romper', v.id); expect(ciudad.estadoVentana(v.id)).toBe(ROTA); expect(z.destino).toBeTruthy();
    pedir('limpiar', v.id); correr(3); expect(ciudad.estadoVentana(v.id)).toBe(LIMPIA);
    j.sangra = false; pedir('trepar', v.id); correr(1.5); expect(lado(v, j)).toBe(-1); expect(j.sangra).toBe(false);
  });
  it('trepar una rota sin limpiarla a veces corta', () => {
    const v = ventana(); let cortes = 0;
    for (let i = 0; i < 40; i++) { ciudad.ponerVentana(v.id, ROTA); Object.assign(j, a(v, 1), { sangra: false, vida: 100, aguante: 100 }); pedir('trepar', v.id); correr(1.5); cortes += +j.sangra; }
    expect(cortes).toBeGreaterThan(5); expect(cortes).toBeLessThan(35);
  });
  it('de lejos o con cualquier número no pasa nada', () => {
    const v = ventana(); Object.assign(j, a(v, 6)); pedir('romper', v.id); expect(ciudad.estadoVentana(v.id)).toBe(CERRADA);
    for (const id of [-1, 1e9, 0.5]) for (const que of ['abrir', 'trepar', 'valla', 'llave', 'trabar', 'cualquiera']) pedir(que, id);
    expect(j.tarea).toBeNull();
  });
  it('un zombi rompe el vidrio, trepa muy despacio y cae al piso del otro lado', () => {
    const v = ventana(), casa = ciudad.interiores[v.casa]; for (const p of casa.puertas) ciudad.ponerPuerta(p, ciudad.puertas[p].calle ? CERRADA : ABIERTA);
    Object.assign(j, a(v, -1.6)); if (!ciudad.entra(j.x, j.z)) Object.assign(j, a(v, -1));
    const z = zombi(a(v, 1).x, a(v, 1).z); let t = 0, rota = 0, trepa = 0, adentro = 0;
    while (t < 40 && !adentro) { correr(0.1); t += 0.1; j.vida = 100; j.sangra = false; z.alerta = 60;
      if (!rota && ciudad.estadoVentana(v.id) === ROTA) rota = t;
      if (!trepa && m.sistemas.aberturas.foto().c.length) trepa = t;
      if (trepa && z.estado === 'caido') adentro = t; }
    expect(rota).toBeGreaterThan(1.5); expect(trepa).toBeGreaterThan(0); expect(adentro - trepa).toBeGreaterThan(3.3); expect(adentro - trepa).toBeLessThan(5);
    expect(lado(v, z)).toBe(-1); expect(z.piso).toBeGreaterThan(1.5);
  });
  it('si lo empujan mientras trepa, se cae para afuera; si lo matan, el cuerpo no queda en la pared', () => {
    const v = ventana(); ciudad.ponerVentana(v.id, ABIERTA); Object.assign(j, a(v, -1.1));
    const subir = () => { const z = zombi(a(v, 1).x, a(v, 1).z), topa = m.sistemas.aberturas.topa(z, -v.nx, -v.nz); expect(topa).toBe(true); correr(1.6); expect(m.sistemas.aberturas.foto().c).toEqual([[z.id, 1]]); return z; };
    const z = subir(); z.empuje = { x: v.nx * 9, z: v.nz * 9 }; correr(0.1); expect(z.estado).toBe('caido'); expect(lado(v, z)).toBe(1); m.sacarZombi(m.zombis.indexOf(z));
    const q = subir(); q.vida = 0; m.morir(q, j); expect(ciudad.entra(q.x, q.z)).toBe(true);
  });
  it('las tablas la refuerzan, tapan la vista y se sacan', () => {
    const v = ventana(); Object.assign(j, a(v, -1)); pedir('clavar', v.id); expect(dichos().join()).toContain('Te falta');
    j.mochila = [{ o: 'martillo', n: 1, uso: 80 }, { o: 'tabla', n: 4 }, { o: 'clavos', n: 2 }];
    pedir('clavar', v.id); correr(5.5); expect(m.sistemas.aberturas.tablas.get(v.id)).toBe(1); expect(ciudad.ventanaTapada(v.id)).toBe(true);
    m.orden('a', { o: 'fabricar', id: 'tapiar' }); correr(5.5); expect(m.sistemas.aberturas.tablas.get(v.id)).toBe(2); expect(j.mochila.some((c) => c.o === 'tabla')).toBe(false);
    pedir('trepar', v.id); expect(j.tarea).toBeNull();
    pedir('sacar', v.id); correr(3.2); expect(ciudad.ventanaTapada(v.id)).toBe(false); expect(j.mochila.find((c) => c.o === 'tabla')?.n).toBe(1);
  });
});

describe('puertas', () => {
  const puerta = () => { const c = ciudad.interiores.find((q) => q.clase === 'casa' && muebleParaTrabar(ciudad, q.puertas[0]) >= 0 && [1, 1.4, -1, -1.4].every((o) => { const p = ciudad.puertas[q.puertas[0]]; return ciudad.entra(a(p, o).x, a(p, o).z); }))!; return ciudad.puertas[c.puertas[0]]; };
  it('con la ventana abierta al lado y la presa enfrente, trepa en vez de ir hasta la puerta', () => {
    const l = ciudad.ventanas.filter((q) => ciudad.interiores[q.casa].clase === 'casa' && [2.4, 1, -1].every((o) => ciudad.entra(a(q, o).x, a(q, o).z))).slice(0, 25); let trepan = 0;
    for (const q of l) {
      m.zombis.length = 0; ciudad.ponerVentana(q.id, ROTA); Object.assign(j, a(q, 2.4), { gracia: 99, vida: 100 });
      for (const id of ciudad.interiores[q.casa].puertas) ciudad.ponerPuerta(id, ciudad.puertas[id].calle ? CERRADA : ABIERTA);
      zombi(a(q, -1).x, a(q, -1).z); for (let t = 0; t < 3 && !m.sistemas.aberturas.foto().c.length; t += 0.05) m.paso(0.05);
      trepan += m.sistemas.aberturas.foto().c.length; m.sistemas.aberturas.foto(); correr(5);
    }
    expect(trepan).toBe(l.length);
  });
  it('cerrar siempre se puede: al zombi del vano se lo empuja para el otro lado', () => {
    const p = puerta();
    for (const l of [1, -1]) {
      ciudad.ponerPuerta(p.id, ABIERTA); m.sistemas.aberturas.llaves.delete(p.id); Object.assign(j, a(p, 1.2 * l), { aguante: 100 });
      const z = zombi(a(p, 0).x, a(p, 0).z); m.orden('a', { o: 'puerta', id: p.id });
      expect(ciudad.estadoPuerta(p.id)).toBe(CERRADA); expect(lado(p, z)).toBe(-l); expect(ciudad.entra(z.x, z.z)).toBe(true); expect(j.aguante).toBeLessThan(100);
      m.sacarZombi(0);
    }
    expect(m.sucesos.some((s) => s.s === 'sis' && s.que === 'portazo')).toBe(true);
  });
  it('también corre a otro jugador; y si empujan entre varios, sin aire no se puede', () => {
    const p = puerta(), b = m.sumar('b', 'Beto', 0)!; ciudad.ponerPuerta(p.id, ABIERTA); Object.assign(j, a(p, -1.2)); Object.assign(b, a(p, 0));
    m.orden('a', { o: 'puerta', id: p.id }); expect(ciudad.estadoPuerta(p.id)).toBe(CERRADA); expect(lado(p, b)).toBe(1); expect(b.llevado).toBeTruthy();
    ciudad.ponerPuerta(p.id, ABIERTA); for (const o of [0, 0.4, 1.2]) zombi(a(p, o).x, a(p, o).z);
    j.aguante = 10; m.orden('a', { o: 'puerta', id: p.id }); expect(ciudad.estadoPuerta(p.id)).toBe(ABIERTA);
    let cerro = false; for (let i = 0; i < 12 && !cerro; i++) { j.aguante = 100; m.orden('a', { o: 'puerta', id: p.id }); cerro = ciudad.estadoPuerta(p.id) === CERRADA; } expect(cerro).toBe(true); expect(j.aguante).toBeLessThan(80);
  });
  it('con llave no se abre de afuera sin la llave; de adentro sí', () => {
    const p = puerta(); ciudad.ponerPuerta(p.id, CERRADA); m.sistemas.aberturas.llaves.delete(p.id); Object.assign(j, a(p, -1)); pedir('llave', p.id);
    Object.assign(j, a(p, 1.2)); m.orden('a', { o: 'puerta', id: p.id }); expect(ciudad.estadoPuerta(p.id)).toBe(CERRADA); pedir('llave', p.id); expect(m.sistemas.aberturas.llaves.has(p.id)).toBe(true);
    j.mochila = [{ o: 'llavecasa', n: 1, de: p.casa + 1 }]; m.orden('a', { o: 'puerta', id: p.id }); expect(ciudad.estadoPuerta(p.id)).toBe(CERRADA);
    j.mochila = [{ o: 'llavecasa', n: 1, de: p.casa }]; m.orden('a', { o: 'puerta', id: p.id }); expect(ciudad.estadoPuerta(p.id)).toBe(ABIERTA);
  });
  it('la cerradura se fuerza con una herramienta, y la puerta también cae a golpes', () => {
    const p = puerta(), s = m.sistemas.aberturas; ciudad.ponerPuerta(p.id, CERRADA); s.llaves.add(p.id); Object.assign(j, a(p, 1)); pedir('forzar', p.id); expect(j.tarea).toBeNull();
    j.mochila = [{ o: 'llave', n: 1, uso: 90 }]; for (let i = 0; i < 20 && s.llaves.has(p.id); i++) { pedir('forzar', p.id); correr(4.2); } expect(s.llaves.has(p.id)).toBe(false); expect(ciudad.estadoPuerta(p.id)).toBe(CERRADA);
    s.llaves.add(p.id); j.r = Math.atan2(-p.nx, -p.nz); j.arma = 0; let n = 0; for (; n < 40 && ciudad.estadoPuerta(p.id) !== ROTA; n++) { j.aguante = 100; j.pausaGolpe = 0; m.orden('a', { o: 'golpe', r: j.r }); } expect(n).toBeGreaterThan(6); expect(ciudad.estadoPuerta(p.id)).toBe(ROTA); expect(s.llaves.has(p.id)).toBe(false);
  });
  it('hay casas con llave lejos de la plaza, y algunas la tienen abajo del felpudo', () => {
    const l = ciudad.interiores.map((c) => ciudad.puertas[c.puertas[0]]).filter((p) => p.llave); expect(l.length).toBeGreaterThan(100);
    let hay = 0; for (const p of l.slice(0, 60)) { Object.assign(j, a(p, 1)); j.mochila = []; pedir('felpudo', p.id); correr(1.3); if (j.mochila.length) { hay++; expect(j.mochila[0]).toMatchObject({ o: 'llavecasa', de: p.casa }); } pedir('felpudo', p.id); expect(j.tarea).toBeNull(); }
    expect(hay).toBeGreaterThan(8); expect(hay).toBeLessThan(40);
  });
  it('un mueble pesado la traba, y al sacarlo todo vuelve a como estaba', () => {
    const p = puerta(), antes = ciudad.celdas.slice(); ciudad.ponerPuerta(p.id, CERRADA); const cerrada = ciudad.celdas.slice(); Object.assign(j, a(p, -1)); m.sistemas.aberturas.llaves.delete(p.id);
    pedir('trabar', p.id); correr(4.2); expect(ciudad.puertaTrabada(p.id)).toBe(true); expect(ciudad.entra(j.x, j.z)).toBe(true); expect(m.sistemas.aberturas.firmeza(p.id)).toBeLessThan(0.5);
    Object.assign(j, a(p, 1)); m.orden('a', { o: 'puerta', id: p.id }); expect(ciudad.estadoPuerta(p.id)).toBe(CERRADA); expect(j.tarea).toBeNull();
    ciudad.destrabarPuerta(p.id); expect(ciudad.celdas.every((c, i) => (c & SOLIDO) === (cerrada[i] & SOLIDO))).toBe(true); expect(antes.length).toBe(cerrada.length);
  });
});

describe('vallas', () => {
  it('se trepan: un segundo, y corriendo menos', () => {
    const v = ciudad.vallas.find((q) => [1, -1].every((o) => ciudad.entra(a(q, o).x, a(q, o).z)))!;
    Object.assign(j, a(v, 0.8)); pedir('valla', v.id); correr(0.8); expect(lado(v, j)).toBe(1); correr(0.3); expect(lado(v, j)).toBe(-1);
    pedir('valla', v.id, 1); correr(0.7); expect(lado(v, j)).toBe(1);
  });
  it('un zombi que persigue la pasa lento y cayéndose', () => {
    const v = ciudad.vallas.find((q) => [1, 2, -1, -2].every((o) => ciudad.entra(a(q, o).x, a(q, o).z)))!, z = zombi(a(v, 0.8).x, a(v, 0.8).z); Object.assign(j, a(v, -2));
    expect(m.sistemas.aberturas.topa(z, -v.nx, -v.nz)).toBe(true); correr(2); expect(z.estado).not.toBe('caido'); correr(1.4); expect(z.estado).toBe('caido'); expect(lado(v, z)).toBe(-1);
  });
});

describe('guardar y compartir', () => {
  it('todo queda como estaba al seguir otro día; lo viejo o roto se ignora', () => {
    const s = m.sistemas.aberturas, v = ventana(), p = ciudad.puertas.find((q) => q.calle && muebleParaTrabar(ciudad, q.id) >= 0)!; ciudad.ponerPuerta(p.id, CERRADA);
    ciudad.ponerVentana(v.id, ROTA); s.tablas.set(v.id, 2); ciudad.taparVentana(v.id, true); s.llaves.add(p.id); s.mirados.add(p.id); expect(ciudad.trabarPuerta(p.id, muebleParaTrabar(ciudad, p.id))).toBe(true);
    const g = guardar(m, 'a')!, antes = s.foto(), n = new Mundo(ciudad, 3); n.sumar('b', 'Beto', 0); expect(ciudad.ventanasMovidas()).toEqual([]); expect(ciudad.puertasTrabadas()).toEqual([]);
    expect(restaurar(n, 'b', g)).toBe(true); expect(n.sistemas.aberturas.foto()).toEqual(antes); expect(ciudad.ventanaTapada(v.id)).toBe(true);
    for (const malo of [null, 5, {}, { cuantas: [1, 2] }, { cuantas: [ciudad.ventanas.length, ciudad.puertas.length], v: [['x', 1], [1e9, 1]], t: 'no', m: [[p.id, 1e6]], l: [null], p: {}, f: 3, a: [[0, 'x']] }]) expect(() => new Mundo(ciudad, 1).sistemas.aberturas.restaurar(malo)).not.toThrow();
  });
  it('la foto es corta y no cambia sola', () => { const f = JSON.stringify(m.sistemas.aberturas.foto()); correr(1); expect(JSON.stringify(m.sistemas.aberturas.foto())).toBe(f); expect(f.length).toBeLessThan(80); });
});
