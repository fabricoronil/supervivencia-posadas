// Prueba en pantalla: girar e inclinar la cámara con mouse y touchpad, y que solo se vea lo que ve el personaje.
// Antes: npm run dev. Uso: node pruebas/camara.mjs [carpeta para las fotos]
import { abrir, enPlaza, URL_ } from './nav.mjs';
const D = process.argv[2], { nav, ps: [p] } = await abrir(1, 1280, 720);
let mal = 0;
const ver = (n, ok, x = '') => { console.log(ok ? '✓' : '✗', n, x); if (!ok) mal++; };
const foto = (n) => D && p.screenshot({ path: `${D}/${n}.png` });
const hasta = async (f, x, ms = 12000) => { try { await p.waitForFunction(f, x, { timeout: ms }); return true; } catch { return false; } };
const cam = () => p.evaluate(() => { const e = juego.escena, c = e.camara.position, y = juego.yo; return { giro: e.giroMeta, lejos: e.distanciaMeta, incl: e.inclinacion().incl, mira: y.r, x: c.x - y.x, z: c.z - y.z }; });
const arrastrar = async (dx, dy) => { await p.mouse.move(640, 360); await p.mouse.down({ button: 'right' }); await p.mouse.move(640 + dx, 360 + dy, { steps: 8 }); await p.mouse.up({ button: 'right' }); };
// lo que manda un touchpad con dos dedos
const dosDedos = (deltaX, deltaY, extra = {}) => p.evaluate(([deltaX, deltaY, extra]) => { const e = new WheelEvent('wheel', { deltaX, deltaY, cancelable: true, bubbles: true, ...extra }); document.querySelector('#lienzo').dispatchEvent(e); }, [deltaX, deltaY, extra]);
try {
  await p.goto(URL_, { timeout: 90000 });
  await p.waitForFunction(() => window.juego, null, { timeout: 120000 });
  await p.click('#solo'); await enPlaza(p);
  await hasta(() => juego.foto()?.yo);
  await p.evaluate(() => { const m = juego.partida().mundo; m.poblar = () => {}; m.zombis.length = 0; m.hora = 15; window.pedidos = []; const a = juego.partida(), o = a.orden.bind(a); a.orden = (q) => { pedidos.push(q.o); o(q); }; });

  // ---------- la cámara
  const a = await cam();
  await arrastrar(300, 0); const b = await cam();
  ver('arrastrar con el derecho gira', Math.abs(b.giro - a.giro - 1.8) < 0.1, (b.giro - a.giro).toFixed(2));
  ver('y girando no empuja', !(await p.evaluate(() => pedidos.includes('empujar'))));
  for (let i = 0; i < 4; i++) await arrastrar(400, 0);
  ver('se puede dar la vuelta entera', (await cam()).giro - a.giro > Math.PI * 2);
  await arrastrar(0, -300); const c = await cam(); ver('hacia arriba la acuesta, con un tope', c.incl < b.incl && c.incl >= 0.299, c.incl.toFixed(2));
  await arrastrar(0, 340); await arrastrar(0, 340); const d = await cam(); ver('hacia abajo no pasa de la altura de siempre', d.incl <= 0.7201, d.incl.toFixed(2));
  await arrastrar(0, -20); ver('en el tope responde enseguida', (await cam()).incl < d.incl - 0.03);
  await p.mouse.click(640, 300, { button: 'right' }); ver('un clic derecho corto empuja', await hasta(() => pedidos.includes('empujar')));
  const e = await cam(); await p.mouse.wheel(0, 240); await p.waitForTimeout(300); const f = await cam();
  ver('la rueda aleja y no gira', f.lejos > e.lejos && f.giro === e.giro);
  await dosDedos(-40, 7); const g = await cam(); ver('dos dedos en el touchpad giran y no acercan', g.giro > f.giro + 0.1 && g.lejos === f.lejos);
  await dosDedos(0, -5, { ctrlKey: true }); ver('pellizcar en el touchpad acerca', (await cam()).lejos < g.lejos);

  // ---------- lo que se ve: un zombi en la habitación de al lado, y otro en la misma
  const s = await p.evaluate(() => {
    const c = juego.ciudad, casa = c.interiores.filter((i) => i.clase === 'casa' && i.cuartos.length > 4).sort((a, b) => Math.hypot(a.caja.cx, a.caja.cz) - Math.hypot(b.caja.cx, b.caja.cz))[1];
    const pu = c.puertas[casa.puertas[0]]; for (const id of casa.puertas) c.ponerPuerta(id, 0);   // antes de buscar lugar: nadie puede quedar en el marco
    const libres = []; const { cx, cz, largo } = casa.caja;
    for (let x = cx - largo; x < cx + largo; x += 0.7) for (let z = cz - largo; z < cz + largo; z += 0.7) if (c.interiorEn(x, z) === casa && c.entra(x, z)) libres.push({ x, z });
    const yo = libres.sort((a, b) => Math.hypot(a.x - pu.x, a.z - pu.z) - Math.hypot(b.x - pu.x, b.z - pu.z))[2], l = (q) => Math.hypot(q.x - yo.x, q.z - yo.z);
    const ve = (q) => { for (let i = 1; i < 60; i++) if (c.en(yo.x + ((q.x - yo.x) * i) / 60, yo.z + ((q.z - yo.z) * i) / 60) & 2) return false; return true; };
    const misma = libres.find((q) => l(q) > 1.8 && l(q) < 4 && ve(q)), otra = libres.find((q) => l(q) > 2.5 && l(q) < 5 && !ve(q));
    const m = juego.partida().mundo, j = m.jugadores.get(juego.partida().yo); m.pasoZombi = () => {};
    Object.assign(j, yo, { vida: 100 }); Object.assign(juego.yo, yo);
    const z1 = m.crearZombi(misma.x, misma.z).id, z2 = m.crearZombi(otra.x, otra.z).id; j.gracia = 99;
    return { yo, misma, otra, z1, z2, puerta: pu };
  });
  // el mouse, en el rumbo del que se quiere mirar
  const mirar = async (q) => { const r = await p.evaluate(([q, yo]) => Math.atan2(q.x - yo.x, q.z - yo.z) - juego.escena.giro, [q, s.yo]); await p.mouse.move(640 + Math.sin(r) * 250, 380 - Math.cos(r) * 200); };
  const seVe = (id) => hasta((id) => juego.horda.vivos.get(id)?.malla.isEnabled(), id, 5000);
  await mirar(s.misma); ver('se ve al que está en la misma habitación', await seVe(s.z1)); await foto('7-zombi-misma-habitacion');
  await mirar(s.otra); await p.waitForTimeout(1500);
  ver('no se ve al de atrás de la pared aunque se mire hacia ahí', !(await p.evaluate((id) => juego.horda.vivos.get(id).malla.isEnabled(), s.z2)));
  for (const [i, dx] of [0, 260, 260, 260].entries()) { if (dx) await arrastrar(dx, i % 2 ? -160 : 160); await p.waitForTimeout(500); ver(`y desde el ángulo ${i + 1} tampoco`, !(await p.evaluate((id) => juego.horda.vivos.get(id).malla.isEnabled(), s.z2))); await foto(`8-angulo-${i + 1}`); }
} catch (e) { ver('la prueba llegó al final', false, e.message); }
ver('sin errores', !p.errores.length, p.errores.slice(0, 3).join(' | '));
await Promise.race([nav.close(), new Promise((r) => setTimeout(r, 4000))]);
process.exit(mal ? 1 : 0);
