// Lo nuevo de verdad, en pantalla: inventario, ropa puesta, zombi en el piso, salud, tapiar y el auto cerrado, chocado y pinchado.
// Antes hay que tener el juego corriendo (npm run dev). Uso: node pruebas/realismo.mjs [carpeta para las fotos] [computadora | celular]
import { abrir, enPlaza, URL_ } from './nav.mjs';

const D = process.argv[2], SOLO = process.argv[3];
let mal = 0;
const ver = (n, ok, x = '') => { console.log(ok ? '✓' : '✗', n, x); if (!ok) mal++; };
const hasta = async (p, f, x, ms = 8000) => { try { await p.waitForFunction(f, x, { timeout: ms }); return true; } catch { return false; } };
const foto = (p, n) => D && p.screenshot({ path: `${D}/${n}.png` });
const { nav, ps: [pc] } = await abrir(1, 1280, 720);
const contexto = await nav.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const cel = await contexto.newPage();
cel.errores = [];
cel.on('pageerror', (e) => cel.errores.push(String(e.stack || e)));

const empezar = async (p) => {
  await p.goto(URL_);
  await p.waitForFunction(() => window.juego, null, { timeout: 60000 });
  if (p === cel) await p.tap('#solo'); else await p.click('#solo');
  await enPlaza(p);
  await hasta(p, () => juego.foto()?.yo);
  await p.evaluate(() => { const m = juego.partida().mundo; m.poblar = () => {}; m.zombis.length = 0; m.hora = 13; window.j = m.jugadores.get(juego.partida().yo); window.m = m; juego.escena.distanciaMeta = 11; });
};
const cerrado = (p) => p.evaluate(() => {
  const { ciudad, yo } = juego;
  const libre = (a) => { for (let d = 3.5; d < 45; d += 0.5) for (const k of [-1, 0, 1]) if (ciudad.solido(a.x + Math.sin(a.r) * d + Math.cos(a.r) * k, a.z + Math.cos(a.r) * d - Math.sin(a.r) * k)) return d; return 45; };
  const a = ciudad.autos.map((a) => ({ a, d: libre(a) })).sort((p, q) => q.d - p.d)[0].a, q = [-1, 1].map((l) => ({ x: a.x + Math.cos(a.r) * 1.7 * l, z: a.z - Math.sin(a.r) * 1.7 * l })).find((q) => ciudad.entra(q.x, q.z)) ?? ciudad.libreCerca(a.x, a.z);
  j.x = yo.x = q.x; j.z = yo.z = q.z; j.vida = 100;
  Object.assign(m.auto(a.id), { cerrado: true, puente: false, contacto: false, bateria: 1, motor: 90, ruedas: [0, 0, 0, 0], nafta: 60, vidrioRoto: false });
  return a.id;
});
/** Nada de un panel queda afuera de la pantalla ni es chico para el dedo. */
const entra = (p, s) => p.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(), b = [...document.querySelectorAll(`${s} button`)].filter((b) => b.getClientRects().length).map((b) => b.getBoundingClientRect()); return r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight && document.querySelector(s).scrollWidth <= document.querySelector(s).clientWidth + 1 && (!document.body.classList.contains('tactil') || b.every((q) => q.height >= 43.5)); }, s);

