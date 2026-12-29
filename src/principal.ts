import './pantallas/estilo.css';
import './pantallas/ambiente.css';
import './pantallas/entrada.css';
import { Lluvia } from './dibujo/lluvia';
import { clima } from './reglas/clima';
import { icono } from './pantallas/iconos';
import { Vector3, Matrix } from '@babylonjs/core/Maths/math.vector';
import { Viewport } from '@babylonjs/core/Maths/math.viewport';
import { Autos3D } from './dibujo/autos';
import { Ciudad3D } from './dibujo/ciudad3d';
import { Escena } from './dibujo/escena';
import { Gente, Horda } from './dibujo/personajes';
import { Sangre } from './dibujo/sangre';
import { ponerCampo, prepararVision, vision } from './dibujo/vision';
import { prepararDetalles } from './dibujo/detalles';
import { estrenar } from './dibujo/estreno';
import { Carga } from './pantallas/carga';
import { Graficos } from './pantallas/graficos';
import { Camara } from './pantallas/camara';
import { conectarPantalla } from './pantallas/pantalla';
import { Charla } from './pantallas/charla';
import { Servidores } from './pantallas/servidores';
import { Aparicion } from './pantallas/aparicion';
import { Continuar } from './pantallas/continuar';
import { $, Hud, TECLAS } from './pantallas/hud';
import { Golpes } from './pantallas/golpes';
import { ordenRapida } from './pantallas/rapido';
import { Manejo } from './pantallas/manejo';
import type { VistaAutos } from './vistas/autos';
import { Sonido } from './pantallas/sonido';
import { peligro } from './pantallas/musica';
import { Entrada } from './pantallas/entrada';
import { Tactil } from './pantallas/tactil';
import { PanelAuto } from './pantallas/taller';
import { Tablones } from './dibujo/tablones';
import { abrirSala, codigoValido, enlaceDe, entrarASala, type Elegir } from './red/enlinea';
import { PartidaLocal, type Partida } from './red/partida';
import { entrarAServidor } from './red/servidor';
import { CALLE, VERDE, Ciudad, type MapaCrudo } from './reglas/ciudad';
import { restaurar } from './reglas/guardado';
import { LUGARES, MISIONES, type IdLugar } from './reglas/misiones';
import { MODELOS, MODELOS_ZOMBI, VEL_CAMINAR, VEL_CORRER, type Foto, type Suceso } from './reglas/mundo';
import { CERRADA, type Puerta } from './reglas/interiores';
import { BOTIN } from './reglas/objetos';
import { Campo } from './reglas/campo';
import { desdeAca } from './reglas/ruidos';
import { aTierra, enDibujo, lejania, mismoPiso } from './reglas/altura';
import { dondeSeVe } from './dibujo/escalera';
import { enVision } from './reglas/vision';
import { Acciones, type Accion } from './pantallas/acciones';
import { crearVistas, type Contexto } from './vistas';
import './pantallas/tablet.css';   // último: ajusta lo de los demás
import type { FotoVida } from './reglas/sistemas/vida';

for (const c of document.querySelectorAll('.teclas')) for (const [t, q] of TECLAS) { const b = document.createElement('b'), s = document.createElement('span'); b.textContent = t; s.textContent = q; c.append(b, s); }
const avisoMenu = (t: string) => { $('menu-aviso').textContent = t; };
const params = new URLSearchParams(location.search);
let modelo = Math.min(MODELOS.length - 1, Number(localStorage.getItem('modelo')) || 0);
$<HTMLInputElement>('nombre').value = localStorage.getItem('nombre') ?? '';
$('personajes').append(...MODELOS.map((m, i) => { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'radio'); b.ariaChecked = String(i === modelo); b.ariaLabel = `Personaje ${i + 1}`; const im = new Image(); im.src = `${import.meta.env.BASE_URL}caras/${m}.webp`; im.alt = ''; b.append(im); b.onclick = () => { modelo = i; for (const [k, q] of [...$('personajes').children].entries()) q.ariaChecked = String(k === i); }; return b; }));
if (params.get('sala')) $<HTMLInputElement>('sala-codigo').value = codigoValido(params.get('sala')!);

const botones = ['continuar', 'solo', 'hospedar', 'servidores-boton'].map((i) => $<HTMLButtonElement>(i)); const ocupado = (v: boolean) => { for (const b of [...botones, $('entrar').querySelector('button')!]) b.disabled = v; };
ocupado(true);

