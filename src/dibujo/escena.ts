import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent';
import '@babylonjs/core/Culling/ray';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import { Engine } from '@babylonjs/core/Engines/engine';
import { Scene } from '@babylonjs/core/scene';
import { Camera } from '@babylonjs/core/Cameras/camera';
import { TargetCamera } from '@babylonjs/core/Cameras/targetCamera';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { SpotLight } from '@babylonjs/core/Lights/spotLight';
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { DefaultRenderingPipeline } from '@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/defaultRenderingPipeline';
import { ImageProcessingConfiguration } from '@babylonjs/core/Materials/imageProcessingConfiguration';
import type { Clima } from '../reglas/clima';
import { oscuridad } from '../reglas/mundo';
import { alturas, corte } from './corte';

const mezcla = (a: Color3, b: Color3, t: number) => Color3.Lerp(a, b, t);
const LINTERNAS = 3, INCLINA = 0.72, INCLINA_CERCA = 0.4;   // de lejos se mira más desde arriba; de cerca, más a la altura de la calle
const SOMBRA = matchMedia('(pointer: coarse)').matches ? 1024 : 2048;   // en el celular, sombras más livianas

/** Pantalla, cámara, luces y el paso del día a la noche. */
export class Escena {
  readonly motor: Engine; readonly escena: Scene; readonly camara: TargetCamera; readonly sombras: ShadowGenerator;
  readonly linternas: SpotLight[] = [];
  private sol: DirectionalLight; private cielo: HemisphericLight; private filtro: DefaultRenderingPipeline;
  /** Reflejos pintados: de noche se apagan. */
  readonly brillos: { level: number }[] = [];
  giro = Math.PI / 4; giroMeta = Math.PI / 4; distancia = 20; distanciaMeta = 20; private temblor = 0;
  private lento = 0; private calidad = 1;

  constructor(lienzo: HTMLCanvasElement) {
    this.motor = new Engine(lienzo, false, { preserveDrawingBuffer: false, stencil: false, powerPreference: 'high-performance' });
    this.calidad = Math.min(window.devicePixelRatio || 1, 1.5); this.motor.setHardwareScalingLevel(1 / this.calidad);
    const e = (this.escena = new Scene(this.motor)); e.skipPointerMovePicking = true; e.autoClear = true;
    this.camara = new TargetCamera('camara', new Vector3(0, 30, -30), e); this.camara.fov = 0.55; this.camara.minZ = 3; this.camara.maxZ = 170;
    this.cielo = new HemisphericLight('cielo', new Vector3(0.2, 1, 0.1), e);
    this.sol = new DirectionalLight('sol', new Vector3(-0.6, -1, 0.35), e); this.sol.autoUpdateExtends = false; this.sol.autoCalcShadowZBounds = false;
    Object.assign(this.sol, { orthoLeft: -42, orthoRight: 42, orthoTop: 42, orthoBottom: -42, shadowMinZ: 1, shadowMaxZ: 210 });
    this.sombras = new ShadowGenerator(SOMBRA, this.sol); this.sombras.usePercentageCloserFiltering = true; this.sombras.filteringQuality = ShadowGenerator.QUALITY_MEDIUM;
    this.sombras.bias = 0.004; this.sombras.normalBias = 0.02; this.sombras.transparencyShadow = false;
    const mapa = this.sombras.getShadowMap()!; mapa.getCustomRenderList = (_c, lista) => (lista ? this.cerca.concat(lista as AbstractMesh[]) : this.cerca);
    for (let i = 0; i < LINTERNAS; i++) {
      const l = new SpotLight('linterna' + i, Vector3.Zero(), Vector3.Forward(), 1.3, 20, e); l.range = 32; l.diffuse = new Color3(1, 0.93, 0.76); l.specular = l.diffuse.scale(0.3); l.intensity = 0; this.linternas.push(l);
    }
    e.fogMode = Scene.FOGMODE_EXP2;
    const f = (this.filtro = new DefaultRenderingPipeline('filtro', true, e, [this.camara])); f.fxaaEnabled = true; f.samples = 1;
    const i = f.imageProcessing; i.toneMappingEnabled = true; i.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES; i.vignetteEnabled = true; i.vignetteWeight = 2.6; i.vignetteColor = new Color4(0, 0, 0, 1); i.vignetteBlendMode = ImageProcessingConfiguration.VIGNETTEMODE_MULTIPLY;
    f.grainEnabled = true; f.grain.intensity = 7; f.grain.animated = true;
    // con el celular parado, el ángulo de la cámara vale para lo ancho: si no, a los costados no se ve nada
    const encuadrar = () => { this.motor.resize(); this.camara.fovMode = innerHeight > innerWidth ? Camera.FOVMODE_HORIZONTAL_FIXED : Camera.FOVMODE_VERTICAL_FIXED; };
    window.addEventListener('resize', encuadrar); encuadrar();
  }
  /** Partes de la ciudad que no se mueven: solo se prenden (y dan sombra) las que están cerca. */
  private fijas: { m: AbstractMesh; x: number; z: number; r: number; sombra: boolean }[] = []; private cerca: AbstractMesh[] = []; private vistaX = 1e9; private vistaZ = 1e9;
  fija(m: AbstractMesh, sombra: boolean) { const e = m.getBoundingInfo().boundingSphere; this.fijas.push({ m, x: e.centerWorld.x, z: e.centerWorld.z, r: e.radiusWorld, sombra }); }
  /** Saca una pieza que solo sirvió de molde. */
  olvidar(m: AbstractMesh) { this.fijas = this.fijas.filter((f) => f.m !== m); }
  private revisarCercanas(x: number, z: number) {
    if (Math.hypot(x - this.vistaX, z - this.vistaZ) < 4) return; this.vistaX = x; this.vistaZ = z; this.cerca = [];
    for (const f of this.fijas) { const d = Math.hypot(f.x - x, f.z - z) - f.r; if (!f.m.isDisposed()) f.m.setEnabled(d < 85); if (f.sombra && d < 34) this.cerca.push(f.m); }
  }
  temblar(f: number) { this.temblor = Math.max(this.temblor, f); }

