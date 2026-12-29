/**
 * Dibuja el interior de las casas: pisos, paredes, muebles y puertas que se abren. Se arma recién al acercarse y se
 * borra al alejarse, así entrar a cualquiera no cuesta memoria. Qué hay en cada casa sale de reglas/interiores.ts.
 */
import earcut from 'earcut';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { crearAzar, elegir, entre } from '../../reglas/azar';
import { ALTO_PISO, aTierra, enDibujo } from '../../reglas/altura';
import { dondeLaNota } from '../../reglas/hogar';
import type { Ciudad } from '../../reglas/ciudad';
import { ABIERTA, alBorde, CERRADA, dentroDe, recortar, ROTA, superficie, VANO, type Interior, type Puerta, type Uso } from '../../reglas/interiores';
import { ANTEPECHO, DINTEL } from '../../reglas/aberturas';
import { marcos } from '../aberturas';
import { ALTA, alturas, BAJA, casa, corte, CorteDeVista, MuebleCortado, MuroCortado, MuroQueBaja, topeDeMuro, VANOS, VENTANAS } from '../corte';
import { BAJO_TECHO, type Escena } from '../escena';
import type { RGB } from './ajustes';
import type { Atlas } from './atlas';
import { Lado, Malla, obra, Trozos } from './malla';
import { desordenar } from './desorden';
import { dibujarMueble } from './muebles';

const PISO = 0.056, ALTO_PUERTA = 2.1, VISTA = 24, OLVIDO = 46;   // metros
type Suelo = 'madera' | 'ceramica' | 'mosaico';
const SUELO: Record<Uso, Suelo> = { living: 'madera', dormitorio: 'madera', ambiente: 'madera', cocina: 'ceramica', banio: 'ceramica', deposito: 'mosaico', salon: 'mosaico', bar: 'mosaico', recepcion: 'mosaico', consultorio: 'ceramica', oficina: 'madera', calabozo: 'mosaico', nave: 'mosaico', guardia: 'mosaico', armeria: 'mosaico', comedor: 'madera', infantil: 'madera', lavadero: 'ceramica', patio: 'mosaico', taller: 'mosaico', estar: 'madera' };
const PINTURA: RGB[] = [[0.93, 0.89, 0.79], [0.78, 0.86, 0.82], [0.93, 0.82, 0.72], [0.8, 0.84, 0.92], [0.93, 0.91, 0.87], [0.91, 0.85, 0.62]];
const HOJAS: RGB[] = [[0.42, 0.25, 0.14], [0.2, 0.36, 0.3], [0.55, 0.18, 0.13], [0.23, 0.33, 0.5]], NADA = [0, 0, 0, 0] as const;

/** Paredes con el dato que necesitan para bajar (ver MuroQueBaja en ../corte.ts). */
class Paredes extends Malla {
  dato: number[] = []; ahora: [number, number, number] = [0, 0, 0];
  largos: number[] = []; largo: [number, number] = [0, 0];
  override punto(...a: Parameters<Malla['punto']>) { this.dato.push(...this.ahora); this.largos.push(...this.largo); return super.punto(...a); }
}
interface Armada { mallas: Mesh[]; dentro: boolean; cortada: boolean }
interface Hoja { nodo: TransformNode; malla: Mesh; giro: number; cae: number }

export class Interiores3D {
  private armadas = new Map<number, Armada>(); private hojas = new Map<number, Hoja>(); private espera = 0; private ultima: Interior | null = null;
  private muro: StandardMaterial; private mueble: StandardMaterial; private puerta: StandardMaterial; private muroBajo: StandardMaterial; private muebleBajo: StandardMaterial;
  /** Para el estreno: dibuja las casas cortadas aunque no tapen a nadie. */
  todasCortadas = false;
  private suelos: Record<Suelo, StandardMaterial>; private moldes: Mesh[];
  constructor(private e: Escena, private ciudad: Ciudad, atlas: Atlas) {
    const mat = (n: string) => { const m = new StandardMaterial(n, e.escena); m.diffuseColor = new Color3(0.76, 0.76, 0.76); m.specularColor = new Color3(0.05, 0.05, 0.05); m.maxSimultaneousLights = 5; m.backFaceCulling = false; return m; };
    this.muro = mat('muro de adentro'); new MuroQueBaja(this.muro);
    this.mueble = mat('mueble'); this.mueble.emissiveColor = new Color3(0.03, 0.03, 0.03); new CorteDeVista(this.mueble);
    this.puerta = mat('puerta de adentro'); this.puerta.emissiveColor = new Color3(0.03, 0.03, 0.03); new CorteDeVista(this.puerta);
    this.muroBajo = mat('muro de adentro cortado'); new MuroCortado(this.muroBajo);
    this.muebleBajo = mat('mueble cortado'); new MuebleCortado(this.muebleBajo);
    const suelo = (n: Suelo, d: (g: CanvasRenderingContext2D) => void) => { const m = mat(`piso de ${n}`), t = new DynamicTexture(n, { width: 512, height: 512 }, e.escena, true); d(t.getContext() as unknown as CanvasRenderingContext2D); t.update(); t.wrapU = t.wrapV = Texture.WRAP_ADDRESSMODE; t.anisotropicFilteringLevel = 8; m.diffuseTexture = t; return m; };
    this.suelos = { madera: suelo('madera', pintarMadera), ceramica: suelo('ceramica', (g) => pintarBaldosas(g, 6, ['#d9d6cc', '#d2cec3', '#dedbd2'], '#a9a497')), mosaico: suelo('mosaico', (g) => pintarBaldosas(g, 8, ['#a9836a', '#c9b699'], '#8b7460')) };
    this.moldes = HOJAS.map((c, i) => this.hoja(c, i));
    this.portales(atlas, mat('portal'));
  }

