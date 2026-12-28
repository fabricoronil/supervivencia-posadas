/**
 * Lo que cambia adentro de las casas mientras se juega: muebles que quedaron abiertos, teles, velas y el fuego de la
 * cocina; las ventanas iluminadas que se ven desde la calle; y cómo se acomoda el cuerpo de quien se sienta o se acuesta.
 */
import { Constants } from '@babylonjs/core/Engines/constants';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { enDibujo } from '../reglas/altura';
import type { Brillo } from '../reglas/hogar';
import type { Interior, Mueble } from '../reglas/interiores';
import type { RGB } from './ciudad/ajustes';
import { Lado, Malla, obra } from './ciudad/malla';
import { piezaDe } from './ciudad/muebles';
import type { Ciudad3D } from './ciudad3d';
import { alturas, CorteDeVista } from './corte';
import { BAJO_TECHO, type Escena } from './escena';
import { girar } from './gestos';
import type { Persona3D } from './personajes';

const PISO = 0.056, NADA = [0, 0, 0, 0] as const, FRIO: RGB = [0.86, 0.95, 1], HUECO: RGB = [0.1, 0.075, 0.055];
export interface Abierto { m: Mueble; tipo: string; lleno: boolean }

/** Dibuja abierto lo que ya se revisó: adentro se ve lo que queda, y la puerta o el cajón, afuera. */
function abrir(m: Malla, { m: q, tipo, lleno }: Abierto, luz: boolean) {
  const b = piezaDe(m, q, PISO), a = q.w / 2, z = q.f / 2, cosas: RGB[] = [[0.78, 0.16, 0.13], [0.92, 0.7, 0.15], [0.17, 0.42, 0.67], [0.24, 0.52, 0.27]];
  if (tipo === 'heladera') {
    const c: RGB = luz ? FRIO : [0.5, 0.52, 0.54];
    b(-a + 0.04, a - 0.04, 0.12, 1.14, z + 0.006, z + 0.012, c);
    for (const y of [0.4, 0.75]) b(-a + 0.04, a - 0.04, y, y + 0.02, z + 0.012, z + 0.03, [0.6, 0.66, 0.7]);
    if (lleno) for (const [k, x] of [-0.22, -0.08, 0.08, 0.2].entries()) b(x - 0.045, x + 0.045, k % 2 ? 0.77 : 0.42, k % 2 ? 0.98 : 0.6, z + 0.012, z + 0.05, cosas[k]);
    b(a - 0.05, a, 0.08, 1.17, z, z + q.w * 0.92, [0.92, 0.92, 0.9]);   // la puerta, bien abierta
    for (const y of [0.3, 0.7]) b(a - 0.12, a - 0.05, y, y + 0.05, z + 0.08, z + q.w * 0.8, [0.75, 0.8, 0.83]);
  } else if (tipo === 'ropero') {
    b(-a + 0.05, a - 0.05, 0.14, 1.96, z + 0.021, z + 0.026, HUECO);
    b(-a + 0.06, a - 0.06, 1.78, 1.81, z + 0.026, z + 0.05, [0.6, 0.62, 0.64]);
    for (let k = 0; k < (lleno ? 6 : 2); k++) { const x = -a + 0.2 + k * ((q.w - 0.4) / 5); b(x - 0.07, x + 0.07, 0.8 + (k % 3) * 0.12, 1.76, z + 0.026, z + 0.06, k % 2 ? cosas[(k + 1) % 4] : [0.6, 0.58, 0.54]); }
    for (const s of [-1, 1]) b(s < 0 ? -a : a - 0.03, s < 0 ? -a + 0.03 : a, 0.12, 1.98, z, z + q.w * 0.42, [0.52, 0.36, 0.22]);
  } else if (tipo === 'lavarropas') {
    b(-0.15, 0.15, 0.29, 0.59, z + 0.02, z + 0.026, [0.05, 0.05, 0.06]); b(0.2, 0.23, 0.26, 0.62, z + 0.02, z + 0.36, [0.75, 0.78, 0.8]);
    if (lleno) b(-0.1, 0.06, 0.3, 0.4, z + 0.026, z + 0.12, cosas[2]);
  } else if (tipo === 'banio') { b(-a + 0.03, a - 0.03, 1.28, 1.82, -z + 0.09, -z + 0.1, [0.8, 0.84, 0.85]); if (lleno) for (const x of [-0.12, 0, 0.12]) b(x - 0.03, x + 0.03, 1.5, 1.62, -z + 0.1, -z + 0.13, [0.62, 0.83, 0.88]); b(-a - 0.02, -a + 0.01, 1.26, 1.84, -z + 0.1, -z + 0.1 + q.w * 0.8, [0.93, 0.93, 0.9]); }
  else if (q.t === 'mesada' || q.t === 'alacena') { const y0 = q.t === 'mesada' ? 1.47 : 0.1, d = q.t === 'mesada' ? -z + 0.32 : z; for (const x of [-a + 0.02, 0.02]) { if (q.t === 'mesada') b(x, x + a - 0.04, y0 + 0.02, 2.02, d + 0.002, d + 0.008, HUECO); b(x, x + 0.02, y0, Math.min(2.05, y0 + 0.62), d, d + a * 0.7, [0.62, 0.46, 0.3]); } if (lleno && q.t === 'mesada') for (let k = 0; k < 4; k++) b(-a + 0.12 + k * 0.4, -a + 0.22 + k * 0.4, 1.5, 1.68, d + 0.008, d + 0.04, cosas[k]); }
  else if (['mesaluz', 'comoda', 'escritorio', 'archivo'].includes(q.t)) {   // un cajón afuera
    const [y0, y1, x0, x1] = q.t === 'mesaluz' ? [0.3, 0.46, -a + 0.04, a - 0.04] : q.t === 'comoda' ? [0.62, 0.84, -a + 0.03, -0.02] : q.t === 'archivo' ? [0.69, 0.98, -a + 0.02, -0.02] : [0.5, 0.68, -a + 0.02, -a + 0.38];
    b(x0, x1, y0, y1, z, z + 0.26, [0.6, 0.44, 0.28], [0.16, 0.11, 0.07]); if (lleno) b(x0 + 0.05, x0 + 0.2, y1 - 0.01, y1 + 0.03, z + 0.05, z + 0.2, cosas[1]);
  } else if (tipo === 'valija') { b(0.06, a - 0.05, 0.2, 0.3, 0.02, 0.26, lleno ? cosas[0] : HUECO); b(0.3, a + 0.1, 0, 0.05, 0.34, 0.62, cosas[2]); }
  else { b(-0.22, 0.05, 0, 0.16, z + 0.08, z + 0.3, [0.68, 0.5, 0.31], [0.3, 0.21, 0.12]); if (lleno) b(-0.15, -0.02, 0.1, 0.22, z + 0.12, z + 0.24, cosas[0]); }   // lo que se corrió para mirar atrás
}
/** Dónde se apoya quien usa un mueble: el asiento más cercano a donde está parado. y: alto del asiento. */
export function asiento(m: Mueble, x: number, z: number, acostado: boolean): { x: number; y: number; z: number; r: number } {
  const en = (lx: number, lz: number, y: number, r = m.r) => ({ x: m.x + Math.cos(m.r) * lx + Math.sin(m.r) * lz, z: m.z - Math.sin(m.r) * lx + Math.cos(m.r) * lz, y, r });
  if (acostado) return en(m.w > 1.2 ? -m.w / 4 : 0, -m.f / 2 + 1.92, { catre: 0.56, cama: 0.56, camilla: 0.79, colchon: 0.24 }[m.t as 'cama'] ?? 0.56);
  const l = m.t === 'sofa' ? [en(-m.w / 4, 0.06, 0.52), en(m.w / 4, 0.06, 0.52)]
    : m.t === 'sillas' ? Array.from({ length: Math.round(m.w / 0.55) }, (_, k) => en(-m.w / 2 + 0.27 + k * 0.55, 0, 0.47))
      : m.t === 'mesa' ? [0, 1].slice(0, m.w > 1.2 ? 2 : 1).flatMap((k) => [1, -1].filter((s) => s > 0 || m.e < 0.85).map((s) => en((k - ((m.w > 1.2 ? 2 : 1) - 1) / 2) * 0.62, s * (m.f / 2 + 0.16), 0.47, m.r + (s > 0 ? Math.PI : 0))))
        : [en(0, 0.05, m.t === 'sillon' ? 0.53 : m.t === 'inodoro' ? 0.42 : 0.46)];
  return l.sort((p, q) => Math.hypot(p.x - x, p.z - z) - Math.hypot(q.x - x, q.z - z))[0];
}
export interface Pose { x: number; y: number; z: number; r: number; acostado: boolean }

