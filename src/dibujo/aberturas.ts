/**
 * Ventanas, vallas y felpudos. De lejos, el marco y el vidrio van pintados en el frente (`marcos`); de cerca la pared
 * tiene un agujero de verdad (ver corte.ts) y ahí se cuelgan las hojas, los vidrios rotos y las tablas.
 */
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { ALTO_VALLA, ANTEPECHO, DINTEL, LIMPIA, type Valla } from '../reglas/aberturas';
import { crearAzar } from '../reglas/azar';
import type { Ciudad } from '../reglas/ciudad';
import { ABIERTA, CERRADA, ROTA, type Interior, type Ventana } from '../reglas/interiores';
import type { RGB } from './ciudad/ajustes';
import { Lado, Malla, Trozos, type UV } from './ciudad/malla';
import { BAJO_TECHO, type Escena } from './escena';

const NADA: UV = [0, 0, 0, 0], ALTO = DINTEL - ANTEPECHO;
/** El rumbo de una abertura, mirándola desde afuera. */
export const deFrenteA = (q: { x: number; z: number; nx: number; nz: number }) => new Lado(q.x, q.z, -q.nz, q.nx, 1);

/** El marco de cada ventana de una casa, con el vidrio pintado para cuando está lejos. */
export function marcos(m: Malla, ciudad: Ciudad, c: Interior, blanco: UV) {
  const color: RGB = c.clase === 'casa' ? ([[0.95, 0.94, 0.9], [0.45, 0.28, 0.17], [0.32, 0.42, 0.4]] as RGB[])[c.edificio % 3] : [0.8, 0.81, 0.8];
  for (const id of c.ventanas) {
    const v = ciudad.ventanas[id], l = deFrenteA(v), h = v.ancho / 2;
    for (const s of [-1, 1]) l.caja(m, s < 0 ? -h - 0.1 : h, s < 0 ? -h : h + 0.1, ANTEPECHO, DINTEL, -0.1, 0.1, blanco, color);
    l.caja(m, -h - 0.1, h + 0.1, DINTEL, DINTEL + 0.11, -0.1, 0.13, blanco, color);
    l.caja(m, -h - 0.16, h + 0.16, ANTEPECHO - 0.1, ANTEPECHO, -0.1, 0.2, blanco, [0.72, 0.69, 0.63]);
    l.plancha(m, -h, h, ANTEPECHO, DINTEL, 0.05, blanco, [0.17, 0.23, 0.27], [0.36, 0.46, 0.52]);
    l.plancha(m, -0.03, 0.03, ANTEPECHO, DINTEL, 0.07, blanco, color);
  }
}

/** Una caja cerrada por los seis lados menos el de abajo, en el rumbo de `l`. */
function bloque(m: Malla, l: Lado, s0: number, s1: number, y0: number, y1: number, o0: number, o1: number, c: RGB) {
  l.caja(m, s0, s1, y0, y1, o0, o1, NADA, c);
  m.cuadro([l.p(s1, y0, o0), l.p(s0, y0, o0), l.p(s0, y1, o0), l.p(s1, y1, o0)], [-l.nx, 0, -l.nz], NADA, [c[0] * 0.93, c[1] * 0.93, c[2] * 0.93]);
}
function valla(m: Malla, v: Valla) {
  const l = new Lado(v.x, v.z, v.ux, v.uz, v.largo), h = v.largo / 2, r = crearAzar(v.id * 13 + 5), k = 0.88 + r() * 0.2, b = (s0: number, s1: number, y0: number, y1: number, g: number, c: RGB) => bloque(m, l, s0, s1, y0, y1, -g, g, [c[0] * k, c[1] * k, c[2] * k]);
  if (v.tipo === 'tapia') {
    b(-h, h, 0, ALTO_VALLA - 0.08, 0.075, [0.66, 0.42, 0.32]);
    // las juntas de los ladrillos, apenas marcadas, y el remate
    for (const y of [0.24, 0.48, 0.72]) for (const o of [0.078, -0.078]) l.plancha(m, -h, h, y, y + 0.022, o, NADA, [0.5, 0.36, 0.3]);
    b(-h - 0.02, h + 0.02, ALTO_VALLA - 0.08, ALTO_VALLA, 0.11, [0.74, 0.71, 0.66]);
  } else if (v.tipo === 'madera') {
    for (const y of [0.3, 0.76]) b(-h, h, y, y + 0.08, 0.025, [0.5, 0.36, 0.24]);
    const n = Math.max(3, Math.round(v.largo / 0.3));
    for (let i = 0; i < n; i++) { const s = -h + ((i + 0.5) * v.largo) / n, alto = ALTO_VALLA - r() * 0.07; b(s - 0.06, s + 0.06, 0.03, alto, 0.045, [0.62 - r() * 0.08, 0.47 - r() * 0.06, 0.32]); }
  } else {
    for (const s of [-h, 0, h]) b(s - 0.045, s + 0.045, 0, ALTO_VALLA + 0.05, 0.045, [0.42, 0.33, 0.25]);
    for (const y of [0.25, 0.5, 0.75, 0.98]) b(-h, h, y, y + 0.014, 0.007, [0.62, 0.63, 0.62]);
  }
}

