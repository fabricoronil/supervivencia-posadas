// La animación del comienzo: se ve, termina sola, se saltea y deja jugar.
// Antes hay que tener el juego corriendo (npm run dev). Uso: node pruebas/entrada.mjs [carpeta para las fotos]
import { abrir, URL_ } from './nav.mjs';
const D = process.argv[2];
let mal = 0;
const ver = (n, ok, x = '') => { console.log(ok ? '✓' : '✗', n, x); if (!ok) mal++; };
const { nav } = await abrir(0);
const uno = async (nombre, opciones, saltear) => {
  const p = await (await nav.newContext({ reducedMotion: 'no-preference', ...opciones })).newPage(), errores = [];
  p.on('pageerror', (e) => errores.push(e.message));
  const hasta = async (f, ms = 8000) => { try { await p.waitForFunction(f, null, { timeout: ms }); return true; } catch { return false; } };
  await p.goto(URL_);
  await p.waitForFunction(() => window.juego, null, { timeout: 60000 });
  await p.evaluate(() => { document.querySelector('#donde-menu-azar')?.click(); document.querySelector('#solo').click(); });
  ver(`${nombre}: arranca con la cámara lejos`, await hasta(() => document.querySelector('#entrada.va') && juego.escena.distancia > 40, 25000));
  const hud = () => p.evaluate(() => +getComputedStyle(document.querySelector('#hud')).opacity);
  if (saltear) {
    await p.waitForTimeout(1200);
    await (opciones.hasTouch ? p.touchscreen.tap(300, 200) : p.keyboard.press('KeyW'));
    ver(`${nombre}: se saltea`, await hasta(() => !document.body.classList.contains('en-entrada'), 1500));
  } else {
    for (const [i, ms] of [1500, 1500, 1300, 900].entries()) { await p.waitForTimeout(ms); if (D) await p.screenshot({ path: `${D}/entrada-${i + 1}.png` }); }
    ver(`${nombre}: termina sola`, await hasta(() => !document.body.classList.contains('en-entrada'), 15000));
  }
  await p.waitForTimeout(1500);
  if (D) await p.screenshot({ path: `${D}/entrada-${saltear ? 'salteada' : 'fin'}-${nombre}.png` });
  ver(`${nombre}: queda listo para jugar`, (await hud()) === 1 && await p.evaluate(() => !juego.escena.toma && juego.escena.distancia < 26 && document.querySelector('#entrada').hidden), await p.evaluate(() => juego.escena.distancia.toFixed(1)));
  ver(`${nombre}: sin errores`, !errores.length, errores.join(' | '));
};
try {
  await Promise.all([
    uno('computadora', { viewport: { width: 1280, height: 720 } }, false),
    uno('celular', { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true }, true),
  ]);
} catch (e) { ver('la prueba llegó al final', false, String(e).slice(0, 300)); }
await Promise.race([nav.close(), new Promise((ok) => setTimeout(ok, 4000))]);   // a veces Chrome tarda en cerrarse
process.exit(mal ? 1 : 0);
