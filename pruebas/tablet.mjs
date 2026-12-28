// El juego en tablet, acostada y parada: nada tapado, afuera de la pantalla ni chico para el dedo.
// node pruebas/tablet.mjs [carpeta de fotos]
import { abrir, URL_ } from './nav.mjs';

const carpeta = process.argv[2];
const TAMANIOS = [[1180, 820], [820, 1180], [1024, 768], [768, 1024], [1280, 800], [600, 960]];
const { nav } = await abrir(0);
const c = await nav.newContext({ viewport: { width: 1180, height: 820 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const p = await c.newPage(), errores = [];
let mal = 0;
p.on('pageerror', (e) => errores.push(String(e.message).slice(0, 300)));
const ver = (que, bien, dato = '') => {
  if (!bien) mal++;
  console.log(bien ? '✓' : '✗', que, dato);
};
const hasta = (f, dato = null, ms = 15000) => p.waitForFunction(f, dato, { timeout: ms }).then(() => true, () => false);
const foto = (n) => carpeta && p.screenshot({ path: `${carpeta}/${n}.png` });
const BOTONES = ['t-golpe', 't-empujar', 't-mochila', 't-linterna', 't-girar', 't-pausa', 't-auto', 't-taller', 't-acelera', 't-frena', 'silencio', 'mini', 'accion', 'q-comer', 'q-tomar', 'q-curar', 'q-arma'];
const CARTELES = ['estado', 'arma', 'misiones', 'reloj', 'rapido'];

/** Lo que se toca entra, mide 44 o más y no lo tapa nada; y ningún cartel pisa a otro. */
const enJuego = () => p.evaluate(([botones, carteles]) => {
  const caja = (id) => {
    const e = document.getElementById(id);
    return e?.getClientRects().length ? [id, e.getBoundingClientRect(), e] : null;
  };
  const bs = botones.map(caja).filter(Boolean), todos = [...bs, ...carteles.map(caja).filter(Boolean)];
  const redondo = ([id, r]) => /^t-|mini|silencio/.test(id) && Math.abs(r.width - r.height) < 2;
  const fuera = todos.filter(([, r]) => r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight).map(([id]) => `${id} afuera`);
  const chicos = bs.filter(([, r]) => Math.min(r.width, r.height) < 44).map(([id]) => `${id} chico`);
  const tapados = bs.filter(([, r, e]) => !e.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2))).map(([id]) => `${id} tapado`);
  const chocan = todos.flatMap((a, i) => todos.slice(i + 1).filter((b) => {
    const [, q] = a, [, r] = b;
    if (a[2].contains(b[2]) || b[2].contains(a[2])) return false;
    if (redondo(a) && redondo(b)) return Math.hypot((q.left + q.right - r.left - r.right) / 2, (q.top + q.bottom - r.top - r.bottom) / 2) < (q.width + r.width) / 2;
    return q.left < r.right - 1 && r.left < q.right - 1 && q.top < r.bottom - 1 && r.top < q.bottom - 1;
  }).map((b) => `${a[0]}/${b[0]}`));
  return [...fuera, ...chicos, ...tapados, ...chocan];
}, [BOTONES, CARTELES]);

/** Un panel abierto entra entero, no se pasa de ancho y sus botones son para el dedo. */
const panel = (s) => p.evaluate((s) => {
  const e = document.querySelector(s), r = e.getBoundingClientRect(), malos = [];
  if (!r.width) return ['no se ve'];
  if (r.left < 0 || r.top < 0 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) malos.push(`afuera ${Math.round(r.left)},${Math.round(r.top)} ${Math.round(r.width)}x${Math.round(r.height)}`);
  if (e.scrollWidth > e.clientWidth + 1) malos.push('se pasa de ancho');
  for (const b of e.querySelectorAll('button')) {
    const q = b.getBoundingClientRect();
    if (q.width && Math.min(q.width, q.height) < 43.5) malos.push(`chico: ${b.id || b.textContent.slice(0, 20)} ${Math.round(q.width)}x${Math.round(q.height)}`);
  }
  return malos;
}, s);
const enCada = async (nombre, revisar) => {
  for (const [w, h] of TAMANIOS) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(450);
    const malos = await revisar();
    ver(`${nombre} en ${w} × ${h}`, !malos.length, malos.join(' · '));
    await foto(`${nombre.replaceAll(' ', '-')}-${w}x${h}`);
  }
};

