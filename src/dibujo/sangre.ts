import '@babylonjs/core/Particles/particleSystemComponent';
import { ParticleSystem } from '@babylonjs/core/Particles/particleSystem';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { Escena } from './escena';
import { enDibujo } from '../reglas/altura';
import { charco, gota } from './pintura';

const FIJAS = 100, SUELTAS = 220, MAX = SUELTAS + FIJAS;   // las fijas las manda el juego (sistemas/sangre.ts); las sueltas son salpicaduras
/** Salpicaduras en el aire y manchas que quedan en el piso (las más viejas se reemplazan). */
export class Sangre {
  private malla: Mesh; private pos = new Float32Array(MAX * 12); private crecen: { i: number; x: number; z: number; a: number; r: number; meta: number }[] = []; private n = 0; private sistemas: ParticleSystem[] = []; private k = 0; private cambio = false;
  constructor(e: Escena) {
    const m = new StandardMaterial('sangre', e.escena); m.diffuseTexture = charco(e.escena); m.useAlphaFromDiffuseTexture = true; m.specularColor = new Color3(0.35, 0.2, 0.2); m.specularPower = 60; m.maxSimultaneousLights = 5; m.zOffset = -1;
    const uv: number[] = [], nor: number[] = [], ind: number[] = []; for (let i = 0; i < MAX; i++) { const u = (i % 2) * 0.5, v = (Math.floor(i / 2) % 2) * 0.5, b = i * 4; uv.push(u, v, u + 0.5, v, u + 0.5, v + 0.5, u, v + 0.5); for (let k = 0; k < 4; k++) nor.push(0, 1, 0); ind.push(b, b + 1, b + 2, b, b + 2, b + 3); }
    const d = new VertexData(); d.positions = this.pos; d.normals = nor; d.uvs = uv; d.indices = ind; this.malla = new Mesh('sangre', e.escena); d.applyToMesh(this.malla, true); this.malla.material = m; this.malla.alwaysSelectAsActiveMesh = true; this.malla.isPickable = false; this.malla.receiveShadows = true; m.backFaceCulling = false;
    const t = gota(e.escena);
    for (let i = 0; i < 6; i++) { const p = new ParticleSystem('gotas' + i, 160, e.escena); p.particleTexture = t; p.blendMode = ParticleSystem.BLENDMODE_STANDARD; p.color1 = new Color4(0.42, 0.01, 0.01, 1); p.color2 = new Color4(0.22, 0, 0, 1); p.colorDead = new Color4(0.15, 0, 0, 0.6); p.minSize = 0.025; p.maxSize = 0.11; p.minLifeTime = 0.25; p.maxLifeTime = 0.65; p.gravity = new Vector3(0, -11, 0); p.emitRate = 0; p.minEmitPower = 1; p.maxEmitPower = 4.2; p.updateSpeed = 1 / 60; p.start(); this.sistemas.push(p); }
  }
  salpicar(x: number, z: number, r: number, fuerte: boolean) {
    const p = this.sistemas[this.k++ % this.sistemas.length], dx = Math.sin(r), dz = Math.cos(r), q = enDibujo(x, z); p.emitter = new Vector3(q.x, q.y + 1.35, q.z); p.minEmitBox.setAll(-0.08); p.maxEmitBox.setAll(0.08); p.direction1 = new Vector3(dx - 0.7, 0.1, dz - 0.7); p.direction2 = new Vector3(dx + 0.7, 1.1, dz + 0.7); p.manualEmitCount = fuerte ? 110 : 45;
    for (let i = 0; i < (fuerte ? 4 : 2); i++) { const d = 0.3 + Math.random() * 1.5, a = r + (Math.random() - 0.5) * 1.3; this.mancha(x + Math.sin(a) * d, z + Math.cos(a) * d, 0.22 + Math.random() * 0.4); }
  }
  charco(x: number, z: number) { this.mancha(x, z, 0.3, 1.15 + Math.random() * 0.5); }
  mancha(x: number, z: number, r: number, meta = r) { const i = this.n++ % SUELTAS; this.crecen = this.crecen.filter((c) => c.i !== i); const c = { i, x, z, a: Math.random() * 6.28, r, meta }; this.escribir(c); if (meta > r) this.crecen.push(c); }
  private escribir(c: { i: number; x: number; z: number; a: number; r: number }) { const e = enDibujo(c.x, c.z); this.donde[c.i] = c.r > 0 ? [c.x, c.z] : undefined; c = { ...c, x: e.x, z: e.z }; const s = Math.sin(c.a) * c.r, k = Math.cos(c.a) * c.r, y = e.y + 0.105 + (c.i % 40) * 0.0004, o = c.i * 12; this.pos.set([c.x - k + s, y, c.z - s - k, c.x + k + s, y, c.z + s - k, c.x + k - s, y, c.z + s + k, c.x - k - s, y, c.z - s + k], o); this.cambio = true; }
  private donde: ([number, number] | undefined)[] = [];
  private fijas = new Map<number, { i: number; x: number; z: number; a: number; r: number; meta: number }>();
  /** Las que están en el piso según el juego. `hechas`: ya estaban, no crecen. */
  quedan(l: [id: number, x: number, z: number, tam: number][], hechas: boolean) {
    const van = new Set(l.map(([id]) => id));
    for (const [id, c] of this.fijas) if (!van.has(id)) { this.fijas.delete(id); this.borrar(c.i); }
    const usados = new Set([...this.fijas.values()].map((c) => c.i));
    let i = SUELTAS;
    for (const [id, x, z, tam] of l) {
      const antes = this.fijas.get(id), meta = tam / 100;
      if (antes) { if (antes.meta !== meta) { antes.meta = meta; if (!this.crecen.includes(antes)) this.crecen.push(antes); } continue; }
      while (usados.has(i)) i++;
      if (i >= MAX) break;
      usados.add(i);
      const c = { i, x, z, a: (id * 2.4) % 6.28, r: hechas || meta < 0.3 ? meta : 0.3, meta };
      this.fijas.set(id, c);
      this.escribir(c);
      if (c.r < meta) this.crecen.push(c);
    }
  }
  private borrar(i: number) { this.crecen = this.crecen.filter((c) => c.i !== i); this.escribir({ i, x: 0, z: 0, a: 0, r: 0 }); }
  /** Pasaron el trapo: se van también las salpicaduras. */
  limpiar(x: number, z: number, radio: number) { for (let i = 0; i < SUELTAS; i++) { const d = this.donde[i]; if (d && Math.hypot(d[0] - x, d[1] - z) < radio) this.borrar(i); } }
  animar(dt: number) { for (const c of this.crecen) { c.r = Math.min(c.meta, c.r + dt * 0.22); this.escribir(c); } this.crecen = this.crecen.filter((c) => c.r < c.meta); if (this.cambio) { this.malla.updateVerticesData('position', this.pos); this.cambio = false; } }
}
