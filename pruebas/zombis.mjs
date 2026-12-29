// Cuántos zombis hay en cada lugar, y el cartel del ruido, en computadora y celular. Uso: node pruebas/zombis.mjs [carpeta para las fotos] [compu|celular]
import { abrir, enPlaza, URL_ } from './nav.mjs';
const D = process.argv[2]; let mal = 0;
const foto = async (p, n) => { if (D) await p.screenshot({ path: `${D}/${n}.png`, timeout: 120000 }); };
const ver = (n, ok, x = '') => { console.log(ok ? '✓' : '✗', n, x); if (!ok) mal++; };
const probar = async (dedos) => {
  const { nav, ps: [pc] } = await abrir(1, 1280, 720), que = dedos ? 'celular' : 'compu';
  const p = dedos ? await (await nav.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true })).newPage() : pc;
  if (dedos) { p.errores = []; p.on('pageerror', (e) => p.errores.push(String(e.stack || e))); }
  p.setDefaultTimeout(150000);
  try {
    await p.goto(URL_, { timeout: 150000 }); await p.waitForFunction(() => window.juego, null, { timeout: 150000 });
    await p.evaluate(() => document.querySelector('#solo').click()); await enPlaza(p); await p.waitForFunction(() => juego.foto()?.yo, null, { timeout: 20000 });
    const ir = async (x, z) => {
      await p.evaluate(([x, z]) => { const m = juego.partida().mundo, j = m.jugadores.get('anfitrion'), q = juego.ciudad.libreCerca(x, z); m.dia = 2; m.hora = 12; j.vida = 100; m.percibe = () => false; m.zombis.length = 0; m.llevar(j, q.x, q.z); for (let i = 0; i < 300; i++) m.poblar(0.4); }, [x, z]);
      await p.waitForTimeout(1200);
      return p.evaluate(() => juego.foto().zombis.length);
    };
    const nivel = () => p.evaluate(() => Number(document.querySelector('#ruido').dataset.n));
    const centro = await ir(-50, -100); await foto(p, `1-centro-${que}`);
    const costa = await ir(643, 696); await foto(p, `2-costanera-${que}`);
    ver(`${que}: el centro lleno y la Costanera casi vacía`, centro > costa * 3 && centro > 18, `${centro} y ${costa}`);
    ver(`${que}: quieto no hace ruido`, await nivel() === 0);
    // en el celular, con el pulgar izquierdo (si se toca una tecla se van los controles táctiles)
    const cdp = dedos && await p.context().newCDPSession(p), dedo = (type, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: y ? [{ id: 1, x: 200, y }] : [] });
    if (dedos) { await dedo('touchStart', 240); await dedo('touchMove', 215); } else await p.keyboard.down('w');
    await p.waitForTimeout(900); const paso = await nivel();
    if (dedos) await dedo('touchMove', 120); else await p.keyboard.down('Shift');
    await p.waitForTimeout(900); const corre = await nivel(); await foto(p, `3-ruido-corriendo-${que}`);
    if (dedos) await dedo('touchEnd'); else { await p.keyboard.up('Shift'); await p.keyboard.up('w'); }
    ver(`${que}: caminar se oye poco y correr más`, paso === 1 && corre === 2, `${paso} y ${corre}`);
    await p.evaluate(() => { const m = juego.partida().mundo, j = m.jugadores.get('anfitrion'); m.poblar = () => {}; m.paso = () => {}; m.ruido(j.x, j.z, 95); });
    ver(`${que}: un tiro marca al máximo`, await p.waitForFunction(() => document.querySelector('#ruido').dataset.n === '4', null, { timeout: 15000 }).then(() => true, () => false)); await foto(p, `4-ruido-tiro-${que}`);
    const tapan = () => p.evaluate(() => { const r = document.querySelector('#ruido').getBoundingClientRect(); return [...document.querySelectorAll('button, #estado, #reloj, #mini, #arma, #misiones, #animos')].filter((e) => { const q = e.getBoundingClientRect(); return q.width && q.left < r.right && q.right > r.left && q.top < r.bottom && q.bottom > r.top; }).map((e) => e.id || e.className); });
    const tapa = await tapan();
    ver(`${que}: el cartel no tapa nada`, !tapa.length, tapa.join(' '));
    if (!dedos) for (const w of [1100, 844]) {
      await p.setViewportSize({ width: w, height: 390 }); await p.waitForTimeout(500);
      const pisa = await tapan(); ver(`compu: en una ventana de ${w} tampoco`, !pisa.length, pisa.join(' '));
    } else ver('celular: con los controles táctiles', await p.evaluate(() => document.body.classList.contains('tactil')));
    ver(`${que}: sin errores`, !p.errores.length, p.errores.join('\n'));
  } finally { await nav.close(); }
};
if (process.argv[3] !== 'celular') await probar(false);
if (process.argv[3] !== 'compu') await probar(true);
process.exit(mal ? 1 : 0);
