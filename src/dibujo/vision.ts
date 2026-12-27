import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase';
import { RegisterMaterialPlugin } from '@babylonjs/core/Materials/materialPluginManager';
import type { Material } from '@babylonjs/core/Materials/material';
import type { UniformBuffer } from '@babylonjs/core/Materials/uniformBuffer';

/** Oscurece lo que queda a la espalda del personaje y marca el haz de su linterna. Vale para todo lo que se dibuja. */
export const vision = { x: 0, z: 0, mira: 0, noche: 0, activa: 0, linterna: 0 };

class Vision extends MaterialPluginBase {
  constructor(m: Material) { super(m, 'Vision', 210, {}, true, true); }
  getClassName() { return 'Vision'; }
  getUniforms() {
    return { ubo: [{ name: 'visionOjo', size: 4, type: 'vec4' }, { name: 'visionLuz', size: 4, type: 'vec4' }], fragment: 'uniform vec4 visionOjo; uniform vec4 visionLuz;' };
  }
  bindForSubMesh(u: UniformBuffer) {
    u.updateFloat4('visionOjo', vision.x, vision.z, Math.sin(vision.mira), Math.cos(vision.mira));
    u.updateFloat4('visionLuz', vision.noche, vision.activa, vision.linterna, 0);
  }
  getCustomCode(tipo: string): { [k: string]: string } | null {
    if (tipo !== 'fragment') return null;
    return {
      CUSTOM_FRAGMENT_BEFORE_FRAGCOLOR: `
      if (visionLuz.y > 0.5) {
        vec2 dv = vPositionW.xz - visionOjo.xy; float lejos = length(dv); float frente = dot(dv / max(lejos, 0.001), visionOjo.zw);
        float aLaVista = max(smoothstep(0.0, 0.3, frente), 1.0 - smoothstep(1.3, 2.9, lejos));
        float gris = dot(color.rgb, vec3(0.299, 0.587, 0.114));
        float haz = visionLuz.z * smoothstep(0.82, 0.93, frente) * smoothstep(0.6, 2.2, lejos) * (1.0 - smoothstep(11.0, 21.0, lejos));
        vec3 delante = color.rgb * (1.0 - visionLuz.x * 0.35 * smoothstep(6.0, 15.0, lejos) * (1.0 - haz));
        delante = delante * (1.0 + haz * (0.1 + 0.9 * visionLuz.x)) + vec3(0.04, 0.033, 0.018) * haz * visionLuz.x;
        // de día la espalda apenas se apaga, para que se vea la ciudad; de noche no se ve casi nada
        vec3 atras = mix(mix(vec3(gris), color.rgb, 0.8) * 0.8, vec3(gris) * vec3(0.2, 0.22, 0.27), visionLuz.x);
        color.rgb = mix(atras, delante, aLaVista);
      }`,
    };
  }
}
/** Hay que llamarlo antes de crear los materiales. */
export const prepararVision = () => RegisterMaterialPlugin('Vision', (m) => new Vision(m));
