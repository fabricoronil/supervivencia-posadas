/** Lo que hay en la vereda y en la calle: semáforos, carteles de calles, postes y cables, bolardos. */
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { Adorno, Ciudad } from '../../reglas/ciudad';
import { CorteDeVista } from '../corte';
import type { Escena } from '../escena';
import { lienzo } from '../pintura';
import type { RGB } from './ajustes';
import { Lado, Malla, Trozos, type UV } from './malla';

type Sembrar = (base: Mesh, lista: Matrix[], sombra?: boolean) => void;
const LISO: UV = [0, 0, 0, 0];
const en = (a: Adorno, y = 0.03, esc = 1) => Matrix.Compose(new Vector3(esc, esc, esc), Quaternion.RotationAxis(Vector3.Up(), a.r), new Vector3(a.x, y, a.z));
/** Una caja suelta con el centro del piso en x,z. */
export function cubo(m: Malla, x: number, y0: number, z: number, ancho: number, alto: number, fondo: number, c: RGB) { const l = new Lado(x - ancho / 2, z - fondo / 2, 1, 0, ancho); l.caja(m, 0, ancho, y0, y0 + alto, -fondo, 0, LISO, c); l.plancha(m, ancho, 0, y0, y0 + alto, -fondo, LISO, c); const b = m.p.length / 3 - 4; for (let k = 0; k < 4; k++) m.n[(b + k) * 3 + 2] = 1; }
export function tubo(m: Malla, x: number, z: number, y0: number, y1: number, r0: number, r1: number, c: RGB, n = 8) { for (let k = 0; k < n; k++) { const a = (k / n) * 6.2832, b = ((k + 1) / n) * 6.2832, h = (a + b) / 2; m.cuadro([[x + Math.cos(a) * r0, y0, z + Math.sin(a) * r0], [x + Math.cos(b) * r0, y0, z + Math.sin(b) * r0], [x + Math.cos(b) * r1, y1, z + Math.sin(b) * r1], [x + Math.cos(a) * r1, y1, z + Math.sin(a) * r1]], [Math.cos(h), 0, Math.sin(h)], LISO, c); } }

