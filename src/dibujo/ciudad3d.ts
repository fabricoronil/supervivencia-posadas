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
import { crearAzar } from '../reglas/azar';
import type { Adorno, Ciudad } from '../reglas/ciudad';
import { CorteDeVista } from './corte';
import type { Escena } from './escena';
import { olas, vainillas } from './pintura';
import { armarSuelo } from './suelo';
import { crearAtlas } from './ciudad/atlas';
import { levantarAndresito } from './ciudad/andresito';
import { plantar } from './ciudad/arboles';
import { nuevasCalles, trazar, uvSuelo } from './ciudad/calles';
import { levantar, nuevasCapas } from './ciudad/edificios';
import { Interiores3D } from './ciudad/interiores';
import { levantarHitos } from './ciudad/hitos';
import { copiar, Malla, TROZO, Trozos } from './ciudad/malla';
import { amueblar } from './ciudad/mobiliario';
import { embaldosar, levantarPaseos } from './ciudad/paseos';

/** Los colores de los modelos se leen igual que los de las demás texturas (si no, salen casi negros). */
export const GLTF = { pluginOptions: { gltf: { useSRGBBuffers: false } } };
const BASE = import.meta.env.BASE_URL;

const PASTOS = new Set(['mata', 'paja']);
/** Desordena siempre igual: así, si se dibuja solo una parte del pasto, queda parejo. */
function mezclar(l: Matrix[]) {
  const r = crearAzar(l.length + 7);
  for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; }
}

export class Ciudad3D {
  private agua!: Texture;
  interiores!: Interiores3D;
  constructor(private e: Escena, private ciudad: Ciudad) {}

  private material(nombre: string, tex: string | null, metros: number, relieve = false) {
    const m = new StandardMaterial(nombre, this.e.escena); m.specularColor = new Color3(0.06, 0.06, 0.06); m.maxSimultaneousLights = 5;
    if (tex) {
      const t = new Texture(`${BASE}texturas/${tex}.webp`, this.e.escena); t.uScale = t.vScale = 1 / metros; t.anisotropicFilteringLevel = 8; m.diffuseTexture = t;
      if (relieve) { const b = new Texture(`${BASE}texturas/${tex}-relieve.webp`, this.e.escena); b.uScale = b.vScale = 1 / metros; m.bumpTexture = b; b.level = 0.9; }
    }
    return m;
  }