  // ---------- lo que se ve desde la calle
  /** El marco de cada puerta por la que se puede entrar: así se distinguen de las pintadas en el frente. */
  private portales(atlas: Atlas, m: StandardMaterial) {
    m.diffuseTexture = atlas.textura; new CorteDeVista(m, 'edificio');
    const t = new Trozos(), blanco = atlas.en('blanco');
    for (const c of this.ciudad.interiores) {
      obra.id = alturas.de(c.p); obra.alto = 99; obra.muro = true;
      marcos(t.en(c.caja.cx, c.caja.cz), this.ciudad, c, blanco);
      for (const p of c.puertas.map((id) => this.ciudad.puertas[id]).filter((q) => q.calle)) {
      const l = new Lado(p.x, p.z, -p.nz, p.nx, 1), g = t.en(p.x, p.z), h = VANO / 2, r = crearAzar(c.edificio + 9);
      const color: RGB = c.clase === 'casa' ? elegir(r, [[0.95, 0.93, 0.87], [0.62, 0.3, 0.2], [0.5, 0.5, 0.48]] as RGB[]) : [0.96, 0.9, 0.76];
      for (const s of [-1, 1]) l.caja(g, s < 0 ? -h - 0.24 : h, s < 0 ? -h : h + 0.24, 0, ALTO_PUERTA + 0.05, -0.1, 0.16, blanco, color);
      l.caja(g, -h - 0.34, h + 0.34, ALTO_PUERTA + 0.05, ALTO_PUERTA + 0.38, -0.1, 0.24, blanco, color);
      l.plancha(g, -h, h, 0.03, ALTO_PUERTA + 0.05, 0.06, blanco, HOJAS[p.id % HOJAS.length]);   // de lejos alcanza con pintarla: de cerca la reemplaza la de verdad
      l.caja(g, -h - 0.24, h + 0.24, 0, 0.07, 0, 0.5, blanco, [0.66, 0.63, 0.58]);
      }
    }
    obra.id = 0; obra.muro = false;
    t.crear('portal', m, this.e, true);
  }
  /** Las ventanas donde la pared está abierta de verdad. */
  conHueco: number[] = [];
  /** Hasta qué altura se ve la pared de una ventana. */
  topeDe(v: { casa: number; nx: number; nz: number }) {
    const c = this.ciudad.interiores[v.casa];
    return c === this.ultima ? topeDeMuro(v.nx, v.nz, true) : this.armadas.get(c.id)?.cortada ? BAJA : alturas.tope(alturas.de(c.p));
  }
  /** Se corrió un mueble: hay que dibujar la casa de nuevo. */
  rearmar(id: number) {
    const a = this.armadas.get(id);
    if (!a) return;
    for (const m of a.mallas) m.dispose();
    this.armadas.delete(id);
    this.armar(this.ciudad.interiores[id]);
  }
  /** Una hoja de puerta con la bisagra en el origen. */
  private hoja(c: RGB, i: number) {
    const m = new Malla(), w = VANO - 0.04, caja = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, q: RGB) => new Lado(0, 0, 1, 0, 1).caja(m, x0, x1, y0, y1, z0, z1, NADA, q), claro: RGB = [c[0] * 1.25, c[1] * 1.25, c[2] * 1.25];
    caja(0, w, 0.02, ALTO_PUERTA, -0.03, 0.03, c); m.cuadro([[0, 0.02, 0.03], [w, 0.02, 0.03], [w, ALTO_PUERTA, 0.03], [0, ALTO_PUERTA, 0.03]], [0, 0, 1], NADA, c);
    for (const z of [-1, 1]) {
      for (const [y0, y1] of [[0.18, 0.92], [1.08, 1.94]]) for (const x of [0.12, w / 2 + 0.04]) m.cuadro([[x, y0, z * 0.034], [x + w / 2 - 0.16, y0, z * 0.034], [x + w / 2 - 0.16, y1, z * 0.034], [x, y1, z * 0.034]], [0, 0, z], NADA, claro);
      m.cuadro([[w - 0.14, 0.96, z * 0.06], [w - 0.05, 0.96, z * 0.06], [w - 0.05, 1.04, z * 0.06], [w - 0.14, 1.04, z * 0.06]], [0, 0, z], NADA, [0.85, 0.72, 0.35]);
    }
    const q = this.malla(`hoja ${i}`, m, this.puerta); q.setEnabled(false); return q;
  }

  /** Cómo se ve ahora una casa: entera, cortada a la cintura o nada. `null`: no está armada. */
  como(id: number) { const a = this.armadas.get(id); return a ? (!a.dentro ? 'nada' as const : a.cortada ? 'cortada' as const : 'entera' as const) : null; }
  // ---------- cada cuadro
  /** "yo" es null en el menú. Devuelve la casa en la que está el personaje. */
  animar(dt: number, yo: { x: number; z: number } | null): Interior | null {
    const c = yo && this.ciudad.interiorEn(yo.x, yo.z);
    corte.piso = c && c.abajo !== undefined ? ALTO_PISO : 0;
    if (c && c !== this.ultima) { this.ultima = c; Object.assign(casa, c.caja, { cz: aTierra(c.caja.cz), id: this.altura(c), abierto: casa.id && casa.abierto > 0.3 ? 1 : 0 }); }
    casa.abierto = Math.max(0, Math.min(1, casa.abierto + (c ? dt * 4 : -dt * 4)));
    if (!c && !casa.abierto) { this.ultima = null; casa.id = 0; }
    if (!yo) return null;
    if (c && !this.armadas.has(c.id)) this.armar(c);
    if ((this.espera -= dt) < 0) { this.espera = 0.15; this.revisar(yo); }
    for (const [id, a] of this.armadas) this.mostrar(this.ciudad.casa(id), a, yo);
    this.moverHojas(dt);
    return c;
  }
  /** El número del edificio en las alturas (un piso de arriba tiene el de su casa). */
  private altura(c: Interior) { return alturas.de(this.ciudad.casa(c.abajo ?? c.id).p); }
  private revisar(q: { x: number; z: number }) {
    const yo = { x: q.x, z: aTierra(q.z) };   // desde arriba se sigue armando lo que está alrededor de la casa
    const suya = this.ultima, arriba = suya?.arriba;
    const cerca = [...this.ciudad.interioresCerca(yo.x, yo.z, VISTA)], lejos = (c: Interior) => { if (c.abajo !== undefined) return c === suya || c.id === arriba ? 0 : Infinity; const p = this.ciudad.puertas[c.puertas[0]]; return Math.max(0, Math.min(Math.hypot(p.x - yo.x, p.z - yo.z), Math.hypot(c.caja.cx - yo.x, c.caja.cz - yo.z) - c.caja.largo / 2)); };
    const falta = cerca.filter((c) => !this.armadas.has(c.id) && lejos(c) < VISTA).sort((a, b) => lejos(a) - lejos(b))[0];
    if (falta) this.armar(falta);   // de a una, para que no se trabe
    else if (arriba !== undefined && !this.armadas.has(arriba)) this.armar(this.ciudad.casa(arriba));   // por si sube
    for (const [id, a] of this.armadas) if (lejos(this.ciudad.casa(id)) > OLVIDO) { for (const m of a.mallas) m.dispose(); this.armadas.delete(id); }
    // puertas: las de calle de alrededor, y las de adentro de las casas armadas
    const van = new Set<number>(this.ciudad.puertasCerca(yo.x, yo.z, 40).filter((p) => p.calle || this.armadas.has(p.casa)).map((p) => p.id));
    if (suya?.abajo !== undefined) for (const id of suya.puertas) van.add(id);
    for (const [id, h] of this.hojas) if (!van.has(id)) { h.nodo.dispose(false, false); this.hojas.delete(id); }
    for (const id of van) if (!this.hojas.has(id)) this.colgar(this.ciudad.puertas[id]);
    const calle = this.ciudad.puertasCerca(yo.x, yo.z, 40).filter((p) => p.calle).sort((a, b) => Math.hypot(a.x - yo.x, a.z - yo.z) - Math.hypot(b.x - yo.x, b.z - yo.z));
    // el agujero se abre solo si atrás ya está dibujada la casa
    const con = calle.filter((p) => this.armadas.has(p.casa));
    for (let i = 0; i < VANOS; i++) casa.vanos[i] = con[i] ? [con[i].x, con[i].z, con[i].ux, con[i].uz] : [1e6, 1e6, 1, 0];
    const lejosDe = (v: { x: number; z: number }) => Math.hypot(v.x - yo.x, v.z - yo.z);
    const ventanas = this.ciudad.ventanasCerca(yo.x, yo.z, 26).filter((v) => this.armadas.has(v.casa)).sort((a, b) => lejosDe(a) - lejosDe(b)).slice(0, VENTANAS);
    this.conHueco = ventanas.map((v) => v.id);
    for (let i = 0; i < VENTANAS; i++) { const v = ventanas[i]; casa.ventanas[i] = v ? [v.x, v.z, (v.ux * v.ancho) / 2, (v.uz * v.ancho) / 2] : [1e6, 1e6, 1, 0]; }
  }
  private mostrar(c: Interior, a: Armada, yo: { x: number; z: number }) {
    if (c.abajo !== undefined) {
      const ver = c === this.ultima;   // un piso de arriba se ve solo estando arriba
      if (a.dentro !== ver) { a.dentro = ver; for (const m of a.mallas) m.setEnabled(ver); }
      return;
    }
    const mia = c === this.ultima || (c.arriba !== undefined && c.arriba === this.ultima?.id), p = this.ciudad.puertas[c.puertas[0]];   // desde arriba, la planta baja se ve por el hueco de la escalera
    // la que tapa al personaje se corta y muestra su planta; las demás, desde la calle, solo se ven por la puerta
    const cortada = !mia && (this.todasCortadas || alturas.cortado(alturas.de(c.p)));
    if (a.cortada !== cortada) { a.cortada = cortada; a.mallas[0].material = cortada ? this.muroBajo : this.muro; a.mallas[1].material = cortada ? this.muebleBajo : this.mueble; }
    const ver = mia || cortada || (alturas.tope(alturas.de(c.p)) > ALTA + 0.4 && ((casa.vanos.some((v) => v[0] === p.x && v[1] === p.z) && Math.hypot(p.x - yo.x, p.z - yo.z) < 30) || c.ventanas.some((id) => this.conHueco.includes(id))));
    if (a.dentro !== ver) { a.dentro = ver; for (const m of a.mallas) m.setEnabled(ver); }
  }

  // ---------- puertas
  private colgar(p: Puerta) {
    const nodo = new TransformNode(`puerta ${p.id}`, this.e.escena), malla = this.moldes[p.calle ? p.id % HOJAS.length : 0].clone('hoja', nodo)!, e = this.ciudad.estadoPuerta(p.id);
    malla.setEnabled(true); malla.layerMask |= BAJO_TECHO;
    nodo.position.set(p.x - (p.ux * VANO) / 2 + p.nx * (p.calle ? 0.02 : 0), PISO + enDibujo(p.x, p.z).y, aTierra(p.z) - (p.uz * VANO) / 2 + p.nz * (p.calle ? 0.02 : 0));
    nodo.rotation.y = Math.atan2(-p.uz, p.ux);
    this.hojas.set(p.id, { nodo, malla, giro: e === CERRADA ? 0 : 1, cae: e === ROTA ? 1 : 0 });
  }
  private moverHojas(dt: number) {
    for (const [id, h] of this.hojas) {
      const p = this.ciudad.puertas[id], e = this.ciudad.estadoPuerta(id), c = this.ciudad.casa(p.casa), mia = c === this.ultima, a = this.armadas.get(p.casa);
      h.giro += (+(e === ABIERTA) - h.giro) * Math.min(1, dt * 9);
      h.cae += (+(e === ROTA) - h.cae) * Math.min(1, dt * 6);
      // se abre para adentro: con (ux, uz) a lo largo, el lado de adentro es -n
      const lado = Math.sign(p.ux * -p.nz + p.uz * p.nx) || 1;
      h.malla.rotation.y = lado * -h.giro * 1.5;
      h.malla.rotation.x = -lado * h.cae * 1.52; h.malla.position.y = h.cae * 0.05;
      const tope = mia ? topeDeMuro(...this.medio(c, p)) : a?.cortada ? BAJA : p.calle ? alturas.tope(this.altura(c)) : ALTA;
      h.malla.scaling.y = h.cae > 0.5 ? 1 : Math.min(1, tope / ALTO_PUERTA);
      h.nodo.setEnabled(p.calle ? tope > 2 || h.giro < 0.1 || mia || !!a?.cortada : !!a?.dentro);   // en un edificio que bajó, una puerta abierta asomaría por el techo
    }
  }
  /** Por dónde se mide la pared de una puerta: hacia dónde mira si es de calle, o su medio. */
  private medio(c: Interior, p: Puerta): Parameters<typeof topeDeMuro> {
    if (p.calle) return [p.nx, p.nz, true];
    const [ax, az, bx, bz] = c.tabiques[c.puertas.indexOf(p.id) - (c.abajo === undefined ? 1 : 0)];   // arriba no hay puerta de calle
    return [(ax + bx) / 2, aTierra((az + bz) / 2), false, (bx - ax) / 2, (bz - az) / 2];
  }

  // ---------- armar una casa
  /** Un piso de arriba, puesto encima de su casa: las mismas medidas, sin el corrimiento del mapa. */
  private enSuLugar(c: Interior): Interior {
    if (c.abajo === undefined) return c;
    const bajar = (p: number[]) => p.map((v, i) => (i % 2 ? aTierra(v) : v));
    return {
      ...c, caja: { ...c.caja, cz: aTierra(c.caja.cz) }, p: bajar(c.p),
      cuartos: c.cuartos.map((q) => ({ ...q, p: bajar(q.p) })),
      tabiques: c.tabiques.map(([ax, az, bx, bz]) => [ax, aTierra(az), bx, aTierra(bz)]),
      muebles: c.muebles.map((m) => ({ ...m, z: aTierra(m.z) })),
    };
  }
  /** El piso de un cuarto, en partes si tiene el hueco de la escalera en el medio. */
  private partes(c: Interior, q: Interior['cuartos'][number]): number[][] {
    const m = c.muebles.find((k) => k.t === 'hueco');
    if (!m) return [q.p];
    const { cx, cz, ux, uz } = c.caja, de = (x: number, z: number): [number, number] => [(x - cx) * ux + (z - cz) * uz, -(x - cx) * uz + (z - cz) * ux];
    const uv: number[] = [];
    for (let i = 0; i < q.p.length; i += 2) uv.push(...de(q.p[i], q.p[i + 1]));
    const [u, v] = de(m.x, m.z), aLoLargo = Math.abs(Math.sin(m.r) * ux + Math.cos(m.r) * uz) > 0.7, du = (aLoLargo ? m.f : m.w) / 2, dv = (aLoLargo ? m.w : m.f) / 2, L = 1e4;
    if (u + du < q.u0 || u - du > q.u1 || v + dv < q.v0 || v - dv > q.v1) return [q.p];
    const lados = [{ u0: -L, u1: u - du, v0: -L, v1: L }, { u0: u + du, u1: L, v0: -L, v1: L }, { u0: u - du, u1: u + du, v0: -L, v1: v - dv }, { u0: u - du, u1: u + du, v0: v + dv, v1: L }];
    return lados.map((k) => recortar(uv, k)).filter((p) => p.length >= 6).map((p) => {
      const w: number[] = [];
      for (let i = 0; i < p.length; i += 2) w.push(cx + ux * p[i] - uz * p[i + 1], cz + uz * p[i] + ux * p[i + 1]);
      return w;
    });
  }
  private armar(deReglas: Interior) {
    const c = this.enSuLugar(deReglas);
    const muros = new Paredes(), cosas = new Malla(), pisos: Record<Suelo, Malla> = { madera: new Malla(), ceramica: new Malla(), mosaico: new Malla() }, r = crearAzar(c.edificio * 7 + 3), publica = c.clase !== 'casa';
    const tono = elegir(r, PINTURA), { ux, uz } = c.caja;
    for (const q of c.cuartos) {
      if (q.p.length < 6) continue;
      const s = pisos[SUELO[q.uso]], gira = superficie(q.p) > 0 ? 1 : -1;
      for (const f of this.partes(c, q)) {
        const b = s.p.length / 3;
        for (let i = 0; i < f.length; i += 2) s.punto(f[i], PISO, f[i + 1], 0, 1, 0, (f[i] * ux + f[i + 1] * uz) / 2.4, (-f[i] * uz + f[i + 1] * ux) / 2.4);
        for (const i of earcut(f)) s.i.push(b + i);
      }
      const color: RGB = q.uso === 'banio' || q.uso === 'consultorio' ? [0.8, 0.89, 0.9] : q.uso === 'cocina' ? [0.93, 0.9, 0.8] : q.uso === 'calabozo' || q.uso === 'deposito' ? [0.68, 0.67, 0.63] : q.uso === 'nave' ? [0.96, 0.86, 0.76] : q.uso === 'infantil' ? [0.72, 0.85, 0.94] : q.uso === 'patio' ? [0.86, 0.76, 0.64] : q.uso === 'taller' ? [0.66, 0.68, 0.66] : publica ? [0.9, 0.88, 0.82] : r() < 0.5 ? tono : elegir(r, PINTURA);
      for (let i = 0; i < q.p.length; i += 2) this.pared(c, muros, q.p[i], q.p[i + 1], q.p[(i + 2) % q.p.length], q.p[(i + 3) % q.p.length], gira, color, q.uso, r);
      if (['living', 'dormitorio', 'ambiente', 'comedor', 'infantil'].includes(q.uso) && !c.muebles.some((m) => m.t === 'hueco' && dentroDe(q.p, m.x, m.z))) this.alfombra(c, cosas, q, r);
    }
    for (const m of c.muebles) dibujarMueble(cosas, m, PISO, c.rubro === 'farmacia' || c.clase === 'clinica');
    const desde = cosas.p.length;
    desordenar(this.ciudad, deReglas, cosas, PISO, dondeLaNota(deReglas));
    if (c !== deReglas) for (let i = desde + 2; i < cosas.p.length; i += 3) cosas.p[i] = aTierra(cosas.p[i]);
    const dato = new Float32Array(muros.dato), mm = this.malla('paredes', muros, this.muro); mm.setVerticesData('muroDato', dato, false, 3);
    mm.setVerticesData('muroLargo', new Float32Array(muros.largos), false, 2);
    const mallas = [mm, this.malla('muebles', cosas, this.mueble), ...(Object.keys(pisos) as Suelo[]).filter((k) => pisos[k].i.length).map((k) => this.malla(`piso ${k}`, pisos[k], this.suelos[k]))];
    for (const m of mallas) { m.setEnabled(false); m.layerMask |= BAJO_TECHO; if (c.abajo !== undefined) m.position.y = ALTO_PISO; }
    this.armadas.set(c.id, { mallas, dentro: false, cortada: false });
  }
  private alfombra(c: Interior, m: Malla, q: Interior['cuartos'][number], r: () => number) {
    const a = q.u1 - q.u0, b = q.v1 - q.v0; if (Math.min(a, b) < 3) return;
    const color = elegir(r, [[0.55, 0.2, 0.17], [0.28, 0.36, 0.45], [0.6, 0.5, 0.33], [0.32, 0.4, 0.28]] as RGB[]), { cx, cz, ux, uz } = c.caja, u = (q.u0 + q.u1) / 2, v = (q.v0 + q.v1) / 2;
    [[a * 0.27, b * 0.27, 1], [a * 0.27 - 0.12, b * 0.27 - 0.12, 1.5], [a * 0.27 - 0.22, b * 0.27 - 0.22, 1.05]].forEach(([du, dv, k], i) => m.cuadro([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([s, t]) => { const x = u + s * du, y = v + t * dv; return [cx + ux * x - uz * y, PISO + 0.008 + i * 0.004, cz + uz * x + ux * y]; }), [0, 1, 0], NADA, [color[0] * k, color[1] * k, color[2] * k]));
  }
  /** Una cara de pared vista desde el cuarto, con sus puertas, su canto de arriba, zócalo, ventanas y cuadros. */
  private pared(c: Interior, m: Paredes, ax: number, az: number, bx: number, bz: number, gira: number, color: RGB, uso: Uso, r: () => number) {
    const largo = Math.hypot(bx - ax, bz - az); if (largo < 0.05) return;
    const ux = (bx - ax) / largo, uz = (bz - az) / largo, nx = -uz * gira, nz = ux * gira, mx = (ax + bx) / 2, mz = (az + bz) / 2;   // n: hacia el cuarto
    const calle = alBorde(c.p, mx, mz) < 0.15, tab = calle ? null : c.tabiques.find(([px, pz, qx, qz]) => { const l = Math.hypot(qx - px, qz - pz); return Math.abs(((mx - px) * (qz - pz) - (mz - pz) * (qx - px)) / l) < 0.15 && Math.hypot(mx - (px + qx) / 2, mz - (pz + qz) / 2) < l / 2 + 0.2; });
    const dato = (dintel: number): [number, number, number] => (calle || !tab ? [-nx, -nz, 2 + dintel] : [(tab[0] + tab[2]) / 2, (tab[1] + tab[3]) / 2, dintel]);
    m.largo = calle || !tab ? [0, 0] : [(tab[2] - tab[0]) / 2, (tab[3] - tab[1]) / 2];
    const g = calle ? 0.14 : 0.07, en = (s: number, y: number, o: number): [number, number, number] => [ax + ux * s + nx * o, y, az + uz * s + nz * o];
    const cara = (s0: number, s1: number, y0: number, y1: number, o: number, q: RGB, arriba = q) => { if (s1 - s0 > 0.01) m.cuadro([en(s0, y0, o), en(s1, y0, o), en(s1, y1, o), en(s0, y1, o)], [nx, 0, nz], NADA, q, arriba); };
    const oscuro: RGB = [color[0] * 0.72, color[1] * 0.68, color[2] * 0.62], canto: RGB = [0.83, 0.8, 0.74];
    const ventanas = c.ventanas.map((id) => this.ciudad.ventanas[id]).filter((v) => calle && Math.abs((v.x - ax) * nx + (v.z - az) * nz) < 0.2 && Math.abs(v.ux * ux + v.uz * uz) > 0.9).map((v) => { const s = (v.x - ax) * ux + (v.z - az) * uz; return [s - v.ancho / 2, s + v.ancho / 2]; });
    const tramo = (s0: number, s1: number) => {
      const w = ventanas.find(([a, b]) => b > s0 + 0.02 && a < s1 - 0.02);
      if (w) { const a = Math.max(s0, w[0]), b = Math.min(s1, w[1]); if (a > s0) tramo(s0, a); hueco(a, b); if (b < s1) tramo(b, s1); return; }
      m.ahora = dato(0); cara(s0, s1, PISO, 0.14, g + 0.015, [0.36, 0.27, 0.2]); cara(s0, s1, PISO, 0.9, g, oscuro, color); cara(s0, s1, 0.9, ALTA, g, color);
      m.cuadro([en(s0, ALTA, g), en(s1, ALTA, g), en(s1, ALTA, 0), en(s0, ALTA, 0)], [0, 1, 0], NADA, canto);
    };
    /** Una ventana: pared abajo y arriba, y el espesor del muro a la vista. */
    const hueco = (a: number, b: number) => {
      const marco: RGB = [0.92, 0.9, 0.85];
      m.ahora = dato(0); cara(a, b, PISO, 0.14, g + 0.015, [0.36, 0.27, 0.2]); cara(a, b, PISO, 0.9, g, oscuro, color); cara(a, b, 0.9, ANTEPECHO, g, color);
      m.cuadro([en(a, ANTEPECHO, g + 0.05), en(b, ANTEPECHO, g + 0.05), en(b, ANTEPECHO, 0), en(a, ANTEPECHO, 0)], [0, 1, 0], NADA, marco); cara(a, b, ANTEPECHO - 0.06, ANTEPECHO, g + 0.05, marco);
      m.ahora = dato(1); for (const q of [a, b]) m.cuadro([en(q, ANTEPECHO, 0), en(q, ANTEPECHO, g), en(q, DINTEL, g), en(q, DINTEL, 0)], [q === a ? ux : -ux, 0, q === a ? uz : -uz], NADA, marco);
      for (const [q0, q1, y0, y1] of [[a - 0.08, a, ANTEPECHO, DINTEL + 0.08], [b, b + 0.08, ANTEPECHO, DINTEL + 0.08], [a, b, DINTEL, DINTEL + 0.08]]) cara(q0, q1, y0, y1, g + 0.02, marco);
      cara(a, b, DINTEL, ALTA, g, color); m.cuadro([en(a, ALTA, g), en(b, ALTA, g), en(b, ALTA, 0), en(a, ALTA, 0)], [0, 1, 0], NADA, canto);
    };
    const vanos = c.puertas.map((id) => this.ciudad.puertas[id]).map((p) => ({ x: p.x, z: aTierra(p.z), ux: p.ux, uz: p.uz })).filter((p) => Math.abs((p.x - ax) * nx + (p.z - az) * nz) < 0.2 && Math.abs(p.ux * ux + p.uz * uz) > 0.9).map((p) => (p.x - ax) * ux + (p.z - az) * uz).filter((s) => s > 0.3 && s < largo - 0.3).sort((a, b) => a - b);
    let s0 = 0; const libres: [number, number][] = [];
    for (const s of [...vanos, Infinity]) {
      const fin = Math.min(largo, s - VANO / 2); tramo(s0, fin); libres.push([s0, fin]);
      if (s === Infinity) break;
      m.ahora = dato(0); for (const q of [fin, s + VANO / 2]) m.cuadro([en(q, PISO, 0), en(q, PISO, g), en(q, ALTO_PUERTA, g), en(q, ALTO_PUERTA, 0)], [q === fin ? ux : -ux, 0, q === fin ? uz : -uz], NADA, [0.88, 0.85, 0.78]);
      for (const [q0, q1] of [[fin - 0.09, fin], [s + VANO / 2, s + VANO / 2 + 0.09]]) cara(q0, q1, PISO, ALTO_PUERTA + 0.08, g + 0.02, [0.5, 0.34, 0.2]);
      m.ahora = dato(1); cara(fin, s + VANO / 2, ALTO_PUERTA, ALTA, g, color); m.cuadro([en(fin, ALTA, g), en(s + VANO / 2, ALTA, g), en(s + VANO / 2, ALTA, 0), en(fin, ALTA, 0)], [0, 1, 0], NADA, canto);
      s0 = s + VANO / 2;
    }
    if (uso === 'calabozo' || uso === 'deposito') return;
    for (const [a, b] of libres) for (let s = a + 1.6; s < b - 1.3; s += 2.9) {
      m.ahora = dato(0);
      const pintada = r(), cuadro = r();
      if (ventanas.some(([a0, b0]) => s + 0.8 > a0 && s - 0.8 < b0)) continue;
      if (calle && !c.ventanas.length && pintada < 0.75) { cara(s - 0.66, s + 0.66, 1.04, 2.16, g + 0.01, [0.95, 0.94, 0.9]); for (const k of [-0.6, 0.03]) cara(s + k, s + k + 0.57, 1.1, 2.1, g + 0.02, [0.55, 0.72, 0.8], [0.78, 0.9, 0.95]); }
      else if (cuadro < 0.45) { const w = entre(r, 0.25, 0.5), y = entre(r, 1.45, 1.6), q = elegir(r, HOJAS); cara(s - w - 0.04, s + w + 0.04, y - 0.04, y + 0.6, g + 0.01, [0.3, 0.2, 0.12]); cara(s - w, s + w, y, y + 0.56, g + 0.02, [q[0] + 0.3, q[1] + 0.3, q[2] + 0.25], [0.8, 0.82, 0.78]); }
    }
  }
  private malla(nombre: string, m: Malla, mat: StandardMaterial) {
    const q = new Mesh(nombre, this.e.escena), d = new VertexData();
    d.positions = new Float32Array(m.p); d.normals = new Float32Array(m.n); d.uvs = new Float32Array(m.u); d.colors = new Float32Array(m.c); d.indices = new Uint32Array(m.i); d.applyToMesh(q);
    q.material = mat; q.hasVertexAlpha = false; q.isPickable = false; q.receiveShadows = false; return q;
  }
}