conectarPantalla();
const carga = new Carga(), graficos = new Graficos();
async function preparar() {
  await carga.etapa('Buscando el mapa de Posadas', 0.08);
  // los modelos se van bajando mientras se arma la ciudad
  for (const n of [...MODELOS.map((m) => `gente-${m}`), ...MODELOS_ZOMBI.map((m) => `zombi-${m}`)]) void fetch(`${import.meta.env.BASE_URL}modelos/${n}.glb`).catch(() => {});
  const crudo = (await (await fetch(`${import.meta.env.BASE_URL}mapa/posadas.json`)).json()) as MapaCrudo;
  await carga.etapa('Trazando calles y casas', 0.34);
  const ciudad = await Ciudad.deAPoco(crudo, (f) => carga.va(f));
  await carga.etapa('Levantando la ciudad', 0.64);
  prepararVision(); prepararDetalles(graficos.ajustes.detalles); const escena = new Escena($<HTMLCanvasElement>('lienzo'));
  escena.escena.blockMaterialDirtyMechanism = true;   // mientras se arma no hace falta avisarle a cada pieza que algo cambió
  const horda = new Horda(escena), gente = new Gente(escena), ciudad3d = new Ciudad3D(escena, ciudad);
  let pasos = 0; await ciudad3d.crear(() => carga.va(++pasos / 11));
  await carga.etapa('Despertando a los zombis', 0.84);
  await carga.juntos([horda.cargar(), gente.cargar()]);
  escena.escena.blockMaterialDirtyMechanism = false;
  const lugares = {} as Record<IdLugar, { x: number; z: number }>; for (const k of Object.keys(LUGARES) as IdLugar[]) lugares[k] = ciudad.lugar(LUGARES[k].osm);
  const est = ciudad.adornos.find((a) => a.t === 'estatua')!;
  return { autos: new Autos3D(escena, ciudad), estatua: est, ciudad, escena, horda, gente, ciudad3d, sangre: new Sangre(escena), lugares };
}
const listo = preparar();
const sonido = new Sonido(), lluvia = new Lluvia($('lienzo'));
const decirSonido = () => { $('sonido-boton').textContent = `Sonido: ${sonido.si ? 'sí' : 'no'}`; $('silencio').innerHTML = `${icono(sonido.si ? 'sonido' : 'mudo')}<kbd>N</kbd>`; $('silencio').ariaLabel = sonido.si ? 'Silenciar' : 'Activar el sonido'; };
const silenciar = () => { sonido.alternar(); decirSonido(); decirMusica(); };
const decirMusica = () => { for (const i of ['musica-menu', 'musica-pausa']) $(i).textContent = `Música: ${sonido.si && sonido.musica ? 'sí' : 'no'}`; };
for (const i of ['musica-menu', 'musica-pausa']) $(i).onclick = () => { sonido.alternarMusica(); decirSonido(); decirMusica(); };
decirMusica();
decirSonido(); $('sonido-boton').onclick = silenciar; $('silencio').onclick = () => { silenciar(); $('lienzo').focus(); };
sonido.arrancar();   // la música suena desde la pantalla de carga

