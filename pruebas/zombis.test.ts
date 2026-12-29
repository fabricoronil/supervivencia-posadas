// Cuántos zombis hay en cada parte de Posadas, y hasta dónde se oye cada cosa.
import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import { Ciudad, DENTRO, LLEGA, TAPA, type MapaCrudo } from '../src/reglas/ciudad';
import { guardar, restaurar } from '../src/reglas/guardado';
import { ABIERTA, CERRADA, ROTA } from '../src/reglas/interiores';
import { Mundo, type Jugador, type Zombi } from '../src/reglas/mundo';
import { desdeAca, queda, RUIDO } from '../src/reglas/ruidos';
import { esperados, TOPE, zonaDe } from '../src/reglas/sistemas/poblacion';

const ciudad = new Ciudad(JSON.parse(readFileSync('public/mapa/posadas.json', 'utf8')) as MapaCrudo);
// lugares del mapa: las cuadras de comercios al lado de la plaza, un barrio de casas al norte y la Costanera en el monumento a Andresito
const CENTRO = { x: -50, z: -100 }, BARRIO = { x: -300, z: 740 }, MENSU = ciudad.lugar('Monumento Andrés Guacurarí'), PLAZA = { x: 0, z: 0 };
const alrededor = (p: { x: number; z: number }, hora: number) => {
  let s = 0;
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) s += esperados(zonaDe(p.x + a * 60, p.z + b * 60), hora);
  return s / 9;
};
let m: Mundo, j: Jugador;
beforeEach(() => { m = new Mundo(ciudad, 7); j = m.sumar('a', 'Ana', 0)!; m.dia = 2; m.hora = 12; });
const parar = (p: { x: number; z: number }) => { Object.assign(j, ciudad.libreCerca(p.x, p.z)); m.zombis.length = 0; };
const cuantos = (radio = 85) => m.zombis.filter((z) => z.estado !== 'muerto' && Math.hypot(z.x - j.x, z.z - j.z) < radio).length;
/** Promedio de zombis alrededor durante un rato, sin que nadie se mueva. */
const llenar = (p: { x: number; z: number }) => { parar(p); for (let i = 0; i < 400; i++) m.poblar(0.4); return cuantos(); };

