// Prueba la pantalla completa: ponerla en la carga, sacarla en los ajustes, y que Escape siga abriendo la pausa.
// Antes hay que tener el juego corriendo (npm run dev). Uso: node pruebas/pantalla.mjs [carpeta para las fotos]
import { abrir, enPlaza, URL_ } from './nav.mjs';

const D = process.argv[2];
let mal = 0;
const ver = (n, ok, x = '') => { console.log(ok ? '✓' : '✗', n, x); if (!ok) mal++; };
const { nav, ps: [p] } = await abrir(1, 1280, 720);
const foto = (n) => D && p.screenshot({ path: `${D}/${n}.png` });
const queda = async (si) => { try { await p.waitForFunction((si) => !!document.fullscreenElement === si, si, { timeout: 5000 }); await p.waitForTimeout(150); return true; } catch { return false; } };
p.setDefaultTimeout(20000);
try {
  await p.goto(URL_, { waitUntil: 'domcontentloaded', timeout: 40000 });
  await p.waitForFunction(() => document.querySelector('#pantalla-boton svg'));
  await foto('1-carga');
  await p.click('#pantalla-boton');
  ver('se pone tocando el botón', await queda(true));
  ver('y fue durante la carga', await p.evaluate(() => !!document.querySelector('#cargando')));
  await p.waitForFunction(() => window.juego && !document.querySelector('#cargando'), null, { timeout: 60000, polling: 200 });
  ver('sigue puesta al terminar de cargar', await queda(true));
  await foto('2-menu');
  await p.click('#graficos-menu');
  ver('el botón no tapa el de cerrar los gráficos', await p.isHidden('#pantalla-boton'));
  await foto('3-graficos');
  const elegir = (t) => p.locator('[role=radiogroup][aria-label="Pantalla completa"] button', { hasText: t });
  await elegir('No').click();
  ver('se saca desde Gráficos', await queda(false) && await elegir('No').getAttribute('aria-checked') === 'true');
  await elegir('Sí').click();
  ver('y se vuelve a poner', await queda(true));
  await p.click('#graficos-cerrar');

  await p.click('#solo'); await enPlaza(p);
  await p.waitForFunction(() => juego.foto()?.yo, null, { polling: 100 });
  ver('jugando, el botón de la esquina deja lugar al reloj', await p.isHidden('#pantalla-boton'));
  await foto('4-jugando');
  await p.click('#pantalla-barra');
  ver('se saca desde la barra', await queda(false));
  await p.keyboard.press('Space');
  await p.waitForTimeout(400);
  ver('la barra espaciadora no la vuelve a poner', await queda(false));
  await p.click('#pantalla-barra');
  ver('se pone desde la barra', await queda(true));
  await p.keyboard.press('Escape');
  ver('Escape abre la pausa y no la saca', await p.isVisible('#pausa') && await queda(true));
  ver('la pausa dice cómo está', await p.textContent('#pantalla-pausa') === 'Pantalla completa: sí');
  await foto('5-pausa');
  await p.click('#pantalla-pausa');
  ver('se saca desde la pausa', await queda(false) && await p.textContent('#pantalla-pausa') === 'Pantalla completa: no');
  await p.click('#salir');
  for (const [w, h] of [[844, 390], [667, 375], [390, 844]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.evaluate(() => document.body.classList.add('tactil'));
    await p.waitForTimeout(400);
    const tapa = await p.evaluate(() => {
      const r = document.querySelector('#pantalla-boton').getBoundingClientRect();
      return [...document.querySelectorAll('#menu :is(button, input, h1)')].filter((e) => { const t = document.createRange(); t.selectNodeContents(e.tagName === 'H1' ? e.firstChild : e); const q = (e.tagName === 'H1' ? t : e).getBoundingClientRect(); return q.width && q.right > r.left && q.left < r.right && q.bottom > r.top && q.top < r.bottom; }).map((e) => e.id || e.tagName);
    });
    ver(`en ${w} × ${h} no tapa nada del menú`, !tapa.length, tapa.join());
    await foto(`6-menu-${w}`);
  }
  ver('sin errores', !p.errores.length, p.errores.slice(0, 3).join('\n'));
} catch (e) { ver('la prueba llegó al final', false, String(e).split('\n')[0]); }
await Promise.race([nav.close(), new Promise((r) => setTimeout(r, 4000))]);
process.exit(mal ? 1 : 0);
