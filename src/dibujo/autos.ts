/** Los autos en pantalla: los estacionados, que casi no cuestan nada, y los que alguien está usando, con ruedas que giran. */
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { AUTOS, PINTURAS_POR_MODELO } from '../reglas/autos';
import { desempacar } from '../reglas/averias';
import { abollar, desinflar, Humo } from './roturas';
import type { Ciudad } from '../reglas/ciudad';
import type { Foto } from '../reglas/mundo';
import type { Escena } from './escena';
import { copiar, TROZO } from './ciudad/malla';
import { HOJA_AUTO, lugarDeRuedas, mallaAuto, mallaRueda, pintarAuto } from './ciudad/modelos-autos';
import { lienzo } from './pintura';

const ALTURA = 0.08;
const angulo = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

interface Andando {
  nodo: TransformNode;
  piezas: Mesh[];
  ruedas: TransformNode[];
  faros: Mesh;
  /** Las cuatro luces que titilan con la alarma. */
  guinos: Mesh;
  alarma: boolean;
  x: number; z: number; r: number;
  mx: number; mz: number; mr: number;
  vel: number; giro: number; vuelta: number;
  alturas: number[]; chapa: number; mal: string; humea: number;
}

export class Autos3D {
  private materiales: StandardMaterial[] = [];
  private estacionados: { malla: Mesh; i: number }[] = [];
  readonly usados = new Map<number, Andando>();
  private luzFaro: StandardMaterial;
  private luzGuino: StandardMaterial;
  private humo: Humo;
  private reloj = 0;
  /** El que maneja esta pantalla: se dibuja donde dice `poner`, sin esperar a nadie. */
  propio = -1;

  constructor(private e: Escena, private ciudad: Ciudad) {
    this.humo = new Humo(e);
    this.luzFaro = new StandardMaterial('faro prendido', e.escena);
    this.luzFaro.emissiveColor = new Color3(1, 0.95, 0.8);
    this.luzFaro.disableLighting = true;
    this.luzGuino = new StandardMaterial('guiño', e.escena);
    this.luzGuino.emissiveColor = new Color3(1, 0.5, 0.05);
    this.luzGuino.disableLighting = true;
    for (let modelo = 0; modelo < AUTOS.length; modelo++) for (let color = 0; color < PINTURAS_POR_MODELO; color++) this.estacionar(modelo, color);
  }

  private estacionar(modelo: number, color: number) {
    const e = this.e.escena, m = new StandardMaterial(`auto ${modelo} ${color}`, e);
    m.diffuseTexture = lienzo(e, m.name, HOJA_AUTO, HOJA_AUTO, (g) => pintarAuto(g, modelo, color));
    m.specularColor = new Color3(0.5, 0.5, 0.5);
    m.specularPower = 70;
    m.maxSimultaneousLights = 5;
    m.backFaceCulling = false;
    this.materiales[modelo * PINTURAS_POR_MODELO + color] = m;

    const zonas = new Map<string, typeof this.ciudad.autos>();
    for (const a of this.ciudad.autos) {
      if (a.modelo !== modelo || a.color !== color) continue;
      const k = `${Math.floor(a.x / TROZO)},${Math.floor(a.z / TROZO)}`;
      zonas.set(k, [...(zonas.get(k) ?? []), a]);
    }
    const molde = mallaAuto(modelo, true).crear(m.name, m, this.e);
    for (const [k, l] of zonas) {
      const q = copiar(molde, `${m.name} ${k}`, this.e), b = new Float32Array(l.length * 16);
      l.forEach((a, i) => {
        this.lugar(a.id).copyToArray(b, i * 16);
        this.estacionados[a.id] = { malla: q, i };
      });
      q.thinInstanceSetBuffer('matrix', b, 16, false);
      q.thinInstanceRefreshBoundingInfo(false);
      q.receiveShadows = true;
      q.isPickable = false;
      q.freezeWorldMatrix();
      this.e.fija(q, true);
    }
    this.e.olvidar(molde);
    molde.dispose();
  }
  private lugar(id: number, escala = 1) {
    const a = this.ciudad.autos[id];
    return Matrix.Compose(new Vector3(escala, escala, escala), Quaternion.RotationAxis(Vector3.Up(), a.r), new Vector3(a.x, ALTURA, a.z));
  }

