/** Texturas pintadas por código: frentes de edificios, hojas, sangre y agua. */
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import type { Scene } from '@babylonjs/core/scene';
import { crearAzar, elegir, entre } from '../reglas/azar';

export type G = CanvasRenderingContext2D;
export function lienzo(e: Scene, n: string, w: number, h: number, pintar: (g: G) => void, alfa = false) {
  const t = new DynamicTexture(n, { width: w, height: h }, e, true, Texture.TRILINEAR_SAMPLINGMODE); const g = t.getContext() as unknown as G;
  pintar(g); t.update(true); t.hasAlpha = alfa; t.anisotropicFilteringLevel = 4; return t;
}
export function mancha(g: G, r: () => number, x: number, y: number, R: number, color: string, gotas = 26) {
  g.fillStyle = color;
  for (let i = 0; i < gotas; i++) {
    const a = r() * 6.28, d = R * Math.pow(r(), 1.6) * (i % 4 === 0 ? 1.5 : 0.75), t = R * entre(r, 0.05, 0.34) * (1 - d / (R * 2)); g.beginPath(); g.ellipse(x + Math.cos(a) * d, y + Math.sin(a) * d, t * 1.4, t, a, 0, 6.29); g.fill();
  }
}

export const hojas = (e: Scene, lapacho: boolean) => lienzo(e, 'hojas' + lapacho, 256, 256, (g) => {
  const r = crearAzar(lapacho ? 3 : 9);
  g.fillStyle = lapacho ? 'rgb(120,44,78)' : 'rgb(48,68,30)';   // fondo de hojas en sombra, para que no se vean huecos negros
  for (let i = 0; i < 90; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * 100; g.beginPath(); g.ellipse(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 13, 8, r() * 6.28, 0, 6.29); g.fill(); }
  for (let i = 0; i < 420; i++) {
    const a = r() * 6.28, d = Math.sqrt(r()) * 112, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d, l = entre(r, 0.55, 1.1);
    g.fillStyle = lapacho ? (r() < 0.12 ? `rgb(${90 * l},${110 * l},${50 * l})` : `rgb(${226 * l},${104 * l},${158 * l})`) : `rgb(${100 * l},${134 * l},${58 * l})`;
    g.save(); g.translate(x, y); g.rotate(r() * 6.28); g.beginPath(); g.ellipse(0, 0, lapacho ? 8 : 11, lapacho ? 6 : 4.5, 0, 0, 6.29); g.fill(); g.restore();
  }
}, true);
export const charco = (e: Scene) => lienzo(e, 'charco', 512, 512, (g) => {   // cuatro manchas distintas
  for (let k = 0; k < 4; k++) { const r = crearAzar(40 + k), x = (k % 2) * 256 + 128, y = Math.floor(k / 2) * 256 + 128; mancha(g, r, x, y, 66, 'rgba(66,3,3,.85)', 60); mancha(g, r, x, y, 40, 'rgba(98,6,5,.9)', 34); mancha(g, r, x - 6, y - 6, 18, 'rgba(150,18,14,.5)', 10); }
}, true);
export const gota = (e: Scene) => lienzo(e, 'gota', 64, 64, (g) => { const d = g.createRadialGradient(32, 32, 2, 32, 32, 28); d.addColorStop(0, 'rgba(255,255,255,1)'); d.addColorStop(0.6, 'rgba(255,255,255,.9)'); d.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = d; g.fillRect(0, 0, 64, 64); }, true);
export const olas = (e: Scene) => lienzo(e, 'olas', 256, 256, (g) => {
  const im = g.createImageData(256, 256), h = (x: number, y: number) => { const a = (x / 256) * 6.2832, b = (y / 256) * 6.2832; return Math.sin(a * 3 + Math.sin(b * 2) * 1.4) + 0.6 * Math.sin(b * 7 + Math.sin(a * 4)) + 0.4 * Math.sin(a * 11 + b * 9) + 0.25 * Math.sin(a * 17 - b * 13); };
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { const i = (y * 256 + x) * 4; im.data[i] = 128 + (h(x - 1, y) - h(x + 1, y)) * 90; im.data[i + 1] = 128 + (h(x, y - 1) - h(x, y + 1)) * 90; im.data[i + 2] = 235; im.data[i + 3] = 255; }
  g.putImageData(im, 0, 0);
});
/** Una hoja de pindó vista de arriba: nervio al medio y foliolos finos a los costados. */
export const palma = (e: Scene) => lienzo(e, 'palma', 256, 512, (g) => {
  const r = crearAzar(15); g.lineCap = 'round';
  for (let i = 0; i < 74; i++) { const y = 506 - i * 6.7; for (const s of [-1, 1]) { const l = entre(r, 0.75, 1.15); g.strokeStyle = `rgb(${108 * l},${140 * l},${66 * l})`; g.lineWidth = entre(r, 3, 4.6); g.beginPath(); g.moveTo(128, y); g.quadraticCurveTo(128 + s * 60, y - 22, 128 + s * entre(r, 104, 124), y - entre(r, 14, 44)); g.stroke(); } }
  g.strokeStyle = 'rgb(128,132,66)'; g.lineWidth = 8; g.beginPath(); g.moveTo(128, 512); g.lineTo(128, 4); g.stroke();
}, true);
/** Vereda de vainillas: baldosas de 20 cm con canaletas, giradas de a una. */
export const vainillas = (e: Scene) => lienzo(e, 'vainillas', 512, 512, (g) => {
  const r = crearAzar(88), L = 64;
  for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) {
    const t = entre(r, 212, 228), x = i * L, y = j * L;
    g.fillStyle = `rgb(${t},${t},${t})`; g.fillRect(x, y, L, L);
    for (let k = 1; k < 5; k++) {
      const de = k * 12.8 - 1.5;
      g.fillStyle = 'rgba(0,0,0,.08)'; if ((i + j) % 2) g.fillRect(x + de, y + 4, 3, L - 8); else g.fillRect(x + 4, y + de, L - 8, 3);
      g.fillStyle = 'rgba(255,255,255,.14)'; if ((i + j) % 2) g.fillRect(x + de + 3, y + 4, 2, L - 8); else g.fillRect(x + 4, y + de + 3, L - 8, 2);
    }
    g.strokeStyle = 'rgba(50,40,30,.3)'; g.lineWidth = 2.5; g.strokeRect(x, y, L, L);
  }
  for (let i = 0; i < 2200; i++) { g.fillStyle = r() < 0.5 ? 'rgba(0,0,0,.1)' : 'rgba(255,255,255,.14)'; g.fillRect(r() * 510, r() * 510, 2, 2); }
});
