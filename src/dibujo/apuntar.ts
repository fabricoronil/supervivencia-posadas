/** La pose de quien tiene un arma de fuego: brazos al frente, el arma derecha en las manos y el culatazo de cada tiro. */
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { girar } from './gestos';
import type { Persona3D } from './personajes';

interface Pose { huesos: Record<string, TransformNode>; padres: TransformNode[]; baja: number; retroceso: number; puesta: boolean }
const poses = new WeakMap<Persona3D, Pose>();
const HUESOS = ['RUpperArm', 'RForearm', 'RHand', 'LUpperArm', 'LForearm', 'LHand'];

function poseDe(p: Persona3D) {
  let q = poses.get(p);
  if (q) return q;
  const huesos: Pose['huesos'] = {};
  for (const n of p.nodo.getDescendants(false)) for (const h of HUESOS) if (n.name === h || n.name === `Bip01${h}`) huesos[h] = n as TransformNode;
  const padres: TransformNode[] = [];
  for (let n = huesos.RUpperArm?.parent as TransformNode | null; n; n = n.parent as TransformNode | null) padres.unshift(n);
  for (let n = huesos.LUpperArm?.parent as TransformNode | null, resto: TransformNode[] = []; n; n = n.parent as TransformNode | null) { if (padres.includes(n)) { padres.push(...resto); break; } resto.unshift(n); }
  poses.set(p, (q = { huesos, padres, baja: 0, retroceso: 0, puesta: false }));
  return q;
}
/** Gira un hueso hasta que el siguiente quede en esa dirección. */
function dirigir(hueso: TransformNode, sigue: TransformNode, hacia: Vector3) {
  const de = hueso.computeWorldMatrix(true).getTranslation(), va = sigue.computeWorldMatrix(true).getTranslation().subtract(de).normalize(), meta = hacia.normalizeToNew();
  const eje = Vector3.Cross(va, meta), l = eje.length();
  if (l > 1e-4) girar(hueso, eje.scaleInPlace(1 / l), Math.atan2(l, Vector3.Dot(va, meta)));
  hueso.computeWorldMatrix(true);
  sigue.computeWorldMatrix(true);
}
export function culatazo(p: Persona3D, fuerza: number) { poseDe(p).retroceso = fuerza; }

/** Se llama después de las animaciones de cada cuadro. */
export function posar(p: Persona3D, dt: number) {
  const larga = p.armaId === 'escopeta', q = poseDe(p), { huesos: h } = q, arma = p.armaMalla;
  if (!arma || !p.mano || !h.RUpperArm || !h.LUpperArm || !(larga || p.armaId === 'pistola')) return;
  const libre = p.muerto || p.anim === 'saquear';
  if (libre) {
    if (q.puesta) { q.puesta = false; arma.parent = p.mano; arma.position.set(0.09, 0.02, 0); arma.rotationQuaternion = null; arma.rotation.set(Math.PI / 2, 0, 0); }
    return;
  }
  q.puesta = true;
  q.baja += ((p.anim === 'correr' ? 1 : 0) - q.baja) * Math.min(1, dt * 9);
  q.retroceso = Math.max(0, q.retroceso - dt * 5.5);
  p.nodo.computeWorldMatrix(true);
  for (const n of q.padres) n.computeWorldMatrix(true);
  const r = p.nodo.rotation.y, golpe = Math.sin(Math.min(1, q.retroceso) * Math.PI * 0.5), b = q.baja;
  /** adelante, arriba, hacia la derecha */
  const d = (f: number, y: number, l: number) => new Vector3(Math.sin(r) * f + Math.cos(r) * l, y, Math.cos(r) * f - Math.sin(r) * l);
  const cruza = (a: Vector3, c: Vector3) => Vector3.Lerp(a, c, b);
  if (larga) {
    dirigir(h.RUpperArm, h.RForearm, cruza(d(0.25, -0.75, 0.55), d(0.1, -0.95, 0.3)));
    dirigir(h.RForearm, h.RHand, cruza(d(0.85, 0.42 + golpe * 0.2, -0.5), d(0.8, -0.1, -0.45)));
  } else {
    dirigir(h.RUpperArm, h.RForearm, cruza(d(0.86, -0.36 + golpe * 0.2, -0.12), d(0.45, -0.85, 0.1)));
    dirigir(h.RForearm, h.RHand, cruza(d(0.95, 0.12 + golpe * 0.5, -0.3), d(0.75, -0.6, -0.3)));
  }
  const punta = cruza(d(1, golpe * (larga ? 0.18 : 0.4), 0), larga ? d(0.75, -0.45, -0.5) : d(0.7, -0.75, 0)).normalize();
  const mano = h.RHand.getAbsolutePosition().add(d(0.05 - golpe * 0.06, larga ? 0.02 : 0.03, -0.01));
  // la otra mano va a la corredera, o acompaña a la que empuña
  const apoyo = larga ? mano.add(punta.scale(0.36)) : mano.add(d(0, -0.04, -0.03));
  const hombro = h.LUpperArm.computeWorldMatrix(true).getTranslation(), falta = apoyo.subtract(hombro);
  dirigir(h.LUpperArm, h.LForearm, falta.normalize().add(d(0, -0.55, -0.25)));
  dirigir(h.LForearm, h.LHand, apoyo.subtract(h.LForearm.getAbsolutePosition()));
  // el arma cuelga de la persona y no de la mano, así queda derecha
  if (arma.parent !== p.nodo) arma.parent = p.nodo;
  const adentro = Matrix.Invert(p.nodo.getWorldMatrix()), en = Vector3.TransformCoordinates(mano, adentro), va = Vector3.TransformNormal(punta, adentro);
  arma.position.copyFrom(en);
  arma.rotationQuaternion = null;
  arma.rotation.set(Math.PI / 2 - Math.asin(Math.max(-1, Math.min(1, va.y))), Math.atan2(va.x, va.z), 0);
  arma.computeWorldMatrix(true);
}
