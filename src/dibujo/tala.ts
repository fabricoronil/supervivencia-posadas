/**
 * Los árboles que se talan. En la ciudad se dibujan de a cientos en una sola pieza por zona: acá se esconde uno solo,
 * se lo hace caer con una copia, y quedan el tocón y los troncos.
 */
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { InstancedMesh } from '@babylonjs/core/Meshes/instancedMesh';
import type { Ciudad } from '../reglas/ciudad';
import { tamano, troncoEn } from '../reglas/sistemas/armas';
import { copiar, TROZO } from './ciudad/malla';
import type { Escena } from './escena';

const CAE = 1.5, QUEDA = 2.2, SE_VA = 0.6, CORTE = 0.33, VISTA = 75;   // segundos y metros
interface Pieza { m: Mesh; i: number }
interface Caida { r: number; t: number; copias: { m: Mesh; base: Matrix; b: Float32Array }[]; golpeo: boolean }

export class Tala {
  /** Las matrices de cada pieza que se tocó: el motor no las devuelve una vez que están en la placa de video. */
  private listas = new Map<Mesh, Float32Array>();
  private piezas = new Map<number, Pieza[]>();
  private enteras = new Map<number, Float32Array[]>();
  private caidas = new Map<number, Caida>();
  private estado = new Map<number, { r: number; n: number; puestos: InstancedMesh[] }>();
  private tocon: Mesh;
  private tronco: Mesh;
  private solidos = new Map<StandardMaterial, StandardMaterial>();
  private espera = 0;
  constructor(private e: Escena, private ciudad: Ciudad, private alPegar: (id: number, r: number) => void) {
    const m = new StandardMaterial('madera cortada', e.escena), corteza = new Color4(0.36, 0.3, 0.25, 1), claro = new Color4(0.86, 0.68, 0.44, 1);
    m.specularColor = new Color3(0.04, 0.04, 0.04);
    m.maxSimultaneousLights = 5;
    const molde = (n: string, height: number, diameterBottom: number, diameterTop: number) => {
      const q = CreateCylinder(n, { height, diameterBottom, diameterTop, tessellation: 9, faceColors: [claro, corteza, claro] }, e.escena);
      q.material = m;
      q.isVisible = false;
      q.isPickable = false;
      q.receiveShadows = true;
      return q;
    };
    this.tocon = molde('tocon', CORTE, 0.38, 0.33);
    this.tronco = molde('tronco cortado', 1.35, 0.33, 0.29);
  }
  /** Las piezas de la ciudad donde está dibujado este árbol, y en qué lugar de su lista. */
  private buscar(id: number) {
    let l = this.piezas.get(id);
    if (l) return l;
    const a = this.ciudad.adornos[id], k = `${Math.floor(a.x / TROZO)},${Math.floor(a.z / TROZO)}`, nombres = new Set(a.t === 'palma' ? [`tronco palma ${k}`, `copa palma ${k}`] : [`tronco ${k}`, `copa ${k}`]);
    l = [];
    for (const m of this.e.escena.meshes) {
      if (!(m instanceof Mesh) || !nombres.has(m.name) || !m.thinInstanceCount) continue;
      let b = this.listas.get(m);
      if (!b) { const w = m.thinInstanceGetWorldMatrices(); b = new Float32Array(w.length * 16); w.forEach((q, i) => q.copyToArray(b!, i * 16)); }
      for (let i = 0; i < b.length / 16; i++) if (Math.abs(b[i * 16 + 12] - a.x) < 0.01 && Math.abs(b[i * 16 + 14] - a.z) < 0.01) { l.push({ m, i }); this.listas.set(m, b); break; }
    }
    this.piezas.set(id, l);
    this.enteras.set(id, l.map(({ m, i }) => this.listas.get(m)!.slice(i * 16, i * 16 + 16)));
    return l;
  }
  private mostrar(id: number, si: boolean) {
    const l = this.buscar(id), enteras = this.enteras.get(id)!;
    l.forEach(({ m, i }, n) => {
      const b = this.listas.get(m)!;
      if (si) b.set(enteras[n], i * 16); else for (const k of [0, 1, 2, 4, 5, 6, 8, 9, 10]) b[i * 16 + k] = 0;
      m.thinInstanceSetBuffer('matrix', b, 16, true);
    });
  }
  /** El mismo material, sin volverse transparente al tapar al personaje: el que cae se tiene que ver entero. */
  private entero(m: StandardMaterial) {
    let q = this.solidos.get(m);
    if (q) return q;
    q = new StandardMaterial(`${m.name} entero`, this.e.escena);
    q.diffuseTexture = m.diffuseTexture;
    q.diffuseColor = m.diffuseColor;
    q.specularColor = m.specularColor;
    q.emissiveColor = m.emissiveColor;
    q.useAlphaFromDiffuseTexture = m.useAlphaFromDiffuseTexture;
    q.transparencyMode = m.transparencyMode;
    q.alphaCutOff = m.alphaCutOff;
    q.backFaceCulling = m.backFaceCulling;
    q.twoSidedLighting = m.twoSidedLighting;
    q.maxSimultaneousLights = m.maxSimultaneousLights;
    this.solidos.set(m, q);
    return q;
  }
  /** `cayendo`: se lo ve caer. Si no, ya estaba en el piso. */
  poner(id: number, r: number, n: number, cayendo: boolean) {
    const antes = this.estado.get(id);
    if (antes) { if (antes.n !== n) { antes.n = n; this.guardar(antes); } return; }
    if (cayendo) {
      const l = this.buscar(id), enteras = this.enteras.get(id)!;
      this.caidas.set(id, { r, t: 0, golpeo: false, copias: l.map(({ m }, k) => {
        const c = copiar(m, 'arbol que cae', this.e), b = new Float32Array(enteras[k]);
        c.thinInstanceSetBuffer('matrix', b, 16, false);
        c.material = this.entero(m.material as StandardMaterial);
        c.isPickable = false;
        c.receiveShadows = true;
        c.alwaysSelectAsActiveMesh = true;
        this.e.sombras.addShadowCaster(c, false);
        return { m: c, base: Matrix.FromArray(enteras[k]), b };
      }) });
    }
    this.mostrar(id, false);
    this.estado.set(id, { r, n, puestos: [] });
    this.espera = 0;
  }
  sacar(id: number) {
    const s = this.estado.get(id);
    if (!s) return;
    this.guardar(s);
    this.soltar(id);
    this.estado.delete(id);
    this.mostrar(id, true);
  }
  get ids() { return this.estado.keys(); }
  cayendo(id: number) { return this.caidas.has(id); }
  private guardar(s: { puestos: InstancedMesh[] }) { for (const p of s.puestos) { this.e.sombras.removeShadowCaster(p, false); p.dispose(); } s.puestos = []; this.espera = 0; }
  private soltar(id: number) {
    for (const { m } of this.caidas.get(id)?.copias ?? []) { this.e.sombras.removeShadowCaster(m, false); m.dispose(); }
    this.caidas.delete(id);
  }

