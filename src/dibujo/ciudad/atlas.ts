/** Ventanas, puertas, vidrieras, carteles y rejas, pintados por código en una sola imagen. Para sumar uno: poner(nombre, ancho, alto, pintar). */
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import type { Scene } from '@babylonjs/core/scene';
import { crearAzar, elegir, entre } from '../../reglas/azar';
import { lienzo, type G } from '../pintura';
import { LETREROS } from './conocidos';
import type { UV } from './malla';

const LADO = 2048, PX = 110;   // puntos por metro
type Pintar = (g: G, w: number, h: number, r: () => number) => void;

export const CARTELES: Record<string, [string, string, string][]> = {
  farmacia: [['FARMACIA', '#f4f6f2', '#127a3d'], ['✚ FARMACIA', '#0f7a43', '#ffffff']],
  almacen: [['DESPENSA', '#8e2f22', '#7fb6e8'], ['KIOSCO', '#f2c230', '#b3201a'], ['PANADERÍA', '#f3e2bd', '#7a3b16'], ['VERDULERÍA', '#2f7a3a', '#ffffff'], ['CHIPA Y MBEJÚ', '#f0b429', '#7a1f1a'], ['TERERÉ · HIELO', '#1f7a5c', '#ffffff'], ['ALMACÉN', '#1f4f94', '#ffffff'], ['BEBIDAS', '#c8241d', '#ffffff']],
  comida: [['CHIPA CALIENTE', '#c43a1d', '#ffe9b0'], ['ROTISERÍA', '#7a1f1a', '#f7e2b0'], ['PIZZERÍA', '#1f6a3a', '#ffffff'], ['HELADERÍA', '#e87aa6', '#ffffff'], ['CAFÉ', '#3a2418', '#f0dfc2'], ['PARRILLA', '#1c1c1c', '#e9b44a']],
  ropa: [['INDUMENTARIA', '#ececec', '#222222'], ['ZAPATERÍA', '#20262e', '#e9e4d8'], ['TIENDA', '#a3203a', '#ffffff'], ['DEPORTES', '#1b57a8', '#ffffff']],
  clinica: [['CONSULTORIOS', '#e9f1f4', '#1a5f86'], ['LABORATORIO', '#ffffff', '#1c7a6b']],
  ferreteria: [['FERRETERÍA', '#e0a11c', '#1f1f1f']],
  policia: [['POLICÍA', '#12305e', '#ffffff']],
  nafta: [['ESTACIÓN', '#1b57a8', '#ffffff']],
  varios: [['LIBRERÍA', '#f5f0e2', '#1f4f94'], ['PELUQUERÍA', '#191919', '#e8b7c8'], ['LOTERÍA', '#f3f3f3', '#c02222'], ['ÓPTICA', '#ffffff', '#14467c'], ['CELULARES', '#5b2a83', '#ffffff'], ['FOTOCOPIAS', '#f4d23c', '#222222'], ['REMISES', '#f0c419', '#1c1c1c'], ['INMOBILIARIA', '#16324f', '#ffffff'], ['YERBA MATE', '#2f5b2b', '#f1ead2'], ['MUEBLES', '#6b3b20', '#f3e6cf'], ['PASAJES A ENCARNACIÓN', '#0f86a8', '#ffffff'], ['CAMBIO · GUARANÍES', '#ffffff', '#1b6b3a'], ['ARTESANÍAS MBYA', '#7a4a22', '#f4e2b8'], ['SE ALQUILA', '#ffffff', '#c8241d']],
};

export interface Atlas { textura: Texture; en: (n: string) => UV; hay: (prefijo: string) => string[]; }

