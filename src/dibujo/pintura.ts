/** Texturas pintadas por código: frentes de edificios, hojas, sangre y agua. */
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import type { Scene } from '@babylonjs/core/scene';
import { crearAzar, elegir, entre } from '../reglas/azar';

type G = CanvasRenderingContext2D;
function lienzo(e: Scene, n: string, w: number, h: number, pintar: (g: G) => void, alfa = false) {
  const t = new DynamicTexture(n, { width: w, height: h }, e, true, Texture.TRILINEAR_SAMPLINGMODE); const g = t.getContext() as unknown as G;
  pintar(g); t.update(true); t.hasAlpha = alfa; t.anisotropicFilteringLevel = 4; return t;
}
const imagen = (u: string) => new Promise<HTMLImageElement>((ok, mal) => { const i = new Image(); i.onload = () => ok(i); i.onerror = mal; i.src = u; });
export function mancha(g: G, r: () => number, x: number, y: number, R: number, color: string, gotas = 26) {
  g.fillStyle = color;
  for (let i = 0; i < gotas; i++) {
    const a = r() * 6.28, d = R * Math.pow(r(), 1.6) * (i % 4 === 0 ? 1.5 : 0.75), t = R * entre(r, 0.05, 0.34) * (1 - d / (R * 2)); g.beginPath(); g.ellipse(x + Math.cos(a) * d, y + Math.sin(a) * d, t * 1.4, t, a, 0, 6.29); g.fill();
  }
}

/**
 * Un frente de 12,8 m de ancho con cuatro franjas de 3,2 m: la de abajo es la planta baja (puertas, persianas, vidrieras)
 * y las otras tres son pisos altos. 80 puntos por metro.
 */
