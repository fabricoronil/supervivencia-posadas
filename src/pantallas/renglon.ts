/** Un renglón de la mochila o de lo que se revisa: dibujo, nombre, para qué sirve y cuánto pesa. */
import { nombreCosa } from '../reglas/llaves';
import { objeto, type Cosa } from '../reglas/objetos';
import { icono } from './iconos';

export const color = (c?: number) => `#${(c ?? 0x8a8f94).toString(16).padStart(6, '0')}`;
/** El dibujo de una cosa. La ropa sale de su color. */
export function dibujo(q: Cosa, clase = 'dibujo') {
  const d = document.createElement('span');
  d.className = clase;
  d.innerHTML = icono(q.o);
  if (q.c !== undefined) d.style.setProperty('--tela', color(q.c));
  return d;
}
/** Cuánto le queda a un arma o a una prenda (o cuántas balas tiene puestas), en %. null: no se gasta. */
export function queda(q: Cosa): number | null {
  const caben = objeto(q.o).fuego?.caben ?? objeto(q.o).cargador;
  if (caben) return ((q.b ?? 0) / caben) * 100;
  const o = objeto(q.o), total = o.arma?.golpes ?? (o.ropa ? 100 : 0);
  return total ? Math.min(100, ((q.uso ?? total) / total) * 100) : null;
}
export function desgaste(q: Cosa) {
  const u = document.createElement('u'), v = queda(q);
  u.className = 'desgaste';
  u.hidden = v === null;
  u.style.setProperty('--v', `${v ?? 0}%`);
  return u;
}
export function renglon(q: Cosa, detalle: string) {
  const b = document.createElement('button'), n = document.createElement('span'), nombre = document.createElement('b'), chico = document.createElement('small'), peso = document.createElement('em'), o = objeto(q.o);
  b.type = 'button';
  n.className = 'cosa';
  nombre.textContent = nombreCosa(q) + (q.n > 1 ? ` ×${q.n}` : '');
  chico.textContent = detalle;
  peso.textContent = `${(o.peso * q.n).toFixed(1)} kg`;
  n.append(nombre, chico, desgaste(q));
  b.append(dibujo(q), n, peso);
  return b;
}