describe('cuántos zombis hay', () => {
  it('el centro está lleno, el barrio tranquilo y la Costanera casi vacía', () => {
    const [centro, barrio, costa] = [CENTRO, BARRIO, MENSU].map((p) => alrededor(p, 12));
    console.log('esperados por zona de 60 m, al mediodía:', { centro, barrio, costa }, 'de noche:', [CENTRO, BARRIO, MENSU].map((p) => alrededor(p, 0)));
    expect(centro).toBeGreaterThan(barrio * 3);
    expect(barrio).toBeGreaterThan(costa * 1.2);
    expect(costa).toBeLessThan(1);
  });
  it('de noche se corren de donde se trabaja a donde se vive', () => {
    expect(alrededor(CENTRO, 0)).toBeLessThan(alrededor(CENTRO, 12));
    expect(alrededor(BARRIO, 0)).toBeGreaterThan(alrededor(BARRIO, 12));
  });
  it('aparecen de verdad en esa proporción, sin pasarse del tope', () => {
    const l = [CENTRO, BARRIO, MENSU].map(llenar);
    console.log('en 85 m a la redonda:', l);
    expect(l[0]).toBeGreaterThan(l[1]);
    expect(l[1]).toBeGreaterThan(l[2]);
    expect(l[0]).toBeGreaterThan(18);
    expect(Math.max(...l)).toBeLessThanOrEqual(TOPE);
  });
  it('no aparecen cerca, ni a la vista, ni adentro de una casa', () => {
    parar(CENTRO);
    m.sistemas.autos.poblar = m.sistemas.vida.poblar = () => {};   // acá, solo los de la calle
    const crear = m.crearZombi.bind(m);
    let n = 0;
    m.crearZombi = (x, z, osc) => {
      n++;
      const d = Math.hypot(x - j.x, z - j.z);
      expect(d).toBeGreaterThan(30);
      expect(d > 62 || !ciudad.seVe(j.x, j.z, x, z)).toBe(true);
      expect(ciudad.en(x, z) & DENTRO).toBe(0);
      return crear(x, z, osc);
    };
    for (let i = 0; i < 300; i++) m.poblar(0.4);
    expect(n).toBeGreaterThan(10);
  });
  it('las familias de adentro cuentan: entre todos nunca pasan del tope', () => {
    parar(CENTRO);
    for (let i = 0; i < 200; i++) m.poblar(0.4);
    while (m.zombis.filter((z) => z.estado !== 'muerto').length < TOPE + 10) { const p = ciudad.libreCerca(j.x + 75, j.z + (m.r() - 0.5) * 40); m.crearZombi(p.x, p.z).calle = true; }
    const familia = m.crearZombi(j.x + 1, j.z);
    m.poblar(0.4);
    expect(m.zombis.filter((z) => z.estado !== 'muerto').length).toBeLessThanOrEqual(TOPE);
    expect(m.zombis).toContain(familia);
  });
  it('andan solos y de a varios', () => {
    llenar(CENTRO);
    const juntos = m.zombis.filter((z) => m.zombis.some((q) => q !== z && Math.hypot(q.x - z.x, q.z - z.z) < 6)).length;
    expect(juntos).toBeGreaterThan(m.zombis.length * 0.3);
    expect(juntos).toBeLessThan(m.zombis.length);
  });
  it('si se limpia una zona queda tranquila, se llena despacio con los de al lado, y se guarda', () => {
    const p = m.sistemas.poblacion, k = zonaDe(CENTRO.x, CENTRO.z), antes = p.deberia(k);
    for (let i = 0; i < 20; i++) p.muere({ ...CENTRO, calle: true } as Zombi);
    expect(p.quedan[k]).toBe(0);
    expect(p.deberia(k)).toBeLessThanOrEqual(1);
    expect(antes).toBeGreaterThan(2);
    const total = () => p.quedan.reduce((s, q) => s + q, 0), t0 = total();
    for (let i = 0; i < 60; i++) p.paso(5.1);   // cinco minutos
    expect(p.quedan[k]).toBeGreaterThan(0.05);
    expect(p.quedan[k]).toBeLessThan(0.6);
    expect(p.quedan[k + 1]).toBeLessThan(1);    // vinieron de ahí
    expect(total()).toBeLessThan(t0 + 0.5);     // y no de la nada
    const g = guardar(m, 'a')!, otro = new Mundo(ciudad, 3);
    otro.sumar('a', 'Ana', 0);
    expect(restaurar(otro, 'a', g)).toBe(true);
    expect(otro.sistemas.poblacion.quedan[k]).toBeCloseTo(p.quedan[k], 1);
    otro.sistemas.poblacion.restaurar([['x', 1], null, [1e9, 5], [2, 'a']]);   // roto: no pasa nada
  });
});

it('las misiones se pueden hacer: aguantar en la Costanera trae zombis pero no una avalancha, y en Bosetti hay para despejar', () => {
  for (const [id, seg] of [['Monumento Andrés Guacurarí', 45], ['Paseo del Mensú', 60]] as const) {
    const l = ciudad.lugar(id);
    parar(l);
    j.vida = 100; m.percibe = () => false;
    let vinieron = 0;
    const crear = m.crearZombi.bind(m);
    m.crearZombi = (x, z, osc) => { const q = crear(x, z, osc); if (Math.hypot(x - j.x, z - j.z) < 100) vinieron++; return q; };
    for (let t = 0; t < seg * 20; t++) { if (t % 120 === 0) m.ruido(l.x, l.z, RUIDO.radio, null); m.paso(0.05); m.sacarSucesos(); }
    m.crearZombi = crear;
    const llegaron = m.zombis.filter((z) => Math.hypot(z.x - l.x, z.z - l.z) < 30).length;
    console.log(id, 'aparecieron', vinieron, 'y llegaron', llegaron);
    expect(vinieron).toBeGreaterThan(4);
    expect(vinieron).toBeLessThan(50);
    expect(llegaron).toBeGreaterThan(1);
  }
  const b = ciudad.lugar('Paseo Bosetti');
  parar(b);
  let mata = 0;
  for (let i = 0; i < 900; i++) { m.poblar(0.4); const z = i % 25 ? null : m.zombis.find((q) => q.estado !== 'muerto' && Math.hypot(q.x - b.x, q.z - b.z) < 60); if (z) { m.morir(z, j); mata++; } }
  expect(mata).toBeGreaterThanOrEqual(8);
});

