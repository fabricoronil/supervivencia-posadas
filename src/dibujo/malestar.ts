/**
 * Cómo se ve todo cuando uno está mal: se va el color, se cierran los bordes, se pone borroso y doble. Es una sola
 * pasada sobre la imagen, y sin nada que mostrar no se usa: jugando sano no cuesta nada. Los botones quedan afuera.
 */
import { Constants } from '@babylonjs/core/Engines/constants';
import { Effect } from '@babylonjs/core/Materials/effect';
import { PostProcess } from '@babylonjs/core/PostProcesses/postProcess';
import type { Escena } from './escena';

Effect.ShadersStore['malestarFragmentShader'] = `
precision highp float;
varying vec2 vUV;
uniform sampler2D textureSampler;
uniform vec4 vista;   // gris, tunel, borroso, doble
uniform vec4 capas;   // rojo, oscuro, parpado, verde
uniform vec4 mueve;   // mece x, mece y, latido, ancho sobre alto
void main() {
  vec2 c = vUV - 0.5, uv = vUV + mueve.xy * (1.0 - dot(c, c) * 2.0);
  float r = length(c * vec2(1.25, 1.55));
  vec3 q = texture2D(textureSampler, uv).rgb;
  if (vista.z > 0.01) {
    float t = vista.z * (0.0035 + 0.006 * r); vec2 k = vec2(t, t * mueve.w);
    q += texture2D(textureSampler, uv + k * vec2(1.0, 0.0)).rgb + texture2D(textureSampler, uv - k * vec2(1.0, 0.0)).rgb;
    q += texture2D(textureSampler, uv + k * vec2(0.0, 1.0)).rgb + texture2D(textureSampler, uv - k * vec2(0.0, 1.0)).rgb;
    q += texture2D(textureSampler, uv + k * 0.7).rgb + texture2D(textureSampler, uv - k * 0.7).rgb;
    q += texture2D(textureSampler, uv + k * vec2(0.7, -0.7)).rgb + texture2D(textureSampler, uv - k * vec2(0.7, -0.7)).rgb;
    q /= 9.0;
  }
  if (vista.w > 0.0002) q = mix(q, texture2D(textureSampler, uv + vec2(vista.w, vista.w * 0.4)).rgb, 0.45);
  q = mix(q, vec3(dot(q, vec3(0.3, 0.59, 0.11))) * 0.94, vista.x);
  q = mix(q, q * vec3(0.86, 1.0, 0.66) + vec3(0.02, 0.03, 0.0), capas.w);
  q = mix(q, vec3(0.25, 0.0, 0.0), capas.x * smoothstep(0.42 - 0.08 * mueve.z, 1.0, r) * (0.85 + 0.15 * mueve.z));
  q *= 1.0 - min(1.0, vista.y * 1.5) * smoothstep(0.85 - vista.y * 0.7, 1.2 - vista.y * 0.62, r);
  if (capas.z > 0.01) q *= 1.0 - smoothstep(1.0 - capas.z * 1.15, 1.12 - capas.z * 1.1, abs(c.y) * 2.0);
  gl_FragColor = vec4(q * (1.0 - capas.y), 1.0);
}`;

export interface Estado { gris: number; tunel: number; borroso: number; doble: number; rojo: number; oscuro: number; parpado: number; verde: number; mece: number; latido: number }
export const SANO: Estado = { gris: 0, tunel: 0, borroso: 0, doble: 0, rojo: 0, oscuro: 0, parpado: 0, verde: 0, mece: 0, latido: 0 };

export class Malestar {
  /** Lo que se ve ahora: va de a poco hacia lo que se le pide. */
  readonly es: Estado = { ...SANO };
  private pasada: PostProcess;
  private puesta = false;
  private t = 0;
  constructor(private e: Escena) {
    // se prepara de entrada, así no traba la primera vez que hace falta
    const p = (this.pasada = new PostProcess('malestar', 'malestar', ['vista', 'capas', 'mueve'], null, 1, null, Constants.TEXTURE_BILINEAR_SAMPLINGMODE, e.motor));
    p.onApply = (f) => {
      const q = this.es, m = q.mece * 0.006;
      f.setFloat4('vista', q.gris, q.tunel, q.borroso, q.doble);
      f.setFloat4('capas', q.rojo, q.oscuro, q.parpado, q.verde);
      f.setFloat4('mueve', Math.sin(this.t * 0.9) * m, Math.sin(this.t * 1.3 + 1) * m * 0.7, q.latido, e.motor.getAspectRatio(e.camara));
    };
  }
  llevar(meta: Estado, dt: number, yaMismo = false) {
    this.t += dt;
    let algo = false;
    for (const k of Object.keys(SANO) as (keyof Estado)[]) {
      const rapido = k === 'parpado' || k === 'latido' || yaMismo;
      this.es[k] += (meta[k] - this.es[k]) * (rapido ? 1 : Math.min(1, dt * 1.6));
      if (this.es[k] > (k === 'doble' ? 0.0002 : 0.01) && k !== 'latido' && k !== 'mece') algo = true;
    }
    if (algo === this.puesta) return;
    this.puesta = algo;
    if (algo) this.e.camara.attachPostProcess(this.pasada); else this.e.camara.detachPostProcess(this.pasada);
  }
}
