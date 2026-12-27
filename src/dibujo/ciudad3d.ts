import '@babylonjs/core/Meshes/thinInstanceMesh';
import '@babylonjs/loaders/glTF/2.0';
import earcut from 'earcut';
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import { crearAzar, elegir, entre } from '../reglas/azar';
import type { Adorno, Ciudad } from '../reglas/ciudad';
import { CorteDeVista } from './corte';
import type { Escena } from './escena';
import { frentes, hojas, olas } from './pintura';

/** Los colores de los modelos se leen igual que los de las demás texturas (si no, salen casi negros). */
export const GLTF = { pluginOptions: { gltf: { useSRGBBuffers: false } } };
const TROZO = 90;   // la ciudad se corta en cuadrados para dibujar solo lo que se ve
const BASE = import.meta.env.BASE_URL;

class Malla {
  p: number[] = []; n: number[] = []; u: number[] = []; c: number[] = []; i: number[] = [];
  punto(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number, c: readonly number[] = [1, 1, 1]) { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.u.push(u, v); this.c.push(c[0], c[1], c[2], 1); return this.p.length / 3 - 1; }
  crear(nombre: string, m: StandardMaterial, e: Escena, sombra = false) {
    const q = new Mesh(nombre, e.escena), d = new VertexData(); d.positions = this.p; d.normals = this.n; d.uvs = this.u; d.colors = this.c; d.indices = this.i; d.applyToMesh(q);
    q.material = m; q.hasVertexAlpha = false; q.receiveShadows = true; q.freezeWorldMatrix(); q.isPickable = false; e.fija(q, sombra); return q;
  }
}
class Trozos {
  private m = new Map<string, Malla>();
  en(x: number, z: number) { const k = `${Math.floor(x / TROZO)},${Math.floor(z / TROZO)}`; let q = this.m.get(k); if (!q) this.m.set(k, (q = new Malla())); return q; }
  crear(n: string, mat: StandardMaterial, e: Escena, sombra = false) { for (const [k, q] of this.m) q.crear(`${n} ${k}`, mat, e, sombra); }
}

export class Ciudad3D {
  private agua!: Texture;
  constructor(private e: Escena, private ciudad: Ciudad) {}

  private material(nombre: string, tex: string | null, metros: number, relieve = false) {
    const m = new StandardMaterial(nombre, this.e.escena); m.specularColor = new Color3(0.06, 0.06, 0.06); m.maxSimultaneousLights = 5;
    if (tex) {
      const t = new Texture(`${BASE}texturas/${tex}.webp`, this.e.escena); t.uScale = t.vScale = 1 / metros; t.anisotropicFilteringLevel = 8; m.diffuseTexture = t;
      if (relieve) { const b = new Texture(`${BASE}texturas/${tex}-relieve.webp`, this.e.escena); b.uScale = b.vScale = 1 / metros; m.bumpTexture = b; b.level = 0.9; }
    }
    return m;
  }

