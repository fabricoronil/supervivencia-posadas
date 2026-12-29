/**
 * Todos los dibujitos de la interfaz, hechos para el juego. Así se ven igual en cualquier computadora o celular.
 * Los de COSAS van en colores (lo que se lleva en la mochila); los de SIGNOS toman el color del texto.
 */
import { esObjeto } from '../reglas/objetos';
import { MAS_COSAS, MAS_SIGNOS } from './iconos-cosas';

const COSAS: Record<string, string> = {
  ...MAS_COSAS,
  chipa: '<ellipse cx="16" cy="19" rx="12" ry="8.5" fill="#8a5a26"/><ellipse cx="16" cy="17" rx="12" ry="8.5" fill="#d59a4a"/><ellipse cx="15" cy="15.5" rx="8.5" ry="5" fill="#e9bd72"/><ellipse cx="16" cy="17" rx="4" ry="2.4" fill="#6d4318"/><path d="M7 14l2 1M21 12l2 1M12 22l2 1M22 20l1-1" stroke="#a56f2c" stroke-width="1.2"/>',
  reviro: '<path d="M3 15h26c0 8-5 12-13 12S3 23 3 15z" fill="#5d646b"/><path d="M5 17h22c-1 5-4 8-11 8" fill="#7b848c"/><ellipse cx="16" cy="15" rx="13" ry="4" fill="#40464b"/><ellipse cx="16" cy="14.4" rx="11" ry="3.2" fill="#dcb56a"/><path d="M9 14l3-2 2 2 3-2.5 2 2.5 3-1.5" fill="none" stroke="#a87c35" stroke-width="1.4"/>',
  lata: '<path d="M7 8v17c0 2 4 3.5 9 3.5s9-1.500 9-3.500V8z" fill="#4f7a43"/><path d="M7 8v17c0 1.300 1.700 2.400 4 3V8z" fill="#6d9a5c"/><path d="M7 13v8c2 1.500 5 2 9 2s7-.5 9-2v-8c-2 1.500-5 2-9 2s-7-.5-9-2z" fill="#e6ddc2"/><g fill="#5d8f3f"><circle cx="13" cy="19" r="2"/><circle cx="17" cy="18.500" r="2"/><circle cx="20.500" cy="19.500" r="1.700"/></g><ellipse cx="16" cy="8" rx="9" ry="3" fill="#c3c8ca"/><ellipse cx="16" cy="8" rx="6.500" ry="1.900" fill="#989fa3"/>',
  mandioca: '<path d="M4 22C8 12 17 5 27 5c2 1 2 3 1 5-3 9-12 16-21 17-2-1-4-3-3-5z" fill="#6b4427"/><path d="M7 21C11 13 18 8 26 7c-3 7-10 13-18 16z" fill="#8f6038"/><ellipse cx="7" cy="23.500" rx="3" ry="4" transform="rotate(35 7 23.500)" fill="#efe6cf"/><path d="M13 14l2 2M18 11l2 2M16 20l2-1" stroke="#50311a" stroke-width="1.200"/>',
  galletitas: '<path d="M6 6l20-2v23l-20 1z" fill="#a83a2c"/><path d="M6 6l4-.4V27.800L6 28z" fill="#c4533f"/><path d="M6 6l20-2v3L6 9z" fill="#e7d9b5"/><circle cx="17" cy="18" r="6" fill="#d8a558"/><circle cx="17" cy="18" r="4.500" fill="#e6bd77"/><g fill="#8a5a26"><circle cx="15.500" cy="16.500" r=".8"/><circle cx="18.500" cy="17" r=".8"/><circle cx="16.500" cy="19.700" r=".8"/></g>',
  agua: '<path d="M13 3h6v4l3 4v16c0 1.500-1 2-2 2h-8c-1 0-2-.5-2-2V11l3-4z" fill="#8fc0d6" opacity=".85"/><path d="M10 14h12v13c0 1.500-1 2-2 2h-8c-1 0-2-.5-2-2z" fill="#4d8fb3"/><path d="M10 16h12v6H10z" fill="#e8eef0"/><path d="M10 18.500h12v1.200H10z" fill="#3b7396"/><path d="M12.500 2.500h7v3h-7z" fill="#2f5f80"/><path d="M12 11v16" stroke="#fff" stroke-width="1.200" opacity=".55"/>',
  gaseosa: '<path d="M9 7v19c0 2 3 3 7 3s7-1 7-3V7z" fill="#a22b22"/><path d="M9 7v19c0 1.200 1.200 2 3 2.500V7z" fill="#cb4a3b"/><path d="M9 21c5-1 8-7 14-8v4c-5 1-8 7-14 8z" fill="#eee6d8"/><ellipse cx="16" cy="7" rx="7" ry="2.400" fill="#c9cdcf"/><path d="M14 6.500h4l-1 1.300h-2z" fill="#7f868a"/>',
  terere: '<path d="M7 11h17l-2 16c-.2 1.500-3 2-6.500 2S9.200 28.500 9 27z" fill="#6f4a2a"/><path d="M7 11h5l1 17.800c-2-.2-3.800-.8-4-1.800z" fill="#92663c"/><path d="M6.500 10h18v3.500h-18z" fill="#c3c8ca"/><ellipse cx="15.500" cy="10" rx="9" ry="2.700" fill="#7e9a45"/><path d="M18 11L24.500 2" stroke="#d3d8da" stroke-width="2" stroke-linecap="round"/><path d="M11 9.500l3 .8 2-1 3 1" stroke="#a9c265" stroke-width="1.200" fill="none"/>',
  venda: '<path d="M4 17c0-5 4-9 9-9h10v18H13c-5 0-9-4-9-9z" fill="#e9e3d3"/><path d="M4 17c0 5 4 9 9 9h10v-4H12c-4 0-7-2-8-5z" fill="#bdb6a3"/><ellipse cx="23" cy="17" rx="5" ry="9" fill="#f4efe2"/><ellipse cx="23" cy="17" rx="2.600" ry="5" fill="none" stroke="#b5ad99" stroke-width="1.200"/><path d="M8 14h4v-4h3v4h4v3h-4v4h-3v-4H8z" fill="#b23a2c"/>',
  botiquin: '<path d="M11 9V6c0-1 1-2 2-2h6c1 0 2 1 2 2v3h-2.500V6.500h-5V9z" fill="#7e2a20"/><rect x="3" y="9" width="26" height="18" rx="2" fill="#b0392b"/><path d="M3 21h26v4c0 1-1 2-2 2H5c-1 0-2-1-2-2z" fill="#8c2a1f"/><path d="M13.500 11.500h5v4h4v5h-4v4h-5v-4h-4v-5h4z" fill="#f1ece0"/><path d="M4 10.500h24" stroke="#d2604f" stroke-width="1.200"/>',
  pilas: '<g transform="rotate(-14 12 17)"><rect x="8" y="8" width="8" height="19" rx="1.500" fill="#2c2f31"/><path d="M8 8h8v7H8z" fill="#c98a35"/><rect x="10" y="5.500" width="4" height="3" rx=".8" fill="#c9cdcf"/><path d="M9.500 9v17" stroke="#fff" opacity=".35" stroke-width="1.200"/></g><g transform="rotate(12 22 18)"><rect x="18" y="9" width="8" height="19" rx="1.500" fill="#2c2f31"/><path d="M18 9h8v7h-8z" fill="#c98a35"/><rect x="20" y="6.500" width="4" height="3" rx=".8" fill="#c9cdcf"/><path d="M19.500 10v17" stroke="#fff" opacity=".35" stroke-width="1.200"/></g>',
  radio: '<path d="M24 10V2" stroke="#b9bfc2" stroke-width="1.600" stroke-linecap="round"/><rect x="3" y="10" width="26" height="17" rx="2" fill="#3d4246"/><path d="M3 10h26v4H3z" fill="#555c61"/><circle cx="11" cy="20" r="5" fill="#22262a"/><circle cx="11" cy="20" r="2.200" fill="#5f676c"/><rect x="18.500" y="16" width="8.500" height="4" fill="#d8b25a"/><path d="M23 16v4" stroke="#a4301f" stroke-width="1"/><circle cx="20.500" cy="23.700" r="1.400" fill="#a7adb0"/><circle cx="25" cy="23.700" r="1.400" fill="#a7adb0"/>',
  nafta: '<path d="M6 10l4-4h9l1 3h3l3 3v15c0 1.200-.8 2-2 2H8c-1.200 0-2-.8-2-2z" fill="#a5332a"/><path d="M6 10l4-4v23H8c-1.200 0-2-.8-2-2z" fill="#c9503f"/><path d="M11.500 8h6v2.500h-6z" fill="#3a1512"/><path d="M21 5l5-1 1 3-5 2z" fill="#d8b25a"/><path d="M11 14l11 11M22 14L11 25" stroke="#7a2019" stroke-width="2"/>',
  palo: '<path d="M5 27L22 7" stroke="#7d5327" stroke-width="3.400" stroke-linecap="round"/><path d="M5 26L21.500 6.500" stroke="#c08a4a" stroke-width="1.400" stroke-linecap="round"/><path d="M19 7l5 4 5-5-5-4z" fill="#a4301f"/><path d="M24 2l5 4 1-3-3-2.500z" fill="#d8b25a"/>',
  bate: '<path d="M4 28l2-3L21 5c2-2.500 5-3 7-1s1 5-1.500 7L8 27l-3 2z" fill="#a8713a"/><path d="M7 25L22 6c1.500-1.800 3.500-2.300 5-1.300L8.500 25z" fill="#d6a266"/><path d="M5 27.500l6-6" stroke="#2f2a26" stroke-width="3.600"/><circle cx="4.700" cy="28" r="2" fill="#7b4f24"/>',
  llave: '<path d="M21 3c-4 1-6 5-4.500 8.500L4 24c-1.500 1.500-1 5 2 5 1 0 1.700-.4 2.300-1L21 15.500c4 1 8-1.500 8.500-6l-4.700 2.200-3.300-1.800L21 6z" fill="#8f989d"/><path d="M17.500 12L5 24.500" stroke="#cfd5d8" stroke-width="1.500"/><circle cx="6.500" cy="26" r="1.400" fill="#40464a"/>',
  machete: '<path d="M10 20L24 4c3 0 5 2 5 5L14 24z" fill="#aab2b6"/><path d="M12 22L29 7.500V9L14 24z" fill="#e6eaec"/><path d="M8.500 19.500l6 6-2 1.500-5.500-5.500z" fill="#3a3f42"/><path d="M9 22.500l3 3-5 5c-2 1-5-2-4-4z" fill="#5b3a1e"/><path d="M8.500 25l1 1M6 27.500l1 1" stroke="#c8a878" stroke-width="1.300"/>',
};

