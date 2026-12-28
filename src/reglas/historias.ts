/**
 * Qué pasó en cada casa. Le toca siempre la misma historia (sale del número del edificio), así todas las pantallas ven
 * lo mismo sin mandar nada. Para sumar una, copiá un bloque: los zombis, las luces, el desorden, lo que se encuentra y
 * las notas salen de acá. No dibuja nada: eso está en dibujo/ciudad/desorden.ts.
 */
import { crearAzar, type Azar } from './azar';
import type { Interior, TipoMueble, Uso } from './interiores';
import type { IdObjeto } from './objetos';

/** [mueble, ancho, fondo, qué guarda] */
export type Agregado = [t: TipoMueble, w: number, f: number, guarda?: string];
export interface Historia {
  id: string;
  /** Cuántas casas la tienen, comparada con las demás. */
  peso: number;
  /** De cuántos a cuántos viven todavía ahí. */
  zombis: [number, number];
  /** Cuántos están tirados y se levantan al oírte (0 a 1). */
  tirados?: number;
  /** En qué cuartos están. Sin esto, en cualquiera. */
  donde?: Uso[];
  /** Cómo quedaron las luces, de 0 a 1: la parte de los cuartos que está prendida. */
  luces: number;
  /** De 0 (todo en su lugar) a 1 (un desastre). */
  desorden: number;
  manchas: number;
  puertas?: 'abiertas' | 'cerradas' | 'banio' | 'atrincherada';
  /** Lo que quedó arriba de las mesas. */
  mesa?: 'servida' | 'cumple' | 'mate' | 'libros' | 'botellas' | 'remedios' | 'vacia';
  /** Qué parte de lo que habría ya se lo llevaron (0 a 1). */
  saqueada?: number;
  /** Lo que se encuentra casi seguro, según dónde se busque. */
  hay?: Partial<Record<string, IdObjeto[]>>;
  suma?: Partial<Record<Uso, Agregado[]>>;
  saca?: TipoMueble[];
  /** Un cuarto cambia de uso. */
  cambia?: Uso;
  notas: [titulo: string, texto: string][];
}