  private sacar(id: number): Andando {
    const { modelo, color, x, z, r } = this.ciudad.autos[id], p = this.estacionados[id];
    p.malla.thinInstanceSetMatrixAt(p.i, this.lugar(id, 0));
    const mat = this.materiales[modelo * PINTURAS_POR_MODELO + color], nodo = new TransformNode(`auto ${id}`, this.e.escena);
    const pieza = (m: Mesh, padre: TransformNode) => {
      this.e.olvidar(m);
      m.unfreezeWorldMatrix();
      m.parent = padre;
      m.setEnabled(true);
      this.e.sombras.addShadowCaster(m);
      return m;
    };
    const piezas = [pieza(mallaAuto(modelo, false).crear('carrocería', mat, this.e), nodo)];
    const ruedas = lugarDeRuedas(modelo).map((l) => {
      const t = new TransformNode('rueda', this.e.escena), q = pieza(mallaRueda(modelo, l.lado).crear('rueda', mat, this.e), t);
      const radio = q.getBoundingInfo().boundingBox.center.y;
      q.position.y = -radio;
      t.position.set(l.x, radio, l.z);
      t.parent = nodo;
      piezas.push(q);
      return t;
    });
    const faros = CreateBox('faros', { width: AUTOS[modelo].ancho * 0.72, height: 0.05, depth: 0.03 }, this.e.escena);
    faros.material = this.luzFaro;
    faros.position.set(0, 0.63, AUTOS[modelo].largo / 2 + 0.01);
    faros.parent = nodo;
    faros.setEnabled(false);
    const { ancho, largo } = AUTOS[modelo];
    const guinos = Mesh.MergeMeshes([-1, 1].flatMap((lx) => [-1, 1].map((lz) => {
      const q = CreateBox('guiño', { width: 0.2, height: 0.1, depth: 0.12 }, this.e.escena);
      q.position.set(lx * (ancho / 2 - 0.12), 0.66, lz * (largo / 2 - 0.03));
      return q;
    })), true)!;
    guinos.material = this.luzGuino;
    guinos.parent = nodo;
    guinos.isPickable = false;
    guinos.setEnabled(false);
    const a: Andando = { nodo, piezas, ruedas, faros, guinos, alarma: false, x, z, r, mx: x, mz: z, mr: r, vel: 0, giro: 0, vuelta: 0, alturas: ruedas.map((w) => w.position.y), chapa: 0, mal: '0000', humea: 0 };
    this.usados.set(id, a);
    return a;
  }
  private devolver(id: number) {
    const a = this.usados.get(id)!, p = this.estacionados[id];
    for (const m of a.piezas) this.e.sombras.removeShadowCaster(m);
    a.nodo.dispose();
    this.usados.delete(id);
    p.malla.thinInstanceSetMatrixAt(p.i, this.lugar(id));
  }

  /** Pone los autos como dice la partida. Los que nadie tocó quedan en su lugar. */
  recibir(lista: Foto['autos'], conLuz: ReadonlySet<string>) {
    const vistos = new Set<number>();
    for (const [id, x, z, r, vel, quien, , motor, chapa, bits] of lista) {
      vistos.add(id);
      const a = this.usados.get(id) ?? this.sacar(id);
      a.faros.setEnabled(conLuz.has(quien));
      if (a.chapa !== chapa) abollar(a.piezas[0], (a.chapa = chapa), AUTOS[this.ciudad.autos[id].modelo].largo);
      const { ruedas, alarma } = desempacar(motor, chapa, bits), mal = ruedas.join('');
      if (a.mal !== mal) { a.mal = mal; desinflar(a.ruedas, a.alturas, a.piezas[0], ruedas); }
      if (a.alarma && !alarma) a.guinos.setEnabled(false);
      a.alarma = alarma;
      a.humea = motor < 45 && chapa > 12 ? (45 - motor) / 45 : 0;
      if (id === this.propio) continue;
      a.mx = x;
      a.mz = z;
      a.mr = r;
      a.vel = vel;
      a.giro = 0;
    }
    for (const id of [...this.usados.keys()]) if (!vistos.has(id)) this.devolver(id);
  }
  poner(id: number, q: { x: number; z: number; r: number; vel: number; giro: number }) {
    const a = this.usados.get(id);
    if (!a) return;
    a.x = a.mx = q.x;
    a.z = a.mz = q.z;
    a.r = a.mr = q.r;
    a.vel = q.vel;
    a.giro = q.giro;
  }
  animar(dt: number) {
    const k = Math.min(1, dt * 10);
    this.humo.animar(dt);
    this.reloj += dt;
    const guina = this.reloj % 0.8 < 0.4;
    for (const [id, a] of this.usados) {
      if (Math.hypot(a.mx - a.x, a.mz - a.z) > 8) { a.x = a.mx; a.z = a.mz; }
      a.x += (a.mx - a.x) * k;
      a.z += (a.mz - a.z) * k;
      a.r += angulo(a.mr - a.r) * k;
      a.nodo.position.set(a.x, ALTURA, a.z);
      a.nodo.rotation.y = a.r;
      if (a.alarma) a.guinos.setEnabled(guina);
      if (a.humea && Math.random() < dt * (3 + a.humea * 12)) this.humo.largar(a.x + Math.sin(a.r) * 1.4, 1, a.z + Math.cos(a.r) * 1.4);
      a.vuelta += (a.vel * dt) / 0.3;
      const [d1, d2, ...atras] = a.ruedas, giro = id === this.propio ? a.giro : 0;
      for (const w of [d1, d2]) w.rotation.set(a.vuelta, giro, 0);
      for (const w of atras) w.rotation.x = a.vuelta;
    }
  }
}