export function crearAtlas(e: Scene): Atlas {
  const lugar = new Map<string, UV>(), pend: { n: string; w: number; h: number; f: Pintar }[] = [];
  const poner = (n: string, metrosAncho: number, metrosAlto: number, f: Pintar) => pend.push({ n, w: Math.round(metrosAncho * PX), h: Math.round(metrosAlto * PX), f });

  const vidrio = (g: G, r: () => number, x: number, y: number, w: number, h: number) => {
    const d = g.createLinearGradient(x, y, x + w * 0.7, y + h); d.addColorStop(0, '#73899a'); d.addColorStop(0.35, '#34434f'); d.addColorStop(0.6, '#1d272f'); d.addColorStop(1, '#12181d'); g.fillStyle = d; g.fillRect(x, y, w, h);
    g.fillStyle = 'rgba(190,212,228,.16)'; g.beginPath(); g.moveTo(x + w * 0.15, y); g.lineTo(x + w * 0.42, y); g.lineTo(x + w * 0.1, y + h); g.lineTo(x, y + h); g.lineTo(x, y + h * 0.5); g.fill();
    const q = r(); if (q < 0.4) { g.fillStyle = elegir(r, ['rgba(226,218,198,.5)', 'rgba(170,90,70,.4)', 'rgba(240,240,240,.42)']); const lado = r() < 0.5; g.fillRect(lado ? x : x + w * 0.62, y, w * 0.38, h); g.fillStyle = 'rgba(0,0,0,.14)'; for (let i = 0; i < 5; i++) g.fillRect((lado ? x : x + w * 0.62) + i * w * 0.08, y, 2, h); }
    else if (q < 0.52) { g.strokeStyle = 'rgba(220,232,240,.7)'; g.lineWidth = 1.2; const cx = x + w * entre(r, 0.3, 0.7), cy = y + h * entre(r, 0.3, 0.7); g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = '#05070a'; g.beginPath(); for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.28, d2 = Math.min(w, h) * entre(r, 0.12, 0.3); g.lineTo(cx + Math.cos(a) * d2, cy + Math.sin(a) * d2); } g.fill(); for (let i = 0; i < 9; i++) { const a = r() * 6.28; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * w, cy + Math.sin(a) * w); g.stroke(); } g.restore(); }
  };
  const marco = (g: G, x: number, y: number, w: number, h: number, c: string, t = 6) => { g.strokeStyle = c; g.lineWidth = t; g.strokeRect(x + t / 2, y + t / 2, w - t, h - t); };
  const lamas = (g: G, x: number, y: number, w: number, h: number, c: string, paso = 7) => { g.fillStyle = c; g.fillRect(x, y, w, h); for (let k = y; k < y + h - 2; k += paso) { g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(x, k, w, 2); g.fillStyle = 'rgba(255,255,255,.14)'; g.fillRect(x, k + 2, w, 1.5); } };
  const barrotes = (g: G, x: number, y: number, w: number, h: number, c: string, paso = 13, t = 3.4) => { g.fillStyle = c; for (let k = x; k <= x + w; k += paso) g.fillRect(k - t / 2, y, t, h); for (const f of [0.02, 0.35, 0.68, 0.98]) g.fillRect(x, y + h * f - t / 2, w, t + 1); };
  const mugre = (g: G, w: number, h: number, r: () => number, k = 0.3) => { const d = g.createLinearGradient(0, h, 0, h * 0.4); d.addColorStop(0, `rgba(90,48,26,${k})`); d.addColorStop(1, 'rgba(90,48,26,0)'); g.fillStyle = d; g.fillRect(0, 0, w, h); for (let i = 0; i < 7; i++) { g.fillStyle = `rgba(30,22,16,${entre(r, 0.05, 0.16)})`; g.fillRect(r() * w, r() * h * 0.5, entre(r, 1, 4), h * entre(r, 0.2, 0.6)); } };

  // --- ventanas de casas y departamentos
  for (let i = 0; i < 5; i++) poner(`ventana${i}`, 1.5, 1.25, (g, w, h, r) => { const c = ['#e9e9e6', '#e9e9e6', '#8c8f90', '#3a3a3a', '#6d4a30'][i]; vidrio(g, r, 0, 0, w, h); const baja = [0, 0.45, 0.2, 0, 0.75][i]; if (baja) lamas(g, 0, 0, w, h * baja, ['#d9d4c6', '#d9d4c6', '#b7b2a4', '#ccc', '#8a6a4a'][i]); marco(g, 0, 0, w, h, c, 7); g.fillStyle = c; g.fillRect(w / 2 - 3.5, h * baja, 7, h); });
  for (let i = 0; i < 3; i++) poner(`reja${i}`, 1.5, 1.25, (g, w, h, r) => { const c = ['#e9e9e6', '#7b5638', '#e2ddd0'][i]; vidrio(g, r, 0, 0, w, h); marco(g, 0, 0, w, h, c, 8); g.fillStyle = c; g.fillRect(w / 2 - 4, 0, 8, h); barrotes(g, 4, 3, w - 8, h - 6, ['#1d1d1d', '#e8e8e4', '#20301f'][i]); });
  for (let i = 0; i < 3; i++) poner(`celosia${i}`, 1.9, 1.35, (g, w, h, r) => { const c = ['#4c6a50', '#6d4527', '#7f8f98'][i]; vidrio(g, r, w * 0.27, 0, w * 0.46, h); marco(g, w * 0.26, 0, w * 0.48, h, '#ddd5c4', 6); lamas(g, 0, 0, w * 0.26, h, c, 6); lamas(g, w * 0.74, 0, w * 0.26, h, c, 6); marco(g, 0, 0, w * 0.26, h, c, 5); marco(g, w * 0.74, 0, w * 0.26, h, c, 5); });
  for (let i = 0; i < 3; i++) poner(`ventanal${i}`, 2.1, 2.1, (g, w, h, r) => { const c = ['#e9e9e6', '#55585a', '#6d4a30'][i]; vidrio(g, r, 0, 0, w / 2, h); vidrio(g, r, w / 2, 0, w / 2, h); if (i !== 1) lamas(g, 0, 0, w, h * [0.3, 0, 0.55][i], '#cfc9ba'); marco(g, 0, 0, w, h, c, 8); g.fillStyle = c; g.fillRect(w / 2 - 5, 0, 10, h); });
  poner('ventanita', 0.6, 0.5, (g, w, h, r) => { vidrio(g, r, 0, 0, w, h); marco(g, 0, 0, w, h, '#d8d8d4', 6); });
  for (let i = 0; i < 2; i++) poner(`oficina${i}`, 2.6, 1.5, (g, w, h, r) => { for (let k = 0; k < 3; k++) vidrio(g, r, (k * w) / 3, 0, w / 3, h); if (i) lamas(g, 0, 0, w * 0.67, h * 0.5, '#d6d2c6', 5); marco(g, 0, 0, w, h, i ? '#d9d9d5' : '#3c4144', 7); g.fillStyle = i ? '#d9d9d5' : '#3c4144'; g.fillRect(w / 3 - 3, 0, 6, h); g.fillRect((w * 2) / 3 - 3, 0, 6, h); });
  // --- casas viejas: puertas y ventanas altas de madera
  for (let i = 0; i < 4; i++) poner(`puerta-alta${i}`, 1.2, 2.9, (g, w, h, r) => { const c = ['#d9cf9e', '#5b3a22', '#3f5a48', '#7a4a2a'][i]; g.fillStyle = c; g.fillRect(0, 0, w, h); vidrio(g, r, w * 0.1, h * 0.03, w * 0.8, h * 0.13); for (const x of [0.08, 0.54]) for (const [y, a] of [[0.2, 0.3], [0.53, 0.18], [0.74, 0.2]]) { g.fillStyle = 'rgba(0,0,0,.24)'; g.fillRect(w * x, h * y, w * 0.38, h * a); g.fillStyle = c; g.fillRect(w * x + 5, h * y + 5, w * 0.38 - 9, h * a - 9); g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(w * x + 5, h * y + 5, w * 0.38 - 9, 3); } g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(w / 2 - 1.5, h * 0.18, 3, h * 0.82); g.fillStyle = '#c9a85a'; g.fillRect(w * 0.56, h * 0.58, 5, 12); marco(g, 0, 0, w, h, 'rgba(0,0,0,.35)', 4); mugre(g, w, h, r); });
  for (let i = 0; i < 4; i++) poner(`ventana-alta${i}`, 1.15, 2.2, (g, w, h, r) => { const c = ['#d9cf9e', '#5b3a22', '#3f5a48', '#e8e4d8'][i]; vidrio(g, r, 0, 0, w, h); if (i !== 3) { lamas(g, 0, h * 0.18, w * 0.48, h * 0.82, c, 7); if (i !== 2) lamas(g, w * 0.52, h * 0.18, w * 0.48, h * 0.82, c, 7); } g.fillStyle = c; g.fillRect(w / 2 - 4, 0, 8, h); g.fillRect(0, h * 0.17, w, 7); marco(g, 0, 0, w, h, c, 7); if (i !== 1) barrotes(g, 3, h * 0.2, w - 6, h * 0.79, '#1b1b1b', 15, 3); });
  // --- puertas de casa, portones
  for (let i = 0; i < 4; i++) poner(`puerta${i}`, 0.95, 2.1, (g, w, h, r) => { g.fillStyle = ['#6b4226', '#8a5a34', '#e6e4de', '#37474f'][i]; g.fillRect(0, 0, w, h); for (let k = 0; k < 3; k++) { g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(w * 0.14, h * (0.07 + k * 0.31), w * 0.72, h * 0.25); g.fillStyle = 'rgba(255,255,255,.1)'; g.fillRect(w * 0.18, h * (0.09 + k * 0.31), w * 0.64, h * 0.21); } g.fillStyle = '#d8c48a'; g.fillRect(w * 0.82, h * 0.5, 6, 14); if (i > 1) barrotes(g, 2, 2, w - 4, h - 4, '#222', 14, 3.2); marco(g, 0, 0, w, h, '#2c211a', 4); mugre(g, w, h, r); });
  for (let i = 0; i < 4; i++) poner(`porton${i}`, 2.7, 2.3, (g, w, h, r) => { const c = ['#8f9698', '#6b4a30', '#e2e0d8', '#3f5a4a'][i]; g.fillStyle = c; g.fillRect(0, 0, w, h); if (i === 1) for (let k = 0; k < w; k += 16) { g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(k, 0, 2, h); } else for (let k = 0; k < h; k += i === 2 ? h / 4 : 11) { g.fillStyle = 'rgba(0,0,0,.26)'; g.fillRect(0, k, w, 2.5); g.fillStyle = 'rgba(255,255,255,.16)'; g.fillRect(0, k + 2.5, w, 2); } marco(g, 0, 0, w, h, 'rgba(0,0,0,.45)', 5); mugre(g, w, h, r, 0.45); });
  // --- comercios
  const mano = (g: G, w: number, h: number, r: () => number) => { g.save(); g.translate(w / 2, h * 0.58); g.rotate(entre(r, -0.09, 0.09)); g.font = `bold ${Math.floor(entre(r, 34, 46))}px "Marker Felt", "Comic Sans MS", cursive`; g.textAlign = 'center'; g.fillStyle = elegir(r, ['rgba(160,18,18,.85)', 'rgba(20,20,20,.8)', 'rgba(240,240,232,.85)']); g.fillText(elegir(r, ['NO ENTRAR', 'AYUDA', 'VACÍO', 'AL RÍO →', 'S.O.S.', 'CUIDADO', 'NO HAY AGUA']), 0, 0); g.restore(); };
  for (let i = 0; i < 5; i++) poner(`cortina${i}`, 3, 2.6, (g, w, h, r) => { lamas(g, 0, 0, w, h, ['#8d9496', '#6a7880', '#7d6e5b', '#4f6757', '#9b9b95'][i], 9); g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(0, 0, 6, h); g.fillRect(w - 6, 0, 6, h); g.fillRect(0, h - 9, w, 9); if (i === 1 || i === 4) mano(g, w, h, r); mugre(g, w, h, r, 0.4); });
  for (let i = 0; i < 5; i++) poner(`vidriera${i}`, 3, 2.6, (g, w, h, r) => {
    g.fillStyle = '#14181b'; g.fillRect(0, 0, w, h); const d = g.createLinearGradient(0, 0, 0, h); d.addColorStop(0, 'rgba(120,140,150,.5)'); d.addColorStop(1, 'rgba(30,34,38,.2)'); g.fillStyle = d; g.fillRect(0, 0, w, h);
    for (let e2 = 0; e2 < 3; e2++) { const y = h * (0.42 + e2 * 0.2); g.fillStyle = 'rgba(160,140,110,.5)'; g.fillRect(w * 0.05, y, w * 0.55, 4); for (let k = 0; k < 9; k++) if (r() < 0.6) { g.fillStyle = elegir(r, ['#a33d2e', '#d0a63c', '#4c7a94', '#7d8f5a', '#c9c4b8']); const a = entre(r, 12, 26); g.fillRect(w * 0.06 + k * w * 0.06, y - a, 14, a); } }
    g.fillStyle = 'rgba(200,220,232,.12)'; g.beginPath(); g.moveTo(w * 0.2, 0); g.lineTo(w * 0.42, 0); g.lineTo(w * 0.12, h); g.lineTo(0, h); g.lineTo(0, h * 0.7); g.fill();
    const c = ['#c8c8c4', '#2d2d2d', '#7a2a22', '#c8c8c4', '#24506e'][i]; g.fillStyle = c; g.fillRect(w * 0.64, 0, 7, h); g.fillRect(0, h * 0.18, w, 6); g.fillRect(0, h * 0.93, w * 0.64, h * 0.07); marco(g, 0, 0, w, h, c, 9); g.fillStyle = '#c8c8c4'; g.fillRect(w * 0.7, h * 0.5, 5, 40);
    if (i === 3) for (let k = 0; k < 4; k++) { g.save(); g.translate(w * 0.33, h * (0.25 + k * 0.2)); g.rotate(entre(r, -0.1, 0.1)); g.fillStyle = elegir(r, ['#7a5a3a', '#8b6a46', '#5f452d']); g.fillRect(-w * 0.32, -11, w * 0.64, 22); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(-w * 0.32, 9, w * 0.64, 2); g.restore(); } mugre(g, w, h, r, 0.3); });
  for (const [t, l] of Object.entries(CARTELES)) l.forEach(([texto, fondo, letra], i) => poner(`cartel-${t}${i}`, 3, 0.72, (g, w, h, r) => { g.fillStyle = fondo; g.fillRect(0, 0, w, h); let p = 52; do { g.font = `800 ${p}px "Avenir Next Condensed", "Arial Narrow", Arial, sans-serif`; p -= 2; } while (g.measureText(texto).width > w * 0.9); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = letra; g.fillText(texto, w / 2, h / 2 + 2); marco(g, 0, 0, w, h, 'rgba(0,0,0,.35)', 4); mugre(g, w, h, r, 0.25); }));
  for (const [n, [texto, fondo, letra, metros]] of Object.entries(LETREROS)) poner(`letrero-${n}`, metros * 0.64, 0.32, (g, w, h) => {
    g.fillStyle = fondo;
    g.fillRect(0, 0, w, h);
    let p = 33;
    do g.font = `800 ${p--}px "Avenir Next Condensed", "Arial Narrow", Arial, sans-serif`; while (g.measureText(texto).width > w * 0.94);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = letra;
    g.fillText(texto, w / 2, h / 2 + 1);
  });
  // --- piezas sueltas
  poner('aire', 0.8, 0.55, (g, w, h) => { g.fillStyle = '#d9d9d3'; g.fillRect(0, 0, w, h); g.fillStyle = '#5b5e5f'; g.beginPath(); g.arc(w * 0.4, h / 2, h * 0.38, 0, 6.29); g.fill(); g.strokeStyle = '#c9c9c4'; g.lineWidth = 2; for (let k = 1; k < 5; k++) { g.beginPath(); g.arc(w * 0.4, h / 2, h * 0.08 * k, 0, 6.29); g.stroke(); } for (let k = 0; k < 7; k++) { g.fillStyle = '#9a9a95'; g.fillRect(w * 0.76, h * 0.14 + k * 7, w * 0.17, 3); } });
  poner('baranda', 2, 1, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#2b2c2d'; g.fillRect(0, 0, w, 12); g.fillRect(0, h - 11, w, 7); for (let k = 0; k < w; k += 13.75) g.fillRect(k, 0, 5, h); });
  poner('balaustre', 2, 0.8, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h * 0.16); g.fillRect(0, h * 0.84, w, h * 0.16); for (let k = 0; k < 8; k++) { const x = (k + 0.5) * (w / 8); g.beginPath(); g.ellipse(x, h * 0.6, 8, h * 0.2, 0, 0, 6.29); g.fill(); g.fillRect(x - 4, h * 0.14, 8, h * 0.72); } });
  for (let i = 0; i < 2; i++) poner(`arco${i}`, 1.4, 2.8, (g, w, h, r) => { g.clearRect(0, 0, w, h); g.beginPath(); g.moveTo(0, h); g.lineTo(0, w / 2); g.arc(w / 2, w / 2, w / 2, Math.PI, 0); g.lineTo(w, h); g.closePath(); g.fillStyle = i ? '#3c2417' : '#1b2024'; g.fill(); g.save(); g.clip(); if (i) { g.fillStyle = 'rgba(255,255,255,.09)'; for (let k = 0; k < 6; k++) g.fillRect(w * 0.1, h * (0.24 + k * 0.125), w * 0.8, h * 0.09); g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(w / 2 - 2, 0, 4, h); } else { g.fillStyle = 'rgba(140,165,180,.25)'; g.fillRect(0, 0, w * 0.4, h); barrotes(g, 0, 0, w, h, '#2a2422', 18, 3); } g.restore(); g.lineWidth = 9; g.strokeStyle = '#efe4d6'; g.stroke(); void r; });
  poner('reloj', 1, 1, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#efe8d8'; g.beginPath(); g.arc(w / 2, h / 2, w * 0.48, 0, 6.29); g.fill(); g.strokeStyle = '#3a2a22'; g.lineWidth = 7; g.stroke(); g.lineWidth = 5; g.beginPath(); g.moveTo(w / 2, h * 0.2); g.lineTo(w / 2, h / 2); g.lineTo(w * 0.7, h * 0.6); g.stroke(); });
  poner('tapa', 0.7, 0.7, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#4a4744'; g.beginPath(); g.arc(w / 2, h / 2, w * 0.48, 0, 6.29); g.fill(); g.strokeStyle = '#2b2927'; g.lineWidth = 3; g.stroke(); for (let k = 0; k < 5; k++) g.fillStyle = '#35322f', g.fillRect(w * 0.2, h * (0.25 + k * 0.12), w * 0.6, 3); });
  poner('blanco', 0.3, 0.3, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); });

  pend.sort((a, b) => b.h - a.h);
  let x = 4, y = 4, fila = 0; const donde = new Map<string, [number, number]>();
  for (const q of pend) { if (x + q.w + 8 > LADO) { x = 4; y += fila + 8; fila = 0; } donde.set(q.n, [x, y]); fila = Math.max(fila, q.h); x += q.w + 8; }
  if (y + fila > LADO) throw new Error('No entra todo en la imagen de detalles: agrandá LADO');
  const textura = lienzo(e, 'detalles', LADO, LADO, (g) => pend.forEach((q, i) => {
    const [px, py] = donde.get(q.n)!; g.save(); g.translate(px, py); g.beginPath(); g.rect(0, 0, q.w, q.h); g.clip(); q.f(g, q.w, q.h, crearAzar(900 + i * 13)); g.restore();
    lugar.set(q.n, q.n === 'blanco' ? [(px + 14) / LADO, 1 - (py + 18) / LADO, (px + 18) / LADO, 1 - (py + 14) / LADO] : [(px + 2) / LADO, 1 - (py + q.h - 2) / LADO, (px + q.w - 2) / LADO, 1 - (py + 2) / LADO]);
  }), true);
  textura.anisotropicFilteringLevel = 8;
  return { textura, en: (n) => { const q = lugar.get(n); if (!q) throw new Error('No está pintado: ' + n); return q; }, hay: (p) => [...lugar.keys()].filter((k) => k.startsWith(p) && /^\d+$/.test(k.slice(p.length))) };
}
