/** Lo que se ve de un tiro (fogonazo, estela, casquillo, polvo de la pared) y las astillas del hacha. */
import '@babylonjs/core/Particles/particleSystemComponent';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { InstancedMesh } from '@babylonjs/core/Meshes/instancedMesh';
import { ParticleSystem } from '@babylonjs/core/Particles/particleSystem';
import type { Escena } from './escena';

const CASQUILLOS = 18, DURA = 0.075;
interface Casquillo { m: InstancedMesh; vx: number; vy: number; vz: number; gira: number; t: number }
interface Fogonazo { boca: Mesh; piso: Mesh; estela: Mesh; t: number }

export class Disparos {
  private casquillos: Casquillo[] = [];
  private fogonazos: Fogonazo[] = [];
  private k = 0;
  private f = 0;
  private astilla: ParticleSystem;
  private polvo: ParticleSystem;
  private hoja: ParticleSystem;
  constructor(private e: Escena) {
    const s = e.escena, brillo = new DynamicTexture('fogonazo', { width: 64, height: 64 }, s, true), g = brillo.getContext() as unknown as CanvasRenderingContext2D;
    const luz = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    luz.addColorStop(0, 'rgba(255,250,225,1)');
    luz.addColorStop(0.25, 'rgba(255,205,110,.85)');
    luz.addColorStop(0.6, 'rgba(255,130,40,.25)');
    luz.addColorStop(1, 'rgba(255,90,20,0)');
    g.fillStyle = luz;
    g.fillRect(0, 0, 64, 64);
    brillo.hasAlpha = true;
    brillo.update();
    const encendido = (n: string, fuerza: number) => {
      const m = new StandardMaterial(n, s);
      m.emissiveTexture = brillo;
      m.opacityTexture = brillo;
      m.emissiveColor = new Color3(fuerza, fuerza * 0.86, fuerza * 0.62);
      m.disableLighting = true;
      m.backFaceCulling = false;
      m.alphaMode = 1;   // suma luz
      m.fogEnabled = false;
      return m;
    };
    const boca = encendido('fogonazo', 1), piso = encendido('luz del fogonazo', 0), linea = new StandardMaterial('estela', s);
    linea.emissiveColor = new Color3(1, 0.82, 0.5);
    linea.disableLighting = true;
    linea.alpha = 0.4;
    linea.alphaMode = 1;
    // en el piso es apenas un reflejo naranja: sin el blanco del centro
    piso.emissiveTexture = null;
    piso.emissiveColor = new Color3(0.42, 0.25, 0.1);
    piso.zOffset = -2;
    const listo = (m: Mesh) => { m.isPickable = false; m.setEnabled(false); return m; };
    for (let i = 0; i < 3; i++) {
      const cruz = [0, 1, 2].map((q) => { const p = CreatePlane('f', { size: 1 }, s); if (q < 2) { p.rotation.set(Math.PI / 2, 0, (q * Math.PI) / 2); p.rotation.x = q ? 0 : Math.PI / 2; p.rotation.y = q ? Math.PI / 2 : 0; p.scaling.set(q ? 1.5 : 0.7, q ? 0.7 : 1.5, 1); } else p.scaling.setAll(0.8); return p; });
      const b = Mesh.MergeMeshes(cruz, true)!;
      b.material = boca;
      const l = CreatePlane('luz', { size: 1 }, s);
      l.rotation.x = Math.PI / 2;
      l.material = piso;
      const es = CreateBox('estela', { width: 0.018, height: 0.018, depth: 1 }, s);
      es.material = linea;
      this.fogonazos.push({ boca: listo(b), piso: listo(l), estela: listo(es), t: 0 });
    }
    // un poco más grandes que los de verdad: si no, desde la cámara no se ven
    const bronce = new StandardMaterial('bronce', s);
    bronce.diffuseColor = new Color3(0.86, 0.62, 0.24);
    bronce.specularColor = new Color3(0.8, 0.7, 0.4);
    const molde = CreateCylinder('casquillo', { height: 0.065, diameter: 0.028, tessellation: 8 }, s);
    molde.material = bronce;
    molde.isVisible = false;
    molde.isPickable = false;
    for (let i = 0; i < CASQUILLOS; i++) { const m = molde.createInstance(`casquillo ${i}`); m.isPickable = false; m.setEnabled(false); this.casquillos.push({ m, vx: 0, vy: 0, vz: 0, gira: 0, t: 0 }); }
    const punto = new DynamicTexture('astilla', { width: 16, height: 16 }, s, false), h = punto.getContext() as unknown as CanvasRenderingContext2D;
    h.clearRect(0, 0, 16, 16);
    h.fillStyle = '#fff';
    h.fillRect(1, 5, 14, 6);
    punto.hasAlpha = true;
    punto.update();
    const caen = (n: string, c1: Color4, c2: Color4, chico: number, grande: number, dura: number, peso: number, fuerza: number, tex = punto) => {
      const p = new ParticleSystem(n, 220, s);
      p.particleTexture = tex;
      p.blendMode = ParticleSystem.BLENDMODE_STANDARD;
      p.color1 = c1;
      p.color2 = c2;
      p.colorDead = new Color4(c2.r, c2.g, c2.b, 0);
      p.minSize = chico;
      p.maxSize = grande;
      p.minLifeTime = dura * 0.5;
      p.maxLifeTime = dura;
      p.gravity = new Vector3(0, -peso, 0);
      p.minEmitPower = fuerza * 0.3;
      p.maxEmitPower = fuerza;
      p.minInitialRotation = 0;
      p.maxInitialRotation = 6.28;
      p.minAngularSpeed = -9;
      p.maxAngularSpeed = 9;
      p.emitRate = 0;
      p.updateSpeed = 1 / 60;
      p.start();
      return p;
    };
    this.astilla = caen('astillas', new Color4(0.85, 0.66, 0.4, 1), new Color4(0.55, 0.38, 0.2, 1), 0.04, 0.13, 0.8, 10, 4.5);
    this.polvo = caen('polvo de pared', new Color4(0.8, 0.76, 0.7, 0.7), new Color4(0.6, 0.56, 0.5, 0.5), 0.05, 0.16, 0.5, 4, 2.2);
    this.hoja = caen('hojas', new Color4(0.32, 0.46, 0.17, 1), new Color4(0.2, 0.32, 0.1, 1), 0.07, 0.2, 2.4, 2.2, 3.5);
  }
  private largar(p: ParticleSystem, x: number, y: number, z: number, r: number, cuantas: number, ancho = 0.08) {
    const s = Math.sin(r), c = Math.cos(r);
    p.emitter = new Vector3(x, y, z);
    p.minEmitBox.setAll(-ancho);
    p.maxEmitBox.setAll(ancho);
    p.direction1 = new Vector3(s - 0.8, 0.1, c - 0.8);
    p.direction2 = new Vector3(s + 0.8, 1.2, c + 0.8);
    p.manualEmitCount = cuantas;
  }
  /** La punta del arma, hacia dónde y cuántos metros llegó. `pared`: terminó contra algo. */
  tiro(x: number, y: number, z: number, r: number, largo: number, escopeta: boolean, pared: boolean, cerca: boolean) {
    const f = this.fogonazos[this.f++ % this.fogonazos.length], s = Math.sin(r), c = Math.cos(r), k = (escopeta ? 1.15 : 0.75) * (0.85 + Math.random() * 0.3);
    f.t = DURA;
    f.boca.position.set(x + s * 0.2 * k, y, z + c * 0.2 * k);
    f.boca.rotation.set(0, r, Math.random() * 6.28);
    f.boca.scaling.setAll(k * 0.75);
    f.piso.position.set(x + s * 0.8, 0.13, z + c * 0.8);
    f.piso.scaling.setAll(escopeta ? 7 : 5.5);
    f.estela.position.set(x + s * largo * 0.5, y - 0.03, z + c * largo * 0.5);
    f.estela.rotation.y = r;
    f.estela.scaling.set(1, 1, Math.max(0.1, largo));
    for (const m of [f.boca, f.piso]) m.setEnabled(true);
    f.estela.setEnabled(!escopeta && largo > 1.5);
    if (pared && cerca) this.largar(this.polvo, x + s * (largo - 0.5), y, z + c * (largo - 0.5), r + Math.PI, escopeta ? 40 : 16);
    // el casquillo salta para la derecha
    if (cerca) this.saltar(x - s * 0.25, y + 0.03, z - c * 0.25, r);
  }
  private saltar(x: number, y: number, z: number, r: number) {
    const q = this.casquillos[this.k++ % CASQUILLOS], v = 1.3 + Math.random() * 0.8;
    q.m.position.set(x, y, z);
    q.vx = Math.cos(r) * v - Math.sin(r) * 0.4;
    q.vz = -Math.sin(r) * v - Math.cos(r) * 0.4;
    q.vy = 1.9 + Math.random() * 0.8;
    q.gira = 14 + Math.random() * 14;
    q.t = 14;
    q.m.setEnabled(true);
  }
  astillas(x: number, y: number, z: number, r: number) { this.largar(this.astilla, x, y, z, r, 34); }
  hojas(x: number, z: number, cuantas = 160) { this.largar(this.hoja, x, 1, z, 0, cuantas, 1.4); }

  animar(dt: number) {
    for (const f of this.fogonazos) if (f.t > 0 && (f.t -= dt) <= 0) for (const m of [f.boca, f.piso, f.estela]) m.setEnabled(false);
    for (const q of this.casquillos) {
      if (q.t <= 0) continue;
      if ((q.t -= dt) <= 0) { q.m.setEnabled(false); continue; }
      if (!q.gira) continue;
      const p = q.m.position;
      p.x += q.vx * dt;
      p.z += q.vz * dt;
      p.y += (q.vy -= 9.8 * dt) * dt;
      q.m.rotation.x += q.gira * dt;
      q.m.rotation.z += q.gira * 0.6 * dt;
      if (p.y > 0.12) continue;
      p.y = 0.12;
      if (q.vy < -1) { q.vy *= -0.35; q.vx *= 0.5; q.vz *= 0.5; } else { q.gira = 0; q.m.rotation.x = Math.PI / 2; }
    }
  }
  limpiar() { for (const f of this.fogonazos) f.t = 0.0001; for (const q of this.casquillos) q.t = Math.min(q.t, 0.0001); this.animar(1); }
}
