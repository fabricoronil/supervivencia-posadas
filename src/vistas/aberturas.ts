/** Ventanas, puertas con llave, tablas y vallas: lo que se ve, suena y se puede hacer. Las reglas: reglas/sistemas/aberturas.ts. */
import { Aberturas3D } from '../dibujo/aberturas';
import type { Accion } from '../pantallas/acciones';
import { ABIERTA, CERRADA, ROTA, type Ventana } from '../reglas/interiores';
import type { Foto } from '../reglas/mundo';
import { cuantas } from '../reglas/objetos';
import { deFrente, ladoDe, MAX_TABLAS, muebleParaTrabar, tieneLlaveDe, type FotoAberturas } from '../reglas/sistemas/aberturas';
import type { Contexto, SucesoDeSistema, Vista } from './index';

interface Salto { dx: number; dz: number; x: number; z: number; t: number; total: number }

export class VistaAberturas implements Vista {
  private dibujo: Aberturas3D;
  private f: FotoAberturas = { v: [], t: [], p: [], l: [], m: [], c: [], f: [] };
  private tablas = new Map<number, number>();
  private pestillos = new Set<number>(); private llaves = new Set<number>();
  private corridos = '';
  private trepan = new Map<number, number>();
  private saltos = new Map<string, Salto>();
  private quieto = 0;   // clavado mientras el pedido va y vuelve
  constructor(private c: Contexto) { this.dibujo = new Aberturas3D(c.escena, c.ciudad); }

  recibir(mio: unknown, _f: Foto) {
    const f = mio as FotoAberturas | undefined, { ciudad } = this.c;
    if (!f) return;
    ciudad.acomodarVentanas(f.v, f.t.map(([id]) => id));
    ciudad.acomodarTrabas(f.m);
    // en la partida propia la ciudad es la misma y ya está cambiada: se compara con lo último que se dibujó
    const corridos = JSON.stringify(f.m);
    if (corridos !== this.corridos) {
      const antes = new Map(this.f.m), ahora = new Map(f.m), casas = new Set<number>();
      for (const id of new Set([...antes.keys(), ...ahora.keys()])) if (antes.get(id) !== ahora.get(id)) casas.add(ciudad.puertas[id].casa);
      this.corridos = corridos;
      for (const id of casas) this.c.ciudad3d.interiores.rearmar(id);
    }
    this.f = f;
    this.tablas = new Map(f.t);
    this.pestillos = new Set(f.p);
    this.llaves = new Set(f.l);
    this.trepan = new Map(f.c);
  }
  private conPestillo(v: Ventana) { return !!(v.cerrada && v.pestillo) !== this.pestillos.has(v.id); }
  private conLlave(id: number) { return !!this.c.ciudad.puertas[id].llave !== this.llaves.has(id); }

  suceso(s: SucesoDeSistema) {
    const { sonido, vol, lado, partida, escena } = this.c;
    sonido.abertura(vol(s.x, s.z, s.que === 'vidrio' || s.que === 'rompe' ? 50 : 25), s.que, lado(s.x, s.z));
    if (s.que === 'portazo' && Math.hypot(s.x - this.c.yo.x, s.z - this.c.yo.z) < 3) escena.temblar(0.14);
    if (!s.quien) return;
    const p = this.c.gente.vivos.get(s.quien);
    if (!p) return;
    const mia = s.quien === partida?.yo, x = mia ? this.c.yo.x : p.x, z = mia ? this.c.yo.z : p.z;
    this.saltos.set(s.quien, { dx: s.x - x, dz: s.z - z, x: s.x, z: s.z, t: 0, total: s.v ?? 1 });
    if (mia) this.c.yo.r = Math.atan2(s.x - x, s.z - z);
  }

  cuadro(dt: number) {
    const { ciudad, ciudad3d, gente, horda, foto, yo, partida } = this.c;
    this.quieto = Math.max(0, this.quieto - dt);
    this.dibujo.animar(dt, ciudad3d.interiores.conHueco, this.tablas, (v) => ciudad3d.interiores.topeDe(v));
    for (const [id, q] of this.saltos) {
      const p = gente.vivos.get(id), mia = id === partida?.yo;
      q.t += dt;
      if (!p) { this.saltos.delete(id); continue; }
      const donde = mia ? yo : { x: p.mx, z: p.mz }, llego = Math.hypot(donde.x - q.x, donde.z - q.z) < 0.35;
      const corto = q.t > 0.4 && !llego && q.t < q.total - 0.1 && foto?.jugadores.find((j) => j.id === id)?.a !== 'saquear';
      if (llego || corto || q.t > q.total + 0.8) {
        if (llego && !mia) { p.x = q.x; p.z = q.z; }
        Object.assign(p.trepa, { alto: 0, x: 0, z: 0 });
        this.saltos.delete(id);
        continue;
      }
      const f = Math.min(1, q.t / q.total), va = f * f * (3 - 2 * f);
      Object.assign(p.trepa, { alto: Math.sin(Math.PI * Math.min(1, f * 1.02)) * 0.85, x: q.dx * va, z: q.dz * va });
      p.anim = 'caminar';
    }
    for (const z of horda.vivos.values()) {
      const que = this.trepan.get(z.id);
      if (que === undefined) { if (z.alto) z.alto = Math.max(0, z.alto - dt * 4); continue; }
      let d = 1;
      for (const q of que ? ciudad.ventanasCerca(z.x, z.z, 2) : ciudad.vallasCerca(z.x, z.z, 1.5)) d = Math.min(d, deFrente(q, 1.4, z));
      const alto = 0.9 * Math.max(0, 1 - (d / 0.75) ** 2);
      z.alto += (alto - z.alto) * Math.min(1, dt * 9);
    }
  }
  paso() { const p = this.c.partida; return this.quieto > 0 || (p && this.saltos.has(p.yo)) ? 0 : 1; }

