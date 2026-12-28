import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent';
import '@babylonjs/core/Culling/ray';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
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
import { NIVELES, type Ajustes } from './calidad';
import { aire, ponerDetalles } from './detalles';
import { Rincones } from './rincones';
import { Volando } from './volando';

const mezcla = (a: Color3, b: Color3, t: number) => Color3.Lerp(a, b, t);
const MAS_BAJA = 0.3;   // lo más acostada que se puede poner. Más arriba que INCLINA no se puede: no es un juego visto desde el techo
const LINTERNAS = 3, INCLINA = 0.72, INCLINA_CERCA = 0.4;   // de lejos se mira más desde arriba; de cerca, más a la altura de la calle
const SOMBRAS = [1024, 1024, 2048, 2048, 4096];   // el tamaño del dibujo de las sombras en cada nivel

/** Pantalla, cámara, luces y el paso del día a la noche. */
/** Con esta marca, el sol no le pega a una pieza: es lo que está bajo techo. */
export const BAJO_TECHO = 0x20000000;

export class Escena {
  readonly motor: Engine; readonly escena: Scene; readonly camara: TargetCamera; readonly sombras: ShadowGenerator;
  readonly linternas: SpotLight[] = [];
  private sol: DirectionalLight; private cielo: HemisphericLight; private filtro: DefaultRenderingPipeline;
  /** Reflejos pintados: de noche se apagan. */
  readonly brillos: { level: number }[] = [];
  giro = Math.PI / 4; giroMeta = Math.PI / 4; distancia = 20; distanciaMeta = 20; private temblor = 0;
  private lento = 0; private calidad = 1;
  ajustes: Ajustes = { ...NIVELES.alto };
  /** Pasto sembrado: se dibuja una parte, según el nivel. */
  readonly pastos: { m: Mesh; todos: number }[] = [];
  private rincones: Rincones; private volando: Volando;

