import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import { Ciudad, type MapaCrudo } from '../src/reglas/ciudad';
import { COMIDAS } from '../src/reglas/comidas';
import { guardar, restaurar } from '../src/reglas/guardado';
import { habitantesDe, HISTORIAS, historiaDe, lucesDe, notaDe } from '../src/reglas/historias';
import { alFrente, cuartoEn, dondeLaNota, llavesDe, numeroDe } from '../src/reglas/hogar';
import { type Interior, type TipoMueble } from '../src/reglas/interiores';
import { Mundo } from '../src/reglas/mundo';
import { cuantas, OBJETOS } from '../src/reglas/objetos';

const ciudad = new Ciudad(JSON.parse(readFileSync('public/mapa/posadas.json', 'utf8')) as MapaCrudo), casas = ciudad.interiores.filter((c) => c.clase === 'casa');
let m: Mundo;
const correr = (s: number) => { for (let i = 0; i < s * 20; i++) m.paso(0.05); };
const vida = () => m.sistemas.vida;
const pedir = (id: string, que: string, n: number, v = 0) => m.orden(id, { o: 'hacer', s: 'vida', que, id: n, v });
const sinZombis = () => { m.zombis.length = 0; (m as unknown as { poblar: () => void }).poblar = () => {}; };
/** Un mueble de ese tipo con lugar para pararse adelante, en la misma casa. */
function mueble(t: TipoMueble, que: (c: Interior) => boolean = () => true) {
  for (const c of casas) if (que(c)) for (const [i, q] of c.muebles.entries()) if (q.t === t) {
    const p = alFrente(q, 0.5);
    if (ciudad.entra(p.x, p.z) && ciudad.interiorEn(p.x, p.z) === c && ciudad.seVe(p.x, p.z, q.x, q.z)) return { c, i, q, p, id: numeroDe(c.id, i) };
  }
  throw new Error(`no hay ${t}`);
}
const solo = (p: { x: number; z: number }) => { const j = m.sumar('a', 'Ana', 0)!; sinZombis(); Object.assign(j, { x: p.x, z: p.z }); return j; };
beforeEach(() => { m = new Mundo(ciudad, 7); ciudad.reiniciarPuertas(); });
/** Guarda, pasa por texto y abre en un mundo nuevo. */
const volver = () => { const g = JSON.parse(JSON.stringify(guardar(m, 'a'))), otro = new Mundo(ciudad, 99); otro.sumar('a', 'Ana', 0); expect(restaurar(otro, 'a', g)).toBe(true); return otro.sistemas.vida; };

describe('las historias', () => {
  it('cada casa tiene la suya, siempre igual, y están todas', () => {
    const vistas = new Set(casas.map((c) => historiaDe(c.edificio).id));
    expect(vistas.size).toBe(HISTORIAS.length); expect(HISTORIAS.length).toBeGreaterThanOrEqual(12);
    for (const c of casas.slice(0, 60)) { expect(lucesDe(c)).toBe(lucesDe(c)); expect(notaDe(c)).toEqual(notaDe(c)); }
    const con = casas.filter((c) => lucesDe(c) > 0).length / casas.length; expect(con).toBeGreaterThan(0.25); expect(con).toBeLessThan(0.75);
  });
  it('lo que se cocina y lo que se encuentra existe', () => { for (const c of COMIDAS) for (const o of [...c.pide, c.da]) expect(OBJETOS[o], o).toBeTruthy(); for (const h of HISTORIAS) for (const o of Object.values(h.hay ?? {}).flat()) expect(OBJETOS[o as never], `${h.id} ${o}`).toBeTruthy(); });
  it('hay casas vacías, con uno y con una familia', () => { const n = casas.map((c) => habitantesDe(c, 1)); expect(n).toContain(0); expect(n).toContain(1); expect(Math.max(...n)).toBeGreaterThanOrEqual(3); expect(Math.max(...n)).toBeLessThanOrEqual(5); });
});