  /** `paso` deja respirar a la pantalla de carga entre una cosa y otra. */
  async crear(paso: () => Promise<void> = async () => {}) {
    const e = this.e;
    // --- suelo de las manzanas, plazas y matas: en "suelo.ts"
    armarSuelo(e, this.ciudad, (n, tex, metros, relieve) => this.material(n, tex, metros, relieve), (base, l, sombra) => this.sembrar(base, l, sombra));
    await paso();
    // --- calles y edificios: el detalle de cada cosa está en la carpeta "ciudad"
    const atlas = crearAtlas(e.escena), plano = (m: Malla, p: number[], y: number, c: readonly number[], uv: (x: number, z: number) => [number, number]) => this.plano(m, p, y, c, uv);
    const calles = nuevasCalles(); trazar(this.ciudad, atlas, calles);
    embaldosar(this.ciudad, calles);
    const conAtlas = (n: string) => { const m = this.material(n, null, 1); m.diffuseTexture = atlas.textura; m.useAlphaFromDiffuseTexture = true; m.transparencyMode = 1; m.alphaCutOff = 0.4; m.backFaceCulling = false; return m; };
    const piso = (n: string, tex: string, k: number, brillo = 0.06) => { const m = this.material(n, tex, 1, true); m.diffuseTexture!.level = k; m.specularColor = new Color3(brillo, brillo, brillo); return m; };
    await paso();
    calles.asfalto.crear('asfalto', piso('asfalto', 'asfalto', 1, 0.05), e); calles.hormigon.crear('hormigon', piso('hormigon', 'hormigon', 1), e); calles.adoquin.crear('adoquin', piso('adoquin', 'adoquin', 1.05, 0.08), e); calles.tierra.crear('calle de tierra', piso('calle de tierra', 'tierra', 1.08), e);
    calles.cemento.crear('cemento', piso('cemento', 'cemento', 1.35), e); const vai = this.material('vainilla', null, 1); vai.diffuseTexture = vainillas(e.escena); vai.diffuseTexture.wrapU = vai.diffuseTexture.wrapV = Texture.WRAP_ADDRESSMODE; calles.vainilla.crear('vainilla', vai, e); calles.pintura.crear('pintura', conAtlas('pintura'), e);
    const polvo = this.material('polvo', 'tierra', 1); polvo.diffuseTexture!.level = 1; polvo.zOffset = -1; for (const q of calles.polvo.crear('polvo', polvo, e)) { q.hasVertexAlpha = true; q.alphaIndex = 2; }

    await paso();
    const c = nuevasCapas(), { tanques, franjas } = levantar(this.ciudad, atlas, c, plano); levantarHitos(this.ciudad, atlas, c, plano, franjas);
    await paso();
    this.interiores = new Interiores3D(e, this.ciudad, atlas);
    // vereda desde cada frente hasta la calle, así no queda tierra pelada contra las paredes
    const pegada = new Trozos(); for (const [l, w] of franjas) { const q = [l.p(-0.3, 0.047, -0.2), l.p(l.largo + 0.3, 0.047, -0.2), l.p(l.largo + 0.3, 0.047, w), l.p(-0.3, 0.047, w)], m = pegada.en(q[0][0], q[0][2]), i = q.map((p, k) => m.punto(...p, 0, 1, 0, ...uvSuelo(p[0], p[2], 2.4), [0.82, 0.8, 0.76])); m.i.push(i[0], i[2], i[1], i[0], i[3], i[2]); }
    pegada.crear('vereda pegada', piso('vereda pegada', 'cemento', 1.35), e);
    await paso();
    // cada textura se lleva a un gris parejo, así el color que se ve es el de ajustes.ts
    const obra = (n: string, tex: string, k: number, relieve: boolean) => { const m = this.material(n, tex, 1, relieve); m.diffuseTexture!.level = k; m.backFaceCulling = false; new CorteDeVista(m, 'edificio'); return m; };
    const detalleObra = conAtlas('detalle'); new CorteDeVista(detalleObra, 'edificio');
    c.revoque.crear('revoque', obra('revoque', 'pared', 1.4, false), e, true); c.ladrillo.crear('ladrillo', obra('ladrillo', 'ladrillo', 1.9, true), e, true); c.detalle.crear('detalle', detalleObra, e, true);
    c.chapa.crear('chapa', obra('chapa', 'chapa-gris', 1.4, true), e, true); c.chapaVieja.crear('chapa vieja', obra('chapa vieja', 'chapa-vieja', 1.8, false), e, true); c.teja.crear('teja', obra('teja', 'teja', 1.35, true), e, true); c.terraza.crear('terraza', obra('terraza', 'terraza', 1.75, false), e, true);
    await paso();
    const mt = this.material('tanque', null, 1); mt.diffuseColor = new Color3(0.4, 0.45, 0.5); new CorteDeVista(mt, 'edificio'); const tq = CreateCylinder('tanque', { height: 1.3, diameterTop: 1.05, diameterBottom: 1.2, tessellation: 12 }, e.escena); tq.position.y = 1.5; const pie = CreateBox('pie', { width: 1.3, depth: 1.3, height: 0.85 }, e.escena); pie.position.y = 0.42;
    const u = Mesh.MergeMeshes([tq, pie], true)!; u.material = mt; this.sembrar(u, tanques.map((t) => Matrix.Translation(t.x, t.y, t.z)), true, tanques.map((t) => t.dato));

    const corteza = this.material('corteza', null, 1); corteza.diffuseColor = new Color3(0.36, 0.3, 0.25); corteza.backFaceCulling = false; new CorteDeVista(corteza, 'arbol');
    const sembrar = (b: Mesh, l: Matrix[], sombra = true) => this.sembrar(b, l, sombra);
    this.rio(); levantarAndresito(e, this.ciudad); await paso(); plantar(e, this.ciudad, corteza, sembrar); await paso(); amueblar(e, this.ciudad, sembrar);
    await paso();
    levantarPaseos(e, this.ciudad, sembrar);
    await paso();
    await this.objetos();
  }
  animar(t: number) { this.agua.uOffset = t * 0.012; this.agua.vOffset = t * 0.007; }

  private plano(m: Malla, p: number[], y: number, c?: readonly number[], uv: (x: number, z: number) => [number, number] = (x, z) => [x, z]) {
    const b = m.p.length / 3; for (let i = 0; i < p.length; i += 2) m.punto(p[i], y, p[i + 1], 0, 1, 0, ...uv(p[i], p[i + 1]), c);
    const t = earcut(p); for (let i = 0; i < t.length; i += 3) {
      const [a, q, r] = [t[i], t[i + 1], t[i + 2]], cr = (p[q * 2] - p[a * 2]) * (p[r * 2 + 1] - p[a * 2 + 1]) - (p[q * 2 + 1] - p[a * 2 + 1]) * (p[r * 2] - p[a * 2]);
      if (cr > 0) m.i.push(b + a, b + q, b + r); else m.i.push(b + a, b + r, b + q);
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
      const ux = (bx - ax) / l, uz = (bz - az) / l, { ox, oz } = this.ciudad.muelle, n = Math.max(1, Math.round(l / 2.2)), w = l / n;
      for (let k = 0; k < n; k++) {
        const x = ax + ux * w * (k + 0.5), z = az + uz * w * (k + 0.5); if (Math.hypot(x - ox, z - oz) < 3.6) continue;   // el paso al puente
        caja(x, 1.05, z, ux, uz, w / 2, 0.045, 0.045); caja(x, 0.6, z, ux, uz, w / 2, 0.025, 0.025); caja(x, 0.12, z, ux, uz, w / 2, 0.25, 0.14); caja(x - (ux * w) / 2, 0.55, z - (uz * w) / 2, ux, uz, 0.05, 0.05, 0.52);
      }
    }
    t.crear('baranda', metal, this.e, true);
  }

