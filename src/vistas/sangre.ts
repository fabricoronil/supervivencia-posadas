import type { Accion } from '../pantallas/acciones';
import { DENTRO } from '../reglas/ciudad';
import { cuantas } from '../reglas/objetos';
import { A_MANO, type FotoSangre } from '../reglas/sistemas/sangre';
import type { Contexto, SucesoDeSistema, Vista } from './index';

/** La sangre que queda en el piso: gotas, charcos y limpiarla. */
export class VistaSangre implements Vista {
  private que: FotoSangre = { manchas: [] };
  private primera = true;
  constructor(private c: Contexto) {}

  recibir(mio: unknown) {
    const q = mio as FotoSangre | undefined;
    if (!q || q === this.que) return;
    this.que = q;
    // las que ya estaban al llegar aparecen hechas; las nuevas se agrandan solas
    this.c.sangre.quedan(q.manchas, this.primera);
    this.primera = false;
  }
  suceso(s: SucesoDeSistema) {
    if (s.que !== 'limpia') return;
    this.c.sangre.limpiar(s.x, s.z, s.v ?? 2);
    this.c.sonido.dolencias.trapeada(this.c.vol(s.x, s.z));
  }
  acciones(): Accion[] {
    const { yo, ciudad, foto } = this.c, m = foto?.yo?.mochila ?? [];
    if (foto?.yo?.tarea) return [];
    const puede = (cuantas(m, 'trapo') || cuantas(m, 'lampazo')) && (cuantas(m, 'agua') || cuantas(m, 'lavandina'));
    if (!puede && !(ciudad.en(yo.x, yo.z) & DENTRO)) return [];
    if (!this.que.manchas.some(([, x, z]) => Math.hypot(x - yo.x, z - yo.z) < A_MANO && ciudad.seVe(yo.x, yo.z, x, z))) return [];
    return [{ id: 'limpiar sangre', texto: puede ? 'Limpiar la sangre' : 'Limpiar la sangre (falta trapo y agua)', icono: 'limpiar', d: 3, aparte: true, hacer: () => this.c.hacer('sangre', 'limpiar') }];
  }
  terminar() { this.que = { manchas: [] }; this.primera = true; this.c.sangre.quedan([], true); }
}
