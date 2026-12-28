// Maneja de verdad: con teclado, con los dedos y entre dos jugadores.
// Antes hay que tener el juego corriendo (npm run dev). Uso: node pruebas/autos.mjs [carpeta para las fotos]
import { abrir, enPlaza, URL_ } from './nav.mjs';

const D = process.argv[2];
let mal = 0;
const ver = (n, ok, x = '') => { console.log(ok ? '✓' : '✗', n, x); if (!ok) mal++; };
const hasta = async (p, f, x, ms = 8000) => { try { await p.waitForFunction(f, x, { timeout: ms }); return true; } catch { return false; } };
const foto = (p, n) => D && p.screenshot({ path: `${D}/${n}.png` });
const { nav, ps: [pc, otro] } = await abrir(2, 1000, 562);
const contexto = await nav.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const cel = await contexto.newPage();
cel.errores = [];
cel.on('pageerror', (e) => cel.errores.push(String(e.stack || e)));

/** Deja a la persona al lado de un auto que tenga calle libre adelante. */
const alLado = (p) => p.evaluate(() => {
  const { ciudad, yo } = juego, m = juego.partida().mundo, j = m.jugadores.get(juego.partida().yo);
  const libre = (a) => { for (let d = 3.5; d < 45; d += 0.5) for (const k of [-1, 0, 1]) if (ciudad.solido(a.x + Math.sin(a.r) * d + Math.cos(a.r) * k, a.z + Math.cos(a.r) * d - Math.sin(a.r) * k)) return d; return 45; };
  const a = ciudad.autos.filter((a) => a.modelo === 0).map((a) => ({ a, d: libre(a) })).sort((p, q) => q.d - p.d)[0].a;
  const q = [-1, 1].map((l) => ({ x: a.x + Math.cos(a.r) * 1.6 * l, z: a.z - Math.sin(a.r) * 1.6 * l })).find((q) => ciudad.entra(q.x, q.z)) ?? ciudad.libreCerca(a.x, a.z);
  j.x = yo.x = q.x; j.z = yo.z = q.z; j.vida = 100;
  Object.assign(m.auto(a.id), { cerrado: false, puente: true, motor: 100, ruedas: [0, 0, 0, 0], nafta: 70 });   // listo para andar
  return { id: a.id, x: a.x, z: a.z, r: a.r };
});
const quieto = (p) => p.evaluate(() => { const m = juego.partida().mundo; m.poblar = () => {}; m.zombis.length = 0; m.hora = 14; });
const estado = (p) => p.evaluate(() => ({ id: juego.manejo.id, v: juego.manejo.velocidad, x: juego.yo.x, z: juego.yo.z, r: juego.yo.r, nafta: juego.foto().autos[0]?.[6] }));

