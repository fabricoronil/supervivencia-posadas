/** Las armas y herramientas armadas con piezas simples, con la empuñadura en el origen y apuntando hacia arriba. */
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { Scene } from '@babylonjs/core/scene';
import type { IdObjeto } from '../reglas/objetos';

export function armarArma(a: IdObjeto, e: Scene): Mesh {
  const p = new Mesh('arma', e);
  const color = (n: string, r: number, g: number, b: number, s = 0.1) => {
    const m = (e.getMaterialByName(n) as StandardMaterial) ?? new StandardMaterial(n, e);
    m.diffuseColor.set(r, g, b);
    m.specularColor.set(s, s, s);
    m.maxSimultaneousLights = 5;
    return m;
  };
  const pieza = (m: Mesh, mat: StandardMaterial, y: number) => { m.material = mat; m.position.y = y; m.parent = p; };
  const caja = (width: number, height: number, depth: number, mat: StandardMaterial, y: number) => pieza(CreateBox('c', { width, height, depth }, e), mat, y);
  const palo = (largo: number, ancho: number, mat: StandardMaterial, y: number, abajo = ancho) => pieza(CreateCylinder('p', { height: largo, diameterTop: ancho, diameterBottom: abajo, tessellation: 12 }, e), mat, y);
  const mango = color('mango', 0.13, 0.09, 0.06), madera = color('madera', 0.55, 0.4, 0.24), fierro = color('fierro', 0.45, 0.46, 0.48, 0.5), acero = color('acero', 0.62, 0.64, 0.66, 0.7);
  /** Una caja corrida: `y` a lo largo del arma y `z` hacia abajo del que la empuña. */
  const en = (width: number, height: number, depth: number, mat: StandardMaterial, x: number, y: number, z: number, gira = 0) => { const m = CreateBox('c', { width, height, depth }, e); pieza(m, mat, y); m.position.x = x; m.position.z = z; m.rotation.x = gira; };
  if (a === 'hacha') {
    palo(0.74, 0.032, madera, 0.22, 0.038);
    const cabeza = color('cabeza del hacha', 0.24, 0.25, 0.27, 0.1);
    en(0.036, 0.09, 0.09, cabeza, 0, 0.55, 0.01);
    en(0.022, 0.13, 0.07, cabeza, 0, 0.55, 0.075);
    en(0.01, 0.19, 0.05, color('filo del hacha', 0.36, 0.38, 0.4, 0.12), 0, 0.55, 0.125);
  } else if (a === 'pistola') {
    const negro = color('pavonado', 0.1, 0.105, 0.115, 0.45), cacha = color('cacha', 0.2, 0.14, 0.1);
    en(0.036, 0.25, 0.042, negro, 0, 0.11, -0.035);
    en(0.03, 0.2, 0.03, color('corredera', 0.2, 0.21, 0.225, 0.6), 0, 0.12, -0.004);
    en(0.034, 0.055, 0.14, cacha, 0, 0.005, 0.05, 0.22);
    en(0.012, 0.055, 0.008, negro, 0, 0.065, 0.04);
    en(0.008, 0.014, 0.014, negro, 0, 0.225, -0.062); en(0.022, 0.014, 0.012, negro, 0, -0.005, -0.061);
  } else if (a === 'escopeta') {
    const negro = color('pavonado', 0.1, 0.105, 0.115, 0.45), nogal = color('nogal', 0.34, 0.2, 0.11);
    const cano = (largo: number, d: number, mat: StandardMaterial, y: number, z: number) => { const m = CreateCylinder('p', { height: largo, diameter: d, tessellation: 10 }, e); pieza(m, mat, y); m.position.z = z; };
    en(0.042, 0.24, 0.07, negro, 0, 0.08, -0.02);
    cano(0.62, 0.028, negro, 0.48, -0.038); cano(0.46, 0.028, negro, 0.4, -0.006); cano(0.17, 0.05, nogal, 0.4, -0.004);
    en(0.036, 0.1, 0.06, nogal, 0, -0.05, 0.015, 0.35); en(0.038, 0.26, 0.085, nogal, 0, -0.21, 0.035, 0.12); en(0.04, 0.02, 0.1, negro, 0, -0.345, 0.05, 0.12);
  } else if (a === 'machete') { caja(0.012, 0.5, 0.065, acero, 0.33); caja(0.03, 0.15, 0.04, mango, 0); }
  else if (a === 'llave') { caja(0.02, 0.38, 0.045, fierro, 0.12); caja(0.03, 0.09, 0.11, fierro, 0.34); }
  else if (a === 'palanca') { palo(0.62, 0.026, color('hierro rojo', 0.42, 0.1, 0.08, 0.3), 0.2); caja(0.05, 0.03, 0.09, fierro, 0.5); }
  else if (a === 'cuchillo') { caja(0.01, 0.2, 0.04, acero, 0.16); palo(0.12, 0.03, mango, 0); }
  else if (a === 'destornillador') { palo(0.18, 0.012, fierro, 0.15); palo(0.12, 0.035, color('mango rojo', 0.6, 0.12, 0.08), 0); }
  else if (a === 'martillo') { palo(0.36, 0.03, madera, 0.1); caja(0.045, 0.05, 0.15, fierro, 0.28); }
  else if (a === 'pala') { palo(1.05, 0.034, madera, 0.3); caja(0.03, 0.03, 0.16, mango, -0.22); caja(0.018, 0.3, 0.2, fierro, 0.95); }
  else if (a === 'lanza') { palo(1.5, 0.035, madera, 0.35); caja(0.01, 0.22, 0.04, acero, 1.18); }
  else if (a === 'bate' || a === 'batepuas') {
    palo(0.8, 0.065, madera, 0.32, 0.032);
    palo(0.2, 0.036, mango, 0.0);
    if (a === 'batepuas') { for (const y of [0.5, 0.58, 0.66]) caja(0.16, 0.008, 0.008, fierro, y); for (const y of [0.54, 0.62]) caja(0.008, 0.008, 0.16, fierro, y); }
  } else palo(1.15, 0.035, madera, 0.38);
  return p;
}