  constructor(lienzo: HTMLCanvasElement) {
    this.motor = new Engine(lienzo, false, { preserveDrawingBuffer: false, stencil: false, powerPreference: 'high-performance' });
    this.definir(1.5);
    const e = (this.escena = new Scene(this.motor)); e.skipPointerMovePicking = true; e.autoClear = true;
    this.camara = new TargetCamera('camara', new Vector3(0, 30, -30), e); this.camara.fov = 0.55; this.camara.minZ = 3; this.camara.maxZ = 170;
    this.cielo = new HemisphericLight('cielo', new Vector3(0.2, 1, 0.1), e);
    this.sol = new DirectionalLight('sol', new Vector3(-0.6, -1, 0.35), e); this.sol.excludeWithLayerMask = BAJO_TECHO; this.sol.autoUpdateExtends = false; this.sol.autoCalcShadowZBounds = false;
    Object.assign(this.sol, { orthoLeft: -42, orthoRight: 42, orthoTop: 42, orthoBottom: -42, shadowMinZ: 1, shadowMaxZ: 210 });
    this.sombras = new ShadowGenerator(SOMBRAS[3], this.sol); this.sombras.usePercentageCloserFiltering = true; this.sombras.filteringQuality = ShadowGenerator.QUALITY_MEDIUM;
    this.sombras.bias = 0.0011; this.sombras.normalBias = 0.035; this.sombras.transparencyShadow = false;
    const mapa = this.sombras.getShadowMap()!; mapa.getCustomRenderList = (_c, lista) => (lista ? this.cerca.concat(lista as AbstractMesh[]) : this.cerca);
    for (let i = 0; i < LINTERNAS; i++) {
      const l = new SpotLight('linterna' + i, Vector3.Zero(), Vector3.Forward(), 1.3, 20, e); l.range = 32; l.diffuse = new Color3(1, 0.93, 0.76); l.specular = l.diffuse.scale(0.3); l.intensity = 0; this.linternas.push(l);
    }
    for (const l of this.linternas.slice(1)) l.setEnabled(false);   // se prenden recién cuando juega alguien más: cada luz cuesta en toda la pantalla
    this.soloLoCercano();
    e.fogMode = Scene.FOGMODE_EXP2;
    const f = (this.filtro = new DefaultRenderingPipeline('filtro', true, e, [this.camara])); f.fxaaEnabled = true; f.samples = 1;
    // la exposición cambia con la hora: si la siguieran los materiales, habría que revisarlos a todos en cada cuadro
    f.imageProcessing.imageProcessingConfiguration = new ImageProcessingConfiguration();
    const i = f.imageProcessing; i.toneMappingEnabled = true; i.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES; i.vignetteEnabled = true; i.vignetteWeight = 2.6; i.vignetteColor = new Color4(0, 0, 0, 1); i.vignetteBlendMode = ImageProcessingConfiguration.VIGNETTEMODE_MULTIPLY;
    f.grainEnabled = true; f.grain.intensity = 7; f.grain.animated = true;
    // con el celular parado, el ángulo de la cámara vale para lo ancho: si no, a los costados no se ve nada
    const encuadrar = () => { this.motor.resize(); this.camara.fovMode = innerHeight > innerWidth ? Camera.FOVMODE_HORIZONTAL_FIXED : Camera.FOVMODE_VERTICAL_FIXED; };
    window.addEventListener('resize', encuadrar); encuadrar();
    f.bloomThreshold = 0.72; f.bloomWeight = 0.32; f.bloomKernel = 56; f.bloomScale = 0.5;
    this.rincones = new Rincones(e, this.camara);
    this.volando = new Volando(e);
  }
  /** Partes de la ciudad que no se mueven: solo se prenden (y dan sombra) las que están cerca. */
  private fijas: { m: AbstractMesh; x: number; z: number; r: number; sombra: boolean }[] = []; private cerca: AbstractMesh[] = []; private vistaX = 1e9; private vistaZ = 1e9;
  fija(m: AbstractMesh, sombra: boolean) { this.quietas.add(m); this.listaVieja = true; const e = m.getBoundingInfo().boundingSphere; this.fijas.push({ m, x: e.centerWorld.x, z: e.centerWorld.z, r: e.radiusWorld, sombra }); }
  /** Saca una pieza que solo sirvió de molde. */
  olvidar(m: AbstractMesh) { this.quietas.delete(m); this.listaVieja = true; this.fijas = this.fijas.filter((f) => f.m !== m); }
  private quietas = new Set<AbstractMesh>(); private prendidas: AbstractMesh[] = []; private listaVieja = true;
  /**
   * El motor revisa en cada cuadro todo lo que hay en la escena, y la ciudad son miles de piezas. Se le pasa solo lo que
   * se mueve y las piezas fijas que están cerca. Era más de la mitad del trabajo del procesador.
   */
  private soloLoCercano() {
    const e = this.escena, lista = { data: [] as AbstractMesh[], length: 0 };
    e.onNewMeshAddedObservable.add(() => { this.listaVieja = true; });
    e.onMeshRemovedObservable.add((m) => { this.listaVieja = true; this.quietas.delete(m); });
    e.getActiveMeshCandidates = () => {
      if (this.listaVieja) {
        this.listaVieja = false;
        lista.data = e.meshes.filter((m) => !this.quietas.has(m)).concat(this.prendidas.filter((m) => this.quietas.has(m)));
        lista.length = lista.data.length;
      }
      return lista;
    };
  }
  private revisarCercanas(x: number, z: number) {
    if (Math.hypot(x - this.vistaX, z - this.vistaZ) < 4) return;
    this.vistaX = x; this.vistaZ = z;
    this.cerca = []; this.prendidas = []; this.listaVieja = true;
    for (const f of this.fijas) {
      if (f.m.isDisposed()) continue;
      const d = Math.hypot(f.x - x, f.z - z) - f.r, si = d < this.ajustes.distancia;
      if (f.m.isEnabled(false) !== si) f.m.setEnabled(si);
      if (si) this.prendidas.push(f.m);
      if (f.sombra && si && d < 34) this.cerca.push(f.m);
    }
  }
  /** Cuántas linternas puede haber: una si se juega solo, tres si la sala está abierta. No baja nunca, para no rearmar los dibujos a cada rato. */
  linternasPara(cuantos: number) {
    this.linternas.forEach((l, i) => { if (i < cuantos && !l.isEnabled()) l.setEnabled(true); });
  }

