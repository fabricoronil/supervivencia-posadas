import './agonia.css';
import { Malestar, SANO, type Estado } from '../dibujo/malestar';
import { Posturas } from '../dibujo/posturas';
import type { Accion } from '../pantallas/acciones';
import { $ } from '../pantallas/hud';
import { icono } from '../pantallas/iconos';
import type { Foto } from '../reglas/mundo';
import { sirvePara } from '../reglas/necesidades';
import { AGONIA, AYUDA_A, type FotoAgonia } from '../reglas/sistemas/agonia';
import type { Contexto, SucesoDeSistema, Vista } from './index';

const entre01 = (v: number) => Math.max(0, Math.min(1, v));
const quieto = matchMedia('(prefers-reduced-motion: reduce)');

/** Lo que se ve y se oye cuando uno, o un compañero, está mal. */
export class VistaAgonia implements Vista {
  private que: FotoAgonia = { mal: [] };
  private malestar: Malestar;
  private caja = document.createElement('div');
  private firma = '';
  private latido = 0;
  private pulso = 0;
  private parpadeo = 4;
  private cierra = 0;
  /** La agonía, seguida entre foto y foto para que no vaya a saltos. */
  private queda = -1;
  constructor(private c: Contexto) {
    this.malestar = new Malestar(c.escena);
    new Posturas(c.escena, c.gente);
    this.caja.id = 'agonia';
    this.caja.hidden = true;
    this.caja.setAttribute('role', 'alert');
    $('hud').append(this.caja);
  }
  recibir(mio: unknown, f: Foto) {
    this.que = (mio as FotoAgonia | undefined) ?? this.que;
    for (const j of f.jugadores) {
      const p = this.c.gente.vivos.get(j.id);
      if (!p || j.muerto) continue;   // el que murió tirado queda como estaba
      const q = this.que.mal.find(([k]) => k === j.id);
      p.cojo = q?.[1] ?? 0;
      p.toca = q?.[2] ?? '';
      p.tirado = !!q && q[3] >= 0;
    }
    const a = f.yo?.agonia ?? -1;
    if (a < 0 || this.queda < 0 || Math.abs(a - this.queda) > 1.2) this.queda = a;
  }
  suceso(s: SucesoDeSistema) {
    const d = this.c.sonido.dolencias, mio = s.quien === this.c.partida?.yo, v = mio ? 1 : this.c.vol(s.x, s.z) ** 1.5, lado = mio ? 0 : this.c.lado(s.x, s.z);
    const modelo = this.c.foto?.jugadores.find((j) => j.id === s.quien)?.m ?? 0;
    if (s.que === 'cae') this.c.sonido.caida(v);
    else if (s.que === 'queja') d.queja(modelo, s.v ?? 0, v, lado);
    else if (s.que === 'tos') d.tos(modelo, v * 0.8, lado);
    else if (s.que === 'jadeo') d.jadeo(v, lado);
  }

