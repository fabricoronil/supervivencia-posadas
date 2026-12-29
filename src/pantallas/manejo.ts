/** Manejar un auto desde esta pantalla: subir, volante, pedales, choques, cámara y tablero. */
import './manejo.css';
import type { Autos3D } from '../dibujo/autos';
import type { Escena } from '../dibujo/escena';
import { ALCANCE_AUTO, AUTOS, conducir, hastaElAuto, type EnMarcha, type Obstaculo } from '../reglas/autos';
import { desempacar, pinchadas, rinde } from '../reglas/averias';
import type { Ciudad } from '../reglas/ciudad';
import { nombreAuto } from '../reglas/llaves';
import type { Foto, Orden, Suceso } from '../reglas/mundo';
import { $ } from './hud';
import { icono } from './iconos';
import type { Sonido } from './sonido';
import { verAuto } from './taller';

type Yo = { x: number; z: number; r: number };
const LEJOS = 22;            // la cámara se aleja para ver venir la calle
const PARA_BAJAR = 4;        // metros por segundo: más rápido no se puede bajar
const angulo = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export class Manejo {
  /** El auto que se está manejando, o -1. */
  id = -1;
  /** El auto al que se puede subir desde acá, o -1. */
  cerca = -1;
  private marcha: EnMarcha = { x: 0, z: 0, r: 0, vel: 0, giro: 0 };
  private distancia = 20;
  private puestos = new Map<number, string>();
  private cartel = document.createElement('div');
  private pausaChoque = 0;
  /** Segundos de aturdimiento después de un choque fuerte: no responde a los pedales. */
  private aturdido = 0;
  /** Para no pedir arranque en cada cuadro con el pedal apretado. */
  private pideArranque = 0;
  /** Los que van de acompañantes, y en qué auto va esta pantalla (o -1). */
  pasajeros: ReadonlySet<string> = new Set();
  va = -1;

  constructor(private ciudad: Ciudad, private autos: Autos3D, private escena: Escena, private sonido: Sonido, private orden: (o: Orden) => void, private aviso: (t: string) => void) {
    this.cartel.id = 'auto-cartel';
    this.cartel.hidden = true;
    $('accion').after(this.cartel);
  }
  get velocidad() { return Math.abs(this.marcha.vel); }

  empezar() {
    this.dejar();
    this.puestos.clear();
    this.autos.recibir([], new Set());
    this.ciudad.reponerAutos();
  }
  terminar() {
    this.dejar();
    this.puestos.clear();
    this.autos.recibir([], new Set());
    this.sonido.motor(-1, 0);
  }
  private dejar() {
    if (this.id >= 0) this.escena.distanciaMeta = this.distancia;
    this.id = this.autos.propio = this.cerca = -1;
    document.body.classList.remove('manejando');
  }

  /** Lo que llega de la partida. `soyElMundo`: esta computadora ya movió los autos al calcular las reglas. */
  recibir(f: Foto, yoId: string, yo: Yo, soyElMundo: boolean) {
    const mio = f.jugadores.find((j) => j.id === yoId);
    let estaciono = false;
    for (const [id, x, z, r, , quien] of f.autos) {
      const como = quien ? 'anda' : `${x} ${z} ${r}`;
      if (this.puestos.get(id) === como) continue;
      this.puestos.set(id, como);
      estaciono ||= !quien;
      if (soyElMundo) continue;
      if (quien) this.ciudad.sacarAuto(id); else this.ciudad.dejarAuto(id, x, z, r);
    }
    if (mio && mio.auto !== this.id) {
      if (mio.auto >= 0) {
        const [, x, z, r] = f.autos.find((a) => a[0] === mio.auto)!;
        this.distancia = this.escena.distanciaMeta;
        this.escena.distanciaMeta = Math.max(this.distancia, LEJOS);
        this.marcha = { x, z, r, vel: 0, giro: 0 };
        this.id = this.autos.propio = mio.auto;
        document.body.classList.add('manejando');
      } else this.dejar();
      yo.x = mio.x;
      yo.z = mio.z;
      yo.r = mio.r;
    } else if (mio && this.id >= 0 && Math.hypot(mio.x - this.marcha.x, mio.z - this.marcha.z) > 9) Object.assign(this.marcha, { x: mio.x, z: mio.z, vel: 0 });
    else if (mio && this.id < 0 && estaciono && !this.ciudad.entra(yo.x, yo.z)) Object.assign(yo, this.ciudad.libreCerca(yo.x, yo.z));   // le estacionaron encima
    this.autos.recibir(f.autos, new Set(f.jugadores.filter((j) => j.l).map((j) => j.id)));
  }

  /** La tecla o el botón de subir y bajar. */
  subirOBajar() {
    if (this.va >= 0) { this.orden({ o: 'bajar' }); return; }
    if (this.id < 0) { if (this.cerca >= 0) this.orden({ o: 'subir', id: this.cerca }); return; }
    if (this.velocidad > PARA_BAJAR) this.aviso('Frená antes de bajarte'); else this.orden({ o: 'bajar' });
  }

  /** Un cuadro al volante. Deja a la persona donde está el auto. */
  avanzar(dt: number, q: { pedal: number; volante: number; freno: boolean }, f: Foto, yoId: string, yo: Yo) {
    const e = f.autos.find((x) => x[0] === this.id), v = desempacar(e?.[7] ?? 100, 0, e?.[9] ?? 0), a = this.marcha;
    const { modelo: m, tira } = rinde(AUTOS[this.ciudad.autos[this.id].modelo], v), chicotea = pinchadas(v) > 0 && this.velocidad > 2;
    this.aturdido = Math.max(0, this.aturdido - dt);
    if (this.aturdido) q = { pedal: 0, volante: q.volante * 0.3, freno: false };
    if (chicotea) this.escena.temblar(0.05 + this.velocidad * 0.006);
    // si tiene con qué arrancar, con acelerar alcanza; y si no, que diga qué falta
    this.pideArranque -= dt;
    if (q.pedal && !v.prendido && this.pideArranque <= 0) { this.pideArranque = v.anda ? 1 : 4; this.orden({ o: 'auto', id: this.id, que: 'arrancar' }); }
    const f0 = conducir(this.ciudad, m, a, { ...q, volante: Math.max(-1, Math.min(1, q.volante + tira * Math.min(1, a.vel / 5))) }, dt, v.anda && v.prendido, this.obstaculos(f, yoId));
    this.pausaChoque = Math.max(0, this.pausaChoque - dt);
    if (f0 > 1.5 && !this.pausaChoque) {
      this.pausaChoque = 0.5;
      this.sonido.choque(1, f0);
      this.escena.temblar(Math.min(1.7, f0 * 0.13));
      if (f0 > 5) {
        this.aturdido = Math.min(1.6, f0 * 0.1);
        $('lienzo').animate([{ filter: 'blur(5px) brightness(1.7)' }, { filter: 'blur(3px) brightness(.55)', offset: 0.3 }, { filter: 'none' }], { duration: Math.min(1800, f0 * 130) });
      }
      this.orden({ o: 'choque', f: f0 });
    }
    if ((q.freno || q.pedal * a.vel < 0) && this.velocidad > 6) this.sonido.frenada();
    this.sonido.motor(v.prendido ? this.velocidad / m.velocidad : -1, 1, q.pedal !== 0);
    this.autos.poner(this.id, a);
    yo.x = a.x;
    yo.z = a.z;
    yo.r = a.r;
    // la cámara se acomoda detrás del auto: arriba de la pantalla es siempre adelante
    if (!this.escena.aMano) this.escena.giroMeta = this.escena.giro + angulo(a.r - this.escena.giro) * 0.35;
  }
  private obstaculos(f: Foto, yoId: string): Obstaculo[] {
    const l: Obstaculo[] = [];
    for (const j of f.jugadores) {
      if (j.id === yoId || j.muerto || this.pasajeros.has(j.id) || Math.hypot(j.x - this.marcha.x, j.z - this.marcha.z) > 8) continue;
      if (j.auto < 0) l.push({ x: j.x, z: j.z, radio: 0.3 });
      else for (const k of [-1.2, 0, 1.2]) l.push({ x: j.x + Math.sin(j.r) * k, z: j.z + Math.cos(j.r) * k, radio: 0.8 });
    }
    return l;
  }

  suceso(s: Suceso, yoId: string, vol: (x: number, z: number, alcance?: number) => number) {
    if (s.s === 'puertaAuto') this.sonido.puertaAuto(vol(s.x, s.z));
    else if (s.s === 'choque' && s.id !== yoId) this.sonido.choque(vol(s.x, s.z, 70), s.f);
    else if (s.s === 'alarma') this.sonido.alarma(vol(s.x, s.z, 110));
    else if (s.s === 'pinchazo') this.sonido.pinchazo(vol(s.x, s.z));
    else if (s.s === 'atropello' && s.id === yoId) { this.marcha.vel *= 0.85; this.escena.temblar(0.3); this.sonido.choque(0.5, 4); }
  }

  /** A pie: qué auto queda a mano, y cómo suena el que pasa cerca. */
  mirar(yo: Yo, f: Foto, puede: boolean, vol: (x: number, z: number, alcance?: number) => number) {
    this.cerca = -1;
    if (this.id < 0) {
      const usados = new Map(f.autos.map((a) => [a[0], a]));
      let dm = ALCANCE_AUTO, suena = -1, fuerte = 0;
      for (const [id, x, z, , vel, , , , , bits] of f.autos) if (bits & 8192 && vol(x, z, 60) > fuerte) { fuerte = vol(x, z, 60); suena = Math.abs(vel) / AUTOS[this.ciudad.autos[id].modelo].velocidad; }
      this.sonido.motor(suena, fuerte * (this.va >= 0 ? 1 : 0.7));
      if (puede && this.va < 0) for (const e of this.ciudad.autos) {
        const u = usados.get(e.id), a = u ? { x: u[1], z: u[2], r: u[3] } : e;
        if (u?.[5] || Math.abs(a.x - yo.x) > 5 || Math.abs(a.z - yo.z) > 5) continue;
        const d = hastaElAuto(a, AUTOS[e.modelo], yo.x, yo.z);
        if (d < dm && this.ciudad.alcanza(yo.x, yo.z, a.x, a.z)) { dm = d; this.cerca = e.id; }
      }
    }
    const dice = this.va >= 0 ? 'Bajar del auto' : this.id >= 0 ? (this.velocidad < 0.5 ? 'Bajar del auto' : '') : this.cerca >= 0 ? `Subir: ${nombreAuto(this.ciudad.autos[this.cerca].modelo, this.ciudad.autos[this.cerca].color)}` : '';
    const cerrado = this.id < 0 && this.cerca >= 0 && verAuto(f, this.ciudad, this.cerca).cerrado;
    this.cartel.hidden = !dice || !puede;
    if (this.cartel.dataset.f !== dice + cerrado) {
      this.cartel.dataset.f = dice + cerrado;
      const b = document.createElement('b');
      b.textContent = 'V';
      const g = document.createElement('b'), t = document.createElement('span');
      g.textContent = 'G';
      t.textContent = dice + (cerrado ? ' (cerrado)' : '');
      this.cartel.replaceChildren(b, t, ...(this.va < 0 ? [g, 'Mirar'] : []));
    }
    const boton = $('t-auto');
    boton.hidden = !puede || (this.id < 0 && this.cerca < 0 && this.va < 0);
    $('t-taller').hidden = boton.hidden || this.va >= 0;
    const adentro = this.id >= 0 || this.va >= 0, hace = adentro ? 'Bajar del auto' : 'Subir al auto';
    if (boton.ariaLabel !== hace || boton.dataset.f !== hace) { boton.ariaLabel = boton.dataset.f = hace; boton.innerHTML = icono(adentro ? 'puerta' : 'auto'); }
  }
  /** Va donde se ve el arma: manejando no se usa. */
  tablero(f: Foto) {
    if (this.id < 0) return;
    const e = f.autos.find((a) => a[0] === this.id), nafta = e?.[6] ?? 0, v = desempacar(e?.[7] ?? 0, 0, e?.[9] ?? 0), mal = pinchadas(v);
    $('arma').textContent = `${AUTOS[this.ciudad.autos[this.id].modelo].nombre} · ${Math.round(this.velocidad * 3.6)} km/h · nafta ${nafta}% · motor ${v.motor}%${mal ? ` · ${mal === 1 ? '1 rueda' : `${mal} ruedas`} mal` : ''}${v.prendido ? '' : v.anda ? ' · apagado' : ' · no arranca'}${v.cerrado ? ' · trabado' : ''}`;
  }
}