async function computadora() {
  const p = pc;
  await empezar(p);
  ver('se arranca sin nada', await hasta(p, () => juego.foto().yo.mochila.length === 0 && /mano limpia/.test(document.querySelector('#arma').textContent)));
  await p.waitForTimeout(700); await foto(p, '1-sin-nada');
  // empujar hasta que uno caiga, y sacarle la ropa
  await p.evaluate(() => { const z = m.crearZombi(j.x + 1, j.z - 0.4); z.modelo = 5; z.id = 902; z.pausa = 30; z.vida = 60; z.estado = 'caido'; z.piso = 60; });
  await p.waitForTimeout(1300); await foto(p, '2-zombi-en-el-piso');
  await p.evaluate(() => { const z = m.zombis[0]; z.vida = 1; j.aguante = 100; juego.partida().orden({ o: 'golpe', r: Math.atan2(z.x - j.x, z.z - j.z) }); });
  ver('el del piso muere pisado y queda su cuerpo', await hasta(p, () => juego.foto().bolsos.some((b) => b.c)));
  await p.evaluate(() => { m.sueltos.get(m.zombis[0].cuerpo).cosas = [{ o: 'camisa', n: 1, uso: 70, c: 0xb05830 }, { o: 'pantalon', n: 1, uso: 55, c: 0x2c3e64 }, { o: 'mochilita', n: 1, uso: 80, c: 0x565c34 }, { o: 'gorra', n: 1, uso: 60, c: 0x962824 }, { o: 'pastillas', n: 1 }, { o: 'llaveauto', n: 1, de: 3 }]; });
  await hasta(p, () => /Zombi caído/.test(document.querySelector('#accion').textContent));
  await p.keyboard.press('KeyE'); ver('se revisa al zombi caído', await hasta(p, () => juego.foto().yo.abierto?.tipo === 'cuerpo')); await p.waitForTimeout(300); await foto(p, '3-ropa-del-zombi');
  await p.keyboard.press('KeyE'); await hasta(p, () => juego.foto().yo.mochila.length > 3);
  await p.evaluate(() => { juego.partida().orden({ o: 'cerrar' }); }); await p.waitForTimeout(200);
  await p.keyboard.press('KeyI');
  for (const n of ['Camisa', 'Pantalón', 'Mochila chica', 'Gorra']) { await p.click(`#mochila button:has-text("${n}")`); await p.waitForTimeout(350); }
  ver('se viste con un clic', await p.evaluate(() => Object.keys(juego.foto().yo.ropa).length === 4));
  ver('y se ve en el personaje', await hasta(p, () => juego.gente.vivos.get('anfitrion').cuerpo.material.name === 'vestido'));
  ver('y también en el de la mochila', await hasta(p, () => juego.hud.ficha.retrato.cuerpo?.malla.material.name === 'vestido', null, 15000));
  await p.evaluate(() => { for (const [o, n] of [['bate', 1], ['chipa', 3], ['agua', 2], ['venda', 2], ['trapo', 3], ['alcohol', 1], ['tabla', 2], ['clavos', 1], ['martillo', 1]]) j.mochila.push({ o, n, ...(o === 'bate' || o === 'martillo' ? { uso: 40 } : {}) }); j.arma = j.mochila.findIndex((c) => c.o === 'bate'); });
  await p.waitForTimeout(700); await foto(p, '4-mochila-y-ropa'); ver('la mochila entra en la pantalla', await entra(p, '#bolsillos'));
  // salud
  await p.evaluate(() => { const h = { limpia: false, pastilla: false, tapada: false }; j.salud.heridas.push({ zona: 'brazos', mordida: false, riesgo: 25, falta: 100, ...h }, { zona: 'piernas', mordida: true, riesgo: 100, falta: 110, ...h }); Object.assign(j.salud, { infectado: true, fiebre: 22 }); j.sangra = true; j.saber.puntos = 3; j.saber.niveles.pelea = 2; j.saber.exp = 24; });
  await p.click('#pestanias button:nth-child(2)'); await p.waitForTimeout(300); await foto(p, '5-salud');
  await p.click('#p-salud button:has-text("Antibióticos")'); ver('los antibióticos bajan el riesgo', await hasta(p, () => juego.foto().yo.salud.heridas[0].riesgo < 10));
  await p.click('#pestanias button:nth-child(3)'); await p.waitForTimeout(200); await foto(p, '6-habilidades');
  await p.click('#p-saber button.mas >> nth=1'); ver('gasta un punto en Fuerza', await hasta(p, () => juego.foto().yo.saber.niveles.fuerza === 1));
  // tapiar
  await p.evaluate(() => { const c = juego.ciudad, i = c.interiores.filter((i) => i.clase === 'casa').sort((p, q) => Math.hypot(p.caja.cx, p.caja.cz) - Math.hypot(q.caja.cx, q.caja.cz))[0], q = c.puertas[i.puertas[0]]; c.ponerPuerta(q.id, 0); j.x = juego.yo.x = q.x + q.nx * 1.4; j.z = juego.yo.z = q.z + q.nz * 1.4; juego.escena.giro = juego.escena.giroMeta = Math.atan2(-q.nx, -q.nz); j.sangra = false; });
  await p.click('#pestanias button:nth-child(4)'); await p.waitForTimeout(300); await foto(p, '7-fabricar');
  await p.click('#p-fabricar .fila-ficha:has-text("Tapiar") button'); ver('se ve la barrita de lo que está haciendo', await hasta(p, () => !document.querySelector('#tarea').hidden && /Tapiar/.test(document.querySelector('#tarea').textContent)));
  ver('tapia la puerta', await hasta(p, () => juego.foto().tapias.length === 1, null, 9000)); await p.keyboard.press('KeyI'); await p.waitForTimeout(500); await foto(p, '8-puerta-tapiada');
  // el auto
  const id = await cerrado(p); await p.waitForTimeout(500); await p.keyboard.press('KeyV');
  ver('cerrado no se sube, y se abre el panel', await hasta(p, () => !document.querySelector('#taller').hidden && juego.manejo.id < 0)); await p.waitForTimeout(600); await foto(p, '9-auto-cerrado');
  await p.click('#taller button:has-text("Romper el vidrio")'); ver('se rompe el vidrio y abre', await hasta(p, () => !m.auto(juego.manejo.cerca).cerrado)); await p.keyboard.press('KeyG');
  await p.keyboard.press('KeyV'); await hasta(p, () => juego.manejo.id >= 0); await p.keyboard.down('KeyW'); await p.waitForTimeout(700); ver('sin llave no arranca', await p.evaluate(() => juego.manejo.velocidad < 0.2)); await p.keyboard.up('KeyW');
  await p.evaluate((id) => { m.auto(id).puente = true; j.sangra = false; j.vida = 100; }, id); await p.waitForTimeout(300); await p.keyboard.down('KeyW');
  ver('con el puente anda', await hasta(p, () => juego.manejo.velocidad > 3, null, 30000)); const motor = await p.evaluate((id) => m.auto(id).motor, id);
  // un obstáculo de verdad: lo que sea que haya más adelante
  ver('el choque rompe el motor y lastima', await hasta(p, ([id, motor]) => { j.sangra = false; juego.manejo.marcha.vel = Math.max(13, juego.manejo.marcha.vel); window.golpe = Math.max(window.golpe ?? 0, juego.manejo.aturdido); return m.auto(id).motor < motor - 6; }, [id, motor], 40000)); await foto(p, '10-choque'); await p.keyboard.up('KeyW');
  await p.evaluate((id) => { Object.assign(m.auto(id), { motor: 4, chapa: 85, ruedas: [1, 0, 0, 0] }); }, id); await p.waitForTimeout(1500); await foto(p, '11-auto-roto');
  const tablero = await p.textContent('#arma');
  ver('fundido, el tablero dice que no arranca', /no arranca/.test(tablero), tablero);
  await p.evaluate(() => { juego.manejo.marcha.vel = 0; }); await p.waitForTimeout(300); await p.keyboard.press('KeyV'); await hasta(p, () => juego.manejo.id < 0); await p.evaluate((id) => { juego.escena.giro = juego.escena.giroMeta = m.auto(id).r + 2.6; juego.escena.distanciaMeta = 8; }, id); await p.waitForTimeout(1500); await foto(p, '12-auto-abollado');
}
async function celular() {
  const p = cel, cdp = await contexto.newCDPSession(p);
  const tocar = async (s) => { const r = await p.locator(s).first().boundingBox(), q = { id: 5, x: r.x + r.width / 2, y: r.y + r.height / 2 }; await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [q] }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); };
  await empezar(p);
  await p.evaluate(() => { j.ropa = { torso: { o: 'campera', n: 1, uso: 70, c: 0x345c3c }, espalda: { o: 'mochilon', n: 1, uso: 90, c: 0x3c5280 } }; for (const [o, n] of [['bate', 1], ['chipa', 3], ['agua', 2], ['venda', 2], ['alcohol', 1], ['destornillador', 1]]) j.mochila.push({ o, n, ...(o === 'bate' || o === 'destornillador' ? { uso: 20 } : {}) }); j.arma = 0; });
  await p.waitForTimeout(500); await tocar('#t-mochila'); await p.waitForTimeout(500);
  for (const [w, h, n] of [[844, 390, 'acostado'], [667, 375, 'chico'], [390, 844, 'parado']]) {
    await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(500);
    for (const k of [1, 2, 3, 4]) { await p.tap(`#pestanias button:nth-child(${k})`); await p.waitForTimeout(150); const ok = await entra(p, '#bolsillos'); ver(`celular ${n}: la pestaña ${k} entra`, ok); if (k === 1 || n === 'acostado') await foto(p, `c-${n}-${k}`); }
  }
  await p.tap('#t-cerrar'); await p.waitForTimeout(700);
  await cerrado(p); await hasta(p, () => !document.querySelector('#t-taller').hidden);
  for (const [w, h, n] of [[390, 844, 'parado'], [667, 375, 'chico'], [844, 390, 'acostado']]) {
    await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(500);
    const chocan = await p.evaluate(() => { const l = ['t-taller', 't-auto', 't-golpe', 't-mochila', 't-linterna', 't-girar', 't-empujar', 't-pausa', 'q-comer', 'q-tomar', 'q-curar', 'q-arma', 'mini', 'accion'].map((i) => [i, document.getElementById(i)]).filter(([, e]) => e.getClientRects().length).map(([i, e]) => [i, e.getBoundingClientRect()]), t = l[0][1]; return l.slice(1).filter(([, q]) => t.left < q.right && q.left < t.right && t.top < q.bottom && q.top < t.bottom).filter(([, q]) => Math.hypot((t.left + t.right - q.left - q.right) / 2, (t.top + t.bottom - q.top - q.bottom) / 2) < (t.width + q.width) / 2 + 2).map(([i]) => i); });
    ver(`celular ${n}: el botón del auto no tapa a otros`, !chocan.length, chocan.join(' '));
    if (n !== 'chico') await foto(p, `c-auto-${n}`);
  }
  await tocar('#t-taller'); ver('🔧 abre el panel del auto', await hasta(p, () => !document.querySelector('#taller').hidden)); await p.waitForTimeout(500); ver('ese toque no aprieta nada del panel', await p.evaluate(() => !j.tarea)); ver('el panel entra', await entra(p, '#taller')); await foto(p, 'c-taller');
  await p.tap('#taller button:has-text("Romper")'); ver('y con un toque rompe el vidrio', await hasta(p, () => !m.auto(juego.manejo.cerca).cerrado));
}
for (const [n, f] of [['computadora', computadora], ['celular', celular]].filter(([n]) => !SOLO || n === SOLO)) { try { await f(); } catch (e) { ver(`${n}: la prueba llegó al final`, false, e.message); await foto(n === 'celular' ? cel : pc, `error-${n}`); } }
ver('sin errores en la computadora', !pc.errores.length, pc.errores.slice(0, 3).join(' | '));
ver('sin errores en el celular', !cel.errores.length, cel.errores.slice(0, 3).join(' | '));
await Promise.race([nav.close(), new Promise((r) => setTimeout(r, 4000))]);
process.exit(mal ? 1 : 0);