export const HISTORIAS: Historia[] = [
  {
    id: 'familia', peso: 10, zombis: [3, 5], tirados: 0.3, donde: ['living', 'cocina', 'comedor', 'dormitorio', 'infantil', 'ambiente'], luces: 0.6, desorden: 0.5, manchas: 0.8, puertas: 'cerradas', mesa: 'servida', cambia: 'infantil',
    hay: { heladera: ['agua', 'huevos'], alacena: ['arroz', 'fideos'], juguetes: ['pilas'] },
    notas: [['En la heladera, con un imán', 'Negra: el Tomi volvió de la escuela con fiebre y lo mordió un compañerito. No es nada. Hoy no salgan. Traigo pan cuando vuelva.'], ['Atrás de una foto', 'Estamos los cinco juntos. Eso es lo que importa. Cerré con llave por si alguno se despierta raro.']],
  },
  {
    id: 'apuro', peso: 11, zombis: [0, 0], luces: 0.7, desorden: 0.6, manchas: 0, puertas: 'abiertas', mesa: 'servida',
    hay: { heladera: ['carne', 'gaseosa'], alacena: ['galletitas'], ropero: ['pantalon'] }, suma: { living: [['valijas', 0.9, 0.6, 'valija']], dormitorio: [['valijas', 0.9, 0.6, 'valija']] },
    notas: [['Un papel en la mesa', 'Nos fuimos a lo de la tía en Garupá. Si llegás, comé lo que quede: el guiso está recién hecho. APAGÁ LA HORNALLA.'], ['Escrito con apuro', 'Cruzamos a Encarnación si el puente sigue abierto. Dejamos la llave donde siempre. El gato no quiso venir.']],
  },
  {
    id: 'saqueada', peso: 11, zombis: [0, 1], luces: 0, desorden: 1, manchas: 0.3, puertas: 'abiertas', mesa: 'vacia', saqueada: 0.75,
    hay: { deposito: ['tabla'] },
    notas: [['Pintado en un cartón', 'YA NO HAY NADA. ENTRARON TRES VECES. SI SOS EL CUARTO, PASÁ Y BARRÉ.'], ['Abajo de un vidrio roto', 'Se llevaron hasta la yerba. La YERBA. Que sean zombis lo entiendo, pero esto no tiene perdón.']],
  },
  {
    id: 'atrincherada', peso: 8, zombis: [1, 2], tirados: 0.7, luces: 0.15, desorden: 0.6, manchas: 0.7, puertas: 'atrincherada', mesa: 'botellas',
    hay: { alacena: ['lata', 'lata', 'arroz'], deposito: ['tabla', 'clavos'], cajonera: ['vela'], valija: ['venda'] },
    notas: [['Un cuaderno, día 9', 'Clavé todo. Afuera golpean de noche y de día se callan. Me queda agua para dos días. Hoy golpearon desde adentro.'], ['Rayado en la pared y pasado a un papel', 'Regla 1: no prender la luz. Regla 2: no hacer ruido. Regla 3: no abrirle a nadie, aunque diga tu nombre.']],
  },
  {
    id: 'cumple', peso: 6, zombis: [2, 5], tirados: 0.2, donde: ['living', 'comedor', 'patio', 'ambiente'], luces: 0.8, desorden: 0.6, manchas: 0.6, mesa: 'cumple', cambia: 'comedor',
    hay: { heladera: ['gaseosa', 'gaseosa', 'chipa'], alacena: ['galletitas', 'vela'], juguetes: ['pilas'] }, suma: { living: [['radio', 0.5, 0.4]] },
    notas: [['Una tarjeta con globos', '¡Te invito a mi cumple! Cumplo 7. Va a haber pelotero y chipa so’o. Traé malla si hace calor.'], ['En una servilleta', 'Llegó el payaso. Está pálido y no habla. Los chicos no se ríen. ¿Quién lo contrató?']],
  },
  {
    id: 'abuela', peso: 9, zombis: [1, 1], tirados: 0.2, donde: ['living', 'dormitorio', 'cocina', 'ambiente'], luces: 0.4, desorden: 0.05, manchas: 0.1, mesa: 'mate',
    hay: { heladera: ['mandioca'], alacena: ['yerba', 'reviro', 'vela'], banio: ['pastillas', 'venda'], mesaluz: ['pastillas'] }, suma: { living: [['gauchito', 0.7, 0.4, 'altarcito'], ['sillon', 0.9, 0.9], ['radio', 0.5, 0.4]] },
    notas: [['Con letra prolija', 'Mijo: te dejé reviro en la alacena. No te pude esperar despierta. Abrigate, que a la noche refresca. Tu abuela.'], ['Atrás de una estampita', 'Gauchito, cuidame a los nietos. A mí ya me duele todo igual, así que no te hagas problema.']],
  },
  {
    id: 'estudiantes', peso: 8, zombis: [0, 2], tirados: 0.5, luces: 0.5, desorden: 0.8, manchas: 0.2, mesa: 'libros',
    hay: { heladera: ['gaseosa'], alacena: ['fideos', 'fideos', 'yerba'], cajonera: ['pilas'], ropero: ['mochilita'] }, suma: { living: [['colchon', 0.9, 1.9], ['guitarra', 0.5, 0.4], ['bici', 1.7, 0.5]], dormitorio: [['colchon', 0.9, 1.9]] }, saca: ['mesaluz'],
    notas: [['Pegado en la heladera', 'LISTA DE TAREAS. Lunes: platos (Lucho). Martes: platos (Lucho). Miércoles: ¿de quién son estos platos? LUCHO.'], ['Apunte de Anatomía II', 'Suspendieron el final por “causas de fuerza mayor”. Es la primera vez que rezo y me escuchan. Perdón a todos.']],
  },
  {
    id: 'taller', peso: 7, zombis: [0, 1], donde: ['taller', 'deposito', 'living'], luces: 0.4, desorden: 0.5, manchas: 0.1, mesa: 'mate', cambia: 'taller',
    hay: { taller: ['llave', 'destornillador'], deposito: ['repuestos', 'nafta'], heladera: ['gaseosa'] }, suma: { living: [['bici', 1.7, 0.5]] },
    notas: [['Factura sin cobrar', 'Cambio de aceite, bujías y “ruidito”. El ruidito era alguien en el baúl. No cobro extra, pero no vuelva.'], ['Cartel del taller', 'HOY NO SE FÍA. MAÑANA TAMPOCO. A LOS MORDIDOS, PAGO POR ADELANTADO.']],
  },
  {
    id: 'consultorio', peso: 6, zombis: [1, 3], donde: ['consultorio', 'living', 'banio'], luces: 0.5, desorden: 0.5, manchas: 0.8, mesa: 'remedios', cambia: 'consultorio',
    hay: { banio: ['alcohol', 'venda'], clinica: ['botiquin', 'pastillas'], cajonera: ['alcohol'] },
    notas: [['Ficha de un paciente', 'Fiebre alta, mordida en el antebrazo, mal humor. Receté reposo. Se levantó a las dos horas de haber muerto. Consultar.'], ['En el recetario', 'No doy más turnos. La sala de espera se está comiendo entre ella.']],
  },
  {
    id: 'encerrado', peso: 8, zombis: [1, 1], donde: ['banio'], luces: 0.3, desorden: 0.4, manchas: 0.5, puertas: 'banio',
    hay: { banio: ['botiquin'], ropero: ['campera'] },
    notas: [['Pasado por debajo de la puerta', 'Me mordieron. Me encerré yo sola, la llave está de este lado. No abras, por favor. Decile a mamá que fui valiente.'], ['Pegado en la puerta del baño', 'OCUPADO. En serio. Ocupado para siempre.']],
  },
  {
    id: 'alquiler', peso: 7, zombis: [0, 0], luces: 0, desorden: 0.05, manchas: 0, mesa: 'vacia', saqueada: 0.9, saca: ['sofa', 'tele', 'biblioteca', 'ropero', 'mesaluz', 'planta', 'cama', 'mesa', 'escritorio', 'cajas', 'alacena', 'sillon', 'archivo'],
    notas: [['Cartel inmobiliario', 'SE ALQUILA. Luminosa, tres ambientes, barrio tranquilo. Dos meses de depósito, garantía propietaria y ganas de vivir.'], ['Contrato sin firmar', 'Cláusula 9: el inquilino no podrá tener mascotas, ni ruidos molestos, ni muertos caminando. Consultar expensas.']],
  },
  {
    id: 'pescador', peso: 7, zombis: [0, 1], luces: 0.3, desorden: 0.3, manchas: 0.2, mesa: 'mate', cambia: 'deposito',
    hay: { deposito: ['machete', 'cuchillo'], heladera: ['carne', 'terere'], ropero: ['borcegos', 'sombrero'], valija: ['cuchillo', 'vela'] }, suma: { living: [['canias', 0.8, 0.4], ['valijas', 0.9, 0.6, 'valija']], deposito: [['canias', 0.8, 0.4]] },
    notas: [['Libreta de pesca', 'Dorado de 12 kilos en la boca del Garupá. El Ramón dice que era de 8. El Ramón ahora camina solo por la costa y sigue mintiendo.'], ['Atrás de un almanaque', 'Me voy al monte unos días. El que quiera comer, que aprenda. El que quiera robar, que sepa que vuelvo.']],
  },
  {
    id: 'bebe', peso: 6, zombis: [1, 2], donde: ['infantil', 'dormitorio', 'ambiente'], luces: 0.4, desorden: 0.3, manchas: 0.4, puertas: 'cerradas', mesa: 'mate', cambia: 'infantil',
    hay: { heladera: ['agua'], banio: ['alcohol', 'trapo'], juguetes: ['trapo'] }, suma: { dormitorio: [['cuna', 1.2, 0.7]] },
    notas: [['Tarjeta celeste', 'Pesó tres kilos doscientos. Se llama Benicio. Lo sacó mi hermana por el patio, dormido, envuelto en la frazada del Mickey. Está bien. Está BIEN.'], ['Lista en la mesita', 'Pañales, leche, chupete (se perdió otro), silencio, silencio, silencio.']],
  },
  {
    id: 'asado', peso: 6, zombis: [0, 3], donde: ['patio', 'cocina', 'comedor', 'living'], luces: 0.5, desorden: 0.4, manchas: 0.4, mesa: 'botellas', cambia: 'patio',
    hay: { parrilla: ['carne', 'carne'], heladera: ['carne', 'gaseosa'], alacena: ['cuchillo', 'chipa'] },
    notas: [['Grupo del domingo, impreso', 'Beto lleva el carbón. Cacho, la carne. Nadie invite al cuñado. (El cuñado vino igual, todo mordido, y pidió achuras.)'], ['Marcado con carbón', 'Aplauso para el asador. No quedó nadie para aplaudir, así que me aplaudo solo.']],
  },
  {
    id: 'militante', peso: 5, zombis: [0, 1], luces: 0.3, desorden: 0.2, manchas: 0, puertas: 'cerradas', mesa: 'libros', cambia: 'deposito',
    hay: { deposito: ['lata', 'lata', 'agua'], alacena: ['arroz', 'fideos', 'lata'], cajonera: ['vela', 'vela', 'radio'], ropero: ['mochilon'] }, suma: { deposito: [['estante', 1.7, 0.5, 'deposito']] },
    notas: [['El que ya sabía', 'Veinte años juntando latas y mi señora se reía. ¿Quién se ríe ahora, Marta? (Marta, si leés esto, volvé. Te guardé duraznos.)'], ['Plan de emergencia, hoja 1 de 40', 'Paso 1: no entrar en pánico. Paso 2: revisar el paso 1. Paso 3: tereré.']],
  },
  {
    id: 'normal', peso: 14, zombis: [0, 1], tirados: 0.3, luces: 0.35, desorden: 0.2, manchas: 0.1, mesa: 'mate',
    hay: { heladera: ['agua'], alacena: ['yerba'] },
    notas: [['Lista de compras', 'Harina, grasa, yerba (la buena, no la de palo), jabón, pilas para el control. Ver si sigue abierto el chino.'], ['Boleta de la luz', 'Vence el 15. Si no paga, le cortamos el servicio. Atentamente. (Alguien escribió abajo: “Que vengan”.)']],
  },
];

