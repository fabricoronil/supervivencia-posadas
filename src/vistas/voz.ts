/**
 * Hablar en la partida: el botón, el cartel del permiso, quién está hablando y los ajustes de la pausa.
 * Nadie se conecta con nadie hasta que acepta: conectarse directo deja ver la dirección de internet.
 */
import './voz.css';
import { $, nuevo } from '../pantallas/hud';
import { icono } from '../pantallas/iconos';
import { Microfono, motivo, sePuede } from '../pantallas/microfono';
import { Voces } from '../pantallas/voces';
import type { Partida } from '../red/partida';
import { enDibujo } from '../reglas/altura';
import type { Foto } from '../reglas/mundo';
import { distancia, OIDO, type FotoVoz } from '../reglas/sistemas/voz';
import type { Contexto, Vista } from './index';

const DOBLE = 350;              // milésimas entre dos toques para dejarlo abierto
const SIN_USO = 45_000;         // apretando para hablar: si no se usa, se suelta el micrófono
const PAUSA_LARGA = 30_000;     // en pausa o en otra pestaña

const guardado = (k: string) => localStorage.getItem(k);
const boton = (id: string, texto = '') => { const b = document.createElement('button'); b.type = 'button'; b.id = id; b.textContent = texto; return b; };

export class VistaVoz implements Vista {
  readonly voces: Voces;
  readonly mic: Microfono;
  private acepta = guardado('voz') === 'si';
  private general = Math.max(0, Math.min(1.5, Number(guardado('voz-volumen') ?? 1) || 0));
  private callados = new Set<string>();
  private partida: Partida | null = null;
  private v: FotoVoz = { l: [], h: [] };
  private apretada = false;
  private abierto = false;
  private toque = -Infinity;
  private uso = 0;
  private quieto = 0;          // desde cuándo está en pausa o tapado
  private aviso = 0;           // la última vez que se le dijo al mundo que se está hablando
  private pidio = 0;
  private saliendo = false;
  private pidiendo = false;
  private conto = false;
  private firma = '';
  private cartel = nuevo('div');
  private luz = nuevo('div');
  private hablan = nuevo('div');
  private ajustes = document.createElement('details');
  private lista = nuevo('div');
  private bTactil = boton('t-voz');

  constructor(private c: Contexto) {
    this.voces = new Voces((a, d) => this.partida?.presentar?.(a, d), (id) => {
      this.c.hud.aviso(`No se pudo conectar la voz con ${this.nombre(id)}: alguna de las dos redes no deja. La partida sigue igual.`, 'mal');
    });
    this.voces.volumen(this.general);
    this.mic = new Microfono(() => { this.abierto = false; this.c.hud.aviso('Se cortó el micrófono', 'mal'); });
    this.armar();
  }
  private nombre(id: string) { return this.c.foto?.jugadores.find((j) => j.id === id)?.n ?? 'alguien'; }
  private get conOtros() { const p = this.c.partida; return !!p && !!(p.codigo || p.servidor); }

