// Retoques a los movimientos de los zombis: se calculan una sola vez, antes de guardarlos en la placa de video.
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';

/** Gira un hueso alrededor de un eje del mundo (x: hacia adelante y atrás; z: hacia los costados). */
export function girar(n: TransformNode, eje: Vector3, angulo: number) {
  const padre = n.parent as TransformNode, p = padre.computeWorldMatrix(true), w = n.computeWorldMatrix(true), c = w.getTranslation();
  const local = w.multiply(Matrix.Translation(-c.x, -c.y, -c.z)).multiply(Matrix.RotationAxis(eje, angulo)).multiply(Matrix.Translation(c.x, c.y, c.z)).multiply(Matrix.Invert(p));
  const q = new Quaternion(); local.decompose(undefined, q); n.rotationQuaternion = q;
}

export function deformar(tipo: 'brazos' | 'encorvado' | 'abalanzarse', nodos: TransformNode[]) {
  const n = (h: string) => nodos.find((t) => t.name === h || t.name.endsWith(' ' + h));
  const X = new Vector3(1, 0, 0), Z = new Vector3(0, 0, 1);
  // los padres antes que los hijos, para que cada giro arrastre al siguiente
  const mover = (h: string, eje: Vector3, a: number) => { const q = n(h); if (q) { for (let p = q.parent as TransformNode | null; p; p = p.parent as TransformNode | null) p.computeWorldMatrix(true); girar(q, eje, a); } };
  return (f: number) => {
    const onda = Math.sin(f * Math.PI * 2);
    if (tipo === 'brazos') {
      mover('Spine1', X, 0.1); mover('Head', Z, 0.28); mover('LUpperArm', X, -0.8 + onda * 0.12); mover('RUpperArm', X, -0.6 - onda * 0.12);
    } else if (tipo === 'encorvado') {
      mover('Spine', X, 0.22); mover('Spine2', Z, 0.14 + onda * 0.08); mover('Spine2', X, 0.2); mover('Head', X, -0.25); mover('Head', Z, -0.3); mover('RUpperArm', X, -0.35);
    } else {
      const golpe = Math.max(0, onda);
      mover('Spine', X, golpe * 0.35); mover('Spine2', X, golpe * 0.2); mover('Head', X, golpe * 0.25 - 0.15); mover('LUpperArm', X, -0.5 - golpe * 0.8); mover('RUpperArm', X, -0.5 - golpe * 0.8);
    }
  };
}
