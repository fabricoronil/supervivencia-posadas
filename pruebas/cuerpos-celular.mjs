// En el celular: el cartel de la agonía no tapa los controles, y a un compañero caído se lo levanta tocando.
// Uso: node pruebas/cuerpos-celular.mjs [carpeta para las fotos]
import { abrir, enPlaza, URL_ } from './nav.mjs';
const D = process.argv[2], { nav } = await abrir(0); let mal = 0;
const ver = (n, ok, x = '') => { console.log(ok ? '✓' : '✗', n, x); if (!ok) mal++; };
const p = await (await nav.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })).newPage(), errores = [];
p.setDefaultNavigationTimeout(90000); p.setDefaultTimeout(60000); p.on('pageerror', (e) => errores.push(String(e.stack || e)));
const foto = (n) => (D ? p.screenshot({ path: `${D}/${n}.png` }) : 0), espera = (ms) => p.waitForTimeout(ms), hasta = (f) => p.waitForFunction(f, null, { timeout: 25000 }).then(() => true, () => false);
const chocan = () => p.evaluate(() => {
  const r = (e) => e.getBoundingClientRect(), c = r(document.querySelector('#agonia'));
  return [...document.querySelectorAll('#hud button, #palanca, #estado, #mini, #animos > div')].filter((e) => !e.closest('#agonia') && e.checkVisibility()).filter((e) => { const q = r(e); return q.width && q.left < c.right && q.right > c.left && q.top < c.bottom && q.bottom > c.top; }).map((e) => e.id || e.className);
});
try {
  await p.goto(URL_); await p.waitForFunction(() => window.juego, null, { timeout: 90000 });
  await p.tap('#solo'); await enPlaza(p); await p.waitForFunction(() => juego.foto()?.yo);
  await p.evaluate(() => {
    const m = juego.partida().mundo, j = m.jugadores.get(juego.partida().yo); m.poblar = () => {}; m.zombis.length = 0; m.hora = 12;
    const b = m.sumar('b', 'Prima', 1), q = juego.ciudad.libreCerca(j.x + 1.3, j.z + 0.3); b.x = q.x; b.z = q.z; b.r = 1.57; b.sangra = true; b.vida = 15; window.prima = b; window.yoJ = j;
  });
  await espera(3000); await foto('20-celular-companera-herida');
  await p.evaluate(() => { prima.vida = -1; });
  ver('ofrece ayudar, antes que nada', await hasta(() => juego.acciones.principal?.texto === 'Ayudar a Prima')); await espera(1500); await foto('21-celular-ayudar');
  await p.tap('#accion'); ver('la levanta', await hasta(() => prima.agonia === undefined && prima.vida > 5)); await espera(1500); await foto('22-celular-la-levante');
  await p.evaluate(() => { yoJ.mochila = [{ o: 'venda', n: 1 }]; yoJ.vida = -1; });
  ver('caigo yo', await hasta(() => !document.querySelector('#agonia').hidden)); await espera(2000); await foto('23-celular-agonia');
  ver('el cartel no pisa ningún control', !(await chocan()).length, (await chocan()).join());
  const b = await p.locator('#agonia button').boundingBox(); ver('el botón se puede tocar', b.height >= 44 && b.width >= 44, `${b.width.toFixed()}×${b.height.toFixed()}`);
  await p.tap('#agonia button'); await espera(600); await foto('24-celular-vendandose'); ver('me vendo', await hasta(() => yoJ.agonia === undefined && yoJ.vida > 5));
  await p.setViewportSize({ width: 390, height: 844 }); await p.evaluate(() => { yoJ.mochila = [{ o: 'venda', n: 1 }]; yoJ.vida = -1; }); await hasta(() => !document.querySelector('#agonia').hidden); await espera(1500); await foto('25-celular-parado');
  ver('parado tampoco pisa nada', !(await chocan()).length, (await chocan()).join());
  ver('sin errores', !errores.length, errores.slice(0, 3).join('\n'));
} catch (e) { ver('llegó al final', false, e.stack); await foto('99-fallo-celular'); } finally { await nav.close(); }
process.exit(mal ? 1 : 0);
