import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Sala } from '../servidor/sala';
import { VERSION, type DelServidor } from '../src/red/mensajes';
import { limpiarTexto, Turnos } from '../src/reglas/charla';
import { Ciudad, type MapaCrudo } from '../src/reglas/ciudad';

vi.mock('../src/red/servidor', () => ({ listarServidores: vi.fn() }));
vi.mock('../src/pantallas/hud', () => ({}));
vi.mock('../src/pantallas/servidores.css', () => ({}));
const { buscar } = await import('../src/pantallas/servidores');

const ciudad = new Ciudad(JSON.parse(readFileSync('public/mapa/posadas.json', 'utf8')) as MapaCrudo);
let t = 1000, sala: Sala;
beforeEach(() => { t = 1000; sala = new Sala('principal', 'Principal', 'Para todos', ciudad, 3, () => t); });

const entrar = (n: unknown = 'Fabri', v = VERSION, k?: string, s?: { x: number; z: number }) => {
  const llego: DelServidor[] = [];
  const cable = { mandar: (x: string) => { llego.push(JSON.parse(x)); }, atascado: () => false, cerrar: vi.fn() };
  const { recibir, irse } = sala.conectar(cable), decir = (q: unknown) => recibir(JSON.stringify(q));
  decir({ t: 'mirar', v, k });
  decir({ t: 'hola', v, n, m: 0, k, s });
  const fotos = () => llego.flatMap((q) => (q.t === 'foto' ? [q.f] : []));
  return { llego, cable, recibir, irse, decir, fotos, charla: () => fotos().flatMap((f) => f.sucesos).flatMap((s) => (s.s === 'charla' ? [s.n ? `${s.n}: ${s.texto}` : s.texto] : [])) };
};
/** Pasa el tiempo con todos dando señales. */
const pasar = (segundos: number, ...quienes: ReturnType<typeof entrar>[]) => {
  for (let i = 0; i < segundos * 20; i++) { t += 50; if (i % 40 === 0) for (const q of quienes) q.decir({ t: 'aca' }); sala.paso(); }
};

