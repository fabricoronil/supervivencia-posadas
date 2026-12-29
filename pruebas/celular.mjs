// Juega con los dedos: un celular simulado (varios dedos a la vez) crea la partida y una computadora entra.
// Antes hay que tener el juego corriendo (npm run dev). Uso: node pruebas/celular.mjs [carpeta para las fotos]
import { abrir, enPlaza, URL_ } from './nav.mjs';

const D = process.argv[2];
let mal = 0;
const ver = (n, ok, x = '') => { console.log(ok ? '✓' : '✗', n, x); if (!ok) mal++; };
const hasta = async (p, f, x, ms = 8000) => { try { await p.waitForFunction(f, x, { timeout: ms }); return true; } catch { return false; } };
const { nav, ps: [pc] } = await abrir(1, 1000, 562);
const contexto = await nav.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const cel = await contexto.newPage();
cel.setDefaultTimeout(20000);
for (const p of [cel, pc]) p.setDefaultNavigationTimeout(60000);   // con la computadora ocupada la página tarda en abrir
cel.errores = [];
cel.on('pageerror', (e) => cel.errores.push(String(e.stack || e)));
const foto = (p, n) => D && p.screenshot({ path: `${D}/${n}.png` });

// los dedos, de a varios: Playwright solo sabe tocar con uno
const cdp = await contexto.newCDPSession(cel);
const dedos = new Map();
const mandar = (type) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [...dedos].map(([id, q]) => ({ id, x: q.x, y: q.y })) });
const apoyar = async (id, x, y) => { dedos.set(id, { x, y }); await mandar('touchStart'); };
const llevar = async (id, x, y) => { dedos.set(id, { x, y }); await mandar('touchMove'); };
// al levantar, Chrome espera la lista de los que se levantan y no la de los que quedan
const soltar = async (id) => { const q = dedos.get(id); dedos.delete(id); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: dedos.size ? [{ id, ...q }] : [] }); };
const medio = async (s) => { const r = await cel.locator(s).first().boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2]; };
const tocar = async (s, id = 5) => { await apoyar(id, ...(await medio(s))); await cel.waitForTimeout(60); await soltar(id); };
const yo = () => cel.evaluate(() => ({ ...juego.yo }));
const poner = (x, z) => cel.evaluate(([x, z]) => { const m = juego.partida().mundo, j = m.jugadores.get(juego.partida().yo), q = juego.ciudad.libreCerca(x, z); j.x = juego.yo.x = q.x; j.z = juego.yo.z = q.z; j.vida = 100; j.aguante = 100; }, [x, z]);

/** Nada que se toque puede quedar tapado, afuera de la pantalla ni más chico que un dedo. */
const revisarBotones = async (cuando) => {
  const malos = await cel.evaluate(() => ['t-golpe', 't-mochila', 't-linterna', 't-girar', 't-pausa', 'mini', 'accion', 't-empujar', 't-auto', 't-taller', 'q-comer', 'q-tomar', 'q-curar', 'q-arma'].flatMap((id) => {
    const e = document.getElementById(id), r = e.getBoundingClientRect();
    if (e.hidden) return [];
    const arriba = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    const bien = r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight && Math.min(r.width, r.height) >= 44 && (arriba === e || e.contains(arriba));
    return bien ? [] : [`${id} ${Math.round(r.left)},${Math.round(r.top)} ${Math.round(r.width)}x${Math.round(r.height)} tapa:${arriba?.id}`];
  }));
  const carteles = await cel.evaluate(() => {
    const cs = ['estado', 'misiones', 'reloj', 'mini', 'silencio', 't-pausa', 't-golpe', 't-mochila', 't-linterna', 't-girar', 'accion', 'arma', 't-empujar', 't-auto', 't-taller', 'rapido'].map((id) => [id, document.getElementById(id).getBoundingClientRect()]).filter(([, r]) => r.width);
    return cs.flatMap(([a, p], i) => cs.slice(i + 1).filter(([, q]) => p.left < q.right - 1 && q.left < p.right - 1 && p.top < q.bottom - 1 && q.top < p.bottom - 1).filter(([b, q]) => { const red = (i, r) => /^t-|mini|silencio/.test(i) && Math.abs(r.width - r.height) < 2; return !(red(a, p) && red(b, q)) || Math.hypot((p.left + p.right - q.left - q.right) / 2, (p.top + p.bottom - q.top - q.bottom) / 2) < (p.width + q.width) / 2 + 4; }).map(([b]) => `${a}/${b}`));
  });
  ver(`${cuando}: los botones entran, no se tapan y son del tamaño de un dedo`, !malos.length && !carteles.length, [...malos, ...carteles].join(' · '));
};