try {
  // en la computadora
  await pc.goto(URL_); await pc.waitForFunction(() => window.juego, null, { timeout: 60000 });
  await pc.click('#hospedar'); await enPlaza(pc); await hasta(pc, () => juego.partida()?.codigo && !document.querySelector('#invitacion').hidden, null, 20000);
  const enlace = await pc.inputValue('#enlace'); await pc.click('#seguir'); await quieto(pc);
  const auto = await alLado(pc);
  ver('al lado de un auto aparece el cartel para subir', await hasta(pc, () => !document.querySelector('#auto-cartel').hidden && /Subir: Gol/.test(document.querySelector('#auto-cartel').textContent)));
  await pc.waitForTimeout(600); await foto(pc, '1-subir');
  await pc.keyboard.press('KeyV');
  ver('la V sube', await hasta(pc, () => juego.manejo.id >= 0));
  await pc.waitForTimeout(1200);
  const e0 = await estado(pc); await pc.keyboard.down('KeyW'); await pc.waitForTimeout(1800); const e1 = await estado(pc); await foto(pc, '2-manejando');
  const adelante = (e1.x - e0.x) * Math.sin(auto.r) + (e1.z - e0.z) * Math.cos(auto.r);
  ver('la W acelera hacia adelante', adelante > 4 && e1.v > 4, `${adelante.toFixed(1)} m a ${(e1.v * 3.6).toFixed(0)} km/h`);
  ver('el tablero muestra la velocidad y la nafta', /Gol Trend · \d+ km\/h · nafta \d+%/.test(await pc.textContent('#arma')), await pc.textContent('#arma'));
  await pc.keyboard.down('KeyD'); await pc.waitForTimeout(350); await pc.keyboard.up('KeyD'); const e2 = await estado(pc);
  ver('la D dobla a la derecha', Math.sin(e2.r - e1.r) > 0.05, (e2.r - e1.r).toFixed(2));
  await pc.keyboard.up('KeyW'); await pc.keyboard.down('Space'); ver('el espacio frena', await hasta(pc, () => juego.manejo.velocidad < 0.2, null, 3000)); await pc.keyboard.up('Space');
  await pc.keyboard.down('KeyS'); await pc.waitForTimeout(700); const e3 = await estado(pc); await pc.keyboard.up('KeyS');
  ver('la S da marcha atrás', (e3.x - e2.x) * Math.sin(e3.r) + (e3.z - e2.z) * Math.cos(e3.r) < 6 && e3.v > 1, e3.v.toFixed(1));

  // otra persona lo ve y no se lo puede sacar
  await otro.goto(enlace); await otro.waitForFunction(() => window.juego, null, { timeout: 60000 }); await otro.click('#entrar button');
  await otro.waitForSelector('#donde:not([hidden])', { timeout: 25000 }); await enPlaza(otro); await hasta(otro, () => juego.foto()?.yo, null, 25000);
  await pc.evaluate(() => { const m = juego.partida().mundo, i = m.jugadores.get('invitado-1'), q = juego.ciudad.libreCerca(juego.yo.x + Math.cos(juego.yo.r) * 2, juego.yo.z - Math.sin(juego.yo.r) * 2); i.x = q.x; i.z = q.z; });
  ver('el otro jugador ve el auto donde está, sin la persona parada encima', await hasta(otro, () => { const a = juego.foto().autos[0], v = a && juego.autos.usados.get(a[0]); return v && a[5] === 'anfitrion' && Math.hypot(v.x - a[1], v.z - a[2]) < 0.5 && !juego.gente.vivos.get('anfitrion').nodo.isEnabled(); }));
  await otro.waitForTimeout(500); await foto(otro, '3-visto-por-otro');

  // zombis y pared
  await pc.evaluate(() => { const a = juego.partida().mundo.autos.get(juego.manejo.id), e = juego.ciudad.autos[a.id], M = juego.manejo.marcha; Object.assign(M, { x: e.x, z: e.z, r: e.r, vel: 0 }); Object.assign(a, { x: e.x, z: e.z, r: e.r }); const j = juego.partida().mundo.jugadores.get('anfitrion'); j.x = e.x; j.z = e.z; const m = juego.partida().mundo; for (const d of [11, 13]) { const z = m.crearZombi(e.x + Math.sin(e.r) * d, e.z + Math.cos(e.r) * d); z.vida = 60; z.pausa = 30; } });
  await pc.waitForTimeout(900); await pc.keyboard.down('KeyW');
  ver('atropella a los zombis', await hasta(pc, () => juego.partida().mundo.jugadores.get('anfitrion').matados >= 1, null, 6000)); await foto(pc, '4-atropello');
  ver('una pared lo frena', await hasta(pc, () => { window.max = Math.max(window.max ?? 0, juego.manejo.velocidad); return window.max > 5 && juego.manejo.pausaChoque > 0; }, null, 25000)); await foto(pc, '5-choque');
  await pc.keyboard.up('KeyW');
  await hasta(pc, () => juego.manejo.velocidad < 0.3); await pc.keyboard.press('KeyV');
  ver('la V baja y se queda al lado', await hasta(pc, () => juego.manejo.id < 0 && juego.ciudad.entra(juego.yo.x, juego.yo.z) && juego.gente.vivos.get('anfitrion').nodo.isEnabled()));
  ver('el invitado lo encuentra estacionado en el mismo lugar', await hasta(otro, () => { const a = juego.foto().autos[0]; return !a[5] && juego.ciudad.solido(a[1], a[2]); }));
  await pc.evaluate(() => { const m = juego.partida().mundo, a = [...m.autos.values()][0], i = m.jugadores.get('invitado-1'), q = juego.ciudad.libreCerca(a.x, a.z); i.x = q.x; i.z = q.z; Object.assign(a, { nafta: 60, motor: 100, ruedas: [0, 0, 0, 0] }); });
  await hasta(otro, () => juego.manejo.cerca >= 0); await otro.keyboard.press('KeyV'); ver('y ahora lo maneja el invitado', await hasta(otro, () => juego.manejo.id >= 0));
  const i0 = await otro.evaluate(() => ({ ...juego.yo })); await otro.waitForTimeout(400); await otro.keyboard.down('KeyS'); await otro.waitForTimeout(1500); await otro.keyboard.up('KeyS'); await otro.waitForTimeout(900);
  const i1 = await otro.evaluate(() => ({ ...juego.yo })), i2 = await pc.evaluate(() => { const v = [...juego.autos.usados.values()][0]; return { x: v.x, z: v.z }; });
  ver('y el anfitrión lo ve moverse', Math.hypot(i1.x - i0.x, i1.z - i0.z) > 0.5 && Math.hypot(i1.x - i2.x, i1.z - i2.z) < 0.5, `${Math.hypot(i1.x - i0.x, i1.z - i0.z).toFixed(1)} m`);

  // en el celular
  const cdp = await contexto.newCDPSession(cel), dedos = new Map();
  const mandar = (type, l = [...dedos].map(([id, q]) => ({ id, ...q }))) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: l });
  const apoyar = async (id, x, y) => { dedos.set(id, { x, y }); await mandar('touchStart'); };
  const llevar = async (id, x, y) => { dedos.set(id, { x, y }); await mandar('touchMove'); };
  const soltar = async (id) => { const q = dedos.get(id); dedos.delete(id); await mandar('touchEnd', dedos.size ? [{ id, ...q }] : []); };
  const medio = async (s) => { const r = await cel.locator(s).boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2]; };
  const botones = async (cuando) => {
    const malos = await cel.evaluate(() => {
      const cs = ['t-golpe', 't-acelera', 't-frena', 't-auto', 't-taller', 't-mochila', 't-linterna', 't-girar', 't-pausa', 'mini', 'accion', 'arma', 'estado', 'misiones'].map((id) => [id, document.getElementById(id)]).filter(([, e]) => e.getClientRects().length).map(([id, e]) => [id, e.getBoundingClientRect(), e]);
      const fuera = cs.filter(([, r]) => r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight).map(([i]) => i);
      const tapados = cs.filter(([i]) => /^t-/.test(i)).filter(([, r, e]) => { const q = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !e.contains(q) || Math.min(r.width, r.height) < 44; }).map(([i]) => i);
      const chocan = cs.flatMap(([a, p], i) => cs.slice(i + 1).filter(([b, q]) => { const dos = /^t-|mini/.test(a) && /^t-|mini/.test(b); return dos ? Math.hypot((p.left + p.right - q.left - q.right) / 2, (p.top + p.bottom - q.top - q.bottom) / 2) < (p.width + q.width) / 2 + 3 : p.left < q.right - 1 && q.left < p.right - 1 && p.top < q.bottom - 1 && q.top < p.bottom - 1; }).map(([b]) => `${a}/${b}`));
      return [...fuera, ...tapados, ...chocan];
    });
    ver(`${cuando}: los botones entran y no se tapan`, !malos.length, malos.join(' · '));
  };
  await cel.goto(URL_); await cel.waitForFunction(() => window.juego, null, { timeout: 60000 }); await cel.tap('#solo'); await enPlaza(cel); await hasta(cel, () => juego.foto()?.yo); await quieto(cel);
  ver('lejos de los autos no está el botón', await hasta(cel, () => document.querySelector('#t-auto').hidden));
  await alLado(cel); await hasta(cel, () => !document.querySelector('#t-auto').hidden); await cel.waitForTimeout(700); await botones('celular, para subir'); await foto(cel, '6-celular-subir');
  await apoyar(5, ...(await medio('#t-auto'))); await soltar(5); ver('un toque sube', await hasta(cel, () => juego.manejo.id >= 0)); await cel.waitForTimeout(1200);
  await botones('celular, manejando');
  await apoyar(2, ...(await medio('#t-acelera'))); await cel.waitForTimeout(1500); const c1 = await estado(cel); ver('el pedal acelera', c1.v > 3, c1.v.toFixed(1));
  await apoyar(1, 150, 280); await llevar(1, 190, 280); await cel.waitForTimeout(400); const c2 = await estado(cel); await foto(cel, '7-celular-manejando'); await soltar(1);
  ver('el pulgar izquierdo dobla mientras se acelera', Math.sin(c2.r - c1.r) > 0.05 && c2.v > 3, (c2.r - c1.r).toFixed(2));
  await soltar(2); await apoyar(3, ...(await medio('#t-frena'))); ver('el otro pedal frena y después va para atrás', await hasta(cel, () => juego.manejo.marcha.vel < -0.5, null, 5000)); await soltar(3);
  await hasta(cel, () => juego.manejo.velocidad < 0.3); await cel.setViewportSize({ width: 390, height: 844 }); await cel.waitForTimeout(600); await botones('celular parado, manejando'); await foto(cel, '8-celular-parado');
  await apoyar(5, ...(await medio('#t-auto'))); await soltar(5); ver('un toque baja', await hasta(cel, () => juego.manejo.id < 0));
} catch (e) { ver('la prueba llegó al final', false, e.message); }
for (const [n, p] of [['la computadora', pc], ['el invitado', otro], ['el celular', cel]]) ver(`sin errores en ${n}`, !p.errores.length, p.errores.slice(0, 3).join(' | '));
await Promise.race([nav.close(), new Promise((r) => setTimeout(r, 4000))]);
process.exit(mal ? 1 : 0);