  /** Repite un objeto en muchos lugares sin costo por cada uno, agrupado por zona. */
  private sembrar(base: Mesh, lista: Matrix[], sombra = true, dato?: number[]) {
    const g = new Map<string, Matrix[]>(), de = new Map(lista.map((m, i) => [m, dato?.[i] ?? 0])); for (const m of lista) { const t = m.getTranslation(), k = `${Math.floor(t.x / TROZO)},${Math.floor(t.z / TROZO)}`; (g.get(k) ?? g.set(k, []).get(k)!).push(m); }
    for (const [k, l] of g) {
      const pasto = PASTOS.has(base.name); if (pasto) mezclar(l);
      const q = copiar(base, `${base.name} ${k}`, this.e); q.setEnabled(true); const b = new Float32Array(l.length * 16); l.forEach((m, i) => m.copyToArray(b, i * 16)); q.thinInstanceSetBuffer('matrix', b, 16, true); if (dato) q.thinInstanceSetBuffer('corteDato', new Float32Array(l.map((m) => de.get(m)!)), 1, true); q.thinInstanceRefreshBoundingInfo(false);
      q.receiveShadows = true; q.isPickable = false; q.freezeWorldMatrix(); this.e.fija(q, sombra); if (pasto) this.e.pastos.push({ m: q, todos: l.length });
    }
    this.e.olvidar(base); base.dispose();
  }
  private donde(t: Adorno['t'], esc: (a: Adorno) => number = () => 1, cual: (a: Adorno) => boolean = () => true) { return this.ciudad.adornos.filter((a) => a.t === t && cual(a)).map((a) => { const s = esc(a); return Matrix.Compose(new Vector3(s, s, s), Quaternion.RotationAxis(Vector3.Up(), a.r), new Vector3(a.x, 0.03, a.z)); }); }

  private async objetos() {
    const cargar = async (n: string) => {
      const c = await LoadAssetContainerAsync(`${BASE}modelos/${n}.glb`, this.e.escena, GLTF); c.addAllToScene(); const ms = c.meshes.filter((q): q is Mesh => q instanceof Mesh && q.getTotalVertices() > 0);
      for (const q of ms) { q.computeWorldMatrix(true); const w = q.getWorldMatrix().clone(); q.parent = null; q.position.setAll(0); q.rotationQuaternion = null; q.rotation.setAll(0); q.scaling.setAll(1); q.bakeTransformIntoVertices(w); q.material = this.simple(q.material as PBRMaterial); }
      const u = ms.length > 1 ? Mesh.MergeMeshes(ms, true, true, undefined, false, true)! : ms[0]; u.name = n; return u;
    };
    const pares: [string, Adorno['t']][] = [['farol', 'farol'], ['banco', 'banco'], ['barrera', 'barrera'], ['bolsa', 'bolsa'], ['goma', 'goma']];
    const chapa = this.material('tacho', null, 1); chapa.diffuseColor = new Color3(0.2, 0.3, 0.24); chapa.specularColor = new Color3(0.25, 0.25, 0.25);
    const partes = [[0.95, 0.5, 0.58, 0.475], [0.07, 0.66, 0.66, 0.96], [0.05, 0.4, 0.4, 1.02], [0.05, 0.6, 0.6, 0.3], [0.05, 0.63, 0.63, 0.65]].map(([height, diameterBottom, diameterTop, y]) => { const c = CreateCylinder('t', { height, diameterBottom, diameterTop, tessellation: 14 }, this.e.escena); c.position.y = y; return c; });
    const tacho = Mesh.MergeMeshes(partes, true)!; tacho.name = 'tacho'; tacho.material = chapa; this.sembrar(tacho, this.donde('tacho'));
    await Promise.all(pares.map(async ([n, t]) => this.sembrar(await cargar(n), this.donde(t))));
    this.sembrar(await cargar('auto-tapado'), this.donde('auto', undefined, (a) => a.e < 0.18));   // unos pocos, tapados con lona
  }
  simple(p: PBRMaterial) {
    const m = new StandardMaterial(p.name + '-s', this.e.escena); m.diffuseTexture = p.albedoTexture; m.bumpTexture = p.bumpTexture; m.diffuseColor = p.albedoColor.clone(); m.specularColor = new Color3(0.1, 0.1, 0.1); m.backFaceCulling = p.backFaceCulling; m.maxSimultaneousLights = 5;
    if (p.transparencyMode) { m.diffuseTexture!.hasAlpha = true; m.useAlphaFromDiffuseTexture = true; m.transparencyMode = 1; m.alphaCutOff = 0.5; } return m;
  }
}
