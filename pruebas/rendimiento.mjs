// Mide cuánto tarda en cargar y cuánto cuesta cada cuadro, sin el tope de la pantalla.
// Antes hay que tener el juego corriendo. Uso: node pruebas/rendimiento.mjs [carpeta para las fotos] [nivel de gráficos]
import { chromium } from 'playwright-core';
import { enPlaza, URL_ } from './nav.mjs';

const [carpeta, nivel] = process.argv.slice(2);
const nav = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--mute-audio', '--use-angle=metal', '--ignore-gpu-blocklist', '--enable-gpu', '--disable-gpu-vsync', '--disable-frame-rate-limit'],
});
const p = await (await nav.newContext({ viewport: { width: 1440, height: 810 }, deviceScaleFactor: 2 })).newPage();
p.setDefaultTimeout(20000);
const errores = [];
p.on('pageerror', (e) => errores.push(String(e).slice(0, 300)));
p.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && /BJS|shader/i.test(m.text()))) errores.push(m.text().slice(0, 500)); });
await p.addInitScript((n) => {
  if (n) localStorage.setItem('graficos', JSON.stringify({ nivel: n }));
  window.largas = [];
  new PerformanceObserver((l) => { for (const e of l.getEntries()) window.largas.push(Math.round(e.duration)); }).observe({ entryTypes: ['longtask'] });
}, nivel);
process.on('uncaughtException', (e) => { console.log('se cortó:', e.message.split('\n')[0], errores.slice(0, 3)); process.exit(1); });
const t0 = Date.now();
await p.goto(URL_);
await p.waitForFunction(() => window.juego && !document.querySelector('#solo').disabled, null, { timeout: 45000, polling: 200 });
console.log('carga', Date.now() - t0, 'ms · trabas más largas', await p.evaluate(() => window.largas.sort((a, b) => b - a).slice(0, 5).join(' ')));
await p.evaluate(() => document.querySelector('#solo').click()); await enPlaza(p);   // sin tope de cuadros, el clic de verdad no llega a tiempo
await p.waitForFunction(() => juego.foto()?.yo, null, { timeout: 12000, polling: 200 });

const lugares = [['plaza', 0, 0, 45, 13], ['calle', 120, -80, 135, 20], ['costanera', ...await p.evaluate(() => [juego.lugares.mensu.x, juego.lugares.mensu.z]), 60, 24]];
for (const hora of [15.7, 23]) for (const [n, x, z, giro, lejos] of lugares) {
  await p.evaluate(([x, z, giro, lejos, hora]) => {
    const m = juego.partida().mundo, j = m.jugadores.get(juego.partida().yo);
    Object.assign(j, juego.ciudad.libreCerca(x, z), { vida: 100, sed: 100, hambre: 100 });
    m.hora = hora;
    j.vida = 1e6;
    juego.escena.giroMeta = juego.escena.giro = (giro * Math.PI) / 180;
    juego.escena.distanciaMeta = juego.escena.distancia = lejos;
    juego.yo.luz = hora > 20;
  }, [x, z, giro, lejos, hora]);
  await p.waitForTimeout(1800);
  const r = await p.evaluate(() => new Promise((ok) => {
    const { motor, escena } = juego.escena, t = [];
    const gl = motor._gl, llamadas = ['drawElements', 'drawElementsInstanced', 'drawArrays'], sueltas = llamadas.map((k) => gl[k]);
    let antes = performance.now(), desde = 0, dibujos = 0;
    const cpu = [];
    llamadas.forEach((k, i) => { gl[k] = (...q) => { dibujos++; return sueltas[i].apply(gl, q); }; });
    const a = escena.onBeforeRenderObservable.add(() => { desde = performance.now(); });
    const b = escena.onAfterRenderObservable.add(() => {
      const y = performance.now();
      cpu.push(y - desde);
      t.push(y - antes);
      antes = y;
      if (t.length < 120) return;
      escena.onBeforeRenderObservable.remove(a);
      escena.onAfterRenderObservable.remove(b);
      const s = t.slice(1).sort((q, w) => q - w), medio = s[s.length >> 1];
      cpu.sort((q, w) => q - w);
      for (const k of llamadas) delete gl[k];
      ok({ fps: Math.round(1000 / medio), peor1: +s[Math.floor(s.length * 0.99)].toFixed(1), cpu: +cpu[cpu.length >> 1].toFixed(2), dibujos: Math.round(dibujos / t.length), mallas: escena.getActiveMeshes().length, triangulos: Math.round(escena.getActiveIndices() / 3), ancho: motor.getRenderWidth() });
    });
  }));
  console.log(String(hora).padEnd(5), n.padEnd(10), JSON.stringify(r));
  if (!carpeta) continue;
  // sin tope de cuadros la foto no llega nunca: se frena el dibujo un momento
  await p.evaluate(() => { const { motor } = juego.escena; window.bucle = [...motor.activeRenderLoops]; motor.stopRenderLoop(); });
  await p.screenshot({ path: `${carpeta}/${n}-${hora > 20 ? 'noche' : 'dia'}.png` });
  await p.evaluate(() => { for (const f of window.bucle) juego.escena.motor.runRenderLoop(f); });
}
console.log('errores:', errores.slice(0, 4));
await Promise.race([nav.close(), new Promise((r) => setTimeout(r, 4000))]);
process.exit(errores.length ? 1 : 0);
