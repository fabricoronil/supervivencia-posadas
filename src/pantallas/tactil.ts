/**
 * Jugar con los dedos. Se prende sola al tocar la pantalla y se apaga sola al mover un mouse,
 * así en la computadora no cambia nada. Los botones mandan las mismas teclas que un teclado:
 * lo que ande con teclado anda también acá.
 */
import './celular.css';
import { CONTROLES, masCercano, palanca, RADIO } from './controles';
import { $ } from './hud';
import { conIconos, icono } from './iconos';

const COLA = 400;    // un toque para golpear espera esto (en milésimas) si todavía se está recuperando del anterior
type Dedo = { id: number; x: number; y: number };

const boton = (id: string, dibujo: string, nombre: string) => {
  const b = document.createElement('button');
  b.id = id;
  b.type = 'button';
  b.innerHTML = icono(dibujo) || dibujo;
  b.ariaLabel = nombre;
  return b;
};
const tecla = (code: string) => {
  dispatchEvent(new KeyboardEvent('keydown', { code }));
  // la E no se suelta: con el dedo alcanza un toque para revisar, y se corta al caminar
  if (code !== 'KeyE') dispatchEvent(new KeyboardEvent('keyup', { code }));
};

export class Tactil {
  activo = false;
  ad = 0;
  la = 0;
  corre = false;
  private mover: Dedo | null = null;
  private ver: Dedo[] = [];
  private miraVer: number | null = null;
  private pega: Dedo | null = null;
  private miraPega: number | null = null;
  private toque = -Infinity;
  private pisados = new Map<number, string>();
  private pellizco = 0;
  /** Dos dedos a la derecha: al empezar se decide si pellizcan o si giran la cámara, y queda así hasta levantarlos. */
  private par: { que: 'acercar' | 'girar' | null; de: number[]; s: number; x: number; y: number; pedido: number } | null = null;
  private cerro = -Infinity;
  private vigilia: WakeLockSentinel | null = null;
  private base = document.createElement('div');

