import '@babylonjs/core/Animations/animatable';
import '@babylonjs/core/Meshes/instancedMesh';
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader';
import type { AssetContainer } from '@babylonjs/core/assetContainer';
import type { AnimationGroup } from '@babylonjs/core/Animations/animationGroup';
import { VertexAnimationBaker } from '@babylonjs/core/BakedVertexAnimation/vertexAnimationBaker';
import { BakedVertexAnimationManager } from '@babylonjs/core/BakedVertexAnimation/bakedVertexAnimationManager';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import type { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Quaternion, Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { InstancedMesh } from '@babylonjs/core/Meshes/instancedMesh';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import { MODELOS, MODELOS_ZOMBI, type FotoJugador } from '../reglas/mundo';
import type { IdObjeto } from '../reglas/objetos';
import { GLTF } from './ciudad3d';
import type { Escena } from './escena';

const BASE = import.meta.env.BASE_URL;
const FPS = 30;
interface Clip { de: number; a: number }
interface ModeloZombi { malla: Mesh; clips: Record<string, Clip>; manager: BakedVertexAnimationManager; escala: Vector3; giro: Quaternion }

function material(p: PBRMaterial, e: Escena) {
  const m = new StandardMaterial(p.name + '-s', e.escena); m.diffuseTexture = p.albedoTexture; m.bumpTexture = p.bumpTexture; m.specularColor = new Color3(0.07, 0.07, 0.07); m.backFaceCulling = false; m.maxSimultaneousLights = 5; m.useAlphaFromDiffuseTexture = !!p.transparencyMode;
  if (p.transparencyMode) { m.diffuseTexture!.hasAlpha = true; m.transparencyMode = 1; m.alphaCutOff = 0.5; } else m.transparencyMode = 0;
  return m;
}

/** Los zombis: sus movimientos se guardan de antemano en la placa de video, así entran decenas sin trabar. */
export class Horda {
  private modelos: ModeloZombi[] = []; private t = 0;
  readonly vivos = new Map<number, Zombi3D>();
  constructor(private e: Escena) {}
  async cargar() { this.modelos = await Promise.all(MODELOS_ZOMBI.map((n) => this.hornear(n))); }

  private async hornear(n: string): Promise<ModeloZombi> {
    const e = this.e.escena, c = await LoadAssetContainerAsync(`${BASE}modelos/zombi-${n}.glb`, e, GLTF); c.addAllToScene();
    const malla = c.meshes.find((q): q is Mesh => q instanceof Mesh && !!q.skeleton)!, esq = malla.skeleton!, clips: Record<string, Clip> = {}, trozos: Float32Array[] = []; let cuadro = 0;
    for (const g of c.animationGroups) g.stop();
    for (const g of c.animationGroups) {
      const porCuadro = 60 / FPS, n2 = Math.max(2, Math.round((g.to - g.from) / porCuadro)); g.start(true); g.pause(); clips[g.name] = { de: cuadro, a: cuadro + n2 - 1 };
      for (let i = 0; i < n2; i++) { g.goToFrame(g.from + ((g.to - g.from) * i) / (n2 - 1)); for (const t of c.transformNodes) t.computeWorldMatrix(true); esq.prepare(true); trozos.push(new Float32Array(esq.getTransformMatrices(malla))); cuadro++; }
      g.stop();
    }
    const todo = new Float32Array(trozos.length * trozos[0].length); trozos.forEach((t, i) => todo.set(t, i * t.length));
    const manager = new BakedVertexAnimationManager(e); manager.texture = new VertexAnimationBaker(e, malla).textureFromBakedVertexData(todo); malla.bakedVertexAnimationManager = manager;
    malla.registerInstancedBuffer('bakedVertexAnimationSettingsInstanced', 4); malla.instancedBuffers.bakedVertexAnimationSettingsInstanced = new Vector4(0, 1, 0, FPS);
    malla.material = material(malla.material as PBRMaterial, this.e); malla.computeWorldMatrix(true);
    const escala = new Vector3(), giro = new Quaternion(); malla.getWorldMatrix().decompose(escala, giro);
    malla.parent = null; malla.rotationQuaternion = giro.clone(); malla.scaling.copyFrom(escala);   // el original queda espejado igual que sus copias; si no, Babylon no las dibuja juntas
    malla.receiveShadows = true; malla.isVisible = false; malla.alwaysSelectAsActiveMesh = false; this.e.sombras.addShadowCaster(malla, false);
    for (const g of [...c.animationGroups]) g.dispose();
    return { malla, clips, manager, escala, giro };
  }
  crear(id: number, modelo: number, x: number, z: number) {
    const m = this.modelos[modelo % this.modelos.length], i = m.malla.createInstance('z' + id); this.e.sombras.addShadowCaster(i, false);
    i.isPickable = false; i.scaling.copyFrom(m.escala).scaleInPlace(0.96 + ((id * 37) % 10) / 100); i.instancedBuffers.bakedVertexAnimationSettingsInstanced = new Vector4(0, 1, 0, FPS);
    const q = new Zombi3D(id, i, m, x, z); this.vivos.set(id, q); return q;
  }
  quitar(id: number) { const z = this.vivos.get(id); if (!z) return; this.e.sombras.removeShadowCaster(z.malla, false); z.malla.dispose(); this.vivos.delete(id); }
  animar(dt: number) { this.t += dt; for (const m of this.modelos) m.manager.time = this.t; for (const z of this.vivos.values()) z.animar(dt, this.t); }
}
export class Zombi3D {
  mx: number; mz: number; mr = 0; private r = 0; private clip = ''; private desde = 0; private largo = 0; private vel = 1; private bucle = true; private clipDe = 0; muerto = false; visto = true;
  constructor(readonly id: number, readonly malla: InstancedMesh, private m: ModeloZombi, public x: number, public z: number) { this.mx = x; this.mz = z; this.malla.rotationQuaternion = new Quaternion(); }
  poner(n: string, vel: number, bucle: boolean, t: number) {
    if (n === this.clip) return; const c = this.m.clips[n]; this.clip = n; this.vel = vel; this.bucle = bucle; this.desde = t; this.clipDe = c.de; const N = c.a - c.de; this.largo = N / (FPS * vel);
    const fase = bucle ? (this.id * 13) % N : (N - ((t * FPS * vel) % N)) % N; (this.malla.instancedBuffers.bakedVertexAnimationSettingsInstanced as Vector4).set(c.de, c.a, fase, FPS * vel);
  }
  estado(e: number, t: number) {
    if (e === 4) { if (!this.muerto) { this.muerto = true; this.poner(this.id % 2 ? 'morir' : 'morir2', 1, false, t); } return; }
    if (e === 3) this.poner('morder', 1, true, t); else if (e === 2) this.poner('correr', 1.15, true, t); else if (e === 1) this.poner(this.id % 2 ? 'caminar' : 'caminar2', 1.05, true, t); else this.poner('quieto', 1, true, t);
  }
  animar(dt: number, t: number) {
    const k = Math.min(1, dt * 11); this.x += (this.mx - this.x) * k; this.z += (this.mz - this.z) * k; this.r += Math.atan2(Math.sin(this.mr - this.r), Math.cos(this.mr - this.r)) * Math.min(1, dt * 9);
    this.malla.position.set(this.x, 0.05, this.z); Quaternion.RotationYawPitchRollToRef(this.r, 0, 0, this.malla.rotationQuaternion!); this.malla.rotationQuaternion!.multiplyInPlace(this.m.giro);
    if (!this.bucle && t - this.desde > this.largo - 0.04) { const c = this.clipDe + Math.round(this.largo * FPS * this.vel); (this.malla.instancedBuffers.bakedVertexAnimationSettingsInstanced as Vector4).set(c - 1, c, 0, 0.0001); this.bucle = true; }
  }
}

/** Los jugadores: esqueleto completo, con las animaciones fundidas entre sí y el arma en la mano. */
export class Gente {
  private cajas: AssetContainer[] = []; private bate!: Mesh; readonly vivos = new Map<string, Persona3D>();
  constructor(private e: Escena) {}
  async cargar() {
    const e = this.e.escena; this.cajas = await Promise.all(MODELOS.map((n) => LoadAssetContainerAsync(`${BASE}modelos/gente-${n}.glb`, e, GLTF)));
    for (const c of this.cajas) for (const m of c.meshes) if (m.material) { m.material = material(m.material as PBRMaterial, this.e); }
    const b = await LoadAssetContainerAsync(`${BASE}modelos/bate.glb`, e, GLTF); b.addAllToScene(); this.bate = b.meshes.find((m): m is Mesh => m instanceof Mesh && m.getTotalVertices() > 0)!; this.bate.setParent(null); this.bate.bakeCurrentTransformIntoVertices(); this.bate.material = material(this.bate.material as PBRMaterial, this.e); this.bate.setEnabled(false);
  }
  instancia(modelo: number) { return this.cajas[modelo % this.cajas.length].instantiateModelsToScene((n) => n, false, { doNotInstantiate: true }); }
  crear(f: FotoJugador) { const p = new Persona3D(this.instancia(f.m), this.e, (a) => this.arma(a)); p.x = p.mx = f.x; p.z = p.mz = f.z; this.vivos.set(f.id, p); return p; }
  quitar(id: string) { this.vivos.get(id)?.soltar(); this.vivos.delete(id); }
  /** Las armas simples se arman con piezas; el bate es un modelo. Todas apuntan hacia arriba (eje Y) desde la empuñadura. */
  arma(a: IdObjeto): Mesh {
    const e = this.e.escena, color = (n: string, r: number, g: number, b: number, s = 0.1) => { const m = (e.getMaterialByName(n) as StandardMaterial) ?? new StandardMaterial(n, e); m.diffuseColor.set(r, g, b); m.specularColor.set(s, s, s); m.maxSimultaneousLights = 5; return m; };
    if (a === 'bate') { const m = this.bate.clone('arma', null)!; m.setEnabled(true); const c = m.getBoundingInfo().boundingBox; m.position.y = -c.minimum.y - 0.1; const p = new Mesh('arma', e); m.parent = p; return p; }
    const p = new Mesh('arma', e), pieza = (m: Mesh, mat: StandardMaterial, y: number) => { m.material = mat; m.position.y = y; m.parent = p; };
    if (a === 'machete') { pieza(CreateBox('h', { width: 0.012, height: 0.5, depth: 0.065 }, e), color('acero', 0.62, 0.64, 0.66, 0.7), 0.33); pieza(CreateBox('m', { width: 0.03, height: 0.15, depth: 0.04 }, e), color('mango', 0.13, 0.09, 0.06), 0); }
    else if (a === 'llave') { pieza(CreateBox('h', { width: 0.02, height: 0.38, depth: 0.045 }, e), color('fierro', 0.45, 0.46, 0.48, 0.5), 0.12); pieza(CreateBox('m', { width: 0.03, height: 0.09, depth: 0.11 }, e), color('fierro', 0.45, 0.46, 0.48, 0.5), 0.34); }
    else pieza(CreateCylinder('p', { height: 1.15, diameter: 0.035, tessellation: 8 }, e), color('madera', 0.55, 0.4, 0.24), 0.38);
    return p;
  }
  animar(dt: number) { for (const p of this.vivos.values()) p.animar(dt); }
  /** Estatua grande de Andresito en la Costanera. */
  estatua(x: number, z: number, rumbo: number) {
    const i = this.instancia(2), e = this.e.escena, m = new StandardMaterial('bronce', e); m.diffuseColor = new Color3(0.2, 0.22, 0.21); m.specularColor = new Color3(0.55, 0.55, 0.5); m.maxSimultaneousLights = 5;
    const p = new TransformNode('andresito', e); p.position.set(x, 2.6, z); p.rotation.y = rumbo; p.scaling.setAll(4.2); const g = i.animationGroups.find((q) => q.name === 'golpear')!; g.start(false); g.goToFrame(g.from + (g.to - g.from) * 0.3); g.pause();
    for (const r of i.rootNodes) r.parent = p; for (const q of p.getChildMeshes()) { q.material = m; this.e.sombras.addShadowCaster(q); q.alwaysSelectAsActiveMesh = false; }
    const b = CreateCylinder('base', { height: 2.6, diameterTop: 4.4, diameterBottom: 5.4, tessellation: 8 }, e), mb = new StandardMaterial('basalto', e); mb.diffuseColor = new Color3(0.2, 0.17, 0.16); mb.maxSimultaneousLights = 5; b.material = mb; b.position.set(x, 1.3, z); b.receiveShadows = true; this.e.sombras.addShadowCaster(b);
  }
}
export class Persona3D {
  readonly nodo: TransformNode; mx = 0; mz = 0; mr = 0; x = 0; z = 0; private r = 0; private grupos = new Map<string, AnimationGroup>(); private actual = ''; private hastaGolpe = 0; private reloj = 0;
  private mano: TransformNode | null; private armaId: IdObjeto | null = null; private armaMalla: Mesh | null = null; anim = 'quieto'; muerto = false; propio = false; private mallas: AbstractMesh[];
  constructor(i: ReturnType<AssetContainer['instantiateModelsToScene']>, private e: Escena, private hacer: (a: IdObjeto) => Mesh) {
    this.nodo = new TransformNode('persona', e.escena); for (const r of i.rootNodes) r.parent = this.nodo; for (const g of i.animationGroups) { g.stop(); g.enableBlending = true; g.blendingSpeed = 0.11; this.grupos.set(g.name, g); }
    this.mallas = this.nodo.getChildMeshes(); for (const m of this.mallas) { e.sombras.addShadowCaster(m); m.receiveShadows = true; m.isPickable = false; m.alwaysSelectAsActiveMesh = true; }
    this.mano = (this.nodo.getDescendants(false).find((n) => n.name === 'Bip01RHand' || n.name === 'RHand') as TransformNode) ?? null;
  }
  private poner(n: string, vel = 1, bucle = true) { const clave = vel < 0 ? n + '<' : n; if (clave === this.actual) return; this.grupos.get(this.actual.replace('<', ''))?.stop(); this.actual = clave; const g = this.grupos.get(n)!; g.start(bucle, vel, g.from, g.to); }
  private antesX = 0; private antesZ = 0; private atras = false;
  golpe() { this.actual = ''; this.poner('golpear', 1.15, false); this.hastaGolpe = this.reloj + 0.52; }
  armar(a: IdObjeto | null) {
    if (a === this.armaId) return; this.armaId = a; if (this.armaMalla) { for (const m of this.armaMalla.getChildMeshes()) this.e.sombras.removeShadowCaster(m); this.armaMalla.dispose(); } this.armaMalla = null; if (!a || !this.mano) return;
    const m = (this.armaMalla = this.hacer(a)); m.parent = this.mano; m.position.set(0.09, 0.02, 0); m.rotation.set(Math.PI / 2, 0, 0); for (const q of m.getChildMeshes()) { this.e.sombras.addShadowCaster(q); q.isPickable = false; }
  }
  animar(dt: number) {
    this.reloj += dt; const k = this.propio ? 1 : Math.min(1, dt * 10); this.x += (this.mx - this.x) * k; this.z += (this.mz - this.z) * k; this.r += Math.atan2(Math.sin(this.mr - this.r), Math.cos(this.mr - this.r)) * Math.min(1, dt * 14);
    this.nodo.position.set(this.x, 0.06, this.z); this.nodo.rotation.y = this.r;
    // si camina para un lado mirando al otro, da los pasos para atrás
    const dx = this.x - this.antesX, dz = this.z - this.antesZ, paso = Math.hypot(dx, dz); this.antesX = this.x; this.antesZ = this.z; if (paso > 0.002) this.atras = dx * Math.sin(this.mr) + dz * Math.cos(this.mr) < -0.25 * paso;
    if (this.muerto) this.poner('morir', 1, false); else if (this.reloj > this.hastaGolpe) this.poner(this.anim, this.anim === 'caminar' ? (this.atras ? -1.35 : 1.35) : 1.05);
  }
  soltar() { for (const m of this.nodo.getChildMeshes()) this.e.sombras.removeShadowCaster(m); for (const g of this.grupos.values()) g.dispose(); this.nodo.dispose(); }
}
