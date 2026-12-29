// Pistola, escopeta, comisaría y hacha, jugando de verdad. Uso: node pruebas/armas.mjs pc|comisaria|dedos [carpeta para las fotos]
import { abrir, enPlaza, URL_ } from './nav.mjs';
const [, , modo = 'pc', D] = process.argv, { nav, ps } = await abrir(modo === 'dedos' ? 0 : 1);
let mal = 0;
const ver = (n, ok, x = '') => { console.log(ok ? '✓' : '✗', n, x); if (!ok) mal++; };
let p = ps[0];
if (modo === 'dedos') {
  p = await (await nav.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })).newPage();
  p.errores = [];
  p.on('pageerror', (e) => p.errores.push(String(e.stack || e.message)));
}
const foto = async (n) => { if (D) await p.screenshot({ path: `${D}/${n}.png` }); };
/** El fogonazo dura menos que sacar una foto: se lo deja prendido hasta sacarla. */
const fogonazo = async (n) => {
  const f = 'juego.vistas.armas.disparos.fogonazos';
  ver('hay fogonazo', await p.evaluate(`(() => { const l = ${f}, q = l[(juego.vistas.armas.disparos.f + l.length - 1) % l.length]; q.t = 1e9; for (const m of [q.boca, q.piso, q.estela]) m.setEnabled(true); return q.boca.isEnabled(); })()`));
  await p.waitForTimeout(150);
  await foto(n);
  await p.evaluate(`${f}.forEach((q) => (q.t = 0.001))`);
};
/** Con pocos cuadros por segundo el tiempo del juego no es el del reloj: se espera a que pase algo. */
const hasta = (f, x, ms = 30000) => p.waitForFunction(f, x, { timeout: ms }).then(() => true, () => false);
/** Lleva al jugador con esa mochila (lo primero, en la mano), sin zombis. */
const poner = (x, z, mochila, hora = 12) => p.evaluate(([x, z, mochila, hora]) => {
  const m = juego.partida().mundo, j = m.jugadores.get('anfitrion');
  m.poblar = () => {};
  m.zombis.length = 0;
  m.hora = hora;
  Object.assign(j, { mochila, arma: 0, vida: 100, aguante: 100, gracia: 1e6, hambre: 100, sed: 100, sueno: 100 });
  m.llevar(j, x, z);
}, [x, z, mochila, hora]);
const pone = (d, lado) => p.evaluate(([d, lado]) => {
  const m = juego.partida().mundo, j = m.jugadores.get('anfitrion'), z = m.crearZombi(j.x + Math.sin(lado) * d, j.z + Math.cos(lado) * d);
  Object.assign(z, { vel: 0, pausa: 999, corre: false });
  return z.id;
}, [d, lado]);
const mochila = () => p.evaluate(() => juego.foto().yo.mochila);
const despejado = await (async () => {
  await p.goto(URL_);
  await p.waitForFunction(() => window.juego, null, { timeout: 90000 });
  if (modo === 'dedos') await p.tap('#solo'); else await p.click('#solo');
  await enPlaza(p);
  await p.waitForFunction(() => juego.foto()?.yo, null, { timeout: 20000 });
  return p.evaluate(() => {
    const c = juego.ciudad, q = juego.lugares.plaza;
    for (let r = 0; r < 120; r += 3) for (let k = 0; k < 16; k++) {
      const x = q.x + Math.cos(k * 0.393) * r, z = q.z + Math.sin(k * 0.393) * r;
      if ([0, 1, 2, 3, 4, 5, 6, 7].every((a) => [0, 2, 4, 6, 8].every((d) => c.entra(x + Math.cos(a * 0.785) * d, z + Math.sin(a * 0.785) * d, 0.5)))) return { x, z };
    }
  });
})();
/** Un árbol de la calle con lugar alrededor. */
const arbol = () => p.evaluate(() => {
  const c = juego.ciudad, q = juego.lugares.plaza;
  let mejor = null, d = 1e9;
  c.adornos.forEach((a, id) => {
    const l = Math.hypot(a.x - q.x, a.z - q.z);
    if (a.t === 'arbol' && l < d && [0, 1, 2, 3, 4, 5, 6, 7].every((k) => [1.3, 3, 5, 7].every((e) => c.entra(a.x + Math.cos(k * 0.785) * e, a.z + Math.sin(k * 0.785) * e, 0.4)))) { mejor = { id, x: a.x, z: a.z }; d = l; }
  });
  return mejor;
});
const PISTOLA = [{ o: 'pistola', n: 1, uso: 100, b: 3 }, { o: 'cargador', n: 1, b: 15 }, { o: 'balas', n: 12 }];
/** Dónde queda en la pantalla un punto del mundo relativo al jugador: se busca moviendo el mouse alrededor. */
const mirar = (r) => p.evaluate((r) => { const g = juego.escena.giro, a = r - g; return { x: innerWidth / 2 + Math.sin(a) * 200, y: innerHeight / 2 - Math.cos(a) * 140 }; }, r);
try {
  if (modo === 'pc') {
    await poner(despejado.x, despejado.z, PISTOLA, 20.5);
    await p.waitForTimeout(1500);
    const lado = await p.evaluate(() => juego.escena.giro + 1);
    const id = await pone(5, lado), m = await mirar(lado);
    await p.mouse.move(m.x, m.y);
    await p.waitForTimeout(700);
    ver('la mano muestra las balas', /3 \| 27/.test(await p.textContent('#arma')), await p.textContent('#arma'));
    await foto('01-pistola-en-la-mano');
    await p.mouse.down();
    ver('dispara', await hasta(() => juego.foto().yo.mochila[0].b < 3));
    await fogonazo('02-tiro-de-noche');
    await hasta(() => juego.foto().yo.mochila[0].b === 0);
    await p.waitForTimeout(500);
    await p.mouse.up();
    ver('gasta el cargador y nada más', (await mochila())[0].b === 0);
    console.log('  zombi:', await p.evaluate((id) => juego.partida().mundo.zombis.find((z) => z.id === id)?.estado, id));
    await p.keyboard.press('h');
    ver('H recarga y se ve la barra', await hasta(() => !document.querySelector('#labor').hidden));
    await p.waitForTimeout(500);
    await foto('03-recargando');
    ver('queda con 15', await hasta(() => juego.foto().yo.mochila[0].b === 15));
    await p.keyboard.press('i');
    await p.waitForTimeout(500);
    await foto('04-mochila');
    await p.keyboard.press('i');
    await poner(despejado.x, despejado.z, [{ o: 'escopeta', n: 1, uso: 100, b: 5 }, { o: 'cartuchos', n: 6 }], 13);
    await p.waitForTimeout(900);
    for (const k of [-0.15, 0.15]) await pone(3.5, lado + k);
    await p.waitForTimeout(400);
    await foto('05-escopeta-de-dia');
    await p.mouse.down();
    await hasta(() => juego.foto().yo.mochila[0].b < 5);
    await fogonazo('06-escopetazo');
    await p.mouse.up();
    // el hacha
    const a = await arbol();
    await poner(a.x + 0.9, a.z - 0.9, [{ o: 'hacha', n: 1, uso: 110 }, { o: 'serrucho', n: 1 }], 13);
    await p.waitForTimeout(1200);
    ver('al lado del árbol ofrece talar', await hasta(() => juego.acciones.lista.some((q) => q.texto.startsWith('Talar'))), await p.evaluate(() => juego.acciones.lista.map((q) => q.texto).join(' · ')));
    await foto('07-arbol-en-pie');
    await p.keyboard.press('e');
    ver('se ve cuánto falta', await hasta(() => !document.querySelector('#labor').hidden));
    await p.waitForTimeout(900);
    await foto('08-hachando');
    await p.evaluate(() => { const j = juego.partida().mundo.jugadores.get('anfitrion'); window.aire = setInterval(() => (j.aguante = 100), 50); });
    ver('cae', await hasta((id) => juego.ciudad.talados.has(id), a.id));
    await p.waitForTimeout(1050);
    await foto('09-cayendo');
    ver('quedan troncos', await hasta(() => juego.acciones.lista.some((q) => q.texto.startsWith('Levantar un tronco'))) || await p.evaluate(() => juego.foto().extra.armas.t.length === 1));
    await p.waitForTimeout(4200);
    await foto('10-tocon-y-troncos');
    await p.evaluate((id) => { const m = juego.partida().mundo, t = m.sistemas.armas.talados.get(id), q = juego.ciudad.adornos[id]; m.llevar(m.jugadores.get('anfitrion'), q.x + Math.sin(t.r) * 1.6, q.z + Math.cos(t.r) * 1.6); }, a.id);
    ver('ofrece levantar', await hasta(() => juego.acciones.lista.some((q) => q.texto.startsWith('Levantar un tronco'))));
    await p.waitForTimeout(500);
    await p.evaluate(() => juego.acciones.lista.find((q) => q.texto.startsWith('Levantar un tronco')).hacer());
    ver('el tronco va a la mochila', await hasta(() => juego.foto().yo.mochila.some((c) => c.o === 'tronco')));
  } else if (modo === 'comisaria') {
    const s = await p.evaluate(() => {
      const c = juego.ciudad, l = c.saqueables.filter((s) => s.tipo === 'armero'), e = l[0], i = c.interiorEn(e.x, e.z), g = i.cuartos.map((q) => q.uso);
      return { x: e.x, z: e.z, id: e.id, cuartos: [...new Set(g)], muebles: Object.fromEntries(['locker', 'radiopolicial'].map((t) => { const q = i.muebles.find((q) => q.t === t); return [t, q && { x: q.x, z: q.z }]; })) };
    });
    console.log('  ', JSON.stringify(s));
    await poner(s.x, s.z, [{ o: 'martillo', n: 1, uso: 50 }], 11);
    ver('hay policías adentro', await hasta(() => juego.partida().mundo.zombis.filter((z) => z.modelo === 6).length > 2));
    await p.waitForTimeout(1800);
    await foto('11-sala-de-armas');
    await p.evaluate(() => { const m = juego.partida().mundo; m.sistemas.armas.revisarComisarias = () => {}; m.zombis.length = 0; });
    ver('ofrece forzar el armero', await hasta(() => juego.acciones.lista.some((q) => q.texto.startsWith('Forzar'))), await p.evaluate(() => juego.acciones.lista.map((q) => q.texto).join(' · ')));
    await p.evaluate(() => { const j = juego.partida().mundo.jugadores.get('anfitrion'); setInterval(() => (j.aguante = 100), 50); juego.acciones.lista.find((q) => q.texto.startsWith('Forzar')).hacer(); });
    ver('se abre', await hasta((id) => juego.foto().extra.armas.a.includes(id), s.id));
    await p.evaluate(() => juego.acciones.lista.find((q) => q.id.startsWith('revisar'))?.hacer());
    ver('adentro hay una pistola', await hasta((id) => juego.partida().mundo.cosasDe(id).some((c) => c.o === 'pistola'), s.id));
    await p.waitForTimeout(2500);
    await foto('12-armero-abierto');
    await p.keyboard.press('Escape');
    let n = 13;
    for (const [t, q] of Object.entries(s.muebles)) if (q) { await poner(q.x, q.z, [], 11); await p.waitForTimeout(1500); await foto(`${n++}-${t}`); }
  } else {
    await poner(despejado.x, despejado.z, PISTOLA, 15);
    await p.waitForTimeout(1200);
    const b = p.locator('#t-recargar'), c = await b.boundingBox();
    ver('el botón de recargar se ve y es grande', !!c && c.width >= 44 && c.height >= 44, JSON.stringify(c));
    const choca = await p.evaluate(() => {
      const r = document.querySelector('#t-recargar').getBoundingClientRect();
      return [...document.querySelectorAll('#tactil button, #accion, #mas-acciones, #reloj, #mini')].filter((e) => e.id !== 't-recargar').filter((e) => { const q = e.getBoundingClientRect(); return q.width && q.left < r.right - 2 && q.right > r.left + 2 && q.top < r.bottom - 2 && q.bottom > r.top + 2; }).map((e) => e.id);
    });
    ver('no tapa a nadie', !choca.length, choca.join(', '));
    const lado = 0.7;   // adelante: lo de atrás no se ve
    await pone(6, lado);
    ver('se ve al zombi', await hasta(() => [...juego.horda.vivos.values()].some((z) => !z.muerto && z.malla.isEnabled())));
    await p.waitForTimeout(300);
    await foto('20-celular-pistola');
    await p.tap('#t-golpe');
    ver('el puño dispara', await hasta(() => juego.foto().yo.mochila[0].b === 2));
    const r = await p.evaluate(() => juego.yo.r);
    ver('hacia el zombi más cercano', Math.abs(Math.atan2(Math.sin(r - lado), Math.cos(r - lado))) < 0.15, `${r} ${lado}`);
    await b.tap();
    ver('recarga con el dedo', await hasta(() => juego.foto().yo.mochila[0].b === 15));
    const a = await arbol();
    await poner(a.x + 0.9, a.z - 0.9, [{ o: 'hacha', n: 1, uso: 110 }], 15);
    await hasta(() => juego.acciones.lista.some((q) => q.texto.startsWith('Talar')));
    await p.waitForTimeout(600);
    ver('sin arma de fuego, el botón se va', await b.isHidden());
    await p.tap('#accion');
    ver('tala con el dedo', await hasta(() => !document.querySelector('#labor').hidden));
    await p.waitForTimeout(700);
    await foto('21-celular-talando');
    await p.evaluate(() => { const j = juego.partida().mundo.jugadores.get('anfitrion'); setInterval(() => (j.aguante = 100), 50); });
    ver('cae', await hasta((id) => juego.ciudad.talados.has(id), a.id));
    await p.waitForTimeout(6000);
    await foto('22-celular-troncos');
  }
  ver('sin errores', !p.errores.length, p.errores.join('\n'));
} finally { await nav.close(); }
process.exit(mal ? 1 : 0);
