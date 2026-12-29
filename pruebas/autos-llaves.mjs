// Conseguir un auto de verdad: el panel que dice qué falta, forzar, la alarma, el dueño con las llaves, arrancar, bocina y acompañante.
// Antes hay que tener el juego corriendo (npm run dev). Uso: node pruebas/autos-llaves.mjs [carpeta para las fotos]
import { abrir, enPlaza, URL_ } from './nav.mjs';

const D = process.argv[2];
let mal = 0;
const ver = (n, ok, x = '') => { console.log(ok ? '✓' : '✗', n, x); if (!ok) mal++; };
const hasta = async (p, f, x, ms = 10000) => { try { await p.waitForFunction(f, x, { timeout: ms }); return true; } catch { return false; } };
const foto = (p, n) => D && p.screenshot({ path: `${D}/${n}.png` });
const { nav, ps: [pc, otro] } = await abrir(2, 1100, 620);
const contexto = await nav.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }), cel = await contexto.newPage();
cel.errores = [];
cel.on('pageerror', (e) => cel.errores.push(String(e.stack || e)));

/** Deja a la persona del lado de la vereda de un auto que cumple `cual`, con el auto como se pida. */
const alLado = (p, como, modelo = 1) => p.evaluate(([como, modelo]) => {
  const { ciudad, yo } = juego, m = juego.partida().mundo, j = m.jugadores.get(juego.partida().yo);
  m.poblar = () => {}; m.zombis.length = 0; m.hora = 14;
  const lado = (a, l, d) => ({ x: a.x + Math.cos(a.r) * d * l, z: a.z - Math.sin(a.r) * d * l });
  const libres = (a) => [-1, 1].filter((l) => [1.6, 3, 5].every((d) => { const q = lado(a, l, d); return ciudad.entra(q.x, q.z); }));
  const a = ciudad.autos.find((a) => a.modelo === modelo && libres(a).length === 2), q = lado(a, libres(a)[0], 1.7);
  j.x = yo.x = q.x; j.z = yo.z = q.z; j.vida = 100;
  Object.assign(m.auto(a.id), { cerrado: true, puente: false, contacto: false, bateria: 1, motor: 100, ruedas: [0, 0, 0, 0], nafta: 70, alarma: 0, ...como });
  return a.id;
}, [como, modelo]);
const cartel = (p) => p.evaluate(() => { const a = document.querySelector('#accion'); return a.hidden ? '' : a.textContent; });
const boton = (t) => `#taller button:has-text("${t}")`;