describe('los que quedaron adentro', () => {
  const afuera = (c: Interior) => { const p = ciudad.puertas[c.puertas[0]]; return ciudad.libreCerca(p.x + p.nx * 5, p.z + p.nz * 5); };
  const familia = () => casas.find((c) => habitantesDe(c, casas.filter((q) => q.edificio === c.edificio).length) >= 2)!;
  const poblar = () => vida().poblar([...m.jugadores.values()]);
  it('aparecen al acercarse, quietos, y muertos no vuelven ni al guardar', () => {
    const j = m.sumar('a', 'Ana', 0)!, c = familia(); m.zombis.length = 0; Object.assign(j, afuera(c)); poblar();
    const suyos = () => m.zombis.filter((z) => vida().activas.get(c.id)?.has(z.id)), n = suyos().length; expect(n).toBeGreaterThanOrEqual(2);
    for (const z of suyos()) { expect(ciudad.interiorEn(z.x, z.z)).toBe(c); vida().muere(z); z.estado = 'muerto'; }
    poblar(); expect(vida().muertos.get(c.id)).toBe(n);
    vida().activas.clear(); m.zombis.length = 0; poblar(); expect(suyos().length).toBe(0);
    expect(volver().muertos.get(c.id)).toBe(n);
  });
  it('los que están tirados se levantan con un ruido', () => {
    m.sumar('a', 'Ana', 0); sinZombis(); const { p } = mueble('sofa'), z = m.crearZombi(p.x, p.z); z.estado = 'caido'; z.piso = 1e6; z.pausa = 1e6;
    correr(1); expect(z.estado).toBe('caido'); m.ruido(p.x + 3, p.z, 18); correr(2.5); expect(z.estado).not.toBe('caido');
  });
  it('el que está parado se queda en su lugar hasta que oye algo', () => {
    m.sumar('a', 'Ana', 0); sinZombis(); const { p } = mueble('sofa'), z = m.crearZombi(p.x, p.z); z.pausa = 1e6; const antes = { x: z.x, z: z.z };
    correr(3); expect(Math.hypot(z.x - antes.x, z.z - antes.z)).toBeLessThan(0.3); m.ruido(p.x + 4, p.z, 30); correr(0.5); expect(z.pausa).toBeLessThan(100);
  });
});

describe('las luces', () => {
  const conLlave = () => { for (const c of casas) for (const l of llavesDe(ciudad, c)) { const p = { x: l.x + l.nx * 0.6, z: l.z + l.nz * 0.6 }; if (ciudad.entra(p.x, p.z) && cuartoEn(c, p.x, p.z) === l.cuarto && ciudad.interiorEn(p.x, p.z) === c) return { c, l, p }; } throw new Error('sin llave'); };
  it('se prenden y se apagan de cerca, se ven en la foto y se guardan', () => {
    const { c, l, p } = conLlave(), j = solo(p), antes = vida().prendida(c, l.cuarto); pedir('a', 'luz', c.id, l.cuarto); expect(vida().prendida(c, l.cuarto)).toBe(!antes);
    expect(vida().foto(j).c.some(([q]) => q === c.id)).toBe(true);
    expect(volver().prendida(c, l.cuarto)).toBe(!antes);
    Object.assign(j, { x: p.x + 30 }); pedir('a', 'luz', c.id, l.cuarto); expect(vida().prendida(c, l.cuarto)).toBe(!antes);
  });
  it('un día la cortan: queda la vela, y la heladera se echa a perder', () => {
    const { c, l, p } = conLlave(), j = solo(p); expect(vida().cortan).toBeGreaterThanOrEqual(96); expect(vida().cortan).toBeLessThan(192);
    vida().cortan = 1; expect(vida().prendida(c, l.cuarto)).toBe(false); m.darle(j, 'vela'); pedir('a', 'vela', c.id, l.cuarto); expect(vida().iluminado(c, l.cuarto)).toBe(true); expect(cuantas(j.mochila, 'vela')).toBe(0);
    const s = ciudad.saqueables.find((q) => q.tipo === 'heladera')!; for (let k = 0; k < 30; k++) expect(vida().botin(j, s).some((q) => ['carne', 'huevos', 'reviro'].includes(q.o))).toBe(false);
  });
  it('de noche la luz llama a un zombi de la calle', () => {
    m.sumar('a', 'Ana', 0); sinZombis(); m.hora = 23; let vino = 0;
    for (const c of casas.filter((q) => lucesDe(q) > 0).slice(0, 25)) { const p = ciudad.puertas[c.puertas[0]], f = ciudad.libreCerca(p.x + p.nx * 7, p.z + p.nz * 7); if (ciudad.interiorEn(f.x, f.z)) continue; const z = m.crearZombi(f.x, f.z); z.blanco = null; z.destino = null; }
    for (let k = 0; k < 30; k++) { (vida() as unknown as { turno: number }).turno = 0; (vida() as unknown as { llamar(d: number): void }).llamar(0.1); } vino = m.zombis.filter((z) => z.destino).length;
    expect(vino).toBeGreaterThan(3);
  });
});

