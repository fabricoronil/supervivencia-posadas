// La vida de las casas en la pantalla: luces, sentarse, dormir, cocinar, la nota, la tele y revisar de a poco.
// Uso: node pruebas/vida.mjs [carpeta para las fotos] [dedos]
import { abrir, enPlaza, URL_ } from './nav.mjs';
const D = process.argv[2], dedos = process.argv[3] === 'dedos', { nav, ps: [q] } = await abrir(1); let mal = 0, p = q;
const ver = (n, ok, x = '') => { console.log(ok ? '✓' : '✗', n, x); if (!ok) mal++; };
const foto = async (n) => { if (D) await p.screenshot({ path: `${D}/${dedos ? 'celular-' : ''}${n}.png` }); };
/** Lleva al jugador al frente de un mueble de ese tipo, en una casa que cumpla. */
const ir = async (t, historia = '', otro = '') => {
  const r = await p.evaluate(([t, historia, otro]) => {
    const m = juego.partida().mundo, j = m.jugadores.get('anfitrion'), c = juego.ciudad, h = window.hogar;
    for (const casa of c.interiores) {
      if (casa.clase !== 'casa' || (historia && h.historiaDe(casa.edificio).id !== historia) || (otro && !casa.muebles.some((q) => q.t === otro))) continue;
      for (const [i, q] of casa.muebles.entries()) if (q.t === t) {
        const f = h.alFrente(q, 0.45);
        if (!c.entra(f.x, f.z) || c.interiorEn(f.x, f.z) !== casa || !c.seVe(f.x, f.z, q.x, q.z)) continue;
        m.llevar(j, f.x, f.z, q.r + Math.PI); return { casa: casa.id, id: casa.id * 1000 + i, cuarto: h.cuartoEn(casa, f.x, f.z) };
      }
    }
    return null;
  }, [t, historia, otro]);
  await p.waitForTimeout(1800); return r;
};
const elegir = async (empieza) => {
  const hizo = await p.evaluate((e) => { const a = juego.acciones.lista.find((q) => q.texto.startsWith(e)); a?.hacer(); return a?.texto ?? null; }, empieza);
  if (!hizo) console.log('   no está:', empieza, '·', await p.evaluate(() => juego.acciones.lista.map((a) => a.texto).join(' · ')));
  await p.waitForTimeout(500); return hizo;
};
const vida = (f) => p.evaluate(f);
try {
  if (dedos) { const c = await nav.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }); p = await c.newPage(); p.errores = []; p.on('pageerror', (e) => p.errores.push(String(e))); }
  await p.goto(URL_); await p.waitForFunction(() => window.juego, null, { timeout: 90000 });
  if (dedos) await p.tap('#solo'); else await p.click('#solo');
  await enPlaza(p); await p.waitForFunction(() => juego.foto()?.yo, null, { timeout: 30000 });
  await p.evaluate(async () => { const [a, b] = await Promise.all([import('/src/reglas/historias.ts'), import('/src/reglas/hogar.ts')]); window.hogar = { ...a, ...b }; const m = juego.partida().mundo; m.zombis.length = 0; m.poblar = () => {}; m.hora = 12; });

  const s = await ir('sofa', 'cumple'); await foto('1-cumple-de-dia');
  ver('sentarse', !!(await elegir('Sentarte en')) && await vida(() => juego.foto().extra.vida.u.length === 1)); await p.waitForTimeout(500); await foto('2-sentado');
  ver('levantarse', !!(await elegir('Levantarte')) && await vida(() => juego.foto().extra.vida.u.length === 0));
  await p.evaluate(([c]) => { const m = juego.partida().mundo; m.hora = 23; m.sistemas.vida.luces.set(c, 0xffff); }, [s.casa]); await p.waitForTimeout(1500); await foto('3-de-noche-con-luz');
  await p.evaluate(([c]) => juego.partida().mundo.sistemas.vida.luces.set(c, 0), [s.casa]); await p.waitForTimeout(700); await foto('4-de-noche-a-oscuras');

  const h = await ir('heladera', 'apuro'); await p.evaluate(([c]) => juego.partida().mundo.sistemas.vida.luces.set(c, 0xffff), [h.casa]);
  if (dedos) await p.tap('#accion'); else await p.keyboard.press('e');
  await p.waitForTimeout(500); ver('revisando', await vida(() => !!juego.foto().yo.saqueo || !!juego.foto().yo.abierto));
  await p.waitForFunction(() => juego.foto().extra.vida.b.length, null, { timeout: 6000 }).catch(() => {}); await p.waitForTimeout(350); await foto('5-heladera-buscando');
  await p.waitForFunction(() => !juego.foto().yo.saqueo, null, { timeout: 15000 }); await p.waitForTimeout(300); ver('quedó abierta', await vida(() => juego.foto().extra.vida.b.length === 1)); await foto('6-heladera-abierta');
  await p.evaluate(() => juego.partida().orden({ o: 'cerrar' })); await p.waitForTimeout(300);

  await ir('hornalla'); await p.evaluate(() => { const m = juego.partida().mundo, j = m.jugadores.get('anfitrion'); m.sistemas.vida.luces.set(juego.ciudad.interiorEn(j.x, j.z).id, 0xffff); j.mochila.length = 0; m.darle(j, 'huevos'); m.darle(j, 'yerba'); m.darle(j, 'agua'); }); await p.waitForTimeout(400);
  ver('cocinar', !!(await elegir('Cocinar: Huevos'))); await p.waitForTimeout(1000); await foto('7-cocinando'); await p.waitForTimeout(3800); ver('hay huevos fritos', await vida(() => juego.foto().yo.mochila.some((c) => c.o === 'fritos')));

  const c = await ir('cama'); await p.evaluate(([k]) => juego.partida().mundo.sistemas.vida.luces.set(k, 0xffff), [c.casa]);
  ver('acostarse', !!(await elegir('Dormir en'))); await p.waitForTimeout(300); await p.evaluate(() => { document.querySelector('#sueno').style.opacity = 0; }); await foto('8-acostado'); await p.evaluate(() => { document.querySelector('#sueno').style.opacity = ''; });
  await p.waitForTimeout(3500); ver('el tiempo vuela', await vida(() => juego.foto().extra.vida.d === 1), await p.textContent('#sueno')); await foto('9-durmiendo');
  await elegir('Levantarte');

  await p.evaluate(() => { juego.partida().mundo.hora = 22; }); const n = await p.evaluate(() => { const m = juego.partida().mundo, j = m.jugadores.get('anfitrion'), h = window.hogar, c = juego.ciudad; for (const k of c.interiores) { const i = h.dondeLaNota(k), q = i >= 0 && h.notaDe(k) && k.muebles[i]; if (!q || q.t !== 'mesa' || h.historiaDe(k.edificio).id !== 'familia') continue; const f = h.alFrente(q, 0.45); if (!c.entra(f.x, f.z) || !c.seVe(f.x, f.z, q.x, q.z)) continue; m.llevar(j, f.x, f.z, q.r + Math.PI); m.sistemas.vida.luces.set(k.id, 0xffff); return k.id; } return -1; });
  await p.waitForTimeout(1800); ver('la nota', n >= 0 && !!(await elegir('Leer la nota')) && await p.locator('#nota').isVisible(), await p.textContent('#nota')); await foto('10-la-nota');
  if (dedos) await p.tap('#nota'); else await p.keyboard.press('e'); await p.waitForTimeout(200); ver('se cierra', await p.locator('#nota').isHidden());

  await ir('tele'); await p.evaluate(() => { const m = juego.partida().mundo, j = m.jugadores.get('anfitrion'); m.sistemas.vida.luces.set(juego.ciudad.interiorEn(j.x, j.z).id, 0); }); ver('la tele', !!(await elegir('Prender la tele'))); await p.waitForTimeout(500); await foto('11-tele-de-noche');
  if (!dedos) {
    await p.evaluate(() => { const m = juego.partida().mundo, j = m.jugadores.get('anfitrion'), k = juego.ciudad.interiorEn(j.x, j.z), h = window.hogar; m.darle(j, 'vela'); m.sistemas.vida.prendidos.clear(); m.sistemas.vida.hacer(j, { que: 'vela', id: k.id, v: h.cuartoEn(k, j.x, j.z) }); }); await p.waitForTimeout(700); await foto('12-vela');
    // la calle de noche: donde haya más casas con luz alrededor
    await p.evaluate(() => { const m = juego.partida().mundo, j = m.jugadores.get('anfitrion'), h = window.hogar, c = juego.ciudad; let mejor = null, cuantas = -1; for (const k of c.interiores) if (k.clase === 'casa' && h.lucesDe(k)) { const n = [...c.interioresCerca(k.caja.cx, k.caja.cz, 40)].filter((q) => q.clase === 'casa' && h.lucesDe(q)).length; if (n > cuantas) { cuantas = n; mejor = k; } } const p = c.puertas[mejor.puertas[0]], f = c.libreCerca(p.x + p.nx * 7, p.z + p.nz * 7); m.sistemas.vida.luces.clear(); m.llevar(j, f.x, f.z); });
    await p.waitForTimeout(2500); await foto('13-calle-de-noche');
    for (const [k, id, t] of [[14, 'infantil', 'juguetes'], [15, 'taller', 'taller'], [16, 'patio', 'parrilla'], [17, 'altar', 'gauchito'], [18, 'atrincherada', 'sofa'], [19, 'estudiantes', 'escritorio']]) { const r = await ir(t, ['atrincherada', 'estudiantes'].includes(id) ? id : ''); await p.evaluate(([c]) => { juego.partida().mundo.hora = 14; juego.partida().mundo.sistemas.vida.luces.set(c, 0); }, [r.casa]); await p.waitForTimeout(900); await foto(`${k}-${id}`); }
  }
  ver('sin errores', !p.errores.length, p.errores.join('\n'));
} catch (e) { mal++; console.log('✗ se cortó:', String(e).slice(0, 400)); await foto('error'); } finally { await nav.close(); }
process.exit(mal ? 1 : 0);
