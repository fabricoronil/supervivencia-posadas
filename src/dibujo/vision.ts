import '@babylonjs/core/Engines/Extensions/engine.rawTexture';
import { Constants } from '@babylonjs/core/Engines/constants';
import type { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine';
import type { MaterialDefines } from '@babylonjs/core/Materials/materialDefines';
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase';
import { RegisterMaterialPlugin } from '@babylonjs/core/Materials/materialPluginManager';
import type { Material } from '@babylonjs/core/Materials/material';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import type { UniformBuffer } from '@babylonjs/core/Materials/uniformBuffer';
import type { SubMesh } from '@babylonjs/core/Meshes/subMesh';
import type { Scene } from '@babylonjs/core/scene';
import { RUMBOS } from '../reglas/campo';

/**
 * Deja en penumbra lo que el personaje no ve: lo que está detrás de una pared y lo que queda a su espalda. También marca
 * el haz de su linterna. Vale para todo lo que se dibuja.
 */
export const vision = { x: 0, z: 0, mira: 0, noche: 0, activa: 0, linterna: 0, adentro: 0, /** a qué altura está el piso donde está parado */ piso: 0 };

/** Hasta dónde se ve en cada rumbo (ver reglas/campo.ts), para que lo lea la placa de video. */
const datos = new Float32Array(RUMBOS * 4);
let textura: RawTexture | null = null;
export function ponerCampo(rayos: Float32Array) {
  for (let i = 0; i < RUMBOS; i++) datos[i * 4] = rayos[i];
  textura?.update(datos);
}
const dar = (e: Scene) => (textura ??= new RawTexture(datos, RUMBOS, 1, Constants.TEXTUREFORMAT_RGBA, e, false, false, Constants.TEXTURE_NEAREST_SAMPLINGMODE, Constants.TEXTURETYPE_FLOAT));

/** Lo de adentro de las casas: de una habitación que no se ve se distinguen las paredes, pero no qué hay. */
const ADENTRO = /^(muro de adentro|mueble|piso de|puerta de adentro)/, COSAS = /^mueble/, PISOS = /^piso de/;

class Vision extends MaterialPluginBase {
  private adentro: boolean; private cosas: boolean; private pisos: boolean;
  constructor(m: Material) {
    super(m, 'Vision', 210, { VISIONADENTRO: false, VISIONCOSAS: false, VISIONPISO: false }, true, true);
    this.adentro = ADENTRO.test(m.name); this.cosas = COSAS.test(m.name); this.pisos = PISOS.test(m.name);
  }
  getClassName() { return 'Vision'; }
  prepareDefines(d: MaterialDefines) { d['VISIONADENTRO'] = this.adentro; d['VISIONCOSAS'] = this.cosas; d['VISIONPISO'] = this.pisos; }
  getSamplers(s: string[]) { s.push('visionCampo'); }
  getUniforms() {
    return { ubo: [{ name: 'visionOjo', size: 4, type: 'vec4' }, { name: 'visionLuz', size: 4, type: 'vec4' }, { name: 'visionPiso', size: 4, type: 'vec4' }], fragment: 'uniform vec4 visionOjo; uniform vec4 visionLuz; uniform vec4 visionPiso;' };
  }
  bindForSubMesh(u: UniformBuffer, escena: Scene, _m: AbstractEngine, s: SubMesh) {
    s.effect?.setTexture('visionCampo', dar(escena));
    u.updateFloat4('visionOjo', vision.x, vision.z, Math.sin(vision.mira), Math.cos(vision.mira));
    u.updateFloat4('visionLuz', vision.noche, vision.activa, vision.linterna, vision.adentro);
    u.updateFloat4('visionPiso', vision.piso, 0, 0, 0);
  }
  getCustomCode(tipo: string): { [k: string]: string } | null {
    if (tipo !== 'fragment') return null;
    return {
      CUSTOM_FRAGMENT_DEFINITIONS: `
      uniform highp sampler2D visionCampo;
      // 1 si en ese rumbo la vista llega hasta "lejos"
      float visionLlega(float rumbo, float lejos) {
        float f = fract(rumbo + 1.0) * ${RUMBOS}.0; int i = int(f);
        float inversa = mix(texelFetch(visionCampo, ivec2(i % ${RUMBOS}, 0), 0).r, texelFetch(visionCampo, ivec2((i + 1) % ${RUMBOS}, 0), 0).r, fract(f));
        return 1.0 - smoothstep(1.0, 1.0 + 0.12 / max(lejos, 0.5), lejos * inversa);
      }`,
      CUSTOM_FRAGMENT_BEFORE_FRAGCOLOR: `
      #if defined(VISIONADENTRO) && defined(NORMAL)
        // adentro no pega el sol: una luz pareja, que apenas distingue una pared de otra
        color.rgb *= vec3(1.36, 1.26, 1.12) * (0.88 + 0.16 * dot(normalize(vNormalW), vec3(0.57, 0.57, -0.59)));
      #endif
      if (visionLuz.y > 0.5) {
        vec2 dv = vPositionW.xz - visionOjo.xy; float lejos = length(dv); vec2 haciaAlla = dv / max(lejos, 0.001); float frente = dot(haciaAlla, visionOjo.zw);
        // el margen deja a la vista la cara de la pared que se mira; la cara de atrás no
        #ifdef VISIONADENTRO
          float margen = 0.18;
        #else
          float margen = 0.4;
        #endif
        #ifdef NORMAL
          if (abs(vNormalW.y) < 0.5 && dot(vNormalW.xz, haciaAlla) > 0.05) margen = 0.02;
          if (vNormalW.y > 0.5 && vPositionW.y < 0.4 + visionPiso.x) margen = 0.0;   // el piso termina en la pared
        #endif
        float rumbo = atan(dv.x, dv.y) / 6.2831853, alLado = 0.0008 + 0.012 / max(lejos, 1.0), hasta = max(0.0, lejos - margen);
        float libre = (visionLlega(rumbo, hasta) * 2.0 + visionLlega(rumbo - alLado, hasta) + visionLlega(rumbo + alLado, hasta)) * 0.25;
        #ifndef VISIONADENTRO
          libre *= 1.0 - visionLuz.w * smoothstep(2.5, 2.7, vPositionW.y - visionPiso.x);   // desde adentro no se ve por arriba del techo
        #endif
        libre = max(libre, 1.0 - smoothstep(0.35, 0.6, lejos));   // el propio personaje, siempre
        float adelante = max(smoothstep(0.0, 0.3, frente), 1.0 - smoothstep(1.3, 2.9, lejos));
        float gris = dot(color.rgb, vec3(0.299, 0.587, 0.114));
        float haz = libre * visionLuz.z * smoothstep(0.82, 0.93, frente) * smoothstep(0.6, 2.2, lejos) * (1.0 - smoothstep(11.0, 21.0, lejos));
        vec3 delante = color.rgb * (1.0 - visionLuz.x * 0.35 * smoothstep(6.0, 15.0, lejos) * (1.0 - haz));
        #ifdef VISIONADENTRO
          delante *= 1.0 + haz * 0.25 * visionLuz.x;
          float fuerte = max(delante.r, max(delante.g, delante.b)); float codo = mix(0.35, 0.2, visionLuz.x), pasa = max(0.0, fuerte - codo); delante *= (min(fuerte, codo) + pasa / (1.0 + pasa / codo)) / max(fuerte, 0.001);   // que la linterna no queme la pared
        #else
          delante = delante * (1.0 + haz * (0.1 + 0.9 * visionLuz.x)) + vec3(0.04, 0.033, 0.018) * haz * visionLuz.x;
        #endif
        // a la espalda se sabe qué hay, pero apagado; de noche no se ve casi nada
        vec3 atras = mix(mix(vec3(gris), color.rgb, 0.7) * 0.62, vec3(gris) * vec3(0.2, 0.22, 0.27), visionLuz.x);
        // detrás de una pared: penumbra en la calle, casi negro en una habitación. Los techos y las copas se apagan menos
        #ifdef VISIONADENTRO
          vec3 tapado = vec3(gris) * mix(vec3(0.1, 0.105, 0.12), vec3(0.035, 0.04, 0.055), visionLuz.x);
          #if defined(VISIONCOSAS)
            if (libre < 0.01) discard;   // los muebles que no se ven, no están
          #endif
          #if defined(VISIONCOSAS) || defined(VISIONPISO)
            tapado = mix(vec3(0.014, 0.015, 0.018), vec3(0.003, 0.0035, 0.005), visionLuz.x);
          #endif
        #else
          float alto = smoothstep(2.4, 3.8, vPositionW.y);
          vec3 tapado = mix(mix(vec3(gris), color.rgb, 0.45 + 0.35 * alto) * vec3(0.9, 0.95, 1.05) * mix(0.36, 0.66, alto), vec3(gris) * vec3(0.12, 0.135, 0.17) * (1.0 + 0.5 * alto), visionLuz.x);
        #endif
        color.rgb = mix(tapado, mix(atras, delante, adelante), libre);
      }`,
    };
  }
}
/** Hay que llamarlo antes de crear los materiales. */
export const prepararVision = () => RegisterMaterialPlugin('Vision', (m) => new Vision(m));