describe('revisar', () => {
  it('las cosas salen de a una, se puede cortar y sigue donde estaba', () => {
    const { p, c, i } = mueble('ropero'), j = solo(p), s = ciudad.saqueables.find((q) => q.casa === c.id && q.mueble === i)!; Object.assign(j, { x: s.x, z: s.z });
    m.orden('a', { o: 'saquear', id: s.id }); expect(j.saqueo).toBeTruthy();
    vida().botin = () => [{ o: 'venda', n: 1 }, { o: 'pila', n: 1 }, { o: 'lata', n: 1 }].filter((q) => OBJETOS[q.o as never]) as never;
    const total = 3 - ['venda', 'pila', 'lata'].filter((o) => !OBJETOS[o as never]).length; let t = 0; while (!m.contenidos.get(s.id)?.length && t++ < 200) m.paso(0.05);
    expect(m.contenidos.get(s.id)!.length).toBe(1); expect(j.abierto).toBe(s.id);
    m.orden('a', { o: 'cerrar' }); correr(2); expect(j.abierto).toBe(-1); expect(m.contenidos.get(s.id)!.length).toBe(1); expect(vida().resto.get(s.id)!.length).toBe(total - 1);
    m.orden('a', { o: 'saquear', id: s.id }); correr(6); expect(m.contenidos.get(s.id)!.length).toBe(total); expect(vida().resto.has(s.id)).toBe(false);
  });
  it('lo que falta revisar se guarda', () => {
    const { p, c, i } = mueble('heladera'); solo(p); const s = ciudad.saqueables.find((q) => q.casa === c.id && q.mueble === i)!; m.contenidos.set(s.id, []); vida().resto.set(s.id, [{ o: 'lata', n: 1 }]);
    expect(volver().resto.get(s.id)).toEqual([{ o: 'lata', n: 1 }]);
  });
  it('cada mueble tarda lo suyo y saber ayuda', () => {
    const { p, c, i } = mueble('taller'), j = solo(p), s = ciudad.saqueables.find((q) => q.casa === c.id && q.mueble === i)!; m.hora = 12; const antes = vida().tiempo(j, s.id); j.saber.niveles.mecanica = 4; expect(vida().tiempo(j, s.id)).toBeLessThan(antes);
  });
});

