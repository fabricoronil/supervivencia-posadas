// Arma public/carga/zombis.webp: tres zombis del juego caminando de costado, a contraluz, en 32 pasos cada uno.
// Es lo que camina en la pantalla de carga. Antes: npm run dev. Uso: node herramientas/tira-zombis.mjs
import { writeFileSync } from 'node:fs';
import { abrir, URL_ } from '../pruebas/nav.mjs';

const ANCHO = 138, ALTO = 180, PASOS = 32, QUIENES = [[2, 1], [5, 2], [1, 0]];   // modelo y manera de caminar
const { nav, ps: [p] } = await abrir(1, 800, 500);
p.on('console', (m) => { if (m.type() === 'error') console.log(m.text().slice(0, 600)); });
await p.goto(URL_);
await p.waitForFunction(() => window.juego && !document.querySelector('#cargando'), null, { timeout: 90000 });
const datos = await p.evaluate(async ([ANCHO, ALTO, PASOS, QUIENES]) => {
  const { escena: E, horda } = juego, e = E.escena, K = 2;
  E.motor.stopRenderLoop();
  const V = E.camara.position.constructor, C4 = e.clearColor.constructor, RenderTargetTexture = E.sombras.getShadowMap().constructor;
  const camara = E.camara.clone('de costado');
  camara.mode = 1;
  e.fogMode = 0;
  const lienzo = document.createElement('canvas');
  lienzo.width = ANCHO * PASOS;
  lienzo.height = ALTO * QUIENES.length;
  const g = lienzo.getContext('2d');
  // luz de atrás y de arriba, como el sol de la tarde; de adelante casi nada
  const [cielo, sol] = [e.getLightByName('cielo'), e.getLightByName('sol')];
  for (const [fila, [modelo, paso]] of QUIENES.entries()) {
    const id = 4 * 1000 + paso, z = horda.crear(id, modelo, 5000, 5000);
    z.estado(1, 0);
    z.mr = Math.PI / 2;
    for (let i = 0; i < 40; i++) z.animar(0.1, 0);
    const [de, a, , fps] = z.malla.instancedBuffers.bakedVertexAnimationSettingsInstanced.asArray(), dura = (a - de) / fps;
    const t = new RenderTargetTexture('tira', { width: ANCHO * K, height: ALTO * K }, e, false);
    t.activeCamera = camara;
    t.clearColor = new C4(0, 0, 0, 0);
    t.samples = 4;
    t.renderList = [z.malla];
    z.malla.alwaysSelectAsActiveMesh = true;
    camara.computeWorldMatrix(true);
    for (let k = 0; k < PASOS; k++) {
      horda.t = (dura * k) / PASOS;
      horda.animar(0);
      z.animar(0, horda.t);
      camara.position = new V(5000, 1, 4990);
      camara.setTarget(new V(5000, 1, 5000));
      Object.assign(camara, { orthoLeft: -0.68, orthoRight: 0.955, orthoBottom: -1.02, orthoTop: 1.113 });
      cielo.intensity = 0.16;
      sol.intensity = 3.2;
      sol.diffuse.set(1, 0.55, 0.28);
      sol.direction = new V(-0.5, -0.45, -0.85);
      sol.shadowEnabled = false;
      camara.minZ = 1;
      camara.maxZ = 40;
      for (let i = 0; i < 300 && !t.isReadyForRendering(); i++) await new Promise((ok) => setTimeout(ok, 20));
      E.camara.customRenderTargets = [t];
      e.render();
      const px = await t.readPixels(), im = new ImageData(ANCHO * K, ALTO * K), w = ANCHO * K * 4;
      for (let y = 0; y < ALTO * K; y++) im.data.set(new Uint8ClampedArray(px.buffer, px.byteOffset + (ALTO * K - 1 - y) * w, w), y * w);
      const c = document.createElement('canvas');
      c.width = ANCHO * K;
      c.height = ALTO * K;
      c.getContext('2d').putImageData(im, 0, 0);
      g.imageSmoothingQuality = 'high';
      g.drawImage(c, k * ANCHO, fila * ALTO, ANCHO, ALTO);
    }
    E.camara.customRenderTargets = [];
    horda.quitar(id);
  }
  return lienzo.toDataURL('image/webp', 0.8);
}, [ANCHO, ALTO, PASOS, QUIENES]);
writeFileSync(new URL('../public/carga/zombis.webp', import.meta.url), Buffer.from(datos.split(',')[1], 'base64'));
console.log('lista', Math.round((datos.length * 0.75) / 1024), 'KB', p.errores.slice(0, 3));
await Promise.race([nav.close(), new Promise((r) => setTimeout(r, 4000))]);
process.exit(0);