  /**
   * `alPellizcar` recibe cuánto se alejan o acercan los dedos: más de 1 es alejar la cámara.
   * `alGirar` recibe cuántos píxeles se corrieron los dos dedos juntos.
   * `alEmpezar` avisa que arranca una partida en el celular, para mirar más de cerca.
   */
  constructor(private alPellizcar: (k: number) => void, private alGirar: (dx: number, dy: number) => void, alEmpezar: () => void) {
    this.armar();
    this.poner(matchMedia('(pointer: coarse)').matches);
    const segun = (e: PointerEvent) => {
      if (e.pointerType === 'touch') this.poner(true);
      else if (e.pointerType === 'mouse') this.poner(false);
    };
    addEventListener('pointerdown', segun, { capture: true });
    addEventListener('pointermove', segun, { capture: true });
    new MutationObserver(() => { this.alCambiarPartida(); if (this.jugando) alEmpezar(); }).observe($('hud'), { attributes: true, attributeFilter: ['hidden'] });
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.soltar(); else void this.noDormir(); });
  }

  /** Hacia dónde se mira con el pulgar derecho, contado desde arriba de la pantalla. null: no se está mirando a propósito. */
  get mira() { return this.miraPega ?? this.miraVer; }
  get golpea() { return this.activo && (!!this.pega || performance.now() - this.toque < COLA); }
  /** Ya salió el golpe. Devuelve hacia dónde pegar, o null para pegar hacia donde ya se mira. */
  golpear(yo: { x: number; z: number }, giro: number, alaVista: Iterable<{ x: number; z: number }>): number | null {
    this.toque = -Infinity;
    if (this.mira !== null) return giro + this.mira;
    const z = masCercano(yo.x, yo.z, alaVista);
    return z && Math.atan2(z.x - yo.x, z.z - yo.z);
  }

  private poner(v: boolean) {
    if (v === this.activo) return;
    this.activo = v;
    document.body.classList.toggle('tactil', v);
    if (!v) this.soltar();
    else this.alCambiarPartida();
  }
  private soltar() {
    this.mover = this.pega = null;
    for (const id of [...this.pisados.keys()]) this.soltarPedal(id);
    this.ver = [];
    this.par = null;
    this.miraVer = this.miraPega = null;
    this.toque = -Infinity;
    this.ad = this.la = 0;
    this.corre = false;
    this.base.className = '';
    this.base.removeAttribute('style');
  }

  // ---------- los botones y las palancas
  private armar() {
    const zona = document.createElement('div');
    zona.id = 'tactil';
    this.base.id = 't-palanca';
    this.base.append(document.createElement('i'));
    const golpe = boton('t-golpe', 'puno', 'Golpear');
    zona.append(this.base, golpe);
    for (const [id, dibujo, nombre, code] of [['t-mochila', 'mochila', 'Mochila', 'KeyI'], ['t-linterna', 'linterna', 'Linterna', 'KeyF'], ['t-girar', 'girar', 'Girar la vista', 'KeyC'], ['t-pausa', 'pausa', 'Pausa', 'Escape'], ['t-auto', 'auto', 'Subir al auto', 'KeyV'], ['t-taller', 'herramienta', 'Mirar el auto', 'KeyG']]) {
      const b = boton(id, dibujo, nombre);
      this.alTocar(b, () => tecla(code));
      zona.append(b);
    }
    // los pedales se mantienen apretados, como la W y la S
    for (const [id, dibujo, nombre, code] of [['t-acelera', 'sube', 'Acelerar', 'KeyW'], ['t-frena', 'baja', 'Frenar o marcha atrás', 'KeyS']]) {
      const b = boton(id, dibujo, nombre);
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        if (this.pisados.size && [...this.pisados.values()].includes(code)) return;
        this.pisados.set(e.pointerId, code);
        dispatchEvent(new KeyboardEvent('keydown', { code }));
      });
      zona.append(b);
    }
    $('hud').prepend(zona);

    zona.addEventListener('pointerdown', (e) => { if (e.target === zona) this.apoyar(e); });
    golpe.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (this.pega) return;
      const r = golpe.getBoundingClientRect();
      this.pega = { id: e.pointerId, x: r.left + r.width / 2, y: r.top + r.height / 2 };
      this.toque = performance.now();
    });
    addEventListener('pointermove', (e) => this.correrDedo(e));
    for (const t of ['pointerup', 'pointercancel'] as const) addEventListener(t, (e) => this.levantar(e));

    this.alTocar($('accion'), () => tecla('KeyE'));
    this.mapas();
    const cerrar = boton('t-cerrar', 'cerrar', 'Cerrar la mochila');
    $('bolsillos').prepend(cerrar);
    cerrar.onclick = () => this.cerrarBolsillos();
    // en el celular se ve solo la misión que se sigue: un toque abre la lista, otro elige
    $('misiones').addEventListener('click', (e) => {
      if (!this.activo) return;
      if ($('misiones').classList.toggle('abiertas')) e.stopPropagation();
    }, { capture: true });
    this.segundoDedo();
    this.menus();

    // que la página no se agrande, no se seleccione ni abra menús en medio del juego
    addEventListener('gesturestart', (e) => e.preventDefault());
    $('hud').addEventListener('contextmenu', (e) => { if (this.activo) e.preventDefault(); });
  }
  private alTocar(e: HTMLElement, f: () => void) {
    e.addEventListener('pointerdown', (ev) => {
      if (!this.activo) return;
      ev.preventDefault();
      f();
    });
  }
  /** El mapita es muy chico para el dedo: un toque abre el grande, que se arrastra, se pellizca y se marca. */
  private mapas() {
    $('mini').addEventListener('pointerdown', (e) => {
      if (!this.activo) return;
      e.preventDefault();
      e.stopPropagation();
      tecla('KeyM');
    }, { capture: true });
    const cerrar = boton('t-cerrar-mapa', 'cerrar', 'Cerrar el mapa');
    this.alTocar(cerrar, () => tecla('KeyM'));
    $('mapa').querySelector('.botones')!.prepend(cerrar);

    // dos dedos valen como la rueda del mouse, así el mapa no necesita saber de dedos
    const lienzo = $('mapa-lienzo'), dedos = new Map<number, { x: number; y: number }>();
    const separados = () => { const [a, b] = [...dedos.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
    $('mapa').addEventListener('pointerdown', (e) => {
      if (e.target !== lienzo || e.pointerType !== 'touch') return;
      if (e.isPrimary) dedos.clear();
      dedos.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (dedos.size < 2) return;
      e.stopPropagation();
      lienzo.dispatchEvent(new PointerEvent('pointercancel'));
    }, { capture: true });
    $('mapa').addEventListener('pointermove', (e) => {
      const d = dedos.get(e.pointerId);
      if (!d || dedos.size !== 2) { if (d) { d.x = e.clientX; d.y = e.clientY; } return; }
      const antes = separados();
      d.x = e.clientX;
      d.y = e.clientY;
      const [a, b] = [...dedos.values()];
      if (antes > 20) lienzo.dispatchEvent(new WheelEvent('wheel', { deltaY: -Math.log(separados() / antes) / 0.006, clientX: (a.x + b.x) / 2, clientY: (a.y + b.y) / 2 }));
    }, { capture: true });
    for (const t of ['pointerup', 'pointercancel'] as const) addEventListener(t, (e) => { if (e.isTrusted) dedos.delete(e.pointerId); });
  }
  /** Los navegadores no avisan "clic" si ya hay otro dedo apoyado (por ejemplo, caminando). Acá se lo hace a mano. */
  private segundoDedo() {
    let hecho: Element | null = null, cuando = 0;
    const cual = (e: Event) => (e.target as HTMLElement).closest<HTMLElement>('#bolsillos button, #taller button, #misiones article');
    $('hud').addEventListener('pointerup', (e) => {
      const b = cual(e);
      if (!b || e.pointerType !== 'touch' || e.isPrimary || document.elementFromPoint(e.clientX, e.clientY)?.closest('button, article') !== b) return;
      b.click();
      hecho = b;
      cuando = performance.now();
    });
    $('hud').addEventListener('click', (e) => {
      if (e.isTrusted && hecho && cual(e) === hecho && performance.now() - cuando < 400) { e.stopPropagation(); e.preventDefault(); }
    }, { capture: true });
  }
  private cerrarBolsillos() {
    // la mochila tarda un instante en cerrarse: un segundo Escape abriría la pausa
    if ($('bolsillos').hidden || performance.now() - this.cerro < 500) return;
    this.cerro = performance.now();
    tecla('Escape');
  }
  private apoyar(e: PointerEvent) {
    e.preventDefault();
    this.cerrarBolsillos();
    $('misiones').classList.remove('abiertas');
    const d = { id: e.pointerId, x: e.clientX, y: e.clientY };
    if (e.clientX < innerWidth * 0.45) {
      if (this.mover) return;
      this.mover = d;
      this.dibujar(e.clientX, e.clientY);
    } else if (this.ver.length < 2) {
      this.ver.push(d);
      this.miraVer = null;
      this.pellizco = this.separados();
      this.par = this.ver.length === 2 ? { que: null, de: this.ver.flatMap((q) => [q.x, q.y]), s: this.pellizco, ...this.medio(), pedido: 0 } : null;
    }
  }
  private medio() { const [a, b] = this.ver; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; }
  private separados() { const [a, b] = this.ver; return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0; }
  private correrDedo(e: PointerEvent) {
    const { clientX: x, clientY: y } = e;
    if (this.mover?.id === e.pointerId) {
      const m = this.mover;
      Object.assign(this, palanca(x - m.x, y - m.y, this.corre));
      // si el dedo se va lejos, la palanca lo sigue: para dar la vuelta no hay que volver todo el camino
      const d = Math.hypot(x - m.x, y - m.y), tope = RADIO * 1.8;
      if (d > tope) { m.x = x - ((x - m.x) / d) * tope; m.y = y - ((y - m.y) / d) * tope; }
      this.dibujar(x, y);
    } else if (this.pega?.id === e.pointerId) this.miraPega = this.angulo(this.pega, x, y, 26) ?? this.miraPega;
    else {
      const v = this.ver.find((q) => q.id === e.pointerId);
      if (!v) return;
      if (this.ver.length === 1) { this.miraVer = this.angulo(v, x, y, 14) ?? this.miraVer; return; }
      v.x = x;
      v.y = y;
      // los dos dedos avisan por separado: se los mira juntos, una vez por cuadro
      if (this.par && !this.par.pedido) this.par.pedido = requestAnimationFrame(() => this.moverPar());
    }
  }
  private moverPar() {
    const p = this.par;
    if (!p || this.ver.length < 2) return;
    p.pedido = 0;
    const s = this.separados(), m = this.medio(), dx = m.x - p.x, dy = m.y - p.y;
    if (!p.que) {
      // un dedo puede avisar antes que el otro: para girar tienen que haberse corrido los dos, y para el mismo lado
      const [a, b] = this.ver, [ax, ay, bx, by] = p.de;
      const ux = a.x - ax, uy = a.y - ay, vx = b.x - bx, vy = b.y - by;
      const juntos = Math.min(Math.hypot(ux, uy), Math.hypot(vx, vy)) > 8 && ux * vx + uy * vy > 0;
      if (juntos) p.que = 'girar';
      else if (Math.abs(s - p.s) > 24) p.que = 'acercar';
      else return;
    }
    if (p.que === 'girar') this.alGirar(dx, dy);
    else if (s > 20 && this.pellizco > 20) this.alPellizcar(this.pellizco / s);
    this.pellizco = s;
    p.x = m.x;
    p.y = m.y;
  }
  private angulo(d: Dedo, x: number, y: number, minimo: number) {
    return Math.hypot(x - d.x, y - d.y) < minimo ? null : Math.atan2(x - d.x, d.y - y);
  }
  private soltarPedal(id: number) {
    const code = this.pisados.get(id);
    if (!code) return;
    this.pisados.delete(id);
    dispatchEvent(new KeyboardEvent('keyup', { code }));
  }
  private levantar(e: PointerEvent) {
    this.soltarPedal(e.pointerId);
    if (this.mover?.id === e.pointerId) {
      this.mover = null;
      this.ad = this.la = 0;
      this.corre = false;
      this.base.className = '';
      this.base.removeAttribute('style');
    }
    if (this.pega?.id === e.pointerId) { this.pega = null; this.miraPega = null; }
    if (this.ver.some((q) => q.id === e.pointerId)) {
      // después de pellizcar, el dedo que queda no mira: hay que levantarlo y volver a apoyar
      this.moverPar();
      this.par = null;
      this.ver = [];
      this.miraVer = null;
    }
  }
  private dibujar(x: number, y: number) {
    const m = this.mover!, d = Math.hypot(x - m.x, y - m.y), k = Math.min(1, (RADIO * 1.45) / (d || 1));
    this.base.className = this.corre ? 'usando corre' : 'usando';
    this.base.style.cssText = `left:${m.x}px;top:${m.y}px;--px:${(x - m.x) * k}px;--py:${(y - m.y) * k}px`;
  }

  // ---------- menú, pausa y todo lo que un celular hace distinto
  private menus() {
    for (const c of document.querySelectorAll('.teclas')) {
      const l = document.createElement('div');
      l.className = 'toques';
      for (const q of CONTROLES) {
        const b = document.createElement('b'), s = document.createElement('span');
        b.innerHTML = conIconos(q.tactil);
        s.textContent = q.hace;
        l.append(b, s);
      }
      c.after(l);
    }
    const completa = boton('t-completa', '', 'Pantalla completa');
    completa.removeAttribute('aria-label');
    const decir = () => { completa.textContent = `Pantalla completa: ${document.fullscreenElement ? 'sí' : 'no'}`; };
    completa.hidden = !document.documentElement.requestFullscreen;
    completa.onclick = () => {
      const poner = !document.fullscreenElement;
      localStorage.setItem('pantalla', poner ? 'si' : 'no');
      if (poner) void this.agrandar(); else void document.exitFullscreen();
    };
    document.addEventListener('fullscreenchange', decir);
    decir();
    $('sonido-boton').before(completa);
    // el navegador solo deja agrandar en el momento del toque: por eso va acá y no cuando ya empezó la partida
    $('menu').addEventListener('click', (e) => {
      if (this.activo && localStorage.getItem('pantalla') !== 'no' && (e.target as HTMLElement).closest('button.grande, #hospedar, #entrar button')) void this.agrandar();
    });

    if ('share' in navigator) {
      const compartir = boton('t-compartir', 'Mandar', '');
      compartir.removeAttribute('aria-label');
      compartir.onclick = () => { navigator.share({ text: 'Entrá a mi partida de Tierra Colorada', url: $<HTMLInputElement>('enlace').value }).catch(() => { /* se arrepintió */ }); };
      $('copiar').after(compartir);
    }
    // iPhone no deja agrandar una página: se logra agregándola al inicio
    if (/iPhone|iPod/.test(navigator.userAgent) && !matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches) {
      const p = document.createElement('p');
      p.className = 'solo-tactil consejo';
      p.textContent = 'Para jugar en pantalla completa: tocá Compartir y después "Agregar a inicio".';
      $('menu-aviso').after(p);
    }

    // el botón "atrás" del celular pausa en lugar de sacarte del juego
    addEventListener('popstate', () => {
      if (!this.jugando) return;
      history.pushState({ juego: true }, '');
      tecla('Escape');
    });
  }
  private get jugando() { return this.activo && !$('hud').hidden; }
  private alCambiarPartida() {
    this.soltar();
    $('misiones').classList.remove('abiertas');
    if (this.jugando) {
      if (!history.state?.juego) history.pushState({ juego: true }, '');
      void this.noDormir();
    } else if ($('hud').hidden) {
      if (history.state?.juego) history.back();
      void this.vigilia?.release();
      this.vigilia = null;
    }
  }
  private async agrandar() {
    try {
      await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
      await (screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> }).lock?.('landscape');
    } catch { /* no todos los celulares dejan: se juega igual, parado o acostado */ }
  }
  /** Que no se apague la pantalla mientras se juega (y que no se corte la partida si es el anfitrión). */
  private async noDormir() {
    if (!this.jugando || !navigator.wakeLock || (this.vigilia && !this.vigilia.released)) return;
    try { this.vigilia = await navigator.wakeLock.request('screen'); } catch { /* poca batería, por ejemplo */ }
  }
}