const guardadas = new Map<number, Historia>();
const TOTAL = HISTORIAS.reduce((s, h) => s + h.peso, 0);
export const azarDe = (c: { edificio: number }, para: number): Azar => crearAzar(c.edificio * 7919 + para * 104729 + 17);
/** Los pisos de una misma casa comparten la historia. */
export function historiaDe(edificio: number): Historia {
  let h = guardadas.get(edificio);
  if (!h) {
    let n = azarDe({ edificio }, 1)() * TOTAL;
    h = HISTORIAS.find((q) => (n -= q.peso) < 0) ?? HISTORIAS[HISTORIAS.length - 1];
    guardadas.set(edificio, h);
  }
  return h;
}
/** Solo las casas de familia tienen historia. */
export const historiaEn = (c: Interior): Historia | null => (c.clase === 'casa' ? historiaDe(c.edificio) : null);
export function notaDe(c: Interior): [titulo: string, texto: string] | null {
  const h = historiaEn(c);
  return h && h.notas[Math.floor(azarDe(c, 2)() * h.notas.length)];
}
/** Qué cuartos empiezan con la luz prendida, un bit por cuarto. En los comercios, de vez en cuando quedó alguna. */
export function lucesDe(c: Interior): number {
  const h = historiaEn(c), r = azarDe(c, 3);
  let m = 0;
  if (r() < (h ? h.luces * 1.1 : 0.3)) c.cuartos.forEach((_, i) => { if (r() < (h ? 0.35 + h.luces * 0.6 : 0.6)) m |= 1 << i; });
  return m;
}
/** Cuántos zombis hay en cada piso. */
export function habitantesDe(c: Interior, hermanas = 1): number {
  const h = historiaEn(c);
  if (!h) return 0;
  const n = h.zombis[0] + Math.floor(azarDe(c, 4)() * (h.zombis[1] - h.zombis[0] + 1));
  return hermanas > 1 ? Math.ceil(n / hermanas) : n;
}
