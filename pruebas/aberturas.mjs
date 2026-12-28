// Ventanas, puertas con llave, tablas y vallas, con teclado y con los dedos. Uso: node pruebas/aberturas.mjs [carpeta para las fotos]
import { abrir, enPlaza, URL_ } from './nav.mjs';
const D = process.argv[2]; let mal = 0;
const ver = (n, ok, x = '') => { console.log(ok ? '✓' : '✗', n, x); if (!ok) mal++; };

async function entrar(p) {
  await p.goto(URL_); await p.waitForFunction(() => window.juego, null, { timeout: 90000 });
  await p.click('#solo'); await enPlaza(p); await p.waitForFunction(() => juego.foto()?.yo, null, { timeout: 30000 });
  await p.evaluate(() => {
    const m = juego.partida().mundo, c = juego.ciudad, j = m.jugadores.get('anfitrion'), s = m.sistemas.aberturas;
    m.zombis.length = 0; m.poblar = () => {}; m.hora = 15;
    const a = (q, o) => ({ x: q.x + q.nx * o, z: q.z + q.nz * o });
    const ir = (q, o) => { const d = a(q, o); m.llevar(j, d.x, d.z, Math.atan2(-q.nx * Math.sign(o), -q.nz * Math.sign(o))); };
    // de una casa que mire a la cámara: así se ve el frente
    const libre = (q) => [2.2, 1, -1].every((o) => c.entra(a(q, o).x, a(q, o).z));
    const v = c.ventanas.filter((q) => q.cerrada && !q.pestillo && c.interiores[q.casa].clase === 'casa' && q.nx * -0.7 + q.nz * -0.7 > 0.8 && libre(q) && !c.vallasCerca(q.x, q.z, 3).length).sort((x, y) => Math.hypot(x.x, x.z) - Math.hypot(y.x, y.z))[0];
    window.pr = { m, c, j, s, a, ir, v, pedir: (que, id, n = 0) => m.orden('anfitrion', { o: 'hacer', s: 'aberturas', que, id, v: n }), vida: () => Object.assign(j, { vida: 100, sangra: false, aguante: 100, hambre: 90, sed: 90 }) };
  });
}
const hacer = (p, f, x) => p.evaluate(f, x), hasta = (p, f, x) => p.waitForFunction(f, x, { timeout: 15000 }).then(() => true, () => false);
const foto = async (p, n) => { if (D) await p.screenshot({ path: `${D}/${n}.png` }); };
const textos = (p) => p.evaluate(() => juego.acciones.lista.map((a) => a.texto).join(' · '));

