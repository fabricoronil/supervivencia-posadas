import { Constants } from '@babylonjs/core/Engines/constants';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { Vector4 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { Scene } from '@babylonjs/core/scene';
import type { Clima } from '../reglas/clima';
import { corte } from './corte';
import { aire } from './detalles';

/** Cuántas gotas hay, y el tamaño de la caja que sigue al personaje: afuera de ella no llueve. */
const GOTAS = 900, CAJA = 36, ALTO = 15;

/**
 * Las gotas son un solo dibujo: rayitas que mueve la placa de video. Solo pintan los puntos que tocan. Una capa
 * transparente encima de toda la pantalla (como era antes) se mezcla entera en cada cuadro y baja mucho los FPS.
 */
export class Lluvia {
  private caja = document.createElement('div');
  private gotas: Mesh | null = null;
  private material: ShaderMaterial | null = null;
  private t = 0;
  private rayo = document.createElement('b');
  private puesta = -1;
  private falta = 8;

  constructor(lienzo: HTMLElement) {
    this.caja.id = 'cielo';
    this.caja.hidden = true;
    this.caja.append(this.rayo);
    lienzo.after(this.caja);
  }

  /** Arma las gotas. Va con la pantalla de carga puesta, así no se traba cuando se larga a llover. */
  async conectar(escena: Scene) {
    const p: number[] = [], lado: number[] = [], i: number[] = [];
    for (let k = 0; k < GOTAS; k++) {
      const x = Math.random(), y = Math.random(), z = Math.random();
      for (const [s, a] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { p.push(x, y, z); lado.push(s, a); }
      i.push(k * 4, k * 4 + 1, k * 4 + 2, k * 4, k * 4 + 2, k * 4 + 3);
    }
    const m = new Mesh('gotas', escena), d = new VertexData();
    d.positions = p;
    d.uvs = lado;
    d.indices = i;
    d.applyToMesh(m);
    m.alwaysSelectAsActiveMesh = true;   // las mueve la placa: su caja no dice dónde están
    m.isPickable = false;
    const q = new ShaderMaterial('gotas', escena, { vertexSource: VERTICE, fragmentSource: PUNTO }, {
      attributes: ['position', 'uv'],
      uniforms: ['viewProjection', 'centro', 'ojo', 'fuerza', 'luz'],
      needAlphaBlending: true,
    });
    q.backFaceCulling = false;
    q.disableDepthWrite = true;
    q.alphaMode = Constants.ALPHA_COMBINE;
    m.material = q;
    this.gotas = m;
    this.material = q;
    await q.forceCompilationAsync(m);
    m.setEnabled(false);
  }

  /** Cada cuadro. Bajo techo no se ven las gotas. Devuelve `true` cuando cae un rayo, para que suene el trueno. */
  poner(c: Clima | null, dt: number, bajoTecho = false): boolean {
    const fuerza = Math.round((c?.lluvia ?? 0) * 20) / 20;
    if (fuerza !== this.puesta) {
      this.puesta = fuerza;
      // con llovizna hay menos gotas; en el celular, la mitad
      const sub = this.gotas?.subMeshes[0];
      if (sub) sub.indexCount = 6 * Math.round(GOTAS * (0.35 + 0.65 * fuerza) * (matchMedia('(pointer: coarse)').matches ? 0.5 : 1));
    }
    const llueve = fuerza > 0 && !bajoTecho;
    this.gotas?.setEnabled(llueve);
    if (llueve && this.material) {
      this.t = (this.t + dt) % 1000;
      const { jugador: j, camara: o } = corte;
      this.material.setVector4('centro', new Vector4(j.x, j.y, j.z, this.t));
      this.material.setVector3('ojo', o);
      this.material.setFloat('fuerza', fuerza);
      this.material.setFloat('luz', 1 - 0.65 * aire.noche);
    }
    if (fuerza < 0.7 || (this.falta -= dt) > 0) return false;
    this.falta = 9 + Math.random() * 22;
    // la capa de encima de la pantalla está solo mientras dura el relámpago
    this.caja.hidden = false;
    setTimeout(() => { this.caja.hidden = true; }, 800);
    this.rayo.classList.remove('cae');
    void this.rayo.offsetWidth;
    this.rayo.classList.add('cae');
    return true;
  }
}

const VERTICE = `
precision highp float;
attribute vec3 position; attribute vec2 uv;
uniform mat4 viewProjection; uniform vec4 centro; uniform vec3 ojo; uniform float fuerza;
varying float vA;
void main() {
  // cada gota tiene su lugar fijo en el mundo: al caminar se pasa entre ellas
  vec2 q = centro.xz + mod(position.xz * ${CAJA.toFixed(1)} - centro.xz, ${CAJA.toFixed(1)}) - ${(CAJA / 2).toFixed(1)};
  float y = fract(position.y - centro.w * (0.85 + 0.3 * fract(position.x * 91.7))) * ${ALTO.toFixed(1)};
  vec3 cae = normalize(vec3(-0.13, -1.0, 0.05)), p = vec3(q.x, y, q.y);
  p.xz += cae.xz * (${ALTO.toFixed(1)} - y);
  float d = distance(ojo, p);
  vec3 costado = normalize(cross(cae, ojo - p));
  p += costado * uv.x * max(0.006, d * 0.0006) - cae * uv.y * (0.35 + 0.45 * fract(position.z * 57.3));
  vA = (1.0 - uv.y) * (0.22 + 0.3 * fuerza) * smoothstep(1.0, 4.0, d);
  gl_Position = viewProjection * vec4(p, 1.0);
}`;
const PUNTO = `
precision highp float;
uniform float luz; varying float vA;
void main() { gl_FragColor = vec4(vec3(0.62, 0.68, 0.78) * luz, vA); }`;