  acciones(): Accion[] {
    const { ciudad, yo, foto, hacer } = this.c, mochila = foto?.yo?.mochila ?? [], l: Accion[] = [];
    if (foto?.yo?.tarea) return l;
    const pedir = (que: string, id: number, v = 0) => () => { hacer('aberturas', que, id, v); if (que === 'trepar' || que === 'valla') this.quieto = 0.35; };
    const conMadera = cuantas(mochila, 'martillo') > 0 && cuantas(mochila, 'tabla') > 0;

    const v = ciudad.ventanasCerca(yo.x, yo.z, 2).filter((q) => deFrente(q, q.ancho / 2 + 0.4, yo) < 1.35).sort((a, b) => Math.hypot(a.x - yo.x, a.z - yo.z) - Math.hypot(b.x - yo.x, b.z - yo.z))
      .find((q) => { const s = ladoDe(q, yo); return ciudad.seVe(yo.x, yo.z, q.x + q.nx * s * 0.75, q.z + q.nz * s * 0.75); });
    if (v) {
      // un poco más lejos de lo que está: si hay un mueble para revisar abajo de la ventana, la E es para el mueble
      const estado = ciudad.estadoVentana(v.id), adentro = ladoDe(v, yo) < 0, capas = this.tablas.get(v.id) ?? 0, d = deFrente(v, 9, yo) + 0.45;
      const sumar = (que: string, texto: string, aparte = false, icono = 'ventana') => l.push({ id: `ventana ${v.id} ${que}`, texto, icono, d: d + l.length * 0.01, aparte, hacer: pedir(que, v.id) });
      if (capas) sumar('sacar', 'Sacar las tablas de la ventana', false, 'tabla');
      else if (estado === CERRADA) {
        sumar('abrir', 'Abrir la ventana');
        if (adentro) sumar('pestillo', this.conPestillo(v) ? 'Destrabar la ventana' : 'Trabar la ventana', true);
        sumar('romper', 'Romper el vidrio (hace ruido)', true);
      } else {
        sumar('trepar', estado === ROTA ? 'Trepar (hay vidrios)' : 'Trepar por la ventana');
        if (estado === ABIERTA) sumar('cerrar', 'Cerrar la ventana', true);
        if (estado === ROTA) sumar('limpiar', 'Sacar los vidrios del marco', true);
      }
      if (conMadera && capas < MAX_TABLAS) sumar('clavar', capas ? 'Clavar más tablas en la ventana' : 'Clavar tablas en la ventana', true, 'tabla');
    }

    const w = ciudad.vallasCerca(yo.x, yo.z, 1.05)[0];
    if (w) l.push({ id: `valla ${w.id}`, texto: 'Trepar la valla', icono: 'valla', d: deFrente(w, 99, yo) + 0.6, hacer: () => pedir('valla', w.id, yo.anim === 'correr' ? 1 : 0)() });

    const p = ciudad.puertaAMano(yo.x, yo.z, 1.9);
    if (p && ciudad.estadoPuerta(p.id) === CERRADA) {
      const adentro = ladoDe(p, yo) < 0, llave = this.conLlave(p.id), d = Math.hypot(p.x - yo.x, p.z - yo.z) + 0.02, capas = foto?.tapias.find(([k]) => k === p.id)?.[1] ?? 0;
      const sumar = (que: string, texto: string, icono = 'puerta') => l.push({ id: `puerta ${p.id} ${que}`, texto, icono, d: d + l.length * 0.01, aparte: true, hacer: pedir(que, p.id) });
      if (p.calle) {
        if (adentro || tieneLlaveDe(mochila, p.casa)) sumar('llave', llave ? 'Sacar la llave' : 'Cerrar con llave', 'llavecasa');
        else if (llave) {
          if (cuantas(mochila, 'llave') || cuantas(mochila, 'destornillador')) sumar('forzar', 'Forzar la cerradura (hace ruido)', 'destornillador');
          if (p.id === ciudad.interiores[p.casa].puertas[0] && !this.f.f.includes(p.id)) sumar('felpudo', 'Mirar abajo del felpudo', 'mano');
        }
        if (adentro && muebleParaTrabar(ciudad, p.id) >= 0) sumar('trabar', 'Trabar la puerta con un mueble', 'mano');
      }
      if (conMadera && capas < MAX_TABLAS) l.push({ id: `puerta ${p.id} clavar`, texto: capas ? 'Clavar más tablas en la puerta' : 'Clavar tablas en la puerta', icono: 'tabla', d: d + 0.2, aparte: true, hacer: () => this.c.orden({ o: 'fabricar', id: 'tapiar' }) });
    }
    return l;
  }
  terminar() {
    for (const [id] of this.saltos) { const p = this.c.gente.vivos.get(id); if (p) Object.assign(p.trepa, { alto: 0, x: 0, z: 0 }); }
    this.saltos.clear();
    this.recibir({ v: [], t: [], p: [], l: [], m: [], c: [], f: [] } satisfies FotoAberturas, null as unknown as Foto);
    this.dibujo.limpiar();
    this.quieto = 0;
  }
}