  // ---------- lo que llega
  recibir(mio: unknown, f: Foto) {
    this.v = (mio as FotoVoz | undefined) ?? { l: [], h: [] };
    const p = this.c.partida;
    if (!p) return;
    if (p !== this.partida) {
      this.partida = p;
      p.alPresentarse = (de, d) => {
        const uno = this.c.foto?.jugadores.find((j) => j.id === p.yo), otro = this.c.foto?.jugadores.find((j) => j.id === de);
        this.voces.recibir(p.yo, de, d, this.acepta && !!uno && !!otro && distancia(uno, otro) < 75);
      };
    }
    const t = performance.now(), quiere = this.acepta && this.conOtros;
    // se insiste hasta que el mundo lo sepa: caído, los pedidos no valen
    if (quiere !== this.v.l.includes(p.yo) && t - this.pidio > 1000) { this.pidio = t; this.c.hacer('voz', 'lista', 0, quiere ? 1 : 0); }
    if (quiere) {
      const yo = this.c.yo, cerca = f.jugadores.filter((j) => j.id !== p.yo && this.v.l.includes(j.id)).map((j) => ({ id: j.id, j, d: distancia(yo, j) }));
      if (this.v.l.includes(p.yo)) this.voces.acomodar(p.yo, cerca.map(({ id, d }) => ({ id, d })));
      for (const { id, j, d } of cerca) {
        const cayado = this.callados.has(id) || !this.c.sonido.si, otroPiso = Math.abs(enDibujo(yo.x, yo.z).y - enDibujo(j.x, j.z).y) > 1;
        const tapado = d < OIDO && (otroPiso || !this.c.ciudad.seVe(yo.x, yo.z, j.x, j.z));
        const cae = Math.max(0, 1 - Math.max(0, d - 1.5) / (OIDO - 1.5));
        const q = enDibujo(j.x, j.z);
        this.voces.ubicar(id, cayado ? 0 : cae * cae * (tapado ? 0.4 : 1), d < 1 ? 0 : this.c.lado(q.x, q.z), tapado);
      }
    } else if (!this.conto && this.conOtros) {
      const otro = this.v.h.find((id) => id !== p.yo);
      if (otro) {
        this.conto = true;
        this.c.hud.aviso(`${this.nombre(otro)} está hablando. Para escuchar y hablar: ${this.c.tactil ? 'el botón del micrófono' : 'la tecla B'}`);
      }
    }
    this.hablar();
    this.mostrar(f, p.yo);
  }
  cuadro() { this.hablar(); }

  // ---------- hablar
  tecla(code: string, baja: boolean) {
    if (code !== 'KeyB') return false;
    if (baja) this.apretar(); else this.apretada = false;
    return true;
  }
  private apretar() {
    if (this.apretada) return;
    const t = performance.now(), doble = t - this.toque < DOBLE;
    this.toque = doble ? -Infinity : t;
    if (!this.conOtros) { this.c.hud.aviso('Hablar sirve cuando jugás con otros'); return; }
    if (!this.acepta) { this.mostrarCartel(); return; }
    if (this.abierto) { this.apagarMic(); this.c.hud.aviso('Micrófono apagado'); return; }
    this.apretada = true;
    if (doble) this.abrirMic(); else void this.prenderMic();
  }
  private abrirMic() {
    void this.prenderMic().then((ok) => {
      if (!ok) return;
      this.abierto = true;
      this.c.hud.aviso(`Micrófono abierto: se manda cuando hablás. ${this.c.tactil ? 'Tocá el botón' : 'B'} para apagarlo`);
    });
  }
  private async prenderMic() {
    const no = sePuede();
    if (no) { this.c.hud.aviso(no, 'mal'); return false; }
    this.uso = performance.now();
    if (this.mic.prendido) { this.voces.prender(); return true; }
    this.pidiendo = true;
    try {
      const ok = await this.mic.prender(this.voces.prender());
      if (ok && !this.apretada && this.partida) this.c.hud.aviso(this.c.tactil ? 'Micrófono listo: mantené el botón para hablar' : 'Micrófono listo: mantené la B para hablar', 'bien');
      this.uso = performance.now();
      return ok;
    } catch (e) {
      this.c.hud.aviso(motivo(e), 'mal');
      return false;
    } finally { this.pidiendo = false; }
  }
  private apagarMic() {
    this.abierto = this.apretada = false;
    this.mic.apagar();
    this.hablar();
  }
  /** Decide si sale la voz. Corre en cada cuadro y con cada foto, así anda también con el juego tapado. */
  private hablar() {
    const t = performance.now(), quieto = document.hidden || !$('pausa').hidden;
    this.quieto = quieto ? this.quieto || t : 0;
    const vivo = !!this.partida && !this.c.foto?.jugadores.find((j) => j.id === this.partida!.yo)?.muerto;
    if (this.mic.prendido && ((quieto && t - this.quieto > PAUSA_LARGA) || (!this.abierto && !this.apretada && t - this.uso > SIN_USO))) this.apagarMic();
    if (this.apretada) this.uso = t;
    const voz = this.mic.hayVoz(), sale = vivo && this.mic.prendido && (this.apretada || (this.abierto && voz));
    this.voces.hablar(sale ? this.mic.pista : null);
    if (sale && voz && t - this.aviso > 400) { this.aviso = t; this.c.hacer('voz', 'habla', 0, Math.round(this.mic.nivel * 10) / 10); }
    if (!sale && this.saliendo) { this.aviso = 0; this.c.hacer('voz', 'habla', 0, -1); }
    this.saliendo = sale;
    const luz = !this.conOtros ? '' : sale ? 'sale' : this.mic.prendido ? (this.abierto ? 'abierto' : 'listo') : this.pidiendo ? 'pide' : '';
    if (this.luz.className !== luz) {
      this.luz.className = this.bTactil.className = luz;
      const dice = { sale: 'Te escuchan', abierto: 'Micrófono abierto', listo: 'Micrófono listo', pide: 'Permití el micrófono', '': '' }[luz];
      this.luz.innerHTML = luz ? `${icono('microfono')}<span>${dice}</span>` : '';
    }
  }
  terminar() {
    this.apagarMic();
    this.voces.cerrar();
    if (this.partida) this.partida.alPresentarse = undefined;
    this.partida = null;
    this.v = { l: [], h: [] };
    this.callados.clear();
    this.conto = this.saliendo = false;
    this.firma = '';
    this.cartel.hidden = true;
    this.hablan.replaceChildren();
    this.luz.className = this.bTactil.className = '';
    this.luz.replaceChildren();
  }

