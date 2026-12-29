// Arrastrar cuerpos, el olor, la sangre y la agonía. Uso: node pruebas/cuerpos.mjs [carpeta para las fotos]
import { abrir, enPlaza, URL_ } from './nav.mjs';
const D = process.argv[2], { nav, ps: [p] } = await abrir(1); let mal = 0;
const ver = (n, ok, x = '') => { console.log(ok ? '✓' : '✗', n, x); if (!ok) mal++; };
const foto = (n) => (D ? p.screenshot({ path: `${D}/${n}.png` }) : 0);
const espera = (ms) => p.waitForTimeout(ms), hasta = (f, ms = 15000) => p.waitForFunction(f, null, { timeout: ms }).then(() => true, () => false);
const mundo = (f, a) => p.evaluate(`(() => { const m = juego.partida().mundo, j = m.jugadores.get(juego.partida().yo); return (${f})(m, j, ${JSON.stringify(a ?? null)}); })()`);
p.setDefaultNavigationTimeout(90000); p.setDefaultTimeout(60000);   // con la computadora ocupada la página tarda en abrir
try {
  await p.addInitScript(() => localStorage.setItem('modelo', '2'));
  await p.goto(URL_); await p.waitForFunction(() => window.juego, null, { timeout: 90000 });
  await p.click('#solo'); await enPlaza(p); await p.waitForFunction(() => juego.foto()?.yo, null, { timeout: 20000 });
  await mundo((m, j) => {
    m.poblar = () => {}; m.zombis.length = 0; m.hora = 12;
    const libre = (x, z) => { const q = juego.ciudad.en(x, z); return q & 8 && !(q & 100) && Math.hypot(x, z - 2) > 18 && !juego.ciudad.saqueables.some((s) => Math.hypot(s.x - x, s.z - z) < 3) && juego.ciudad.entra(x, z, 0.6); };
    let a; for (let d = 0; d < 300 && !a; d += 2) for (let k = 0; k < 24 && !a; k++) { const x = j.x + Math.cos(k / 3.8) * d, z = j.z + Math.sin(k / 3.8) * d; if ([-1, 0, 1, 2, 3, 4, 5, 6].every((i) => libre(x + i, z) && libre(x + i, z + 1.5))) a = { x, z }; }
    window.pasto = a; m.llevar(j, a.x, a.z, 1.57);
    const z = m.crearZombi(a.x + 1.4, a.z); m.morir(z, j); window.muerto = z;
  });
  await espera(3500);
  await foto('01-cuerpo-en-el-piso');
  ver('ofrece levantar el cuerpo', await p.evaluate(() => juego.acciones.lista.some((a) => a.texto === 'Levantar el cuerpo')), await p.evaluate(() => juego.acciones.lista.map((a) => a.texto).join(' · ')));
  await p.evaluate(() => juego.acciones.lista.find((a) => a.texto === 'Levantar el cuerpo').hacer());
  ver('lo agarra', await hasta(() => juego.foto().extra.cuerpos.lleva.length === 1));
  const de = await p.evaluate(() => ({ x: juego.yo.x, z: juego.yo.z }));
  await p.keyboard.down('d'); await espera(2600); await foto('02-arrastrando'); await p.keyboard.up('d'); await espera(300);
  const r = await p.evaluate((q) => { const z = juego.horda.vivos.get(muerto.id), { x, z: w } = juego.yo; return { anduve: Math.hypot(x - q.x, w - q.z), lejos: Math.hypot(z.x - x, z.z - w), dibujo: Math.hypot(z.malla.position.x - x, z.malla.position.z - w) }; }, de);
  ver('va atrás, dibujado y todo', r.anduve > 1 && r.lejos < 1.6 && r.dibujo < 2, JSON.stringify(r));
  ver('la E lo suelta', await p.evaluate(() => juego.acciones.principal?.texto) === 'Soltar el cuerpo');
  await p.keyboard.press('e'); ver('lo soltó', await hasta(() => !juego.foto().extra.cuerpos.lleva.length));
  // tumba, fuego y cenizas
  await mundo((m, j) => { m.llevar(j, pasto.x, pasto.z, 1.57); muerto.x = pasto.x + 1.2; muerto.z = pasto.z; j.mochila = [{ o: 'pala', n: 1, uso: 70 }, { o: 'nafta', n: 1 }, { o: 'fosforos', n: 1 }]; });
  await espera(900); await p.keyboard.press('t'); await espera(200); await foto('03-lo-que-se-puede-hacer'); await p.keyboard.press('t');
  ver('ofrece quemar y enterrar', await p.evaluate(() => ['Quemar el cuerpo', 'Enterrar el cuerpo'].every((t) => juego.acciones.lista.some((a) => a.texto === t))));
  await mundo((m, j) => { const z = m.crearZombi(pasto.x + 3.2, pasto.z + 1); m.morir(z, j); m.sistemas.cuerpos.borrar(z); m.sistemas.cuerpos.dejarResto(pasto.x + 3.2, pasto.z + 1, 0); });
  await p.evaluate(() => juego.acciones.lista.find((a) => a.texto === 'Quemar el cuerpo').hacer());
  ver('se prende fuego', await hasta(() => juego.foto().extra.cuerpos.fuegos.length === 1)); await espera(1800); await foto('04-fuego-y-tumba');
  await mundo((m) => { m.sistemas.cuerpos.fuegos[0].falta = 0.1; }); await espera(1800); await foto('05-cenizas');
  // en una casa, con uno viejo y sangre
  await mundo((m, j) => {
    const c = juego.ciudad, casa = c.interiores.filter((q) => q.cuartos.length).flatMap((q) => q.cuartos).map((q) => { let x = 0, z = 0, n = q.p.length / 2; for (let i = 0; i < q.p.length; i += 2) { x += q.p[i] / n; z += q.p[i + 1] / n; } return { x, z }; }).find((q) => [[0, 0], [1.2, 0], [-1, 0], [0, 1]].every(([a, b]) => c.entra(q.x + a, q.z + b) && c.en(q.x + a, q.z + b) & 64));
    window.casa = casa; j.mochila = [{ o: 'trapo', n: 1 }, { o: 'agua', n: 1 }]; m.llevar(j, casa.x, casa.z, 1.57); const z = m.crearZombi(casa.x + 1.1, casa.z); m.morir(z, j); z.t = 400;
  });
  ver('el olor da náuseas', await hasta(() => juego.foto().yo.nausea)); await espera(3500); await foto('06-olor-en-la-casa');
  ver('avisa por qué', /cuerpo podrido/.test(await p.textContent('#animos')));
  await p.evaluate(() => juego.acciones.lista.find((a) => a.texto === 'Limpiar la sangre').hacer());
  ver('limpia la sangre', await hasta(() => !juego.foto().extra.sangre.manchas.length)); await espera(300); await foto('07-sangre-limpia');
  // el rastro del que sangra
  await mundo((m, j) => { m.zombis.length = 0; m.llevar(j, pasto.x, pasto.z, 1.57); j.sangra = true; j.vida = 34; j.hambre = 80; j.salud.heridas.push({ zona: 'torso', mordida: false, riesgo: 0, falta: 900, limpia: true, pastilla: true, tapada: false }); m.sistemas.sangre.ropa.set(j.id, 60); });
  await espera(900); await p.keyboard.down('d'); await espera(2500); await foto('08-rastro-de-sangre-malherido'); await p.keyboard.up('d'); await espera(600); await foto('09-la-mano-en-la-herida');
  ver('deja un rastro', await p.evaluate(() => juego.foto().extra.sangre.manchas.length) >= 2);
  await mundo((m, j) => { j.vida = 12; }); await espera(2600); await foto('10-al-borde');
  await mundo((m, j) => { j.vida = -0.5; }); ver('cae en agonía, no muere', await hasta(() => juego.foto().yo.agonia > 30) && await p.locator('#muerte').isHidden());
  await espera(2600); await foto('11-agonia-empieza');
  const a0 = await p.evaluate(() => juego.yo.x); await p.keyboard.down('a'); await espera(2200); await foto('12-arrastrandose'); await p.keyboard.up('a');
  const andado = await p.evaluate((x) => Math.abs(juego.yo.x - x), a0); ver('se arrastra lento', andado > 0.1 && andado < 2, andado.toFixed(2));
  await mundo((m, j) => { j.agonia = 9; }); await espera(2500); await foto('13-agonia-termina');
  await mundo((m, j) => { j.agonia = 20; j.mochila = [{ o: 'venda', n: 1 }]; }); await espera(700); await foto('14-con-venda');
  await p.locator('#agonia button').dispatchEvent('pointerdown'); ver('vendarse lo salva', await hasta(() => juego.foto().yo.agonia < 0 && juego.foto().yo.vida > 5, 9000)); await espera(1800); await foto('15-se-levanto');
  await mundo((m, j) => { j.vida = -0.5; }); await hasta(() => juego.foto().yo.agonia > 0); await mundo((m, j) => { j.agonia = 0.5; });
  ver('si nadie lo ayuda, muere', await hasta(() => !document.querySelector('#muerte').hidden)); await espera(700); await foto('16-muerte');
  await p.click('#revivir'); ver('vuelve sano y parado', await hasta(() => juego.foto().yo.vida === 100)); await espera(1500); await foto('17-de-nuevo');
  // cada sonido, armado en un archivo: sin parlantes
  const suena = await p.evaluate(async () => {
    const { Sonido } = await import('/src/pantallas/sonido.ts'), r = {};
    for (const [n, f] of Object.entries({ queja: (d) => d.queja(2, 0.8, 1, 0), jadeo: (d) => d.jadeo(1, 0), tos: (d) => d.tos(1, 1, 0), latido: (d) => d.latido(0.5), moscas: (d) => d.moscas(1, 0), fuego: (d) => d.fuego(1, 0), trapeada: (d) => d.trapeada(1) })) {
      const c = new OfflineAudioContext(2, 44100 * 3, 44100), s = new Sonido(); s.si = true; s.arrancar(c);
      for (let i = 0; i < 100 && !s.voces.b; i++) await new Promise((ok) => setTimeout(ok, 50));
      f(s.dolencias); const l = (await c.startRendering()).getChannelData(0); let pico = 0, e = 0; for (const v of l) { pico = Math.max(pico, Math.abs(v)); e += v * v; } r[n] = [+pico.toFixed(3), +Math.sqrt(e / l.length).toFixed(4)];
    }
    return r;
  });
  ver('todo suena, sin saturar', Object.values(suena).every(([k]) => k > 0.01 && k < 0.95), JSON.stringify(suena));
  ver('sin errores', !p.errores.length, p.errores.slice(0, 4).join('\n'));
} catch (e) { ver('llegó al final', false, e.stack); if (p.errores.length) console.log(p.errores.slice(0, 4).join('\n')); await foto('99-fallo'); } finally { await nav.close(); }
process.exit(mal ? 1 : 0);
