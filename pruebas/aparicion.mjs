// Prueba dónde se aparece: nunca sin elegir, al azar o en el mapa, y en otro lado al morir.
// Antes hay que tener el juego corriendo (npm run dev). Uso: node pruebas/aparicion.mjs [carpeta para las fotos]
import { abrir, URL_ } from './nav.mjs';

const D = process.argv[2];
let mal = 0;
const ver = (n, ok, x = '') => { console.log(ok ? '✓' : '✗', n, x); if (!ok) mal++; };
const { nav, ps: [p] } = await abrir(1, 1280, 720);
const foto = (n) => D && p.screenshot({ path: `${D}/${n}.png` });
const empezo = () => p.waitForFunction(() => juego.foto()?.yo && document.querySelector('#menu').hidden, null, { polling: 100 });
const lugar = () => p.evaluate(() => { const j = juego.partida().mundo.jugadores.get(juego.partida().yo); return { x: j.x, z: j.z }; });
const lejos = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const salir = async () => { await p.keyboard.press('Escape'); await p.click('#salir'); };
const tocarMapa = async (l) => {
  const q = await p.evaluate((l) => { const c = document.querySelector('#donde-mapa'), r = c.getBoundingClientRect(), [x, y] = juego.hud.aMapa(l.x, l.z); return { x: r.left + (x / c.width) * r.width, y: r.top + (y / c.height) * r.height }; }, l);
  await p.mouse.click(q.x, q.y);
};
const morir = async () => {
  await p.evaluate(() => { const m = juego.partida().mundo; m.poblar = () => {}; m.zombis.length = 0; Object.assign(m.jugadores.get(juego.partida().yo), { vida: 0.01, sangra: true }); });
  await p.waitForSelector('#muerte:not([hidden])');
  return lugar();
};
p.setDefaultTimeout(20000);
// si quedó una partida guardada, empezar otra pide tocar dos veces
const nueva = async () => { await p.click('#solo'); if (await p.evaluate(() => /borra/.test(document.querySelector('#solo').textContent))) await p.click('#solo'); };
try {
  await p.goto(URL_);
  await p.waitForFunction(() => window.juego && !document.querySelector('#cargando'), null, { timeout: 60000, polling: 200 });
  const mensu = await p.evaluate(() => ({ x: juego.lugares.mensu.x, z: juego.lugares.mensu.z }));
  ver('de entrada no hay nada elegido', await p.locator('#donde-menu [aria-checked=true]').count() === 0);
  await foto('a-menu');
  await nueva();
  ver('Jugar sin elegir pregunta dónde', await p.isVisible('#donde') && await p.evaluate(() => !juego.partida()));
  ver('y no deja seguir sin tocar el mapa', await p.isDisabled('#donde-aca'));
  await foto('b-pregunta');
  await p.click('#donde-cerrar');
  ver('Volver no empieza nada', await p.isVisible('#menu') && await p.evaluate(() => !juego.partida()));
  await p.click('#hospedar');
  ver('crear partida también pregunta', await p.isVisible('#donde'));
  await p.keyboard.press('Escape');

  await p.click('#donde-menu-azar');
  ver('Al azar queda marcado', await p.getAttribute('#donde-menu-azar', 'aria-checked') === 'true');
  await nueva();
  await empezo();
  const uno = await lugar();
  await salir();
  ver('para otra partida se vuelve a elegir', await p.locator('#donde-menu [aria-checked=true]').count() === 0);
  await nueva();
  await p.click('#donde-azar');
  await empezo();
  ver('al azar cambia de lugar', lejos(uno, await lugar()) > 5, `${Math.round(lejos(uno, await lugar()))} m`);
  await salir();

  await p.click('#donde-boton');
  await tocarMapa(mensu);
  await p.click('#donde-aca');
  ver('el menú dice el lugar elegido', /Mensú/.test(await p.textContent('#donde-boton')));
  await p.waitForTimeout(400);
  await foto('c-elegido');
  await nueva();
  await empezo();
  ver('aparece donde eligió', lejos(mensu, await lugar()) < 15);

  let murio = await morir();
  await foto('d-muerte');
  await p.click('#revivir');
  await p.waitForSelector('#muerte', { state: 'hidden' });
  ver('al morir aparece en otro lado', lejos(murio, await lugar()) > 100, `${Math.round(lejos(murio, await lugar()))} m`);
  murio = await morir();
  await p.waitForTimeout(500);
  await p.click('#revivir-otro');
  await tocarMapa(murio);
  ver('el mapa no deja volver donde murió', /moriste/.test(await p.textContent('#donde-aviso')) && await p.isDisabled('#donde-aca'));
  await foto('e-mapa-al-morir');
  await p.click('#donde-azar');
  await p.waitForSelector('#muerte', { state: 'hidden' });
  ver('y al azar desde el mapa, tampoco', lejos(murio, await lugar()) > 100);
  ver('sin errores', !p.errores.length, p.errores.slice(0, 3).join('\n'));
} catch (e) { ver('la prueba llegó al final', false, String(e).split('\n').slice(0, 3).join(' ')); }
await Promise.race([nav.close(), new Promise((r) => setTimeout(r, 4000))]);
process.exit(mal ? 1 : 0);
