/**
 * El panel de gráficos: elegir un nivel, tocar cada ajuste y ver los cuadros por segundo.
 * Lo que se elige queda guardado en ese navegador. Los números de cada nivel están en src/dibujo/calidad.ts.
 */
import './graficos.css';
import { NIVELES, nivelSegun, ORDEN, type Ajustes, type Nivel } from '../dibujo/calidad';
import type { Escena } from '../dibujo/escena';
import { $ } from './hud';
import { estaCompleta, ponerCompleta, sePuede } from './pantalla';

type Eleccion = Nivel | 'auto' | 'propio';
interface Guardado { nivel: Eleccion; medido?: Nivel; propio?: Partial<Ajustes>; fps?: boolean }

const CLAVE = 'graficos';
const NOMBRES: Record<Eleccion, string> = { auto: 'Automático', bajo: 'Bajo', medio: 'Medio', alto: 'Alto', ultra: 'Ultra', propio: 'A tu gusto' };
const CUENTAN: Record<Eleccion, string> = {
  auto: 'El juego mide tu equipo y elige. Si después no llega, baja solo.',
  bajo: 'Para computadoras tranquilas o notebooks sin placa de video.',
  medio: 'Equilibrado: se ve bien y anda liviano.',
  alto: 'Sombras finas, resplandor de luces y mucho pasto.',
  ultra: 'Todo al máximo, para computadoras potentes.',
  propio: 'Tus ajustes, uno por uno.',
};

type Opcion = [valor: number | string | boolean, nombre: string];
interface Renglon { clave: keyof Ajustes; nombre: string; ayuda: string; opciones: Opcion[] }
const SI_NO: Opcion[] = [[false, 'No'], [true, 'Sí']];
const RENGLONES: Renglon[] = [
  { clave: 'definicion', nombre: 'Definición', ayuda: 'Lo que más cambia el rendimiento', opciones: [[0.6, 'Mínima'], [0.8, 'Baja'], [1.1, 'Media'], [1.5, 'Alta'], [2, 'Máxima']] },
  { clave: 'sombras', nombre: 'Sombras', ayuda: '', opciones: [[0, 'No'], [1, 'Livianas'], [2, 'Normales'], [3, 'Finas'], [4, 'Muy finas']] },
  { clave: 'rincones', nombre: 'Sombra en rincones', ayuda: 'Pesado: solo para placas potentes', opciones: [[0, 'No'], [1, 'Normal'], [2, 'Fina']] },
  { clave: 'bordes', nombre: 'Bordes suaves', ayuda: '', opciones: [['no', 'No'], ['fxaa', 'Rápido'], ['msaa', 'Mejor']] },
  { clave: 'distancia', nombre: 'Distancia', ayuda: 'Hasta dónde se dibuja la ciudad', opciones: [[55, 'Corta'], [70, 'Media'], [85, 'Larga'], [100, 'Muy larga']] },
  { clave: 'pasto', nombre: 'Pasto', ayuda: '', opciones: [[0.15, 'Poco'], [0.4, 'Medio'], [0.65, 'Mucho'], [1, 'Todo']] },
  { clave: 'detalles', nombre: 'Detalles del mundo', ayuda: 'Viento, charcos, río y paredes gastadas', opciones: SI_NO },
  { clave: 'ambiente', nombre: 'Hojas y luciérnagas', ayuda: '', opciones: SI_NO },
  { clave: 'brillo', nombre: 'Resplandor de luces', ayuda: '', opciones: SI_NO },
  { clave: 'grano', nombre: 'Grano de película', ayuda: '', opciones: SI_NO },
  { clave: 'tope', nombre: 'Tope de cuadros', ayuda: '30 calienta menos y gasta menos batería', opciones: [[30, '30'], [60, '60'], [0, 'Sin tope']] },
  { clave: 'cuidar', nombre: 'Cuidar la fluidez', ayuda: 'Baja la definición sola si no se llega', opciones: SI_NO },
];

function leer(): Guardado {
  try {
    const g = JSON.parse(localStorage.getItem(CLAVE) ?? '') as Guardado;
    if (g && g.nivel in NOMBRES) return g;
  } catch { /* nunca se guardó, o quedó roto */ }
  return { nivel: 'auto' };
}

export class Graficos {
  private g = leer();
  private escena: Escena | null = null;
  private botones: { hijo: HTMLButtonElement; elegido: () => boolean }[] = [];
  private celular = matchMedia('(pointer: coarse)').matches;
  private cuadros: number[] = [];
  private pintado = 0;
  /** Hay que medir el equipo: es la primera vez y está en automático. */
  get falta() { return this.g.nivel === 'auto' && !this.g.medido; }

  constructor() {
    this.armar();
    this.mostrarFps();
    for (const id of ['graficos-menu', 'graficos-pausa']) $(id).onclick = () => this.abrir();
    $('graficos-cerrar').onclick = () => this.cerrar();
    // antes que las teclas del juego: con el panel abierto, Escape cierra el panel y no toca la pausa
    addEventListener('keydown', (e) => {
      if ((e.target as HTMLElement).tagName === 'INPUT' || e.repeat) return;
      if (e.code === 'Escape' && this.abierto) { e.stopImmediatePropagation(); this.cerrar(); }
      else if (e.code === 'KeyP' && document.getElementById('cargando') === null) { if (this.abierto) this.cerrar(); else this.abrir(); }
    }, { capture: true });
  }