try {
  await cel.goto(URL_);
  await cel.waitForFunction(() => window.juego, null, { timeout: 40000 });
  ver('el celular arranca con los controles táctiles', await cel.evaluate(() => document.body.classList.contains('tactil')));
  ver('el menú no se pasa de ancho', await cel.evaluate(() => document.querySelector('#menu').scrollWidth <= innerWidth));
  await foto(cel, '1-menu');
  await cel.tap('#donde-boton');
  await cel.waitForTimeout(400);
  await foto(cel, '2-donde-aparecer');
  await enPlaza(cel);
  await cel.fill('#nombre', 'Fabri');
  await cel.tap('#hospedar');
  ver('el celular crea la partida', await hasta(cel, () => juego.partida()?.codigo && !document.querySelector('#invitacion').hidden, null, 20000));
  await cel.waitForTimeout(500);
  await foto(cel, '3-pausa-e-invitar');
  const enlace = await cel.inputValue('#enlace');
  await cel.tap('#seguir');
  await cel.evaluate(() => { const m = juego.partida().mundo; m.poblar = () => {}; m.zombis.length = 0; Object.assign(m.jugadores.get(juego.partida().yo), { mochila: [{ o: 'palo', n: 1, uso: 25 }, { o: 'chipa', n: 1 }, { o: 'agua', n: 1 }, { o: 'venda', n: 1 }], arma: 0, sed: 60 }); });
  await pc.goto(enlace);
  await pc.waitForFunction(() => window.juego, null, { timeout: 40000 });
  await pc.fill('#nombre', 'Primo');
  await pc.click('#entrar button');
  await pc.waitForSelector('#donde:not([hidden])', { timeout: 25000 });
  await enPlaza(pc);
  ver('una computadora entra a la partida del celular', await hasta(pc, () => juego.foto()?.yo && juego.gente.vivos.size === 2, null, 25000));
  ver('en la computadora no aparece nada táctil', await pc.evaluate(() => !document.body.classList.contains('tactil') && ['tactil', 't-cerrar'].every((i) => !document.getElementById(i).getClientRects().length) && !!document.querySelector('#linterna').getClientRects().length));
  await poner(-4, 3);
  await cel.waitForTimeout(900);
  await revisarBotones('acostado');
  await foto(cel, '4-jugando');

  // caminar y correr con el pulgar izquierdo
  let a = await yo();
  await apoyar(1, 150, 280); await llevar(1, 150, 240); await cel.waitForTimeout(700);
  let b = await yo();
  ver('camina con el pulgar izquierdo', b.anim === 'caminar' && Math.hypot(b.x - a.x, b.z - a.z) > 0.6);
  await llevar(1, 150, 190); await cel.waitForTimeout(300);
  ver('corre llevándolo más afuera', (await yo()).anim === 'correr');
  await llevar(1, 150, 235); await cel.waitForTimeout(200);

  // con el izquierdo apoyado, todo lo demás tiene que andar con otro dedo
  await apoyar(2, 560, 240); await llevar(2, 560, 300); await cel.waitForTimeout(300);
  const w = await cel.evaluate(() => { const r = juego.yo.r - juego.escena.giro; return Math.cos(r - Math.PI); });
  ver('mira para atrás con el derecho mientras camina', w > 0.95 && (await yo()).anim === 'caminar', w.toFixed(2));
  await soltar(2);
  await tocar('#t-linterna');
  ver('prende la linterna mientras camina', await hasta(cel, () => juego.yo.luz));
  await tocar('#t-mochila');
  ver('abre la mochila mientras camina', await hasta(cel, () => !document.querySelector('#bolsillos').hidden));
  await cel.waitForTimeout(200);
  const sed = await cel.evaluate(() => juego.foto().yo.mochila.filter((c) => c.o === 'agua').reduce((n, c) => n + c.n, 0));   // la botella vacía queda en la mochila
  await tocar('#mochila button:has-text("Agua")');
  ver('usa algo de la mochila mientras camina', await hasta(cel, (n) => juego.foto().yo.mochila.filter((c) => c.o === 'agua').reduce((k, c) => k + c.n, 0) < n, sed));
  await soltar(1);
  await foto(cel, '5-mochila');
  await cel.tap('#mochila .dejar');
  ver('deja algo en el piso con su botón', await hasta(cel, () => juego.foto().bolsos.length > 0));
  await cel.tap('#t-cerrar');
  ver('cierra la mochila y no abre la pausa', await hasta(cel, () => document.querySelector('#bolsillos').hidden) && await cel.evaluate(() => document.querySelector('#pausa').hidden));
  a = await yo(); await cel.waitForTimeout(300); b = await yo();
  ver('al levantar el dedo se queda quieto', b.anim === 'quieto' && a.x === b.x);

  // pelear
  await poner(-4, 3); await cel.waitForTimeout(400);
  const zombi = (dx, dz) => cel.evaluate(([dx, dz]) => { const m = juego.partida().mundo, j = m.jugadores.get(juego.partida().yo), z = m.crearZombi(j.x + dx, j.z + dz); z.vida = 5; z.pausa = 9; }, [dx, dz]);
  const matados = (n) => hasta(cel, (n) => juego.partida().mundo.jugadores.get(juego.partida().yo).matados >= n, n, 4000);
  await zombi(1, -1); await cel.waitForTimeout(500); await foto(cel, '6-zombi');
  await tocar('#t-golpe');
  ver('un toque golpea al zombi más cercano', await matados(1));
  await cel.waitForTimeout(800); await zombi(1.1, 1.1); await cel.waitForTimeout(400);
  const [gx, gy] = await medio('#t-golpe');
  await apoyar(3, gx, gy); await llevar(3, gx, gy - 45);
  ver('arrastrando el botón golpea hacia ahí', await matados(2));
  await soltar(3);

  // empujar y usar sin abrir la mochila
  await cel.waitForTimeout(800); await zombi(1, 0.6); await cel.evaluate(() => { juego.partida().mundo.zombis.at(-1).vida = 90; }); await cel.waitForTimeout(400);
  const lejos = () => cel.evaluate(() => { const z = juego.partida().mundo.zombis.at(-1); return Math.hypot(z.x - juego.yo.x, z.z - juego.yo.z); }), e0 = await lejos();
  await tocar('#t-empujar');
  const empujado = await hasta(cel, (d) => { const z = juego.partida().mundo.zombis.at(-1); return Math.hypot(z.x - juego.yo.x, z.z - juego.yo.z) > d; }, e0 + 0.7);
  ver('🖐 empuja al zombi sin lastimarlo', empujado && await cel.evaluate(() => juego.partida().mundo.zombis.at(-1).vida === 90));
  await cel.evaluate(() => { const m = juego.partida().mundo, j = m.jugadores.get(juego.partida().yo); m.zombis.length = 0; j.hambre = 20; j.mochila.push({ o: 'chipa', n: 1 }); }); await cel.waitForTimeout(300);
  await foto(cel, '6b-hambre'); await tocar('#q-comer');
  ver('🥯 come sin abrir la mochila', await hasta(cel, () => juego.foto().yo.hambre > 30));

  // cámara
  // desde lejos: si arranca cerca, el acercamiento llega a su tope
  const d0 = await cel.evaluate(() => (juego.escena.distanciaMeta = 20));
  await apoyar(1, 500, 200); await apoyar(2, 560, 200); await llevar(2, 620, 200); await cel.waitForTimeout(100);
  ver('pellizcar acerca la cámara', await cel.evaluate((d) => juego.escena.distanciaMeta < d * 0.7, d0));
  await soltar(1); await soltar(2);
  await cel.evaluate((d) => { juego.escena.distanciaMeta = d; }, d0);
  // los dos dedos juntos giran; separándose, acercan: nunca las dos cosas a la vez
  { const c0 = await cel.evaluate(() => ({ g: juego.escena.giroMeta, d: juego.escena.distanciaMeta }));
    await apoyar(1, 480, 200); await apoyar(2, 560, 200);
    for (let k = 1; k <= 6; k++) { await llevar(1, 480 + k * 15, 200); await llevar(2, 560 + k * 15, 200); await cel.waitForTimeout(60); }
    await soltar(1); await soltar(2);
    const c1 = await cel.evaluate(() => ({ g: juego.escena.giroMeta, d: juego.escena.distanciaMeta }));
    ver('dos dedos juntos giran la cámara sin acercarla', c1.g > c0.g + 0.3 && c1.d === c0.d, JSON.stringify([c0, c1])); }
  const g0 = await cel.evaluate(() => juego.escena.giroMeta);
  await tocar('#t-girar');
  ver('gira la vista', await cel.evaluate((g) => juego.escena.giroMeta > g, g0));
  await tocar('#minimapa'); await cel.waitForTimeout(400); await foto(cel, '7-mapa');
  ver('tocar el mapita abre el mapa', await cel.evaluate(() => !document.querySelector('#mapa').hidden));
  const mapa = () => cel.evaluate(() => ({ escala: juego.hud.grande.escala, fija: juego.hud.grande.fija, marca: juego.hud.marca }));
  const m0 = await mapa();
  await apoyar(1, 300, 180); await apoyar(2, 360, 180); await llevar(2, 400, 180); await llevar(2, 440, 180); await soltar(2); await soltar(1);
  const m1 = await mapa();
  ver('pellizcar acerca el mapa, sin moverlo de golpe ni marcar', m1.escala > m0.escala * 1.4 && !m1.marca, JSON.stringify(m1));
  await apoyar(1, 300, 180); await llevar(1, 340, 200); await llevar(1, 380, 220); await soltar(1);
  const m2 = await mapa();
  ver('arrastrar mueve el mapa', !!m2.fija && !m2.marca);
  await cel.tap('#mapa-lienzo', { position: { x: 200, y: 120 } });
  ver('un toque marca un lugar', !!(await mapa()).marca);
  await foto(cel, '7-mapa-marcado');
  await tocar('#t-cerrar-mapa');
  ver('la ✕ lo cierra', await hasta(cel, () => document.querySelector('#mapa').hidden));

  // revisar con un solo toque
  const s = await cel.evaluate(() => juego.ciudad.saqueables.filter((s) => s.tipo === 'almacen').sort((p, q) => Math.hypot(p.x, p.z) - Math.hypot(q.x, q.z))[0]);
  await poner(s.x, s.z);
  await hasta(cel, () => !document.querySelector('#accion').hidden);
  await cel.waitForTimeout(700); await revisarBotones('con el cartel de revisar'); await foto(cel, '8-revisar');
  await tocar('#accion');
  ver('un toque revisa, sin mantener apretado', await hasta(cel, () => juego.foto().yo.abierto));
  await cel.waitForTimeout(300); await foto(cel, '9-almacen');
  await cel.tap('#todo'); await cel.waitForTimeout(400);
  await cel.evaluate(() => { if (juego.foto().yo.abierto) document.querySelector('#t-cerrar').click(); });
  await cel.waitForTimeout(700);

  // entrar a una casa con los dedos
  const casa = await cel.evaluate(() => { const c = juego.ciudad, i = c.interiores.filter((i) => i.clase === 'casa' && i.cuartos.length > 4).sort((p, q) => Math.hypot(p.caja.cx, p.caja.cz) - Math.hypot(q.caja.cx, q.caja.cz))[0], p = c.puertas[i.puertas[0]]; c.ponerPuerta(p.id, 0); const j = juego.partida().mundo.jugadores.get(juego.partida().yo); j.x = juego.yo.x = p.x + p.nx * 1.3; j.z = juego.yo.z = p.z + p.nz * 1.3; juego.escena.giro = juego.escena.giroMeta = Math.atan2(-p.nx, -p.nz); return { id: i.id, puerta: p.id }; });
  await hasta(cel, () => /Abrir la puerta/.test(document.querySelector('#accion').textContent)); await cel.waitForTimeout(700);
  await revisarBotones('frente a una puerta'); await foto(cel, '9b-puerta');
  await tocar('#accion');
  ver('un toque abre la puerta', await hasta(cel, (i) => juego.ciudad.estadoPuerta(i) === 1, casa.puerta));
  await apoyar(1, 150, 280); await llevar(1, 150, 240); const entro = await hasta(cel, (id) => juego.ciudad.interiorEn(juego.yo.x, juego.yo.z)?.id === id, casa.id); await soltar(1);
  ver('entra a la casa con el pulgar', entro);
  await cel.waitForTimeout(700); await foto(cel, '9c-adentro');

  // misiones, pausa y botón atrás
  await cel.tap('#misiones'); await cel.waitForTimeout(200);
  ver('un toque abre la lista de misiones', await cel.evaluate(() => document.querySelector('#misiones').classList.contains('abiertas')));
  await foto(cel, '10-misiones');
  await cel.tap('#misiones article:last-child'); await cel.waitForTimeout(300);
  await cel.evaluate(() => history.back());
  ver('el botón atrás pausa y no saca del juego', await hasta(cel, () => !document.querySelector('#pausa').hidden && !!juego.partida()));
  await cel.tap('#seguir');

  // parado
  await cel.setViewportSize({ width: 390, height: 844 });
  await poner(-4, 3); await cel.waitForTimeout(1200);
  await revisarBotones('parado'); await foto(cel, '11-parado');
  await tocar('#t-mochila'); await cel.waitForTimeout(400); await foto(cel, '12-parado-mochila');
  await cel.tap('#t-cerrar'); await cel.waitForTimeout(600);
  await poner(s.x, s.z); await hasta(cel, () => !document.querySelector('#accion').hidden); await cel.waitForTimeout(600);
  await revisarBotones('parado, con el cartel'); await foto(cel, '13-parado-revisar');
  await cel.setViewportSize({ width: 667, height: 375 }); await cel.waitForTimeout(600);
  await revisarBotones('celular chico'); await foto(cel, '14-celular-chico');

  // enchufar un mouse
  await cel.mouse.move(300, 200); await cel.mouse.move(320, 210);
  ver('si se usa un mouse, vuelve a los controles de computadora', await cel.evaluate(() => !document.body.classList.contains('tactil')));
  await apoyar(1, 300, 200); await soltar(1);
  ver('y al tocar, a los táctiles', await cel.evaluate(() => document.body.classList.contains('tactil')));

  await cel.evaluate(() => { Object.assign(juego.partida().mundo.jugadores.get(juego.partida().yo), { vida: 0.01, sangra: true }); });
  ver('al quedarse sin vida primero cae, no muere', await hasta(cel, () => juego.foto()?.yo?.agonia > 0 && document.querySelector('#muerte').hidden)); await foto(cel, '14b-agonia');
  await cel.evaluate(() => { juego.partida().mundo.jugadores.get(juego.partida().yo).agonia = 0.01; });
  await hasta(cel, () => !document.querySelector('#muerte').hidden); await cel.waitForTimeout(500); await foto(cel, '15-muerte');
  await cel.tap('#revivir');
  ver('puede volver a empezar', await hasta(cel, () => document.querySelector('#muerte').hidden));
  await cel.setViewportSize({ width: 390, height: 844 });
  await tocar('#t-pausa'); await cel.waitForTimeout(300); await foto(cel, '16-parado-pausa');
  await cel.tap('#salir'); await cel.waitForTimeout(800);
  ver('sale al menú', await cel.evaluate(() => !document.querySelector('#menu').hidden && document.querySelector('#menu').scrollWidth <= innerWidth));
  await foto(cel, '17-parado-menu');
  await cel.tap('#donde-boton'); await cel.waitForTimeout(400); await foto(cel, '18-parado-donde');
} catch (e) { ver('la prueba llegó al final', false, e.message); await foto(cel, 'error'); }
ver('sin errores en el celular', !cel.errores.length, cel.errores.slice(0, 3).join(' | '));
ver('sin errores en la computadora', !pc.errores.length, pc.errores.slice(0, 3).join(' | '));
await Promise.race([nav.close(), new Promise((r) => setTimeout(r, 4000))]);
process.exit(mal ? 1 : 0);
