/** La flecha del objetivo: para dónde ir y a cuántos metros, también cuando hay que buscar cosas. */
import type { Ciudad } from '../reglas/ciudad';
import { guiar, type Guiado } from '../reglas/guia';
import { MISIONES, type Avance, type IdLugar } from '../reglas/misiones';
import type { Foto } from '../reglas/mundo';
import { $ } from './hud';
import { icono } from './iconos';

export class Guia {
  private ultimo: Guiado | null = null;
  private paso = '';
  private cuando = -Infinity;
  private revisados = new Set<number>();
  private foto: Foto | null = null;
  private yo = { x: 0, z: 0 };
  private linea = document.createElement('div');
  private flecha = document.createElement('i');
  private texto = document.createElement('span');
  constructor(private ciudad: Ciudad, private lugares: Record<IdLugar, { x: number; z: number }>) {
    this.linea.id = 'guia';
    this.flecha.innerHTML = icono('flecha');
    this.linea.append(this.flecha, this.texto);
  }
  mirar(f: Foto, x: number, z: number) {
    if (this.foto && f.dia * 24 + f.hora < this.foto.dia * 24 + this.foto.hora) this.revisados.clear();   // otra partida
    this.foto = f;
    this.yo = { x, z };
    if (f.yo?.abierto) this.revisados.add(f.yo.abierto.id);
  }
  destino(a: Avance | undefined): Guiado | null {
    if (!a || !this.foto) return null;
    const paso = `${a.id}${a.paso}`, t = performance.now();
    const visto = (id: number) => this.revisados.has(id) || this.foto!.vacios.includes(id);
    const sirve = paso === this.paso && !(this.ultimo && this.ultimo.id >= 0 && visto(this.ultimo.id));
    if (sirve && t - this.cuando < 700) return this.ultimo;
    const p = MISIONES.find((m) => m.id === a.id)!.pasos[a.paso];
    this.ultimo = guiar(p, a.cuenta, { ...this.yo, saqueables: this.ciudad.saqueables, lugares: this.lugares, mochila: this.foto.yo?.mochila ?? [], revisado: visto }, sirve ? this.ultimo : null);
    this.paso = paso;
    this.cuando = t;
    return this.ultimo;
  }
  /** Va adentro de la misión que se sigue, así entra igual en el celular. */
  dibujar(d: { x: number; z: number; nombre: string } | null, giro: number) {
    const donde = $('misiones').querySelector('.sigo');
    this.linea.hidden = !d;
    if (!d || !donde) return;
    if (this.linea.parentElement !== donde) donde.append(this.linea);
    const dx = d.x - this.yo.x, dz = d.z - this.yo.z, m = Math.hypot(dx, dz);
    this.flecha.style.transform = `rotate(${(Math.atan2(dx, dz) - giro).toFixed(2)}rad)`;
    const dice = m < 4 ? `${d.nombre}: es acá` : `${d.nombre} · ${Math.round(m)} m`;
    if (this.texto.textContent !== dice) this.texto.textContent = dice;
  }
}
