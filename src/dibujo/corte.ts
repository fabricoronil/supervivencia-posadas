import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase';
import type { Material } from '@babylonjs/core/Materials/material';
import type { UniformBuffer } from '@babylonjs/core/Materials/uniformBuffer';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';

/** Abre un hueco en los edificios y árboles que tapan al personaje, para no perderlo de vista. */
export const corte = { jugador: new Vector3(), camara: new Vector3(0, 10, 0), radio: 7 };
export class CorteDeVista extends MaterialPluginBase {
  constructor(m: Material) { super(m, 'CorteDeVista', 200, {}, true, true); }
  getClassName() { return 'CorteDeVista'; }
  getUniforms() {
    return { ubo: [{ name: 'corteJugador', size: 4, type: 'vec4' }, { name: 'corteCamara', size: 4, type: 'vec4' }], fragment: 'uniform vec4 corteJugador; uniform vec4 corteCamara;' };
  }
  bindForSubMesh(u: UniformBuffer) {
    u.updateFloat4('corteJugador', corte.jugador.x, corte.jugador.y + 1, corte.jugador.z, corte.radio);
    u.updateFloat4('corteCamara', corte.camara.x, corte.camara.y, corte.camara.z, 0);
  }
  getCustomCode(tipo: string): { [k: string]: string } | null {
    if (tipo !== 'fragment') return null;
    return {
      CUSTOM_FRAGMENT_MAIN_BEGIN: `
      { vec3 haciaCam = normalize(corteCamara.xyz - corteJugador.xyz);
        vec3 dp = vPositionW - corteJugador.xyz; float adelante = dot(dp, haciaCam);
        float lejos = length(dp - adelante * haciaCam);
        float grano = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715))));
        if (adelante > 0.6 && lejos < mix(corteJugador.w * 0.72, corteJugador.w, grano)) discard; }`,
    };
  }
}