describe('el ruido', () => {
  // una casa con la puerta de calle cerrada y otra pieza atrás de un tabique
  const casa = ciudad.interiores.find((c) => c.clase === 'casa' && c.puertas.length > 2)!, calle = ciudad.puertas[casa.puertas[0]];
  const paredes = (ax: number, az: number, bx: number, bz: number) => {
    let n = 0, antes = false;
    const d = Math.hypot(bx - ax, bz - az), pasos = Math.ceil(d / 0.2);
    for (let i = 0; i <= pasos; i++) { const t = !!(ciudad.en(ax + ((bx - ax) * i) / pasos, az + ((bz - az) * i) / pasos) & TAPA); if (t && !antes) n++; antes = t; }
    return n;
  };
  it('cada pared lo achica: 0, 1 y 2 paredes', () => {
    ciudad.reiniciarPuertas();
    for (const p of casa.puertas) ciudad.ponerPuerta(p, CERRADA);
    const adentro = ciudad.libreCerca(calle.x - calle.nx * 1.2, calle.z - calle.nz * 1.2, 0.32), v: number[][] = [[], [], []];
    // se escucha desde muchos puntos de adentro y de la vereda, según cuántas paredes hay en el medio
    for (let a = 0; a < 6.28; a += 0.05) for (let d = 1; d < 9; d += 0.5) {
      const x = adentro.x + Math.cos(a) * d, z = adentro.z + Math.sin(a) * d;
      if (!(ciudad.en(x, z) & (LLEGA | DENTRO)) || ciudad.solido(x, z)) continue;
      const n = paredes(adentro.x, adentro.z, x, z);
      if (n < 3) v[n].push(queda(ciudad, adentro.x, adentro.z, x, z));
    }
    const k = v.map((l) => l.sort((a, b) => a - b)[Math.floor(l.length / 2)]);   // el del medio
    console.log('queda del ruido con 0, 1 y 2 paredes:', k, '→ correr se oye a', k.map((q) => +(q * RUIDO.correr).toFixed(1)), 'metros');
    expect(k[0]).toBe(1);
    expect(k[1]).toBeLessThan(0.75);
    expect(k[2]).toBeLessThan(k[1] * 0.75);
    ciudad.reiniciarPuertas();
  });
  it('por la puerta abierta se escapa; cerrada, menos', () => {
    const adentro = ciudad.libreCerca(calle.x - calle.nx * 1.2, calle.z - calle.nz * 1.2, 0.32), v = { x: calle.x + calle.nx * 1.5 + calle.ux * 3, z: calle.z + calle.nz * 1.5 + calle.uz * 3 };
    const oye = (abierta: boolean) => { ciudad.ponerPuerta(calle.id, abierta ? 1 : CERRADA); return desdeAca(ciudad, adentro.x, adentro.z)(v.x, v.z, 100); };
    expect(oye(true)).toBeLessThan(oye(false) * 0.8);
    ciudad.reiniciarPuertas();
  });
  it('la ventana cerrada tapa algo, abierta o rota no, y con tablas como la pared; vale para los dos lados', () => {
    ciudad.reiniciarPuertas();
    const v = ciudad.ventanas.find((q) => ciudad.interiores[q.casa].clase === 'casa' && ciudad.entra(q.x + q.nx * 1.5, q.z + q.nz * 1.5) && ciudad.entra(q.x - q.nx * 1.2, q.z - q.nz * 1.2) && ciudad.seVe(q.x + q.nx * 1.5, q.z + q.nz * 1.5, q.x - q.nx * 1.2, q.z - q.nz * 1.2))!;
    const a = { x: v.x + v.nx * 1.5, z: v.z + v.nz * 1.5 }, b = { x: v.x - v.nx * 1.2, z: v.z - v.nz * 1.2 };
    const k = (e: number) => { ciudad.ponerVentana(v.id, e); return queda(ciudad, a.x, a.z, b.x, b.z); };
    const l = [k(ABIERTA), k(ROTA), k(CERRADA)];
    ciudad.taparVentana(v.id, true);
    l.push(k(CERRADA));
    ciudad.taparVentana(v.id, false);
    console.log('ventana abierta, rota, cerrada y con tablas:', l);
    expect(l).toEqual([1, 1, 0.75, 0.5]);
    // de costado, afuera: por la ventana abierta se oye más que con todo cerrado, de adentro para afuera y al revés
    const c = { x: a.x + v.ux * 3, z: a.z + v.uz * 3 };
    for (const [p, q] of [[b, c], [c, b]]) {
      const oye = (e: number) => { ciudad.ponerVentana(v.id, e); return desdeAca(ciudad, p.x, p.z)(q.x, q.z, 100); };
      expect(oye(ABIERTA)).toBeLessThan(oye(CERRADA));
    }
    ciudad.reiniciarPuertas();
  });
  it('los que duermen adentro se despiertan con un tiro en la puerta, no con uno a tres cuadras', () => {
    m.poblar = () => {};
    parar(BARRIO);
    const adentro = ciudad.libreCerca(calle.x - calle.nx * 1.2, calle.z - calle.nz * 1.2, 0.32);
    const duerme = () => { m.zombis.length = 0; const z = m.crearZombi(adentro.x, adentro.z); z.estado = 'caido'; z.piso = 1e6; return z; };
    const z = duerme();
    m.ruido(calle.x + calle.nx * 80, calle.z + calle.nz * 80, RUIDO.tiro);
    expect(z.piso).toBe(1e6);
    m.ruido(calle.x + calle.nx * 2, calle.z + calle.nz * 2, RUIDO.tiro);
    expect(z.piso).toBeLessThan(100);
  });
  const zombiA = (d: number) => { m.zombis.length = 0; for (let a = 0; a < 6.28; a += 0.1) { const x = j.x + Math.cos(a) * d, z = j.z + Math.sin(a) * d; if (ciudad.entra(x, z) && ciudad.seVe(j.x, j.z, x, z)) { const q = m.crearZombi(x, z); q.r = Math.atan2(x - j.x, z - j.z); q.pausa = 99; return q; } } throw new Error('sin lugar'); };
  it('un paso no se oye a 6 metros; correr sí, y a 14 ya no', () => {
    parar(PLAZA);
    for (const [d, radio, oye] of [[3, RUIDO.paso, true], [6, RUIDO.paso, false], [6, RUIDO.correr, true], [15, RUIDO.correr, false], [15, RUIDO.tiro, true]] as const) {
      const z = zombiA(d);
      m.ruido(j.x, j.z, radio);
      expect(!!z.oye, `a ${d} m, ruido de ${radio}`).toBe(oye);
    }
  });
  it('primero mira, después camina, no sabe quién fue, y al rato se olvida', () => {
    m.poblar = () => {};
    parar(PLAZA);
    const z = zombiA(9), x0 = z.x, z0 = z.z;
    m.percibe = () => false;
    m.ruido(j.x, j.z, RUIDO.tiro);
    for (let i = 0; i < 8; i++) m.paso(0.05);
    expect(Math.hypot(z.x - x0, z.z - z0)).toBeLessThan(0.05);
    for (let i = 0; i < 80; i++) m.paso(0.05);
    expect(Math.hypot(z.x - x0, z.z - z0)).toBeGreaterThan(1);
    expect(z.blanco).toBeNull();
    for (let i = 0; i < 1200; i++) m.paso(0.05);
    expect(z.oye ?? null).toBeNull();
  });
  it('si ya iba para un ruido y suena otro más fuerte, cambia de rumbo', () => {
    parar(PLAZA);
    const z = zombiA(9);
    z.oye = { x: z.x + 5, z: z.z, fuerza: 0.2, mira: 0 };
    z.destino = { x: z.x + 5, z: z.z };
    m.ruido(j.x, j.z, RUIDO.tiro);
    expect(Math.hypot(z.destino!.x - j.x, z.destino!.z - j.z)).toBeLessThan(3);
  });
  it('de lejos le erra más que de cerca', () => {
    parar(PLAZA);
    const error = (d: number) => { let s = 0; for (let i = 0; i < 60; i++) { const z = zombiA(d); m.ruido(j.x, j.z, 20); s += Math.hypot(z.oye!.x - j.x, z.oye!.z - j.z); } return s / 60; };
    expect(error(14)).toBeGreaterThan(error(4) * 2);
  });
  it('a quien hace ruido se le muestra cuánto, y se le pasa', () => {
    m.poblar = () => {};
    parar(PLAZA);
    j.anim = 'correr';
    m.pasoJugador(j, 0.05);
    expect(m.foto('a', []).extra.poblacion).toBe(RUIDO.correr);
    j.anim = 'quieto';
    for (let i = 0; i < 30; i++) m.paso(0.05);
    expect(m.foto('a', []).extra.poblacion).toBe(0);
  });
});

