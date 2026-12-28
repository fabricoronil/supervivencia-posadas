// Graba la banda sonora de `partitura.js` en public/sonidos/. No suena por los parlantes.
// Uso (en una Mac con Google Chrome): node herramientas/armar-musica.mjs [menu calle caza] [--wav CARPETA]
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const AQUI = dirname(fileURLToPath(import.meta.url)), SALE = join(AQUI, '../public/sonidos');
const CALIDAD = { menu: 96000, calle: 72000, caza: 96000 };
const args = process.argv.slice(2), w = args.indexOf('--wav'), wav = w >= 0 ? args.splice(w, 2)[1] : null;
const temas = args.length ? args : Object.keys(CALIDAD);
const cabeza = (n) => {
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + n, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22);
  h.writeUInt32LE(44100, 24); h.writeUInt32LE(176400, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(n, 40);
  return h;
};
mkdirSync(SALE, { recursive: true });
const tmp = mkdtempSync(join(tmpdir(), 'musica-')), nav = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio'] });
try {
  await Promise.all(temas.map(async (n) => {
    const p = await nav.newPage();
    p.on('pageerror', (e) => console.error(n, e.message));
    await p.addScriptTag({ content: readFileSync(join(AQUI, 'partitura.js'), 'utf8') });
    const { datos, dura, pico } = await p.evaluate((n) => grabar(n), n), d = Buffer.from(datos, 'base64'), f = join(wav ?? tmp, `${n}.wav`);
    writeFileSync(f, Buffer.concat([cabeza(d.length), d]));
    execFileSync('afconvert', ['-f', 'm4af', '-d', 'aac', '-b', String(CALIDAD[n]), '-q', '127', f, join(SALE, `${n}.m4a`)]);
    console.log(`${n}: vuelta de ${dura} segundos, pico ${pico.toFixed(2)}`);
  }));
} finally { await nav.close(); rmSync(tmp, { recursive: true }); }
