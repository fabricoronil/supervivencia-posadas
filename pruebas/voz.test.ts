import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { Correo, senalSana, type Senal } from '../src/red/senales';
import { VERSION, type DelServidor } from '../src/red/mensajes';
import { Ciudad, type MapaCrudo } from '../src/reglas/ciudad';
import { Mundo } from '../src/reglas/mundo';
import { BAJITO, FUERTE } from '../src/reglas/sistemas/voz';
import { Sala } from '../servidor/sala';

const ciudad = new Ciudad(JSON.parse(readFileSync('public/mapa/posadas.json', 'utf8')) as MapaCrudo);
const SDP = 'v=0\r\no=- 1 2 IN IP4 127.0.0.1\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\n';
const oferta: Senal = { k: 'oferta', n: 7, sdp: SDP };
const pedir = (m: Mundo, id: string, que: string, v: number) => m.orden(id, { o: 'hacer', s: 'voz', que, id: 0, v });
const con = (metros = 5) => {
  const m = new Mundo(ciudad, 5), a = m.sumar('a', 'Ana', 0)!, b = m.sumar('b', 'Beto', 0)!;
  m.poblar = () => {};
  Object.assign(b, { x: a.x + metros, z: a.z });
  return { m, a, b };
};
const voz = (m: Mundo, id: string) => m.foto(id, []).extra.voz as { l: string[]; h: string[] };

describe('hablar: las reglas', () => {
  it('se ve quién habla si está cerca, y se corta solo', () => {
    const { m } = con();
    pedir(m, 'a', 'habla', 1);
    expect(voz(m, 'b').h, 'sin prender la voz no se habla').toEqual([]);
    pedir(m, 'a', 'lista', 1);
    pedir(m, 'a', 'habla', 1);
    expect(voz(m, 'b')).toEqual({ l: ['a'], h: ['a'] });
    for (let i = 0; i < 30; i++) m.paso(0.05);
    expect(voz(m, 'b').h).toEqual([]);
    pedir(m, 'a', 'habla', 1);
    pedir(m, 'a', 'habla', -1);
    expect(voz(m, 'b').h).toEqual([]);
  });
  it('al que está lejos no se lo marca, y al irse no queda anotado', () => {
    const { m } = con(40);
    pedir(m, 'a', 'lista', 1);
    pedir(m, 'a', 'habla', 1);
    expect(voz(m, 'b').h).toEqual([]);
    expect(voz(m, 'a').h).toEqual(['a']);
    m.sacar('a');
    expect(voz(m, 'b')).toEqual({ l: [], h: [] });
  });
  it('hace ruido entre 8 y 15 metros, sin importar cuántas veces lo avise ni qué número mande', () => {
    const { m } = con(), ruido = vi.spyOn(m, 'ruido');
    pedir(m, 'a', 'lista', 1);
    for (let i = 0; i < 40; i++) { for (let k = 0; k < 20; k++) pedir(m, 'a', 'habla', i < 20 ? 0 : 1e9); m.paso(0.05); }
    const radios = ruido.mock.calls.map((q) => q[2]);
    expect(radios.length).toBeGreaterThanOrEqual(4);
    expect(radios.length).toBeLessThanOrEqual(5);
    expect(Math.min(...radios)).toBe(BAJITO);
    expect(Math.max(...radios)).toBe(FUERTE);
  });
  it('el que muere deja de hablar', () => {
    const { m, a } = con();
    pedir(m, 'a', 'lista', 1);
    pedir(m, 'a', 'habla', 1);
    m.caer(a);
    expect(voz(m, 'b').h, 'en agonía todavía puede pedir ayuda').toEqual(['a']);
    a.agonia = 0.01;
    m.paso(0.05);
    expect(a.muerto).toBe(true);
    expect(voz(m, 'b').h).toEqual([]);
  });
});

describe('hablar: las presentaciones', () => {
  it('solo pasa audio, corto y sin nada de más', () => {
    expect(senalSana({ ...oferta, extra: 1 })).toEqual(oferta);
    expect(senalSana({ ...oferta, sdp: `${SDP}m=video 9 UDP/TLS/RTP/SAVPF 96\r\n` })).toBeNull();
    expect(senalSana({ ...oferta, sdp: SDP + 'a'.repeat(9000) })).toBeNull();
    expect(senalSana({ ...oferta, n: '7' })).toBeNull();
    expect(senalSana({ k: 'hielo', n: 7, c: [{ candidate: 'x', sdpMid: '0', sdpMLineIndex: 0, otra: 1 }] })).toEqual({ k: 'hielo', n: 7, c: [{ candidate: 'x', sdpMid: '0', sdpMLineIndex: 0 }] });
    expect(senalSana({ k: 'hielo', n: 7, c: Array(50).fill({ candidate: 'x', sdpMid: '0', sdpMLineIndex: 0 }) })).toBeNull();
    for (const d of [null, 5, 'hola', {}, { k: 'otra', n: 1 }]) expect(senalSana(d)).toBeNull();
  });
  it('se lleva solo entre dos que aceptaron y andan cerca, y frena al que abusa', () => {
    const { m, b } = con(), llego = vi.fn();
    let t = 0;
    const correo = new Correo(() => m, llego, () => t);
    expect(correo.mandar('a', 'b', oferta), 'ninguno aceptó').toBe(false);
    pedir(m, 'a', 'lista', 1);
    expect(correo.mandar('a', 'b', oferta), 'el otro no aceptó').toBe(false);
    pedir(m, 'b', 'lista', 1);
    expect(correo.mandar('a', 'b', oferta)).toBe(true);
    expect(llego).toHaveBeenCalledWith('b', 'a', oferta);
    expect(correo.mandar('a', 'a', oferta)).toBe(false);
    expect(correo.mandar('a', 'nadie', oferta)).toBe(false);
    b.x += 200;
    expect(correo.mandar('a', 'b', oferta), 'lejos').toBe(false);
    expect(correo.mandar('a', 'b', { k: 'chau', n: 7 }), 'para cortar, siempre').toBe(true);
    b.x -= 200;
    let pasaron = 0;
    for (let i = 0; i < 500; i++) if (correo.mandar('a', 'b', oferta)) pasaron++;
    expect(pasaron).toBeLessThan(95);
    t = 5000;
    expect(correo.mandar('a', 'b', oferta), 'después de un rato, de nuevo').toBe(true);
  });
  it('por el servidor llega al otro, con quién lo mandó puesto por el servidor', () => {
    let t = 1000;
    const sala = new Sala('p', 'P', '', ciudad, 4, () => t);
    const entrar = (n: string) => {
      const llego: DelServidor[] = [], { recibir } = sala.conectar({ mandar: (x) => { llego.push(JSON.parse(x)); }, atascado: () => false, cerrar: () => {} }), decir = (q: unknown) => recibir(JSON.stringify(q));
      decir({ t: 'hola', v: VERSION, n, m: 0 });
      decir({ t: 'orden', o: { o: 'hacer', s: 'voz', que: 'lista', id: 0, v: 1 } });
      return { llego, decir };
    };
    const a = entrar('Ana'), b = entrar('Beto'), [ja, jb] = [...sala.mundo.jugadores.values()];
    Object.assign(jb, { x: ja.x, z: ja.z });
    a.decir({ t: 'voz', a: jb.id, de: 'otro', d: oferta });
    expect(b.llego.filter((q) => q.t === 'voz')).toEqual([{ t: 'voz', de: ja.id, d: oferta }]);
    t += 100;
    a.decir({ t: 'voz', a: { x: 1 }, d: null });
    sala.paso();
  });
});
