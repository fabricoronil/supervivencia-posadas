/** La lista de servidores del menú: buscar uno, ver cuántos hay conectados y entrar. */
import './servidores.css';
import type { Servidor } from '../red/mensajes';
import { listarServidores } from '../red/servidor';
import { $, nuevo } from './hud';

/** Para buscar sin fijarse en mayúsculas ni acentos. */
const simple = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
export const buscar = (l: Servidor[], q: string) => l.filter((s) => simple(q).split(/\s+/).every((p) => simple(`${s.nombre} ${s.detalle}`).includes(p)));

export class Servidores {
  private lista: Servidor[] | null = null;
  private falla = '';

  constructor(private entrar: (s: Servidor) => void) {
    $('servidores-boton').onclick = () => this.abrir();
    $('servidores-cerrar').onclick = () => this.cerrar();
    $('servidores-buscar').addEventListener('input', () => this.dibujar());
    addEventListener('keydown', (e) => { if (e.code === 'Escape' && this.abierta) { e.stopImmediatePropagation(); this.cerrar(); } }, { capture: true });
    void this.actualizar();
    // con la lista abierta se mira seguido; en el menú, cada tanto; jugando, nunca
    let vuelta = 0;
    setInterval(() => { if (!$('menu').hidden && !document.hidden && (this.abierta || ++vuelta % 5 === 0)) void this.actualizar(); }, 4000);
  }
  private get abierta() { return !$('servidores').hidden; }
  private abrir() {
    $('servidores').hidden = false;
    this.dibujar();
    void this.actualizar();
    if (matchMedia('(pointer: fine)').matches) $('servidores-buscar').focus();
  }
  cerrar() { $('servidores').hidden = true; }

  private async actualizar() {
    try { this.lista = await listarServidores(); this.falla = ''; }
    catch (e) { this.lista = null; this.falla = e instanceof Error ? e.message : 'No se pudo ver la lista.'; }
    const n = this.lista?.reduce((s, q) => s + q.conectados, 0);
    $('servidores-cuantos').textContent = n === undefined ? '' : `${n} ${n === 1 ? 'conectado' : 'conectados'}`;
    if (this.abierta) this.dibujar();
  }
  private dibujar() {
    const hay = this.lista && buscar(this.lista, $<HTMLInputElement>('servidores-buscar').value.trim());
    $('servidores-aviso').textContent = this.falla || (!hay ? 'Buscando servidores…' : hay.length ? '' : 'Ningún servidor se llama así.');
    const c = $('servidores-lista'), viejos = new Map([...c.children].map((e) => [(e as HTMLElement).dataset.id, e as HTMLElement]));
    // se reusan los renglones: si se rehicieran, un clic justo en ese momento se perdería
    c.replaceChildren(...(hay ?? []).map((s) => {
      const e = viejos.get(s.id) ?? this.renglon(s.id), lleno = s.conectados >= s.cupo;
      e.querySelector('b')!.textContent = s.nombre;
      e.querySelector('small')!.textContent = s.detalle;
      e.querySelector('span')!.textContent = `${s.conectados} de ${s.cupo} conectados`;
      e.querySelector('span')!.classList.toggle('hay', s.conectados > 0);
      const b = e.querySelector('button')!;
      b.disabled = lleno;
      b.textContent = lleno ? 'Lleno' : 'Entrar';
      return e;
    }));
  }
  private renglon(id: string) {
    const e = nuevo('article'), datos = nuevo('div'), b = nuevo('button', 'grande') as HTMLButtonElement;
    e.dataset.id = id;
    b.type = 'button';
    b.onclick = () => {
      const s = this.lista?.find((q) => q.id === id);
      if (!s) return;
      this.cerrar();
      this.entrar(s);
    };
    datos.append(nuevo('b'), nuevo('small'), nuevo('span'));
    e.append(datos, b);
    return e;
  }
}
