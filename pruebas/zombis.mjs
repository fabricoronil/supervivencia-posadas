// Cuántos zombis hay en cada lugar, y el cartel del ruido, en computadora y celular. Uso: node pruebas/zombis.mjs [carpeta para las fotos] [compu|celular]
import { abrir, enPlaza, URL_ } from './nav.mjs';
const D = process.argv[2]; let mal = 0;
const foto = async (p, n) => { if (D) await p.screenshot({ path: `${D}/${n}.png`, timeout: 120000 }); };
const ver = (n, ok, x = '') => { console.log(ok ? '✓' : '✗', n, x); if (!ok) mal++; };
const probar = async (dedos) => {
  const { nav, ps: [p] } = await abrir(1, dedos ? 844 : 1280, dedos ? 390 : 720), que = dedos ? 'celular' : 'compu';
  try {
    if (dedos) await p.addInitScript(() => { const m = window.matchMedia.bind(window); window.matchMedia = (q) => (q === '(pointer: coarse)' ? { ...m(q), matches: true, addEventListener() {} } : m(q)); });
    await p.goto(URL_); await p.waitForFunction(() => window.juego, null, { timeout: 90000 });
    await p.click('#solo'); await enPlaza(p); await p.waitForFunction(() => juego.foto()?.yo, null, { timeout: 20000 });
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
    await p.keyboard.down('w'); await p.waitForTimeout(700); const paso = await nivel();
    await p.keyboard.down('Shift'); await p.waitForTimeout(900); const corre = await nivel(); await foto(p, `3-ruido-corriendo-${que}`);
    await p.keyboard.up('Shift'); await p.keyboard.up('w');
    ver(`${que}: caminar se oye poco y correr más`, paso === 1 && corre === 2, `${paso} y ${corre}`);
    await p.evaluate(() => { const m = juego.partida().mundo, j = m.jugadores.get('anfitrion'); m.ruido(j.x, j.z, 95); }); await p.waitForTimeout(250);
    ver(`${que}: un tiro marca al máximo`, await nivel() === 4); await foto(p, `4-ruido-tiro-${que}`);
    const tapa = await p.evaluate(() => { const r = document.querySelector('#ruido').getBoundingClientRect(); return [...document.querySelectorAll('#hud button, #hud .signo, #reloj, #mini, #arma, #misiones article, #animos')].filter((e) => { const q = e.getBoundingClientRect(); return q.width && q.left < r.right && q.right > r.left && q.top < r.bottom && q.bottom > r.top; }).map((e) => e.id || e.className); });
    ver(`${que}: el cartel no tapa nada`, !tapa.length, tapa.join(' '));
    ver(`${que}: sin errores`, !p.errores.length, p.errores.join('\n'));
  } finally { await nav.close(); }
};
if (process.argv[3] !== 'celular') await probar(false);
if (process.argv[3] !== 'compu') await probar(true);
process.exit(mal ? 1 : 0);
