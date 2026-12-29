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
import { Matrix, Quaternion, Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { InstancedMesh } from '@babylonjs/core/Meshes/instancedMesh';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import { MODELOS, MODELOS_ZOMBI, type FotoJugador } from '../reglas/mundo';
import type { IdObjeto } from '../reglas/objetos';
import type { Zona } from '../reglas/ropa';
import { accesorios, estiloDe, pintar, ROPA_ZOMBI, vestir } from './ropa';
import { armarArma } from './armas';
import { deformar } from './gestos';
import { GLTF } from './ciudad3d';
import type { Escena } from './escena';
import { dondeSeVe } from './escalera';
import { mismoPiso } from '../reglas/altura';

const BASE = import.meta.env.BASE_URL;
const FPS = 30;
interface Clip { de: number; a: number }
interface ModeloZombi { mallas: Mesh[]; clips: Record<string, Clip>; escala: Vector3; giro: Quaternion; manager: BakedVertexAnimationManager; alto: 'x' | 'y' | 'z' }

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
  async cargar() { this.modelos = await Promise.all(MODELOS_ZOMBI.map((n, i) => this.hornear(n, i))); }

  private async hornear(n: string, cual: number): Promise<ModeloZombi> {
    const e = this.e.escena, c = await LoadAssetContainerAsync(`${BASE}modelos/zombi-${n}.glb`, e, GLTF); c.addAllToScene();
    const malla = c.meshes.find((q): q is Mesh => q instanceof Mesh && !!q.skeleton)!, esq = malla.skeleton!, clips: Record<string, Clip> = {}, trozos: Float32Array[] = []; let cuadro = 0;
    for (const g of c.animationGroups) g.stop();
    // cada movimiento del modelo, y algunos retocados: brazos estirados, encorvado, abalanzarse
    const tomas: [string, AnimationGroup, ReturnType<typeof deformar>?, boolean?][] = c.animationGroups.map((g) => [g.name, g]);
    const de = (nombre: string) => c.animationGroups.find((g) => g.name === nombre)!;
    tomas.push(['brazos', de('caminar'), deformar('brazos', c.transformNodes)], ['encorvado', de('caminar2'), deformar('encorvado', c.transformNodes)], ['abalanzarse', de('morder'), deformar('abalanzarse', c.transformNodes)]);
    tomas.push(['levantarse', de('morir'), undefined, true]);   // la caída, al revés
    for (const [nombre, g, gesto, alReves] of tomas) {
      const porCuadro = 60 / FPS, n2 = Math.max(2, Math.round((g.to - g.from) / porCuadro)); g.start(true); g.pause(); clips[nombre] = { de: cuadro, a: cuadro + n2 - 1 };
      for (let i = 0; i < n2; i++) { g.goToFrame(g.from + ((g.to - g.from) * (alReves ? n2 - 1 - i : i)) / (n2 - 1)); gesto?.(i / (n2 - 1)); for (const t of c.transformNodes) t.computeWorldMatrix(true); esq.prepare(true); trozos.push(new Float32Array(esq.getTransformMatrices(malla))); cuadro++; }
      g.stop();
    }
    const todo = new Float32Array(trozos.length * trozos[0].length); trozos.forEach((t, i) => todo.set(t, i * t.length));
    const manager = new BakedVertexAnimationManager(e); manager.texture = new VertexAnimationBaker(e, malla).textureFromBakedVertexData(todo);
    malla.material = material(malla.material as PBRMaterial, this.e); malla.computeWorldMatrix(true);
    const escala = new Vector3(), giro = new Quaternion(); malla.getWorldMatrix().decompose(escala, giro);
    malla.parent = null; malla.rotationQuaternion = giro.clone(); malla.scaling.copyFrom(escala);   // el original queda espejado igual que sus copias; si no, Babylon no las dibuja juntas
    const eje = Vector3.TransformNormal(Vector3.Up(), Matrix.FromQuaternionToRef(Quaternion.Inverse(giro), new Matrix()));
    const alto = Math.abs(eje.x) > 0.7 ? 'x' : Math.abs(eje.y) > 0.7 ? 'y' : 'z';
    // dos maneras de vestir a cada modelo
    const mallas = [malla];
    const otra = malla.clone('zombi-' + n + '-2', null)!; otra.makeGeometryUnique(); otra.material = malla.material!.clone('zombi-' + n + '-2')!; mallas.push(otra);
    (otra.material as StandardMaterial).diffuseTexture = (malla.material as StandardMaterial).diffuseTexture;
    const original = (malla.material as StandardMaterial).diffuseTexture!;
    for (const [v, q] of [...mallas].reverse().entries()) await vestir(q, ROPA_ZOMBI[cual % ROPA_ZOMBI.length][mallas.length - 1 - v], cual * 2 + v);
    (original as { dispose(): void }).dispose();   // ya quedó copiada en las dos vestimentas
    for (const q of mallas) {
      q.bakedVertexAnimationManager = manager; q.skeleton = esq;
      q.registerInstancedBuffer('bakedVertexAnimationSettingsInstanced', 4); q.instancedBuffers.bakedVertexAnimationSettingsInstanced = new Vector4(0, 1, 0, FPS);
      q.receiveShadows = true; q.isVisible = false; q.alwaysSelectAsActiveMesh = false; this.e.sombras.addShadowCaster(q, false);
    }
    for (const g of [...c.animationGroups]) g.dispose();
    return { mallas, clips, manager, escala, giro, alto };
  }
  crear(id: number, modelo: number, x: number, z: number) {
    const m = this.modelos[modelo % this.modelos.length], i = m.mallas[(id >> 1) % m.mallas.length].createInstance('z' + id); this.e.sombras.addShadowCaster(i, false);
    i.isPickable = false; i.scaling.copyFrom(m.escala).scaleInPlace(0.9 + ((id * 7) % 9) / 40); i.scaling[m.alto] *= 0.94 + ((id * 5) % 7) / 50;   // gordos, flacos, altos y petisos
    i.instancedBuffers.bakedVertexAnimationSettingsInstanced = new Vector4(0, 1, 0, FPS);
    const q = new Zombi3D(id, i, m, x, z); this.vivos.set(id, q); return q;
  }
  quitar(id: number) { const z = this.vivos.get(id); if (!z) return; this.e.sombras.removeShadowCaster(z.malla, false); z.malla.dispose(); this.vivos.delete(id); }
  animar(dt: number) {
    this.t += dt;
    for (const m of this.modelos) m.manager.time = this.t;
    for (const z of this.vivos.values()) {
      if (z.tendido && Math.hypot(z.mx - z.x, z.mz - z.z) < 0.02) continue;   // si alguien lo arrastra, se mueve
      z.animar(dt, this.t);
      // ya en el piso no se mueve más y casi no hace sombra: deja de dibujarse por segunda vez
      if (z.tendido) this.e.sombras.removeShadowCaster(z.malla, false);
    }
  }
}
export class Zombi3D {
  /** Muerto y ya quieto en el piso. */
  tendido = false;
  /** Trepando: cuánto está levantado del piso, en metros. */
  alto = 0;
  mx: number; mz: number; mr = 0; private r = 0; private clip = ''; private desde = 0; private largo = 0; private vel = 1; private bucle = true; private clipDe = 0; muerto = false; visto = true; private sacudon = 0; private cayo = 0;
  sacudir() { this.sacudon = 1; }
  private alzado = 0;
  /** Alguien lo lleva de los pies: quedan en el aire y la cabeza va por el piso. */
  llevar(si: boolean) { const k = si ? 0.33 : 0; if (k !== this.alzado) { this.alzado = k; this.tendido = false; } }
  constructor(readonly id: number, readonly malla: InstancedMesh, private m: ModeloZombi, public x: number, public z: number) { this.mx = x; this.mz = z; this.malla.rotationQuaternion = new Quaternion(); }
  poner(n: string, vel: number, bucle: boolean, t: number) {
    if (n === this.clip) return; const c = this.m.clips[n]; this.clip = n; this.vel = vel; this.bucle = bucle; this.desde = t; this.clipDe = c.de; const N = c.a - c.de; this.largo = N / (FPS * vel);
    const fase = bucle ? (this.id * 13) % N : (N - ((t * FPS * vel) % N)) % N; (this.malla.instancedBuffers.bakedVertexAnimationSettingsInstanced as Vector4).set(c.de, c.a, fase, FPS * vel);
  }
  estado(e: number, t: number) {
    if (e === 4) { if (!this.muerto) { this.muerto = true; if (!this.clip) { this.poner(this.id % 2 ? 'morir' : 'morir2', 1, false, t); this.desde = -99; this.cayo = 1; this.r = this.mr; } if (this.clip !== 'morir') this.poner(this.id % 2 ? 'morir' : 'morir2', 1, false, t); } return; }
    if (e === 5) { this.poner('morir', 1.7, false, t); return; }
    if (e === 6) { const c = this.m.clips.levantarse; this.poner('levantarse', (c.a - c.de) / FPS, false, t); return; }
    const paso = ['caminar', 'caminar2', 'brazos', 'encorvado'][this.id % 4];
    if (e === 3) this.poner(this.id % 2 ? 'morder' : 'abalanzarse', 1, true, t); else if (e === 2) this.poner('correr', 1.15, true, t); else if (e === 1) this.poner(paso, 0.9 + (this.id % 5) * 0.07, true, t); else this.poner('quieto', 1, true, t);
  }
  animar(dt: number, t: number) {
    if (this.mz !== this.z && !mismoPiso({ z: this.mz }, this)) { this.x = this.mx; this.z = this.mz; }   // cambió de piso
    const k = Math.min(1, dt * 11); this.x += (this.mx - this.x) * k; this.z += (this.mz - this.z) * k; this.r += Math.atan2(Math.sin(this.mr - this.r), Math.cos(this.mr - this.r)) * Math.min(1, dt * 9);
    // al recibir un golpe se va para atrás; al caer, el envión lo arrastra un poco; al andar, se bambolea
    this.sacudon = Math.max(0, this.sacudon - dt * 4.5); if (this.muerto) this.cayo = Math.min(1, this.cayo + dt * 1.6);
    const s = Math.sin(this.sacudon * Math.PI), atras = s * 0.16 + (1 - (1 - this.cayo) ** 3) * 0.3, anda = this.clip === 'caminar' || this.clip === 'caminar2' || this.clip === 'brazos' || this.clip === 'encorvado';
    const p = dondeSeVe(this.id, this.x, this.z);
    this.malla.position.set(p.x - Math.sin(this.r) * atras, p.y + 0.05 + this.alzado * 1.1 + this.alto, p.z - Math.cos(this.r) * atras);
    Quaternion.RotationYawPitchRollToRef(this.r, this.muerto ? (this.id % 2 ? -this.alzado : this.alzado) : -s * 0.3 + this.alto * 0.75, anda ? Math.sin(t * 3.1 + this.id) * 0.05 : 0, this.malla.rotationQuaternion!); this.malla.rotationQuaternion!.multiplyInPlace(this.m.giro);
    if (!this.bucle && t - this.desde > this.largo - 0.04) { const c = this.clipDe + Math.round(this.largo * FPS * this.vel); (this.malla.instancedBuffers.bakedVertexAnimationSettingsInstanced as Vector4).set(c - 1, c, 0, 0.0001); this.bucle = true; }
    this.tendido = this.muerto && this.bucle && this.cayo >= 1 && this.sacudon <= 0 && Math.hypot(this.mx - this.x, this.mz - this.z) < 0.02;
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
  /** Pinta lo que tiene puesto sobre una copia propia del cuerpo. Sin ropa encontrada, queda la que trae el personaje. */
  vestir(p: Persona3D, modelo: number, w: string) {
    if (p.puesto === w) return;
    p.puesto = w;
    void this.pintarRopa(p, modelo, w);
  }
  private async pintarRopa(p: Persona3D, modelo: number, w: string) {
    const molde = this.cajas[modelo % this.cajas.length].meshes.find((m): m is Mesh => m instanceof Mesh && !!m.skeleton), cuerpo = p.cuerpo;
    if (!molde || !cuerpo) return;
    const base = molde.material as StandardMaterial;
    let mat = base;
    if (w) {
      mat = new StandardMaterial('vestido', this.e.escena);
      mat.diffuseTexture = base.diffuseTexture; mat.bumpTexture = base.bumpTexture; mat.specularColor = base.specularColor; mat.backFaceCulling = false; mat.maxSimultaneousLights = 5;
      mat.useAlphaFromDiffuseTexture = base.useAlphaFromDiffuseTexture; mat.transparencyMode = base.transparencyMode; mat.alphaCutOff = base.alphaCutOff;
      await pintar(molde, mat, estiloDe(w), modelo);
      // mientras se pintaba se cambió de nuevo, o se fue
      if (p.puesto !== w || cuerpo.isDisposed()) { mat.diffuseTexture?.dispose(); mat.dispose(); return; }
    }
    const antes = cuerpo.material as StandardMaterial;
    (w ? molde.geometry!.copy(`vestido ${Math.random()}`) : molde.geometry!).applyToMesh(cuerpo);
    if (w) accesorios(cuerpo, estiloDe(w));
    cuerpo.material = mat;
    if (antes !== base) { antes.diffuseTexture?.dispose(); antes.dispose(); }
  }
  instancia(modelo: number) { return this.cajas[modelo % this.cajas.length].instantiateModelsToScene((n) => n, false, { doNotInstantiate: true }); }
  crear(f: FotoJugador) { const p = new Persona3D(this.instancia(f.m), this.e, (a) => this.arma(a), f.id); p.x = p.mx = f.x; p.z = p.mz = f.z; this.vivos.set(f.id, p); return p; }
  quitar(id: string) { this.vivos.get(id)?.soltar(); this.vivos.delete(id); }
  /** Las armas simples se arman con piezas; el bate es un modelo. Todas apuntan hacia arriba (eje Y) desde la empuñadura. */
  arma(a: IdObjeto): Mesh {
    const e = this.e.escena;
    if (a === 'bate') { const m = this.bate.clone('arma', null)!; m.setEnabled(true); const c = m.getBoundingInfo().boundingBox; m.position.y = -c.minimum.y - 0.1; const p = new Mesh('arma', e); m.parent = p; return p; }
    return armarArma(a, e);
  }
  animar(dt: number) { for (const p of this.vivos.values()) p.animar(dt); }
}
export class Persona3D {
  readonly nodo: TransformNode; mx = 0; mz = 0; mr = 0; x = 0; z = 0; private r = 0; private grupos = new Map<string, AnimationGroup>(); private actual = ''; private hastaGolpe = 0; reloj = 0;
  readonly mano: TransformNode | null; armaId: IdObjeto | null = null; armaMalla: Mesh | null = null; anim = 'quieto'; muerto = false; propio = false; private mallas: AbstractMesh[];
  constructor(i: ReturnType<AssetContainer['instantiateModelsToScene']>, private e: Escena, private hacer: (a: IdObjeto) => Mesh, private id = '') {
    this.nodo = new TransformNode('persona', e.escena); for (const r of i.rootNodes) r.parent = this.nodo; for (const g of i.animationGroups) { g.stop(); g.enableBlending = true; g.blendingSpeed = 0.11; this.grupos.set(g.name, g); }
    this.mallas = this.nodo.getChildMeshes(); for (const m of this.mallas) { e.sombras.addShadowCaster(m); m.receiveShadows = true; m.isPickable = false; m.alwaysSelectAsActiveMesh = true; }
    this.mano = (this.nodo.getDescendants(false).find((n) => n.name === 'Bip01RHand' || n.name === 'RHand') as TransformNode) ?? null;
  }
  /** Trepando: cuánto está levantado del piso y corrido de su lugar, en metros. */
  readonly trepa = { alto: 0, x: 0, z: 0 };
  /** Cómo está vestido: lo maneja Gente. */
  puesto = '';
  get cuerpo() { return this.mallas.find((m): m is Mesh => m instanceof Mesh && !!m.skeleton); }
  private poner(n: string, vel = 1, bucle = true) { const clave = vel < 0 ? n + '<' : n; if (clave === this.actual) return; this.grupos.get(this.actual.replace('<', ''))?.stop(); this.actual = clave; const g = this.grupos.get(n)!; g.start(bucle, vel, g.from, g.to); }
  private antesX = 0; private antesZ = 0; private atras = false;
  golpe() { this.actual = ''; this.poner('golpear', 1.15, false); this.hastaGolpe = this.reloj + 0.52; }
  private inclina = 0;
  /** Lo que se ve de cómo está (lo ponen las vistas): 1 renguea, 2 apenas camina · dónde se agarra · tira de un cuerpo · está en el piso. */
  cojo = 0; toca: Zona | '' = ''; tira = false; tirado = false; anda = false;
  /** De 0 (parado) a 1 (boca abajo en el piso). */
  acostado = 0;
  armar(a: IdObjeto | null) {
    if (a === this.armaId) return; this.armaId = a; if (this.armaMalla) { for (const m of this.armaMalla.getChildMeshes()) this.e.sombras.removeShadowCaster(m); this.armaMalla.dispose(); } this.armaMalla = null; if (!a || !this.mano) return;
    const m = (this.armaMalla = this.hacer(a)); m.parent = this.mano; m.position.set(0.09, 0.02, 0); m.rotation.set(Math.PI / 2, 0, 0); for (const q of m.getChildMeshes()) { this.e.sombras.addShadowCaster(q); q.isPickable = false; }
  }
  animar(dt: number) {
    if (this.mz !== this.z && !mismoPiso({ z: this.mz }, this)) { this.x = this.mx; this.z = this.mz; }   // cambió de piso
    this.reloj += dt; const k = this.propio ? 1 : Math.min(1, dt * 10); this.x += (this.mx - this.x) * k; this.z += (this.mz - this.z) * k; this.r += Math.atan2(Math.sin(this.mr - this.r), Math.cos(this.mr - this.r)) * Math.min(1, dt * 14);
    // al pegar acompaña con el cuerpo (paso adelante y giro de cintura); al correr se inclina
    const g = this.muerto ? 0 : Math.max(0, (this.hastaGolpe - this.reloj) / 0.52), envion = Math.sin((1 - g) * Math.PI) * (g > 0 ? 1 : 0);
    this.inclina += ((this.muerto ? 0 : this.anim === 'correr' ? (this.atras ? -0.08 : 0.13) : 0) - this.inclina) * Math.min(1, dt * 8);
    const p = dondeSeVe(this.id, this.x, this.z);
    this.nodo.position.set(p.x + this.trepa.x + Math.sin(this.r) * envion * 0.2, p.y + 0.06 + this.trepa.alto, p.z + this.trepa.z + Math.cos(this.r) * envion * 0.2); this.nodo.rotation.y = this.r + Math.sin((1 - g) * Math.PI * 2) * (g > 0 ? 0.3 : 0); this.nodo.rotation.x = this.inclina + envion * 0.14 + this.trepa.alto * 0.6;
    this.enElPiso(dt);
    // si camina para un lado mirando al otro, da los pasos para atrás
    const dx = this.x - this.antesX, dz = this.z - this.antesZ, paso = Math.hypot(dx, dz); this.antesX = this.x; this.antesZ = this.z; if (paso > 0.002) this.atras = dx * Math.sin(this.mr) + dz * Math.cos(this.mr) < -0.25 * paso;
    if (this.acostado > 0.5) this.arrastrarse(); else if (this.muerto) this.poner('morir', 1, false); else if (this.reloj > this.hastaGolpe) this.poner(this.anim, this.anim === 'caminar' ? (this.atras ? -1.35 : 1.35) : 1.05);
  }
  /** Se va al piso o se levanta de a poco; y si está lastimado, renguea. */
  private enElPiso(dt: number) {
    this.acostado = Math.max(0, Math.min(1, this.acostado + (this.tirado ? 1.7 : -1.5) * dt));
    const k = this.acostado * this.acostado * (3 - 2 * this.acostado), n = this.nodo, paso = this.cojo && this.anim === 'caminar' ? Math.max(0, Math.sin(this.reloj * 5.6)) : 0;
    n.rotation.z = paso * 0.07 * this.cojo * (1 - k);
    n.rotation.x += (this.cojo * 0.07 + (this.tira ? 0.16 : 0)) * (1 - k) + k * 1.5;
    n.position.x -= Math.sin(this.r) * 0.85 * k; n.position.z -= Math.cos(this.r) * 0.85 * k;
    n.position.y += k * 0.13 - paso * 0.03 * this.cojo * (1 - k);
  }
  private arrastrarse() {
    this.anda = !this.muerto && this.anim === 'caminar';
    this.poner(this.anda ? 'caminar' : 'quieto', this.anda ? 0.7 : 0.5);
    const g = this.grupos.get(this.actual); if (g) g.speedRatio = this.muerto ? 0 : this.anda ? 0.7 : 0.5;
  }
  soltar() { for (const m of this.nodo.getChildMeshes()) this.e.sombras.removeShadowCaster(m); for (const g of this.grupos.values()) g.dispose(); this.nodo.dispose(); }
}