  // ---------- cada cuadro
  cuadro(dt: number) {
    const y = this.c.foto?.yo;
    if (!y) return;
    const yo = this.c.gente.vivos.get(this.c.partida!.yo), muerto = !!yo?.muerto;
    if (this.queda > 0 && !muerto) this.queda = Math.max(0, this.queda - dt);
    this.malestar.llevar(muerto ? SANO : this.comoVe(y, dt), dt, muerto);
    this.corazon(muerto ? 100 : y.vida, dt);
    this.c.sonido.dolencias.tapar(muerto ? 0 : this.queda >= 0 ? 0.55 + 0.45 * (1 - this.queda / AGONIA) : 0.5 * entre01((18 - y.vida) / 18));
    this.cartel(y, muerto);
  }
  /** Las etapas: lastimado se cierran apenas los bordes; malherido se va el color; al borde, túnel, borroso y doble. */
  private comoVe(y: NonNullable<Foto['yo']>, dt: number): Estado {
    const v = y.vida, fiebre = entre01((y.salud.fiebre - 55) / 45), agoniza = this.queda >= 0, q = agoniza ? 1 - Math.min(1, this.queda / AGONIA) : 0;
    const calmo = quieto.matches, grave = agoniza || v < 14 || fiebre > 0.7;
    this.parpadeo -= dt;
    if (grave && this.parpadeo <= 0) { this.parpadeo = (agoniza ? 3.4 - 1.6 * q : 6) * (0.6 + Math.random() * 0.8); this.cierra = 0.34 + 0.5 * q; }
    this.cierra = Math.max(0, this.cierra - dt);
    this.pulso = Math.max(0, this.pulso - dt * 2.4);
    const e: Estado = agoniza
      ? { gris: 0.55 + 0.45 * q, tunel: 0.42 + 0.5 * q, borroso: 0.35 + 0.65 * q, doble: 0.004 + 0.007 * q, rojo: 0.75 - 0.4 * q, oscuro: 0.9 * entre01((q - 0.72) / 0.28), parpado: 0, verde: 0, mece: 1, latido: this.pulso }
      : { gris: 0.65 * entre01((50 - v) / 50), tunel: 0.42 * entre01((26 - v) / 26), borroso: Math.max(0.35 * entre01((20 - v) / 20), 0.3 * fiebre), doble: Math.max(0.004 * entre01((15 - v) / 15), 0.0035 * fiebre), rojo: 0.7 * entre01((60 - v) / 55), oscuro: 0, parpado: 0, verde: y.nausea ? 0.55 : 0.25 * fiebre, mece: Math.max(y.nausea ? 0.8 : 0, entre01((25 - v) / 25), fiebre), latido: this.pulso };
    if (this.cierra > 0) e.parpado = Math.sin(Math.min(1, this.cierra / 0.34) * Math.PI) * (0.75 + 0.25 * q);
    if (calmo) Object.assign(e, { mece: 0, parpado: 0, latido: 0, doble: e.doble * 0.4, borroso: e.borroso * 0.6 });
    return e;
  }
  private corazon(vida: number, dt: number) {
    const agoniza = this.queda >= 0 && vida < 100;
    if (!agoniza && vida >= 32) { this.latido = 0; return; }
    if ((this.latido -= dt) > 0) return;
    const q = agoniza ? 1 - this.queda / AGONIA : 0;
    this.latido = agoniza ? 0.62 + 0.9 * q ** 2 : 0.62 + vida / 70;   // primero corre; al final se va apagando
    this.pulso = 1;
    this.c.sonido.dolencias.latido(agoniza ? 0.6 - 0.25 * q : 0.18 + 0.3 * (1 - vida / 32));
  }
  private cartel(y: NonNullable<Foto['yo']>, muerto: boolean) {
    const ver = this.queda >= 0 && !muerto, fin = y.salud.fiebre >= 100, hay = y.mochila.some((c) => sirvePara(c.o, 'cura')), otros = (this.c.foto?.jugadores.length ?? 1) > 1;
    this.caja.hidden = !ver;
    document.body.classList.toggle('agonizando', ver);
    if (!ver) { this.firma = ''; return; }
    const firma = [fin, hay, otros, !!y.tarea, this.c.tactil].join();
    if (firma !== this.firma) {
      this.firma = firma;
      const t = document.createElement('b'), p = document.createElement('p'), b = document.createElement('i');
      t.textContent = 'Te estás muriendo';
      p.textContent = fin ? 'La infección ganó. Ya no hay nada que hacer.' : y.tarea ? 'Quedate quieto: te estás vendando.' : hay ? 'Todavía podés: vendate sin moverte.' : `No tenés vendas. ${otros ? 'Arrastrate hasta un compañero: él te puede levantar.' : 'Ya no te dan las fuerzas.'}`;
      b.append(document.createElement('u'));
      this.caja.replaceChildren(t, b, p);
      if (hay && !fin && !y.tarea) {
        const q = document.createElement('button');
        q.type = 'button';
        q.tabIndex = -1;
        q.innerHTML = `${icono('venda')}<span>Vendarme</span>${this.c.tactil ? '' : '<kbd>3</kbd>'}`;
        q.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.c.orden({ o: 'rapido', que: 'cura' }); });
        this.caja.append(q);
      }
    }
    this.caja.querySelector('u')!.style.width = `${(Math.min(1, this.queda / AGONIA) * 100).toFixed(1)}%`;
  }

  manos() { return this.queda >= 0; }
  paso() {
    if (this.queda >= 0) return 0.28;
    const cojo = this.c.gente.vivos.get(this.c.partida?.yo ?? '')?.cojo ?? 0;
    return cojo === 2 ? 0.72 : cojo ? 0.88 : 1;
  }
  acciones(): Accion[] {
    const { yo, ciudad, foto } = this.c, l: Accion[] = [];
    for (const [id, , , queda] of this.que.mal) {
      if (queda < 0 || id === this.c.partida?.yo) continue;
      const p = this.c.gente.vivos.get(id), d = p ? Math.hypot(p.mx - yo.x, p.mz - yo.z) : 99;
      // ayudar a alguien le gana a todo lo demás
      if (d < AYUDA_A && ciudad.seVe(yo.x, yo.z, p!.mx, p!.mz)) l.push({ id: `ayudar ${id}`, texto: `Ayudar a ${foto?.jugadores.find((j) => j.id === id)?.n ?? 'tu compañero'}`, icono: 'ayudar', d: d / 100, hacer: () => this.c.hacer('agonia', 'ayudar') });
    }
    return l;
  }
  terminar() {
    this.que = { mal: [] };
    this.queda = -1;
    this.caja.hidden = true;
    this.firma = '';
    this.malestar.llevar(SANO, 0, true);
  }
}
