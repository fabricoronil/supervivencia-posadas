/** Lo de adentro de las casas en la pantalla: qué se puede hacer con cada mueble, las luces, los sonidos y las notas. */
import '../pantallas/hogar.css';
import { asiento, Hogar3D, type Abierto } from '../dibujo/hogar3d';
import { LAMPARAS, lamparas, vision } from '../dibujo/vision';
import type { Accion } from '../pantallas/acciones';
import { SonidosHogar } from '../pantallas/sonidos-hogar';
import { enDibujo, lejania, mismoPiso } from '../reglas/altura';
import { COMIDAS } from '../reglas/comidas';
import { lucesDe, notaDe } from '../reglas/historias';
import { alFrente, brillosDe, cuartoEn, deCaja, dondeLaNota, hastaMueble, llavesDe, muebleDe, numeroDe, type Brillo } from '../reglas/hogar';
import type { Interior, Mueble } from '../reglas/interiores';
import { cuantas, objeto } from '../reglas/objetos';
import { ACUESTA, CANILLA, COCINA, LAVA, SIENTA, SUENA, type FotoVida } from '../reglas/sistemas/vida';
import type { Contexto, SucesoDeSistema, Vista } from './index';

const NOMBRE: Partial<Record<Mueble['t'], string>> = { sofa: 'el sofá', sillon: 'el sillón', sillas: 'una silla', mesa: 'la mesa', banco: 'el banco', inodoro: 'el inodoro', cama: 'la cama', catre: 'el catre', colchon: 'el colchón', camilla: 'la camilla' };

