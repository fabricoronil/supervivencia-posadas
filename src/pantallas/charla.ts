/** El chat: lo que se escriben los que están conectados, quién entra y quién sale. Se abre con Enter o con su botón. */
import './charla.css';
import { LARGO_CHARLA } from '../reglas/charla';
import type { Foto, Suceso } from '../reglas/mundo';
import { $, nuevo } from './hud';

const RECUERDA = 60;      // mensajes que se guardan para releer
const SE_VE = 9000;       // con el chat cerrado, cada mensaje se borra después de este rato (en milésimas)

export class Charla {
  private caja = nuevo('div', 'cerrada');
  private quienes = nuevo('p');
  private lista = nuevo('div', 'lista');
  private campo = document.createElement('input');
  private antes = '';

  constructor(private decir: (texto: string) => void, private alAbrir: () => void) {
    this.caja.id = 'charla';
    const renglon = document.createElement('form'), mandar = nuevo('button', '', 'Enviar') as HTMLButtonElement;
    Object.assign(this.campo, { id: 'charla-texto', maxLength: LARGO_CHARLA, autocomplete: 'off', enterKeyHint: 'send', placeholder: 'Escribí un mensaje', ariaLabel: 'Mensaje para todos' });
    mandar.type = 'submit';
    this.lista.setAttribute('role', 'log');
    renglon.append(this.campo, mandar);
    this.caja.append(this.quienes, this.lista, renglon);
    $('hud').append(this.caja);

    renglon.onsubmit = (e) => {
      e.preventDefault();
      const texto = this.campo.value.trim();
      this.campo.value = '';
      this.cerrar();
      if (texto) this.decir(texto);
    };
    // lo que se escribe no mueve al personaje, y Escape cierra el chat en lugar de pausar
    this.campo.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.code === 'Escape') this.cerrar();
    });
    this.campo.addEventListener('blur', () => setTimeout(() => { if (!this.caja.contains(document.activeElement)) this.cerrar(); }));
    // tocar "Enviar" no le saca el foco al campo: si no, el chat se cerraría antes de mandar
    mandar.addEventListener('pointerdown', (e) => e.preventDefault());
    mandar.addEventListener('mousedown', (e) => e.preventDefault());
  }
  get abierta() { return !this.caja.classList.contains('cerrada'); }
  /** El chat solo está cuando se juega con otros. */
  private get hay() { return document.body.classList.contains('con-otros'); }

  abrir() {
    if (!this.hay || this.abierta) return;
    this.alAbrir();
    this.caja.classList.remove('cerrada');
    this.lista.scrollTop = this.lista.scrollHeight;
    this.campo.focus();
  }
  cerrar() {
    if (!this.abierta) return;
    this.caja.classList.add('cerrada');
    this.lista.scrollTop = this.lista.scrollHeight;
    if (!$('hud').hidden) $('lienzo').focus();
  }
  recibir(s: Extract<Suceso, { s: 'charla' }>, yo: string) {
    if (!this.hay) return;
    const m = nuevo('div', s.n ? (s.id === yo ? 'mio' : '') : 'sistema');
    if (s.n) m.append(nuevo('b', '', `${s.n}: `));
    m.append(s.texto);
    const alFinal = this.lista.scrollHeight - this.lista.scrollTop - this.lista.clientHeight < 30;
    this.lista.append(m);
    while (this.lista.children.length > RECUERDA) this.lista.firstChild!.remove();
    if (alFinal || !this.abierta) this.lista.scrollTop = this.lista.scrollHeight;
    setTimeout(() => m.classList.add('viejo'), SE_VE);
  }
  /** Cuántos hay y quiénes son, arriba y en el chat. `donde` es el nombre del servidor o el código; vacío, jugando solo. */
  conectados(f: Foto, donde: string) {
    const nombres = f.jugadores.map((j) => j.n), dice = donde + nombres.join('\n');
    if (dice === this.antes) return;
    this.antes = dice;
    document.body.classList.toggle('con-otros', !!donde);
    const cuantos = `${nombres.length} ${nombres.length === 1 ? 'conectado' : 'conectados'}`;
    $('sala').replaceChildren();
    if (donde) $('sala').append(nuevo('i', /^Sala /.test(donde) ? '' : 'largo', `${donde} · `), cuantos);
    this.quienes.replaceChildren(nuevo('b', '', cuantos), `: ${nombres.join(', ')}`);
  }
  terminar() {
    this.campo.value = '';
    this.cerrar();
    this.lista.replaceChildren();
    this.antes = '';
    document.body.classList.remove('con-otros');
  }
}
