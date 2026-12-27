// Juega de verdad: tres navegadores invisibles, uno hospeda y dos entran con el enlace. Usa teclado y mouse.
// Antes hay que tener el juego corriendo (npm run dev). Uso: node pruebas/jugar.mjs [carpeta para las fotos]
import { abrir, URL_ } from './nav.mjs';
const D = process.argv[2]; const { nav, ps: [a, b, c] } = await abrir(3, 1000, 562); let mal = 0;
const ver = (n, ok, x = '') => { console.log(ok ? '✓' : '✗', n, x); if (!ok) mal++; }; const foto = (p, n) => D && p.screenshot({ path: `${D}/${n}.png` });
const listo = (p) => p.waitForFunction(() => window.juego, null, { timeout: 40000 });
const hasta = async (p, f, x, ms = 8000) => { try { await p.waitForFunction(f, x, { timeout: ms }); return true; } catch { return false; } };
// el anfitrión puede mover gente y poner zombis para la prueba
const llevar = (id, x, z) => a.evaluate(([id, x, z]) => { const j = juego.partida().mundo.jugadores.get(id), q = juego.ciudad.libreCerca(x, z); j.x = q.x; j.z = q.z; j.vida = 100; }, [id, x, z]);
try {
  await a.goto(URL_); await listo(a); await a.fill('#nombre', 'Fabri'); await a.click('#hospedar');
  ver('se abre la partida con código y enlace', await hasta(a, () => juego.partida()?.codigo && !document.querySelector('#invitacion').hidden, null, 20000));
  const enlace = await a.inputValue('#enlace'); await a.click('#seguir'); await a.evaluate(() => { const m = juego.partida().mundo; m.poblar = () => {}; m.zombis.length = 0; });
  for (const [p, n, i] of [[b, 'Primo', 1], [c, 'Prima', 3]]) { await p.goto(enlace); await listo(p); await p.fill('#nombre', n); await p.click(`#personajes button:nth-child(${i + 1})`); await p.click('#entrar button'); ver(`${n} entra con el enlace`, await hasta(p, () => juego.foto()?.yo, null, 25000), await p.textContent('#menu-aviso')); }
  ver('los tres se ven entre sí', (await Promise.all([a, b, c].map((p) => hasta(p, () => juego.gente.vivos.size === 3)))).every(Boolean));
  await a.evaluate(() => { const m = juego.partida().mundo; for (const [i, j] of [...m.jugadores.values()].entries()) { const q = juego.ciudad.libreCerca(-4 + i * 2, 3); j.x = q.x; j.z = q.z; j.vida = 100; } }); await a.waitForTimeout(900);
  // moverse con el teclado y que los demás lo vean
  const antes = await b.evaluate(() => ({ ...juego.yo })); await b.keyboard.down('ShiftLeft'); await b.keyboard.down('KeyW'); await b.waitForTimeout(700); await b.keyboard.up('KeyW'); await b.keyboard.up('ShiftLeft'); await b.waitForTimeout(700);
  const [yo, visto] = [await b.evaluate(() => ({ ...juego.yo })), await a.evaluate(() => { const p = juego.gente.vivos.get('invitado-1'); return { x: p.x, z: p.z }; })];
  ver('el primo corre', Math.hypot(yo.x - antes.x, yo.z - antes.z) > 1.5); ver('y el anfitrión lo ve en el mismo lugar', Math.hypot(yo.x - visto.x, yo.z - visto.z) < 0.4);
  await llevar('invitado-1', -2, 3); await a.waitForTimeout(400); await foto(a, 'tres-juntos');
  // el invitado mata un zombi con el mouse
  await a.evaluate(() => { const m = juego.partida().mundo, j = m.jugadores.get('invitado-1'), z = m.crearZombi(j.x + 1.2, j.z + 1.2); z.vida = 20; z.pausa = 5; }); await b.waitForTimeout(500);
  await b.mouse.move(500, 200); await b.mouse.down(); await b.waitForTimeout(400); await b.mouse.up(); ver('el invitado baja un zombi', await hasta(a, () => juego.partida().mundo.jugadores.get('invitado-1').matados === 1)); 
  // revisar un almacén con la E, agarrar todo y comer
  const s = await a.evaluate(() => juego.ciudad.saqueables.filter((s) => s.tipo === 'almacen').sort((p, q) => Math.hypot(p.x, p.z) - Math.hypot(q.x, q.z))[0]); await llevar('invitado-1', s.x, s.z);
  ver('aparece el cartel para revisar', await hasta(b, () => !document.querySelector('#accion').hidden)); await b.keyboard.down('KeyE'); ver('se abre lo que hay adentro', await hasta(b, () => juego.foto().yo.abierto)); await b.keyboard.up('KeyE'); await b.waitForTimeout(300); await foto(b, 'saqueo');
  const n0 = await b.evaluate(() => juego.foto().yo.mochila.length); await b.click('#todo'); ver('y pasa a la mochila', await hasta(b, (n) => juego.foto().yo.mochila.length !== n || !juego.foto().yo.abierto, n0));
  await b.keyboard.press('KeyI'); await b.waitForTimeout(300); const h = await b.evaluate(() => juego.foto().yo.hambre); await b.click('#mochila button:has-text("Chipa")'); ver('comer chipa saca el hambre', await hasta(b, (h) => juego.foto().yo.hambre > h + 10, h));
  // misión compartida
  await a.evaluate(() => { const m = juego.partida().mundo; m.jugadores.get('invitado-2').mochila.push({ o: 'lata', n: 3 }, { o: 'agua', n: 2 }); }); ver('lo que junta uno suma para todos', await hasta(a, () => juego.foto().misiones[0].paso === 2));
  await a.evaluate(() => { const m = juego.partida().mundo; m.misiones[0].cuenta = 3; }); ver('la misión cumplida les llega a los tres', (await Promise.all([a, b, c].map((p) => hasta(p, () => juego.foto().misiones[0].hecha)))).every(Boolean)); await foto(c, 'mision');
  await a.keyboard.press('KeyM'); await a.waitForTimeout(400); await foto(a, 'mapa'); await a.keyboard.press('KeyM');
  // morir y volver
  await a.evaluate(() => { const j = juego.partida().mundo.jugadores.get('invitado-2'); j.vida = 0.01; j.sangra = true; }); ver('al morir sale el cartel', await hasta(c, () => !document.querySelector('#muerte').hidden)); await c.waitForTimeout(900); await foto(c, 'muerte'); await c.click('#revivir'); ver('y puede volver a empezar', await hasta(c, () => document.querySelector('#muerte').hidden));
  await c.close(); ver('si uno se va, los demás siguen', await hasta(a, () => juego.gente.vivos.size === 2, null, 15000));
  await a.keyboard.press('Escape'); await a.click('#salir'); ver('si se va el anfitrión, avisa', await hasta(b, () => !document.querySelector('#menu').hidden && /anfitri/.test(document.querySelector('#menu-aviso').textContent), null, 15000));
  await b.fill('#sala-codigo', 'ZZZZZZ'); await b.click('#entrar button'); ver('un código equivocado se explica', await hasta(b, () => /No hay ninguna partida/.test(document.querySelector('#menu-aviso').textContent), null, 20000));
} catch (e) { ver('la prueba llegó al final', false, e.message); }
for (const [n, p] of [['a', a], ['b', b], ['c', c]]) ver(`sin errores en ${n}`, !p.errores.filter((e) => !/Could not connect to peer/.test(e)).length, p.errores.slice(0, 3).join(' | '));
await Promise.race([nav.close(), new Promise((r) => setTimeout(r, 4000))]); process.exit(mal ? 1 : 0);