try {
  await p.goto(URL_, { timeout: 60000 });
  await p.waitForFunction(() => window.juego, null, { timeout: 60000 });
  ver('arranca con los controles táctiles', await p.evaluate(() => document.body.classList.contains('tactil')));
  await enCada('menu', () => panel('#menu'));
  await p.tap('#donde-boton');
  await enCada('donde aparecer', () => panel('#donde'));
  await p.tap('#donde-plaza');
  await p.tap('#solo');
  await hasta(() => juego.foto()?.yo);
  await p.evaluate(() => {
    const m = juego.partida().mundo, j = m.jugadores.get(juego.partida().yo);
    m.poblar = () => {};
    m.zombis.length = 0;
    m.hora = 13;
    j.mochila = [{ o: 'bate', n: 1, v: 40 }, { o: 'chipa', n: 3 }, { o: 'agua', n: 2 }, { o: 'venda', n: 2 }];
    window.m = m;
    window.j = j;
  });
  await p.waitForTimeout(600);
  await enCada('jugando', enJuego);
  // la palanca y el golpe andan con los dedos
  const antes = await p.evaluate(() => ({ ...juego.yo })), cdp = await c.newCDPSession(p);
  const palanca = await p.locator('#t-palanca').boundingBox(), x = palanca.x + palanca.width / 2, y = palanca.y + palanca.height / 2;
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ id: 1, x, y }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ id: 1, x, y: y - 40 }] });
  ver('camina con el pulgar', await hasta((q) => Math.hypot(juego.yo.x - q.x, juego.yo.z - q.z) > 1, antes));
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await p.tap('#t-mochila');
  await p.waitForTimeout(500);
  for (const [i, n] of ['mochila', 'salud', 'habilidades', 'fabricar'].entries()) {
    await p.tap(`#pestanias button:nth-child(${i + 1})`);
    await enCada(n, () => panel('#bolsillos'));
  }
  await p.tap('#t-cerrar');
  await p.tap('#mini');
  await p.waitForTimeout(500);
  await enCada('mapa', () => panel('#mapa'));
  await p.tap('#t-cerrar-mapa');
  // un auto cerrado
  const id = await p.evaluate(() => {
    const a = juego.ciudad.autos.map((a, i) => ({ ...a, i })).filter((a) => m.auto(a.i).cerrado).sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z))[0];
    const q = juego.ciudad.libreCerca(a.x, a.z);
    j.x = juego.yo.x = q.x;
    j.z = juego.yo.z = q.z;
    return a.i;
  });
  await hasta(() => juego.manejo.cerca >= 0);
  await p.waitForTimeout(500);
  await enCada('al lado de un auto', enJuego);
  await p.tap('#t-taller');
  await p.waitForTimeout(600);
  await enCada('panel del auto', () => panel('#taller'));
  await p.evaluate(() => {
    const a = m.auto(juego.manejo.cerca);
    a.cerrado = false;
    a.puente = true;
    a.nafta = 60;
  });
  await p.locator('#taller header button').tap();
  await p.waitForTimeout(500);
  await p.tap('#t-auto');
  ver('sube al auto con un toque', await hasta(() => juego.manejo.id >= 0), id);
  await enCada('manejando', enJuego);
  await p.tap('#t-auto');
  await hasta(() => juego.manejo.id < 0);
  await p.tap('#t-pausa');
  await p.waitForTimeout(400);
  await enCada('pausa', () => panel('#pausa'));
} catch (e) {
  ver('la prueba llegó al final', false, String(e.message).slice(0, 400));
  await Promise.resolve(foto('error')).catch(() => {});
}
ver('sin errores', !errores.length, errores.join(' · '));
await nav.close();
process.exit(mal ? 1 : 0);
