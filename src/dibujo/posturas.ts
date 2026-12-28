/**
 * Cómo se para alguien que está mal o que va cargando: la mano en la herida, los brazos para atrás tirando de un cuerpo,
 * o los brazos adelante arrastrándose. Se acomoda sobre el movimiento de siempre, justo antes de dibujar.
 */
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Zona } from '../reglas/ropa';
import type { Escena } from './escena';
import { girar } from './gestos';
import type { Gente, Persona3D } from './personajes';

type Lado = 'L' | 'R';
const HUESOS = ['LUpperArm', 'LForearm', 'LHand', 'RUpperArm', 'RForearm', 'RHand', 'Head', 'Spine1', 'Pelvis', 'LThigh'] as const;
type Hueso = (typeof HUESOS)[number];
const DONDE: Record<Zona, Hueso> = { cabeza: 'Head', torso: 'Spine1', brazos: 'RUpperArm', piernas: 'LThigh', pies: 'LThigh' };

export class Posturas {
  private huesos = new WeakMap<Persona3D, Map<Hueso, TransformNode>>();
  constructor(e: Escena, private gente: Gente) {
    e.escena.onBeforeRenderObservable.add(() => { for (const p of this.gente.vivos.values()) if (!p.muerto && p.nodo.isEnabled()) this.acomodar(p); });
  }
  private de(p: Persona3D) {
    let m = this.huesos.get(p);
    if (!m) {
      m = new Map();
      for (const n of p.nodo.getDescendants(false)) for (const h of HUESOS) if (n.name === h || n.name.endsWith(h) && n.name.startsWith('Bip')) m.set(h, n as TransformNode);
      this.huesos.set(p, m);
    }
    return m;
  }
  private acomodar(p: Persona3D) {
    const tirado = p.acostado > 0.5;
    if (!tirado && !p.toca && !p.tira) return;
    const h = this.de(p);
    if (h.size < HUESOS.length) return;
    const r = p.nodo.rotation.y, f = new Vector3(Math.sin(r), 0, Math.cos(r)), d = new Vector3(f.z, 0, -f.x);
    const en = (q: Hueso, adelante: number, costado: number, alto: number) => {
      h.get(q)!.computeWorldMatrix(true);
      return h.get(q)!.getAbsolutePosition().add(f.scale(adelante)).addInPlace(d.scale(costado)).addInPlaceFromFloats(0, alto, 0);
    };
    if (tirado) {   // una mano y después la otra, tirando del piso
      const paso = p.anda ? Math.sin(p.reloj * 3.4) * 0.22 : 0;
      this.alcanzar(h, 'L', en('Head', 0.42 + paso, -0.2, 0), 0.9);
      this.alcanzar(h, 'R', en('Head', 0.42 - paso, 0.2, 0), 0.9);
    } else if (p.tira) {
      this.alcanzar(h, 'L', en('Pelvis', -0.42, -0.12, -0.28), 1);
      this.alcanzar(h, 'R', en('Pelvis', -0.42, 0.12, -0.28), 1);
    } else if (p.toca) {
      const alto = p.toca === 'cabeza' ? 0.12 : p.toca === 'piernas' || p.toca === 'pies' ? -0.12 : 0.02;
      this.alcanzar(h, 'L', en(DONDE[p.toca], p.toca === 'brazos' ? 0.09 : 0.15, p.toca === 'torso' ? 0.04 : p.toca === 'cabeza' ? -0.1 : 0, alto), 0.85);
    }
  }
  /** Dobla el hombro y el codo hasta que la mano llega (o casi) a ese punto. */
  private alcanzar(h: Map<Hueso, TransformNode>, lado: Lado, meta: Vector3, cuanto: number) {
    const mano = h.get(`${lado}Hand`)!, codo = h.get(`${lado}Forearm`)!, hombro = h.get(`${lado}UpperArm`)!;
    for (const n of [hombro, codo, mano]) for (let q = n.parent as TransformNode | null; q; q = q.parent as TransformNode | null) if (q === hombro.parent || q === hombro || q === codo) q.computeWorldMatrix(true);
    for (let i = 0; i < 4; i++) for (const n of [codo, hombro]) {
      codo.computeWorldMatrix(true);
      mano.computeWorldMatrix(true);
      const c = n.getAbsolutePosition(), a = mano.getAbsolutePosition().subtract(c).normalize(), b = meta.subtract(c).normalize();
      const eje = Vector3.Cross(a, b), seno = eje.length();
      if (seno < 0.01) continue;
      girar(n, eje.scaleInPlace(1 / seno), Math.min(1.2, Math.atan2(seno, Vector3.Dot(a, b))) * cuanto);
      n.computeWorldMatrix(true);
    }
  }
}