const L = 'fill="none" stroke="currentColor" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round"';
const SIGNOS: Record<string, string> = {
  ...MAS_SIGNOS,
  vida: '<path d="M12 20.500S3.500 15.500 3.500 9.300A4.600 4.600 0 0 1 12 6.900a4.600 4.600 0 0 1 8.500 2.400c0 6.200-8.500 11.200-8.500 11.200z" fill="currentColor"/>',
  hambre: `<path d="M7 3v7M4.500 3v5a2.500 2.500 0 0 0 5 0V3M7 10v11M17 21v-7h-2.500V7c0-2.500 1.200-4 2.500-4z" ${L}/>`,
  sed: '<path d="M12 2.500s7 7.500 7 12a7 7 0 0 1-14 0c0-4.500 7-12 7-12z" fill="currentColor"/>',
  aire: `<path d="M12 3v8M12 9c-1 2-2 2.500-3.500 3M12 9c1 2 2 2.500 3.500 3M9 6.500C6 7 3.500 12 3.500 17c0 3 1 3.700 2.700 3.200L9 19c1-.5 1.300-1 1.300-2v-2M15 6.500c3 .5 5.500 5.500 5.500 10.500 0 3-1 3.700-2.700 3.200L15 19c-1-.5-1.300-1-1.300-2v-2" ${L}/>`,
  sangre: `<path d="M9 2.500s5 5.500 5 9a5 5 0 0 1-10 0c0-3.500 5-9 5-9z" fill="currentColor"/><path d="M18 12s2.700 3 2.700 5a2.700 2.700 0 0 1-5.400 0c0-2 2.700-5 2.700-5z" fill="currentColor"/>`,
  peso: `<path d="M8.500 8.500a3.500 3.500 0 1 1 7 0M6 8.500h12l2.500 12h-17z" ${L}/>`,
  mochila: `<path d="M8 6V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v1M5 21V11a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v10zM8.500 21v-6h7v6M8.500 11h7M12 15v2" ${L}/>`,
  linterna: `<path d="M8 3h8v3l-2 3.500V20a1 1 0 0 1-1 1h-2a1 1 0 0 1-1-1V9.500L8 6zM8 6h8M12 12.500v2" ${L}/>`,
  mapa: `<path d="M3.500 6l5.500-2.500 6 2.500 5.500-2.500V18L15 20.500 9 18l-5.500 2.500zM9 3.500V18M15 6v14.500" ${L}/>`,
  microfono: `<path d="M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3z" fill="currentColor"/><path d="M5.500 11a6.500 6.500 0 0 0 13 0M12 17.500V21M8.500 21h7" ${L}/>`,
  sonido: `<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z" fill="currentColor"/><path d="M15 9.200a4 4 0 0 1 0 5.600M17.500 6.500a8 8 0 0 1 0 11" ${L}/>`,
  mudo: `<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z" fill="currentColor"/><path d="M15.500 9.500l5 5M20.500 9.500l-5 5" ${L}/>`,
  agrandar: `<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" ${L}/>`,
  achicar: `<path d="M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5" ${L}/>`,
  pausa: '<path d="M7 5h3.500v14H7zM13.500 5H17v14h-3.500z" fill="currentColor"/>',
  puno: '<path d="M6 11V7.500a1.700 1.700 0 0 1 3.200-.8A1.700 1.700 0 0 1 12.500 6a1.700 1.700 0 0 1 3.200.7A1.700 1.700 0 0 1 19 7.500V14c0 3-2 5-4 5.500V22H8v-3c-2-1.500-3.500-3.500-3.500-6 0-1.300.6-2 1.500-2z" fill="currentColor"/><path d="M6 11h5.500a1.600 1.600 0 0 1 0 3.200H9.500M9.200 7v3M12.500 6.500V10M15.700 7v3.500" fill="none" stroke="#17181a" stroke-width="1.100" stroke-linecap="round"/>',
  mano: '<path d="M8 12V5.500a1.400 1.400 0 0 1 2.800 0V4a1.400 1.400 0 0 1 2.800 0v1a1.400 1.400 0 0 1 2.800 0v2a1.300 1.300 0 0 1 2.600 0v8c0 4-2.500 7-6.500 7-3 0-4.500-1.300-6-4l-2.800-5c-.7-1.500 1.200-2.600 2.300-1.300z" fill="currentColor"/><path d="M10.800 5.500V11M13.600 5v6M16.400 7v4.500" stroke="#17181a" stroke-width="1"/>',
  girar: `<path d="M19.500 12a7.500 7.500 0 1 1-2.300-5.400M19.500 3v4.500H15" ${L}/>`,
  auto: '<path d="M5 11l1.800-4.500C7.100 5.600 7.800 5 8.800 5h6.400c1 0 1.700.6 2 1.500L19 11c1.200.3 2 1.200 2 2.500V18h-2v1.500h-2.500V18h-9v1.500H5V18H3v-4.500C3 12.200 3.800 11.300 5 11zm2.200-.2h9.600l-1.300-3.600H8.500zM6.500 16a1.300 1.300 0 1 0 0-2.600 1.300 1.300 0 0 0 0 2.600zm11 0a1.300 1.300 0 1 0 0-2.600 1.300 1.300 0 0 0 0 2.600z" fill="currentColor" fill-rule="evenodd"/>',
  ventana: `<rect x="4" y="3.500" width="16" height="14" rx="1" ${L}/><path d="M12 3.500v14M2.500 20.500h19M7 10l2.500-3M15 10l2.500-3" ${L}/>`,
  valla: `<path d="M5 21V6l2-2.500L9 6v15M15 21V6l2-2.500L19 6v15M2 10h20M2 16h20" ${L}/>`,
  puerta: `<path d="M5 21V4a1 1 0 0 1 1-1h9v18M3 21h18M15 5h3v16" ${L}/><circle cx="12" cy="12.500" r="1.300" fill="currentColor"/>`,
  sube: `<path d="M12 20V5M5.500 11.500L12 5l6.500 6.500" ${L}/>`,
  baja: `<path d="M12 4v15M5.500 12.500L12 19l6.500-6.500" ${L}/>`,
  cerrar: `<path d="M6 6l12 12M18 6L6 18" ${L}/>`,
  flecha: '<path d="M12 3l7 17-7-4-7 4z" fill="currentColor"/>',
  sol: `<circle cx="12" cy="12" r="4" fill="currentColor"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600L7 7M17 17l1.400 1.400M18.400 5.600L17 7M7 17l-1.400 1.400" ${L}/>`,
  luna: '<path d="M20 14.500A8.500 8.500 0 0 1 9.500 4 8.500 8.500 0 1 0 20 14.500z" fill="currentColor"/>',
  nube: '<path d="M7 19a4.500 4.500 0 0 1-.5-9A6 6 0 0 1 18 11a4 4 0 0 1-.5 8z" fill="currentColor"/>',
  lluvia: `<path d="M7 14.500a4 4 0 0 1-.5-8A5.700 5.700 0 0 1 17.500 7.500a3.600 3.600 0 0 1-.5 7z" fill="currentColor"/><path d="M8 17.500l-1 3M12.500 17.500l-1 3M17 17.500l-1 3" ${L}/>`,
};