try {
  await pc.goto(URL_); await pc.waitForFunction(() => window.juego, null, { timeout: 150000 });
  await pc.click('#hospedar'); await enPlaza(pc); await hasta(pc, () => juego.partida()?.codigo && !document.querySelector('#invitacion').hidden, null, 20000);
  const enlace = await pc.inputValue('#enlace'); await pc.click('#seguir');
  // cerrado y con alarma: el panel explica
  let id = await alLado(pc, {});
  await hasta(pc, () => /Corolla/.test(document.querySelector('#auto-cartel').textContent)); await pc.keyboard.press('KeyG');
  ver('el panel dice que está cerrado, dónde está la llave y qué hace falta', await hasta(pc, () => /Cerradas con llave/.test(document.querySelector('#taller').textContent) && /Llave/.test(document.querySelector('#taller').textContent) && /Te falta un destornillador, una palanca o un alambre/.test(document.querySelector('#taller').textContent)));
  await pc.waitForTimeout(500); await foto(pc, '1-cerrado-que-hacer');
  // alarma
  await pc.evaluate(() => { juego.partida().mundo.azar = () => 0.3; }); await pc.click(boton('Romper el vidrio'));
  ver('romper el vidrio hace saltar la alarma', await hasta(pc, (id) => juego.partida().mundo.auto(id).alarma > 40, id));
  ver('titilan las luces', await hasta(pc, (id) => juego.autos.usados.get(id)?.guinos.isEnabled(), id));
  await pc.keyboard.press('KeyG'); await hasta(pc, (id) => juego.autos.usados.get(id)?.guinos.isEnabled(), id); await foto(pc, '2-alarma');
  ver('la E la calla en el capot', await hasta(pc, () => /Callar la alarma/.test(document.querySelector('#accion').textContent)), await cartel(pc));
  await pc.keyboard.press('KeyE'); ver('y se calla', await hasta(pc, (id) => { const a = juego.partida().mundo.auto(id); return !a.alarma && a.bateria === 2; }, id));
  await pc.evaluate(() => { const m = juego.partida().mundo; m.azar = () => m.r(); m.jugadores.get(juego.partida().yo).sangra = false; });   // que el corte del vidrio no lo mate a mitad de la prueba
  // la batería suelta: lo dice al subir
  await pc.keyboard.press('KeyV'); await hasta(pc, () => juego.manejo.id >= 0); await pc.evaluate((id) => { juego.partida().mundo.auto(id).contacto = true; }, id);
  await pc.keyboard.press('KeyG'); ver('adentro el panel dice que falta la batería', await hasta(pc, () => /Batería desconectada/.test(document.querySelector('#taller').textContent))); await pc.waitForTimeout(400); await foto(pc, '3-adentro-que-falta'); await pc.keyboard.press('KeyG');
  await pc.evaluate((id) => { juego.partida().mundo.auto(id).bateria = 1; }, id);
  ver('la E arranca', await hasta(pc, () => /Arrancar/.test(document.querySelector('#accion').textContent)), await cartel(pc));
  await pc.keyboard.press('KeyE'); ver('y queda en marcha', await hasta(pc, (id) => juego.partida().mundo.auto(id).prendido, id));
  ver('andando, la E es la bocina', await hasta(pc, () => /bocina/.test(document.querySelector('#accion').textContent)));
  await pc.evaluate(() => { window.oyo = 0; const s = juego.sonido, b = s.bocina.bind(s); s.bocina = (v) => { window.oyo++; b(v); }; }); await pc.keyboard.press('KeyE'); ver('y suena', await hasta(pc, () => window.oyo > 0));
  await pc.keyboard.press('KeyT'); await pc.waitForTimeout(400); await foto(pc, '4-adentro-opciones'); await pc.keyboard.press('KeyT');

  // de acompañante
  await otro.goto(enlace); await otro.waitForFunction(() => window.juego, null, { timeout: 150000 }); await otro.click('#entrar button');
  await otro.waitForSelector('#donde:not([hidden])', { timeout: 25000 }); await enPlaza(otro); await hasta(otro, () => juego.foto()?.yo, null, 25000);
  await pc.evaluate(() => { const m = juego.partida().mundo, i = m.jugadores.get('invitado-1'), q = juego.ciudad.libreCerca(juego.yo.x + Math.cos(juego.yo.r) * 1.8, juego.yo.z - Math.sin(juego.yo.r) * 1.8); i.x = q.x; i.z = q.z; });
  ver('al que está al lado le ofrece subir', await hasta(otro, () => /Subir con/.test(document.querySelector('#accion').textContent)), await cartel(otro)); await foto(otro, '5-subir-de-acompanante');
  await otro.keyboard.press('KeyE'); ver('va de acompañante y no se lo ve parado', await hasta(otro, () => juego.vistas.autos.va >= 0 && !juego.gente.vivos.get(juego.partida().yo).nodo.isEnabled()));
  const x0 = await otro.evaluate(() => ({ ...juego.yo })); await pc.keyboard.down('KeyW'); await pc.waitForTimeout(1500); await foto(otro, '6-de-acompanante'); await pc.keyboard.up('KeyW');
  const x1 = await otro.evaluate(() => ({ ...juego.yo })); ver('el auto lo lleva', Math.hypot(x1.x - x0.x, x1.z - x0.z) > 1.5, Math.hypot(x1.x - x0.x, x1.z - x0.z).toFixed(1));
  await pc.keyboard.down('Space'); await hasta(pc, () => juego.manejo.velocidad < 0.2); await pc.keyboard.up('Space'); await otro.waitForTimeout(700);
  await otro.keyboard.press('KeyV'); ver('la V lo baja al lado', await hasta(otro, () => juego.vistas.autos.va < 0 && juego.ciudad.entra(juego.yo.x, juego.yo.z) && juego.gente.vivos.get(juego.partida().yo).nodo.isEnabled()));

  // el dueño
  await pc.keyboard.press('KeyV'); await hasta(pc, () => juego.manejo.id < 0);
  const d = await pc.evaluate(() => {
    const { ciudad, yo } = juego, m = juego.partida().mundo, j = m.jugadores.get(juego.partida().yo), s = m.sistemas.autos;
    m.percibe = () => false; j.x = ciudad.autos[0].x; s.poblar([j]);
    const [id] = s.conDuenio.filter((id) => id % 5 > 1), a = ciudad.autos[id], q = ciudad.libreCerca(a.x + Math.cos(a.r) * 3, a.z - Math.sin(a.r) * 3);
    m.zombis.length = 0; j.x = yo.x = q.x; j.z = yo.z = q.z; s.nace(j); s.poblar([j]); s.poblar([j]);
    const z = m.zombis.find((z) => s.duenios.get(z.id) === id); juego.escena.giro = juego.escena.giroMeta; return { id, z: z.id };
  });
  await pc.evaluate((d) => { const z = juego.partida().mundo.zombis.find((z) => z.id === d.z), { yo, ciudad } = juego, q = ciudad.libreCerca(yo.x + 1.8, yo.z + 1.8); z.x = q.x; z.z = q.z; }, d);
  await pc.mouse.move(700, 250); ver('sobre el dueño se lee de qué auto son las llaves', await hasta(pc, () => [...document.querySelectorAll('.duenio')].some((e) => !e.hidden && /Llaves del/.test(e.textContent)))); await pc.waitForTimeout(500); await foto(pc, '7-duenio-con-llaves');

  // con los dedos
  await cel.goto(URL_); await cel.waitForFunction(() => window.juego, null, { timeout: 150000 }); await cel.tap('#solo'); await enPlaza(cel); await hasta(cel, () => juego.foto()?.yo);
  id = await alLado(cel, { contacto: true, cerrado: false }, 0); await hasta(cel, () => !document.querySelector('#t-taller').hidden);
  await cel.tap('#t-taller'); await hasta(cel, () => !document.querySelector('#taller').hidden); await cel.waitForTimeout(600); await foto(cel, '8-celular-panel');
  ver('celular: el panel dice que la llave está puesta', /Puesta en el contacto/.test(await cel.textContent('#taller'))); await cel.tap('#taller header button'); await cel.waitForTimeout(300);
  await cel.tap('#t-auto'); ver('celular: sube y arranca solo', await hasta(cel, (id) => juego.partida().mundo.auto(id).prendido, id)); await cel.waitForTimeout(500);
  const tapados = await cel.evaluate(() => { const l = ['accion', 'mas-acciones', 't-acelera', 't-frena', 't-auto', 't-taller', 't-linterna', 't-mochila', 't-girar', 't-pausa', 'mini'].map((i) => document.getElementById(i)).filter((e) => e?.getClientRects().length).map((e) => [e.id, e.getBoundingClientRect()]); return l.flatMap(([a, p], i) => l.slice(i + 1).filter(([, q]) => p.left < q.right - 1 && q.left < p.right - 1 && p.top < q.bottom - 1 && q.top < p.bottom - 1).map(([b]) => `${a}/${b}`)); });
  ver('celular: el cartel y el ⋯ no tapan los pedales', !tapados.some((t) => /accion/.test(t)), tapados.join(' ')); await foto(cel, '9-celular-manejando');
  await cel.tap('#mas-acciones'); ver('celular: la lista entra en la pantalla', await hasta(cel, () => { const r = document.querySelector('#acciones').getBoundingClientRect(); return r.height > 40 && r.top >= 0 && r.bottom <= innerHeight; })); await cel.waitForTimeout(300); await foto(cel, '10-celular-lista');
  await cel.tap('#acciones button:has-text("Apagar")'); ver('celular: apaga el motor', await hasta(cel, (id) => !juego.partida().mundo.auto(id).prendido, id));
} catch (e) { ver('la prueba llegó al final', false, e.message); }
for (const [n, p] of [['la computadora', pc], ['el invitado', otro], ['el celular', cel]]) ver(`sin errores en ${n}`, !p.errores.length, p.errores.slice(0, 3).join(' | '));
await Promise.race([nav.close(), new Promise((r) => setTimeout(r, 4000))]);
process.exit(mal ? 1 : 0);
