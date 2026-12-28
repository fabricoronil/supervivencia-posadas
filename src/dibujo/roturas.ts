/** Lo que se ve de un auto golpeado: la trompa hundida, las ruedas en llanta y el humo del motor. */
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Escena } from './escena';
import { lienzo } from './pintura';

const sanas = new WeakMap<Mesh, Float32Array>();
/** Hunde la trompa según lo golpeado que esté (de 0 a 100). */
export function abollar(m: Mesh, chapa: number, largo: number) {
  let p0 = sanas.get(m);
  if (!p0) sanas.set(m, (p0 = new Float32Array(m.getVerticesData(VertexBuffer.PositionKind)!)));
  const p = new Float32Array(p0), k = chapa / 100, desde = largo * 0.2;
  for (let i = 0; i < p.length; i += 3) {
    const x = p0[i], y = p0[i + 1], z = p0[i + 2];
    if (z < desde || y < 0.12) continue;
    // el mismo lugar se hunde siempre igual, así la chapa no se separa
    const cuanto = ((z - desde) / (largo * 0.3)) * k, arruga = Math.sin(x * 7.3 + z * 5.1) * 0.5 + Math.sin(y * 11.7 + x * 3.7) * 0.5;
    p[i] = x * (1 - cuanto * 0.07) + arruga * cuanto * 0.05;
    p[i + 1] = y + cuanto * (0.06 + arruga * 0.09) * (y > 0.55 ? 1 : 0.2);
    p[i + 2] = z - cuanto * (0.3 + arruga * 0.12);
  }
  m.setVerticesData(VertexBuffer.PositionKind, p);
}
/** Pinchada: queda apoyada en la llanta. Si falta, no se dibuja. El auto se inclina para ese lado. */
export function desinflar(ruedas: TransformNode[], alturas: number[], carroceria: Mesh, estado: number[]) {
  ruedas.forEach((r, i) => {
    const mal = estado[i] > 0;
    r.setEnabled(estado[i] !== 2);
    r.scaling.setAll(mal ? 0.78 : 1);
    r.position.y = alturas[i] * (mal ? 0.78 : 1);
  });
  const baja = (l: number[]) => l.reduce((s, i) => s + (estado[i] ? 1 : 0), 0);
  carroceria.rotation.z = (baja([1, 3]) - baja([0, 2])) * 0.022;
  carroceria.rotation.x = (baja([0, 1]) - baja([2, 3])) * 0.012;
}

interface Bocanada { m: Mesh; t: number; vx: number; vz: number }
export class Humo {
  private libres: Mesh[] = [];
  private vivas: Bocanada[] = [];
  private mat: StandardMaterial;
  constructor(private e: Escena) {
    this.mat = new StandardMaterial('humo', e.escena);
    const t = lienzo(e.escena, 'humo', 64, 64, (g) => {
      const q = g.createRadialGradient(32, 32, 2, 32, 32, 31);
      q.addColorStop(0, 'rgba(255,255,255,.75)');
      q.addColorStop(1, 'rgba(255,255,255,0)');
      g.clearRect(0, 0, 64, 64);
      g.fillStyle = q;
      g.fillRect(0, 0, 64, 64);
    });
    t.hasAlpha = true;
    this.mat.diffuseTexture = t;
    this.mat.useAlphaFromDiffuseTexture = true;
    this.mat.emissiveColor = new Color3(0.28, 0.27, 0.26);
    this.mat.diffuseColor = new Color3(0.4, 0.39, 0.38);
    this.mat.specularColor = Color3.Black();
  }
  largar(x: number, y: number, z: number) {
    if (this.vivas.length > 40) return;
    let m = this.libres.pop();
    if (!m) {
      m = CreatePlane('humo', { size: 1 }, this.e.escena);
      m.material = this.mat;
      m.billboardMode = Mesh.BILLBOARDMODE_ALL;
      m.isPickable = false;
    }
    m.setEnabled(true);
    m.position.set(x + Math.random() * 0.5 - 0.25, y, z + Math.random() * 0.5 - 0.25);
    this.vivas.push({ m, t: 0, vx: Math.random() * 0.5 - 0.1, vz: Math.random() * 0.4 - 0.2 });
  }
  animar(dt: number) {
    this.vivas = this.vivas.filter((b) => {
      b.t += dt / 2.2;
      if (b.t >= 1) { b.m.setEnabled(false); this.libres.push(b.m); return false; }
      b.m.position.x += b.vx * dt;
      b.m.position.y += 1.1 * dt;
      b.m.position.z += b.vz * dt;
      b.m.scaling.setAll(0.4 + b.t * 1.7);
      b.m.visibility = Math.sin(Math.min(1, b.t * 4) * (Math.PI / 2)) * (1 - b.t) * 0.8;
      return true;
    });
  }
}