  // ---------- lo que se ve
  private mostrar(f: Foto, yo: string) {
    const h = new Set(this.v.h);
    for (const [id, e] of this.c.etiquetas) e.classList.toggle('habla', h.has(id));
    const firma = JSON.stringify([this.v, f.jugadores.map((j) => [j.id, j.n]), [...this.callados], this.mic.prendido, this.abierto, this.acepta]);
    if (firma === this.firma) return;
    this.firma = firma;
    this.hablan.replaceChildren(...f.jugadores.filter((j) => j.id !== yo && h.has(j.id)).slice(0, 4).map((j) => {
      const d = nuevo('div', this.callados.has(j.id) ? 'callado' : '');
      d.innerHTML = icono('microfono');
      d.append(j.n);
      return d;
    }));
    $('voz-mic-boton').textContent = `Micrófono: ${this.mic.prendido ? (this.abierto ? 'abierto' : 'mantener para hablar') : 'apagado'}`;
    $('voz-apagar').hidden = !this.acepta;
    this.lista.replaceChildren(...f.jugadores.filter((j) => j.id !== yo).map((j) => {
      const r = nuevo('div', h.has(j.id) ? 'habla' : ''), quien = nuevo('span', '', j.n), con = this.v.l.includes(j.id), b = boton('', this.callados.has(j.id) ? 'Escuchar' : 'Silenciar');
      quien.append(nuevo('small', '', h.has(j.id) ? 'hablando' : con ? 'con voz' : 'sin voz'));
      b.onclick = () => { if (!this.callados.delete(j.id)) this.callados.add(j.id); };
      r.append(quien, b);
      return r;
    }));
    if (!this.lista.children.length) this.lista.append(nuevo('p', '', 'Todavía no hay nadie más.'));
  }
  private mostrarCartel() { this.cartel.hidden = false; $('hud').append(this.cartel); }
  private aceptar(conMic: boolean) {
    this.cartel.hidden = true;
    const no = sePuede();
    if (no) { this.c.hud.aviso(no, 'mal'); return; }
    this.acepta = true;
    localStorage.setItem('voz', 'si');
    this.pidio = 0;
    this.voces.prender();
    if (conMic) void this.prenderMic(); else this.c.hud.aviso('Ya podés escuchar a los que estén cerca', 'bien');
    $('lienzo').focus();
  }
  private apagarTodo() {
    this.acepta = false;
    localStorage.removeItem('voz');
    this.apagarMic();
    this.voces.cerrar();
    this.pidio = 0;
  }
  private armar() {
    this.cartel.id = 'voz-cartel';
    this.cartel.hidden = true;
    this.cartel.setAttribute('role', 'dialog');
    this.cartel.ariaLabel = 'Hablar con los demás';
    const si = boton('voz-si', 'Prender el micrófono'), oir = boton('voz-oir', 'Solo escuchar'), no = boton('voz-no', 'Ahora no'), fila = nuevo('div', 'fila');
    si.className = 'grande';
    si.onclick = () => this.aceptar(true);
    oir.onclick = () => this.aceptar(false);
    no.onclick = () => { this.cartel.hidden = true; $('lienzo').focus(); };
    fila.append(oir, no);
    this.cartel.append(nuevo('h3', '', 'Hablar con los demás'),
      nuevo('p', 'solo-pc', 'Te oyen los que estén cerca, y los zombis también. Mantené la B para hablar; dos toques lo dejan abierto.'),
      nuevo('p', 'solo-tactil', 'Te oyen los que estén cerca, y los zombis también. Mantené el botón para hablar; dos toques lo dejan abierto.'),
      nuevo('p', 'nota', 'La voz va directo entre las computadoras de los que hablan: esa persona podría ver tu dirección de internet. No se graba nada.'), si, fila);
    this.luz.id = 'voz-mic';
    this.luz.setAttribute('role', 'status');
    this.hablan.id = 'voz-hablan';
    $('hud').append(this.luz, this.hablan, this.cartel);

    // con el dedo: se mantiene, como la tecla
    this.bTactil.innerHTML = icono('microfono');
    this.bTactil.ariaLabel = 'Mantener para hablar';
    let dedo = -1;
    this.bTactil.addEventListener('pointerdown', (e) => { e.preventDefault(); if (dedo >= 0 || !this.c.jugando) return; dedo = e.pointerId; this.tecla('KeyB', true); });
    for (const q of ['pointerup', 'pointercancel'] as const) addEventListener(q, (e) => { if (e.pointerId === dedo) { dedo = -1; this.tecla('KeyB', false); } });
    $('tactil').append(this.bTactil);

    this.ajustes.id = 'voz-ajustes';
    const micro = boton('voz-mic-boton', 'Micrófono: apagado'), apagar = boton('voz-apagar', 'Apagar la voz del todo'), rotulo = nuevo('label', '', 'Volumen de las voces'), vol = document.createElement('input');
    // apagado → mantener para hablar → abierto → apagado
    micro.onclick = () => {
      if (!this.acepta) { $('pausa').hidden = true; this.mostrarCartel(); return; }
      if (this.abierto) this.apagarMic(); else if (this.mic.prendido) this.abrirMic(); else void this.prenderMic();
    };
    apagar.onclick = () => this.apagarTodo();
    Object.assign(vol, { type: 'range', min: '0', max: '1.5', step: '0.05', value: String(this.general) });
    vol.id = 'voz-volumen';
    vol.oninput = () => { this.general = Number(vol.value); localStorage.setItem('voz-volumen', vol.value); this.voces.volumen(this.general); };
    rotulo.append(vol);
    this.lista.id = 'voz-gente';
    this.ajustes.append(nuevo('summary', '', 'Voz y micrófono'), micro, rotulo, this.lista, apagar);
    $('sonido-boton').after(this.ajustes);
    // Escape cierra el cartel y no abre la pausa
    addEventListener('keydown', (e) => { if (e.code === 'Escape' && !this.cartel.hidden) { e.stopPropagation(); no.click(); } }, { capture: true });
    addEventListener('pagehide', () => this.mic.apagar());
  }
}