export class Hogar3D {
  private brillo: StandardMaterial; private charco: StandardMaterial; private fuego: StandardMaterial; private cosas: StandardMaterial;
  private ventanas: Mesh[] = []; private abiertos = new Map<number, { firma: string; mallas: Mesh[] }>();
  poses = new Map<string, Pose>();
  constructor(private e: Escena, private c3: Ciudad3D, private persona: (id: string) => Persona3D | undefined) {
    const mat = (n: string) => { const m = new StandardMaterial(n, e.escena); m.specularColor = Color3.Black(); m.backFaceCulling = false; m.maxSimultaneousLights = 5; return m; };
    this.brillo = mat('ventana con luz'); this.brillo.disableLighting = true; this.brillo.emissiveColor = Color3.Black(); new CorteDeVista(this.brillo, 'edificio');
    this.charco = mat('luz en la vereda'); this.charco.disableLighting = true; this.charco.emissiveColor = Color3.Black(); this.charco.alphaMode = Constants.ALPHA_ADD; this.charco.disableDepthWrite = true;
    // el nombre importa: así vision.ts los trata como lo demás de adentro
    this.cosas = mat('mueble abierto'); this.cosas.diffuseColor = new Color3(0.76, 0.76, 0.76); this.cosas.emissiveColor = new Color3(0.03, 0.03, 0.03); new CorteDeVista(this.cosas);
    this.fuego = mat('mueble prendido'); this.fuego.disableLighting = true; this.fuego.emissiveColor = new Color3(1, 1, 1); new CorteDeVista(this.fuego);
    e.escena.onAfterAnimationsObservable.add(() => this.acomodar());
  }
  private malla(nombre: string, m: Malla, mat: StandardMaterial, alfa = false) {
    const q = new Mesh(nombre, this.e.escena), d = new VertexData();
    d.positions = new Float32Array(m.p); d.normals = new Float32Array(m.n); d.uvs = new Float32Array(m.u); d.colors = new Float32Array(m.c); d.indices = new Uint32Array(m.i); d.applyToMesh(q);
    if (m.k.length) q.setVerticesData('corteDato', new Float32Array(m.k), false, 1);
    q.material = mat; q.hasVertexAlpha = alfa; q.isPickable = false; q.receiveShadows = false; q.freezeWorldMatrix();
    return q;
  }
  /** Las ventanas con luz de las casas de alrededor. Se arma de nuevo solo cuando alguna cambia. */
  iluminar(l: { casa: Interior; b: Brillo; vela: boolean; /** la pared está abierta: se ve el cuarto, no hace falta pintar la luz */ hueco: boolean }[]) {
    for (const q of this.ventanas) q.dispose();
    this.ventanas = [];
    if (!l.length) return;
    const v = new Malla(), s = new Malla();
    for (const { casa, b, vela, hueco } of l) {
      const { y, x: dx, z: dz } = enDibujo(b.x, b.z), lado = new Lado(dx, dz, -b.nz, b.nx, 1), w = b.ancho / 2, k = vela ? 0.45 : 1, c: RGB = [1 * k, 0.76 * k, 0.42 * k], arriba: RGB = [1 * k, 0.86 * k, 0.58 * k];
      obra.id = alturas.de(casa.p); obra.alto = 99; obra.muro = true;
      if (!hueco) {
        const marco: RGB = [0.12, 0.08, 0.05];
        lado.plancha(v, -w, w, y + 1.02, y + 2.12, 0.05, NADA, c, arriba);
        for (const q of [-w, -0.02, w - 0.04]) lado.plancha(v, q, q + 0.04, y + 1.02, y + 2.12, 0.06, NADA, marco);
        for (const q of [1, 1.56, 2.1]) lado.plancha(v, -w, w, y + q, y + q + 0.04, 0.06, NADA, marco);
      }
      obra.id = 0; obra.muro = false;
      if (y > 0.5) continue;
      // el reflejo en la vereda: fuerte contra la pared y nada más lejos
      const lejos = vela ? 1.4 : 3.4, base = s.p.length / 3, p = (a: number, o: number, luz: number) => s.punto(...((q) => [q[0], 0.075, q[2]] as [number, number, number])(lado.p(a, 0, o)), 0, 1, 0, 0, 0, [c[0] * luz, c[1] * luz, c[2] * luz, luz]);
      p(-w, 0.12, 0.42 * k); p(w, 0.12, 0.42 * k); p(w * 2.6, lejos, 0); p(-w * 2.6, lejos, 0); p(-w * 1.6, 0.12, 0); p(w * 1.6, 0.12, 0);
      s.i.push(base, base + 1, base + 2, base, base + 2, base + 3, base, base + 3, base + 4, base + 1, base + 5, base + 2);
    }
    obra.id = 0; obra.muro = false;
    if (v.i.length) this.ventanas.push(this.malla('ventanas con luz', v, this.brillo));
    if (s.i.length) this.ventanas.push(this.malla('luz en la vereda', s, this.charco, true));
  }
  /** `n`: qué tan de noche es. De día una lámpara no se nota. */
  noche(n: number) { const k = Math.max(0, n - 0.15) / 0.85; this.brillo.emissiveColor.set(k, k, k); this.charco.emissiveColor.set(k, k, k); for (const q of this.ventanas) q.setEnabled(k > 0.03); }
  /** Lo que se mueve o brilla en una casa armada. `firma` cambia cuando cambia algo. */
  poner({ id: casa, caja }: Interior, firma: string, armar: () => { abiertos: Abierto[]; teles: Mueble[]; velas: { x: number; z: number }[]; fuegos: Mueble[]; luz: boolean }) {
    const antes = this.abiertos.get(casa);
    if (antes?.firma === firma) return;
    for (const q of antes?.mallas ?? []) q.dispose();
    const { abiertos, teles, velas, fuegos, luz } = armar(), o = new Malla(), f = new Malla();
    for (const q of abiertos) { abrir(o, q, luz); if (q.tipo === 'heladera' && luz) piezaDe(f, q.m, PISO)(-0.2, 0.2, 1.08, 1.12, q.m.f / 2 + 0.013, q.m.f / 2 + 0.03, [1, 1, 0.95]); }
    for (const q of teles) { const b = piezaDe(f, q, PISO), a = q.w / 2; if (q.t === 'tele') { b(-a * 0.68, a * 0.68, 0.59, 1.12, 0.036, 0.042, [0.3, 0.45, 0.7], [0.55, 0.65, 0.8]); b(-a * 0.4, -a * 0.1, 0.62, 0.95, 0.043, 0.046, [0.85, 0.7, 0.5]); b(-a * 0.6, a * 0.6, 0.6, 0.67, 0.043, 0.047, [0.75, 0.12, 0.1]); } else b(-0.05, 0.05, 0.8, 0.85, 0.101, 0.112, [1, 0.85, 0.4]); }
    for (const q of velas) { const b = piezaDe(o, { ...q, r: 0 }, PISO), l = piezaDe(f, { ...q, r: 0 }, PISO); b(-0.07, 0.07, 0, 0.015, -0.07, 0.07, [0.6, 0.6, 0.58]); b(-0.025, 0.025, 0.015, 0.2, -0.025, 0.025, [0.94, 0.9, 0.8]); l(-0.014, 0.014, 0.21, 0.27, -0.014, 0.014, [1, 0.7, 0.22]); }
    for (const q of fuegos) { const b = piezaDe(f, q, PISO); if (q.t === 'hornalla') for (const [x, z] of [[-0.15, -0.14], [0.15, 0.14]]) { b(x - 0.08, x + 0.08, 0.925, 0.945, z - 0.08, z + 0.08, [0.25, 0.5, 1]); b(x - 0.05, x + 0.05, 0.945, 0.96, z - 0.05, z + 0.05, [0.6, 0.8, 1]); } else for (let k = 0; k < 6; k++) b(-0.42 + k * 0.14, -0.33 + k * 0.14, 0.64, 0.74 + (k % 3) * 0.04, -0.12 + (k % 2) * 0.12, -0.02 + (k % 2) * 0.12, [1, 0.38 + (k % 2) * 0.2, 0.08]); }
    const mallas = [[o, this.cosas], [f, this.fuego]].filter(([q]) => (q as Malla).i.length).map(([q, mat]) => { const r = this.malla('muebles abiertos', q as Malla, mat as StandardMaterial); const p = enDibujo(caja.cx, caja.cz); r.unfreezeWorldMatrix(); r.position.set(p.x - caja.cx, p.y, p.z - caja.cz); r.layerMask |= BAJO_TECHO; r.setEnabled(false); return r; });
    this.abiertos.set(casa, { firma, mallas });
  }
  mostrar() {
    for (const [casa, q] of this.abiertos) {
      const como = this.c3.interiores.como(casa);
      if (!como) { for (const m of q.mallas) m.dispose(); this.abiertos.delete(casa); continue; }
      for (const m of q.mallas) m.setEnabled(como === 'entera');
    }
  }
  // ---------- el cuerpo
  private huesos = new WeakMap<Persona3D, Record<string, TransformNode>>();
  /** Después de cada movimiento, dobla las piernas del que está sentado o acuesta al que duerme. */
  private acomodar() {
    for (const [id, q] of this.poses) {
      const p = this.persona(id);
      if (!p || p.muerto || !p.nodo.isEnabled()) continue;
      let h = this.huesos.get(p);
      if (!h) this.huesos.set(p, (h = Object.fromEntries((p.nodo.getDescendants(false) as TransformNode[]).map((n) => [n.name.replace(/^Bip01/, ''), n]))));
      const { x, y, z } = enDibujo(q.x, q.z);
      if (q.acostado) { p.nodo.position.set(x, y + PISO + q.y + 0.13, z); p.nodo.rotation.set(-Math.PI / 2, q.r, 0); continue; }
      p.nodo.position.set(x, y + PISO + q.y - 0.83, z);
      p.nodo.rotation.set(0, q.r, 0);
      if (!h.LThigh || !h.LCalf) continue;
      p.nodo.computeWorldMatrix(true);
      const eje = new Vector3(Math.cos(q.r), 0, -Math.sin(q.r)), doblar = (n: string, a: number) => { const t = h![n]; if (!t) return; for (let k = t.parent as TransformNode | null; k; k = k.parent as TransformNode | null) k.computeWorldMatrix(); girar(t, eje, a); t.computeWorldMatrix(true); };
      for (const l of ['L', 'R']) { doblar(`${l}Thigh`, -1.45); doblar(`${l}Calf`, 1.4); doblar(`${l}UpperArm`, -0.45); doblar(`${l}Forearm`, -0.55); }
    }
  }
  terminar() {
    for (const q of this.ventanas) q.dispose();
    this.ventanas = [];
    for (const q of this.abiertos.values()) for (const m of q.mallas) m.dispose();
    this.abiertos.clear();
    this.poses.clear();
  }
}