export class VistaVida implements Vista {
  private f: FotoVida | null = null;
  private casa3d: Hogar3D;
  private sonidos: SonidosHogar;
  private casillas = new Map<number, number>();   // las luces que no están como al empezar
  private velas = new Set<string>();
  private espera = 0;
  private firma = '';
  private t = 0;
  private fuegos: { m: Mueble; hasta: number }[] = [];
  private cerca: { q: Interior; cuarto: number; vela?: [number, number]; tele?: boolean; d: number }[] = [];
  private aparatos: { radio: number; tele: number } = { radio: 0, tele: 0 };
  private nota = document.createElement('div');
  private sueno = document.createElement('div');
  private leyendoEn = { x: 0, z: 0 };
  constructor(private c: Contexto) {
    this.casa3d = new Hogar3D(c.escena, c.ciudad3d, (id) => c.gente.vivos.get(id));
    this.sonidos = new SonidosHogar(c.sonido);
    this.nota.id = 'nota';
    this.sueno.id = 'sueno';
    this.nota.hidden = this.sueno.hidden = true;
    this.nota.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.nota.hidden = true; });
    (document.getElementById('hud') ?? document.body).append(this.sueno, this.nota);
  }
  private get mio() { const yo = this.c.partida?.yo; return this.f?.u.find(([id]) => id === yo) ?? null; }
  private prendida(q: Interior, cuarto: number) { return !!this.f?.l && ((this.casillas.get(q.id) ?? lucesDe(q)) >> cuarto & 1) === 1; }

  recibir(mio: unknown) {
    this.f = (mio as FotoVida | undefined) ?? null;
    if (!this.f) return;
    this.casillas = new Map(this.f.c);
    this.velas = new Set(this.f.v.map(([casa, cuarto]) => `${casa},${cuarto}`));
    const poses = this.casa3d.poses;
    poses.clear();
    for (const [id, como, mueble] of this.f.u) {
      const j = this.c.foto?.jugadores.find((q) => q.id === id), q = muebleDe(this.c.ciudad, mueble);
      // el propio se levanta apenas camina, sin esperar a que conteste quien lleva la partida
      if (j && q && !(id === this.c.partida?.yo && this.c.yo.anim !== 'quieto')) poses.set(id, { ...asiento(q.m, j.x, j.z, como === 1), acostado: como === 1 });
    }
  }
  suceso(s: SucesoDeSistema) {
    const v = this.c.vol(s.x, s.z), lugar = s.id === undefined ? undefined : this.c.ciudad.saqueables[s.id];
    if (s.que === 'nota') { this.leer(s.id!); this.sonidos.uno('nota', 1); return; }
    if (s.que === 'abre') { this.sonidos.abre(lugar?.tipo ?? '', v); return; }
    if (s.que === 'sale') { this.sonidos.sale(lugar?.tipo ?? '', v); return; }
    if (s.que === 'fuego') { const casa = this.c.ciudad.interiorEn(s.x, s.z) ?? this.casaDe(s.x, s.z), m = casa?.muebles.find((q) => q.x === s.x && q.z === s.z); if (m) this.fuegos.push({ m, hasta: this.t + (s.v ?? 5) }); }
    this.sonidos.uno(s.que, v, s.id, s.v);
  }
  private casaDe(x: number, z: number) { for (const c of this.c.ciudad.interioresCerca(x, z, 3)) if (c.muebles.some((q) => q.x === x && q.z === z)) return c; return null; }
  private leer(casa: number) {
    const q = this.c.ciudad.casa(casa), n = q && notaDe(q);
    if (!n) return;
    const titulo = document.createElement('small'), texto = document.createElement('p'), cerrar = document.createElement('button');
    titulo.textContent = n[0];
    texto.textContent = n[1];
    cerrar.type = 'button';
    cerrar.tabIndex = -1;
    cerrar.textContent = 'Guardarla en su lugar';
    this.nota.replaceChildren(titulo, texto, cerrar);
    this.nota.hidden = false;
    this.leyendoEn = { x: this.c.yo.x, z: this.c.yo.z };
  }
  tecla(code: string, baja: boolean) {
    if (!baja || this.nota.hidden) return false;
    if (code !== 'KeyE') return false;
    this.nota.hidden = true;
    return true;
  }

  acciones(): Accion[] {
    const { ciudad, yo, foto } = this.c, casa = this.f && ciudad.interiorEn(yo.x, yo.z), l: Accion[] = [];
    if (!casa || !foto?.yo || foto.yo.tarea || !this.nota.hidden) return l;   // haciendo algo no se ofrece empezar de nuevo
    const pedir = (que: string, id: number, v = 0) => () => this.c.hacer('vida', que, id, v), mochila = foto.yo.mochila, uso = this.mio;
    if (uso) l.push({ id: 'levantarse', texto: 'Levantarte', icono: 'sube', d: 0, hacer: pedir('levantar', uso[2]) });
    for (const k of llavesDe(ciudad, casa)) {
      const d = Math.hypot(k.x - yo.x, k.z - yo.z);
      if (d > 1.7 || cuartoEn(casa, yo.x, yo.z) !== k.cuarto) continue;
      l.push({ id: `luz ${casa.id} ${k.cuarto}`, texto: this.f!.l ? (this.prendida(casa, k.cuarto) ? 'Apagar la luz' : 'Prender la luz') : 'Probar la llave de luz', icono: 'lampara', d: d + 0.35, hacer: pedir('luz', casa.id, k.cuarto) });
    }
    const cuarto = cuartoEn(casa, yo.x, yo.z), vela = this.velas.has(`${casa.id},${cuarto}`);
    if (cuarto >= 0 && (vela || cuantas(mochila, 'vela'))) l.push({ id: 'vela', texto: vela ? 'Apagar la vela' : 'Prender una vela', icono: 'vela', d: 3, aparte: true, hacer: pedir('vela', casa.id, cuarto) });
    const nota = dondeLaNota(casa);
    for (const [i, m] of casa.muebles.entries()) {
      const d = hastaMueble(m, yo.x, yo.z);
      if (d > 1.2) continue;
      const p = alFrente(m, 0.2);
      if (!ciudad.seVe(yo.x, yo.z, p.x, p.z) && !ciudad.seVe(yo.x, yo.z, m.x, m.z)) continue;
      const id = numeroDe(casa.id, i), sumar = (que: string, texto: string, icono: string, mas: number, v = 0, aparte = false) => l.push({ id: `${que} ${id} ${v}`, texto, icono, d: d + mas, aparte, hacer: pedir(que, id, v) });
      if (i === nota) sumar('nota', 'Leer la nota', 'leer', 0.5);
      if (uso?.[2] !== id) {
        if (SIENTA.includes(m.t)) sumar('sentar', m.t === 'mesa' ? 'Sentarte a la mesa' : `Sentarte en ${NOMBRE[m.t]}`, 'sentar', 0.7);
        if (ACUESTA.includes(m.t)) sumar('acostar', `Dormir en ${NOMBRE[m.t]}`, 'dormir', 0.7);
      }
      if (SUENA.includes(m.t)) sumar('aparato', `${this.f!.p.includes(id) ? 'Apagar' : 'Prender'} la ${m.t}`, 'tele', 0.6);
      if (CANILLA.includes(m.t) && m.t !== 'ducha') { sumar('agua', 'Tomar agua de la canilla', 'agua', 0.8); if (cuantas(mochila, 'botella')) sumar('agua', `Llenar ${cuantas(mochila, 'botella') > 1 ? 'las botellas' : 'la botella'}`, 'botella', 0.85, 1); }
      if (LAVA.includes(m.t)) sumar('lavar', m.t === 'ducha' ? 'Ducharte' : 'Lavarte la sangre', 'ducha', 0.9);
      if (m.t === 'biblioteca') sumar('libro', 'Leer un libro', 'leer', 1);
      if (COCINA.includes(m.t)) {
        const puede = COMIDAS.map((c, k) => ({ c, k })).filter(({ c }) => (c.en as string[]).includes(m.t) && c.pide.every((o) => cuantas(mochila, o)));
        for (const { c, k } of puede) sumar('cocinar', `Cocinar: ${c.nombre}`, 'cocinar', 0.5, k);
        if (!puede.length) l.push({ id: `cocinar ${id}`, texto: 'Ver qué se puede cocinar', icono: 'cocinar', d: d + 0.8, hacer: () => this.c.hud.aviso(`Acá podés hacer: ${COMIDAS.filter((c) => (c.en as string[]).includes(m.t)).map((c) => `${c.nombre.toLowerCase()} (${c.pide.map((o) => objeto(o).nombre.toLowerCase()).join(' y ')})`).join(', ')}`) });
      }
    }
    return l;
  }

  cuadro(dt: number) {
    const { yo, foto } = this.c;
    this.t += dt;
    if (!this.f || !foto) return;
    const uso = this.mio;
    if (uso && yo.anim !== 'quieto') this.casa3d.poses.delete(this.c.partida!.yo);
    if (!this.nota.hidden && (Math.hypot(yo.x - this.leyendoEn.x, yo.z - this.leyendoEn.z) > 0.8 || !this.c.jugando)) this.nota.hidden = true;
    // el que revisa mira lo que revisa
    const sq = foto.yo?.saqueo, s = sq && this.c.ciudad.saqueables[sq.id], donde = s && s.casa !== undefined && s.mueble !== undefined && this.c.ciudad.casa(s.casa)?.muebles[s.mueble], p = this.c.partida && this.c.gente.vivos.get(this.c.partida.yo);
    if (donde && p) p.mr = Math.atan2(donde.x - yo.x, donde.z - yo.z);
    const duerme = uso?.[1] === 1;
    if (this.sueno.hidden === duerme) this.sueno.hidden = !duerme;
    if (duerme) { const h = Math.floor(foto.hora), dice = `<b>${String(h).padStart(2, '0')}:${String(Math.floor((foto.hora - h) * 6) * 10).padStart(2, '0')}</b><span>${this.f.d ? 'Durmiendo…' : foto.jugadores.length > 1 ? 'Descansando. La noche pasa rápido solo si duermen todos.' : 'Cerrando los ojos…'}</span><span>Movete para levantarte</span>`; if (this.sueno.innerHTML !== dice) this.sueno.innerHTML = dice; }
    if ((this.espera -= dt) <= 0) { this.espera = 0.2; this.mirar(); }
    this.alumbrar();
    this.casa3d.noche(vision.noche);
    this.casa3d.mostrar();
    this.sonidos.siguen(dt, this.aparatos.radio, this.aparatos.tele);
  }
  /** Cinco veces por segundo: qué luces quedan cerca y qué muebles cambiaron. */
  private mirar() {
    const { ciudad, yo } = this.c, f = this.f!, ventanas: { casa: Interior; b: Brillo; vela: boolean; hueco: boolean }[] = [], mia = ciudad.interiorEn(yo.x, yo.z);
    this.cerca = [];
    this.aparatos = { radio: 0, tele: 0 };
    const x3 = this.c.ciudad3d.interiores;
    for (const q of ciudad.casasCerca(yo.x, yo.z, 62)) {
      const como = x3.como(q.id), otroPiso = !mismoPiso({ z: q.caja.cz }, yo);
      if (como) this.dejar(q);
      for (const [i, k] of q.cuartos.entries()) {
        const vela = !this.prendida(q, i) && this.velas.has(`${q.id},${i}`);
        // a oscuras, la tele alumbra el cuarto
        const tele = !vela && como && !otroPiso && !this.prendida(q, i) ? f.p.map((id) => (Math.floor(id / 1000) === q.id ? q.muebles[id % 1000] : undefined)).find((t) => t?.t === 'tele' && cuartoEn(q, t.x, t.z) === i) : undefined;
        if (tele) { const p = alFrente(tele, 0.1); this.cerca.push({ q, cuarto: i, vela: [p.x, p.z], tele: true, d: Math.hypot(p.x - yo.x, p.z - yo.z) }); }
        if (!vela && !this.prendida(q, i)) continue;
        if (!otroPiso && (q === mia || como === 'entera' || como === 'cortada')) {
          const [u, v] = [(k.u0 + k.u1) / 2, (k.v0 + k.v1) / 2], p = deCaja(q, u, v), d = Math.max(0, Math.hypot(p.x - yo.x, p.z - yo.z) - Math.max(k.u1 - k.u0, k.v1 - k.v0) / 2) + (q === mia ? 0 : 12), donde = vela ? f.v.find(([c, n]) => c === q.id && n === i) : undefined;
          this.cerca.push({ q, cuarto: i, d, ...(donde ? { vela: [donde[2], donde[3]] as [number, number] } : {}) });
        }
        if (q !== mia && (!mia || mia.edificio !== q.edificio)) for (const b of brillosDe(ciudad, q)) {
          if (b.cuarto !== i || (b.ventana !== undefined && ciudad.ventanaTapada(b.ventana))) continue;   // con tablas no sale luz
          ventanas.push({ casa: q, b, vela, hueco: b.ventana !== undefined && x3.conHueco.includes(b.ventana) });
        }
      }
    }
    this.cerca.sort((a, b) => a.d - b.d).splice(LAMPARAS);
    for (const id of f.p) {
      const q = muebleDe(ciudad, id);
      if (!q) continue;
      const k = this.c.vol(q.m.x, q.m.z) ** 2 * (q.casa === mia ? 1 : 0.4), cual = q.m.t === 'radio' ? 'radio' : 'tele';
      this.aparatos[cual] = Math.max(this.aparatos[cual], k);
    }
    // de lejos no hace falta: como mucho las más cercanas
    const l = ventanas.sort((a, b) => lejania(a.b, yo) - lejania(b.b, yo)).slice(0, 90).filter(({ b }) => lejania(b, yo) < 60);
    const firma = l.map(({ casa, b, vela, hueco }) => `${casa.id}.${b.cuarto}.${b.ventana ?? ''}${vela ? 'v' : ''}${hueco ? 'h' : ''}`).sort().join();
    if (firma !== this.firma) { this.firma = firma; this.casa3d.iluminar(l); }
  }
  /** Los cuartos con luz, para la placa de video. */
  private alumbrar() {
    const n = 0.12 + 0.88 * vision.noche;
    lamparas.cuantas = this.cerca.length;
    lamparas.piso = enDibujo(this.c.yo.x, this.c.yo.z).y;
    for (const [i, { q, cuarto, vela, tele }] of this.cerca.entries()) {
      const k = q.cuartos[cuarto], c = deCaja(q, (k.u0 + k.u1) / 2, (k.v0 + k.v1) / 2), a = enDibujo(c.x, c.z), l = lamparas.l[i], hu = (k.u1 - k.u0) / 2 - 0.03, hv = (k.v1 - k.v0) / 2 - 0.03;
      if (vela) {
        // la vela no está en el medio: se corre el centro y se agranda el rectángulo lo justo para llegar a las paredes
        const p = enDibujo(...vela), du = Math.abs((p.x - a.x) * q.caja.ux + (p.z - a.z) * q.caja.uz), dv = Math.abs(-(p.x - a.x) * q.caja.uz + (p.z - a.z) * q.caja.ux);
        l.caja = [p.x, p.z, q.caja.ux, q.caja.uz];
        l.medida = tele ? [hu + du, hv + dv, n * (0.75 + 0.14 * Math.sin(Math.floor(this.t * 3) * 7.3)), 2] : [hu + du, hv + dv, n * (0.85 + 0.1 * Math.sin(this.t * 11 + i) + 0.07 * Math.sin(this.t * 27)), 1];
      } else { l.caja = [a.x, a.z, q.caja.ux, q.caja.uz]; l.medida = [hu, hv, n, 0]; }
    }
  }
  /** Los muebles que quedaron abiertos o prendidos en una casa ya armada. */
  private dejar(q: Interior) {
    const f = this.f!, { ciudad } = this.c, fuegos = this.fuegos.filter((k) => k.hasta > this.t && q.muebles.includes(k.m)).map((k) => k.m);
    this.fuegos = this.fuegos.filter((k) => k.hasta > this.t);
    const abiertos = f.b.filter((id) => ciudad.saqueables[id].casa === q.id), teles = f.p.filter((id) => Math.floor(id / 1000) === q.id), velas = f.v.filter(([c]) => c === q.id), vacios = this.c.foto!.vacios;
    const firma = [f.l, ...abiertos.map((id) => (vacios.includes(id) ? -id : id)), 't', ...teles, 'v', ...velas.flat(), 'f', ...fuegos.map((m) => m.e)].join();
    this.casa3d.poner(q, firma, () => ({
      abiertos: abiertos.map((id): Abierto => ({ m: q.muebles[ciudad.saqueables[id].mueble!], tipo: ciudad.saqueables[id].tipo, lleno: !vacios.includes(id) })).filter((k) => k.m),
      teles: teles.map((id) => q.muebles[id % 1000]).filter(Boolean), velas: velas.map(([, , x, z]) => ({ x, z })), fuegos, luz: !!f.l,
    }));
  }
  terminar() {
    this.f = null;
    this.firma = '';
    this.cerca = [];
    lamparas.cuantas = 0;
    this.fuegos = [];
    this.nota.hidden = this.sueno.hidden = true;
    this.casa3d.terminar();
  }
}
