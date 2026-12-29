/** Las escaleras: el cartel para subir o bajar, y el personaje yendo escalón por escalón. */
import { avanzarTrepadas, dejarDeTrepar, losQueTrepan, nadieTrepa, trepa, trepar } from '../dibujo/escalera';
import type { Accion } from '../pantallas/acciones';
import { esArriba } from '../reglas/altura';
import { TARDA_ZOMBI } from '../reglas/sistemas/pisos';
import type { Contexto, SucesoDeSistema, Vista } from './index';

const ESCALON = 0.27;   // segundos entre paso y paso

export class VistaPisos implements Vista {
  /** Segundos que todavía no puede caminar: está en la escalera. */
  private quieto = 0;
  private escalon = 0;
  constructor(private c: Contexto) {}

  suceso(s: SucesoDeSistema) {
    const { ciudad, gente, horda, partida, yo } = this.c;
    if (s.que === 'corta') {
      dejarDeTrepar(s.quien!);
      if (s.quien === partida?.yo) this.quieto = 0;
      return;
    }
    if (s.que === 'zcorta') { dejarDeTrepar(s.id!); return; }
    if (s.que === 'zsube' || s.que === 'zbaja') {
      const z = horda.vivos.get(s.id!), e = ciudad.escaleras[s.v!];
      if (z && e) trepar(s.id!, e, s.que === 'zsube', TARDA_ZOMBI, z);
      return;
    }
    const e = ciudad.escaleras[s.id!], mio = s.quien === partida?.yo, p = mio ? yo : gente.vivos.get(s.quien!);
    if (!e || !p) return;
    trepar(s.quien!, e, s.que === 'subir', s.v!, p);
    if (mio) this.quieto = s.v! + 0.15;
  }

  cuadro(dt: number) {
    this.quieto = Math.max(0, this.quieto - dt);
    avanzarTrepadas(dt);
    for (const quien of losQueTrepan()) {
      const p = typeof quien === 'string' ? this.c.gente.vivos.get(quien) : undefined;
      if (!p || p.muerto) continue;
      p.anim = 'caminar';
      p.mr = trepa(quien)!.r;
    }
    if (trepa(this.c.partida?.yo ?? '') && (this.escalon -= dt) < 0) {
      this.escalon = ESCALON;
      this.c.sonido.pisada(false, 'madera');
    }
  }

  acciones(): Accion[] {
    const { ciudad, yo } = this.c, e = this.quieto ? null : ciudad.escaleraCerca(yo.x, yo.z, 1.8);
    if (!e) return [];
    const arriba = esArriba(yo.z), p = arriba ? e.cima : e.pie;
    if (!ciudad.seVe(yo.x, yo.z, p.x, p.z)) return [];
    return [{
      id: `escalera ${e.id}`,
      texto: arriba ? 'Bajar la escalera' : 'Subir la escalera',
      icono: arriba ? 'baja' : 'sube',
      d: Math.hypot(p.x - yo.x, p.z - yo.z),
      hacer: () => {
        this.quieto = 0.5;   // hasta que conteste el anfitrión: si se sigue caminando, no sube
        this.c.hacer('pisos', arriba ? 'bajar' : 'subir', e.id);
      },
    }];
  }
  paso() { return this.quieto > 0 ? 0 : 1; }
  terminar() { this.quieto = 0; nadieTrepa(); }
}
