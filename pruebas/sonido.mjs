// Prueba los sonidos sin parlantes: que nada quede trabado y que cada cosa suene cuando tiene que sonar.
// Antes hay que tener el juego corriendo (npm run dev). Uso: node pruebas/sonido.mjs
import { abrir, URL_ } from './nav.mjs';
let mal = 0;
const ver = (n, ok, x = '') => { console.log(ok ? '✓' : '✗', n, x); if (!ok) mal++; };
const { nav, ps: [p] } = await abrir(1, 1000, 562);
const hasta = async (f, x, ms = 8000) => { try { await p.waitForFunction(f, x, { timeout: ms }); return true; } catch { return false; } };
try {
  // se espía desde afuera: en la pantalla de carga todavía no existe `juego`
  await p.addInitScript(() => { const f = AudioBufferSourceNode.prototype.start; AudioBufferSourceNode.prototype.start = function (...a) { if (this.loop && this.buffer?.duration > 20) window.temaEnCarga ??= !window.juego; return f.apply(this, a); }; });
  await p.goto(URL_, { waitUntil: 'commit' });
  await p.waitForTimeout(600);
  await p.mouse.click(700, 500);
  await p.waitForFunction(() => window.juego, null, { timeout: 60000 });
  ver('la música ya suena en la pantalla de carga', await p.evaluate(() => window.temaEnCarga === true));
  // el menú: la música arranca con el primer toque, porque antes el navegador no deja
  await p.click('#nombre');
  ver('en el menú suena su tema', await hasta(() => juego.sonido.banda.sonando.join() === 'menu', null, 15000));
  const pico = await p.evaluate(async () => {
    const s = juego.sonido, a = s.c.createAnalyser(), d = new Float32Array(a.fftSize = 8192);
    s.volumenBanda.connect(a);
    let m = 0;
    for (let i = 0; i < 25; i++) { await new Promise((r) => setTimeout(r, 120)); a.getFloatTimeDomainData(d); for (const q of d) m = Math.max(m, Math.abs(q)); }
    return m;
  });
  ver('y se oye de verdad, ni bajito ni saturado', pico > 0.2 && pico < 1, pico.toFixed(2));
  await p.click('#musica-menu');
  ver('se puede apagar la música sola', await p.evaluate(() => !juego.sonido.musica && juego.sonido.si && /no$/.test(document.querySelector('#musica-menu').textContent)));
  await p.click('#musica-menu');
  await p.evaluate(() => document.querySelector('#donde-azar
donde-menu-azar')?.click());   // si el menú pide elegir dónde aparecer
  await p.click('#solo');
  await hasta(() => juego.foto()?.yo, null, 20000);
  await p.evaluate(() => {
    const m = juego.partida().mundo; m.poblar = () => {}; m.zombis.length = 0;
    window.veces = {};
    const s = juego.sonido;
    for (const k of Object.getOwnPropertyNames(Object.getPrototypeOf(s))) if (typeof s[k] === 'function' && k !== 'constructor') { const f = s[k]; s[k] = function (...a) { veces[k] = (veces[k] ?? 0) + 1; return f.apply(this, a); }; }
  });
  const cuantos = (k) => p.evaluate((k) => veces[k] ?? 0, k);
  const sigue = async (k) => { await p.waitForTimeout(900); const a = await cuantos(k); await p.waitForTimeout(2200); return (await cuantos(k)) - a; };

  ver('en la calle cambia el tema', await hasta(() => juego.sonido.banda.sonando.join() === 'calle', null, 25000), await p.evaluate(() => juego.sonido.banda.sonando.join()));
  ver('están las grabaciones de golpes y voces', await hasta(() => juego.sonido.voces.b, null, 10000));

  await p.mouse.move(600, 250);
  await p.mouse.down(); await p.waitForTimeout(60); await p.mouse.up();
  ver('un clic, un golpe', (await cuantos('swing')) === 1 && (await sigue('swing')) === 0, await cuantos('swing'));

  // el navegador cancela el clic (un arrastre, un gesto) y nunca avisa que se soltó
  await p.evaluate(() => { const l = document.querySelector('#lienzo'); l.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, buttons: 1 })); l.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true })); });
  ver('si el clic se cancela, no sigue pegando solo', (await sigue('swing')) === 0);
  await p.mouse.down(); await p.mouse.up();
  await p.evaluate(() => { const l = document.querySelector('#lienzo'); l.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, buttons: 1 })); });
  await p.mouse.move(610, 260);
  ver('si se perdió el aviso, al mover el mouse suelta', (await sigue('swing')) === 0);
  await p.mouse.down(); await p.mouse.up();
  await p.keyboard.down('Meta'); await p.evaluate(() => dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', metaKey: true }))); await p.keyboard.up('Meta');
  ver('la barra espaciadora con Cmd no queda apretada', (await sigue('swing')) === 0);

  // un zombi de verdad: se le pega y él pega
  const zombi = (vida, corre) => p.evaluate(([vida, corre]) => {
    const m = juego.partida().mundo, j = m.jugadores.get('anfitrion');
    m.zombis.length = 0; Object.assign(j, { vida: 100, aguante: 100 });
    const z = m.crearZombi(j.x + Math.sin(j.r) * 1.1, j.z + Math.cos(j.r) * 1.1);
    Object.assign(z, { vida, vidaMax: vida, corre, vel: corre ? 3.4 : 1.3, pausa: 0.2 });
  }, [vida, corre]);
  await zombi(4000, false);
  const [i0, s0] = [await cuantos('impacto'), await cuantos('swing')];
  await p.evaluate(() => { const m = juego.partida().mundo; const f = m.golpear; m.golpear = function (j) { const z = m.zombis[0]; if (z) j.r = Math.atan2(z.x - j.x, z.z - j.z); return f.call(this, j); }; });
  await p.keyboard.press('Space', { delay: 60 });
  await p.waitForTimeout(500);
  const [i1, s1] = [await cuantos('impacto'), await cuantos('swing')];
  ver('un golpe a un zombi suena una sola vez', i1 - i0 === 1 && s1 - s0 === 1, `${s1 - s0} al aire, ${i1 - i0} al cuerpo`);
  ver('y no se repite solo', (await sigue('impacto')) === 0);
  ver('cuando lo lastiman, el personaje se queja', await hasta(() => veces.dolor > 0, null, 15000));
  await zombi(4000, true);
  ver('cuando lo persiguen entran los tambores', await hasta(() => { juego.partida().mundo.jugadores.get('anfitrion').vida = 100; return juego.sonido.banda.sonando.includes('caza'); }, null, 20000));
  await p.evaluate(() => { const m = juego.partida().mundo; m.zombis.length = 0; });
  ver('y al zafar se van', await hasta(() => !juego.sonido.banda.sonando.includes('caza'), null, 30000));
} catch (e) { ver('la prueba llegó al final', false, String(e).slice(0, 300)); } finally {
  ver('sin errores', !p.errores.length, p.errores.slice(0, 3).join(' | '));
  await nav.close();
}
console.log(mal ? `${mal} mal` : 'todo bien');
process.exit(mal ? 1 : 0);
