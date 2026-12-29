/** Moscas y vaho sobre los cuerpos viejos, los fuegos, las tumbas y las cenizas. */
import '@babylonjs/core/Particles/particleSystemComponent';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import type { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { Color4 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreateDisc } from '@babylonjs/core/Meshes/Builders/discBuilder';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { ParticleSystem } from '@babylonjs/core/Particles/particleSystem';
import { enDibujo } from '../reglas/altura';
import { crearAzar, entre } from '../reglas/azar';
import type { Resto } from '../reglas/sistemas/cuerpos';
import type { Escena } from './escena';
import { gota, lienzo, mancha } from './pintura';

const JUNTOS = 3;   // con moscas a la vez, como mucho: los más cercanos
interface Lugar { x: number; z: number; cuanto: number }

export class Podrido {
  private puntos: { moscas: ParticleSystem; vaho: ParticleSystem }[] = [];
  private llamas: { fuego: ParticleSystem; humo: ParticleSystem }[] = [];
  private restos = new Map<string, Mesh>();
  private tumba: Mesh | null = null;
  private ceniza: Mesh | null = null;
  private gota: Texture | null = null;
  constructor(private e: Escena) {}

  private sistema(n: string, cuantas: number) {
    const p = new ParticleSystem(n, cuantas, this.e.escena);
    p.particleTexture = this.gota ??= gota(this.e.escena);
    p.blendMode = ParticleSystem.BLENDMODE_STANDARD;
    p.updateSpeed = 1 / 60;
    p.emitRate = 0;
    p.emitter = new Vector3();
    p.start();
    return p;
  }
  private punto(i: number) {
    if (this.puntos[i]) return this.puntos[i];
    const moscas = this.sistema('moscas', 26), vaho = this.sistema('vaho', 12);
    moscas.color1 = moscas.color2 = new Color4(0.03, 0.03, 0.03, 1);
    moscas.colorDead = new Color4(0.03, 0.03, 0.03, 0.6);
    moscas.minSize = 0.022;
    moscas.maxSize = 0.04;
    moscas.minLifeTime = 0.6;
    moscas.maxLifeTime = 1.6;
    moscas.minEmitBox = new Vector3(-0.6, 0.1, -0.6);
    moscas.maxEmitBox = new Vector3(0.6, 0.7, 0.6);
    moscas.direction1 = new Vector3(-1, -0.5, -1);
    moscas.direction2 = new Vector3(1, 0.7, 1);
    moscas.minEmitPower = 0.3;
    moscas.maxEmitPower = 1.1;
    moscas.noiseStrength = new Vector3(6, 4, 6);
    vaho.color1 = new Color4(0.5, 0.55, 0.25, 0.09);
    vaho.color2 = new Color4(0.42, 0.45, 0.22, 0.05);
    vaho.colorDead = new Color4(0.4, 0.45, 0.2, 0);
    vaho.minSize = 0.7;
    vaho.maxSize = 1.5;
    vaho.minLifeTime = 2.5;
    vaho.maxLifeTime = 4;
    vaho.minEmitBox = new Vector3(-0.5, 0.1, -0.5);
    vaho.maxEmitBox = new Vector3(0.5, 0.3, 0.5);
    vaho.direction1 = new Vector3(-0.1, 0.15, -0.1);
    vaho.direction2 = new Vector3(0.1, 0.35, 0.1);
    return (this.puntos[i] = { moscas, vaho });
  }
  /** Los cuerpos que huelen, del más cercano al más lejano. */
  oler(l: Lugar[]) {
    for (let i = 0; i < Math.max(Math.min(JUNTOS, l.length), this.puntos.length); i++) {
      const q = i < JUNTOS ? l[i] : undefined, p = this.punto(i);
      p.moscas.emitRate = q ? 8 * q.cuanto : 0;
      p.vaho.emitRate = q ? 1.3 * q.cuanto : 0;
      if (!q) continue;
      const d = enDibujo(q.x, q.z);
      for (const s of [p.moscas, p.vaho]) (s.emitter as Vector3).set(d.x, d.y, d.z);
    }
  }
  private llama(i: number) {
    if (this.llamas[i]) return this.llamas[i];
    const fuego = this.sistema('llamas', 90), humo = this.sistema('humo del fuego', 60);
    fuego.color1 = new Color4(1, 0.72, 0.2, 0.75);   // sin sumarse a la luz del piso: de día no se vería
    fuego.color2 = new Color4(1, 0.34, 0.04, 0.7);
    fuego.colorDead = new Color4(0.45, 0.06, 0, 0);
    fuego.minSize = 0.16;
    fuego.maxSize = 0.5;
    fuego.minScaleY = 1.2;
    fuego.maxScaleY = 2.2;
    fuego.minLifeTime = 0.3;
    fuego.maxLifeTime = 0.9;
    humo.color1 = new Color4(0.1, 0.1, 0.1, 0.32);
    humo.color2 = new Color4(0.18, 0.17, 0.16, 0.22);
    humo.colorDead = new Color4(0.2, 0.2, 0.2, 0);
    humo.minSize = 0.6;
    humo.maxSize = 1.7;
    humo.minLifeTime = 1.6;
    humo.maxLifeTime = 3.2;
    for (const p of [fuego, humo]) {
      p.minEmitBox = new Vector3(-0.55, p === humo ? 0.7 : 0.05, -0.55);
      p.maxEmitBox = new Vector3(0.55, p === humo ? 1.2 : 0.2, 0.55);
      p.direction1 = new Vector3(-0.15, 1, -0.15);
      p.direction2 = new Vector3(0.25, 1.9, 0.25);
      p.minEmitPower = 0.7;
      p.maxEmitPower = 1.3;
    }
    return (this.llamas[i] = { fuego, humo });
  }
  arder(l: [number, number][]) {
    for (let i = 0; i < Math.max(Math.min(4, l.length), this.llamas.length); i++) {
      const q = i < 4 ? l[i] : undefined, p = this.llama(i);
      p.fuego.emitRate = q ? 90 : 0;
      p.humo.emitRate = q ? 16 : 0;
      if (!q) continue;
      const d = enDibujo(q[0], q[1]);
      for (const s of [p.fuego, p.humo]) (s.emitter as Vector3).set(d.x, d.y, d.z);
    }
  }

  // ---------- tumbas y cenizas
  private molde(que: number) {
    const e = this.e.escena;
    if (que === 1) {
      if (this.ceniza) return this.ceniza;
      const m = new StandardMaterial('ceniza', e);
      m.diffuseTexture = lienzo(e, 'ceniza', 256, 256, (g) => { const r = crearAzar(77); mancha(g, r, 128, 128, 92, 'rgba(18,16,15,.8)', 90); mancha(g, r, 128, 128, 60, 'rgba(74,70,66,.7)', 40); mancha(g, r, 120, 132, 40, 'rgba(140,134,126,.5)', 24); }, true);
      m.useAlphaFromDiffuseTexture = true;
      m.specularColor.set(0, 0, 0);
      m.maxSimultaneousLights = 5;
      m.zOffset = -1;
      const d = (this.ceniza = CreateDisc('ceniza', { radius: 1.1, tessellation: 20 }, e));
      d.rotation.x = Math.PI / 2;
      d.bakeCurrentTransformIntoVertices();
      d.material = m;
      m.backFaceCulling = false;
      d.receiveShadows = true;
      d.isVisible = false;
      return d;
    }
    if (this.tumba) return this.tumba;
    const tierra = new StandardMaterial('tierra removida', e), madera = new StandardMaterial('cruz', e), r = crearAzar(5);
    tierra.diffuseColor.set(0.23, 0.095, 0.05);
    madera.diffuseColor.set(0.4, 0.28, 0.16);
    for (const m of [tierra, madera]) { m.specularColor.set(0, 0, 0); m.maxSimultaneousLights = 5; }
    const partes: Mesh[] = [];
    const bulto = (x: number, y: number, z: number, a: number, h: number, l: number, seg: number) => { const b = CreateSphere('t', { diameter: 1, segments: seg }, e); b.scaling.set(a, h, l); b.position.set(x, y, z); b.rotation.y = r() * 0.4 - 0.2; b.material = tierra; partes.push(b); };
    // un montículo largo y bajo, con terrones alrededor
    bulto(0, 0, 0, 0.95, 0.42, 1.95, 10);
    bulto(0.06, 0.03, -0.35, 0.75, 0.42, 0.9, 8);
    for (let i = 0; i < 26; i++) { const a = r() * 6.28, t = entre(r, 0.07, 0.17); bulto(Math.cos(a) * entre(r, 0.3, 0.56), 0.02 + t * 0.2, Math.sin(a) * entre(r, 0.5, 1.05), t * 1.3, t, t * 1.2, 2); }
    const palo = (w: number, h: number, y: number) => { const c = CreateBox('p', { width: w, height: h, depth: 0.05 }, e); c.position.set(0, y, 1.0); c.rotation.z = 0.06; c.material = madera; partes.push(c); };
    palo(0.06, 0.8, 0.4);
    palo(0.42, 0.055, 0.58);
    const m = (this.tumba = Mesh.MergeMeshes(partes, true, true, undefined, false, true)!);
    m.name = 'tumba';
    m.receiveShadows = true;
    m.isVisible = false;
    return m;
  }
  poner(l: Resto[]) {
    const van = new Set(l.map((r) => r.join()));
    for (const [k, m] of this.restos) if (!van.has(k)) { m.dispose(); this.restos.delete(k); }
    for (const r of l) {
      const k = r.join();
      if (this.restos.has(k)) continue;
      const i = this.molde(r[2]).createInstance('resto') as unknown as Mesh, d = enDibujo(r[0], r[1]);
      i.position.set(d.x, d.y + (r[2] === 1 ? 0.11 : 0.05), d.z);
      i.rotation.y = (r[0] * 13 + r[1] * 7) % 6.28;
      i.isPickable = false;
      this.restos.set(k, i);
    }
  }
  limpiar() { this.oler([]); this.arder([]); this.poner([]); }
}