describe('lo que ven', () => {
  it('de día de lejos y de noche casi nada, salvo la linterna; de espaldas no', () => {
    m.poblar = () => {};
    parar(PLAZA);
    j.anim = 'caminar';
    const veces = (d: number, hora: number, luz = false, atras = false) => {
      m.hora = hora; j.luz = luz; m.zombis.length = 0;
      let z: Zombi | null = null;
      for (let a = 0; a < 6.28 && !z; a += 0.05) { const x = j.x + Math.cos(a) * d, q = j.z + Math.sin(a) * d; if (ciudad.entra(x, q) && ciudad.seVe(x, q, j.x, j.z)) z = m.crearZombi(x, q); }
      z!.r = Math.atan2(j.x - z!.x, j.z - z!.z) + (atras ? Math.PI : 0);
      let n = 0;
      for (let i = 0; i < 100; i++) if (m.percibe(z!, j)) n++;
      return n;
    };
    m.dia = 1;
    expect(veces(4, 15.5)).toBeGreaterThan(90);
    expect(veces(15, 15.5)).toBeGreaterThan(20);
    expect(veces(24, 15.5)).toBeLessThan(5);
    m.dia = 2;
    expect(veces(12, 2)).toBe(0);
    expect(veces(12, 2, true)).toBeGreaterThan(10);
    expect(veces(4, 15.5, false, true)).toBe(0);
  });
});

it('el mundo con la calle llena y mucho ruido sigue siendo rápido', () => {
  llenar(CENTRO);
  while (m.zombis.length < TOPE) { const p = ciudad.libreCerca(j.x + (m.r() - 0.5) * 120, j.z + (m.r() - 0.5) * 120); m.crearZombi(p.x, p.z); }
  const t = performance.now();
  for (let i = 0; i < 600; i++) { j.vida = 100; j.salud.fiebre = 0; if (i % 24 === 0) m.ruido(j.x, j.z, RUIDO.alarma, null); m.paso(0.05); m.sacarSucesos(); }
  const cada = (performance.now() - t) / 600;
  console.log(`un paso con ${m.zombis.length} zombis y una alarma: ${cada.toFixed(2)} ms`);
  expect(cada).toBeLessThan(25);   // hay 50 por paso; con la máquina libre tarda 0,2
});