  async crear() {
    const { mapa } = this.ciudad, e = this.e;
    // --- suelo de las manzanas, veredas, calles, plazas
    const suelo = this.material('tierra', 'tierra', 5, true), vereda = this.material('vereda', 'vereda', 3.2, true), asfalto = this.material('asfalto', 'asfalto', 6, true), pasto = this.material('pasto', 'pasto', 4), arena = this.material('arena', 'arena', 4), linea = this.material('linea', null, 1);
    linea.diffuseColor = new Color3(0.72, 0.7, 0.62); asfalto.diffuseColor = new Color3(1, 1, 1.03); asfalto.specularColor = new Color3(0.12, 0.12, 0.12); pasto.diffuseColor = new Color3(0.82, 0.86, 0.66); vereda.diffuseColor = new Color3(1.25, 1.2, 1.15); suelo.diffuseColor = new Color3(1.25, 1.0, 0.88);
    const [x0, z0, x1, z1] = mapa.limites, tT = new Trozos(), B = 60;
    for (let x = Math.floor((x0 - B) / TROZO) * TROZO; x < x1 + B; x += TROZO) for (let z = Math.floor((z0 - B) / TROZO) * TROZO; z < z1 + B; z += TROZO) this.plano(tT.en(x + 1, z + 1), [x, z, x + TROZO, z, x + TROZO, z + TROZO, x, z + TROZO], 0);
    tT.crear('tierra', suelo, e);
    this.manchones('terraza', new Color3(2.3, 2.05, 1.8), 0.01, 1.3, 31); this.manchones('pasto', new Color3(0.95, 1, 0.75), 0.02, 0.35, 77);
    const tV = new Trozos(), tA = new Trozos(), tL = new Trozos(), tP = new Trozos(), tR = new Trozos();
    const autos = new Set(['primary', 'secondary', 'tertiary', 'residential', 'service', 'secondary_link']);
    for (const c of mapa.calles) {
      const deAutos = autos.has(c.t);
      if (deAutos) { this.cinta(tV, c.p, c.a / 2 + (c.t === 'service' ? 0.8 : 3), 0.03); this.cinta(tA, c.p, c.a / 2, 0.07); if (c.t === 'primary' || c.t === 'secondary') this.rayas(tL, c.p, 0.09); }
      else this.cinta(tV, c.p, c.a / 2, 0.06);
    }
    for (const v of mapa.verdes) { let sx = 0, sz = 0; for (let i = 0; i < v.p.length; i += 2) { sx += v.p[i]; sz += v.p[i + 1]; } this.plano((v.t === 'arena' ? tR : tP).en((sx * 2) / v.p.length, (sz * 2) / v.p.length), v.p, 0.045); }
    tV.crear('vereda', vereda, e); tA.crear('asfalto', asfalto, e); tL.crear('linea', linea, e); tP.crear('pasto', pasto, e); tR.crear('arena', arena, e);
    this.rio(); await this.edificios(); this.arboles(); await this.objetos(); this.hitos();
  }
  animar(t: number) { this.agua.uOffset = t * 0.012; this.agua.vOffset = t * 0.007; }

