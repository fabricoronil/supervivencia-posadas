// Ayudas para probar el juego en un Chrome que no se ve ni suena.
import { chromium } from 'playwright-core';
export const URL_ = process.env.URL_JUEGO ?? 'http://localhost:5870/';
/** Para probar la voz: un micrófono de mentira que hace "bip". Nunca usa el de verdad. */
export const MIC_FALSO = ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'];
export async function abrir(n = 1, w = 1280, h = 720, puntos = 1, args = []) {
  const nav = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=metal', '--ignore-gpu-blocklist', '--enable-gpu', ...args] });
  // sin la animación del comienzo, que si no cada prueba la espera (la suya es entrada.mjs)
  const nuevo = nav.newContext.bind(nav); nav.newContext = (o) => nuevo({ reducedMotion: 'reduce', ...o });
  const ps = []; for (let i = 0; i < n; i++) { const c = await nav.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: puntos }); const p = await c.newPage(); p.errores = []; p.on('pageerror', (e) => p.errores.push(String(e.stack || e.message || JSON.stringify(e)).slice(0, 600))); p.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && /BJS|shader/i.test(m.text()))) p.errores.push(m.text().slice(0, 600)); }); ps.push(p); }
  return { nav, ps };
}
/** Elige la plaza en el mapa de "¿Dónde querés aparecer?", para que la prueba empiece siempre en el mismo lugar. */
export async function enPlaza(p) {
  await p.waitForSelector('#donde:not([hidden])', { timeout: 25000 });
  await p.evaluate(() => {
    const c = document.querySelector('#donde-mapa'), r = c.getBoundingClientRect(), [x, y] = juego.hud.aMapa(juego.lugares.plaza.x, juego.lugares.plaza.z);
    c.dispatchEvent(new MouseEvent('click', { clientX: r.left + (x / c.width) * r.width, clientY: r.top + (y / c.height) * r.height, bubbles: true }));
    document.querySelector('#donde-aca').click();
  });
}