interface Colgada { nodo: TransformNode; alto: TransformNode; hojas: TransformNode[]; rota: TransformNode; tablas: TransformNode | null; capas: number; abre: number }

export class Aberturas3D {
  private puestas = new Map<number, Colgada>();
  private solido: StandardMaterial; private vidrio: StandardMaterial;
  private moldes: { marco: Mesh; vidrio: Mesh; astillas: Mesh; piso: Mesh; tabla: Mesh };
  constructor(private e: Escena, private ciudad: Ciudad) {
    const mat = (n: string) => { const m = new StandardMaterial(n, e.escena); m.diffuseColor = new Color3(0.8, 0.8, 0.8); m.specularColor = new Color3(0.04, 0.04, 0.04); m.maxSimultaneousLights = 5; m.backFaceCulling = false; return m; };
    this.solido = mat('abertura');
    this.solido.emissiveColor = new Color3(0.03, 0.03, 0.03);
    this.vidrio = mat('vidrio');
    this.vidrio.alpha = 0.3;
    this.vidrio.specularColor = new Color3(0.5, 0.5, 0.5);
    this.vidrio.emissiveColor = new Color3(0.05, 0.07, 0.08);
    this.moldes = this.armarMoldes();

    const t = new Trozos();
    for (const v of ciudad.vallas) valla(t.en(v.x, v.z), v);
    for (const c of ciudad.interiores) if (c.clase === 'casa') {
      const p = ciudad.puertas[c.puertas[0]], l = deFrenteA(p), m = t.en(p.x, p.z), color = ([[0.42, 0.3, 0.2], [0.3, 0.33, 0.28], [0.45, 0.2, 0.17]] as RGB[])[c.id % 3];
      for (const [w, o0, o1, y, k] of [[0.45, 0.54, 1.06, 0.078, 0.6], [0.41, 0.58, 1.02, 0.082, 1]]) m.cuadro([l.p(-w, y, o0), l.p(w, y, o0), l.p(w, y, o1), l.p(-w, y, o1)], [0, 1, 0], NADA, color.map((q) => q * k));
    }
    t.crear('valla', mat('valla'), e, true);
  }
  private molde(n: string, m: Malla, mat: StandardMaterial) {
    const q = new Mesh(n, this.e.escena), d = new VertexData();
    d.positions = new Float32Array(m.p); d.normals = new Float32Array(m.n); d.colors = new Float32Array(m.c); d.indices = new Uint32Array(m.i);
    d.applyToMesh(q);
    q.material = mat; q.hasVertexAlpha = false; q.isPickable = false;
    q.setEnabled(false);
    return q;
  }
  /** Todo mide 1 de ancho: se estira a lo que mida cada ventana. La hoja va de 0 a medio. */
  private armarMoldes() {
    const l = new Lado(0, 0, 1, 0, 1), y0 = ANTEPECHO, y1 = DINTEL, blanco: RGB = [0.93, 0.93, 0.91];
    const marco = new Malla(), vidrio = new Malla(), astillas = new Malla(), piso = new Malla(), tabla = new Malla();
    for (const [s0, s1, a, b] of [[0, 0.035, y0, y1], [0.465, 0.5, y0, y1], [0, 0.5, y0, y0 + 0.05], [0, 0.5, y1 - 0.05, y1]]) bloque(marco, l, s0, s1, a, b, -0.018, 0.018, blanco);
    l.plancha(vidrio, 0.03, 0.47, y0 + 0.04, y1 - 0.04, 0, NADA, [0.62, 0.8, 0.88], [0.85, 0.95, 1]);
    // pedazos de vidrio que quedaron en el marco: todos apuntan para adentro
    const r = crearAzar(77), pua = (a: [number, number], b: [number, number], c: [number, number]) => { const k = astillas.p.length / 3; for (const [x, y] of [a, b, c]) astillas.punto(x, y, 0, 0, 0, -1, 0, 0, [0.86, 0.96, 1]); astillas.i.push(k, k + 1, k + 2); };
    for (let x = -0.5; x < 0.48;) { const w = 0.06 + r() * 0.09, x1 = Math.min(0.5, x + w); pua([x, y0], [x1, y0], [x + w * r(), y0 + 0.08 + r() * 0.24]); pua([x, y1], [x1, y1], [x + w * r(), y1 - 0.05 - r() * 0.2]); x = x1; }
    for (const s of [-1, 1]) for (let y = y0; y < y1 - 0.05;) { const w = 0.12 + r() * 0.14, b = Math.min(y1, y + w); pua([s * 0.5, y], [s * 0.5, b], [s * (0.5 - 0.05 - r() * 0.13), y + w * r()]); y = b; }
    for (let i = 0; i < 26; i++) { const x = r() - 0.5, z = (r() - 0.5) * 1.7, k = piso.p.length / 3; for (let q = 0; q < 3; q++) { const a = q * 2.1 + r(), d = 0.02 + r() * 0.05; piso.punto(x + Math.cos(a) * d, 0.085, z + Math.sin(a) * d, 0, 1, 0, 0, 0, [0.82, 0.93, 0.97]); } piso.i.push(k, k + 1, k + 2); }
    bloque(tabla, l, -0.5, 0.5, -0.09, 0.09, -0.02, 0.02, [0.56, 0.41, 0.25]);
    for (const s of [-0.44, 0.44]) for (const o of [-0.022, 0.022]) l.plancha(tabla, s - 0.012, s + 0.012, -0.02, 0.02, o, NADA, [0.2, 0.2, 0.2]);
    return { marco: this.molde('hoja de ventana', marco, this.solido), vidrio: this.molde('vidrio', vidrio, this.vidrio), astillas: this.molde('vidrio roto', astillas, this.vidrioRoto()), piso: this.molde('vidrios en el piso', piso, this.solido), tabla: this.molde('tabla de ventana', tabla, this.solido) };
  }
  private vidrioRoto() { const m = this.vidrio.clone('vidrio roto'); m.alpha = 0.62; return m; }
  private copia(m: Mesh, padre: TransformNode) { const q = m.clone(m.name, padre)!; q.setEnabled(true); q.layerMask |= BAJO_TECHO; return q; }