export async function frentes(e: Scene, base: string) {
  const fotos = await Promise.all(['pared-gastada', 'pared', 'ladrillo', 'pared-gastada'].map((n) => imagen(`${base}texturas/${n}.webp`)));
  return fotos.map((foto, estilo) => lienzo(e, 'frente' + estilo, 1024, 1024, (g) => {
    const r = crearAzar(500 + estilo * 77), M = 256;
    for (let y = 0; y < 1024; y += 512) for (let x = 0; x < 1024; x += 512) g.drawImage(foto, x, y, 512, 512);
    g.fillStyle = ['rgba(255,250,240,.36)', 'rgba(245,240,230,.42)', 'rgba(255,240,230,.12)', 'rgba(235,235,235,.42)'][estilo]; g.fillRect(0, 0, 1024, 1024);
    const vidrio = (x: number, y: number, w: number, h: number) => {
      const d = g.createLinearGradient(x, y, x + w, y + h); d.addColorStop(0, '#39444c'); d.addColorStop(0.5, '#1c2329'); d.addColorStop(1, '#10151a'); g.fillStyle = d; g.fillRect(x, y, w, h);
      if (r() < 0.45) { g.strokeStyle = 'rgba(200,215,225,.5)'; g.lineWidth = 1; const cx = x + w * r(), cy = y + h * r(); for (let i = 0; i < 8; i++) { g.beginPath(); g.moveTo(cx, cy); const a = r() * 6.28; g.lineTo(Math.max(x, Math.min(x + w, cx + Math.cos(a) * w)), Math.max(y, Math.min(y + h, cy + Math.sin(a) * h))); g.stroke(); } }
      else if (r() < 0.4) { g.fillStyle = 'rgba(210,200,180,.4)'; g.fillRect(x, y, w * 0.45, h); }
    };
    const tablas = (x: number, y: number, w: number, h: number) => { for (let i = 0; i < 4; i++) { g.save(); g.translate(x + w / 2, y + h * (0.15 + i * 0.24)); g.rotate(entre(r, -0.12, 0.12)); g.fillStyle = elegir(r, ['#6b5138', '#7a5f43', '#5a432e']); g.fillRect(-w * 0.58, -9, w * 1.16, 18); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(-w * 0.58, 7, w * 1.16, 2); g.restore(); } };
    const persiana = (x: number, y: number, w: number, h: number, c: string) => { g.fillStyle = c; g.fillRect(x, y, w, h); for (let k = y; k < y + h; k += 7) { g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(x, k, w, 2); g.fillStyle = 'rgba(255,255,255,.10)'; g.fillRect(x, k + 3, w, 1); } };
    // en el lienzo la franja 0 (planta baja) va abajo de todo
    for (let franja = 0; franja < 4; franja++) {
      const y0 = 1024 - (franja + 1) * M;
      g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(0, y0, 1024, 5); g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(0, y0 + 5, 1024, 3);
      for (let k = 0; k < 4; k++) {
        const x = k * 256;
        if (franja === 0) {
          const q = r();
          if (q < 0.34) { persiana(x + 28, y0 + 48, 200, M - 48, elegir(r, ['#7c8284', '#5d6a72', '#7b6a55', '#49604f'])); if (r() < 0.6) { g.save(); g.translate(x + 128, y0 + 160); g.rotate(entre(r, -0.1, 0.1)); g.font = `bold ${Math.floor(entre(r, 26, 40))}px "Marker Felt", "Comic Sans MS", cursive`; g.textAlign = 'center'; g.fillStyle = elegir(r, ['rgba(170,20,20,.8)', 'rgba(20,20,20,.75)', 'rgba(230,230,220,.75)']); g.fillText(elegir(r, ['NO ENTRAR', 'AYUDA', 'VACÍO', 'AL RÍO →', 'S.O.S.', 'CUIDADO', 'NO HAY AGUA']), 0, 0); g.restore(); } }
          else if (q < 0.64) { g.fillStyle = '#2b2b2b'; g.fillRect(x + 20, y0 + 58, 216, 166); vidrio(x + 26, y0 + 64, 204, 154); if (r() < 0.55) tablas(x + 26, y0 + 64, 204, 154); g.fillStyle = elegir(r, ['#7a2a22', '#24506e', '#2f6143', '#8a6a24']); g.fillRect(x + 12, y0 + 18, 232, 34); g.fillStyle = 'rgba(255,255,255,.7)'; for (let i = 0; i < 6; i++) g.fillRect(x + 40 + i * 28, y0 + 30, entre(r, 10, 22), 10); }
          else { g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(x + 28, y0 + 62, 88, M - 62); g.fillStyle = elegir(r, ['#4d3525', '#5b3a22', '#30414a', '#59605f']); g.fillRect(x + 34, y0 + 68, 76, M - 68); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x + 44, y0 + 84, 56, 60); g.fillRect(x + 44, y0 + 156, 56, 76); g.fillStyle = '#c6b27a'; g.fillRect(x + 100, y0 + 150, 6, 10);
            g.fillStyle = '#d8d2c4'; g.fillRect(x + 142, y0 + 82, 84, 96); vidrio(x + 148, y0 + 88, 72, 84); g.strokeStyle = '#333'; g.lineWidth = 3; for (let i = 0; i <= 5; i++) { g.beginPath(); g.moveTo(x + 148 + i * 14.4, y0 + 88); g.lineTo(x + 148 + i * 14.4, y0 + 172); g.stroke(); } }
        } else {
          const w = estilo === 3 ? 190 : elegir(r, [96, 110, 130]), h = estilo === 3 ? 120 : elegir(r, [120, 140]), wx = x + 128 - w / 2, wy = y0 + 62;
          g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(wx - 4, wy - 2, w + 12, h + 12); g.fillStyle = '#ddd6c8'; g.fillRect(wx - 6, wy - 6, w + 12, h + 12);
          if (r() < 0.3) persiana(wx, wy, w, h, elegir(r, ['#8d8674', '#6f7a72', '#a39a86'])); else { vidrio(wx, wy, w, h); g.fillStyle = '#ddd6c8'; g.fillRect(wx + w / 2 - 3, wy, 6, h); if (r() < 0.18) tablas(wx, wy, w, h); }
          if (r() < 0.35) { g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(wx - 16, wy + h + 4, w + 32, 40); g.strokeStyle = '#2e2e2e'; g.lineWidth = 3; g.strokeRect(wx - 16, wy + h - 30, w + 32, 60); for (let i = wx - 16; i < wx + w + 16; i += 11) { g.beginPath(); g.moveTo(i, wy + h - 30); g.lineTo(i, wy + h + 30); g.stroke(); } }
          else if (r() < 0.3) { g.fillStyle = '#c9c9c4'; g.fillRect(wx + w + 12, wy + h - 40, 44, 30); g.fillStyle = '#777'; g.fillRect(wx + w + 16, wy + h - 36, 28, 22); g.fillStyle = 'rgba(50,35,20,.35)'; g.fillRect(wx + w + 26, wy + h - 8, 5, 70); }
          for (const s of [wx, wx + w - 6]) { const d = g.createLinearGradient(0, wy + h, 0, wy + h + 90); d.addColorStop(0, 'rgba(40,30,20,.4)'); d.addColorStop(1, 'rgba(40,30,20,0)'); g.fillStyle = d; g.fillRect(s, wy + h, 7, 90); }
        }
      }
    }
    // humedad y tierra colorada salpicada abajo, algo de sangre
    const d = g.createLinearGradient(0, 1024, 0, 1024 - 90); d.addColorStop(0, 'rgba(120,52,26,.6)'); d.addColorStop(1, 'rgba(120,52,26,0)'); g.fillStyle = d; g.fillRect(0, 934, 1024, 90);
    for (let i = 0; i < 5; i++) mancha(g, r, r() * 1024, entre(r, 900, 1000), entre(r, 14, 34), 'rgba(84,8,6,.6)', 20);
  }));
}
export const hojas = (e: Scene, lapacho: boolean) => lienzo(e, 'hojas' + lapacho, 256, 256, (g) => {
  const r = crearAzar(lapacho ? 3 : 9);
  g.fillStyle = lapacho ? 'rgb(120,44,78)' : 'rgb(34,52,20)';   // fondo de hojas en sombra, para que no se vean huecos negros
  for (let i = 0; i < 90; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * 100; g.beginPath(); g.ellipse(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 13, 8, r() * 6.28, 0, 6.29); g.fill(); }
  for (let i = 0; i < 420; i++) {
    const a = r() * 6.28, d = Math.sqrt(r()) * 112, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d, l = entre(r, 0.55, 1.1);
    g.fillStyle = lapacho ? (r() < 0.12 ? `rgb(${90 * l},${110 * l},${50 * l})` : `rgb(${226 * l},${104 * l},${158 * l})`) : `rgb(${74 * l},${108 * l},${40 * l})`;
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