async function compu() {
  const { nav, ps: [p] } = await abrir(1);
  try {
    await entrar(p);
    await hacer(p, () => { pr.ir(pr.v, 2.2); juego.escena.distanciaMeta = 9; }); await p.waitForTimeout(2500); await foto(p, '01-ventana-cerrada-de-afuera');
    await hacer(p, () => pr.ir(pr.v, 1)); ver('la E ofrece abrir la ventana', await hasta(p, () => juego.acciones.principal?.texto === 'Abrir la ventana'), await textos(p));
    await p.keyboard.press('e'); ver('se abre', await hasta(p, () => pr.c.estadoVentana(pr.v.id) === 1 && juego.acciones.principal?.texto === 'Trepar por la ventana')); await p.waitForTimeout(600); await foto(p, '02-ventana-abierta');
    await p.keyboard.press('e'); await p.waitForTimeout(650); await foto(p, '03-trepando');
    ver('trepa y queda adentro', await hasta(p, () => pr.c.interiorEn(juego.yo.x, juego.yo.z)?.id === pr.v.casa)); await p.waitForTimeout(1200); await foto(p, '04-ya-adentro');
    ver('no queda levantado del piso', await hacer(p, () => juego.gente.vivos.get('anfitrion').trepa.alto === 0));
    await hacer(p, () => { pr.pedir('cerrar', pr.v.id); pr.pedir('romper', pr.v.id); pr.vida(); }); await p.waitForTimeout(900); ver('rota: ofrece trepar y sacar los vidrios', (await textos(p)).includes('Sacar los vidrios'), await textos(p)); await foto(p, '05-vidrio-roto-de-adentro');
    await hacer(p, () => pr.ir(pr.v, 2)); await p.waitForTimeout(1200); await foto(p, '06-vidrio-roto-de-afuera');
    // un zombi que entra por la ventana
    await hacer(p, () => { const { m, a, v, ir } = pr; for (const id of pr.c.interiores[v.casa].puertas) if (pr.c.puertas[id].calle) pr.c.ponerPuerta(id, 0); const lado = { ...v, x: v.x + v.ux * 2.2, z: v.z + v.uz * 2.2 }; ir(pr.c.entra(a(lado, 2).x, a(lado, 2).z) ? lado : v, 2.4); const q = a(v, -1), z = m.crearZombi(q.x, q.z); z.corre = false; z.vel = 1.3; z.vida = 500; z.blanco = 'anfitrion'; z.alerta = 99; pr.z = z; pr.j.gracia = 99; });
    ver('el zombi trepa', await hasta(p, () => pr.m.sistemas.aberturas.foto().c.length === 1)); await p.waitForTimeout(1900); await hacer(p, () => { pr.vida(); }); await foto(p, '07-zombi-trepando');
    ver('y cae del otro lado', await hasta(p, () => pr.z.estado === 'caido')); await p.waitForTimeout(500); await foto(p, '08-zombi-caido');
    await hacer(p, () => { pr.m.zombis.length = 0; pr.vida(); pr.j.mochila = [{ o: 'martillo', n: 1, uso: 80 }, { o: 'tabla', n: 6 }, { o: 'clavos', n: 3 }]; pr.ir(pr.v, 1); });
    ver('con tablas y martillo se puede tapiar', await hasta(p, () => juego.acciones.lista.some((a) => a.texto === 'Clavar tablas en la ventana')), await textos(p));
    await hacer(p, () => juego.acciones.lista.find((a) => a.texto === 'Clavar tablas en la ventana').hacer()); ver('queda tapiada', await hasta(p, () => pr.c.ventanaTapada(pr.v.id))); await hacer(p, () => pr.ir(pr.v, 2)); await p.waitForTimeout(900); await foto(p, '09-ventana-tapiada');
    // puerta: llave, mueble y portazo
    await hacer(p, () => { const { c, a } = pr; pr.p = c.interiores.filter((q) => q.clase === 'casa').map((q) => c.puertas[q.puertas[0]]).filter((q) => [1.2, -1].every((o) => c.entra(a(q, o).x, a(q, o).z)) && q.nx * -0.7 + q.nz * -0.7 > 0.8 && !c.vallasCerca(q.x, q.z, 2).length).sort((x, y) => Math.hypot(x.x, x.z) - Math.hypot(y.x, y.z)).find((q) => c.trabarPuerta(q.id, c.interiores[q.casa].muebles.findIndex((k) => k.t === 'sofa' || k.t === 'cama' || k.t === 'mesa')) && (c.destrabarPuerta(q.id), true)); c.ponerPuerta(pr.p.id, 0); pr.s.llaves.delete(pr.p.id); pr.ir(pr.p, -1); });
    await p.waitForTimeout(1500); await p.keyboard.press('t'); await p.waitForTimeout(250); ver('de adentro se puede cerrar con llave', (await textos(p)).includes('Cerrar con llave'), await textos(p)); await foto(p, '10-lista-de-la-puerta'); await p.keyboard.press('t');
    const traba = await hacer(p, () => { const q = juego.acciones.lista.find((a) => a.texto.startsWith('Trabar la puerta')); q?.hacer(); return !!q; });
    if (traba) { ver('el mueble traba la puerta', await hasta(p, () => pr.c.puertaTrabada(pr.p.id))); await p.waitForTimeout(700); await foto(p, '11-puerta-trabada-con-un-mueble'); }
    await hacer(p, () => { pr.c.destrabarPuerta(pr.p.id); pr.s.llaves.clear(); pr.c.ponerPuerta(pr.p.id, 1); pr.ir(pr.p, -1.1); const z = pr.m.crearZombi(pr.p.x, pr.p.z); z.blanco = 'anfitrion'; z.alerta = 99; z.vida = 500; pr.z = z; pr.j.gracia = 99; pr.vida(); pr.m.orden('anfitrion', { o: 'puerta', id: pr.p.id }); });
    await p.waitForTimeout(500); ver('cierra empujando al zombi', await hacer(p, () => pr.c.estadoPuerta(pr.p.id) === 0 && !pr.c.interiorEn(pr.z.x, pr.z.z))); await foto(p, '12-portazo');
    // vallas
    await hacer(p, () => { const { c, a } = pr; pr.m.zombis.length = 0; pr.m.sucesos.length = 0; pr.vida(); const cerca = (t) => c.vallas.filter((q) => q.tipo === t && [1, -1].every((o) => c.entra(a(q, o).x, a(q, o).z)) && c.vallasCerca(q.x, q.z, 6).length > 3).sort((x, y) => Math.hypot(x.x, x.z) - Math.hypot(y.x, y.z))[0]; pr.w = ['madera', 'alambre', 'tapia'].map(cerca); juego.escena.distanciaMeta = 12; });
    for (const [i, n] of ['madera', 'alambre', 'tapia'].entries()) { await hacer(p, (k) => pr.ir(pr.w[k], 0.95), i); await p.waitForTimeout(1500); await foto(p, `13-valla-de-${n}`); }
    ver('la valla se ofrece para trepar', await hasta(p, () => juego.acciones.lista.some((a) => a.texto === 'Trepar la valla')), await textos(p));
    await hacer(p, () => juego.acciones.lista.find((a) => a.texto === 'Trepar la valla').hacer()); await p.waitForTimeout(500); await foto(p, '14-trepando-la-valla');
    ver('pasa del otro lado', await hasta(p, () => { const w = pr.w[2]; return (juego.yo.x - w.x) * w.nx + (juego.yo.z - w.z) * w.nz < -0.5; }));
    for (const que of ['vidrio', 'golpeVidrio', 'golpeTabla', 'tablas', 'abre', 'cierra', 'pestillo', 'llave', 'trabada', 'forzar', 'clavar', 'limpia', 'arrastra', 'portazo', 'trepa', 'zombiValla']) await hacer(p, (q) => juego.sonido.abertura(0.5, q, 0), que);
    ver('sin errores (compu)', !p.errores.length, p.errores.join('\n'));
  } finally { await nav.close(); }
}
async function celular() {
  const { nav } = await abrir(0); const cx = await nav.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }), p = await cx.newPage(); p.errores = []; p.on('pageerror', (e) => p.errores.push(String(e)));
  try {
    await entrar(p);
    await p.touchscreen.tap(600, 120); await hacer(p, () => { pr.ir(pr.v, 1); }); await hasta(p, () => juego.acciones.principal?.texto === 'Abrir la ventana'); await p.waitForTimeout(800);
    await p.tap('#accion'); ver('con el dedo: abre la ventana', await hasta(p, () => pr.c.estadoVentana(pr.v.id) === 1 && juego.acciones.principal?.texto.startsWith('Trepar')));
    await p.tap('#mas-acciones'); await p.waitForTimeout(300); ver('la lista se abre con ⋯', await p.locator('#acciones button').count() > 1, await textos(p)); await foto(p, '15-celular-lista'); await p.tap('#mas-acciones').catch(() => {});
    await hacer(p, () => juego.acciones.cerrar()); await p.waitForTimeout(200); await p.tap('#accion'); ver('y trepa', await hasta(p, () => !!pr.c.interiorEn(juego.yo.x, juego.yo.z))); await p.waitForTimeout(700); await foto(p, '16-celular-adentro');
    ver('sin errores (celular)', !p.errores.length, p.errores.join('\n'));
  } finally { await nav.close(); }
}
await Promise.all([compu(), celular()].map((q) => q.catch((e) => ver('se cortó', false, String(e.stack).slice(0, 500)))));
process.exit(mal ? 1 : 0);
