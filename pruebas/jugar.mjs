// Juega de verdad: tres navegadores invisibles, uno hospeda y dos entran con el enlace. Usa teclado y mouse.
// Antes hay que tener el juego corriendo (npm run dev). Uso: node pruebas/jugar.mjs [carpeta para las fotos]
import { abrir, enPlaza, URL_ } from './nav.mjs';
const D = process.argv[2]; const { nav, ps: [a, b, c] } = await abrir(3, 1000, 562); let mal = 0;
const ver = (n, ok, x = '') => { console.log(ok ? '✓' : '✗', n, x); if (!ok) mal++; }; const foto = (p, n) => D && p.screenshot({ path: `${D}/${n}.png` });
const listo = (p) => p.waitForFunction(() => window.juego, null, { timeout: 90000 });
const hasta = async (p, f, x, ms = 8000) => { try { await p.waitForFunction(f, x, { timeout: ms }); return true; } catch { return false; } };
// el anfitrión puede mover gente y poner zombis para la prueba
const llevar = (id, x, z) => a.evaluate(([id, x, z]) => { const j = juego.partida().mundo.jugadores.get(id), q = juego.ciudad.libreCerca(x, z); j.x = q.x; j.z = q.z; j.vida = 100; }, [id, x, z]);
// toca el Paseo del Mensú en el mapa de aparición
const elegirMensu = async (p) => {
  await p.waitForTimeout(700); await foto(p, 'elegir-antes');
  const q = await p.evaluate(() => { const c = document.querySelector('#donde-mapa'), r = c.getBoundingClientRect(), l = juego.lugares.mensu, [x, y] = juego.hud.aMapa(l.x, l.z); return { x: r.left + (x / c.width) * r.width, y: r.top + (y / c.height) * r.height }; });
  await p.mouse.click(q.x, q.y); await p.waitForTimeout(200); ver('el mapa dice qué lugar es', /Mensú/.test(await p.textContent('#donde-aviso'))); await foto(p, 'elegir'); await p.click('#donde-aca');
};
try {
  await a.goto(URL_); await listo(a); await a.fill('#nombre', 'Fabri'); await a.click('#hospedar'); await enPlaza(a);
  ver('se abre la partida con código y enlace', await hasta(a, () => juego.partida()?.codigo && !document.querySelector('#invitacion').hidden, null, 20000));
  const enlace = await a.inputValue('#enlace'); await a.click('#seguir'); await a.evaluate(() => { const m = juego.partida().mundo; m.poblar = () => {}; m.zombis.length = 0; });
  for (const [p, n, i] of [[b, 'Primo', 1], [c, 'Prima', 3]]) { await p.goto(enlace); await listo(p); await p.fill('#nombre', n); await p.click(`#personajes button:nth-child(${i + 1})`); await p.click('#entrar button'); ver(`${n} ve en el mapa dónde están los demás antes de entrar`, await hasta(p, () => !document.querySelector('#donde').hidden && /Fabri/.test(document.querySelector('#donde-otros').textContent), null, 25000)); if (n === 'Prima') await elegirMensu(p); else await enPlaza(p); ver(`${n} entra con el enlace`, await hasta(p, () => juego.foto()?.yo, null, 25000), await p.textContent('#menu-aviso')); }
  ver('la prima aparece donde eligió', await hasta(c, () => { const l = juego.lugares.mensu; return Math.hypot(juego.yo.x - l.x, juego.yo.z - l.z) < 12; }));
  ver('los tres se ven entre sí', (await Promise.all([a, b, c].map((p) => hasta(p, () => juego.gente.vivos.size === 3)))).every(Boolean));
  await a.evaluate(() => { const m = juego.partida().mundo; for (const [i, j] of [...m.jugadores.values()].entries()) { const q = juego.ciudad.libreCerca(-4 + i * 2, 3); j.x = q.x; j.z = q.z; j.vida = 100; } }); await a.waitForTimeout(900);
  // moverse con el teclado y que los demás lo vean
  const antes = await b.evaluate(() => ({ ...juego.yo })); await b.keyboard.down('ShiftLeft'); await b.keyboard.down('KeyW'); await b.waitForTimeout(700); await b.keyboard.up('KeyW'); await b.keyboard.up('ShiftLeft'); await b.waitForTimeout(700);
  const yo = await b.evaluate(() => ({ ...juego.yo }));
  ver('el primo corre', Math.hypot(yo.x - antes.x, yo.z - antes.z) > 1.5); ver('y el anfitrión lo ve en el mismo lugar', await hasta(a, (q) => { const p = juego.gente.vivos.get('invitado-1'); return Math.hypot(q.x - p.x, q.z - p.z) < 0.4; }, { x: yo.x, z: yo.z }));
  await llevar('invitado-1', -2, 3); await a.waitForTimeout(400); await foto(a, 'tres-juntos');
  // lo que queda a la espalda no se ve, hasta que se da vuelta a mirar (cada pantalla con lo suyo)
  // (el anfitrión queda donde está y los otros van uno a cada lado de su pantalla)
  const aca = await a.evaluate(() => ({ x: juego.yo.x, z: juego.yo.z })); await llevar('invitado-1', aca.x + 4, aca.z - 4); await llevar('invitado-2', aca.x - 4, aca.z + 4); await a.waitForTimeout(900);
  const zid = await a.evaluate(() => { const m = juego.partida().mundo, j = m.jugadores.get(juego.partida().yo), z = m.crearZombi(j.x - 3.5, j.z + 3); z.pausa = 60; m.pasoZombi = () => {}; return z.id; });
  const mirar = async (lado) => { await a.mouse.move(500 + lado * 300, 281); await a.waitForTimeout(900); };
  const ven = () => a.evaluate((zid) => { const yo = juego.yo, r = yo.r, adelante = (o) => (o.x - yo.x) * Math.sin(r) + (o.z - yo.z) * Math.cos(r) > 0; return ['invitado-1', 'invitado-2'].map((i) => { const p = juego.gente.vivos.get(i); return [adelante(p), p.nodo.isEnabled()]; }).concat([[adelante(juego.horda.vivos.get(zid)), juego.horda.vivos.get(zid).malla.isEnabled()]]); }, zid);
  // con la computadora exigida se dibuja más lento: se espera a que la vista se acomode
  const venBien = async () => { let v = await ven(); for (let i = 0; i < 20 && v.some(([adelante, visto]) => adelante !== visto); i++) { await a.waitForTimeout(400); v = await ven(); } return v; };
  await mirar(1); const v1 = await venBien(); await foto(a, 'mira-a-un-lado'); await mirar(-1); const v2 = await venBien(); await foto(a, 'mira-al-otro');
  ver('se ve a quien está adelante y no a quien está a la espalda', [...v1, ...v2].every(([adelante, visto]) => adelante === visto), JSON.stringify([v1, v2]));
  ver('al darse vuelta cambia lo que se ve', v1.every(([, visto], i) => visto !== v2[i][1]));
  await a.keyboard.press('KeyF'); ver('la linterna se prende', await hasta(a, () => juego.yo.luz && document.querySelector('#linterna').classList.contains('prendida'))); ver('y los demás la ven prendida', await hasta(b, () => juego.foto().jugadores.some((j) => j.id !== juego.partida().yo && j.l)));
  await a.evaluate(() => { juego.partida().mundo.hora = 23; }); await a.waitForTimeout(900); await foto(a, 'linterna-en-partida');
  await a.click('#linterna'); ver('y se apaga con el botón', await hasta(a, () => !juego.yo.luz)); await a.evaluate(() => { const m = juego.partida().mundo; m.hora = 16; m.zombis.length = 0; delete m.pasoZombi; });
  // el invitado mata un zombi con el mouse
  await a.evaluate(() => { const m = juego.partida().mundo, j = m.jugadores.get('invitado-1'), z = m.crearZombi(j.x + 1.2, j.z + 1.2); z.vida = 5; z.pausa = 5; }); await b.waitForTimeout(500);
  await b.mouse.move(500, 200); await b.mouse.down(); await b.waitForTimeout(400); await b.mouse.up(); ver('el invitado baja un zombi', await hasta(a, () => juego.partida().mundo.jugadores.get('invitado-1').matados === 1)); 
  // revisar un almacén con la E, agarrar todo y comer
  const s = await a.evaluate(() => juego.ciudad.saqueables.filter((s) => s.tipo === 'almacen' && juego.ciudad.interiorEn(s.x, s.z)).sort((p, q) => Math.hypot(p.x, p.z) - Math.hypot(q.x, q.z))[0]); await llevar('invitado-1', s.x, s.z);
  ver('aparece el cartel para revisar', await hasta(b, () => !document.querySelector('#accion').hidden && /Almacén/.test(document.querySelector('#accion').textContent))); await b.keyboard.down('KeyE'); ver('se abre lo que hay adentro', await hasta(b, () => juego.foto().yo.abierto)); await b.keyboard.up('KeyE'); await b.waitForTimeout(300); await foto(b, 'saqueo');
  const n0 = await b.evaluate(() => juego.foto().yo.mochila.length); await b.click('#todo'); ver('y pasa a la mochila', await hasta(b, (n) => juego.foto().yo.mochila.length !== n || !juego.foto().yo.abierto, n0));
  await a.evaluate(() => { const j = juego.partida().mundo.jugadores.get('invitado-1'); j.mochila = [{ o: 'chipa', n: 2 }]; j.arma = -1; j.hambre = 60; }); await b.keyboard.press('KeyI'); await b.waitForTimeout(500); const h = await b.evaluate(() => juego.foto().yo.hambre); await b.click('#mochila button:has-text("Chipa")'); ver('comer chipa saca el hambre', await hasta(b, (h) => juego.foto().yo.hambre > h + 10, h));
  // comer con una tecla, empujar con otra y que la flecha diga adónde ir
  await b.keyboard.press('KeyI'); await a.evaluate(() => { const j = juego.partida().mundo.jugadores.get('invitado-1'); j.sed = 20; j.mochila.push({ o: 'agua', n: 1 }); }); await b.waitForTimeout(400); await b.keyboard.press('Digit2'); ver('la tecla 2 toma agua', await hasta(b, () => juego.foto().yo.sed > 50));
  await a.evaluate(() => { const m = juego.partida().mundo; Object.assign(m.misiones[0], { paso: 0, cuenta: 0 }); for (const j of m.jugadores.values()) j.mochila = j.mochila.filter((c) => c.o === 'palo'); });
  ver('la flecha del objetivo dice adónde ir', await hasta(b, () => /\d+ m|acá/.test(document.querySelector('#misiones #guia:not([hidden])')?.textContent ?? '')));
  // entrar a una casa: abrir la puerta con la E, pasar caminando, y que todos vean la puerta abierta
  { const casa = await a.evaluate(() => { const c = juego.ciudad, i = c.interiores.filter((i) => i.clase === 'casa' && i.cuartos.length > 4).sort((p, q) => Math.hypot(p.caja.cx, p.caja.cz) - Math.hypot(q.caja.cx, q.caja.cz))[0], p = c.puertas[i.puertas[0]]; c.ponerPuerta(p.id, 0); return { id: i.id, puerta: p.id, x: p.x, z: p.z, nx: p.nx, nz: p.nz }; });
    const poner = (d) => a.evaluate(([c, d]) => { const j = juego.partida().mundo.jugadores.get('invitado-1'); j.x = c.x + c.nx * d; j.z = c.z + c.nz * d; j.vida = 100; }, [casa, d]), donde = () => b.evaluate(() => juego.ciudad.interiorEn(juego.yo.x, juego.yo.z)?.id ?? -1);
    // camina hacia un punto con las teclas que correspondan
    const ir = async (d, ms) => { await b.evaluate(([c, d]) => { juego.escena.giro = juego.escena.giroMeta = Math.atan2(-c.nx * Math.sign(d), -c.nz * Math.sign(d)); }, [casa, d]); await b.keyboard.down('KeyW'); await b.waitForTimeout(ms); await b.keyboard.up('KeyW'); };
    await b.evaluate(() => { if (juego.foto().yo.abierto) juego.partida().orden({ o: 'cerrar' }); juego.hud.mochilaAbierta = false; });
    await poner(1.3); ver('aparece el cartel de la puerta', await hasta(b, () => /Abrir la puerta/.test(document.querySelector('#accion').textContent))); await ir(1, 900); ver('con la puerta cerrada no se pasa', (await donde()) === -1); await foto(b, 'puerta-cerrada');
    await poner(1.3); await b.waitForTimeout(300); await b.keyboard.press('KeyE'); ver('la E la abre, y el otro la ve abierta', await hasta(a, (i) => juego.ciudad.estadoPuerta(i) === 1, casa.puerta) && await hasta(b, (i) => juego.ciudad.estadoPuerta(i) === 1, casa.puerta));
    await ir(1, 1300); ver('se entra caminando a la casa', (await donde()) === casa.id); await b.waitForTimeout(600); await foto(b, 'adentro'); ver('y al entrar se abre el techo', await b.evaluate(() => juego.escena.escena.meshes.some((m) => m.name === 'muebles' && m.isEnabled())));
    const h = await a.evaluate((id) => juego.ciudad.interiores[id].escondites[0], casa.id); await a.evaluate((h) => { const j = juego.partida().mundo.jugadores.get('invitado-1'); j.x = h.x; j.z = h.z; }, h); await b.evaluate((h) => { juego.yo.x = h.x; juego.yo.z = h.z; }, h); ver('adentro hay algo para revisar', await hasta(b, () => /revisar/i.test(document.querySelector('#accion').textContent)));
    await poner(-1.2); await b.evaluate((c) => { juego.yo.x = c.x - c.nx * 1.2; juego.yo.z = c.z - c.nz * 1.2; }, casa); await b.waitForTimeout(300); await ir(-1, 1500); ver('y se puede volver a salir', (await donde()) === -1); }
  // misión compartida
  await a.evaluate(() => { const m = juego.partida().mundo; m.jugadores.get('invitado-2').mochila.push({ o: 'lata', n: 3 }, { o: 'agua', n: 2 }); }); ver('lo que junta uno suma para todos', await hasta(a, () => juego.foto().misiones[0].paso === 2));
  await a.evaluate(() => { const m = juego.partida().mundo; m.misiones[0].cuenta = 3; }); ver('la misión cumplida les llega a los tres', (await Promise.all([a, b, c].map((p) => hasta(p, () => juego.foto().misiones[0].hecha)))).every(Boolean)); await foto(c, 'mision');
  // minimapa: acercar, mover, marcar y volver a seguir al personaje
  { const r = await a.evaluate(() => { const q = document.querySelector('#minimapa').getBoundingClientRect(); return { x: q.left + q.width / 2, y: q.top + q.height / 2 }; }), mini = () => a.evaluate(() => { const m = juego.hud.mini; return { e: m.escala, f: m.fija, marca: juego.hud.marca }; }), v0 = await mini();
    await a.mouse.move(r.x, r.y); await a.mouse.wheel(0, -120); await a.waitForTimeout(150); const v1 = await mini(); ver('la rueda acerca el minimapa', v1.e > v0.e && !v1.f);
    await a.mouse.down(); await a.mouse.move(r.x - 40, r.y + 25, { steps: 5 }); await a.mouse.up(); const v2 = await mini(); ver('arrastrar fija el minimapa en otra zona', !!v2.f && !v2.marca);
    await a.mouse.click(r.x + 20, r.y); const v3 = await mini(); ver('un clic pone una marca', !!v3.marca && /m$/.test(await hasta(a, () => document.querySelector('#mini-lejos').textContent) && await a.textContent('#mini-lejos'))); await foto(a, 'minimapa');
    await a.click('#mini-volver'); ver('el botón vuelve a seguir al personaje', !(await mini()).f); }
  await a.keyboard.press('KeyM'); await a.waitForTimeout(400); await foto(a, 'mapa'); await a.keyboard.press('KeyM');
  // morir y volver
  await a.evaluate(() => { const j = juego.partida().mundo.jugadores.get('invitado-2'); j.vida = -0.5; }); ver('al quedarse sin vida primero cae, no muere', await hasta(c, () => juego.foto()?.yo?.agonia > 30 && document.querySelector('#muerte').hidden)); await a.evaluate(() => { juego.partida().mundo.jugadores.get('invitado-2').agonia = 0.5; }); ver('al morir sale el cartel', await hasta(c, () => !document.querySelector('#muerte').hidden)); await c.waitForTimeout(900); await foto(c, 'muerte'); await c.click('#revivir-otro'); ver('al morir también se ve a los demás en el mapa', await hasta(c, () => /Primo/.test(document.querySelector('#donde-otros').textContent))); await foto(c, 'elegir-al-morir'); await c.keyboard.press('Escape'); ver('Escape cierra solo el mapa', await c.evaluate(() => document.querySelector('#donde').hidden && document.querySelector('#pausa').hidden)); await c.click('#revivir-otro'); await c.click('#donde-azar'); ver('y puede volver a empezar', await hasta(c, () => document.querySelector('#muerte').hidden));
  await c.close(); ver('si uno se va, los demás siguen', await hasta(a, () => juego.gente.vivos.size === 2, null, 15000));
  await a.keyboard.press('Escape'); await a.click('#salir'); ver('si se va el anfitrión, avisa', await hasta(b, () => !document.querySelector('#menu').hidden && /anfitri/.test(document.querySelector('#menu-aviso').textContent), null, 15000));
  await b.fill('#sala-codigo', 'ZZZZZZ'); await b.click('#entrar button'); ver('un código equivocado se explica', await hasta(b, () => /No hay ninguna partida/.test(document.querySelector('#menu-aviso').textContent), null, 20000));
} catch (e) { ver('la prueba llegó al final', false, e.message); }
for (const [n, p] of [['a', a], ['b', b], ['c', c]]) ver(`sin errores en ${n}`, !p.errores.filter((e) => !/Could not connect to peer/.test(e)).length, p.errores.slice(0, 3).join(' | '));
await Promise.race([nav.close(), new Promise((r) => setTimeout(r, 4000))]); process.exit(mal ? 1 : 0);
