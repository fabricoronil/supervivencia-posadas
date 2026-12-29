/**
 * Cuántos zombis hay en cada parte de Posadas, según cuánta gente vive (Censo 2022) y cuánta pasa (estimado): los números
 * vienen de `gente.json`, que arma `herramientas/armar-gente.py`. No son infinitos: si se limpia una zona queda más
 * tranquila, y se vuelve a llenar de a poco con los de al lado.
 */
import { entre } from '../azar';
import { CALLE, DENTRO, LLEGA } from '../ciudad';
import gente from '../gente.json';
import { alcanceDelRuido } from '../ruidos';
import { oscuridad, type Jugador, type Mundo, type Zombi } from '../mundo';
import type { Sistema } from './index';

const { x0, z0, lado, ancho, alto, vive, pasa } = gente;
const POR_VECINO = 0.045, POR_PASANTE = 0.08, LLENA = 12;   // zombis por persona, y los que entran como mucho en una zona
const CONCURRIDO = 60;                                     // donde pasa más gente que esto se amontonan; donde pasa menos, casi ni quedan
export const TOPE = 90;                                     // vivos a la vez, entre todos: más no aguanta un celular
const TOPE_CERCA = 40;                                      // alrededor de cada jugador
const NACE = 32, NO_SE_DIBUJA = 63, HASTA = 78;             // metros: nunca más cerca que NACE, y a la vista recién donde no se dibuja
const OLVIDA = 95;
const FUERTE = 50, VIENEN_DE = 5, CADA = 5;                 // un ruido de más de FUERTE metros trae gente de hasta 5 zonas de distancia, cada tantos segundos
const MUDANZA = 0.0004, LLEGAN = 0.00006;                   // por segundo: de las zonas de al lado, y de afuera del mapa

export const zonaDe = (x: number, z: number) => {
  const i = Math.floor((x - x0) / lado), j = Math.floor((z - z0) / lado);
  return i < 0 || j < 0 || i >= ancho || j >= alto ? -1 : j * ancho + i;
};
const revuelto = (n: number, m: number) => { const s = Math.sin(n * 127.1 + m * 311.7) * 43758.5453; return s - Math.floor(s); };
/** Los que se esperan en una zona sin limpiar: de día donde se trabaja y se compra, de noche donde se vive. */
export function esperados(zona: number, hora: number) {
  if (zona < 0) return 0;
  const n = oscuridad(hora);
  return Math.min(LLENA, vive[zona] * POR_VECINO * (0.6 + 0.9 * n) + pasa[zona] * Math.sqrt(pasa[zona] / CONCURRIDO) * POR_PASANTE * (1 - 0.4 * n));
}

export class Poblacion implements Sistema {
  /** Qué parte queda de cada zona: 1 entera, 0 limpia. */
  readonly quedan = new Float32Array(ancho * alto).fill(1);
  private medio = Float32Array.from(vive, (_, k) => Math.max(0.5, (esperados(k, 12) + esperados(k, 0)) / 2));
  private espera = 0;
  private mudanza = 0;
  /** Un ruido muy fuerte (alarma, tiro, la radio) que todavía no trajo a nadie. */
  private llamado: { x: number; z: number } | null = null;
  private descanso = 0;
  /** Cuánto ruido viene haciendo cada jugador: metros a los que se oye. */
  private oido = new Map<string, { r: number; falta: number }>();
  constructor(private m: Mundo) {}

