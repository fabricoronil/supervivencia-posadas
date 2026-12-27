import '@babylonjs/core/Engines/Extensions/engine.rawTexture';
import { Constants } from '@babylonjs/core/Engines/constants';
import type { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine';
import type { Material } from '@babylonjs/core/Materials/material';
import type { MaterialDefines } from '@babylonjs/core/Materials/materialDefines';
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import type { UniformBuffer } from '@babylonjs/core/Materials/uniformBuffer';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { SubMesh } from '@babylonjs/core/Meshes/subMesh';
import type { Scene } from '@babylonjs/core/scene';

/**
 * Para no perder de vista la calle, el edificio que la tapa baja ENTERO a planta baja, con su propio techo. El que
 * tapa justo al personaje baja hasta la cintura.
 * Nunca se corta uno por la mitad. Los árboles que tapan se vuelven casi transparentes, también enteros.
 */
export const PLANTA = 4.1;   // hasta dónde baja un edificio: la planta baja con sus carteles
const CINTURA = 1.1;
export const corte = { jugador: new Vector3(), camara: new Vector3(0, 10, 0), radio: 7, ancho: 0.5 };

const LADO = 128;
class Alturas {
  private datos = new Float32Array(LADO * LADO * 4);
  private lista: { id: number; alto: number; x: number; z: number; r: number; p: number[]; q: number[]; techo: number; meta: number; tope: number; desde: number; t: number }[] = [];
  private textura: RawTexture | null = null; private espera = 0;
  constructor() { for (let i = 3; i < this.datos.length; i += 4) this.datos[i] = 1; }
  /** Anota un edificio. El número 0 queda para lo que no baja nunca. */
  sumar(p: number[], alto: number, techo = 1.5) {
    const id = this.lista.length + 1, q: number[] = []; let x = 0, z = 0, r = 0;
    for (let i = 0; i < p.length; i += 2) { const dx = p[(i + 2) % p.length] - p[i], dz = p[(i + 3) % p.length] - p[i + 1], n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 3)); for (let k = 0; k < n; k++) q.push(p[i] + (dx * k) / n, p[i + 1] + (dz * k) / n); x += p[i]; z += p[i + 1]; }
    x /= p.length / 2; z /= p.length / 2; for (let i = 0; i < q.length; i += 2) r = Math.max(r, Math.hypot(q[i] - x, q[i + 1] - z));
    this.lista.push({ id, alto, x, z, r, p, q, techo, meta: alto, tope: alto, desde: alto, t: 1 }); this.datos[id * 4] = this.datos[id * 4 + 1] = alto; return id;
  }
  /** ¿Este edificio queda entre la cámara y lo que hay que ver? */
  private tapa(e: Alturas['lista'][number]) {
    const { jugador: j, camara: c } = corte, D = Math.hypot(c.x - j.x, c.z - j.z) || 1, ux = (c.x - j.x) / D, uz = (c.z - j.z) / D, baja = Math.max(0.2, c.y - PLANTA), m = e.meta < e.alto ? 1 : 0;   // m: margen, para que no suba y baje a cada paso
    for (let i = 0; i < e.q.length; i += 2) {
      const dx = e.q[i] - j.x, dz = e.q[i + 1] - j.z, s = dx * ux + dz * uz, l = Math.abs(dx * uz - dz * ux);
      if (s < 1.2 - m || s > D + 8 + m || (l > 5 + m && s < 4 - m)) continue;
      if (l < Math.hypot(Math.max(0, D - s), baja) * corte.ancho + 1.5 + m) return true;
    }
    return false;
  }
  /** ¿Cruza la línea que va de la cámara al cuerpo del personaje? */
  private esconde(e: Alturas['lista'][number]) {
    const { jugador: j, camara: c } = corte, D = Math.hypot(c.x - j.x, c.z - j.z) || 1, ux = (c.x - j.x) / D, uz = (c.z - j.z) / D, m = e.meta <= CINTURA ? 0.6 : 0, largo = Math.min(D, ((Math.min(e.alto, PLANTA) + e.techo) * D) / Math.max(0.5, c.y)) + m;
    for (const o of [-0.8 - m, 0, 0.8 + m]) {
      const ax = j.x - uz * o, az = j.z + ux * o, bx = ux * largo, bz = uz * largo;
      for (let i = 0; i < e.p.length; i += 2) { const px = e.p[i], pz = e.p[i + 1], ex = e.p[(i + 2) % e.p.length] - px, ez = e.p[(i + 3) % e.p.length] - pz, d = bx * ez - bz * ex; if (Math.abs(d) < 1e-6) continue; const t = ((px - ax) * ez - (pz - az) * ex) / d, s = ((px - ax) * bz - (pz - az) * bx) / d; if (t > 0 && t < 1 && s >= 0 && s <= 1) return true; }
    }
    return false;
  }
  avanzar(dt: number) {
    const { jugador: j } = corte; if ((this.espera -= dt) < 0) { this.espera = 0.08; for (const e of this.lista) { const cerca = Math.hypot(e.x - j.x, e.z - j.z) - e.r < 50, meta = !cerca ? e.alto : this.esconde(e) ? CINTURA : e.alto > PLANTA + 0.1 && this.tapa(e) ? PLANTA : e.alto; if (meta !== e.meta) { e.meta = meta; e.desde = e.tope; e.t = 0; } } }
    let cambio = false;
    for (const e of this.lista) { if (e.t >= 1) continue; e.t = Math.min(1, e.t + dt * 4.5); e.tope = e.desde + (e.meta - e.desde) * e.t * e.t * (3 - 2 * e.t); this.datos[e.id * 4] = e.tope; cambio = true; }
    if (cambio) this.textura?.update(this.datos);
  }
  dar(escena: Scene) { return (this.textura ??= new RawTexture(this.datos, LADO, LADO, Constants.TEXTUREFORMAT_RGBA, escena, false, false, Constants.TEXTURE_NEAREST_SAMPLINGMODE, Constants.TEXTURETYPE_FLOAT)); }
}
export const alturas = new Alturas();

