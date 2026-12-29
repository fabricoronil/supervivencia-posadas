// Juega en el servidor de verdad: una computadora y un celular. Antes: npm run dev en una terminal y npm run servidor en otra.
// Uso: node pruebas/servidor.mjs [carpeta para las fotos]
import { chromium } from 'playwright-core';
import { enPlaza, URL_ } from './nav.mjs';
const D = process.argv[2];
let mal = 0;
const ver = (n, ok, x = '') => { console.log(ok ? '✓' : '✗', n, x); if (!ok) mal++; };
const nav = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=metal', '--ignore-gpu-blocklist', '--enable-gpu'] });
const abrir = async (opciones) => {
  const p = await (await nav.newContext(opciones)).newPage();
  p.setDefaultTimeout(10000);
  p.errores = [];
  p.on('pageerror', (e) => p.errores.push(String(e.stack ?? e).slice(0, 500)));
  await p.goto(URL_, { timeout: 30000 });
  await p.waitForFunction(() => window.juego && !document.querySelector('#cargando'), null, { timeout: 90000 });
  return p;
};
const hasta = async (p, f, x, ms = 10000) => { try { await p.waitForFunction(f, x, { timeout: ms }); return true; } catch { return false; } };
const foto = (p, n) => D && p.screenshot({ path: `${D}/${n}.png` });
const dice = (t) => [...document.querySelectorAll('#charla .lista div')].some((e) => e.textContent === t);
try {
  const a = await abrir({ viewport: { width: 1280, height: 720 } });
  await a.fill('#nombre', 'Fabri');
  ver('el menú dice cuántos hay', await hasta(a, () => /^\d+ conectado/.test(document.querySelector('#servidores-cuantos').textContent)));
  await foto(a, '1-menu');
  await a.click('#servidores-boton');
  ver('sale el servidor principal', await hasta(a, () => /Principal/.test(document.querySelector('#servidores-lista').textContent)));
  await a.fill('#servidores-buscar', 'zzz');
  ver('si no hay ninguno con ese nombre, lo dice', await hasta(a, () => /Ningún/.test(document.querySelector('#servidores-aviso').textContent)));
  await a.fill('#servidores-buscar', 'princ');
  await foto(a, '2-servidores');
  await a.click('#servidores-lista button');
  ver('la primera vez pregunta dónde aparecer', await hasta(a, () => !document.querySelector('#donde').hidden));
  await enPlaza(a);
  ver('entra', await hasta(a, () => juego.foto()?.yo));
  ver('no ofrece abrir una sala', await a.evaluate(() => document.querySelector('#invitar').hidden && document.querySelector('#invitacion').hidden));

  const c = await abrir({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  await c.fill('#nombre', 'Prima');
  await foto(c, '3-menu-celular');
  await c.tap('#servidores-boton');
  ver('en el celular la lista dice que hay uno', await hasta(c, () => /^1 de /.test(document.querySelector('#servidores-lista span')?.textContent ?? '')));
  await foto(c, '4-servidores-celular');
  await c.tap('#servidores-lista button');
  await hasta(c, () => !document.querySelector('#donde').hidden);
  await enPlaza(c);
  await hasta(c, () => juego.foto()?.yo);
  ver('el chat avisa que se conectó', await hasta(a, dice, 'Prima se conectó'));
  ver('los dos ven "2 conectados"', (await Promise.all([a, c].map((p) => hasta(p, () => /2 conectados/.test(document.querySelector('#sala').textContent))))).every(Boolean));

  await a.keyboard.press('Enter');
  ver('Enter abre el chat', await hasta(a, () => document.activeElement?.id === 'charla-texto'));
  const antes = await a.evaluate(() => ({ x: juego.yo.x, z: juego.yo.z }));
  await a.keyboard.type('wasd hola <b>che</b>', { delay: 30 });
  await foto(a, '5-chat-abierto');
  await a.keyboard.press('Enter');
  ver('le llega al otro, tal cual', await hasta(c, dice, 'Fabri: wasd hola <b>che</b>'));
  const luego = await a.evaluate(() => ({ x: juego.yo.x, z: juego.yo.z }));
  ver('escribir no mueve al personaje', Math.hypot(luego.x - antes.x, luego.z - antes.z) < 0.05);
  await c.tap('#t-charla');
  ver('en el celular se abre con el botón', await hasta(c, () => document.activeElement?.id === 'charla-texto'));
  await c.keyboard.type('buenas');
  await foto(c, '6-chat-celular');
  await c.tap('#charla form button');
  ver('y se manda con Enviar', await hasta(a, dice, 'Prima: buenas'));
  await foto(a, '7-jugando');
  await foto(c, '8-jugando-celular');
  await c.setViewportSize({ width: 390, height: 844 });
  await c.waitForTimeout(800);
  await foto(c, '9-celular-parado');

  // volver: aparece donde quedó
  await a.keyboard.down('KeyW');
  await a.waitForTimeout(2500);
  await a.keyboard.up('KeyW');
  await a.waitForTimeout(600);
  const quedo = await a.evaluate(() => ({ x: juego.yo.x, z: juego.yo.z }));
  ver('W sigue caminando después del chat', Math.hypot(quedo.x - luego.x, quedo.z - luego.z) > 0.5);   // para ese lado está el monumento: a un metro ya choca
  await a.reload({ timeout: 30000 });
  ver('avisa que se fue', await hasta(c, dice, 'Fabri se desconectó', 15000));
  await a.waitForFunction(() => window.juego && !document.querySelector('#cargando'), null, { timeout: 90000 });
  await a.click('#servidores-boton');
  await a.click('#servidores-lista button');
  ver('al volver entra directo, sin preguntar', await hasta(a, () => juego.foto()?.yo && document.querySelector('#donde').hidden));
  const volvio = await a.evaluate(() => ({ x: juego.yo.x, z: juego.yo.z }));
  ver('y está donde quedó', Math.hypot(volvio.x - quedo.x, volvio.z - quedo.z) < 1.5, JSON.stringify([quedo, volvio]));

  // jugando solo no hay chat
  await a.keyboard.press('Escape');
  await a.click('#salir');
  await a.click('#solo');
  await enPlaza(a);
  await hasta(a, () => juego.foto()?.yo);
  await a.keyboard.press('Enter');
  ver('jugando solo no hay chat', await a.evaluate(() => getComputedStyle(document.querySelector('#charla')).display === 'none' && document.querySelector('#sala').textContent === ''));
  for (const [n, p] of [['la computadora', a], ['el celular', c]]) ver(`sin errores en ${n}`, !p.errores.length, p.errores.join(' | '));
} catch (e) { ver('la prueba llegó al final', false, e.message); }
await Promise.race([nav.close(), new Promise((r) => setTimeout(r, 4000))]);
process.exit(mal ? 1 : 0);