/** El dibujo de una cosa de la mochila o de un signo, listo para poner con `innerHTML`. Nunca lleva texto de los jugadores. */
export function icono(n: string): string {
  const cosa = esObjeto(n), dentro = cosa ? COSAS[n] : SIGNOS[n];
  return dentro ? `<svg class="ico" viewBox="0 0 ${cosa ? '32 32' : '24 24'}" aria-hidden="true">${dentro}</svg>` : '';
}
/** Cambia los `{signo}` de un texto propio por su dibujo. */
export const conIconos = (t: string) => t.replace(/\{(\w+)\}/g, (_, n: string) => icono(n));
/** Pone los dibujos en lo que ya viene en la página: `<i data-ico="mapa"></i>`. */
export function vestir(e: ParentNode = document) {
  for (const q of e.querySelectorAll<HTMLElement>('[data-ico]')) q.innerHTML = icono(q.dataset.ico!);
}

/** Signos de los comercios en el mapa: color y dibujo, en una grilla de 24. `desde`: a qué acercamiento aparecen. */
export const COMERCIOS: Record<string, { nombre: string; color: string; desde: number; d: string }> = {
  clinica: { nombre: 'Clínica', color: '#b23a2c', desde: 0.8, d: 'M9.500 5h5v4.500H19v5h-4.500V19h-5v-4.500H5v-5h4.500z' },
  farmacia: { nombre: 'Farmacia', color: '#2f7d4a', desde: 0.8, d: 'M9.500 5h5v4.500H19v5h-4.500V19h-5v-4.500H5v-5h4.500z' },
  policia: { nombre: 'Comisaría', color: '#2f5480', desde: 0.8, d: 'M12 4l7 2.500V12c0 4-3 6.700-7 8-4-1.300-7-4-7-8V6.500z' },
  nafta: { nombre: 'Estación de servicio', color: '#8a5a1f', desde: 0.8, d: 'M6 5h8v14H6zM15 9l3 2v6h1.500v-7L16 7z' },
  ferreteria: { nombre: 'Ferretería', color: '#5d6468', desde: 0.8, d: 'M15 4a5 5 0 0 0-4.600 6.800L4.500 16.700l2.800 2.800 5.900-5.900A5 5 0 0 0 20 9l-3 1.500-2.500-1L14 7z' },
  almacen: { nombre: 'Almacén', color: '#9a6a24', desde: 1.5, d: 'M4 9h16l-2 10H6zM8 8l3-4h2l3 4z' },
  comida: { nombre: 'Bar o comida', color: '#a4532a', desde: 1.5, d: 'M6 4h1.500v5H9V4h1.500v6L9 12v8H7.500v-8L6 10zM14 4c3 1 4 4 4 8h-2v8h-2z' },
  ropa: { nombre: 'Tienda', color: '#6b5a86', desde: 2.2, d: 'M9 4l3 2 3-2 5 3-2 4-2-1v10H8V10l-2 1-2-4z' },
};
