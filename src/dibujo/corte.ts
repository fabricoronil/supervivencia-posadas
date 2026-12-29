import '@babylonjs/core/Engines/Extensions/engine.rawTexture';
import { ANTEPECHO, DINTEL } from '../reglas/aberturas';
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
 * tapa justo al personaje se corta a la cintura, como en un plano: se va el techo y quedan las paredes con su espesor
 * y el piso (la "sección", que solo existe mientras está cortado).
 * Nunca se corta uno por la mitad. Los árboles que tapan se vuelven casi transparentes, también enteros.
 */
export const PLANTA = 4.1;   // hasta dónde baja un edificio: la planta baja con sus carteles
export const CINTURA = 1.1;
/** `piso`: a qué altura está el piso que se está mirando (más de 0 en un segundo piso). */
export const corte = { jugador: new Vector3(), camara: new Vector3(0, 10, 0), radio: 7, ancho: 0.5, piso: 0 };

/**
 * La casa en la que está el personaje se abre: desaparece el techo, las paredes que dan a la cámara bajan y las de atrás
 * quedan enteras. "id" es su número en las alturas y "abierto" va de 0 a 1. "vanos" son las puertas de calle más
 * cercanas (x, z y rumbo de la pared): ahí el frente tiene un agujero de verdad.
 */