/**
 * Cada punto de un edificio lleva un número, "corteDato" = edificio × 4 + cómo se comporta al bajar:
 * 0 se corta a la altura de planta baja (paredes) · 1 baja con el techo · 2 desaparece (ventanas y balcones de arriba)
 */
export class CorteDeVista extends MaterialPluginBase {
  constructor(m: Material, private modo: 'edificio' | 'arbol' | 'suelto' = 'suelto') { super(m, 'CorteDeVista', 200, { CORTEEDIFICIO: false, CORTEARBOL: false }, true, true); }
  getClassName() { return 'CorteDeVista'; }
  prepareDefines(d: MaterialDefines) { d['CORTEEDIFICIO'] = this.modo === 'edificio'; d['CORTEARBOL'] = this.modo === 'arbol'; }
  getAttributes(a: string[]) { if (this.modo === 'edificio') a.push('corteDato'); }
  getSamplers(s: string[]) { if (this.modo === 'edificio') s.push('corteAlturas'); }
  getUniforms() {
    const u = 'uniform vec4 corteJugador; uniform vec4 corteCamara;';
    return { ubo: [{ name: 'corteJugador', size: 4, type: 'vec4' }, { name: 'corteCamara', size: 4, type: 'vec4' }], vertex: u, fragment: u };
  }
  bindForSubMesh(u: UniformBuffer, escena: Scene, _m: AbstractEngine, s: SubMesh) {
    u.updateFloat4('corteJugador', corte.jugador.x, corte.jugador.y + 1, corte.jugador.z, corte.radio);
    u.updateFloat4('corteCamara', corte.camara.x, corte.camara.y, corte.camara.z, 0);
    if (this.modo === 'edificio') s.effect?.setTexture('corteAlturas', alturas.dar(escena));
  }
  getCustomCode(tipo: string): { [k: string]: string } | null {
    if (tipo === 'vertex') return {
      CUSTOM_VERTEX_DEFINITIONS: `
      #ifdef CORTEEDIFICIO
        attribute float corteDato; uniform highp sampler2D corteAlturas; varying vec3 vCorte;
      #endif
      #ifdef CORTEARBOL
        varying float vTapa;
      #endif`,
      // se mueve al final, después de calcular la sombra: el techo que baja sigue iluminado como arriba
      CUSTOM_VERTEX_MAIN_END: `
      #ifdef CORTEEDIFICIO
        { int id = int(corteDato + 0.5) / 4; float clase = corteDato - float(id * 4); if (clase > 1.5) clase = 1.6; vec4 q = texelFetch(corteAlturas, ivec2(id % ${LADO}, id / ${LADO}), 0);
          float falta = id == 0 ? 0.0 : q.y - q.x;   // cuánto bajó
          vCorte = vec3(falta, clase > 1.5 && q.x < ${(PLANTA + 0.05).toFixed(2)} ? 2.0 : clase, vPositionW.y - q.x);
          if (clase > 0.5 && clase < 1.5) {   // si baja hasta la cintura, el techo a dos aguas también se aplasta
            float pico = max(0.0, vPositionW.y - q.y), k = clamp((q.x - 0.8) / (min(q.y, ${PLANTA.toFixed(2)}) - 0.8), 0.08, 1.0); vPositionW.y -= falta + (id == 0 ? 0.0 : pico * (1.0 - k)); gl_Position = viewProjection * vec4(vPositionW, 1.0); } }
      #endif
      #ifdef CORTEARBOL
        { vec2 h = corteCamara.xz - corteJugador.xz; float D = max(length(h), 0.01); h /= D; vec2 d = finalWorld[3].xz - corteJugador.xz; float s = dot(d, h), l = abs(d.x * h.y - d.y * h.x);
          float copa = 2.9 * length(finalWorld[0].xyz), largo = copa * 2.3 * D / max(corteCamara.y - 1.0, 1.0) + copa;
          vTapa = smoothstep(-1.0, 0.5, s) * (1.0 - smoothstep(largo, largo + 2.0, s)) * (1.0 - smoothstep(copa, copa + 1.5, l)); }
      #endif`,
    };
    return {
      CUSTOM_FRAGMENT_DEFINITIONS: `
      #ifdef CORTEEDIFICIO
        varying vec3 vCorte;
      #endif
      #ifdef CORTEARBOL
        varying float vTapa;
      #endif`,
      CUSTOM_FRAGMENT_MAIN_BEGIN: `
      { float grano = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715))));
        #ifdef CORTEEDIFICIO
          if (vCorte.x > 0.001 && (vCorte.y > 1.7 || (vCorte.y < 0.5 || vCorte.y > 1.2) && vCorte.z > 0.0)) discard;
        #endif
        #ifdef CORTEARBOL
          if (grano < vTapa * 0.8) discard;
        #else
          // toldos, postes y cables que pasan justo por delante del personaje se abren apenas
          vec3 eje = normalize(corteCamara.xyz - corteJugador.xyz), dq = vPositionW - corteJugador.xyz; float a = dot(dq, eje);
          #ifdef CORTEEDIFICIO
            if (vCorte.x > 0.001) a = 0.0;   // si ya bajó, no hace falta
          #endif
          if (a > 0.6 && grano > smoothstep(0.7, 1.3, length(dq - a * eje))) discard;
        #endif
      }`,
      CUSTOM_FRAGMENT_BEFORE_FRAGCOLOR: `
      #if defined(CORTEEDIFICIO) && defined(NORMAL)
        if (dot(vNormalW, corteCamara.xyz - vPositionW) < 0.0) color.rgb *= 0.5;
      #endif`,
    };
  }
}