  get abierto() { return !$('graficos').hidden; }
  abrir() { $('graficos').hidden = false; this.marcar(); }
  cerrar() { $('graficos').hidden = true; if (!$('hud').hidden) $('lienzo').focus(); }

  get ajustes(): Ajustes {
    const { nivel, medido, propio } = this.g;
    if (nivel === 'propio') return { ...NIVELES.medio, ...propio };
    return NIVELES[nivel === 'auto' ? medido ?? (this.celular ? 'bajo' : 'alto') : nivel];
  }

  conectar(e: Escena) {
    this.escena = e;
    e.aplicar(this.ajustes);
    e.alNoLlegar = () => {
      const i = ORDEN.indexOf(this.g.medido ?? 'alto');
      if (this.g.nivel !== 'auto' || i <= 0) return;
      this.g.medido = ORDEN[i - 1];
      this.guardar();
    };
    e.escena.onAfterRenderObservable.add(() => this.contar());
  }
  /** `ms`: lo que tardó un cuadro de prueba. Queda anotado para no medir en cada visita. */
  medir(ms: number) {
    this.g.medido = nivelSegun(ms, this.celular);
    this.guardar();
  }

  private guardar() {
    localStorage.setItem(CLAVE, JSON.stringify(this.g));
    this.escena?.aplicar(this.ajustes);
    this.marcar();
  }
  private elegir(nivel: Eleccion) {
    if (nivel === 'propio') this.g.propio = { ...this.ajustes };
    this.g.nivel = nivel;
    this.guardar();
  }
  private cambiar(clave: keyof Ajustes, valor: Opcion[0]) {
    this.g.propio = { ...this.ajustes, [clave]: valor };
    this.g.nivel = 'propio';
    this.guardar();
  }

  // ---------- el panel
  private armar() {
    const grupo = (nombre: string, opciones: [string, () => boolean, () => void][]) => {
      const d = document.createElement('div');
      d.className = 'opciones';
      d.setAttribute('role', 'radiogroup');
      d.ariaLabel = nombre;
      for (const [texto, elegido, alElegir] of opciones) {
        const b = document.createElement('button');
        b.type = 'button';
        b.setAttribute('role', 'radio');
        b.textContent = texto;
        b.onclick = alElegir;
        d.append(b);
        this.botones.push({ hijo: b, elegido });
      }
      return d;
    };
    $('graficos-nivel').append(grupo('Nivel de gráficos', (['auto', ...ORDEN] as Eleccion[]).map((n) => [NOMBRES[n], () => this.g.nivel === n, () => this.elegir(n)])));
    const renglon = (nombre: string, ayuda: string, o: HTMLElement) => {
      const d = document.createElement('div'), t = document.createElement('div'), b = document.createElement('b');
      d.className = 'renglon';
      b.textContent = nombre;
      t.append(b);
      if (ayuda) { const s = document.createElement('small'); s.textContent = ayuda; t.append(s); }
      d.append(t, o);
      return d;
    };
    const verFps = (si: boolean) => { this.g.fps = si; localStorage.setItem(CLAVE, JSON.stringify(this.g)); this.mostrarFps(); this.marcar(); };
    $('graficos-lista').append(
      ...(sePuede ? [renglon('Pantalla completa', '', grupo('Pantalla completa', [['No', () => !estaCompleta(), () => ponerCompleta(false)], ['Sí', estaCompleta, () => ponerCompleta(true)]]))] : []),
      renglon('Mostrar FPS', 'Cuadros por segundo, en pantalla', grupo('Mostrar FPS', [['No', () => !this.g.fps, () => verFps(false)], ['Sí', () => !!this.g.fps, () => verFps(true)]])),
      ...RENGLONES.map((r) => renglon(r.nombre, r.ayuda, grupo(r.nombre, r.opciones.map(([v, t]) => [t, () => this.ajustes[r.clave] === v, () => this.cambiar(r.clave, v)])))),
    );
    document.addEventListener('fullscreenchange', () => this.marcar());
    this.marcar();
  }
  private marcar() {
    for (const { hijo, elegido } of this.botones) hijo.ariaChecked = String(elegido());
    const { nivel, medido } = this.g;
    $('graficos-cuenta').textContent = CUENTAN[nivel] + (nivel === 'auto' && medido ? ` Ahora: ${NOMBRES[medido]}.` : '');
  }

  // ---------- los cuadros por segundo
  private mostrarFps() { $('fps').hidden = !this.g.fps; }
  private contar() {
    const t = performance.now();
    this.cuadros.push(t);
    while (this.cuadros.length > 2 && t - this.cuadros[0] > 1000) this.cuadros.shift();
    if (t - this.pintado < 400 || (!this.g.fps && !this.abierto)) return;
    this.pintado = t;
    const n = this.cuadros.length - 1;
    if (n < 1) return;
    const fps = Math.round((n * 1000) / (t - this.cuadros[0]));
    let peor = 0;
    for (let i = 1; i <= n; i++) peor = Math.max(peor, this.cuadros[i] - this.cuadros[i - 1]);
    const m = this.escena!.motor;
    for (const id of ['fps', 'graficos-fps']) {
      $(id).textContent = `${fps} FPS`;
      $(id).dataset.va = fps >= 50 ? 'bien' : fps >= 28 ? 'justo' : 'mal';
    }
    $('graficos-datos').textContent = `Cuadro más lento: ${Math.round(peor)} ms · ${m.getRenderWidth()} × ${m.getRenderHeight()} puntos`;
  }
}