  /** Cemento y yuyos que se mezclan de a manchones sobre la tierra colorada. "cuanto" más alto, más tapa. */
  private manchones(tex: string, color: Color3, y: number, cuanto: number, semilla: number) {
    const m = this.material('manchon ' + tex, tex, 4); m.diffuseColor = color; m.zOffset = -0.5; const [x0, z0, x1, z1] = this.ciudad.mapa.limites, P = 5, r = crearAzar(semilla), azar = Array.from({ length: 4096 }, () => r());
    const ruido = (x: number, z: number) => { const i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j, s = f * f * (3 - 2 * f), t = g * g * (3 - 2 * g), v = (a: number, b: number) => azar[((a * 73 + b * 151) % 4096 + 4096) % 4096]; return (v(i, j) * (1 - s) + v(i + 1, j) * s) * (1 - t) + (v(i, j + 1) * (1 - s) + v(i + 1, j + 1) * s) * t; };
    for (let X = x0 - 45; X < x1 + 45; X += TROZO) for (let Z = z0 - 45; Z < z1 + 45; Z += TROZO) {
      const q = new Malla(), n = TROZO / P;
      for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const x = X + i * P, z = Z + j * P, a = ruido(x / 23, z / 23) * 0.65 + ruido(x / 7, z / 7) * 0.35 - 0.5 + (cuanto - 0.7) * 0.5; q.punto(x, y, z, 0, 1, 0, x, z); q.c[q.c.length - 1] = Math.max(0, Math.min(1, a * 5 + 0.5)); if (i < n && j < n) { const b = j * (n + 1) + i; q.i.push(b, b + 1, b + n + 2, b, b + n + 2, b + n + 1); } }
      const k = q.crear('manchon', m, this.e); k.hasVertexAlpha = true; k.alphaIndex = 1;
    }
  }
  private plano(m: Malla, p: number[], y: number, c?: readonly number[], esc = 1) {
    const b = m.p.length / 3; for (let i = 0; i < p.length; i += 2) m.punto(p[i], y, p[i + 1], 0, 1, 0, p[i] * esc, p[i + 1] * esc, c);
    const t = earcut(p); for (let i = 0; i < t.length; i += 3) {
      const [a, q, r] = [t[i], t[i + 1], t[i + 2]], cr = (p[q * 2] - p[a * 2]) * (p[r * 2 + 1] - p[a * 2 + 1]) - (p[q * 2 + 1] - p[a * 2 + 1]) * (p[r * 2] - p[a * 2]);
      if (cr > 0) m.i.push(b + a, b + q, b + r); else m.i.push(b + a, b + r, b + q);
    }
  }
  private cinta(t: Trozos, p: number[], medio: number, y: number) {
    for (let k = 0; k + 3 < p.length; k += 2) {
      const [ax, az, bx, bz] = p.slice(k, k + 4), l = Math.hypot(bx - ax, bz - az); if (l < 0.05) continue;
      const ux = (bx - ax) / l, uz = (bz - az) / l, n = Math.ceil(l / 45);
      for (let s = 0; s < n; s++) {
        const a = (l * s) / n - (s === 0 ? medio * 0.4 : 0), b = (l * (s + 1)) / n + (s === n - 1 ? medio * 0.4 : 0), x0 = ax + ux * a, z0 = az + uz * a, x1 = ax + ux * b, z1 = az + uz * b;
        this.plano(t.en((x0 + x1) / 2, (z0 + z1) / 2), [x0 - uz * medio, z0 + ux * medio, x1 - uz * medio, z1 + ux * medio, x1 + uz * medio, z1 - ux * medio, x0 + uz * medio, z0 - ux * medio], y);
      }
    }
  }
  private rayas(t: Trozos, p: number[], y: number) {
    let resto = 0;
    for (let k = 0; k + 3 < p.length; k += 2) {
      const [ax, az, bx, bz] = p.slice(k, k + 4), l = Math.hypot(bx - ax, bz - az); if (l < 0.05) continue; const ux = (bx - ax) / l, uz = (bz - az) / l;
      for (; resto < l; resto += 6) { const x = ax + ux * resto, z = az + uz * resto, x2 = x + ux * 2.4, z2 = z + uz * 2.4, m = 0.07; this.plano(t.en(x, z), [x - uz * m, z + ux * m, x2 - uz * m, z2 + ux * m, x2 + uz * m, z2 - ux * m, x + uz * m, z - ux * m], y); }
      resto -= l;
    }
  }
  private rio() {
    const { rio, limites: [x0, z0, x1, z1] } = this.ciudad.mapa, m = new StandardMaterial('agua', this.e.escena); this.agua = olas(this.e.escena); this.agua.uScale = this.agua.vScale = 1 / 9;
    m.emissiveColor = new Color3(0.012, 0.018, 0.02); m.diffuseColor = new Color3(0.2, 0.27, 0.29); m.specularColor = new Color3(0.7, 0.7, 0.65); m.specularPower = 90; m.bumpTexture = this.agua; m.maxSimultaneousLights = 5;
    const q = new Malla(); this.plano(q, rio, 0.1); q.crear('rio', m, this.e);
    // baranda de la Costanera
    const metal = this.material('baranda', null, 1); metal.diffuseColor = new Color3(0.36, 0.39, 0.38); const t = new Trozos();
    const caja = (x: number, y: number, z: number, ux: number, uz: number, l: number, a: number, h: number) => {
      const g = t.en(x, z); for (const [nx, ny, nz, e1, e2] of [[-uz, 0, ux, [ux, 0, uz], [0, 1, 0]], [uz, 0, -ux, [ux, 0, uz], [0, 1, 0]], [0, 1, 0, [ux, 0, uz], [-uz, 0, ux]], [ux, 0, uz, [-uz, 0, ux], [0, 1, 0]], [-ux, 0, -uz, [-uz, 0, ux], [0, 1, 0]]] as [number, number, number, number[], number[]][]) {
        const da = Math.abs(nx * ux + nz * uz) * l + Math.abs(ny) * h + Math.abs(nx * -uz + nz * ux) * a, l1 = e1[0] === ux && e1[2] === uz ? l : a, l2 = e2[1] ? h : a, b = g.p.length / 3;
        for (const [s1, s2] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) g.punto(x + nx * da + e1[0] * l1 * s1 + e2[0] * l2 * s2, y + ny * da + e2[1] * l2 * s2, z + nz * da + e1[2] * l1 * s1 + e2[2] * l2 * s2, nx, ny, nz, 0, 0); g.i.push(b, b + 1, b + 2, b, b + 2, b + 3);
      }
    };
    metal.backFaceCulling = false;
    for (let i = 0; i < rio.length; i += 2) {
      const ax = rio[i], az = rio[i + 1], bx = rio[(i + 2) % rio.length], bz = rio[(i + 3) % rio.length], l = Math.hypot(bx - ax, bz - az); if (l < 0.5 || l > 400 || Math.min(ax, bx) > x1 + 100 || Math.max(az, bz) > z1 + 120 || Math.min(az, bz) < z0 - 100 || ax < x0) continue;
      const ux = (bx - ax) / l, uz = (bz - az) / l; caja((ax + bx) / 2, 1.05, (az + bz) / 2, ux, uz, l / 2, 0.045, 0.045); caja((ax + bx) / 2, 0.6, (az + bz) / 2, ux, uz, l / 2, 0.025, 0.025); caja((ax + bx) / 2, 0.12, (az + bz) / 2, ux, uz, l / 2, 0.25, 0.14);
      for (let k = 1; k < l; k += 2.2) caja(ax + ux * k, 0.55, az + uz * k, ux, uz, 0.05, 0.05, 0.52);
    }
    t.crear('baranda', metal, this.e, true);
  }

  private async edificios() {
    const e = this.e, colores = [[1, 0.97, 0.9], [1, 0.88, 0.68], [0.93, 0.8, 0.72], [0.82, 0.9, 0.9], [0.97, 0.93, 0.93], [0.86, 0.93, 0.8], [1, 0.78, 0.66]];
    const muros = (await frentes(e.escena, BASE)).map((t, i) => { const m = new StandardMaterial('muro' + i, e.escena); m.diffuseTexture = t; m.specularColor = new Color3(0.04, 0.04, 0.04); m.backFaceCulling = false; m.maxSimultaneousLights = 5; new CorteDeVista(m); return m; });
    const terraza = this.material('terraza', 'terraza', 4), chapa = this.material('chapa', 'chapa', 3); terraza.diffuseColor = new Color3(1.9, 1.75, 1.6); for (const m of [terraza, chapa]) { m.backFaceCulling = false; new CorteDeVista(m); }
    const tm = muros.map(() => new Trozos()), tt = new Trozos(), tc = new Trozos(), tanques: Matrix[] = [];
    this.ciudad.mapa.edificios.forEach((ed, k) => {
      const r = crearAzar(k + 11), p = ed.p, col = elegir(r, colores), est = ed.h > 9 && r() < 0.6 ? 3 : ed.e % 3, techo = ed.h - (ed.h > 4 ? 0.7 : 0.35); let cx = 0, cz = 0; for (let i = 0; i < p.length; i += 2) { cx += p[i]; cz += p[i + 1]; } cx /= p.length / 2; cz /= p.length / 2;
      const m = tm[est].en(cx, cz), pisos = Math.max(1, Math.round(ed.h / 3.2)), hp = ed.h / pisos;
      for (let i = 0; i < p.length; i += 2) {
        const ax = p[i], az = p[i + 1], bx = p[(i + 2) % p.length], bz = p[(i + 3) % p.length], l = Math.hypot(bx - ax, bz - az); if (l < 0.2) continue;
        const nx = (bz - az) / l, nz = -(bx - ax) / l, mod = Math.max(0.35, Math.round(l / 3.2)) * 0.25, u0 = Math.floor(r() * 4) * 0.25;
        for (let f = 0; f < pisos; f++) {
          const v0 = (f === 0 ? 0 : 1 + Math.floor(r() * 3)) * 0.25 + 0.002, y0 = f * hp, y1 = y0 + hp, s = f === 0 ? 0.86 : 1, c0 = [col[0] * s, col[1] * s, col[2] * s];
          const a = m.punto(ax, y0, az, nx, 0, nz, u0, v0, c0), b = m.punto(bx, y0, bz, nx, 0, nz, u0 + mod, v0, c0), c = m.punto(bx, y1, bz, nx, 0, nz, u0 + mod, v0 + 0.246, col), d = m.punto(ax, y1, az, nx, 0, nz, u0, v0 + 0.246, col); m.i.push(a, c, b, a, d, c);
        }
      }
      const deChapa = ed.h < 4 && r() < 0.6, g = r() * 0.25 + 0.75; this.plano((deChapa ? tc : tt).en(cx, cz), p, techo, deChapa ? [g, g * 0.95, g * 0.9] : [g, g, g]);
      if (r() < 0.55 && this.dentro(cx, cz, p)) tanques.push(Matrix.Compose(new Vector3(1, 1, 1), Quaternion.Identity(), new Vector3(cx, techo, cz)));
    });
    tm.forEach((t, i) => t.crear('muro' + i, muros[i], e, true)); tt.crear('terraza', terraza, e, true); tc.crear('chapa', chapa, e, true);
    const mt = this.material('tanque', null, 1); mt.diffuseColor = new Color3(0.42, 0.46, 0.5); new CorteDeVista(mt); const tq = CreateCylinder('tanque', { height: 1.3, diameterTop: 1.05, diameterBottom: 1.2, tessellation: 12 }, e.escena); tq.position.y = 1.5; const pie = CreateBox('pie', { width: 1.3, depth: 1.3, height: 0.85 }, e.escena); pie.position.y = 0.42;
    const u = Mesh.MergeMeshes([tq, pie], true)!; u.material = mt; this.sembrar(u, tanques);
  }
  private dentro(x: number, z: number, p: number[]) { let r = false; for (let i = 0; i < p.length; i += 2) { const ax = p[i], az = p[i + 1], bx = p[(i + 2) % p.length], bz = p[(i + 3) % p.length]; if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) r = !r; } return r; }

  /** Repite un objeto en muchos lugares sin costo por cada uno, agrupado por zona. */
  private sembrar(base: Mesh, lista: Matrix[], sombra = true) {
    const g = new Map<string, Matrix[]>(); for (const m of lista) { const t = m.getTranslation(), k = `${Math.floor(t.x / TROZO)},${Math.floor(t.z / TROZO)}`; (g.get(k) ?? g.set(k, []).get(k)!).push(m); }
    for (const [k, l] of g) {
      const q = base.clone(`${base.name} ${k}`, null)!; q.makeGeometryUnique(); q.setEnabled(true); const b = new Float32Array(l.length * 16); l.forEach((m, i) => m.copyToArray(b, i * 16)); q.thinInstanceSetBuffer('matrix', b, 16, true); q.thinInstanceRefreshBoundingInfo(false);
      q.receiveShadows = true; q.isPickable = false; q.freezeWorldMatrix(); this.e.fija(q, sombra);
    }
    base.dispose();
  }
  private donde(t: Adorno['t'], esc: (a: Adorno) => number = () => 1) { return this.ciudad.adornos.filter((a) => a.t === t).map((a) => { const s = esc(a); return Matrix.Compose(new Vector3(s, s, s), Quaternion.RotationAxis(Vector3.Up(), a.r), new Vector3(a.x, 0.03, a.z)); }); }

  private arboles() {
    const e = this.e.escena, corteza = this.material('corteza', null, 1); corteza.diffuseColor = new Color3(0.3, 0.23, 0.17); new CorteDeVista(corteza);
    for (const lap of [false, true]) {
      const r = crearAzar(lap ? 21 : 22), partes = [CreateCylinder('t', { height: 3.4, diameterBottom: 0.42, diameterTop: 0.24, tessellation: 7 }, e)]; partes[0].position.y = 1.7;
      for (let i = 0; i < 4; i++) { const b = CreateCylinder('b', { height: 2.4, diameterBottom: 0.2, diameterTop: 0.06, tessellation: 5 }, e); b.bakeTransformIntoVertices(Matrix.Translation(0, 1.2, 0)); b.position.y = 3; b.rotationQuaternion = Quaternion.RotationYawPitchRoll((i * Math.PI) / 2 + r(), entre(r, 0.5, 0.95), 0); partes.push(b); }
      const tronco = Mesh.MergeMeshes(partes, true)!; tronco.name = 'tronco'; tronco.material = corteza;
      const mt = new StandardMaterial('copa', e), tx = hojas(e, lap); mt.diffuseTexture = tx; mt.useAlphaFromDiffuseTexture = true; mt.transparencyMode = 1; mt.alphaCutOff = 0.45; mt.backFaceCulling = false; mt.specularColor = Color3.Black(); mt.twoSidedLighting = false; mt.maxSimultaneousLights = 5; new CorteDeVista(mt);
      const c = new Malla();
      for (let i = 0; i < 46; i++) {
        const a = r() * 6.28, h = entre(r, -0.75, 1), rad = Math.sqrt(1 - h * h * 0.8) * entre(r, 0.55, 1), px = Math.cos(a) * rad * 2.1, py = 4.7 + h * 1.35, pz = Math.sin(a) * rad * 2.1, n = new Vector3(px, (py - 4) * 1.4, pz).normalize(), t = entre(r, 0.75, 1.15);
        const q = Quaternion.RotationYawPitchRoll(r() * 6.28, entre(r, -1.2, 1.2), r() * 6.28), ux = Vector3.Right().applyRotationQuaternion(q).scale(t), uy = Vector3.Up().applyRotationQuaternion(q).scale(t), s = 0.62 + 0.38 * ((h + 0.75) / 1.75), b = c.p.length / 3;
        for (const [su, sv] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) c.punto(px + ux.x * su + uy.x * sv, py + ux.y * su + uy.y * sv, pz + ux.z * su + uy.z * sv, n.x, n.y, n.z, (su + 1) / 2, (sv + 1) / 2, [s, s, s]); c.i.push(b, b + 1, b + 2, b, b + 2, b + 3);
      }
      const copa = c.crear('copa', mt, this.e); const l = this.donde(lap ? 'lapacho' : 'arbol', (a) => 0.85 + a.e * 0.6); this.sembrar(tronco, l); this.sembrar(copa, l);
    }
  }
  private async objetos() {
    const cargar = async (n: string) => {
      const c = await LoadAssetContainerAsync(`${BASE}modelos/${n}.glb`, this.e.escena, GLTF); c.addAllToScene(); const ms = c.meshes.filter((q): q is Mesh => q instanceof Mesh && q.getTotalVertices() > 0);
      for (const q of ms) { q.computeWorldMatrix(true); const w = q.getWorldMatrix().clone(); q.parent = null; q.position.setAll(0); q.rotationQuaternion = null; q.rotation.setAll(0); q.scaling.setAll(1); q.bakeTransformIntoVertices(w); q.material = this.simple(q.material as PBRMaterial); }
      const u = ms.length > 1 ? Mesh.MergeMeshes(ms, true, true, undefined, false, true)! : ms[0]; u.name = n; return u;
    };
    const pares: [string, Adorno['t']][] = [['auto-tapado', 'auto'], ['farol', 'farol'], ['banco', 'banco'], ['barrera', 'barrera'], ['bolsa', 'bolsa'], ['goma', 'goma']];
    const chapa = this.material('tacho', null, 1); chapa.diffuseColor = new Color3(0.2, 0.3, 0.24); chapa.specularColor = new Color3(0.25, 0.25, 0.25);
    const partes = [[0.95, 0.5, 0.58, 0.475], [0.07, 0.66, 0.66, 0.96], [0.05, 0.4, 0.4, 1.02], [0.05, 0.6, 0.6, 0.3], [0.05, 0.63, 0.63, 0.65]].map(([height, diameterBottom, diameterTop, y]) => { const c = CreateCylinder('t', { height, diameterBottom, diameterTop, tessellation: 14 }, this.e.escena); c.position.y = y; return c; });
    const tacho = Mesh.MergeMeshes(partes, true)!; tacho.name = 'tacho'; tacho.material = chapa; this.sembrar(tacho, this.donde('tacho'));
    await Promise.all(pares.map(async ([n, t]) => this.sembrar(await cargar(n), this.donde(t))));
  }
  simple(p: PBRMaterial) {
    const m = new StandardMaterial(p.name + '-s', this.e.escena); m.diffuseTexture = p.albedoTexture; m.bumpTexture = p.bumpTexture; m.diffuseColor = p.albedoColor.clone(); m.specularColor = new Color3(0.1, 0.1, 0.1); m.backFaceCulling = p.backFaceCulling; m.maxSimultaneousLights = 5;
    if (p.transparencyMode) { m.diffuseTexture!.hasAlpha = true; m.useAlphaFromDiffuseTexture = true; m.transparencyMode = 1; m.alphaCutOff = 0.5; } return m;
  }
  /** Las torres de la Catedral y el pedestal de Andresito, para ubicarse de lejos. */
  private hitos() {
    const e = this.e.escena, buscar = (n: string) => this.ciudad.mapa.lugares.find((l) => l.n === n)!;
    const cat = buscar('Catedral San José'), blanco = this.material('catedral', 'pared', 5), techo = this.material('aguja', null, 1); techo.diffuseColor = new Color3(0.35, 0.2, 0.17); for (const m of [blanco, techo]) new CorteDeVista(m);
    // frente de la iglesia: el lado de su edificio que mira a la plaza
    let mejor: { x: number; z: number; ux: number; uz: number } | null = null, d0 = Infinity;
    for (const ed of this.ciudad.mapa.edificios) { if (!this.dentro(cat.x, cat.z, ed.p)) continue; for (let i = 0; i < ed.p.length; i += 2) { const ax = ed.p[i], az = ed.p[i + 1], bx = ed.p[(i + 2) % ed.p.length], bz = ed.p[(i + 3) % ed.p.length], l = Math.hypot(bx - ax, bz - az), mx = (ax + bx) / 2, mz = (az + bz) / 2, d = Math.hypot(mx, mz); if (l > 7 && d < d0) { d0 = d; mejor = { x: mx, z: mz, ux: (bx - ax) / l, uz: (bz - az) / l }; } } }
    const f = mejor ?? { x: cat.x, z: cat.z, ux: 1, uz: 0 }, nx = -f.uz, nz = f.ux;
    for (const s of [-1, 1]) {
      const x = f.x + f.ux * 5.5 * s + nx * 2.2, z = f.z + f.uz * 5.5 * s + nz * 2.2, g = Math.atan2(f.uz, f.ux), t = CreateBox('torre', { width: 4, depth: 4, height: 17 }, e); { const u = t.getVerticesData('uv')!; for (let k = 0; k < u.length; k += 2) { u[k] *= 4; u[k + 1] *= 17; } t.setVerticesData('uv', u); } t.position.set(x, 8.5, z); t.rotation.y = -g; t.material = blanco; const a = CreateCylinder('aguja', { height: 6, diameterBottom: 5, diameterTop: 0, tessellation: 4 }, e); a.position.set(x, 20, z); a.rotation.y = -g + Math.PI / 4; a.material = techo;
      for (const q of [t, a]) { q.receiveShadows = true; q.freezeWorldMatrix(); this.e.fija(q, true); }
    }
  }
}