  seguir(x: number, z: number, dt: number, y = 1) {
    this.giro += (this.giroMeta - this.giro) * Math.min(1, dt * 8); this.distancia += (this.distanciaMeta - this.distancia) * Math.min(1, dt * 8);
    this.temblor *= Math.max(0, 1 - dt * 7); const t = () => (Math.random() - 0.5) * this.temblor;
    const c = Math.min(1, Math.max(0, (this.distancia - 8) / 15)), incl = INCLINA_CERCA + (INCLINA - INCLINA_CERCA) * c, alto = Math.sin(incl) * this.distancia + 1 - c, lejos = Math.cos(incl) * this.distancia;
    this.camara.position.set(x - Math.sin(this.giro) * lejos + t(), alto + t(), z - Math.cos(this.giro) * lejos + t());
    this.camara.setTarget(new Vector3(x, y + (1 - c) * 0.9, z));
    corte.jugador.set(x, 0, z); corte.camara.copyFrom(this.camara.position); corte.radio = 5 + this.distancia * 0.09; corte.ancho = 1 / this.camara.getProjectionMatrix().m[0]; alturas.avanzar(dt);
    this.revisarCercanas(x, z);
    // la sombra acompaña, a saltitos, para que no tiemble
    const q = 2, sx = Math.round(x / q) * q, sz = Math.round(z / q) * q; this.sol.position.set(sx - this.sol.direction.x * 110, -this.sol.direction.y * 110, sz - this.sol.direction.z * 110);
  }
  ponerHora(hora: number, herida: number, tiempo?: Clima) {
    const n = oscuridad(hora), e = this.escena, tarde = Math.max(0, 1 - Math.abs(hora - 18.6) / 1.9), alba = Math.max(0, 1 - Math.abs(hora - 6.6) / 1.4), calido = Math.max(tarde, alba);
    const a = ((Math.max(6, Math.min(20, hora)) - 6) / 14) * Math.PI;
    if (n < 0.75) this.sol.direction.set(-Math.cos(a) * 0.95, -Math.max(0.5, Math.sin(a)), 0.42).normalize(); else this.sol.direction.set(0.45, -1, 0.4).normalize();
    this.sol.diffuse = mezcla(mezcla(new Color3(1, 0.96, 0.88), new Color3(1, 0.62, 0.34), calido), new Color3(0.5, 0.58, 0.76), n);
    this.sol.intensity = 2.5 * (1 - n) + 0.95 * n; this.sol.specular = this.sol.diffuse.scale(0.25);
    this.cielo.diffuse = mezcla(mezcla(new Color3(0.72, 0.8, 0.9), new Color3(0.85, 0.68, 0.62), calido), new Color3(0.25, 0.3, 0.42), n);
    this.cielo.groundColor = mezcla(new Color3(0.56, 0.47, 0.4), new Color3(0.05, 0.06, 0.1), n); this.cielo.intensity = 1.25 * (1 - n) + 0.62 * n;
    const c = mezcla(mezcla(new Color3(0.66, 0.7, 0.72), new Color3(0.72, 0.5, 0.38), calido), new Color3(0.015, 0.022, 0.045), n);
    e.fogColor = c; e.clearColor = new Color4(c.r, c.g, c.b, 1); e.fogDensity = 0.0045 + 0.006 * n; this.sombras.setDarkness(0.2 + 0.15 * n);
    for (const b of this.brillos) b.level = 0.06 + 0.4 * (1 - n);
    const p = this.filtro.imageProcessing; p.exposure = 2.05 - 0.2 * n; p.contrast = 1.12 + 0.08 * n; p.vignetteWeight = 1.3 + n * 2.7 + herida * 5; p.vignetteColor = new Color4(0.35 * herida, 0, 0, 1);
    if (tiempo) this.nublar(tiempo, n);
    return n;
  }
  /** Sobre la luz de la hora, las nubes apagan el sol y la bruma y la lluvia acortan lo que se ve. */
  private nublar(k: Clima, n: number) {
    const tapado = k.nubes, gris = mezcla(new Color3(0.42, 0.46, 0.52), new Color3(0.018, 0.024, 0.04), n), e = this.escena;
    this.sol.intensity *= 1 - 0.4 * tapado * (1 - 0.6 * n); this.cielo.intensity *= 1 + 0.3 * tapado;   // nublado: menos sol y más luz pareja this.sol.diffuse = mezcla(this.sol.diffuse, new Color3(0.68, 0.74, 0.85), 0.6 * tapado * (1 - n));
    this.cielo.diffuse = mezcla(this.cielo.diffuse, new Color3(0.55, 0.62, 0.75), 0.5 * tapado * (1 - n));
    const c = mezcla(e.fogColor, gris, Math.max(tapado, k.niebla)); e.fogColor = c; e.clearColor = new Color4(c.r, c.g, c.b, 1);
    e.fogDensity += 0.001 * tapado + 0.002 * k.lluvia + 0.012 * k.niebla; this.sombras.setDarkness(0.2 + 0.15 * n + 0.35 * tapado * (1 - n));
    this.filtro.imageProcessing.exposure += 0.1 * tapado;
  }
  /**
   * Si la computadora no llega, baja la definición de a poco. Si bajarla no ayuda (por ejemplo, una notebook
   * en ahorro de energía que no pasa de 30 cuadros), la vuelve a subir y no insiste.
   */
  private antes = 0; private basta = false;
  cuidarFluidez(dt: number) {
    if (this.basta || document.hidden) return; const fps = this.motor.getFps(); this.lento = fps < 38 ? this.lento + dt : Math.max(0, this.lento - dt); if (this.lento < 3) return; this.lento = 0;
    const poner = (c: number) => { this.calidad = c; this.motor.setHardwareScalingLevel(1 / c); };
    if (this.antes && fps < this.antes * 1.08) { this.basta = true; poner(Math.min(window.devicePixelRatio || 1, fps > 26 ? 1.25 : 0.8)); return; }
    if (this.calidad <= 0.6) { this.basta = true; return; } this.antes = fps; poner(Math.max(0.6, this.calidad * 0.8));
  }
}
