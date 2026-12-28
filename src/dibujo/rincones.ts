/** Sombra suave donde se juntan las cosas: el pie de una pared, abajo de un auto, entre las hojas. */
import type { Camera } from '@babylonjs/core/Cameras/camera';
import type { Scene } from '@babylonjs/core/scene';
import { SSAO2RenderingPipeline } from '@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/ssao2RenderingPipeline';

export class Rincones {
  private hecha: SSAO2RenderingPipeline | null = null;
  private nivel = 0;
  constructor(private e: Scene, private camara: Camera) {}

  poner(nivel: number) {
    if (nivel === this.nivel) return;
    this.nivel = nivel;
    this.hecha?.dispose();
    this.hecha = null;
    if (!nivel || !SSAO2RenderingPipeline.IsSupported) return;
    const p = new SSAO2RenderingPipeline('rincones', this.e, { ssaoRatio: nivel > 1 ? 1 : 0.5, blurRatio: 1 }, [this.camara]);
    p.radius = 0.7;
    p.totalStrength = 0.75;
    p.base = 0.1;
    p.samples = nivel > 1 ? 20 : 8;
    p.maxZ = 70;
    p.minZAspect = 0.5;
    p.expensiveBlur = nivel > 1;
    this.hecha = p;
  }
}
