/** Hojas y pétalos que trae el viento de día, y luciérnagas de noche. */
import '@babylonjs/core/Particles/particleSystemComponent';
import { ParticleSystem } from '@babylonjs/core/Particles/particleSystem';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Color4 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { Scene } from '@babylonjs/core/scene';
import { aire } from './detalles';
import { casa } from './corte';

export class Volando {
  si = false;
  private donde = new Vector3();
  private hojas: ParticleSystem;
  private bichos: ParticleSystem;

  constructor(e: Scene) {
    const dibujar = (n: string, pinta: (g: CanvasRenderingContext2D) => void) => {
      const t = new DynamicTexture(n, 32, e, true);
      pinta(t.getContext() as unknown as CanvasRenderingContext2D);
      t.update();
      t.hasAlpha = true;
      return t;
    };
    const hoja = dibujar('hoja suelta', (g) => {
      g.fillStyle = '#fff';
      g.beginPath();
      g.moveTo(2, 16);
      g.quadraticCurveTo(16, 3, 30, 16);
      g.quadraticCurveTo(16, 29, 2, 16);
      g.fill();
    });
    const luz = dibujar('luciernaga', (g) => {
      const d = g.createRadialGradient(16, 16, 1, 16, 16, 15);
      d.addColorStop(0, 'rgba(255,255,255,1)');
      d.addColorStop(0.25, 'rgba(255,255,255,.55)');
      d.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = d;
      g.fillRect(0, 0, 32, 32);
    });
    const nuevo = (n: string, cuantas: number) => {
      const p = new ParticleSystem(n, cuantas, e);
      p.emitter = this.donde;
      p.emitRate = 0;
      p.updateSpeed = 1 / 60;
      return p;
    };
    const h = (this.hojas = nuevo('hojas sueltas', 70));
    h.particleTexture = hoja;
    h.blendMode = ParticleSystem.BLENDMODE_STANDARD;
    h.minEmitBox = new Vector3(-20, 3, -20);
    h.maxEmitBox = new Vector3(14, 8, 20);
    h.direction1 = new Vector3(0.5, -0.45, -0.3);
    h.direction2 = new Vector3(1.6, -0.9, 0.5);
    h.color1 = new Color4(0.42, 0.44, 0.16, 1);
    h.color2 = new Color4(0.7, 0.28, 0.46, 1);
    h.colorDead = new Color4(0.4, 0.34, 0.16, 0);
    h.minSize = 0.07;
    h.maxSize = 0.15;
    h.minLifeTime = 5;
    h.maxLifeTime = 8;
    h.minAngularSpeed = -2.4;
    h.maxAngularSpeed = 2.4;
    const b = (this.bichos = nuevo('luciernagas', 40));
    b.particleTexture = luz;
    b.blendMode = ParticleSystem.BLENDMODE_ADD;
    b.minEmitBox = new Vector3(-15, 0.4, -15);
    b.maxEmitBox = new Vector3(15, 2, 15);
    b.direction1 = new Vector3(-0.35, -0.05, -0.35);
    b.direction2 = new Vector3(0.35, 0.2, 0.35);
    // se prenden y se apagan
    for (const [t, a] of [[0, 0], [0.2, 0.9], [0.35, 0.05], [0.55, 0.9], [0.7, 0.05], [0.85, 0.8], [1, 0]]) b.addColorGradient(t, new Color4(0.62 * a, 0.85 * a, 0.22 * a, a));
    b.minSize = 0.09;
    b.maxSize = 0.17;
    b.minLifeTime = 4;
    b.maxLifeTime = 7;
  }

  animar(_dt: number, x: number, z: number) {
    this.donde.set(x, 0, z);
    const afuera = this.si && casa.abierto < 0.5;
    this.regular(this.hojas, afuera && aire.noche < 0.6 ? 7 + 8 * aire.lluvia : 0);
    this.regular(this.bichos, afuera && aire.noche > 0.75 && aire.lluvia < 0.1 ? 6 : 0);
  }
  private regular(p: ParticleSystem, cuantas: number) {
    p.emitRate = cuantas;
    if (cuantas && !p.isStarted()) p.start();
    else if (!cuantas && p.isStarted() && !p.particles.length) p.stop();
  }
}
