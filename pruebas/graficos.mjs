// Prueba la pantalla de carga y el panel de gráficos, en computadora y celular.
// Antes hay que tener el juego corriendo (npm run dev). Uso: node pruebas/graficos.mjs [carpeta para las fotos]
import { abrir, enPlaza, URL_ } from './nav.mjs';

const D = process.argv[2];
let mal = 0;
const ver = (n, ok, x = '') => { console.log(ok ? '✓' : '✗', n, x); if (!ok) mal++; };
const { nav, ps: [p] } = await abrir(1, 1280, 720);
const foto = (n) => D && p.screenshot({ path: `${D}/${n}.png` });
p.setDefaultTimeout(20000);
try {
  await p.addInitScript(() => {
    window.pasos = [];
    addEventListener('DOMContentLoaded', () => {
      const c = document.querySelector('#cargando'), que = document.querySelector('#cargando-que');
      new MutationObserver(() => {
        const n = +c.style.getPropertyValue('--va'), t = que.textContent;
        if (window.pasos.at(-1)?.[1] !== t || window.pasos.at(-1)[0] !== n) window.pasos.push([n, t]);
      }).observe(c, { attributes: true, childList: true, subtree: true, characterData: true });
    });
  });
  await p.goto(URL_, { waitUntil: 'domcontentloaded', timeout: 40000 });
  ver('la pantalla de carga aparece de entrada', await p.isVisible('#cargando'));
  ver('mientras carga no se puede iniciar', await p.evaluate(() => document.querySelector('#solo').disabled));
  await p.waitForFunction(() => window.juego && !document.querySelector('#cargando'), null, { timeout: 60000, polling: 200 });
  const pasos = await p.evaluate(() => window.pasos), va = pasos.map((q) => q[0]);
  ver('la barra avanza y nunca vuelve atrás', va.every((v, i) => !i || v >= va[i - 1]) && va.at(-1) === 1, `${new Set(va).size} pasos`);
  ver('cuenta qué está cargando', new Set(pasos.map((q) => q[1])).size >= 4);
  ver('al terminar se puede jugar', await p.isEnabled('#solo'));
  ver('la primera vez elige un nivel solo', await p.evaluate(() => !!JSON.parse(localStorage.getItem('graficos')).medido));

  await p.click('#graficos-menu'); await foto('panel-menu');
  const boton = (grupo, texto) => p.locator(`[role=radiogroup][aria-label="${grupo}"] button`, { hasText: new RegExp(`^${texto}$`) });
  for (const n of ['Bajo', 'Medio', 'Alto', 'Ultra']) {
    await boton('Nivel de gráficos', n).click();
    await p.waitForTimeout(700);
    ver(`nivel ${n}`, await boton('Nivel de gráficos', n).getAttribute('aria-checked') === 'true');
  }
  const ancho = () => p.evaluate(() => juego.escena.motor.getRenderWidth());
  await boton('Definición', 'Baja').click(); const poco = await ancho();
  await boton('Definición', 'Media').click(); const mas = await ancho();
  ver('la definición cambia de verdad', mas >= poco, `${poco} → ${mas}`);
  ver('tocar un ajuste no deja marcado ningún nivel', await p.locator('#graficos-nivel [aria-checked=true]').count() === 0);
  await boton('Mostrar FPS', 'Sí').click(); await p.waitForTimeout(900);
  ver('se ven los FPS', /^\d+ FPS$/.test(await p.textContent('#fps')) && await p.isVisible('#fps'), await p.textContent('#fps'));
  await p.keyboard.press('Escape'); ver('Escape cierra el panel', await p.isHidden('#graficos'));

  await p.click('#solo'); await enPlaza(p); await p.waitForFunction(() => juego.foto()?.yo, null, { polling: 100 });
  await p.keyboard.press('KeyP'); ver('la P abre el panel jugando', await p.isVisible('#graficos')); await foto('panel-jugando');
  await p.keyboard.press('KeyP'); ver('y lo cierra', await p.isHidden('#graficos'));
  await p.keyboard.press('Escape'); await p.click('#graficos-pausa'); ver('también está en la pausa', await p.isVisible('#graficos'));
  for (const [w, h] of [[844, 390], [667, 375], [390, 844]]) {
    await p.setViewportSize({ width: w, height: h }); await p.evaluate(() => document.documentElement.classList.add('tactil')); await p.waitForTimeout(400);
    const chicos = await p.evaluate(() => [...document.querySelectorAll('#graficos button')].filter((b) => b.getBoundingClientRect().height < 43.5 || b.scrollWidth > b.clientWidth + 1).map((b) => b.textContent));
    ver(`en ${w} × ${h} entran todos los botones`, !chicos.length, chicos.join()); await foto(`panel-${w}`);
  }
  ver('sin errores', !p.errores.length, p.errores.slice(0, 3).join('\n'));
} catch (e) { ver('la prueba llegó al final', false, String(e).split('\n')[0]); }
await Promise.race([nav.close(), new Promise((r) => setTimeout(r, 4000))]);
process.exit(mal ? 1 : 0);