  private colgar(v: Ventana): Colgada {
    const nodo = new TransformNode(`ventana ${v.id}`, this.e.escena), alto = new TransformNode('alto', this.e.escena);
    nodo.position.set(v.x - v.nx * 0.03, 0, v.z - v.nz * 0.03);
    nodo.rotation.y = Math.atan2(-v.uz, v.ux);
    alto.parent = nodo;
    // dos hojas corredizas, una por detrás de la otra
    const hojas = [0, 1].map((i) => {
      const h = new TransformNode('hoja', this.e.escena);
      h.parent = alto;
      h.scaling.x = v.ancho;
      h.position.set(i ? 0 : -v.ancho / 2, 0, i ? 0.025 : -0.025);
      this.copia(this.moldes.marco, h);
      this.copia(this.moldes.vidrio, h);
      return h;
    });
    const rota = new TransformNode('rota', this.e.escena);
    rota.parent = nodo;
    rota.scaling.x = v.ancho;
    this.copia(this.moldes.astillas, alto).scaling.x = v.ancho;
    this.copia(this.moldes.piso, rota);
    return { nodo, alto, hojas, rota, tablas: null, capas: 0, abre: this.ciudad.estadoVentana(v.id) === ABIERTA ? 1 : 0 };
  }
  private clavar(q: Colgada, v: Ventana, capas: number) {
    q.tablas?.dispose();
    q.tablas = null;
    q.capas = capas;
    if (!capas) return;
    const n = (q.tablas = new TransformNode('tablas', this.e.escena));
    n.parent = q.alto;
    for (let c = 0; c < capas; c++) for (const [i, y] of [0.16, 0.58, 0.98].entries()) for (const lado of c ? [-1, 1] : [1, -1]) {
      const t = this.copia(this.moldes.tabla, n);
      t.scaling.x = v.ancho + 0.34;
      t.position.set(0, ANTEPECHO + y * ALTO * 0.95 + c * 0.11 - 0.05, lado * (0.17 + c * 0.03));
      t.rotation.z = (((v.id + i * 2 + c * 3) % 5) - 2) * 0.035;
    }
  }
  /** `con`: las ventanas donde la pared está abierta. `tope`: hasta qué altura se ve la pared de cada una. */
  animar(dt: number, con: readonly number[], tablas: ReadonlyMap<number, number>, tope: (v: Ventana) => number) {
    const van = new Set(con);
    for (const [id, q] of this.puestas) if (!van.has(id)) { q.nodo.dispose(false, false); this.puestas.delete(id); }
    for (const id of con) {
      const v = this.ciudad.ventanas[id], estado = this.ciudad.estadoVentana(id), capas = tablas.get(id) ?? 0;
      let q = this.puestas.get(id);
      if (!q) this.puestas.set(id, (q = this.colgar(v)));
      if (q.capas !== capas) this.clavar(q, v, capas);
      q.abre += (+(estado === ABIERTA) - q.abre) * Math.min(1, dt * 8);
      q.hojas[1].position.x = -(v.ancho / 2) * 0.93 * q.abre;
      const entera = estado === CERRADA || estado === ABIERTA;
      for (const h of q.hojas) h.setEnabled(entera);
      q.alto.getChildMeshes(true).forEach((m) => m.setEnabled(estado === ROTA));   // las astillas
      q.rota.setEnabled(estado === ROTA || estado === LIMPIA);
      // con la pared baja queda apenas asomada, arriba del muro: así se sabe cómo está
      const k = tope(v) < DINTEL ? 0.14 : 1;
      q.alto.scaling.y = k;
      q.alto.position.y = ANTEPECHO * (1 - k) + (k < 1 ? 0.06 : 0);
    }
  }
  limpiar() { for (const q of this.puestas.values()) q.nodo.dispose(false, false); this.puestas.clear(); }
}
