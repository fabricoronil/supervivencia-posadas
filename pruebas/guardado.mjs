// Guardar y seguir: se juega, se recarga la página y se sigue donde se estaba. Antes: npm run dev. Uso: node pruebas/guardado.mjs [carpeta]
import { abrir, enPlaza, URL_ } from './nav.mjs';
const D = process.argv[2], { nav, ps: [p] } = await abrir(1, 1280, 720);
let mal = 0;
const ver = (n, ok, x = '') => { console.log(ok ? '✓' : '✗', n, x); if (!ok) mal++; };
const hasta = async (f, x, ms = 60000) => { try { await p.waitForFunction(f, x, { timeout: ms }); return true; } catch { return false; } };
const abre = async () => { await p.goto(URL_, { timeout: 90000 }); await hasta(() => window.juego && !document.querySelector('#solo').disabled, null, 120000); };
const estado = () => p.evaluate(() => { const m = juego.partida().mundo, j = m.jugadores.get('anfitrion'); return { x: j.x, z: j.z, vida: Math.round(j.vida), mochila: JSON.stringify(j.mochila), ropa: JSON.stringify(j.ropa), dia: m.dia }; });
try {
  await abre();
  ver('sin nada guardado no aparece el botón', await p.evaluate(() => document.querySelector('#continuar').hidden));
  await p.click('#solo');
  await enPlaza(p);
  await hasta(() => juego.foto()?.yo);
  await p.evaluate(() => { const m = juego.partida().mundo, j = m.jugadores.get('anfitrion'), q = juego.ciudad.libreCerca(30, 20); m.poblar = () => {}; m.zombis.length = 0; Object.assign(j, q, { vida: 64 }); j.mochila.push({ o: 'chipa', n: 3 }); j.ropa = { torso: { o: 'campera', n: 1, uso: 70, c: 0x345c3c } }; m.dia = 4; });
  await p.waitForTimeout(600);
  const antes = await estado();
  await abre();
  ver('al recargar aparece Seguir mi partida', await p.evaluate(() => /día 4/.test(document.querySelector('#continuar').textContent) && !document.querySelector('#continuar').hidden));
  if (D) await p.screenshot({ path: `${D}/guardado-menu.png` });
  await p.click('#solo');
  ver('jugar de nuevo avisa que se borra', await p.evaluate(() => /borra/.test(document.querySelector('#solo').textContent) && document.querySelector('#hud').hidden));
  await p.click('#continuar');
  await hasta(() => juego.foto()?.yo);
  const ahora = await estado();
  ver('se sigue en el mismo lugar', Math.hypot(ahora.x - antes.x, ahora.z - antes.z) < 0.5);
  ver('con la mochila, la ropa y la vida', ahora.mochila === antes.mochila && ahora.ropa === antes.ropa && Math.abs(ahora.vida - antes.vida) < 3 && ahora.dia === 4, JSON.stringify([antes, ahora]));
} catch (e) { ver('la prueba llegó al final', false, e.message); }
ver('sin errores', !p.errores.length, p.errores.slice(0, 3).join(' | '));
await Promise.race([nav.close(), new Promise((r) => setTimeout(r, 4000))]);
process.exit(mal ? 1 : 0);
