/** Arbolado: árboles de sombra, lapachos en flor y pindós. El lugar y el alto salen del mapa. */
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import { crearAzar, entre } from '../../reglas/azar';
import type { Adorno, Ciudad } from '../../reglas/ciudad';
import { CorteDeVista } from '../corte';
import type { Escena } from '../escena';
import { hojas, palma } from '../pintura';
import { Malla } from './malla';

type Sembrar = (base: Mesh, lista: Matrix[], sombra?: boolean) => void;
export function plantar(e: Escena, ciudad: Ciudad, corteza: StandardMaterial, sembrar: Sembrar) {
  const donde = (t: Adorno['t'], esc: (a: Adorno) => [number, number]) => ciudad.adornos.filter((a) => a.t === t).map((a) => { const [x, y] = esc(a); return Matrix.Compose(new Vector3(x, y, x), Quaternion.RotationAxis(Vector3.Up(), a.r), new Vector3(a.x, 0.03, a.z)); });
  const hoja = (n: string, t: ReturnType<typeof hojas>) => { const m = new StandardMaterial(n, e.escena); m.diffuseTexture = t; m.useAlphaFromDiffuseTexture = true; m.transparencyMode = 1; m.alphaCutOff = 0.45; m.backFaceCulling = false; m.specularColor = Color3.Black(); m.maxSimultaneousLights = 5; new CorteDeVista(m, 'arbol'); return m; };
  for (const lap of [false, true]) {
    const r = crearAzar(lap ? 21 : 22), partes = [CreateCylinder('t', { height: 3.2, diameterBottom: 0.32, diameterTop: 0.2, tessellation: 7 }, e.escena)]; partes[0].position.y = 1.6;
    for (let i = 0; i < 5; i++) { const b = CreateCylinder('b', { height: 3, diameterBottom: 0.2, diameterTop: 0.05, tessellation: 5 }, e.escena); b.bakeTransformIntoVertices(Matrix.Translation(0, 1.5, 0)); b.position.y = 2.8; b.rotationQuaternion = Quaternion.RotationYawPitchRoll((i * 6.2832) / 5 + r(), entre(r, 0.45, 1), 0); partes.push(b); }
    const tronco = Mesh.MergeMeshes(partes, true)!; tronco.name = 'tronco'; tronco.material = corteza;
    // la copa son varios racimos, no una bola
    const c = new Malla(), racimos = Array.from({ length: 7 }, (_, i) => i === 0 ? [0, 5.7, 0, 1.25] : [Math.cos(i * 1.05) * entre(r, 1.2, 1.8), entre(r, 4.5, 5.5), Math.sin(i * 1.05) * entre(r, 1.2, 1.8), entre(r, 0.85, 1.2)]);
    for (const [cx, cy, cz, R] of racimos) for (let i = 0; i < 11; i++) {
      const a = r() * 6.28, h = entre(r, -0.6, 1), rad = Math.sqrt(Math.max(0, 1 - h * h * 0.8)) * entre(r, 0.6, 1), px = cx + Math.cos(a) * rad * R, py = cy + h * R * 0.75, pz = cz + Math.sin(a) * rad * R, n = new Vector3(px * 0.8 + (px - cx), (py - 4.2) * 1.6, pz * 0.8 + (pz - cz)).normalize(), t = entre(r, 0.62, 1);
      const q = Quaternion.RotationYawPitchRoll(r() * 6.28, entre(r, -1.2, 1.2), r() * 6.28), ux = Vector3.Right().applyRotationQuaternion(q).scale(t), uy = Vector3.Up().applyRotationQuaternion(q).scale(t), s = 0.55 + 0.45 * Math.min(1, Math.max(0, (py - 4) / 2.4)), b = c.p.length / 3;
      for (const [su, sv] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) c.punto(px + ux.x * su + uy.x * sv, py + ux.y * su + uy.y * sv, pz + ux.z * su + uy.z * sv, n.x, n.y, n.z, (su + 1) / 2, (sv + 1) / 2, [s, s, s]); c.i.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
    const copa = c.crear('copa', hoja('copa' + lap, hojas(e.escena, lap)), e), l = donde(lap ? 'lapacho' : 'arbol', (a) => { const s = 0.85 + a.e * 1.25; return [s, s * 0.95]; }); sembrar(tronco, l); sembrar(copa, l);
  }
  // pindó: tronco liso y hojas largas que cuelgan
  const r = crearAzar(77), t = CreateCylinder('t', { height: 6.4, diameterBottom: 0.3, diameterTop: 0.2, tessellation: 8 }, e.escena); t.position.y = 3.2; const tronco = Mesh.MergeMeshes([t], true)!; tronco.name = 'tronco palma'; tronco.material = corteza;
  const c = new Malla();
  for (let i = 0; i < 24; i++) {
    const a = i * 2.4 + r() * 0.3, sube = entre(r, -0.3, 1.25), largo = entre(r, 2.2, 3), dx = Math.cos(a), dz = Math.sin(a), N = 6; let x = 0, y = 6.3, ang = sube; let antes: number[] | null = null;
    for (let k = 0; k <= N; k++) {
      const w = 0.42 * Math.sin(Math.PI * (0.16 + 0.84 * (k / N)) ** 0.8) + 0.08, cae = 0.7, f = 0.62 + 0.38 * (k / N), fila = [-1, 0, 1].map((s) => c.punto(dx * x - dz * w * s, y - Math.abs(s) * w * cae, dz * x + dx * w * s, dx * 0.3 - dz * s * 0.3, 0.9, dz * 0.3 + dx * s * 0.3, (s + 1) / 2, k / N, [f, f, f]));
      if (antes) for (const q of [0, 1]) c.i.push(antes[q], fila[q], fila[q + 1], antes[q], fila[q + 1], antes[q + 1]); antes = fila; x += (Math.cos(ang) * largo) / N; y += (Math.sin(ang) * largo) / N; ang -= entre(r, 0.32, 0.46);
    }
  }
  const l = donde('palma', (a) => { const s = 0.85 + a.e * 0.5; return [s, s]; }); sembrar(tronco, l); sembrar(c.crear('copa palma', hoja('palma', palma(e.escena)), e), l);
}
