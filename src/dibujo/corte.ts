import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase';
import type { Material } from '@babylonjs/core/Materials/material';
import type { UniformBuffer } from '@babylonjs/core/Materials/uniformBuffer';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';

import type { MaterialDefines } from '@babylonjs/core/Materials/materialDefines';

/**
 * Lo que queda entre la cámara y el personaje se corta a la altura de una planta, para no perderlo de vista.
 * En los edificios ("solido"), lo que asoma de adentro se pinta oscuro, como una pared cortada.
 */
export const corte = { jugador: new Vector3(), camara: new Vector3(0, 10, 0), radio: 7 };
export class CorteDeVista extends MaterialPluginBase {
  constructor(m: Material, private solido = false) { super(m, 'CorteDeVista', 200, { CORTESOLIDO: false }, true, true); }
  getClassName() { return 'CorteDeVista'; }
  prepareDefines(d: MaterialDefines) { d['CORTESOLIDO'] = this.solido; }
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
      CUSTOM_FRAGMENT_DEFINITIONS: 'float corteAdelante;',
      CUSTOM_FRAGMENT_MAIN_BEGIN: `
      { vec2 haciaCam = normalize(corteCamara.xz - corteJugador.xz + vec2(0.0001)); vec2 dp = vPositionW.xz - corteJugador.xz;
        corteAdelante = dot(dp, haciaCam); float alCostado = abs(dp.x * haciaCam.y - dp.y * haciaCam.x);
        float grano = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715))));
        float tope = 3.1 + max(0.0, corteAdelante - 9.0) * 0.62 + (1.0 - smoothstep(-0.6, 1.6, corteAdelante)) * 60.0;
        #ifndef CORTESOLIDO
          tope += smoothstep(6.0, 9.0, max(alCostado, corteAdelante - 7.0)) * 60.0;   // árboles y postes: solo los que tapan de verdad
        #endif
        if (vPositionW.y > tope + (grano - 0.5) * 0.25) discard;
        // pegado al personaje no puede haber nada encima, ni siquiera a los costados
        vec3 eje = normalize(corteCamara.xyz - corteJugador.xyz), dq = vPositionW - corteJugador.xyz; float a = dot(dq, eje);
        if (a > 0.6 && length(dq - a * eje) < corteJugador.w * mix(0.3, 0.42, grano)) discard; }`,
      CUSTOM_FRAGMENT_BEFORE_FRAGCOLOR: `
      #if defined(CORTESOLIDO) && defined(NORMAL)
        if (dot(vNormalW, corteCamara.xyz - vPositionW) < 0.0) color.rgb *= corteAdelante > -1.0 ? 0.32 : 0.6;
      #endif`,
    };
  }
}