listo.then(({ autos, estatua, ciudad, escena, horda, gente, ciudad3d, sangre, lugares }) => {
  avisoMenu(params.get('sala') ? 'Te invitaron a una partida: elegí tu nombre y tocá Entrar.' : '');
  graficos.conectar(escena);
  let partida: Partida | null = null, foto: Foto | null = null, t = 0; const yo = { x: 0, z: 0, r: 0, anim: 'quieto', luz: false }; let situado = false, golpeHasta = 0, pisada = 0, dolor = 0, cercano: { id: number; tipo: string } | null = null, puerta: Puerta | null = null, adentro = false;
  const teclas = new Set<string>(), raton = { x: 0, y: 0, abajo: false, movido: false }; const hud = new Hud(ciudad, lugares, (o) => { partida?.orden(o); sonido.revisar(); });
  const manejo = new Manejo(ciudad, autos, escena, sonido, (o) => partida?.orden(o), (t) => hud.aviso(t));
  const taller = new PanelAuto(ciudad, (o) => { partida?.orden(o); sonido.revisar(); }), tablones = new Tablones(escena, ciudad);
  const aparicion = new Aparicion(ciudad, hud, lugares); $<HTMLButtonElement>('donde-boton').disabled = false;
  const charla = new Charla((texto) => partida?.orden({ o: 'decir', texto }), () => { teclas.clear(); raton.abajo = false; });
  // la cámara arranca cerca, y se acuerda de cómo la dejó cada uno en su computadora
  const CERCA = 7.5, LEJOS = 25, DE_ENTRADA = matchMedia('(pointer: coarse)').matches ? 10.5 : 13;
  const camaraGuardada = () => { const d = Number(localStorage.getItem('camara')); return d >= CERCA && d <= LEJOS ? d : DE_ENTRADA; };
  const acercar = (k: number) => {
    escena.distanciaMeta = Math.max(CERCA, Math.min(LEJOS, escena.distanciaMeta * k));
    if (manejo.id < 0) localStorage.setItem('camara', escena.distanciaMeta.toFixed(1));
  };
  for (const [id, k] of [['zoom-mas', 1 / 1.2], ['zoom-menos', 1.2]] as const) $(id).addEventListener('pointerdown', (e) => { e.preventDefault(); acercar(k); });
  const tactil = new Tactil(acercar, (dx, dy) => escena.girar(dx * 1.6, dy * 1.6), () => { escena.distanciaMeta = camaraGuardada(); }); addEventListener('pointerup', () => sonido.despertar());
  const entrada = new Entrada(escena, ciudad); let entro = true;   // entro: ya se mostró el comienzo de esta partida
  const campo = new Campo(ciudad);   // hasta dónde ve el personaje en cada rumbo
  const acciones = new Acciones(() => tactil.activo);
  const contexto: Contexto = {
    ciudad, escena, ciudad3d, horda, gente, autos, sangre, sonido, hud, yo,
    get etiquetas() { return etiquetas; },
    get partida() { return partida; },
    get foto() { return foto; },
    get jugando() { return jugando(); },
    get auto() { return manejo.id; },
    get tactil() { return tactil.activo; },
    orden: (o) => partida?.orden(o),
    hacer: (s, que, id = 0, v = 0) => partida?.orden({ o: 'hacer', s, que, id, v }),
    vol: (x, z, alcance) => vol(x, z, alcance),
    lado: (x, z) => lado(x, z),
  };
  const vistas = crearVistas(contexto), listaVistas = Object.values(vistas), vistaAutos = vistas.autos as VistaAutos;
  const golpes = new Golpes(); let golpePedido = 0, todoDe = -1;   // golpePedido: hasta cuándo vale un clic hecho justo antes de poder pegar
  const etiquetas = new Map<string, HTMLDivElement>(); const pausado = () => !$('pausa').hidden;

  // ---------- entrar y salir de una partida
  const empezar = (p: Partida) => {
    if (p instanceof PartidaLocal) continuar.cuidar(p);
    if (!(p instanceof PartidaLocal)) manejo.empezar();
    vidaAntes = 0; entro = false;
    partida = p; foto = null; escena.giro = escena.giroMeta = Math.PI / 4; escena.distancia = escena.distanciaMeta = camaraGuardada(); situado = false; yo.luz = false; p.alFoto = recibir; p.alCortar = (m) => { terminar(); avisoMenu(m); }; sonido.arrancar();
    aparicion.olvidar();
    $('menu').hidden = true; $('hud').hidden = false; $('pausa').hidden = true; $('invitacion').hidden = true; $('invitar').hidden = !(p instanceof PartidaLocal); ponerSala(); $('lienzo').focus(); localStorage.setItem('modelo', String(modelo)); localStorage.setItem('nombre', $<HTMLInputElement>('nombre').value);
  };
  const terminar = () => {
    continuar.soltar();
    entrada.cortar();
    acciones.actualizar([], true);
    for (const v of listaVistas) v.terminar?.();
    manejo.terminar(); taller.cerrar(); tablones.recibir([]); charla.terminar();
    partida?.cerrar(); partida = null; foto = null; for (const id of [...horda.vivos.keys()]) horda.quitar(id); for (const id of [...gente.vivos.keys()]) gente.quitar(id); for (const e of etiquetas.values()) e.remove(); etiquetas.clear(); golpes.limpiar();
    for (const i of ['hud', 'pausa', 'muerte', 'donde']) $(i).hidden = true; $('menu').hidden = false; avisoMenu(''); teclas.clear();
  };
  const nombre = () => $<HTMLInputElement>('nombre').value.trim() || 'Sobreviviente';
  const ponerSala = () => { if (partida?.codigo) { $('codigo').textContent = partida.codigo; $<HTMLInputElement>('enlace').value = enlaceDe(partida.codigo); $('invitacion').hidden = false; $('invitar').hidden = true; } };
  const mensaje = (e: unknown) => (e instanceof Error && !('type' in e) ? e.message : 'No se pudo conectar. Fijate si hay internet y probá de nuevo.');
  const continuar = new Continuar((g) => {
    const p = new PartidaLocal(ciudad, nombre(), modelo);
    restaurar(p.mundo, p.yo, g);
    p.mundo.sacarSucesos();   // sin el aviso de que llegó
    empezar(p);
  }, (texto) => hud.aviso(texto, 'mal'));
  $('solo').onclick = async () => { const donde = await aparicion.pedir(); if (donde) empezar(new PartidaLocal(ciudad, nombre(), modelo, donde)); };
  $('hospedar').onclick = async () => { const donde = await aparicion.pedir(); if (!donde) return; ocupado(true); avisoMenu('Abriendo la partida…'); const p = new PartidaLocal(ciudad, nombre(), modelo, donde); try { await abrirSala(p); empezar(p); $('pausa').hidden = false; } catch (e) { p.cerrar(); avisoMenu(mensaje(e)); } ocupado(false); };
  const elegirConOtros: Elegir = (presentes) => new Promise((ok) => { avisoMenu(''); aparicion.abrir(ok, presentes, () => ok('cancelar')); });
  $('entrar').onsubmit = async (ev) => { ev.preventDefault(); const c = codigoValido($<HTMLInputElement>('sala-codigo').value); if (c.length < 6) { avisoMenu('El código tiene 6 letras o números.'); return; } ocupado(true); avisoMenu('Conectando con el anfitrión…'); try { empezar(await entrarASala(c, nombre(), modelo, elegirConOtros)); } catch (e) { aparicion.cerrar(); avisoMenu(mensaje(e)); } ocupado(false); };
  new Servidores(async (s) => {
    ocupado(true);
    avisoMenu(`Entrando a ${s.nombre}…`);
    try { empezar(await entrarAServidor(s, nombre(), modelo, elegirConOtros)); } catch (e) { aparicion.cerrar(); avisoMenu(mensaje(e)); }
    ocupado(false);
  });
  $('invitar').onclick = async () => { if (!(partida instanceof PartidaLocal)) return; const b = $<HTMLButtonElement>('invitar'); b.disabled = true; b.textContent = 'Abriendo…'; try { await abrirSala(partida); ponerSala(); } catch (e) { hud.aviso(mensaje(e), 'mal'); } b.disabled = false; b.textContent = 'Invitar a otros'; };
  $('copiar').onclick = async () => { const i = $<HTMLInputElement>('enlace'); i.select(); try { await navigator.clipboard.writeText(i.value); $('copiar').textContent = 'Copiado'; } catch { $('copiar').textContent = 'Copialo a mano'; } setTimeout(() => ($('copiar').textContent = 'Copiar'), 2000); };
  $('seguir').onclick = () => { $('pausa').hidden = true; }; $('salir').onclick = terminar; $('revivir').onclick = () => partida?.orden({ o: 'revivir' });
  $('revivir-otro').onclick = () => aparicion.abrir((salida) => partida?.orden({ o: 'revivir', salida }), () => (foto?.jugadores ?? []).filter((j) => j.id !== partida?.yo && !j.muerto), undefined, { x: yo.x, z: aTierra(yo.z) });

  // ---------- teclado y ratón
  const prenderLinterna = () => { yo.luz = !yo.luz; sonido.revisar(); };
  $('linterna').onclick = () => { if (jugando()) prenderLinterna(); $('lienzo').focus(); };
  const jugando = () => !!partida && !entrada.activa && !pausado() && !!foto?.yo && !gente.vivos.get(partida.yo)?.muerto;
  addEventListener('keydown', (e) => {
    if (!partida || (e.target as HTMLElement).tagName === 'INPUT') return; if (['Tab', 'Space'].includes(e.code)) e.preventDefault(); if (e.repeat) return; teclas.add(e.code);
    if (e.code === 'Escape') { if (acciones.abierta) acciones.cerrar(); else if (taller.abierto) taller.cerrar(); else if (hud.mapaAbierto) { hud.mapaAbierto = false; $('mapa').hidden = true; } else if (foto?.yo?.abierto || hud.mochilaAbierta) { hud.mochilaAbierta = false; partida.orden({ o: 'cerrar' }); } else $('pausa').hidden = !$('pausa').hidden; }
    if (e.code === 'Enter' && !pausado()) { e.preventDefault(); charla.abrir(); return; }
    if (!jugando()) return;
    if (e.code === 'KeyT') { acciones.alternar(); return; }
    if (acciones.tecla(e.code) || listaVistas.some((v) => v.tecla?.(e.code, true))) return;
    const rapida = ordenRapida(e.code); if (rapida) { partida.orden(rapida); sonido.revisar(); }
    if (e.code === 'KeyR') empujar();
    if (e.key === '+' || e.key === '-') acercar(e.key === '+' ? 1 / 1.2 : 1.2);
    if (e.code === 'KeyF') prenderLinterna(); if (e.code === 'KeyN') silenciar(); if (e.code === 'KeyI' || e.code === 'Tab') { hud.mochilaAbierta = !hud.mochilaAbierta; if (!hud.mochilaAbierta) partida.orden({ o: 'cerrar' }); } if (e.code === 'KeyM') { hud.mapaAbierto = !hud.mapaAbierto; $('mapa').hidden = !hud.mapaAbierto; }
    if (e.code === 'KeyV') { if (manejo.id < 0) taller.siEstaCerrado(foto!); manejo.subirOBajar(); }
    if (e.code === 'KeyG') taller.alternar();
    if (e.code === 'KeyQ') escena.giroMeta -= Math.PI / 4; if (e.code === 'KeyC') escena.giroMeta += Math.PI / 4;
    if (e.code === 'KeyE') { const ab = foto?.yo?.abierto; if (ab) { partida.orden(todoDe === ab.id && !foto?.yo?.saqueo ? { o: 'cerrar' } : { o: 'tomarTodo', id: ab.id }); todoDe = ab.id; sonido.revisar(); } else if (!foto?.yo?.saqueo) { acciones.principal?.hacer(); acciones.cerrar(); } }
  });
  addEventListener('keyup', (e) => { teclas.delete(e.code); for (const v of listaVistas) v.tecla?.(e.code, false); }); addEventListener('blur', () => { for (const c of teclas) for (const v of listaVistas) v.tecla?.(c, false); teclas.clear(); raton.abajo = false; });
  const L = $('lienzo'), camara = new Camara(L, (dx, dy) => { if (partida) escena.girar(dx, dy); }, acercar); L.tabIndex = 0; addEventListener('pointermove', (e) => { if (e.target !== L || camara.girando) return; raton.x = e.clientX; raton.y = e.clientY; raton.movido = true; }); L.addEventListener('pointerdown', (e) => { if (e.button === 0) { raton.abajo = true; golpePedido = t + 0.35; } }); addEventListener('pointerup', () => { raton.abajo = false; });
  // si el navegador se come el aviso de que se soltó (un arrastre, un gesto, Cmd), que no quede pegando solo
  addEventListener('pointercancel', () => { raton.abajo = false; });
  addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && !(e.buttons & 1)) raton.abajo = false; });
  addEventListener('keyup', (e) => { if (e.key === 'Meta') teclas.clear(); });
  L.addEventListener('contextmenu', (e) => e.preventDefault());
  const apuntar = () => { const rayo = escena.escena.createPickingRay(raton.x, raton.y, Matrix.Identity(), escena.camara), p = enDibujo(yo.x, yo.z), k = (p.y + 1 - rayo.origin.y) / rayo.direction.y; return Math.atan2(rayo.origin.x + rayo.direction.x * k - p.x, rayo.origin.z + rayo.direction.z * k - p.z); };

  const alaVista = () => [...horda.vivos.values()].filter((z) => !z.muerto && z.malla.isEnabled());
  /** Lo que se ofrece mientras se arrastra un cuerpo; las reglas revisan lo mismo (Cuerpos.deja). */
  const CON_UN_CUERPO = /^(cuerpo|ayudar|luz) |^puerta \d+ llave$/;
  /** Lleva algo a la rastra o está en el piso: no pega ni revisa. */
  const ocupadas = () => listaVistas.some((v) => v.manos?.());
  function empujar() {
    if (!partida || ocupadas() || manejo.id >= 0 || t < golpeHasta) return;
    yo.r = tactil.activo ? tactil.golpear(yo, escena.giro, alaVista()) ?? yo.r : apuntar();
    golpeHasta = t + 0.45;
    partida.orden({ o: 'empujar', r: yo.r });
    if (foto!.yo!.aguante > 8) { gente.vivos.get(partida.yo)?.golpe(); sonido.swing(0.7); }
  }

  // ---------- lo que llega del mundo
  // lo que oye el personaje: con la distancia de verdad, y apagado si hay paredes en el medio
  let oreja = { t: -1, x: 0, z: 0, a: desdeAca(ciudad, 0, 0) };
  const metros = (x: number, z: number, tope: number) => {
    if (t - oreja.t > 0.25 || t < oreja.t || Math.hypot(yo.x - oreja.x, yo.z - oreja.z) > 1) oreja = { t, x: yo.x, z: yo.z, a: desdeAca(ciudad, yo.x, yo.z) };
    if (mismoPiso({ z }, yo)) return oreja.a(x, z, tope);
    return oreja.a(x, yo.z + aTierra(z) - aTierra(yo.z), tope * 0.6) / 0.6;   // lo del otro piso llega apagado
  };
  const vol = (x: number, z: number, alcance = 30) => { const d = metros(x, z, alcance); return d < alcance ? (1 - d / alcance) ** 1.4 : 0; };
  const lado = (x: number, z: number) => ((x - yo.x) * Math.cos(escena.giro) - (aTierra(z) - aTierra(yo.z)) * Math.sin(escena.giro)) / 18;
  const quejarse = (id: string, v: number, l: number) => { const j = foto?.jugadores.find((q) => q.id === id); if (j && !j.muerto) sonido.dolor(j.m, false, v, l); };
  let vidaAntes = 100;
  let deAcuerdo = 0;   // la última vez que el anfitrión y esta pantalla coincidieron en dónde estoy
  const suceso = (s: Suceso) => {
    manejo.suceso(s, partida?.yo ?? '', vol);
    if (s.s === 'sis') { vistas[s.de]?.suceso?.(s); return; }
    if (s.s === 'llevar') { yo.x = s.x; yo.z = s.z; if (s.r !== undefined) yo.r = s.r; deAcuerdo = performance.now(); return; }
    if (s.s === 'sangre') { sangre.salpicar(s.x, s.z, s.r, s.fuerte); sonido.impacto(vol(s.x, s.z), s.fuerte, lado(s.x, s.z), s.id); const mio = s.de === partida?.yo; escena.temblar(mio ? (s.fuerte ? 0.26 : 0.16) : 0.05); horda.vivos.get(s.id)?.sacudir(); if (mio) golpes.pego(s); } else if (s.s === 'empujon') { horda.vivos.get(s.id)?.sacudir(); const z = horda.vivos.get(s.id); if (z) sonido.impacto(0.45 * vol(z.x, z.z), false, lado(z.x, z.z), s.id); } else if (s.s === 'muerte') { sonido.muerte(vol(s.x, s.z), lado(s.x, s.z), s.id); }
    else if (s.s === 'golpe') { if (s.id !== partida?.yo) gente.vivos.get(s.id)?.golpe(); } else if (s.s === 'mordida') { sangre.salpicar(s.x, s.z, Math.random() * 6.28, false); if (s.id === partida?.yo) { dolor = 1; golpes.mordieron(s.r); escena.temblar(0.45); sonido.mordida(); } else quejarse(s.id, vol(s.x, s.z), lado(s.x, s.z)); }
    else if (s.s === 'cae') sonido.caida(vol(s.x, s.z, 18));
    else if (s.s === 'puerta') sonido.puerta(vol(s.x, s.z, s.que === 'golpe' || s.que === 'rompe' ? 40 : 14), s.que);
    else if (s.s === 'gemido') sonido.gemido(vol(s.x, s.z, 22), lado(s.x, s.z)); else if (s.s === 'aviso') hud.aviso(s.texto, s.clase); else if (s.s === 'charla') charla.recibir(s, partida?.yo ?? ''); else if (s.s === 'mision') { hud.aviso(`Misión cumplida: ${MISIONES.find((m) => m.id === s.id)!.nombre}`, 'mision'); sonido.mision(); }
  };
  function recibir(f: Foto) {
    if (!partida) return; foto = f; ciudad.acomodarPuertas(f.puertas); charla.conectados(f, partida.servidor ?? (partida.codigo ? `Sala ${partida.codigo}` : '')); const mio = f.jugadores.find((j) => j.id === partida!.yo);
    // cualquier golpe que le baje la vida de una (zombis, choques, vidrios) lo hace quejarse; el hambre y la sangre bajan de a poquito
    if (mio && f.yo) {
      if (mio.muerto ? vidaAntes > 0 : vidaAntes - f.yo.vida > 1.5) sonido.dolor(mio.m, mio.muerto);
      vidaAntes = mio.muerto ? 0 : f.yo.vida;
    }
    // si el anfitrión no aceptó dónde estoy, no se arregla solo: pasado medio segundo vale lo que dice él
    const corrido = mio ? Math.hypot(mio.x - yo.x, mio.z - yo.z) : 0;
    if (corrido < 1.6 || mio!.auto >= 0) deAcuerdo = performance.now();
    if (mio && (!situado || (gente.vivos.get(mio.id)?.muerto && !mio.muerto) || corrido > 6 || performance.now() - deAcuerdo > 600)) { yo.x = mio.x; yo.z = mio.z; situado = true; }
    const ids = new Set(f.jugadores.map((j) => j.id)); for (const id of [...gente.vivos.keys()]) if (!ids.has(id)) { gente.quitar(id); etiquetas.get(id)?.remove(); etiquetas.delete(id); }
    for (const j of f.jugadores) {
      const p = gente.vivos.get(j.id) ?? gente.crear(j); p.muerto = j.muerto; p.armar(j.arma); gente.vestir(p, j.m, j.w); if (j.id === partida.yo) { p.propio = true; if (j.a === 'saquear') p.anim = 'saquear'; continue; } p.mx = j.x; p.mz = j.z; p.mr = j.r; p.anim = j.a === 'manejar' ? 'quieto' : j.a;
      let e = etiquetas.get(j.id); if (!e) { e = document.createElement('div'); $('nombres').append(e); etiquetas.set(j.id, e); } e.textContent = j.muerto ? `${j.n} ✝` : j.cae ? `${j.n}: ¡ayuda!` : j.n;
    }
    tablones.recibir(f.tapias);
    for (const [n, v] of Object.entries(vistas)) v.recibir?.(f.extra[n], f);
    manejo.recibir(f, partida.yo, yo, partida instanceof PartidaLocal);
    const zs = new Set<number>(); for (const [id, m, x, z, r, e] of f.zombis) { zs.add(id); const q = horda.vivos.get(id) ?? horda.crear(id, m, x, z); q.mx = x; q.mz = z; q.mr = r; q.estado(e, tHorda); }
    for (const id of [...horda.vivos.keys()]) if (!zs.has(id)) horda.quitar(id); for (const s of f.sucesos) suceso(s);
    const muerto = !!mio?.muerto; if ($('muerte').hidden === muerto) { $('muerte').hidden = !muerto; if (muerto) $('muerte-cuento').textContent = `Llegaste al día ${f.dia} y te sacaste ${mio!.k} zombis de encima. Tus cosas quedaron donde caíste.`; }
  }
  let tHorda = 0, conteo = 0;

  // ---------- cada cuadro
  const cuadro = () => {
    const dt = Math.min(0.1, escena.motor.getDeltaTime() / 1000); t += dt; tHorda += dt; dolor = Math.max(0, dolor - dt * 1.6);
    if (partida && situado && foto) {
      const p = gente.vivos.get(partida.yo); let anim = 'quieto';
      if (manejo.id >= 0) {
        anim = 'manejar';
        const va = jugando(), si = (...c: string[]) => +(va && c.some((k) => teclas.has(k)));
        manejo.avanzar(dt, { pedal: si('KeyW', 'ArrowUp') - si('KeyS', 'ArrowDown'), volante: si('KeyD', 'ArrowRight') - si('KeyA', 'ArrowLeft') + (va ? tactil.la : 0), freno: !!si('Space') }, foto, partida.yo, yo);
      } else if (jugando() && p) {
        const ad = +(teclas.has('KeyW') || teclas.has('ArrowUp')) - +(teclas.has('KeyS') || teclas.has('ArrowDown')) + tactil.ad, la = +(teclas.has('KeyD') || teclas.has('ArrowRight')) - +(teclas.has('KeyA') || teclas.has('ArrowLeft')) + tactil.la, g = escena.giro;
        const camina = listaVistas.reduce((k, v) => Math.min(k, v.paso?.() ?? 1), 1);
        if ((ad || la) && camina > 0) {
          const l = Math.hypot(ad, la), dx = (Math.sin(g) * ad + Math.cos(g) * la) / l, dz = (Math.cos(g) * ad - Math.sin(g) * la) / l, corre = (teclas.has('ShiftLeft') || teclas.has('ShiftRight') || tactil.corre) && foto.yo!.aguante > 3, golpea = t < golpeHasta, v = (corre ? VEL_CORRER : VEL_CAMINAR) * (golpea ? 0.35 : 1) * camina;
          ciudad.mover(yo, dx * v * dt, dz * v * dt); if (!golpea) yo.r = Math.atan2(dx, dz); anim = corre ? 'correr' : 'caminar'; if ((pisada -= dt) < 0) { pisada = corre ? 0.31 : 0.52; sonido.pisada(corre, adentro ? 'madera' : ciudad.en(yo.x, yo.z) & VERDE && !(ciudad.en(yo.x, yo.z) & CALLE) ? 'tierra' : 'duro'); }
        }
        if ((raton.abajo || golpePedido > t || teclas.has('Space') || tactil.golpea) && t > golpeHasta + 0.12 && !ocupadas() && (!foto.yo!.saqueo || tactil.golpea)) { const conRaton = raton.abajo || golpePedido > t, tiro = listaVistas.map((v) => v.tiro?.()).find(Boolean); golpePedido = 0; if (tactil.golpea) yo.r = tactil.golpear(yo, escena.giro, [...horda.vivos.values()].filter((z) => !z.muerto && z.malla.isEnabled()), tiro?.alcance) ?? yo.r; else if (conRaton) yo.r = apuntar(); golpeHasta = t + (tiro?.pausa ?? 0.6); partida.orden({ o: 'golpe', r: yo.r }); if (!tiro && foto.yo!.aguante > 9) { p.golpe(); sonido.swing(); } }
        // se mira hacia donde está el mouse (así se puede vigilar la espalda); corriendo, hacia donde se corre
        if (tactil.activo) { if (tactil.mira !== null && anim !== 'correr' && t > golpeHasta) yo.r = escena.giro + tactil.mira; }
        else if (raton.movido && anim !== 'correr' && t > golpeHasta) yo.r = apuntar();
      }
      yo.anim = anim; partida.mover(yo.x, yo.z, yo.r, anim, yo.luz);
      if (p) { p.x = p.mx = yo.x; p.z = p.mz = yo.z; p.mr = yo.r; p.anim = foto.yo?.saqueo || foto.yo?.tarea ? 'saquear' : manejo.id >= 0 ? 'quieto' : anim; p.nodo.setEnabled(manejo.id < 0 && vistaAutos.va < 0); }
      manejo.va = vistaAutos.va; manejo.pasajeros = vistaAutos.pasajeros; vistaAutos.cerca = manejo.cerca;
      manejo.mirar(yo, foto, jugando(), vol);
      // lo saqueable más cerca
      cercano = null; let dm = 2.2; const vacios = foto.vacios; if (jugando() && manejo.id < 0 && manejo.va < 0) { for (const b of foto.bolsos) { const d = Math.hypot(b.x - yo.x, b.z - yo.z); if (d < dm) { dm = d; cercano = { id: b.id, tipo: b.c ? 'cuerpo' : 'bolso' }; } } for (const s of ciudad.saqueables) { const d = Math.hypot(s.x - yo.x, s.z - yo.z); if (d < dm && !vacios.includes(s.id)) { dm = d; cercano = s; } } }
      // lo que está del otro lado de una pared no se alcanza; si la puerta está más cerca que lo demás, la tecla es para la puerta
      if (cercano) { const q = foto.bolsos.find((b) => b.id === cercano!.id) ?? ciudad.saqueables[cercano.id]; if (!ciudad.alcanza(yo.x, yo.z, q.x, q.z)) { cercano = null; dm = 2.2; } }
      puerta = jugando() && manejo.id < 0 && manejo.va < 0 && !foto.yo?.saqueo ? ciudad.puertaAMano(yo.x, yo.z, 1.9) : null;
      const enAuto = manejo.id >= 0 || manejo.va >= 0, puedo = jugando() && !foto.yo?.saqueo && !foto.yo?.abierto && !(foto.yo && foto.yo.agonia >= 0), hay: Accion[] = [];
      if (puedo && puerta) {
        const { id, x, z } = puerta, cerrada = ciudad.estadoPuerta(id) === CERRADA, tapiada = foto.tapias.some(([k]) => k === id);
        hay.push({ id: `puerta ${id}`, texto: tapiada ? 'Sacar las tablas' : `${cerrada ? 'Abrir' : 'Cerrar'} la puerta`, icono: 'puerta', d: Math.hypot(x - yo.x, z - yo.z), hacer: () => partida?.orden({ o: 'puerta', id }) });
      }
      if (puedo && cercano && !ocupadas()) {
        const { id, tipo } = cercano;
        hay.push({ id: `revisar ${id}`, texto: `${(foto.extra.vida as FotoVida | undefined)?.q.includes(id) ? 'Seguir revisando' : 'Revisar'}: ${BOTIN[tipo].nombre}`, icono: 'mano', d: dm, hacer: () => { todoDe = -1; partida?.orden({ o: 'saquear', id }); sonido.revisar(); } });
      }
      if (puedo) for (const v of enAuto ? [vistaAutos] : listaVistas) hay.push(...(v.acciones?.() ?? []).filter((a) => !ocupadas() || CON_UN_CUERPO.test(a.id)));
      acciones.actualizar(hay, !puedo);
      const a = $('accion'), sq = foto.yo?.saqueo, principal = acciones.principal;
      a.hidden = !!foto.yo?.abierto || !(sq || principal);
      if (!a.hidden) {
        const dice = sq ? '' : principal!.texto, tecla = sq ? 'Revisando…' : tactil.activo ? principal!.icono : 'E';
        if (a.dataset.f !== tecla + dice) {
          a.dataset.f = tecla + dice;
          const b = document.createElement('b');
          b.innerHTML = icono(tecla) || tecla;
          a.replaceChildren(b, sq ? document.createElement('u') : `  ${dice}`);
        }
        const u = a.querySelector('u');
        if (u && sq) u.style.width = `${Math.max(0, 1 - sq.falta / (sq.total ?? 1.6)) * 100}%`;
      }
      // no se ven los zombis que quedan detrás de un edificio ni a la espalda (los caídos sí: no se mueven)
      const caido = !!gente.vivos.get(partida.yo)?.muerto, ciego = (x: number, z: number) => !caido && !enVision(yo.x, yo.z, vision.mira, x, z);
      campo.mirar(yo.x, yo.z); ponerCampo(campo.rayos);
      const ojo = dondeSeVe(partida.yo, yo.x, yo.z), nivel = enDibujo(yo.x, yo.z); vision.x = nivel.x; vision.z = nivel.z; vision.piso = nivel.y; vision.mira += Math.atan2(Math.sin(yo.r - vision.mira), Math.cos(yo.r - vision.mira)) * Math.min(1, dt * 14); vision.activa = caido ? 0 : entrada.vision; vision.linterna = yo.luz ? 1 : 0; vision.adentro = adentro ? 1 : 0;
      conteo++; for (const z of horda.vivos.values()) { z.visto = Math.hypot(z.x - yo.x, z.z - yo.z) < 62 && campo.ve(z.x, z.z); z.malla.setEnabled(z.visto && (z.muerto || !ciego(z.x, z.z))); }
      for (const [id, q] of gente.vivos) { if (id === partida.yo) continue; const oculto = !q.muerto && (ciego(q.x, q.z) || (!caido && !campo.ve(q.x, q.z))); q.nodo.setEnabled(!oculto && !foto.jugadores.some((j) => j.id === id && j.auto >= 0) && !vistaAutos.pasajeros.has(id)); etiquetas.get(id)?.classList.toggle('atras', oculto); }
      sonido.caido = caido; sonido.riesgo = peligro(foto.zombis, yo.x, yo.z);
      if (!entro) {
        entro = true;
        const mira = entrada.empezar(yo.x, aTierra(yo.z), foto.dia, foto.hora);
        if (mira !== null) { yo.r = mira; raton.movido = false; sonido.llegada(); if (partida instanceof PartidaLocal) partida.mundo.jugadores.get(partida.yo)!.gracia = 8; }
      }
      entrada.avanzar(dt, sonido.riesgo);
      const herida = Math.max(dolor * 0.7, foto.yo ? Math.max(0, (30 - foto.yo.vida) / 45) : 0), k = clima(foto.dia, foto.hora), n = escena.ponerHora(foto.hora, herida, k); sonido.cielo(n, k, dt); if (lluvia.poner(k, dt, adentro)) sonido.trueno(); sonido.arrastre(horda.vivos.values(), yo.x, yo.z, escena.giro, dt, metros); sonido.quejas(horda.vivos.values(), yo.x, yo.z, escena.giro, dt, metros); vision.noche = n; escena.seguir(ojo.x + entrada.dx, ojo.z + entrada.dz, dt, 1, ojo.y); adentro = !!ciudad3d.interiores.animar(dt, yo);
      // linternas: la propia y las dos más cercanas
      const conLuz = foto.jugadores.filter((j) => (j.id === partida!.yo ? yo.luz : j.l) && !j.muerto).sort((q, w) => Math.hypot(q.x - yo.x, q.z - yo.z) - Math.hypot(w.x - yo.x, w.z - yo.z)); escena.linternasPara(partida.codigo || partida.servidor ? 3 : 1); escena.linternas.forEach((l, i) => { const j = conLuz[i], q = j && gente.vivos.get(j.id); l.intensity = q ? 9 + 26 * n : 0; if (q) { const r = j.id === partida!.yo ? yo.r : q.mr; const lejos = j.auto >= 0 ? 2.4 : 0.35, d = dondeSeVe(j.id, q.x, q.z); l.position.set(d.x + Math.sin(r) * lejos, d.y + (j.auto >= 0 ? 0.9 : 1.5), d.z + Math.cos(r) * lejos); l.direction.set(Math.sin(r), -0.2, Math.cos(r)); } });
      const boton = $('linterna'), dice = yo.luz ? 'Linterna prendida' : 'Linterna apagada'; if (boton.ariaLabel !== dice) { boton.ariaLabel = boton.title = dice; boton.classList.toggle('prendida', yo.luz); }
      if (conteo % 4 === 0) hud.actualizar(foto, partida.yo, yo.x, aTierra(yo.z), escena.giro, yo.r);
      for (const v of listaVistas) v.cuadro?.(dt);
      manejo.tablero(foto); taller.actualizar(foto, manejo.id >= 0 ? manejo.id : manejo.cerca, manejo.id >= 0, yo); nombres();
    } else if (!partida) { vision.activa = 0; ciudad3d.interiores.animar(dt, null); const a = 0.5 + t * 0.03; escena.giro = escena.giroMeta = a; sonido.cielo(escena.ponerHora(18.7, 0), null, dt); lluvia.poner(null, dt); escena.distancia = escena.distanciaMeta = 46; escena.seguir(estatua.x - Math.cos(a) * 10, estatua.z + Math.sin(a) * 10, dt, 8); }
    autos.animar(dt); gente.animar(dt); horda.animar(dt); sangre.animar(dt); ciudad3d.animar(t); escena.escena.render(); if (partida) escena.cuidarFluidez(dt);
  };
  const marca = document.createElement('div'); marca.className = 'marca'; const mia = document.createElement('div'); mia.className = 'marca mia'; mia.textContent = '▼ Tu marca'; mia.hidden = true; $('nombres').append(marca, mia);
  function nombres() {
    const m = escena.escena.getTransformMatrix(), w = innerWidth, h = innerHeight, v = new Viewport(0, 0, w, h), donde = (x: number, y: number, z: number) => Vector3.Project(new Vector3(x, y + enDibujo(x, z).y, aTierra(z)), Matrix.IdentityReadOnly, m, v), poner = (e: HTMLElement, q: Vector3) => { const f = q.z > 0 && q.z < 1 && q.x > -50 && q.x < w + 50 && q.y > 0 && q.y < h; e.hidden = !f; if (f) e.style.transform = `translate(${q.x.toFixed(1)}px,${q.y.toFixed(1)}px) translate(-50%,-100%)`; };
    for (const [id, e] of etiquetas) { const p = gente.vivos.get(id); if (p) { const q = dondeSeVe(id, p.x, p.z); poner(e, donde(q.x, q.y + 2.15, q.z)); } }
    golpes.animar(escena.motor.getDeltaTime() / 1000, escena.giro, yo, horda.vivos, donde);
    const d = foto && hud.destino(foto.misiones), l = d ? lejania(d, yo) : 999; if (d && l < 45) { marca.textContent = `▼ ${d.nombre}`; poner(marca, donde(d.x, 2.6, d.z)); } else marca.hidden = true;
    const p = hud.marca, lp = p ? lejania(p, yo) : 999; if (p && lp < 60) poner(mia, donde(p.x, 2.2, p.z)); else mia.hidden = true;
  }
  // todo armado: se estrena detrás de la pantalla de carga y recién ahí se muestra el menú
  void (async () => {
    await carga.etapa('Encendiendo las luces', 1);
    try {
      await lluvia.conectar(escena.escena);
      const { medir, terminar } = await estrenar({ escena, ciudad, ciudad3d, horda, gente }, (f) => carga.va(f));
      if (graficos.falta) graficos.medir(medir());
      terminar();
    } catch (e) { console.error(e); }   // si el estreno falla, igual se puede jugar
    escena.motor.runRenderLoop(cuadro);
    ocupado(false);
    carga.listo();
    if (import.meta.env.DEV) Object.assign(window, { juego: { manejo, autos, escena, horda, gente, yo, ciudad, lugares, sangre, partida: () => partida, foto: () => foto, hud, graficos, sonido, acciones, vistas } });
  })();
}).catch((e) => { console.error(e); carga.fallo('No se pudo cargar el juego. Si sigue igual, probá con Chrome actualizado.'); });
