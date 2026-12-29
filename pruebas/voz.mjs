// Hablar de verdad entre navegadores, con un micrófono de mentira y sin parlantes.
// Uso: node pruebas/voz.mjs codigo|servidor|celular|muchos [carpeta para las fotos]
import { abrir, enPlaza, MIC_FALSO, URL_ } from './nav.mjs';
const [, , QUE = 'codigo', D] = process.argv, dedos = QUE === 'celular';
let mal = 0;
const ver = (n, ok, x = '') => { console.log(ok ? '✓' : '✗', n, x); if (!ok) mal++; };
const hasta = async (p, f, x, ms = 15000) => { try { await p.waitForFunction(f, x, { timeout: ms, polling: 60 }); return true; } catch { return false; } };
const { nav, ps } = await abrir(QUE === 'codigo' ? 3 : 1, 960, 540, 1, MIC_FALSO), [a, b, c] = ps;
const foto = (p, n) => D && p.screenshot({ path: `${D}/${n}.png` });
const listo = async (p, n) => { const t = Date.now(); await p.goto(URL_, { timeout: 90000 }); await p.waitForFunction(() => window.juego && !document.querySelector('#cargando'), null, { timeout: 90000 }); await p.fill('#nombre', n); console.log(`  (${n} cargó en ${Date.now() - t} ms)`); };
/** Lo más fuerte que se le oyó a cada uno durante un rato (el micrófono de mentira hace un "bip" por segundo). */
const oye = (p, ms = 1500) => p.evaluate(async (ms) => {
  const m = {}, fin = performance.now() + ms;
  while (performance.now() < fin) { for (const q of juego.vistas.voz.voces.estado()) m[q.id] = { ...q, suena: Math.max(q.suena, m[q.id]?.suena ?? 0) }; await new Promise((ok) => setTimeout(ok, 15)); }
  return m;
}, ms);
// con llamadas abiertas, Chrome invisible a veces no termina de cerrarse
const cerrar = (n) => n && Promise.race([n.close(), new Promise((ok) => setTimeout(ok, 4000))]);
const mandado = (p) => p.evaluate(() => juego.vistas.voz.voces.mandado());
const conectados = (p, n) => hasta(p, (n) => juego.vistas.voz.voces.estado().filter((q) => q.estado === 'connected').length === n, n);
const cuantas = (p) => p.evaluate(() => juego.vistas.voz.voces.estado().length);
const nivel = (o, id) => o[id]?.suena ?? 0;
try {
  if (QUE === 'codigo') {
    await listo(a, 'Fabri'); await listo(b, 'Prima'); await listo(c, 'Tano');   // de a uno: tres a la vez ahogan la compu
    await a.click('#hospedar'); await enPlaza(a);
    ver('se abre la partida', await hasta(a, () => juego.partida()?.codigo));
    const codigo = await a.evaluate(() => juego.partida().codigo);
    for (const p of [b, c]) { await p.fill('#sala-codigo', codigo); await p.click('#entrar button'); await enPlaza(p); await hasta(p, () => juego.foto()?.yo); }
    await a.click('#seguir');
    // en la plaza, sin zombis y a la distancia que haga falta
    const llevar = (id, dx) => a.evaluate(([id, dx]) => { const m = juego.partida().mundo, l = juego.lugares.plaza, q = juego.ciudad.libreCerca(l.x + dx, l.z); m.poblar = () => {}; m.zombis.length = 0; m.llevar(m.jugadores.get(id), q.x, q.z); }, [id, dx]);
    const lejos = async (d) => { await llevar('anfitrion', 0); await llevar('invitado-1', 2); await llevar('invitado-2', d); await a.waitForTimeout(700); };
    await lejos(3);
    ver('antes de aceptar nadie pidió el micrófono ni se conectó', (await Promise.all(ps.map((p) => p.evaluate(() => !juego.vistas.voz.mic.prendido && !juego.vistas.voz.voces.estado().length)))).every(Boolean));
    await a.keyboard.press('b');
    ver('la B muestra el cartel la primera vez', await a.locator('#voz-cartel').isVisible()); await foto(a, '1-cartel');
    await a.click('#voz-si');
    ver('se prende el micrófono y lo dice', await hasta(a, () => juego.vistas.voz.mic.prendido && document.querySelector('#voz-mic').className === 'listo'));
    await b.keyboard.press('b'); await b.click('#voz-si');
    await a.keyboard.down('b');
    ver('al que no aceptó le avisa que alguien habla', await hasta(c, () => /está hablando/.test(document.querySelector('#avisos').textContent)));
    await a.keyboard.up('b');
    ver('y no se conecta con él', await cuantas(c) === 0);
    await c.keyboard.press('b'); await c.click('#voz-oir');
    ver('los tres quedan conectados entre todos', (await Promise.all(ps.map((p) => conectados(p, 2)))).every(Boolean), JSON.stringify(await Promise.all(ps.map((p) => p.evaluate(() => juego.vistas.voz.voces.estado().map((q) => `${q.id} ${q.estado}`))))));
    ver('"solo escuchar" no prende el micrófono', await c.evaluate(() => !juego.vistas.voz.mic.prendido));

    await a.waitForTimeout(500);
    const antes = await mandado(a); await a.waitForTimeout(1200);
    ver('sin apretar la B no sale nada', await mandado(a) - antes < 200, `${await mandado(a) - antes} bytes`);
    await a.keyboard.down('b');
    const [ob, oc] = await Promise.all([oye(b), oye(c)]);
    ver('hablando se lo oye en los otros dos', nivel(ob, 'anfitrion') > 0.01 && nivel(oc, 'anfitrion') > 0.01, `${nivel(ob, 'anfitrion').toFixed(3)} ${nivel(oc, 'anfitrion').toFixed(3)}`);
    ver('se ve quién habla: en el nombre y en la lista', await hasta(b, () => [...document.querySelectorAll('#nombres .habla')].some((e) => e.textContent === 'Fabri') && /Fabri/.test(document.querySelector('#voz-hablan').textContent)));
    await a.waitForTimeout(200); await foto(a, '2-hablando'); await foto(b, '3-lo-escuchan');
    ver('el que habla lo ve bien claro', await hasta(a, () => document.querySelector('#voz-mic').className === 'sale'));
    ver('los zombis lo oyen', await a.evaluate(() => { const m = juego.partida().mundo, j = m.jugadores.get('anfitrion'), z = m.crearZombi(j.x - 6, j.z); z.r = Math.PI * 1.5; z.pausa = 99; return new Promise((ok) => { const t = performance.now(), k = setInterval(() => { if (z.destino || z.blanco || performance.now() - t > 3000) { clearInterval(k); m.zombis.length = 0; ok(!!(z.destino || z.blanco)); } }, 30); }); }));

    await lejos(16);
    const o16 = await oye(c);
    ver('de lejos se oye más bajo', nivel(o16, 'anfitrion') < nivel(oc, 'anfitrion') * 0.5 && nivel(o16, 'anfitrion') > 0.0005, `${nivel(oc, 'anfitrion').toFixed(3)} → ${nivel(o16, 'anfitrion').toFixed(3)}`);
    const pan = await c.evaluate(() => [juego.vistas.voz.voces.estado().find((q) => q.id === 'anfitrion').lado, juego.escena.giro]);
    ver('y del lado que corresponde', Math.abs(pan[0]) > 0.3 && Math.sign(pan[0]) === Math.sign(-Math.cos(pan[1])), String(pan[0].toFixed(2)));
    await lejos(33);
    ver('muy lejos no se oye', nivel(await oye(c), 'anfitrion') < 0.0005);
    // de los dos lados de una pared
    await a.evaluate(() => {
      const c = juego.ciudad, m = juego.partida().mundo, casa = c.interiores.find((q) => { const p = c.puertas[q.puertas[0]]; return !c.seVe(p.x + p.nx * 1.2, p.z + p.nz * 1.2, p.x - p.nx * 1.5, p.z - p.nz * 1.5) && c.entra(p.x - p.nx * 1.5, p.z - p.nz * 1.5) && c.entra(p.x + p.nx * 1.2, p.z + p.nz * 1.2); }), p = c.puertas[casa.puertas[0]];
      m.llevar(m.jugadores.get('anfitrion'), p.x + p.nx * 1.2, p.z + p.nz * 1.2); m.llevar(m.jugadores.get('invitado-2'), p.x - p.nx * 1.5, p.z - p.nz * 1.5);
    });
    await a.waitForTimeout(900);
    const pared = (await oye(c)).anfitrion;
    ver('con una puerta cerrada en el medio se oye apagado', pared && pared.tono < 1500 && pared.volumen < 0.45 && pared.volumen > 0.1, JSON.stringify(pared));
    await lejos(3);

    await b.keyboard.press('Escape'); await b.click('#voz-ajustes summary'); await foto(b, '4-ajustes');
    await b.locator('#voz-gente > div', { hasText: 'Fabri' }).locator('button').click(); await b.waitForTimeout(700);
    const callado = await oye(b);
    ver('silenciar a uno lo corta', nivel(callado, 'anfitrion') < 0.0005 && nivel(await oye(c), 'anfitrion') > 0.01);
    await b.locator('#voz-gente > div', { hasText: 'Fabri' }).locator('button').click(); await b.waitForTimeout(500);
    ver('y se puede volver a escuchar', nivel(await oye(b), 'anfitrion') > 0.01);
    await b.click('#seguir');

    await a.keyboard.up('b'); await a.waitForTimeout(500);
    const m0 = await mandado(a); await a.waitForTimeout(1200);
    ver('al soltar la B deja de mandar', await mandado(a) - m0 < 200, `${await mandado(a) - m0} bytes`);
    await a.keyboard.press('b'); await a.waitForTimeout(80); await a.keyboard.press('b');
    ver('dos toques lo dejan abierto', await hasta(a, () => ['abierto', 'sale'].includes(document.querySelector('#voz-mic').className)));
    ver('abierto, manda solo cuando hay voz', await hasta(a, () => document.querySelector('#voz-mic').className === 'sale') && nivel(await oye(b, 2500), 'anfitrion') > 0.01);
    const pista = await a.evaluateHandle(() => juego.vistas.voz.mic.pista);
    await a.keyboard.press('b'); await a.waitForTimeout(300);
    ver('otro toque lo apaga de verdad', await pista.evaluate((t) => t.readyState) === 'ended' && await a.evaluate(() => !juego.vistas.voz.mic.prendido));
    await llevar('invitado-2', 75);
    ver('al que se aleja lo suelta', await conectados(a, 1) && await conectados(b, 1));
    await llevar('invitado-2', 3);
    ver('y si vuelve, se conecta de nuevo', await conectados(a, 2));
    await c.close();
    ver('al irse uno, los demás cierran su conexión', await hasta(a, () => juego.vistas.voz.voces.estado().length === 1, null, 20000) && await hasta(b, () => juego.vistas.voz.voces.estado().length === 1));
    await b.keyboard.press('b'); await hasta(b, () => juego.vistas.voz.mic.prendido);
    const pb = await b.evaluateHandle(() => juego.vistas.voz.mic.pista);
    await b.keyboard.press('Escape'); await b.click('#salir');
    ver('al salir se apaga el micrófono y se corta todo', await pb.evaluate((t) => t.readyState) === 'ended' && await cuantas(b) === 0);
    for (const [i, p] of [a, b].entries()) { const t = Date.now(); await Promise.race([p.close(), new Promise((ok) => setTimeout(ok, 8000))]); ver(`la página ${i + 1} se cierra sin trabarse`, Date.now() - t < 5000, `${Date.now() - t} ms`); }
  } else if (QUE === 'muchos') {
    // sin el juego: solo las conexiones, con un tono en lugar de micrófono. 8 juntos (todos con todos) y 16 en fila, cada 12 metros
    await a.route('**/vacia', (r) => r.fulfill({ contentType: 'text/html', body: '<p>hola</p>' }));
    await a.goto(`${URL_}vacia`); await a.click('p');
    for (const [cuantos, cada] of [[8, 1], [16, 12]]) {
      const r = await a.evaluate(async ([cuantos, cada]) => {
        const { Voces } = await import('/src/pantallas/voces.ts');
        const ids = Array.from({ length: cuantos }, (_, i) => `j${String(i).padStart(2, '0')}`), voces = new Map(), fallas = [], t = performance.now();
        const c = new AudioContext(), tono = c.createOscillator(), sale = c.createMediaStreamDestination();
        tono.connect(sale); tono.start();
        const lejos = (x, y) => Math.abs(ids.indexOf(x) - ids.indexOf(y)) * cada;
        for (const id of ids) voces.set(id, new Voces((a, d) => setTimeout(() => voces.get(a).recibir(a, id, JSON.parse(JSON.stringify(d)), lejos(a, id) < 75), 5), (q) => fallas.push(q)));
        for (const v of voces.values()) { v.prender(); v.hablar(sale.stream.getAudioTracks()[0]); }
        const espera = ids.map((id) => ids.filter((q) => q !== id && lejos(q, id) <= 45).length), van = () => ids.map((id) => voces.get(id).estado().filter((q) => q.estado === 'connected').length);
        const acomodar = () => { for (const id of ids) voces.get(id).acomodar(id, ids.filter((q) => q !== id).map((q) => ({ id: q, d: lejos(q, id) }))); };
        while (performance.now() - t < 25000 && String(van()) !== String(espera)) { acomodar(); await new Promise((ok) => setTimeout(ok, 100)); }
        const tardo = Math.round(performance.now() - t);
        for (const id of ids) for (const q of voces.get(id).estado()) voces.get(id).ubicar(q.id, 1, 0, false);
        await new Promise((ok) => setTimeout(ok, 1500));
        const mudos = ids.flatMap((id) => voces.get(id).estado().filter((q) => q.suena < 0.05).map((q) => `${q.id}→${id}`)), conectados = van();
        for (const v of voces.values()) v.cerrar();
        await c.close();
        return { espera, conectados, mudos, fallas, tardo, quedan: [...voces.values()].reduce((n, v) => n + v.estado().length, 0) };
      }, [cuantos, cada]);
      ver(`${cuantos} a la vez: cada uno conectado con los que tiene cerca`, String(r.conectados) === String(r.espera) && !r.fallas.length, `${r.conectados} en ${r.tardo} ms`);
      ver(`${cuantos} a la vez: todos se oyen`, !r.mudos.length, r.mudos.join(' '));
      ver(`${cuantos} a la vez: al cerrar no queda nada`, r.quedan === 0);
    }
  } else {
    // dos por el servidor: hace falta npm run servidor
    const { nav: nav2, ps: [d] } = dedos ? { nav: null, ps: [null] } : await abrir(1, 960, 540, 1, MIC_FALSO);
    try {
      const otro = d ?? await (async () => { const x = await nav.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true }); const p = await x.newPage(); p.errores = []; p.on('pageerror', (e) => p.errores.push(String(e))); ps.push(p); return p; })();
      if (d) ps.push(d);
      await listo(a, 'Fabri'); await listo(otro, 'Prima');
      for (const p of [a, otro]) { const tocar = (q) => (p === otro && dedos ? p.tap(q) : p.click(q)); await tocar('#servidores-boton'); await tocar('#servidores-lista button'); await enPlaza(p); await hasta(p, () => juego.foto()?.yo); }
      ver('están los dos', await hasta(a, () => juego.foto().jugadores.length === 2));
      // el servidor los pone cerca de la plaza: alcanza para conectarse
      await a.keyboard.press('b'); await a.click('#voz-si');
      if (dedos) {
        await foto(otro, '5-celular'); await otro.tap('#t-voz');
        ver('el botón muestra el cartel', await otro.locator('#voz-cartel').isVisible()); await foto(otro, '6-celular-cartel'); await otro.tap('#voz-si');
      } else { await otro.keyboard.press('b'); await otro.click('#voz-si'); }
      const t0 = Date.now();
      ver('se conectan por el servidor', await conectados(a, 1) && await conectados(otro, 1), `${Date.now() - t0} ms ${JSON.stringify(await a.evaluate(() => [juego.foto().extra.voz, juego.vistas.voz.voces.estado().map((q) => q.estado)]))}`);
      if (dedos) {
        await hasta(otro, () => juego.vistas.voz.mic.prendido);
        const boton = (...l) => otro.evaluate((l) => { for (const t of l) { const b = document.querySelector('#t-voz'), r = b.getBoundingClientRect(); b.dispatchEvent(new PointerEvent(t, { pointerId: 7, pointerType: 'touch', bubbles: true, cancelable: true, clientX: r.left + 20, clientY: r.top + 20 })); } }, l);
        await boton('pointerdown');
        ver('manteniendo el botón se habla', await hasta(otro, () => document.querySelector('#t-voz').className === 'sale') && nivel(await oye(a), await otro.evaluate(() => juego.partida().yo)) > 0.0005); await foto(otro, '7-celular-hablando');
        await boton('pointerup');
        ver('y al soltarlo se corta', await hasta(otro, () => document.querySelector('#t-voz').className === 'listo'));
        await otro.waitForTimeout(500); await boton('pointerdown', 'pointerup', 'pointerdown', 'pointerup');
        ver('dos toques lo dejan abierto', await hasta(otro, () => ['abierto', 'sale'].includes(document.querySelector('#t-voz').className)));
        const pisa = () => otro.evaluate(() => {
          const caja = (e) => e.getBoundingClientRect(), mios = [...document.querySelectorAll('#t-voz, #voz-mic')], otros = [...document.querySelectorAll('#tactil button, #t-recargar, #t-empujar')].filter((e) => !mios.includes(e)), antes = otros.map((e) => e.hidden);
          for (const e of otros) if (['t-recargar', 't-auto', 't-taller'].includes(e.id)) e.hidden = false;
          const r = mios.flatMap((m) => otros.filter((o) => { const p = caja(m), q = caja(o); return p.width && q.width && p.left < q.right && q.left < p.right && p.top < q.bottom && q.top < p.bottom; }).map((o) => `${m.id}/${o.id}`));
          otros.forEach((e, i) => { e.hidden = antes[i]; });
          return r.join(' ');
        });
        const acostado = await pisa();
        await otro.setViewportSize({ width: 390, height: 844 }); await otro.waitForTimeout(500);
        const parado = await pisa();
        ver('los botones de la voz no pisan a los demás', !acostado && !parado, `${acostado} | ${parado}`); await foto(otro, '8-celular-parado'); await otro.setViewportSize({ width: 844, height: 390 }); await otro.tap('#t-pausa'); await otro.tap('#voz-ajustes summary'); await otro.locator('#voz-apagar').scrollIntoViewIfNeeded(); await foto(otro, '9-celular-ajustes');
      } else {
        await a.keyboard.down('b');
        ver('se lo oye', nivel(await oye(otro, 2000), await a.evaluate(() => juego.partida().yo)) > 0.0005);
        await a.keyboard.up('b'); await a.waitForTimeout(500);
        const m0 = await mandado(a); await a.waitForTimeout(1200);
        ver('al soltar la B deja de mandar', await mandado(a) - m0 < 200);
        await a.evaluate(() => { navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('no', 'NotAllowedError')); juego.vistas.voz.mic.apagar(); });
        await a.keyboard.press('b');
        ver('sin permiso, explica cómo arreglarlo', await hasta(a, () => /permití el micrófono/.test(document.querySelector('#avisos').textContent)));
        await otro.close();
        ver('al irse uno se corta', await hasta(a, () => juego.vistas.voz.voces.estado().length === 0, null, 20000));
      }
    } finally { await cerrar(nav2); }
  }
  for (const [i, p] of ps.entries()) ver(`sin errores en ${i + 1}`, !p.errores.length, p.errores.join('\n'));
} finally { await cerrar(nav); }
process.exit(mal ? 1 : 0);
