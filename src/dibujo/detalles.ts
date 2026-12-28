/**
 * Los detalles que dan vida: viento en hojas y pasto, piso que se moja y hace charcos, tierra colorada
 * salpicada en las paredes, río con reflejo. Todo lo calcula la placa de video sobre los materiales de siempre.
 * Qué recibe cada material sale de su nombre.
 */
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase';
import { RegisterMaterialPlugin } from '@babylonjs/core/Materials/materialPluginManager';
import type { Material } from '@babylonjs/core/Materials/material';
import type { MaterialDefines } from '@babylonjs/core/Materials/materialDefines';
import type { UniformBuffer } from '@babylonjs/core/Materials/uniformBuffer';
import { corte } from './corte';

/** `mojado` y `lluvia` van de 0 a 1; `cielo` y `sol` son colores; `rumbo` es hacia dónde va la luz. */
export const aire = { si: true, t: 0, mojado: 0, lluvia: 0, noche: 0, cielo: [0.6, 0.7, 0.75], sol: [1, 1, 1], rumbo: [0, -1, 0] };

type Clase = 'PISODURO' | 'PISOBLANDO' | 'PARED' | 'HOJAS' | 'MATA' | 'AGUA';
const CLASES: Record<Clase, RegExp> = {
  PISODURO: /^(asfalto|hormigon|adoquin|cemento|vainilla|vereda pegada|pintura)$/,
  PISOBLANDO: /^(tierra|calle de tierra|polvo|pasto|yuyos|gastado|arena)$/,
  PARED: /^(revoque|ladrillo|paseos|monumento.*|piedra)$/,
  HOJAS: /^(copa.*|palma)$/,
  MATA: /^matas$/,
  AGUA: /^agua$/,
};
const TODAS = Object.keys(CLASES) as Clase[];
const puestos = new Set<Detalles>();