  /** Pone los ajustes de gráficos. Se puede llamar en cualquier momento. */
  aplicar(a: Ajustes) {
    const antes = this.ajustes, f = this.filtro;
    this.ajustes = { ...a };
    this.definir(a.definicion);
    this.antes = 0; this.basta = false; this.lento = 0;
    this.motor.maxFPS = a.tope || undefined;

    const mapa = this.sombras.getShadowMap()!;
    this.sol.shadowEnabled = a.sombras > 0;
    if (mapa.getSize().width !== SOMBRAS[a.sombras]) mapa.resize(SOMBRAS[a.sombras]);
    this.sombras.filteringQuality = [ShadowGenerator.QUALITY_LOW, ShadowGenerator.QUALITY_LOW, ShadowGenerator.QUALITY_MEDIUM, ShadowGenerator.QUALITY_MEDIUM, ShadowGenerator.QUALITY_HIGH][a.sombras];
    mapa.refreshRate = a.sombras === 1 ? 2 : 1;

    const muestras = a.bordes === 'msaa' ? 4 : 1;
    if (f.samples !== muestras) f.samples = muestras;
    if (f.fxaaEnabled !== (a.bordes === 'fxaa')) f.fxaaEnabled = a.bordes === 'fxaa';
    if (f.bloomEnabled !== a.brillo) f.bloomEnabled = a.brillo;
    if (f.grainEnabled !== a.grano) f.grainEnabled = a.grano;
    this.rincones.poner(a.rincones);
    this.volando.si = a.ambiente;
    ponerDetalles(a.detalles);

    this.densidad();
    if (antes.distancia !== a.distancia) this.vistaX = 1e9;
  }
  /** Se siembra de más y se muestra la parte que toca: así se cambia sin rearmar nada. */
  densidad() { for (const p of this.pastos) p.m.thinInstanceCount = Math.max(1, Math.round(p.todos * this.ajustes.pasto)); }
  private definir(c: number) {
    this.calidad = Math.min(window.devicePixelRatio || 1, c);
    this.motor.setHardwareScalingLevel(1 / this.calidad);
  }
  /** La definición que hay puesta ahora: puede ser menos que la pedida si no se llegaba. */
  get definicion() { return this.calidad; }
  /** Cuánto la inclinó el jugador respecto de la que corresponde a esa distancia. */
  private suya = Number(localStorage.getItem('inclinacion')) || 0;
  private libre = -Infinity;
  /** Una toma de cine: qué inclinación quiere y cuánto manda (de 0 a 1) sobre la de siempre. */
  toma: { incl: number; cuanto: number } | null = null;
  /** La cámara se está girando a mano (o recién): en auto, por un rato no se acomoda sola. */
  get aMano() { return performance.now() - this.libre < 1800; }
  private inclinacion() {
    const c = Math.min(1, Math.max(0, (this.distancia - 8) / 15)), propia = INCLINA_CERCA + (INCLINA - INCLINA_CERCA) * c;
    const suya = Math.min(INCLINA, Math.max(MAS_BAJA, propia + this.suya)), q = this.toma;
    return { c, propia, incl: q ? suya + (q.incl - suya) * q.cuanto : suya };
  }
  /** Girar e inclinar a mano. Va en píxeles: hacia la derecha mira a la derecha, y hacia arriba mira más lejos. */
  girar(dx: number, dy: number) {
    this.giro += dx * 0.006;
    this.giroMeta += dx * 0.006;
    const { incl, propia } = this.inclinacion();
    this.suya = Math.min(INCLINA, Math.max(MAS_BAJA, incl + dy * 0.0035)) - propia;
    localStorage.setItem('inclinacion', this.suya.toFixed(3));
    this.libre = performance.now();
  }
  temblar(f: number) { this.temblor = Math.max(this.temblor, f); }