function pintarMadera(g: CanvasRenderingContext2D) {
  const r = crearAzar(51); g.fillStyle = '#6b4a30'; g.fillRect(0, 0, 512, 512);
  for (let j = 0; j < 12; j++) { const y = (j * 512) / 12, corre = r() * 400; for (let k = 0; k < 3; k++) { const x = ((k * 512) / 2 + corre) % 512 - 128, t = entre(r, 0.85, 1.12); g.fillStyle = `rgb(${142 * t},${98 * t},${62 * t})`; g.fillRect(x, y + 1.5, 254, 512 / 12 - 3); g.strokeStyle = 'rgba(60,34,18,.22)'; for (let v = 0; v < 5; v++) { const q = y + 5 + v * 7 + r() * 3; g.beginPath(); g.moveTo(x, q); g.bezierCurveTo(x + 80, q + r() * 5 - 2, x + 170, q + r() * 5 - 2, x + 254, q); g.stroke(); } } }
}
function pintarBaldosas(g: CanvasRenderingContext2D, n: number, l: string[], junta: string) {
  const r = crearAzar(n * 17), a = 512 / n; g.fillStyle = junta; g.fillRect(0, 0, 512, 512);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { g.fillStyle = l.length === 2 ? l[(i + j) % 2] : elegir(r, l); g.fillRect(i * a + 1.5, j * a + 1.5, a - 3, a - 3); g.fillStyle = `rgba(60,40,25,${r() * 0.09})`; g.fillRect(i * a + 1.5, j * a + 1.5, a - 3, a - 3); }
}