/** Las ventanas más cercanas también son agujeros: el largo del rumbo es la mitad de su ancho. */
export const VENTANAS = 8;
export const VANOS = 6, BAJA = 1, ALTA = 2.6;
export const casa = { cx: 0, cz: 0, ux: 1, uz: 0, largo: 0, ancho: 0, id: 0, abierto: 0, vanos: Array.from({ length: VANOS }, () => [1e6, 1e6, 1, 0]), ventanas: Array.from({ length: VENTANAS }, () => [1e6, 1e6, 1, 0]) };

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
  /** El número de un edificio según su contorno, y a qué altura está ahora (Infinity: entero). */
  de(p: number[]) { return this.lista.find((e) => e.p === p)?.id ?? 0; }
  tope(id: number) { const e = this.lista[id - 1]; return !e || e.tope >= e.alto ? Infinity : e.tope; }
  /** ¿Está cortado a la cintura (o casi)? */
  cortado(id: number) { return this.tope(id) < CINTURA + 0.4; }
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
    const { jugador: j, camara: c } = corte, D = Math.hypot(c.x - j.x, c.z - j.z) || 1, ux = (c.x - j.x) / D, uz = (c.z - j.z) / D, m = e.meta <= CINTURA ? 0.6 : 0, largo = Math.min(D, (Math.max(0, Math.min(e.alto, PLANTA) + e.techo - corte.piso) * D) / Math.max(0.5, c.y - corte.piso)) + m;
    for (const o of casa.abierto > 0.5 ? [-5.5 - m, -3, -0.8, 0.8, 3, 5.5 + m] : [-0.8 - m, 0, 0.8 + m]) {   // adentro hay que ver la casa entera, no solo al personaje
      const ax = j.x - uz * o, az = j.z + ux * o, bx = ux * largo, bz = uz * largo;
      for (let i = 0; i < e.p.length; i += 2) { const px = e.p[i], pz = e.p[i + 1], ex = e.p[(i + 2) % e.p.length] - px, ez = e.p[(i + 3) % e.p.length] - pz, d = bx * ez - bz * ex; if (Math.abs(d) < 1e-6) continue; const t = ((px - ax) * ez - (pz - az) * ex) / d, s = ((px - ax) * bz - (pz - az) * bx) / d; if (t > 0 && t < 1 && s >= 0 && s <= 1) return true; }
    }
    return false;
  }
  avanzar(dt: number) {
    const { jugador: j } = corte; if ((this.espera -= dt) < 0) { this.espera = 0.08; for (const e of this.lista) { const cerca = Math.hypot(e.x - j.x, e.z - j.z) - e.r < 50, meta = !cerca || (e.id === casa.id && casa.abierto > 0) ? e.alto : this.esconde(e) ? CINTURA : e.alto > PLANTA + 0.1 && this.tapa(e) ? PLANTA : e.alto; if (meta !== e.meta) { e.meta = meta; e.desde = e.tope; e.t = 0; } } }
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
 * 3 es la sección: solo se ve con el edificio cortado a la cintura
 */
export class CorteDeVista extends MaterialPluginBase {
  constructor(m: Material, private modo: 'edificio' | 'arbol' | 'suelto' = 'suelto') { super(m, 'CorteDeVista', 200, { CORTEEDIFICIO: false, CORTEARBOL: false }, true, true); }
  getClassName() { return 'CorteDeVista'; }
  prepareDefines(d: MaterialDefines) { d['CORTEEDIFICIO'] = this.modo === 'edificio'; d['CORTEARBOL'] = this.modo === 'arbol'; }
  getAttributes(a: string[]) { if (this.modo === 'edificio') a.push('corteDato'); }
  getSamplers(s: string[]) { if (this.modo === 'edificio') s.push('corteAlturas'); }
  getUniforms() {
    const n = ['corteJugador', 'corteCamara'];
    if (this.modo === 'edificio') n.push('corteCasa', 'corteMedidas', ...casa.vanos.map((_, i) => `corteVano${i}`), ...casa.ventanas.map((_, i) => `corteVentana${i}`));
    const u = n.map((q) => `uniform vec4 ${q};`).join(' ');
    return { ubo: n.map((name) => ({ name, size: 4, type: 'vec4' })), vertex: u, fragment: u };
  }
  bindForSubMesh(u: UniformBuffer, escena: Scene, _m: AbstractEngine, s: SubMesh) {
    u.updateFloat4('corteJugador', corte.jugador.x, corte.jugador.y + 1, corte.jugador.z, corte.radio);
    u.updateFloat4('corteCamara', corte.camara.x, corte.camara.y, corte.camara.z, corte.piso);
    if (this.modo !== 'edificio') return;
    s.effect?.setTexture('corteAlturas', alturas.dar(escena));
    u.updateFloat4('corteCasa', casa.cx, casa.cz, casa.ux, casa.uz);
    u.updateFloat4('corteMedidas', casa.largo / 2, casa.ancho / 2, casa.id, casa.abierto);
    casa.vanos.forEach((v, i) => u.updateFloat4(`corteVano${i}`, v[0], v[1], v[2], v[3]));
    casa.ventanas.forEach((v, i) => u.updateFloat4(`corteVentana${i}`, v[0], v[1], v[2], v[3]));
  }
  getCustomCode(tipo: string): { [k: string]: string } | null {
    if (tipo === 'vertex') return {
      CUSTOM_VERTEX_DEFINITIONS: `
      #ifdef CORTEEDIFICIO
        attribute float corteDato; uniform highp sampler2D corteAlturas; varying vec3 vCorte; varying float vMia; varying float vEntero;
      #endif
      #ifdef CORTEARBOL
        varying float vTapa;
      #endif`,
      // se mueve al final, después de calcular la sombra: el techo que baja sigue iluminado como arriba
      CUSTOM_VERTEX_MAIN_END: `
      #ifdef CORTEEDIFICIO
        { int id = int(corteDato + 0.5) / 4; float clase = corteDato - float(id * 4); bool seccion = clase > 2.5; if (seccion) clase = 0.5; else if (clase > 1.5) clase = 1.6; vec4 q = texelFetch(corteAlturas, ivec2(id % ${LADO}, id / ${LADO}), 0);
          vMia = id > 0 && id == int(corteMedidas.z + 0.5) ? corteMedidas.w : 0.0;
          float falta = id == 0 ? 0.0 : q.y - q.x;   // cuánto bajó
          vCorte = vec3(falta, clase > 1.5 && q.x < ${(PLANTA + 0.05).toFixed(2)} ? 2.0 : clase, vPositionW.y - q.x);
          float baja = min(q.y, ${PLANTA.toFixed(2)});
          vEntero = id == 0 || q.x > baja - 0.01 ? 1.0 : clamp((q.x - ${CINTURA.toFixed(2)}) / max(0.1, baja - ${CINTURA.toFixed(2)}), 0.0, 1.0);   // 0: cortado a la cintura
          if (seccion) { vCorte.z = -1.0; if (vEntero > 0.99) gl_Position = vec4(0.0, 0.0, -2.0, 1.0); else { if (vPositionW.y > 0.5) vPositionW.y = q.x; gl_Position = viewProjection * vec4(vPositionW, 1.0); } }
          else if (clase > 0.5 && clase < 1.5) { vPositionW.y -= falta; gl_Position = viewProjection * vec4(vPositionW, 1.0); } }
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
        varying vec3 vCorte; varying float vMia; varying float vEntero;
        bool enVano(vec4 v) { vec2 d = vPositionW.xz - v.xy; return abs(dot(d, v.zw)) < 0.63 && abs(dot(d, vec2(-v.w, v.z))) < 0.6; }
        bool enVentana(vec4 v) { vec2 d = vPositionW.xz - v.xy; float m = dot(v.zw, v.zw); return abs(dot(d, v.zw)) < m && abs(dot(d, vec2(-v.w, v.z))) < 0.6 * sqrt(m); }
      #endif
      #ifdef CORTEARBOL
        varying float vTapa;
      #endif`,
      CUSTOM_FRAGMENT_MAIN_BEGIN: `
      { float grano = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715))));
        #ifdef CORTEEDIFICIO
          if (vEntero < 0.99 && vCorte.y > 0.75 && vCorte.y < 1.2 && grano >= vEntero) discard;   // el techo se deshace mientras baja
          if (vPositionW.y < 2.1 && (vCorte.y < 0.45 || vCorte.y < 0.55 && vPositionW.y > 0.2) && (${casa.vanos.map((_, i) => `enVano(corteVano${i})`).join(' || ')})) discard;
          if (vPositionW.y > ${ANTEPECHO.toFixed(2)} && vPositionW.y < ${DINTEL.toFixed(2)} && vCorte.y < 0.45 && (${casa.ventanas.map((_, i) => `enVentana(corteVentana${i})`).join(' || ')})) discard;
          if (vMia > grano) {
            if (vCorte.y > 0.5) discard;   // el techo
            vec2 q = vPositionW.xz - corteCasa.xy, w = vec2(-corteCasa.w, corteCasa.z); float qa = dot(q, corteCasa.zw), qb = dot(q, w);
            vec2 lado = corteMedidas.x - abs(qa) < corteMedidas.y - abs(qb) ? corteCasa.zw * sign(qa) : w * sign(qb);
            if (vPositionW.y > (dot(lado, normalize(corteCamara.xz - corteJugador.xz)) > 0.1 ? ${BAJA.toFixed(2)} : ${ALTA.toFixed(2)}) + corteCamara.w) discard;
          } else if (vCorte.y > 0.5 && corteMedidas.w > grano) {
            // el alero de un vecino que se mete en la casa: tapado por la pared no se notaba
            vec2 q = vPositionW.xz - corteCasa.xy;
            if (abs(dot(q, corteCasa.zw)) < corteMedidas.x && abs(dot(q, vec2(-corteCasa.w, corteCasa.z))) < corteMedidas.y) discard;
          }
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
          // lo que no llega al pecho no esconde a nadie: queda entero
          if (a > 0.6 && vPositionW.y > 1.15 + corteCamara.w && grano > smoothstep(0.7, 1.3, length(dq - a * eje))) discard;
        #endif
      }`,
      CUSTOM_FRAGMENT_BEFORE_FRAGCOLOR: `
      #if defined(CORTEEDIFICIO) && defined(NORMAL)
        if (dot(vNormalW, corteCamara.xyz - vPositionW) < 0.0) color.rgb *= 0.5;
      #endif`,
    };
  }
}

/**
 * Las paredes de adentro. Cada punto lleva "muroDato": en las de adentro, el medio de la pared; en las de afuera, hacia
 * dónde miran, y "muroLargo" va del medio a una punta. La que queda entre la cámara y el personaje baja entera. El tercer número es 0 o 2 (pared de adentro o de
 * afuera), más 1 si es el dintel de una puerta, que al bajar la pared desaparece.
 */
export class MuroQueBaja extends MaterialPluginBase {
  constructor(m: Material, nombre = 'MuroQueBaja') { super(m, nombre, 201, {}, true, true); }
  getClassName() { return 'MuroQueBaja'; }
  protected tope() { return `mix(${ALTA.toFixed(2)}, ${BAJA.toFixed(2)}, smoothstep(0.0, 0.7, adelante))`; }
  getAttributes(a: string[]) { a.push('muroDato', 'muroLargo'); }
  getUniforms() { return { ubo: [{ name: 'muroOjo', size: 4, type: 'vec4' }], vertex: 'uniform vec4 muroOjo;' }; }
  bindForSubMesh(u: UniformBuffer) {
    const dx = corte.camara.x - corte.jugador.x, dz = corte.camara.z - corte.jugador.z, d = Math.hypot(dx, dz) || 1;
    u.updateFloat4('muroOjo', corte.jugador.x, corte.jugador.z, dx / d, dz / d);
  }
  getCustomCode(tipo: string): { [k: string]: string } | null {
    if (tipo !== 'vertex') return null;
    return {
      CUSTOM_VERTEX_DEFINITIONS: 'attribute vec3 muroDato; attribute vec2 muroLargo;',
      CUSTOM_VERTEX_UPDATE_POSITION: `
      { float adelante = muroDato.z < 1.5 ? dot(muroDato.xy - muroOjo.xy, muroOjo.zw) : dot(muroDato.xy, muroOjo.zw) * 6.0 - 0.6;
        if (muroDato.z < 1.5) {   // una pared larga puede tapar con una punta aunque su medio quede atrás
          vec2 m = muroDato.xy - muroOjo.xy, w = vec2(-muroOjo.w, muroOjo.z); float l0 = dot(m, w), l1 = dot(muroLargo, w);
          float t = abs(l1) < 0.01 ? 0.0 : clamp(-l0 / l1, -1.0, 1.0);
          adelante = max(adelante, mix(dot(m + muroLargo * t, muroOjo.zw) * 2.0, -1.0, smoothstep(0.8, 1.6, abs(l0 + l1 * t))));
        }
        float tope = ${this.tope()}; bool dintel = mod(muroDato.z, 2.0) > 0.5;
        if (dintel && tope < 2.2) positionUpdated.y = -4.0; else positionUpdated.y = min(positionUpdated.y, tope); }`,
    };
  }
}
/** Las paredes de una casa cortada porque tapa al personaje: bajan todas. */
export class MuroCortado extends MuroQueBaja {
  constructor(m: Material) { super(m, 'MuroCortado'); }
  getClassName() { return 'MuroCortado'; }
  protected tope() { return BAJA.toFixed(2); }
}
/** Muebles de una casa cortada a la cintura: ninguno pasa de la altura de las paredes. */
export class MuebleCortado extends MaterialPluginBase {
  constructor(m: Material) { super(m, 'MuebleCortado', 201, {}, true, true); }
  getClassName() { return 'MuebleCortado'; }
  getCustomCode(tipo: string): { [k: string]: string } | null {
    return tipo === 'vertex' ? { CUSTOM_VERTEX_UPDATE_POSITION: `positionUpdated.y = min(positionUpdated.y, ${(BAJA - 0.03).toFixed(2)});` } : null;
  }
}
/** A qué altura queda una puerta de adentro o de calle con la casa abierta: la misma cuenta que hace la placa de video. */
export function topeDeMuro(a: number, b: number, deAfuera: boolean, hx = 0, hz = 0) {
  const dx = corte.camara.x - corte.jugador.x, dz = corte.camara.z - corte.jugador.z, d = Math.hypot(dx, dz) || 1;
  let k = deAfuera ? ((a * dx + b * dz) / d) * 6 - 0.6 : ((a - corte.jugador.x) * dx + (b - corte.jugador.z) * dz) / d;
  if (!deAfuera) {
    const mx = a - corte.jugador.x, mz = b - corte.jugador.z, l0 = (mz * dx - mx * dz) / d, l1 = (hz * dx - hx * dz) / d;
    const p = Math.abs(l1) < 0.01 ? 0 : Math.max(-1, Math.min(1, -l0 / l1));
    const q = Math.max(0, Math.min(1, (Math.abs(l0 + l1 * p) - 0.8) / 0.8)), lejos = q * q * (3 - 2 * q);
    k = Math.max(k, (((mx + hx * p) * dx + (mz + hz * p) * dz) / d) * 2 * (1 - lejos) - lejos);
  }
  const t = Math.max(0, Math.min(1, k / 0.7));
  return ALTA + (BAJA - ALTA) * t * t * (3 - 2 * t);
}
