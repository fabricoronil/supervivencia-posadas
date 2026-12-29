/**
 * Todo lo que se puede hacer en el juego, con su tecla y con su forma de hacerlo en el celular.
 * Regla: nada queda solo para computadora ni solo para celular. Si sumás una tecla en `principal.ts`,
 * sumala acá con su control táctil: `pruebas/tactil.test.ts` falla si falta.
 */
/** `tactil` puede llevar dibujos: `{mapa}` es el de `iconos.ts`. */
export interface Control { hace: string; teclas: string[]; tactil: string }

export const CONTROLES: Control[] = [
  { hace: 'moverse', teclas: ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'], tactil: 'Pulgar izquierdo' },
  { hace: 'correr (hace ruido)', teclas: ['ShiftLeft', 'ShiftRight'], tactil: 'Izquierdo bien afuera' },
  { hace: 'golpear al más cercano', teclas: ['Space'], tactil: '{puno} Tocar' },
  { hace: 'golpear hacia ahí', teclas: [], tactil: '{puno} Arrastrar' },
  { hace: 'empujar para hacer lugar', teclas: ['KeyR'], tactil: '{mano}' },
  { hace: 'comer', teclas: ['Digit1'], tactil: '{chipa}' },
  { hace: 'tomar', teclas: ['Digit2'], tactil: '{agua}' },
  { hace: 'curarse', teclas: ['Digit3'], tactil: '{venda}' },
  { hace: 'cambiar de arma', teclas: ['Digit4'], tactil: 'El arma, al lado de {venda}' },
  { hace: 'recargar el arma de fuego', teclas: ['KeyH'], tactil: '{recargar}' },
  { hace: 'mirar (atrás no se ve)', teclas: [], tactil: 'Pulgar derecho' },
  { hace: 'revisar y agarrar todo', teclas: ['KeyE'], tactil: 'Cartel {mano}' },
  { hace: 'abrir o cerrar una puerta', teclas: ['KeyE'], tactil: 'Cartel {puerta}' },
  { hace: 'usar los muebles: luz, sofá, cama, cocina, canilla, tele', teclas: ['KeyE', 'KeyT'], tactil: 'Cartel y ⋯' },
  { hace: 'ver todo lo que se puede hacer acá', teclas: ['KeyT'], tactil: '⋯ al lado del cartel' },
  { hace: 'en el auto: arrancar y tocar bocina', teclas: ['KeyE'], tactil: 'Cartel {rayo} / {sonido}' },
  { hace: 'subir de acompañante, cuando maneja otro', teclas: ['KeyE'], tactil: 'Cartel {auto}' },
  { hace: 'subir o bajar del auto', teclas: ['KeyV'], tactil: '{auto} / {puerta}' },
  { hace: 'mirar el auto: abrirlo, nafta, ruedas, motor', teclas: ['KeyG'], tactil: '{herramienta}' },
  { hace: 'manejar: acelerar', teclas: [], tactil: '{sube} Mantener' },
  { hace: 'manejar: frenar, o marcha atrás', teclas: [], tactil: '{baja} Mantener' },
  { hace: 'manejar: doblar', teclas: [], tactil: 'Pulgar izquierdo a los costados' },
  { hace: 'mochila, ropa, salud, habilidades y fabricar', teclas: ['KeyI', 'Tab'], tactil: '{mochila}' },
  { hace: 'linterna', teclas: ['KeyF'], tactil: '{linterna}' },
  { hace: 'silenciar', teclas: ['KeyN'], tactil: '{sonido}' },
  { hace: 'mapa grande', teclas: ['KeyM'], tactil: 'Tocar el mapita' },
  { hace: 'marcar un lugar', teclas: [], tactil: 'Tocar el mapa grande' },
  { hace: 'girar la vista', teclas: ['KeyC', 'KeyQ'], tactil: '{girar}' },
  { hace: 'girar e inclinar la cámara', teclas: [], tactil: 'Dos dedos a la derecha' },
  { hace: 'acercar o alejar', teclas: [], tactil: 'Pellizcar a la derecha' },
  { hace: 'hablar (jugando con otros): mantener; dos toques, micrófono abierto', teclas: ['KeyB'], tactil: '{microfono} Mantener' },
  { hace: 'escribir en el chat (jugando con otros)', teclas: ['Enter'], tactil: '{charla}' },
  { hace: 'pausa e invitar', teclas: ['Escape'], tactil: '{pausa}' },
  { hace: 'gráficos y FPS', teclas: ['KeyP'], tactil: '{pausa} y Gráficos' },
];

/**
 * ¿Esto lo mandó un touchpad (o un mouse táctil) y no una rueda? El navegador no lo dice. Una rueda va solo para arriba y
 * para abajo y avanza de a escalones de 120; en Mac, además, manda números con decimales.
 */
export function esTouchpad(e: { deltaX: number; deltaY: number; deltaMode: number; shiftKey?: boolean }) {
  if (e.deltaMode !== 0) return false;
  if (e.deltaX !== 0) return !e.shiftKey;   // con Shift, la rueda común va de costado
  const escalones = (e as { wheelDeltaY?: number }).wheelDeltaY;
  return escalones !== undefined && escalones % 120 !== 0 && Number.isInteger(e.deltaY);
}

export const RADIO = 52;             // píxeles del centro al borde de la palanca
const MUERTA = 9;                    // menos que esto es el temblor del dedo
const CORRE = 1.45, SIGUE = 1.2;     // cuántos radios para empezar a correr y para seguir corriendo

/** De cuánto se movió el dedo a hacia dónde se va. `ad` es hacia arriba de la pantalla y `la` hacia la derecha. */
export function palanca(dx: number, dy: number, corria = false) {
  const d = Math.hypot(dx, dy);
  if (d < MUERTA) return { ad: 0, la: 0, corre: false };
  return { ad: -dy / d, la: dx / d, corre: d > RADIO * (corria ? SIGUE : CORRE) };
}

/** Con el dedo no hay puntero: un toque para golpear busca al zombi más cercano de los que se ven. */
export function masCercano<T extends { x: number; z: number }>(x: number, z: number, lista: Iterable<T>, alcance = 3.2): T | null {
  let cerca: T | null = null, dm = alcance;
  for (const q of lista) {
    const d = Math.hypot(q.x - x, q.z - z);
    if (d < dm) { dm = d; cerca = q; }
  }
  return cerca;
}
/** El rumbo exacto al zombi que está más cerca de la línea del dedo (hasta unos 17 grados), o null. */
export function paraEseLado(yo: { x: number; z: number }, r: number, lista: Iterable<{ x: number; z: number }>, alcance: number) {
  let mejor: number | null = null, corrido = 0.3;
  for (const q of lista) {
    const a = Math.atan2(q.x - yo.x, q.z - yo.z), d = Math.abs(Math.atan2(Math.sin(a - r), Math.cos(a - r)));
    if (d < corrido && Math.hypot(q.x - yo.x, q.z - yo.z) < alcance) { corrido = d; mejor = a; }
  }
  return mejor;
}