  /** `piso`: a qué altura está parado el que se sigue. */
  seguir(x: number, z: number, dt: number, y = 1, piso = 0) {
    this.giro += (this.giroMeta - this.giro) * Math.min(1, dt * 8); this.distancia += (this.distanciaMeta - this.distancia) * Math.min(1, dt * 8);
    this.temblor *= Math.max(0, 1 - dt * 7); const t = () => (Math.random() - 0.5) * this.temblor;
    const { c, incl } = this.inclinacion(), alto = Math.sin(incl) * this.distancia + 1 - c, lejos = Math.cos(incl) * this.distancia;
    this.camara.position.set(x - Math.sin(this.giro) * lejos + t(), alto + piso + t(), z - Math.cos(this.giro) * lejos + t());
    this.camara.setTarget(new Vector3(x, y + piso + (1 - c) * 0.9, z));
    corte.jugador.set(x, piso, z); corte.camara.copyFrom(this.camara.position); corte.radio = 5 + this.distancia * 0.09; corte.ancho = 1 / this.camara.getProjectionMatrix().m[0]; alturas.avanzar(dt);
    this.revisarCercanas(x, z);
    aire.t += dt; this.volando.animar(dt, x, z);
    // la sombra acompaña, a saltitos, para que no tiemble
    const q = 2, sx = Math.round(x / q) * q, sz = Math.round(z / q) * q; this.sol.position.set(sx - this.sol.direction.x * 110, -this.sol.direction.y * 110, sz - this.sol.direction.z * 110);
  }
  ponerHora(hora: number, herida: number, tiempo?: Clima) {
    const n = oscuridad(hora), e = this.escena, tarde = Math.max(0, 1 - Math.abs(hora - 18.6) / 1.9), alba = Math.max(0, 1 - Math.abs(hora - 6.6) / 1.4), calido = Math.max(tarde, alba);
    const a = ((Math.max(6, Math.min(20, hora)) - 6) / 14) * Math.PI;
    if (n < 0.75) this.sol.direction.set(-Math.cos(a) * 0.95, -Math.max(0.5, Math.sin(a)), 0.42).normalize(); else this.sol.direction.set(0.45, -1, 0.4).normalize();
    this.sol.diffuse = mezcla(mezcla(new Color3(1, 0.96, 0.88), new Color3(1, 0.62, 0.34), calido), new Color3(0.5, 0.58, 0.76), n);
    this.sol.intensity = 2 * (1 - n) + 0.95 * n; this.sol.specular = this.sol.diffuse.scale(0.25);
    this.cielo.diffuse = mezcla(mezcla(new Color3(0.72, 0.8, 0.9), new Color3(0.85, 0.68, 0.62), calido), new Color3(0.25, 0.3, 0.42), n);
    this.cielo.groundColor = mezcla(new Color3(0.56, 0.47, 0.4), new Color3(0.05, 0.06, 0.1), n); this.cielo.intensity = 0.76 * (1 - n) + 0.62 * n;   // con más cielo de día, las sombras del sol desaparecen
    const c = mezcla(mezcla(new Color3(0.66, 0.7, 0.72), new Color3(0.72, 0.5, 0.38), calido), new Color3(0.015, 0.022, 0.045), n);
    e.fogColor = c; e.clearColor = new Color4(c.r, c.g, c.b, 1); e.fogDensity = 0.0045 + 0.006 * n; this.sombras.setDarkness(0.04 + 0.31 * n);
    for (const b of this.brillos) b.level = 0.06 + 0.4 * (1 - n);
    const p = this.filtro.imageProcessing; p.exposure = 1.6 + 0.25 * n + 0.1 * (tiempo?.nubes ?? 0); p.contrast = 1.12 + 0.08 * n; p.vignetteWeight = 1.3 + n * 2.7 + herida * 5; p.vignetteColor = new Color4(0.35 * herida, 0, 0, 1);
    if (tiempo) this.nublar(tiempo, n);
    this.airear(n, tiempo);
    // de día resplandece solo lo que encandila; de noche, cualquier luz
    this.filtro.bloomThreshold = 0.95 + 0.4 * (1 - n);
    this.filtro.bloomWeight = 0.12 + 0.08 * n;
    return n;
  }
  /** Lo que necesitan los charcos, el río y el viento (ver detalles.ts). */
  private airear(n: number, k?: Clima) {
    const lluvia = k?.lluvia ?? 0, dt = Math.min(0.1, this.motor.getDeltaTime() / 1000), f = this.escena.fogColor, s = this.sol, luz = s.intensity / 2;
    // se moja en unos segundos y tarda bastante más en secarse
    aire.mojado = lluvia > 0.05 ? Math.min(1, aire.mojado + dt * lluvia * 0.12) : Math.max(0, aire.mojado - dt * 0.012);
    aire.lluvia = lluvia; aire.noche = n;
    const azul = 1 - n;
    aire.cielo = [f.r * 0.9 + 0.015 * n, f.g * 0.95 + 0.03 * azul + 0.025 * n, f.b + 0.08 * azul + 0.05 * n];
    aire.sol = [s.diffuse.r * luz, s.diffuse.g * luz, s.diffuse.b * luz];
    aire.rumbo = [s.direction.x, s.direction.y, s.direction.z];
  }
  /** Sobre la luz de la hora, las nubes apagan el sol y la bruma y la lluvia acortan lo que se ve. */
  private nublar(k: Clima, n: number) {
    const tapado = k.nubes, gris = mezcla(new Color3(0.42, 0.46, 0.52), new Color3(0.018, 0.024, 0.04), n), e = this.escena;
    this.sol.intensity *= 1 - 0.4 * tapado * (1 - 0.6 * n); this.cielo.intensity *= 1 + 0.3 * tapado;   // nublado: menos sol y más luz pareja this.sol.diffuse = mezcla(this.sol.diffuse, new Color3(0.68, 0.74, 0.85), 0.6 * tapado * (1 - n));
    this.cielo.diffuse = mezcla(this.cielo.diffuse, new Color3(0.55, 0.62, 0.75), 0.5 * tapado * (1 - n));
    const c = mezcla(e.fogColor, gris, Math.max(tapado, k.niebla)); e.fogColor = c; e.clearColor = new Color4(c.r, c.g, c.b, 1);
    e.fogDensity += 0.001 * tapado + 0.002 * k.lluvia + 0.012 * k.niebla; this.sombras.setDarkness(0.04 + 0.31 * n + 0.45 * tapado * (1 - n));
  }
  /**
   * Si la computadora no llega, baja la definición de a poco. Si bajarla no ayuda (por ejemplo, una notebook
   * en ahorro de energía que no pasa de 30 cuadros), la vuelve a subir y no insiste.
   */
  private antes = 0; private basta = false;
  /** Avisa que ni bajando la definición se llega: el panel, si está en automático, baja un nivel. */
  alNoLlegar: () => void = () => {};
  cuidarFluidez(dt: number) {
    if (this.basta || !this.ajustes.cuidar || document.hidden) return;
    const fps = this.motor.getFps(), quiere = Math.min(this.ajustes.tope || 60, 60) * 0.64;
    this.lento = fps < quiere ? this.lento + dt : Math.max(0, this.lento - dt);
    if (this.lento < 3) return;
    this.lento = 0;
    if (this.antes && fps < this.antes * 1.08) { this.basta = true; this.definir(Math.min(this.ajustes.definicion, fps > 26 ? 1.25 : 0.8)); this.alNoLlegar(); return; }
    if (this.calidad <= 0.6) { this.basta = true; this.alNoLlegar(); return; }
    this.antes = fps;
    this.definir(Math.max(0.6, this.calidad * 0.8));
  }
}