describe('el servidor', () => {
  it('cuenta los conectados y avisa en el chat quién entra y quién sale', () => {
    expect(sala.ficha).toMatchObject({ conectados: 0, cupo: 3 });
    const a = entrar('Fabri');
    pasar(0.2, a);
    const b = entrar('Prima');
    pasar(0.2, a, b);
    expect(sala.ficha.conectados).toBe(2);
    expect(a.charla()).toEqual(['Fabri se conectó', 'Prima se conectó']);
    b.irse();
    pasar(0.2, a);
    expect(sala.ficha.conectados).toBe(1);
    expect(a.charla().at(-1)).toBe('Prima se desconectó');
  });
  it('lo que escribe uno les llega a todos, también al que está caído', () => {
    const a = entrar('Fabri'), b = entrar('Prima');
    [...sala.mundo.jugadores.values()][1].muerto = true;
    b.decir({ t: 'orden', o: { o: 'decir', texto: '  hola\n a   todos ' } });
    pasar(0.2, a, b);
    for (const q of [a, b]) expect(q.charla()).toContain('Prima: hola a todos');
  });
  it('frena al que escribe sin parar, y después lo deja de nuevo', () => {
    const a = entrar();
    for (let i = 0; i < 20; i++) a.decir({ t: 'orden', o: { o: 'decir', texto: `m${i}` } });
    pasar(0.2, a);
    expect(a.charla().filter((c) => c.startsWith('Fabri: ')).length).toBe(5);
    pasar(3, a);
    a.decir({ t: 'orden', o: { o: 'decir', texto: 'otra vez' } });
    pasar(0.2, a);
    expect(a.charla()).toContain('Fabri: otra vez');
  });
  it('no entran más que los que caben, ni con otra versión, y dos no se llaman igual', () => {
    entrar('Fabri'); entrar('fabri'); entrar('Fabri');
    expect([...sala.mundo.jugadores.values()].map((j) => j.nombre)).toEqual(['Fabri', 'fabri 2', 'Fabri 3']);
    expect(entrar('Otro').llego).toMatchObject([{ t: 'no', motivo: expect.stringContaining('lleno') }]);
    expect(entrar('Viejo', 1).llego).toMatchObject([{ t: 'no', motivo: expect.stringContaining('versiones') }]);
  });
  it('saca al que deja de dar señales', () => {
    const a = entrar('Fabri'), b = entrar('Prima');
    pasar(12, a);
    expect(sala.ficha.conectados).toBe(1);
    expect(b.cable.cerrar).toHaveBeenCalled();
  });
  it('lo que no cambió no se vuelve a mandar', () => {
    const a = entrar();
    pasar(1, a);
    const [primera, ...otras] = a.fotos();
    expect(primera).toHaveProperty('misiones');
    expect(primera).toHaveProperty('vacios');
    expect(otras.some((f) => 'misiones' in f || 'vacios' in f)).toBe(false);
  });
  it('sin nadie, el tiempo no corre; y al rato empieza una partida nueva', () => {
    const a = entrar();
    pasar(1, a);
    a.irse();
    const { mundo } = sala, { hora } = mundo;
    pasar(60);
    expect(sala.mundo).toBe(mundo);
    expect(mundo.hora).toBe(hora);
    pasar(600);
    expect(sala.mundo).not.toBe(mundo);
  });
  describe('volver', () => {
    const K = 'a'.repeat(32), jugador = () => [...sala.mundo.jugadores.values()][0];
    const quedarEn = (x: number, z: number) => { const p = ciudad.libreCerca(x, z); Object.assign(jugador(), p, { hambre: 33, mochila: [{ o: 'chipa', n: 2 }] }); return p; };
    const sigue = (q: ReturnType<typeof entrar>) => q.llego.some((m) => m.t === 'presentes' && m.sigue);
    it('la primera vez elige; después aparece donde quedó, con lo suyo', () => {
      const a = entrar('Fabri', VERSION, K);
      expect(sigue(a)).toBe(false);
      const p = quedarEn(120, 40);
      a.irse();
      const b = entrar('Fabri', VERSION, K, { x: 0, z: 0 });
      expect(sigue(b)).toBe(true);
      expect(jugador()).toMatchObject({ ...p, hambre: 33, mochila: [{ o: 'chipa', n: 2 }] });
      expect(sala.mundo.sueltos.size).toBe(0);   // no se duplican las cosas en un bolso
    });
    it('aguanta el mundo nuevo y apagar y prender', () => {
      entrar('Fabri', VERSION, K);
      const p = quedarEn(120, 40), l = JSON.parse(JSON.stringify(sala.guardar()));
      sala = new Sala('principal', 'Principal', '', ciudad, 3, () => t);
      sala.cargar(l);
      entrar('Fabri', VERSION, K);
      expect(jugador()).toMatchObject(p);
    });
    it('el que se fue muerto elige de nuevo', () => {
      const a = entrar('Fabri', VERSION, K);
      jugador().muerto = true;
      a.irse();
      expect(sigue(entrar('Fabri', VERSION, K))).toBe(false);
      expect(jugador().muerto).toBe(false);
    });
    it('si se cortó y vuelve enseguida, reemplaza a la conexión vieja', () => {
      entrar('Fabri', VERSION, K);
      const p = quedarEn(120, 40), b = entrar('Fabri', VERSION, K);
      expect(sigue(b)).toBe(true);
      expect(sala.ficha.conectados).toBe(1);
      expect(jugador()).toMatchObject({ ...p, nombre: 'Fabri' });
    });
    it('con otra clave o el mismo nombre no se entra como otro, y la clave no se le manda a nadie', () => {
      const a = entrar('Fabri', VERSION, K);
      quedarEn(120, 40);
      const b = entrar('Fabri', VERSION, 'b'.repeat(32));
      pasar(0.5, a, b);
      expect(sigue(b)).toBe(false);
      expect(JSON.stringify([a.llego, b.llego])).not.toContain(K);
    });
  });
  it('mensajes rotos o mal intencionados no lo tiran', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {}), a = entrar({ toString: 1 });
    a.recibir('{no es json');
    for (const q of [null, 7, [], { t: 'yo' }, { t: 'yo', x: 'a', z: null, r: {} }, { t: 'orden' }]) a.decir(q);
    for (const o of ['subir', 'saquear', 'tomar', 'tomarTodo', 'dejar', 'usar', 'puerta', 'auto', 'fabricar', 'mejorar', 'desvestir', 'choque', 'golpe', 'decir', 'rapido', 'revivir'])
      for (const x of [undefined, null, '__proto__', 'length', -1, 1.5, 1e99, {}, []]) { t += 100; a.decir({ t: 'orden', o: { o, id: x, i: x, r: x, f: x, cosa: x, que: x, h: x, parte: x, texto: x, salida: x } }); }
    pasar(1, a);
    const [j] = sala.mundo.jugadores.values();
    for (const v of [j.x, j.z, j.r, j.vida, j.hambre]) expect(Number.isFinite(v)).toBe(true);
    expect(a.fotos().length).toBeGreaterThan(5);
    error.mockRestore();
  });
});

describe('el chat y la lista', () => {
  it('el texto queda en un renglón y con tope', () => {
    expect(limpiarTexto('a\u202Eb\u0000\n\tc')).toBe('a b c');
    expect(limpiarTexto('ñandú 🧉')).toBe('ñandú 🧉');
    expect(limpiarTexto('x'.repeat(5000)).length).toBe(160);
    expect(limpiarTexto({})).toBe('');
  });
  it('los turnos son de cada uno', () => {
    const q = new Turnos();
    for (let i = 0; i < 5; i++) expect(q.puede('a', 0)).toBe(true);
    expect(q.puede('a', 0)).toBe(false);
    expect(q.puede('b', 0)).toBe(true);
  });
  it('se busca por cualquier parte del nombre, sin acentos ni mayúsculas', () => {
    const l = [{ id: 'a', nombre: 'Tierra Colorada · Principal', detalle: '', conectados: 0, cupo: 8 }, { id: 'b', nombre: 'Garupá', detalle: 'noche', conectados: 0, cupo: 8 }];
    const ids = (q: string) => buscar(l, q).map((s) => s.id);
    expect(ids('')).toEqual(['a', 'b']);
    expect(ids('PRINCI tierra')).toEqual(['a']);
    expect(ids('garupa')).toEqual(['b']);
    expect(ids('zzz')).toEqual([]);
  });
});
