// Saca fotos de los lugares conocidos, de día y sin zombis. Antes: npm run dev.
// Uso: node pruebas/fotos-ciudad.mjs carpeta "nombre,x,z,giro en grados,distancia" ...
import { abrir, enPlaza, URL_ } from './nav.mjs';
const [carpeta, ...lugares] = process.argv.slice(2);
const { nav, ps: [p] } = await abrir(1, 1000, 562, 2);
await p.goto(URL_);
await p.waitForFunction(() => window.juego, null, { timeout: 20000 }).catch(() => { console.log('no arrancó:', p.errores); process.exit(1); });
await p.fill('#nombre', 'Fabri');
await p.click('#hospedar'); await enPlaza(p);
await p.waitForFunction(() => juego.partida()?.codigo && juego.foto()?.yo, null, { timeout: 30000 });
await p.click('#seguir');
await p.evaluate(() => { const m = juego.partida().mundo; m.poblar = () => {}; m.zombis.length = 0; });
// LIMPIA=1: solo la ciudad, sin los carteles del juego encima
if (process.env.LIMPIA) await p.evaluate(() => {
  const c = juego.escena.motor.getRenderingCanvas();
  const s = document.createElement('style');
  s.textContent = 'body * { visibility: hidden !important } .la-ciudad { visibility: visible !important }';
  c.classList.add('la-ciudad');
  document.head.append(s);
});
for (const l of lugares) {
  const [n, x, z, giro, lejos] = l.split(',');
  await p.evaluate(([x, z, giro, lejos]) => {
    const m = juego.partida().mundo, j = m.jugadores.get(juego.partida().yo), q = juego.ciudad.libreCerca(x, z);
    Object.assign(j, q, { vida: 100, sed: 100, hambre: 100 });
    m.hora = 15.7;   // el primer día, a esa hora, siempre está despejado
    m.zombis.length = 0;
    juego.escena.giroMeta = juego.escena.giro = (giro * Math.PI) / 180;
    juego.escena.distanciaMeta = juego.escena.distancia = lejos;
  }, [+x, +z, +giro, +lejos]);
  await p.waitForTimeout(2600);
  await p.screenshot({ path: `${carpeta}/${n}.png` });
}
console.log('errores:', p.errores.slice(0, 4));
await Promise.race([nav.close(), new Promise((r) => setTimeout(r, 4000))]);
process.exit(0);