  sono(j: Jugador, radio: number) {
    const o = this.oido.get(j.id);
    if (!o || radio >= o.r || o.falta < 0.3) this.oido.set(j.id, { r: radio, falta: 1.1 });
  }
  /** Cualquier ruido del mundo pasa por acá: los muy fuertes hacen venir a los de las cuadras de al lado. */
  oyeron(x: number, z: number, radio: number) { if (radio >= FUERTE && this.descanso <= 0) this.llamado = { x, z }; }
  seVa(j: Jugador) { this.oido.delete(j.id); }
  foto(j?: Jugador) { return j ? Math.round((this.oido.get(j.id)?.r ?? 0) * alcanceDelRuido(this.m.dia, this.m.hora)) : 0; }
  paso(dt: number) {
    this.descanso -= dt;
    for (const [id, o] of this.oido) if ((o.falta -= dt) <= 0) this.oido.delete(id);
    if ((this.mudanza += dt) > 5) { this.mudarse(this.mudanza); this.mudanza = 0; }
  }
  /** Los de las zonas llenas se van corriendo hacia las vacías: lo que gana una lo pierde la otra. */
  private mudarse(dt: number) {
    const q = this.quedan, antes = q.slice();
    for (let k = 0; k < q.length; k++) for (const v of [k % ancho < ancho - 1 ? k + 1 : -1, k + ancho]) {
      if (v < 0 || v >= q.length || antes[k] === antes[v]) continue;
      const van = (antes[k] - antes[v]) * Math.min(this.medio[k], this.medio[v]) * MUDANZA * dt;
      q[k] -= van / this.medio[k];
      q[v] += van / this.medio[v];
    }
    for (let k = 0; k < q.length; k++) q[k] = Math.max(0, Math.min(1, q[k] + LLEGAN * dt));
  }
  /** Uno menos en su zona. Los que ya estaban en una casa no cuentan. */
  muere(z: Zombi) {
    const k = z.calle ? zonaDe(z.x, z.z) : -1;
    if (k >= 0) this.quedan[k] = Math.max(0, this.quedan[k] - 1 / Math.max(1, this.medio[k]));
  }
  /** Los que tiene que haber ahora en una zona. No es parejo: hay cuadras con de más y cuadras con de menos, y cambia cada día. */
  deberia(k: number) {
    const { dia, hora } = this.m;
    const calma = dia === 1 && hora < 17 && hora > 15 ? 0.6 : 1;   // un respiro para arrancar
    const n = esperados(k, hora) * this.quedan[k] * calma * (1 + Math.min(0.35, (dia - 1) * 0.07)) * (0.5 + revuelto(k, dia));
    return Math.floor(n + revuelto(k, dia + 0.5));
  }

