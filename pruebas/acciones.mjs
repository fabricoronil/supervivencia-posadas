// El cartel de la E y la lista de la T, con teclado y con los dedos. Uso: node pruebas/acciones.mjs [carpeta para las fotos]
import { abrir, enPlaza, URL_ } from './nav.mjs';
const D = process.argv[2], { nav, ps: [p] } = await abrir(1); let mal = 0;
const ver = (n, ok, x = '') => { console.log(ok ? '✓' : '✗', n, x); if (!ok) mal++; };
try {
  await p.goto(URL_); await p.waitForFunction(() => window.juego, null, { timeout: 90000 });
  await p.click('#solo'); await enPlaza(p); await p.waitForFunction(() => juego.foto()?.yo, null, { timeout: 20000 });
  // al lado de una puerta que tenga algo para revisar cerca
  await p.evaluate(() => {
    const m = juego.partida().mundo, j = m.jugadores.get('anfitrion'), c = juego.ciudad;
    const s = c.saqueables.find((s) => c.en(s.x, s.z) & 64 && c.puertasCerca(s.x, s.z, 1.5).length && c.puertasCerca(s.x, s.z, 1.8).every((q) => c.seVe(s.x, s.z, q.x, q.z)));
    m.zombis.length = 0; m.poblar = () => {}; m.llevar(j, s.x, s.z);
  });
  await p.waitForTimeout(1500);
  const n = await p.evaluate(() => juego.acciones.lista.length);
  ver('hay más de una cosa para hacer', n > 1, await p.evaluate(() => juego.acciones.lista.map((a) => a.texto).join(' · ')));
  ver('el cartel muestra la primera', (await p.textContent('#accion')).includes(await p.evaluate(() => juego.acciones.principal.texto)));
  await p.keyboard.press('t'); await p.waitForTimeout(150);
  ver('la T abre la lista', await p.locator('#acciones button').count() === n); if (D) await p.screenshot({ path: `${D}/acciones.png` });
  const cual = await p.evaluate(() => juego.acciones.lista.findIndex((a) => a.id.startsWith('revisar')));
  await p.keyboard.press(String(cual + 1)); await p.waitForTimeout(400);
  ver('el número elige', await p.evaluate(() => !!juego.foto().yo.saqueo || !!juego.foto().yo.abierto) && await p.locator('#acciones').isHidden());
  ver('sin errores', !p.errores.length, p.errores.join('\n'));
} finally { await nav.close(); }
process.exit(mal ? 1 : 0);
