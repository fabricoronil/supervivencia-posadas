/**
 * Pantalla completa: poner y sacar, igual en computadora y en celular.
 * El botón de la esquina está desde la carga; jugando está en la barra, en la pausa y en Gráficos.
 */
import './pantalla.css';
import { $ } from './hud';
import { icono } from './iconos';

const CLAVE = 'pantalla';
type Teclado = { lock?: (teclas: string[]) => Promise<void> };

/** iPhone no deja agrandar una página: ahí no se muestra ningún botón. */
export const sePuede = !!document.documentElement.requestFullscreen;
export const estaCompleta = () => !!document.fullscreenElement;
/** La persona la sacó a mano: no volver a ponerla sola. */
export const noQuiere = () => localStorage.getItem(CLAVE) === 'no';

/** El navegador solo deja agrandar en el momento de un clic o un toque. */
export async function agrandar() {
  try {
    await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
  } catch { return; }
  // sin esto, Escape sacaría la pantalla completa en vez de abrir la pausa (para salir igual: mantenerla apretada)
  void (navigator as Navigator & { keyboard?: Teclado }).keyboard?.lock?.(['Escape']).catch(() => { /* no todos los navegadores dejan */ });
  try {
    await (screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> }).lock?.('landscape');
  } catch { /* en la computadora no hay nada que girar, y no todos los celulares dejan */ }
}

export function ponerCompleta(si: boolean) {
  localStorage.setItem(CLAVE, si ? 'si' : 'no');
  if (si === estaCompleta()) return;
  if (si) void agrandar(); else void document.exitFullscreen();
}

export function conectarPantalla() {
  const dibujos = ['pantalla-boton', 'pantalla-barra'].map((i) => $<HTMLButtonElement>(i));
  const pausa = $<HTMLButtonElement>('pantalla-pausa');
  for (const b of [...dibujos, pausa]) {
    b.hidden = !sePuede;
    b.onclick = () => {
      ponerCompleta(!estaCompleta());
      b.blur();   // si no, la barra espaciadora volvería a tocar el botón en vez de golpear
    };
  }
  const decir = () => {
    const si = estaCompleta();
    for (const b of dibujos) {
      b.innerHTML = icono(si ? 'achicar' : 'agrandar');
      b.title = b.ariaLabel = si ? 'Salir de pantalla completa' : 'Pantalla completa';
    }
    pausa.textContent = `Pantalla completa: ${si ? 'sí' : 'no'}`;
  };
  document.addEventListener('fullscreenchange', decir);
  decir();
}
