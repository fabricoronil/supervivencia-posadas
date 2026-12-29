// Casas de dos pisos: subir, mirar, bajar, zombis en la escalera y otro jugador. Uso: node pruebas/pisos.mjs [carpeta para las fotos]
import { mkdirSync } from 'node:fs';
import { abrir, enPlaza, URL_ } from './nav.mjs';
const D = process.argv[2]; if (D) mkdirSync(D, { recursive: true });
const { nav, ps: [p] } = await abrir(1); let mal = 0, n = 0;
const ver = (t, ok, x = '') => { console.log(ok ? '✓' : '✗', t, x); if (!ok) mal++; };
const foto = async (t) => { if (D) await p.screenshot({ path: `${D}/${String(++n).padStart(2, '0')}-${t}.png` }); };
const espera = (ms) => p.waitForTimeout(ms);
/** Deja al personaje en una punta de la escalera, con la hora y la cámara que se pidan. */
const poner = (q) => p.evaluate((q) => {
  const m = juego.partida().mundo, j = m.jugadores.get('anfitrion'), c = juego.ciudad, e = c.escaleras[q.e];
  m.zombis.length = 0; m.poblar = () => {}; j.gracia = 1e9; j.tarea = null;
  if (q.hora !== undefined) m.hora = q.hora;
  const d = q.arriba ? e.cima : e.pie;
  m.llevar(j, d.x, d.z);
  juego.yo.r = e.r + (q.mira ?? 0);
  if (q.giro !== undefined) juego.escena.giro = juego.escena.giroMeta = e.r + q.giro;
  if (q.dist) juego.escena.distancia = juego.escena.distanciaMeta = q.dist;
  juego.yo.luz = !!q.luz;
  for (const id of [...c.casa(e.abajo).puertas.slice(1), ...c.casa(e.arriba).puertas]) c.ponerPuerta(id, 1);
}, q);
const alto = () => p.evaluate(() => juego.gente.vivos.get('anfitrion').nodo.position.y);
try {
  await p.goto(URL_); await p.waitForFunction(() => window.juego, null, { timeout: 150000 });
  await p.click('#solo'); await enPlaza(p); await p.waitForFunction(() => juego.foto()?.yo, null, { timeout: 30000 });
  const casas = await p.evaluate(() => {
    const c = juego.ciudad, l = c.escaleras.filter((e) => c.casa(e.arriba).clase === 'casa' && c.casa(e.arriba).cuartos.length > 3 && c.casa(e.arriba).cuartos.length < 9);
    return [l[0].id, l[40].id, l[90].id, c.escaleras.find((e) => c.casa(e.arriba).clase === 'clinica').id, c.escaleras.find((e) => c.casa(e.arriba).clase === 'comercio').id];
  });
  await poner({ e: casas[0], hora: 14, giro: 0.8, dist: 12 }); await espera(2500); await foto('planta-baja-con-escalera');
  ver('al pie ofrece subir', (await p.evaluate(() => juego.acciones.lista.map((a) => a.texto).join(' · '))).includes('Subir la escalera'));
  ver('abajo está en el piso', await alto() < 0.2);
  await p.evaluate(() => juego.acciones.lista.find((a) => a.id.startsWith('escalera')).hacer());
  await espera(650); const medio = await alto(); await foto('subiendo'); ver('sube escalón por escalón', medio > 0.3 && medio < 3.4, medio.toFixed(2));
  await espera(1500); ver('llega arriba', await alto() > 3.4, (await alto()).toFixed(2)); await foto('arriba-de-dia');
  ver('arriba ofrece bajar', (await p.evaluate(() => juego.acciones.lista.map((a) => a.texto).join(' · '))).includes('Bajar la escalera'));
  const antes = await p.evaluate(() => ({ x: juego.yo.x, z: juego.yo.z }));
  await p.keyboard.down('w'); await espera(700); await p.keyboard.up('w'); await p.keyboard.down('d'); await espera(700); await p.keyboard.up('d');
  const despues = await p.evaluate(() => ({ x: juego.yo.x, z: juego.yo.z, casa: juego.ciudad.interiorEn(juego.yo.x, juego.yo.z)?.id, de: juego.ciudad.casa(juego.ciudad.interiorEn(juego.yo.x, juego.yo.z)?.id)?.abajo }));
  ver('arriba se camina', Math.hypot(antes.x - despues.x, antes.z - despues.z) > 0.5 && despues.de !== undefined); await foto('arriba-caminando');
  if (D) {
    for (const [k, giro] of [[1, 2.4], [2, 3.9], [3, 5.5]]) { await poner({ e: casas[0], arriba: 1, giro, dist: 12 }); await espera(900); await foto(`arriba-girada-${k}`); }
    await poner({ e: casas[0], arriba: 1, giro: 0.8, dist: 24 }); await espera(900); await foto('arriba-de-lejos');
    await poner({ e: casas[0], arriba: 1, giro: 0.8, dist: 7.5 }); await espera(900); await foto('arriba-de-cerca');
    await poner({ e: casas[0], arriba: 1, giro: 0.8, dist: 12, hora: 23, luz: 1 }); await espera(1200); await foto('arriba-de-noche-con-linterna');
    for (const [k, e] of casas.slice(1).entries()) { await poner({ e, giro: 0.8, dist: 13, hora: 12 }); await espera(4000); await foto(`casa-${k + 2}-abajo`); await poner({ e, arriba: 1, giro: 0.8, dist: 13 }); await espera(1500); await foto(`casa-${k + 2}-arriba`); }
  }
  // un zombi que sube atrás
  await poner({ e: casas[0], arriba: 1, giro: 0.8, dist: 12, hora: 14 });
  await p.evaluate((k) => { const m = juego.partida().mundo, e = juego.ciudad.escaleras[k], z = m.crearZombi(e.pie.x, e.pie.z); window.cual = z.id; Object.assign(z, { blanco: 'anfitrion', alerta: 6, vel: 1.2, corre: false, pausa: 0 }); }, casas[0]);
  await espera(2700); const zy = await p.evaluate(() => juego.horda.vivos.get(cual)?.malla.position.y); ver('el zombi viene subiendo', zy > 0.4 && zy < 3.45, String(zy)); await foto('zombi-en-la-escalera');
  await espera(2600); ver('el zombi llegó arriba', await p.evaluate(() => juego.horda.vivos.get(cual).malla.position.y > 3.4)); await foto('zombi-arriba');
  await p.evaluate(() => { const m = juego.partida().mundo, z = m.zombis.find((q) => q.id === cual), j = m.jugadores.get('anfitrion'); z.vida = 0; m.morir(z, j); }); await espera(2500); await foto('muerto-arriba');
  // de noche, con la luz de la pieza, y la ventana iluminada vista desde la calle
  await poner({ e: casas[1], arriba: 1, giro: 0.8, dist: 12, hora: 23 });
  await p.evaluate((k) => { const m = juego.partida().mundo, c = juego.ciudad.casa(juego.ciudad.escaleras[k].arriba); m.sistemas.vida.cortan = 1e6; m.sistemas.vida.luces.set(c.id, 2 ** c.cuartos.length - 1); }, casas[1]);
  await espera(1500); await foto('arriba-con-luz');
  ver('arriba se ofrecen las cosas de la casa', await p.evaluate(() => { const c = juego.ciudad.interiorEn(juego.yo.x, juego.yo.z); return juego.ciudad3d ? true : c.muebles.length > 1; }));
  const calle = (k, hora) => p.evaluate(([k, hora]) => { const m = juego.partida().mundo, c = juego.ciudad, q = c.puertas[c.casa(c.escaleras[k].abajo).puertas[0]], j = m.jugadores.get('anfitrion'), l = c.libreCerca(q.x + q.nx * 7, q.z + q.nz * 7); m.hora = hora; m.llevar(j, l.x, l.z); juego.escena.giro = juego.escena.giroMeta = Math.atan2(-q.nx, -q.nz) + 0.5; juego.escena.distancia = juego.escena.distanciaMeta = 24; }, [k, hora]);
  await calle(casas[1], 23); await espera(2500); await foto('luz-de-arriba-desde-la-calle');
  // un tiro arriba
  await poner({ e: casas[0], arriba: 1, giro: 2.4, dist: 11, hora: 14 });
  await p.evaluate(() => { const j = juego.partida().mundo.jugadores.get('anfitrion'); j.mochila = [{ o: 'pistola', n: 1, b: 9, uso: 1 }]; j.arma = 0; });
  await espera(900); await p.evaluate(() => { const m = juego.partida().mundo; m.orden('anfitrion', { o: 'golpe', r: juego.yo.r }); }); await espera(90); await foto('tiro-arriba');
  // desde la calle
  await p.evaluate((k) => { const m = juego.partida().mundo, c = juego.ciudad, q = c.puertas[c.casa(c.escaleras[k].abajo).puertas[0]], j = m.jugadores.get('anfitrion'), l = c.libreCerca(q.x + q.nx * 5, q.z + q.nz * 5); m.llevar(j, l.x, l.z); juego.escena.giro = juego.escena.giroMeta = Math.atan2(-q.nx, -q.nz) + 0.5; juego.escena.distancia = juego.escena.distanciaMeta = 20; c.ponerPuerta(q.id, 1); }, casas[0]);
  await espera(1800); await foto('desde-la-calle');
  ver('en la calle vuelve al piso', await alto() < 0.2);
  ver('sin errores', !p.errores.length, p.errores.join('\n'));
} finally { await nav.close(); }
process.exit(mal ? 1 : 0);