  animar(dt: number, yo: { x: number; z: number }) {
    for (const [id, c] of this.caidas) this.caer(id, c, dt);
    if ((this.espera -= dt) > 0) return;
    this.espera = 0.4;
    for (const [id, s] of this.estado) {
      const a = this.ciudad.adornos[id], cerca = Math.hypot(a.x - yo.x, a.z - yo.z) < VISTA, faltan = 1 + (this.caidas.has(id) ? 0 : s.n);
      if (!cerca ? s.puestos.length > 0 : s.puestos.length !== faltan) this.guardar(s);
      if (cerca && !s.puestos.length) this.dejar(id, s, faltan);
    }
  }
  private dejar(id: number, s: { r: number; puestos: InstancedMesh[] }, faltan: number) {
    const a = this.ciudad.adornos[id], k = tamano(a);
    const nuevo = (m: Mesh) => { const q = m.createInstance(`${m.name} ${id}`); q.isPickable = false; this.e.sombras.addShadowCaster(q, false); s.puestos.push(q); return q; };
    const t = nuevo(this.tocon);
    t.position.set(a.x, 0.03 + CORTE / 2, a.z);
    t.scaling.set(k, 1, k);
    for (let n = 0; n < faltan - 1; n++) {
      const p = troncoEn(a, s.r, n), q = nuevo(this.tronco), g = 0.85 + (k - 0.85) * 0.5;
      q.position.set(p.x + Math.sin(id + n) * 0.1, 0.05 + 0.15 * g, p.z + Math.cos(id * 3 + n) * 0.1);
      q.scaling.set(g, 1, g);
      q.rotation.set(Math.PI / 2, s.r + Math.sin(id * 7 + n * 5) * 0.16, 0);
    }
  }
  private caer(id: number, c: Caida, dt: number) {
    const a = this.ciudad.adornos[id];
    c.t += dt;
    if (c.t > CAE + QUEDA + SE_VA) { this.soltar(id); this.espera = 0; return; }
    // primero cede despacio, después se viene abajo; al pegar rebota apenas
    const f = Math.min(1, c.t / CAE), despues = Math.max(0, c.t - CAE), angulo = 1.52 * f ** 2.6 - (despues ? Math.abs(Math.sin(despues * 9)) * 0.05 * Math.exp(-despues * 5) : 0);
    const eje = new Vector3(Math.cos(c.r), 0, -Math.sin(c.r)), chico = Math.max(0.001, 1 - Math.max(0, despues - QUEDA) / SE_VA);
    const giro = Matrix.Translation(-a.x, -CORTE, -a.z).multiply(Matrix.FromQuaternionToRef(Quaternion.RotationAxis(eje, angulo), new Matrix())).multiply(Matrix.Scaling(chico, chico, chico)).multiply(Matrix.Translation(a.x, CORTE * chico + 0.02, a.z));
    for (const q of c.copias) { q.base.multiply(giro).copyToArray(q.b); q.m.thinInstanceBufferUpdated('matrix'); }
    if (f >= 1 && !c.golpeo) { c.golpeo = true; this.alPegar(id, c.r); }
  }
  limpiar() { for (const id of [...this.estado.keys()]) this.sacar(id); }
}
