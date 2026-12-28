/**
 * Tu personaje de cuerpo entero para la mochila, con lo que tiene puesto y en la mano. Se gira arrastrando.
 * Usa su propia pantallita y solo trabaja mientras la mochila está abierta.
 */
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader';
import { Engine } from '@babylonjs/core/Engines/engine';
import { Scene } from '@babylonjs/core/scene';
import { TargetCamera } from '@babylonjs/core/Cameras/targetCamera';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import type { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { AssetContainer } from '@babylonjs/core/assetContainer';
import type { Geometry } from '@babylonjs/core/Meshes/geometry';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { MODELOS } from '../reglas/mundo';
import type { IdObjeto } from '../reglas/objetos';
import type { Zona } from '../reglas/ropa';
import { armarArma } from './armas';
import { GLTF } from './ciudad3d';
import { accesorios, estiloDe, pintar } from './ropa';

/** El hueso donde se marca cada herida. */
const HUESO: Record<Zona, RegExp> = { cabeza: /Head$/, torso: /Spine2$/, brazos: /L ?Forearm$/, piernas: /R ?Calf$/, pies: /R ?Foot$/ };
interface Cuerpo { caja: AssetContainer; malla: Mesh; base: StandardMaterial; forma: Geometry; mano: TransformNode | null }

export class Retrato {
  readonly lienzo = document.createElement('canvas');
  private motor: Engine | null = null;
  private escena!: Scene;
  private camara!: TargetCamera;
  private pie!: TransformNode;
  private cuerpo: Cuerpo | null = null;
  private quiero = '';
  private modelo = -1;
  private arma: Mesh | null = null;
  private giro = 0.35;
  private andando = false;
  private antes = 0;
  /** Se llama en cada cuadro con el lugar de una parte del cuerpo, de 0 a 1. */
  alDibujar: () => void = () => {};

  constructor() {
    this.lienzo.className = 'retrato';
    this.lienzo.title = 'Arrastrá para girarlo';
    let x = 0;
    this.lienzo.addEventListener('pointerdown', (e) => { x = e.clientX; this.lienzo.setPointerCapture(e.pointerId); e.stopPropagation(); });
    this.lienzo.addEventListener('pointermove', (e) => { if (!this.lienzo.hasPointerCapture(e.pointerId)) return; this.giro -= (e.clientX - x) * 0.012; x = e.clientX; });
  }
  private preparar() {
    const m = (this.motor = new Engine(this.lienzo, true, { alpha: true, stencil: false, powerPreference: 'low-power' }));
    m.setHardwareScalingLevel(1 / Math.min(2, window.devicePixelRatio || 1));
    const e = (this.escena = new Scene(m));
    e.clearColor = new Color4(0, 0, 0, 0);
    e.skipPointerMovePicking = true;
    this.camara = new TargetCamera('camara', new Vector3(0, 1.15, 4.15), e);
    this.camara.fov = 0.5;
    this.camara.minZ = 0.5;
    this.camara.setTarget(new Vector3(0, 0.93, 0));
    // de estudio: una luz de frente, una suave de relleno y otra de atrás que recorta la figura
    const cielo = new HemisphericLight('cielo', new Vector3(0, 1, 0.3), e), frente = new DirectionalLight('frente', new Vector3(0.55, -0.7, -1), e), atras = new DirectionalLight('atras', new Vector3(-0.8, -0.3, 0.9), e);
    cielo.intensity = 0.75;
    cielo.groundColor = new Color3(0.32, 0.3, 0.3);
    frente.intensity = 1.25;
    frente.diffuse = new Color3(1, 0.95, 0.87);
    atras.intensity = 1.1;
    atras.diffuse = new Color3(0.75, 0.86, 1);
    this.pie = new TransformNode('persona', e);
  }
  private readonly cuadro = () => {
    const t = performance.now();
    if (t - this.antes < 30) return;
    this.antes = t;
    if (!this.lienzo.clientWidth) return;
    this.motor!.resize();
    this.pie.rotation.y = this.giro;
    this.escena.render();
    this.alDibujar();
  };
  /** Dónde quedó una parte del cuerpo en el dibujo, de 0 a 1. */
  lugar(z: Zona): { x: number; y: number } | null {
    const n = this.cuerpo?.caja.transformNodes.find((q) => HUESO[z].test(q.name));
    if (!n || !this.motor) return null;
    const v = Vector3.Project(n.getAbsolutePosition(), Matrix.IdentityReadOnly, this.escena.getTransformMatrix(), this.camara.viewport);
    return { x: v.x, y: v.y };
  }
  mostrar(modelo: number, ropa: string, arma: IdObjeto | null) {
    if (!this.motor) this.preparar();
    if (!this.andando) { this.andando = true; this.motor!.runRenderLoop(this.cuadro); }
    const quiero = `${modelo}|${ropa}|${arma}`;
    if (quiero === this.quiero) return;
    this.quiero = quiero;
    void this.vestir(modelo % MODELOS.length, ropa, arma, quiero);
  }
  parar() {
    if (!this.andando) return;
    this.andando = false;
    this.motor!.stopRenderLoop(this.cuadro);
  }
  private async traer(modelo: number, quiero: string): Promise<Cuerpo | null> {
    if (this.cuerpo && this.modelo === modelo) return this.cuerpo;
    const caja = await LoadAssetContainerAsync(`${import.meta.env.BASE_URL}modelos/gente-${MODELOS[modelo]}.glb`, this.escena, GLTF);
    if (this.quiero !== quiero) { caja.dispose(); return null; }
    this.arma?.dispose();
    this.arma = null;
    this.cuerpo?.caja.dispose();
    const malla = caja.meshes.find((m): m is Mesh => m instanceof Mesh && !!m.skeleton)!, p = malla.material as PBRMaterial, base = new StandardMaterial('base', this.escena);
    base.diffuseTexture = p.albedoTexture;
    base.bumpTexture = p.bumpTexture;
    base.specularColor = new Color3(0.08, 0.08, 0.08);
    base.backFaceCulling = false;
    if (p.transparencyMode) { base.diffuseTexture!.hasAlpha = true; base.useAlphaFromDiffuseTexture = true; base.transparencyMode = 1; base.alphaCutOff = 0.5; }
    caja.addAllToScene();
    for (const r of caja.rootNodes) if (!r.parent) r.parent = this.pie;
    for (const m of caja.meshes) m.alwaysSelectAsActiveMesh = true;
    for (const g of caja.animationGroups) g.stop();
    caja.animationGroups.find((g) => g.name === 'quieto')?.start(true);
    malla.material = base;
    this.modelo = modelo;
    return (this.cuerpo = { caja, malla, base, forma: malla.geometry!.copy('forma'), mano: caja.transformNodes.find((n) => /^(Bip01 ?)?R ?Hand$/.test(n.name)) ?? null });
  }
  private async vestir(modelo: number, ropa: string, arma: IdObjeto | null, quiero: string) {
    const c = await this.traer(modelo, quiero);
    if (!c) return;
    let mat = c.base;
    if (ropa) {
      mat = new StandardMaterial('vestido', this.escena);
      mat.diffuseTexture = c.base.diffuseTexture;
      mat.bumpTexture = c.base.bumpTexture;
      mat.specularColor = c.base.specularColor;
      mat.backFaceCulling = false;
      mat.useAlphaFromDiffuseTexture = c.base.useAlphaFromDiffuseTexture;
      mat.transparencyMode = c.base.transparencyMode;
      mat.alphaCutOff = c.base.alphaCutOff;
      await pintar(c.malla, mat, estiloDe(ropa), modelo);
      if (this.quiero !== quiero) { mat.diffuseTexture?.dispose(); mat.dispose(); return; }
    }
    const antes = c.malla.material as StandardMaterial;
    c.malla.useVertexColors = false;
    c.forma.copy(`puesta ${Math.random()}`).applyToMesh(c.malla);
    if (ropa) accesorios(c.malla, estiloDe(ropa));
    c.malla.material = mat;
    if (antes !== c.base) { antes.diffuseTexture?.dispose(); antes.dispose(); }
    this.arma?.dispose();
    this.arma = null;
    if (!arma || !c.mano) return;
    this.arma = armarArma(arma, this.escena);
    this.arma.parent = c.mano;
    this.arma.position.set(0.09, 0.02, 0);
    // apuntando al piso, descansada
    this.arma.rotation.set(Math.PI / 2, 0, arma === 'lanza' ? 1.35 : -0.8);
    if (arma === 'lanza') this.arma.translate(Vector3.UpReadOnly, -0.35);   // la larga, con la punta para arriba y entera en el cuadro
  }
}