  /** Mantiene zombis alrededor de cada jugador; los de lejos se guardan. */
  poblar(dt: number) {
    if ((this.espera -= dt) > 0) return;
    this.espera = 0.35;
    const m = this.m, vivos = [...m.jugadores.values()].filter((j) => !j.muerto);
    if (!vivos.length) return;
    m.sistemas.vida.poblar(vivos);   // los de adentro de las casas
    for (let i = m.zombis.length - 1; i >= 0; i--) { const z = m.zombis[i]; if (vivos.every((j) => Math.hypot(j.x - z.x, j.z - z.z) > OLVIDA)) m.sacarZombi(i); }
    m.sistemas.autos.poblar(vivos);  // y los dueños de los autos
    // los de adentro también ocupan lugar: si entre todos se pasan, se van los de la calle que nadie está viendo
    let sobran = m.zombis.filter((z) => z.estado !== 'muerto').length - TOPE;
    for (let i = m.zombis.length - 1; i >= 0 && sobran > 0; i--) {
      const z = m.zombis[i];
      if (!z.calle || z.blanco || z.estado === 'muerto' || vivos.some((j) => Math.hypot(j.x - z.x, j.z - z.z) < NO_SE_DIBUJA && m.ciudad.seVe(j.x, j.z, z.x, z.z))) continue;
      m.sacarZombi(i);
      sobran--;
    }
    const hay = new Map<number, number>(), andan = m.zombis.filter((z) => z.estado !== 'muerto');
    for (const z of andan) if (!(m.ciudad.en(z.x, z.z) & DENTRO)) { const k = zonaDe(z.x, z.z); hay.set(k, (hay.get(k) ?? 0) + 1); }
    let lugar = TOPE - andan.length;
    if (this.llamado) lugar -= this.traer(this.llamado, Math.min(lugar, 1 + Math.floor(m.r() * 3)), vivos);
    this.llamado = null;
    for (const j of vivos) {
      const cerca = andan.filter((z) => Math.hypot(z.x - j.x, z.z - j.z) < 70).length;
      if (lugar <= 0 || cerca >= TOPE_CERCA) continue;
      const faltan: [zona: number, cuantos: number][] = [];
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
        const k = zonaDe(j.x + a * lado, j.z + b * lado), n = k < 0 ? 0 : this.deberia(k) - (hay.get(k) ?? 0);
        if (n > 0) faltan.push([k, n]);
      }
      if (!faltan.length) continue;
      const [k, n] = faltan[Math.floor(m.r() * faltan.length)];
      // solos o de a varios
      const nacen = this.nacer(k, Math.min(n, lugar, TOPE_CERCA - cerca, m.r() < 0.45 ? 1 : 2 + Math.floor(m.r() * 4)), vivos);
      hay.set(k, (hay.get(k) ?? 0) + nacen);
      lugar -= nacen;
    }
  }
  /** Salen de la zona con más zombis de por ahí, que queda con menos, y vienen caminando para el lado del ruido. */
  private traer(a: { x: number; z: number }, cuantos: number, vivos: Jugador[]) {
    this.descanso = CADA;
    let k = -1, mas = 1;
    for (let i = -VIENEN_DE; i <= VIENEN_DE; i++) for (let j = -VIENEN_DE; j <= VIENEN_DE; j++) {
      const q = zonaDe(a.x + i * lado, a.z + j * lado), n = q < 0 ? 0 : (this.quedan[q] * this.medio[q]) / (1 + Math.hypot(i, j) / 3);
      if (n > mas) { mas = n; k = q; }
    }
    if (k < 0 || cuantos <= 0) return 0;
    const { m } = this, dx = x0 + ((k % ancho) + 0.5) * lado - a.x, dz = z0 + (Math.floor(k / ancho) + 0.5) * lado - a.z, rumbo = Math.atan2(dx, dz);
    for (let t = 0; t < 30; t++) {
      // del lado de donde vienen; si por ahí no hay lugar, cada vez más de costado
      const g = rumbo + (m.r() - 0.5) * (0.6 + t * 0.12), d = entre(m.r, 40, 75), x = a.x + Math.sin(g) * d, z = a.z + Math.cos(g) * d;
      if (!this.sirve(x, z, vivos)) continue;
      let n = 0;
      for (let i = 0; i < cuantos * 4 && n < cuantos; i++) {
        const px = x + (i ? entre(m.r, -3, 3) : 0), pz = z + (i ? entre(m.r, -3, 3) : 0);
        if (!this.sirve(px, pz, vivos)) continue;
        const q = m.crearZombi(px, pz, oscuridad(m.hora)), va = { x: a.x + entre(m.r, -4, 4), z: a.z + entre(m.r, -4, 4) };
        q.vel = Math.max(q.vel, entre(m.r, 1.5, 2));
        q.destino = va;
        q.oye = { ...va, fuerza: 1, mira: 0 };
        n++;
      }
      this.quedan[k] = Math.max(0, this.quedan[k] - n / this.medio[k]);
      return n;
    }
    return 0;
  }
  /** Donde puede aparecer uno: en la calle, lejos y sin que nadie lo vea. */
  private sirve(x: number, z: number, vivos: Jugador[]) {
    const c = this.m.ciudad, q = c.en(x, z);
    return !!(q & LLEGA) && !(q & DENTRO) && c.entra(x, z)
      && vivos.every((j) => { const d = Math.hypot(j.x - x, j.z - z); return d > NACE && (d > NO_SE_DIBUJA || !c.seVe(j.x, j.z, x, z)); });
  }
  private nacer(k: number, cuantos: number, vivos: Jugador[]) {
    const { m } = this, c = m.ciudad, osc = oscuridad(m.hora);
    for (let i = 0; i < 6; i++) {
      const x = x0 + ((k % ancho) + m.r()) * lado, z = z0 + (Math.floor(k / ancho) + m.r()) * lado;
      if (!this.sirve(x, z, vivos) || (!(c.en(x, z) & CALLE) && m.r() < 0.4) || vivos.every((j) => Math.hypot(j.x - x, j.z - z) > HASTA)) continue;
      m.crearZombi(x, z, osc).calle = true;
      let n = 1;
      for (let t = 0; n < cuantos && t < cuantos * 4; t++) {
        const a = m.r() * 6.28, d = entre(m.r, 1.2, 4.5), px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
        if (this.sirve(px, pz, vivos)) { m.crearZombi(px, pz, osc).calle = true; n++; }
      }
      return n;
    }
    return 0;
  }

  guardar() { return Array.from(this.quedan, (q, k) => [k, Math.round(q * 100)]).filter(([, q]) => q < 100); }
  restaurar(g: unknown) {
    if (!Array.isArray(g)) return;
    for (const p of g) if (Array.isArray(p) && Number.isInteger(p[0]) && p[0] >= 0 && p[0] < this.quedan.length && Number.isFinite(p[1])) this.quedan[p[0]] = Math.max(0, Math.min(1, p[1] / 100));
  }
}