class Detalles extends MaterialPluginBase {
  constructor(m: Material, private clase: Clase) {
    super(m, 'Detalles', 205, { DETALLES: false, ...Object.fromEntries(TODAS.map((c) => [`DET_${c}`, false])) }, true, true);
    puestos.add(this);
    m.onDisposeObservable.add(() => puestos.delete(this));
  }
  getClassName() { return 'Detalles'; }
  prepareDefines(d: MaterialDefines) {
    d['DETALLES'] = aire.si;
    for (const c of TODAS) d[`DET_${c}`] = aire.si && c === this.clase;
  }
  rehacer() { this.markAllDefinesAsDirty(); }
  getUniforms() {
    const n = ['detA', 'detB', 'detCielo', 'detSol', 'detRumbo'], u = n.map((q) => `uniform vec4 ${q};`).join(' ');
    return { ubo: n.map((name) => ({ name, size: 4, type: 'vec4' })), vertex: u, fragment: u };
  }
  bindForSubMesh(u: UniformBuffer) {
    if (!aire.si) return;
    u.updateFloat4('detA', aire.t, aire.mojado, aire.lluvia, aire.noche);
    u.updateFloat4('detB', corte.jugador.x, corte.jugador.z, 0, 0);
    u.updateFloat4('detCielo', aire.cielo[0], aire.cielo[1], aire.cielo[2], 0);
    u.updateFloat4('detSol', aire.sol[0], aire.sol[1], aire.sol[2], 0);
    u.updateFloat4('detRumbo', aire.rumbo[0], aire.rumbo[1], aire.rumbo[2], 0);
  }
  getCustomCode(tipo: string): { [k: string]: string } | null {
    if (tipo === 'vertex') return {
      CUSTOM_VERTEX_DEFINITIONS: `
      #ifdef DET_HOJAS
        varying vec2 vTono;
      #endif`,
      CUSTOM_VERTEX_UPDATE_WORLDPOS: `
      #if defined(DET_HOJAS)
      { // cada árbol se mueve a su ritmo y tiene su propio verde
        vec2 pie = finalWorld[3].xz; float suyo = fract(sin(dot(floor(pie * 4.0), vec2(12.98, 78.23))) * 43758.5);
        vTono = vec2(suyo, clamp((positionUpdated.y - 3.4) / 3.2, 0.0, 1.0));
        float fuerza = 0.035 + 0.06 * detA.z, alto = max(0.0, worldPos.y - 2.5) * 0.35;
        float racha = sin(detA.x * 0.9 + suyo * 6.28) * 0.6 + 0.6;
        worldPos.x += (sin(detA.x * 1.6 + suyo * 6.28) * alto + sin(detA.x * 5.0 + worldPos.y * 3.0 + worldPos.z * 2.0) * 0.45) * fuerza * racha;
        worldPos.z += (cos(detA.x * 1.3 + suyo * 9.0) * alto + sin(detA.x * 4.3 + worldPos.x * 2.6) * 0.45) * fuerza * racha;
        worldPos.y += sin(detA.x * 4.1 + worldPos.x * 3.0) * fuerza * 0.3 * racha;
      }
      #elif defined(DET_MATA)
      { float h = positionUpdated.y; vec2 pie = finalWorld[3].xz;
        float ola = sin(detA.x * 1.8 + pie.x * 0.45 + pie.y * 0.3) + 0.4 * sin(detA.x * 4.6 + pie.x * 1.7);
        worldPos.x += ola * h * (0.13 + 0.16 * detA.z); worldPos.z += ola * h * 0.07;
        // se abre al pasar caminando
        vec2 q = pie - detB.xy; float d = length(q); float aplasta = (1.0 - smoothstep(0.25, 0.95, d)) * h;
        worldPos.xz += q / max(d, 0.05) * aplasta * 0.9; worldPos.y -= aplasta * 0.55;
      }
      #endif`,
    };
    return {
      CUSTOM_FRAGMENT_DEFINITIONS: `
      #ifdef DETALLES
        float detAzar(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        float detRuido(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(detAzar(i), detAzar(i + vec2(1.0, 0.0)), f.x), mix(detAzar(i + vec2(0.0, 1.0)), detAzar(i + vec2(1.0, 1.0)), f.x), f.y); }
        float detCharco = 0.0;
        // solo la sombra del sol: el promedio cuenta también las demás luces, que no hacen sombra
        #define detSombra() clamp((aggShadow - 1.0) * numLights + 1.0, 0.0, 1.0)
      #endif
      #ifdef DET_HOJAS
        varying vec2 vTono;
      #endif`,
      CUSTOM_FRAGMENT_UPDATE_DIFFUSE: `
      #if defined(DET_PISODURO) || defined(DET_PISOBLANDO)
      { vec2 q = vPositionW.xz; float grande = detRuido(q * 0.13), medio = detRuido(q * 0.7 + 7.0);
        #ifdef DET_PISODURO
          // manchas viejas, tierra que trajo la lluvia
          baseColor.rgb *= 0.86 + 0.26 * grande;
          float mugre = smoothstep(0.56, 0.86, medio * 0.6 + detRuido(q * 2.9) * 0.4);
          baseColor.rgb = mix(baseColor.rgb, baseColor.rgb * vec3(0.72, 0.6, 0.52), mugre * 0.55);
        #else
          baseColor.rgb *= 0.9 + 0.2 * medio;
        #endif
        if (detA.y > 0.01) {
          float hondo = grande * 0.55 + medio * 0.45;
          #ifdef DET_PISODURO
            detCharco = smoothstep(0.66 - 0.2 * detA.y, 0.74 - 0.18 * detA.y, hondo) * detA.y;
          #else
            detCharco = smoothstep(0.7 - 0.12 * detA.y, 0.8 - 0.12 * detA.y, hondo) * detA.y * 0.7;
          #endif
          baseColor.rgb *= 1.0 - 0.32 * detA.y - 0.22 * detCharco;
          normalW = normalize(mix(normalW, vec3(0.0, 1.0, 0.0), detCharco));
        }
      }
      #elif defined(DET_PARED)
      { // la tierra colorada salpica abajo y el agua deja chorreaduras
        float s = abs(normalW.y) < 0.5 ? dot(vPositionW.xz, normalize(vec2(-normalW.z, normalW.x) + 1e-4)) : vPositionW.x;
        float r1 = detRuido(vec2(s * 1.7, vPositionW.y * 2.1)), r2 = detRuido(vec2(s * 3.1, vPositionW.y * 0.22)), r3 = detRuido(vec2(s, vPositionW.y) * 0.45);
        baseColor.rgb *= 0.9 + 0.2 * r3;
        if (abs(normalW.y) < 0.5) {
          float abajo = 1.0 - smoothstep(0.05, 0.35 + 0.95 * r1, vPositionW.y);
          baseColor.rgb = mix(baseColor.rgb, baseColor.rgb * vec3(0.82, 0.5, 0.36), abajo * 0.7);
          baseColor.rgb *= 1.0 - 0.2 * smoothstep(0.55, 0.9, r2);
        }
        baseColor.rgb *= 1.0 - 0.16 * detA.y;
      }
      #elif defined(DET_HOJAS)
        baseColor.rgb *= mix(vec3(0.86, 0.96, 0.8), vec3(1.16, 1.06, 0.9), vTono.x) * (0.72 + 0.4 * vTono.y);
      #endif`,
      CUSTOM_FRAGMENT_BEFORE_FOG: `
      #if defined(DET_PISODURO) || defined(DET_PISOBLANDO)
      if (detCharco > 0.01) {
        vec3 n = vec3(0.0, 1.0, 0.0);
        if (detA.z > 0.02 && length(vPositionW.xz - detB.xy) < 16.0) { // gotas que caen: anillos que se abren. De lejos no se distinguen
          vec2 celda = floor(vPositionW.xz * 2.6), donde = fract(vPositionW.xz * 2.6) - 0.5; float cual = detAzar(celda), fase = fract(detA.x * 1.3 + cual * 7.0);
          vec2 q = donde - (vec2(cual, fract(cual * 17.0)) - 0.5) * 0.5; float d = length(q);
          float anillo = sin((d - fase * 0.5) * 42.0) * smoothstep(0.09, 0.0, abs(d - fase * 0.45)) * (1.0 - fase) * detA.z;
          n.xz += q / max(d, 0.01) * anillo * 0.5; n = normalize(n);
        }
        float f = 0.06 + 0.75 * pow(1.0 - max(dot(viewDirectionW, n), 0.0), 3.0);
        vec3 rebota = reflect(detRumbo.xyz, n); float punto = pow(max(dot(rebota, viewDirectionW), 0.0), 90.0);
        color.rgb = mix(color.rgb, detCielo.rgb, f * detCharco) + detSol.rgb * punto * detCharco * (0.2 + 0.8 * detSombra());
      }
      #elif defined(DET_AGUA)
      { float t = detA.x; vec2 q = vPositionW.xz;
        vec2 ola = vec2(detRuido(q * 0.55 + vec2(t * 0.35, t * 0.2)) - detRuido(q * 0.55 + vec2(t * 0.35 + 0.7, t * 0.2)), detRuido(q * 0.5 - vec2(t * 0.22, -t * 0.3)) - detRuido(q * 0.5 - vec2(t * 0.22, -t * 0.3 - 0.7)));
        vec3 n = normalize(vec3(ola.x * 0.35 + normalW.x * 0.5, 1.0, ola.y * 0.35 + normalW.z * 0.5));
        float f = 0.08 + 0.92 * pow(1.0 - max(dot(viewDirectionW, n), 0.0), 3.5);
        // el Paraná: marrón verdoso, con el cielo encima
        vec3 hondo = mix(vec3(0.21, 0.2, 0.15), vec3(0.3, 0.24, 0.16), detRuido(q * 0.05 + t * 0.01)) * (detCielo.rgb * 0.8 + 0.25 * detSol.rgb);
        vec3 rebota = reflect(detRumbo.xyz, n); float punto = pow(max(dot(rebota, viewDirectionW), 0.0), 60.0);
        color.rgb = mix(hondo, detCielo.rgb * 1.08, clamp(f, 0.0, 0.85)) + detSol.rgb * punto * 0.9 + (color.rgb * 0.25);
      }
      #elif defined(DET_HOJAS)
        // a contraluz las hojas dejan pasar el sol
        color.rgb += baseColor.rgb * detSol.rgb * pow(max(dot(detRumbo.xyz, viewDirectionW), 0.0), 2.0) * vTono.y * 0.35 * detSombra();
      #endif`,
    };
  }
}

/** Hay que llamarlo antes de crear los materiales. */
export function prepararDetalles(si: boolean) {
  aire.si = si;
  RegisterMaterialPlugin('Detalles', (m) => {
    const clase = TODAS.find((c) => CLASES[c].test(m.name));
    return clase ? new Detalles(m, clase) : null;
  });
}
/** Prende o apaga los detalles con el juego andando. */
export function ponerDetalles(si: boolean) {
  if (aire.si === si) return;
  aire.si = si;
  for (const p of puestos) p.rehacer();
}
