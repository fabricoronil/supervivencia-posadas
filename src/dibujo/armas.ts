/** Las armas y herramientas armadas con piezas simples, con la empuñadura en el origen y apuntando hacia arriba. */
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { Scene } from '@babylonjs/core/scene';
import type { IdObjeto } from '../reglas/objetos';

type Pieza = (m: Mesh, mat: StandardMaterial, y: number) => void;
type Color = (n: string, r: number, g: number, b: number, brillo?: number) => StandardMaterial;

/** Devuelve false si esa arma no es de acá. */
export function otraArma(a: IdObjeto, e: Scene, pieza: Pieza, color: Color): boolean {
  const palo = (largo: number, ancho: number, mat: StandardMaterial, y: number) => pieza(CreateCylinder('p', { height: largo, diameter: ancho, tessellation: 8 }, e), mat, y);
  const hoja = (largo: number, y: number) => pieza(CreateBox('h', { width: 0.01, height: largo, depth: 0.04 }, e), color('acero', 0.62, 0.64, 0.66, 0.7), y);
  const mango = color('mango', 0.13, 0.09, 0.06), madera = color('madera', 0.55, 0.4, 0.24), fierro = color('fierro', 0.45, 0.46, 0.48, 0.5);
  if (a === 'cuchillo') { hoja(0.2, 0.16); palo(0.12, 0.03, mango, 0); }
  else if (a === 'destornillador') { palo(0.18, 0.012, fierro, 0.15); palo(0.12, 0.035, color('mango rojo', 0.6, 0.12, 0.08), 0); }
  else if (a === 'martillo') { palo(0.36, 0.03, madera, 0.1); pieza(CreateBox('c', { width: 0.045, height: 0.05, depth: 0.15 }, e), fierro, 0.28); }
  else if (a === 'lanza') { palo(1.5, 0.035, madera, 0.35); hoja(0.22, 1.18); }
  else if (a === 'batepuas') {
    palo(0.8, 0.06, madera, 0.35);
    for (const y of [0.5, 0.58, 0.66]) pieza(CreateBox('clavo', { width: 0.16, height: 0.008, depth: 0.008 }, e), fierro, y);
    for (const y of [0.54, 0.62]) pieza(CreateBox('clavo', { width: 0.008, height: 0.008, depth: 0.16 }, e), fierro, y);
  } else return false;
  return true;
}
