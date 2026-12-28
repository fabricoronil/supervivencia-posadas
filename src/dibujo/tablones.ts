/** Las tablas clavadas en las puertas tapiadas. */
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Ciudad } from '../reglas/ciudad';
import type { Escena } from './escena';
import { enDibujo } from '../reglas/altura';

export class Tablones {
  private puestos = new Map<number, { capas: number; nodo: TransformNode }>();
  private madera: StandardMaterial;
  constructor(private e: Escena, private ciudad: Ciudad) {
    this.madera = new StandardMaterial('tablon', e.escena);
    this.madera.diffuseColor = new Color3(0.56, 0.41, 0.25);
    this.madera.specularColor = new Color3(0.03, 0.03, 0.03);
    this.madera.maxSimultaneousLights = 5;
  }
  recibir(l: [id: number, capas: number][]) {
    const hay = new Map(l);
    for (const [id, q] of this.puestos) if (hay.get(id) !== q.capas) { q.nodo.dispose(); this.puestos.delete(id); }
    for (const [id, capas] of l) if (!this.puestos.has(id)) this.puestos.set(id, { capas, nodo: this.clavar(id, capas) });
  }
  private clavar(id: number, capas: number) {
    const p = this.ciudad.puertas[id], n = new TransformNode(`tapia ${id}`, this.e.escena);
    const q = enDibujo(p.x, p.z);
    n.position.set(q.x, q.y + 0.05, q.z);
    n.rotation.y = Math.atan2(-p.uz, p.ux);
    for (let c = 0; c < capas; c++) for (const y of [0.55, 1.45]) for (const lado of [-1, 1]) {
      const m = CreateBox('tabla', { width: 1.5, height: 0.17, depth: 0.04 }, this.e.escena);
      m.material = this.madera;
      m.parent = n;
      m.position.set(0, y + c * 0.24, lado * 0.17);
      m.rotation.z = (((id + c * 3) % 5) - 2) * 0.05 + (y > 1 ? 0.06 : -0.05);
      m.receiveShadows = true;
      m.isPickable = false;
    }
    return n;
  }
}