export function amueblar(e: Escena, ciudad: Ciudad, sembrar: Sembrar) {
  const hacer = (n: string, m: Malla, mat: StandardMaterial) => { const q = m.crear(n, mat, e); q.unfreezeWorldMatrix(); return q; };
  const nuevoMat = (n: string, brillo: number, corta: boolean) => { const m = new StandardMaterial(n, e.escena); m.specularColor = new Color3(brillo, brillo, brillo); m.specularPower = 60; m.maxSimultaneousLights = 5; m.backFaceCulling = false; if (corta) new CorteDeVista(m); return m; };
  const liso = nuevoMat('liso', 0.08, true), de = (t: Adorno['t']) => ciudad.adornos.filter((a) => a.t === t);

  // semáforo: columna, brazo sobre la calle y cajas amarillas, como los de las avenidas
  const s = new Malla(), am: RGB = [0.92, 0.62, 0.06], col: RGB = [0.3, 0.31, 0.32]; tubo(s, 0, 0, 0, 5.4, 0.08, 0.06, col); { const l = new Lado(0, 0.05, 1, 0, 3.4); l.caja(s, 0, 3.4, 5.25, 5.36, -0.1, 0, LISO, col); }
  for (const [x, y, z] of [[3.3, 4.35, 0], [0, 2.3, 0.2]]) { cubo(s, x, y, z, 0.32, 0.95, 0.26, am); cubo(s, x, y - 0.03, z + 0.14, 0.4, 1.02, 0.03, [0.08, 0.08, 0.08]); [[0.66, [0.6, 0.06, 0.04]], [0.37, [0.65, 0.42, 0.05]], [0.08, [0.05, 0.4, 0.16]]].forEach(([dy, c]) => cubo(s, x, y + (dy as number), z + 0.17, 0.2, 0.2, 0.05, c as unknown as RGB)); }
  sembrar(hacer('semaforo', s, liso), de('semaforo').map((a) => en(a)));
  const b = new Malla(); tubo(b, 0, 0, 0, 0.92, 0.065, 0.06, [0.33, 0.35, 0.36]); tubo(b, 0, 0, 0.92, 0.97, 0.06, 0.02, [0.5, 0.5, 0.5]); tubo(b, 0, 0, 0.74, 0.8, 0.068, 0.066, [0.85, 0.85, 0.8]); sembrar(hacer('bolardo', b, liso), de('bolardo').map((a) => en(a)));
  // postes de madera con cruceta, y los cables
  const p = new Malla(), mad: RGB = [0.32, 0.25, 0.19]; tubo(p, 0, 0, 0, 8.2, 0.15, 0.1, mad, 7); { cubo(p, 0, 7.5, 0, 1.7, 0.12, 0.12, mad); for (const x of [-0.75, -0.3, 0.3, 0.75]) tubo(p, x, 0, 7.62, 7.78, 0.04, 0.04, [0.75, 0.75, 0.72], 5); cubo(p, 0, 5.7, 0.12, 0.3, 0.5, 0.18, [0.55, 0.56, 0.56]); } sembrar(hacer('poste', p, liso), de('poste').map((a) => en(a)));
  const hilos = new Trozos(), cable = nuevoMat('cable', 0, true);
  for (const [x0, z0, x1, z1] of ciudad.cables) { const l = Lado.entre(x0, z0, x1, z1); for (const [o, y, baja] of [[-0.75, 7.75, 0.7], [-0.3, 7.75, 0.8], [0.3, 7.75, 0.75], [0.75, 7.75, 0.65], [0.1, 6.2, 1.1], [0.05, 5.9, 1.3]]) for (let k = 0; k < 6; k++) { const f = (t: number) => y - baja * 4 * t * (1 - t), a = k / 6, c = (k + 1) / 6, g = 0.022; hilos.en((x0 + x1) / 2, (z0 + z1) / 2).cuadro([l.p(l.largo * a, f(a), o - g), l.p(l.largo * c, f(c), o - g), l.p(l.largo * c, f(c) + g, o + g), l.p(l.largo * a, f(a) + g, o + g)], [0, 1, 0], LISO, [0.05, 0.05, 0.055]); } }
  hilos.crear('cables', cable, e);
  carteles(e, ciudad, liso);
}
/** Los carteles verdes con el nombre real de cada calle. */
function carteles(e: Escena, ciudad: Ciudad, liso: StandardMaterial) {
  const nombres = [...new Set(ciudad.mapa.esquinas.flatMap((q) => q.b.map((b) => b[3])).filter(Boolean))].sort(), filas = 64, H = 2048 / filas;
  const t = lienzo(e.escena, 'nombres de calles', 1024, 2048, (g) => nombres.slice(0, filas * 4).forEach((n, i) => { const x = (i % 4) * 256, y = Math.floor(i / 4) * H; g.fillStyle = '#1f7a5c'; g.fillRect(x, y, 256, H); g.strokeStyle = '#f2f5f2'; g.lineWidth = 2; g.strokeRect(x + 3, y + 3, 250, H - 6); g.fillStyle = '#fff'; let p = 21; const corto = n.replace('Avenida', 'Av.').replace('Gobernador', 'Gob.').replace('Presidente', 'Pte.'); do { g.font = `600 ${p--}px Arial, sans-serif`; } while (g.measureText(corto).width > 234); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(corto, x + 128, y + H / 2 + 1); }));
  t.anisotropicFilteringLevel = 8;
  const m = new StandardMaterial('cartel', e.escena); m.diffuseTexture = t; m.specularColor = new Color3(0.05, 0.05, 0.05); m.emissiveColor = new Color3(0.08, 0.08, 0.08); m.maxSimultaneousLights = 5; m.backFaceCulling = false; new CorteDeVista(m);
  const placas = new Trozos(), palos = new Trozos();
  for (const a of ciudad.adornos) {
    if (a.t !== 'cartel') continue; const q = ciudad.mapa.esquinas[a.e]; tubo(palos.en(a.x, a.z), a.x, a.z, 0, 2.95, 0.045, 0.045, [0.16, 0.42, 0.32], 6);
    const dichos = new Set<string>(); let y = 2.55;
    for (const [ux, uz, , n] of q.b) { const i = nombres.indexOf(n); if (i < 0 || dichos.has(n) || dichos.size > 2) continue; dichos.add(n); const u = (i % 4) / 4, v = 1 - (Math.floor(i / 4) + 1) / filas, uv: UV = [u + 0.004, v + 0.001, u + 0.246, v + 1 / filas - 0.001]; for (const s of [1, -1]) { const l = new Lado(a.x - ux * s * 0.6, a.z - uz * s * 0.6, ux * s, uz * s, 1.2); l.plancha(placas.en(a.x, a.z), 0, 1.2, y, y + 0.3, 0.03, uv, [1, 1, 1]); } y -= 0.34; }
  }
  placas.crear('placas', m, e); palos.crear('palos', liso, e, true);
}
