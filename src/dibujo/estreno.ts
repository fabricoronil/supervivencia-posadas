/**
 * Lo último de la carga: dibujar una vez, detrás de la pantalla de carga, todo lo que puede aparecer jugando. La placa
 * de video prepara cada cosa la primera vez que la dibuja; si pasa en plena partida, el juego se traba.
 */
import type { Ciudad } from '../reglas/ciudad';
import type { Ciudad3D } from './ciudad3d';
import type { Escena } from './escena';
import type { Gente, Horda } from './personajes';

const espera = (ms: number) => new Promise((ok) => setTimeout(ok, ms));

export async function estrenar(q: { escena: Escena; ciudad: Ciudad; ciudad3d: Ciudad3D; horda: Horda; gente: Gente }, va: (f: number) => Promise<void>) {
  const { escena: e, ciudad, ciudad3d, horda, gente } = q, plaza = ciudad.libreCerca(0, 0);
  const cuadro = (x: number, z: number, adentro = false) => {
    ciudad3d.interiores.animar(0.3, adentro ? { x, z } : null);
    e.ponerHora(15, 0);
    e.seguir(x, z, 0.1);
    horda.animar(0.02);
    gente.animar(0.02);
    e.escena.render();
  };
  // a todos los zombis y a una persona, parados en la plaza
  for (let i = 0; i < 28; i++) horda.crear(1e6 + i, i >> 1, plaza.x + (i % 7) - 3, plaza.z + Math.floor(i / 7) - 1.5);
  gente.crear({ id: 'estreno', n: '', m: 0, x: plaza.x, z: plaza.z, r: 0, a: 'quieto', l: false, muerto: false, arma: null, k: 0, auto: -1 } as unknown as Parameters<Gente['crear']>[0]);
  e.distancia = e.distanciaMeta = 20;

  const casas = ciudad.interiores.filter((c) => c.cuartos.length).slice(0, 2).map((c) => c.cuartos[0]).map((c) => {
    let x = 0, z = 0;
    for (let i = 0; i < c.p.length; i += 2) { x += c.p[i]; z += c.p[i + 1]; }
    return { x: (x * 2) / c.p.length, z: (z * 2) / c.p.length };
  });
  const listas = () => e.motor.areAllEffectsReady() && e.escena.textures.every((t) => t.isReady() || t.loadingError);
  const limite = performance.now() + 12000;
  const lugares = [plaza, ...casas, ciudad.muelle, plaza];
  for (const [i, l] of lugares.entries()) {
    ciudad3d.interiores.todasCortadas = i === lugares.length - 1 || l === casas[1];   // la de al lado, cortada
    for (let k = 0; k < 3; k++) cuadro(l.x, l.z, casas.includes(l));
    // se van armando de a varias a la vez: hay que esperarlas y volver a dibujar
    while (!listas() && performance.now() < limite) { await espera(30); cuadro(l.x, l.z, casas.includes(l)); }
    await va((i + 1) / lugares.length);
  }

  ciudad3d.interiores.todasCortadas = false;

  /** Cuánto tarda un cuadro completo, en milésimas: se espera a que la placa de video termine de verdad. */
  const medir = () => {
    const gl = (e.motor as unknown as { _gl: WebGL2RenderingContext })._gl, punto = new Uint8Array(4), tardo: number[] = [];
    for (let i = 0; i < 14; i++) {
      const t = performance.now();
      cuadro(plaza.x, plaza.z);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, punto);
      tardo.push(performance.now() - t);
    }
    return tardo.slice(4).sort((a, b) => a - b)[3];
  };
  const terminar = () => {
    for (const id of [...horda.vivos.keys()]) horda.quitar(id);
    for (const id of [...gente.vivos.keys()]) gente.quitar(id);
    ciudad3d.interiores.animar(1, null);
  };
  return { medir, terminar };
}