describe('usar los muebles', () => {
  it('sentado se descansa antes, y caminando se levanta', () => {
    const { p, id } = mueble('sofa'), j = solo(p); pedir('a', 'sentar', id); expect(vida().usos.get('a')?.como).toBe(0); j.aguante = 10; correr(2); expect(j.aguante).toBeGreaterThan(40);
    j.anim = 'caminar'; vida().paso(0.05); expect(vida().usos.has('a')).toBe(false);
  });
  it('durmiendo todos pasa rápido la noche, y a la mañana se despierta', () => {
    const { p, id } = mueble('cama'), j = solo(p); m.hora = 22; const dia = m.dia; pedir('a', 'acostar', id); expect(vida().usos.get('a')?.como).toBe(1);
    correr(25); expect(m.dia).toBe(dia + 1); expect(vida().usos.has('a')).toBe(false); expect(m.hora).toBeGreaterThan(6.5); expect(m.hora).toBeLessThan(8.5); expect(j.hambre).toBeGreaterThan(20);
  });
  it('si otro está despierto el tiempo no se apura', () => {
    const { p, id } = mueble('cama'); solo(p); const b = m.sumar('b', 'Beto', 1)!; sinZombis(); Object.assign(b, ciudad.libreCerca(0, 0)); m.hora = 22; pedir('a', 'acostar', id); correr(5); expect(m.hora).toBeLessThan(22.3);
  });
  it('no se duerme con zombis cerca, y un ruido despierta', () => {
    const { p, id } = mueble('cama'), j = solo(p), z = m.crearZombi(p.x, p.z); pedir('a', 'acostar', id); expect(vida().usos.has('a')).toBe(false);
    z.estado = 'muerto'; z.blanco = null; pedir('a', 'acostar', id); expect(vida().usos.has('a')).toBe(true); m.ruido(j.x + 5, j.z, 22); expect(vida().usos.has('a')).toBe(false);
  });
  it('tomar, llenar botellas, lavarse y cocinar', () => {
    const agua = mueble('lavabo'), j = solo(agua.p); j.sed = 20; pedir('a', 'agua', agua.id); correr(2); expect(j.sed).toBeGreaterThan(50);
    m.darle(j, 'botella'); pedir('a', 'agua', agua.id, 1); correr(3); expect(cuantas(j.mochila, 'botella')).toBe(0); expect(cuantas(j.mochila, 'agua')).toBeGreaterThan(0);
    pedir('a', 'lavar', agua.id); correr(3); expect(j.tarea).toBeFalsy();
    const h = mueble('hornalla'); Object.assign(j, h.p); pedir('a', 'cocinar', h.id, 2); expect(j.tarea).toBeFalsy(); m.darle(j, 'huevos'); pedir('a', 'cocinar', h.id, 2); expect(j.tarea).toBeTruthy(); correr(5); expect(cuantas(j.mochila, 'fritos')).toBe(1); expect(cuantas(j.mochila, 'huevos')).toBe(0);
  });
  it('sin agua en la ciudad la canilla no da nada', () => { const q = mueble('lavabo'), j = solo(q.p); vida().cortan = 1; m.dia = 5; j.sed = 20; pedir('a', 'agua', q.id); expect(j.tarea).toBeFalsy(); });
  it('la tele prendida hace ruido y sin luz se calla', () => {
    const q = mueble('tele'); solo(q.p); const oidos: number[] = [], de = m.ruido.bind(m); m.ruido = (x, z, r) => { oidos.push(r); de(x, z, r); };
    pedir('a', 'aparato', q.id); expect(vida().suena(q.id)).toBe(true); correr(3); expect(oidos).toContain(16); vida().cortan = 1; expect(vida().suena(q.id)).toBe(false);
  });
  it('la nota se lee en su mueble y no en otro', () => {
    const c = casas.find((k) => { const i = dondeLaNota(k), q = i >= 0 && k.muebles[i]; if (!q || !notaDe(k)) return false; const p = alFrente(q, 0.5); return ciudad.entra(p.x, p.z) && ciudad.interiorEn(p.x, p.z) === k && ciudad.seVe(p.x, p.z, q.x, q.z); })!, i = dondeLaNota(c);
    solo(alFrente(c.muebles[i], 0.5)); m.sucesos.length = 0; pedir('a', 'nota', numeroDe(c.id, i)); expect(m.sucesos.some((s) => s.s === 'sis' && s.que === 'nota' && s.id === c.id && s.para === 'a')).toBe(true);
  });
});

describe('lo que no vale', () => {
  it('desde lejos, con otro mueble o con números raros no pasa nada', () => {
    const { p, id } = mueble('sofa'), j = solo(p), foto = JSON.stringify(vida().foto(j));
    for (const n of [-1, 1.5, NaN, 1e9, id + 1000000]) for (const que of ['sentar', 'acostar', 'aparato', 'agua', 'lavar', 'cocinar', 'nota', 'libro', 'luz', 'vela', 'nada']) pedir('a', que, n, 99);
    pedir('a', 'acostar', id); pedir('a', 'cocinar', id); expect(JSON.stringify(vida().foto(j))).toBe(foto);
    Object.assign(j, ciudad.libreCerca(0, 0)); pedir('a', 'sentar', id); expect(vida().usos.size).toBe(0);
  });
  it('un guardado viejo o roto no molesta', () => {
    for (const g of [null, 3, {}, { corte: 'x', luces: 4 }, { casas: ciudad.interiores.length, luces: [[-1, 2], 'x'], velas: [null, { casa: 1 }], prendidos: [1.5, -3], muertos: [[1, -4]], resto: [[1, 'x'], null, [2, [{ o: 'nada', n: 1 }]]] }]) expect(() => vida().restaurar(g)).not.toThrow();
    expect(vida().luces.size + vida().velas.size + vida().prendidos.size + vida().muertos.size).toBe(0);
  });
});
