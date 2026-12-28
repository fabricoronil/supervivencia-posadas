/** El dibujo de fondo de los mapas: Posadas vista desde arriba, con techos, sombras, árboles y río. Se pinta una sola vez. */
import { CHAPAS, TEJA, TERRAZA } from '../dibujo/ciudad/ajustes';
import type { Ciudad } from '../reglas/ciudad';

const SUELO = { asfalto: '#6f6e6d', hormigon: '#8b8880', adoquin: '#94796a', tierra: '#a5603d' };
const LOSAS = ['#bdb8ab', '#a9a79f', '#cbc5b6', '#9c9a95', '#b5ab99'];
const TEJAS = ['#a4573a', '#96492f', '#b0674a'];
const PEATONAL = new Set(['footway', 'steps', 'path', 'pedestrian', 'cycleway']);
const ALTO_DE_SOMBRA = 0.38;   // metros de sombra por cada metro de alto

const tono = (hex: string, k: number) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${[n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(Math.min(255, v * k))).join(',')})`;
};
const deRGB = (c: readonly number[]) => `#${c.map((v) => Math.round(v * 215).toString(16).padStart(2, '0')).join('')}`;
/** Un número entre 0 y 1 que sale siempre igual para lo mismo. */
const suerte = (n: number) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };

export function pintarCiudad(ciudad: Ciudad, ancho: number): HTMLCanvasElement {
  const m = ciudad.mapa, s = ancho / (ciudad.x1 - ciudad.x0), c = document.createElement('canvas');
  c.width = ancho;
  c.height = Math.round((ciudad.z1 - ciudad.z0) * s);
  const g = c.getContext('2d')!;
  const X = (x: number) => (x - ciudad.x0) * s, Y = (z: number) => (ciudad.z1 - z) * s;
  const via = (p: number[], cerrar = false, dx = 0, dy = 0) => {
    g.beginPath();
    for (let i = 0; i < p.length; i += 2) g.lineTo(X(p[i]) + dx, Y(p[i + 1]) + dy);
    if (cerrar) g.closePath();
  };
  g.lineJoin = g.lineCap = 'round';

  // el suelo de las manzanas, con grano para que no quede plano
  g.fillStyle = '#a39d86';
  g.fillRect(0, 0, c.width, c.height);
  for (let i = 0; i < 2600; i++) {
    const r = (6 + suerte(i) * 22) * s;
    g.fillStyle = suerte(i + 0.3) < 0.55 ? 'rgba(104, 116, 70, .10)' : 'rgba(150, 92, 58, .09)';
    g.beginPath();
    g.arc(suerte(i + 0.1) * c.width, suerte(i + 0.2) * c.height, r, 0, 6.29);
    g.fill();
  }

  // el río: más claro en la orilla y más oscuro adentro
  g.strokeStyle = '#c2b48e';
  g.lineWidth = 7 * s;
  via(m.rio, true);
  g.stroke();
  g.fillStyle = '#35576a';
  g.fill();
  g.save();
  g.clip();
  for (const [w, color] of [[70, 'rgba(92, 126, 132, .22)'], [42, 'rgba(110, 140, 138, .25)'], [20, 'rgba(136, 156, 144, .3)'], [7, 'rgba(176, 178, 152, .45)']] as const) {
    g.strokeStyle = color;
    g.lineWidth = w * s;
    via(m.rio, true);
    g.stroke();
  }
  g.lineWidth = Math.max(1, 0.35 * s);
  for (let i = 0; i < 1500; i++) {
    const x = suerte(i + 0.5) * c.width, y = suerte(i + 0.6) * c.height, l = (4 + suerte(i + 0.7) * 12) * s;
    g.strokeStyle = i % 2 ? 'rgba(214, 228, 230, .10)' : 'rgba(18, 38, 50, .16)';
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + l * 0.3, y + l * 0.35, x + l * 0.55, y + l);
    g.stroke();
  }
  g.fillStyle = 'rgba(226, 236, 238, .5)';
  g.font = `italic 600 ${30 * s}px "Barlow Condensed", system-ui, sans-serif`;
  g.textAlign = 'center';
  g.translate(X(700), Y(800));
  g.rotate(0.82);
  g.fillText('R í o   P a r a n á', 0, 0);
  g.restore();

  for (const v of m.verdes) {
    via(v.p, true);
    g.fillStyle = '#728550';
    g.fill();
    g.strokeStyle = '#c9c2ae';
    g.lineWidth = 1.2 * s;
    g.stroke();
  }

  // calles: primero todas las veredas y después el pavimento, así las esquinas quedan limpias
  const calles = m.calles.filter((q) => !PEATONAL.has(q.t)), sendas = m.calles.filter((q) => PEATONAL.has(q.t));
  g.strokeStyle = '#c4bdab';
  for (const q of calles) { g.lineWidth = (q.a + 5.5) * s; via(q.p); g.stroke(); }
  g.strokeStyle = '#cfc4a6';
  for (const q of sendas) { g.lineWidth = Math.max(1, Math.min(q.a, 3) * 0.7 * s); via(q.p); g.stroke(); }
  for (const q of calles) { g.strokeStyle = tono(SUELO[q.s], 0.78); g.lineWidth = (q.a + 0.9) * s; via(q.p); g.stroke(); }
  for (const q of calles) { g.strokeStyle = SUELO[q.s]; g.lineWidth = q.a * s; via(q.p); g.stroke(); }
  g.setLineDash([3 * s, 4.5 * s]);
  g.lineCap = 'butt';
  g.strokeStyle = 'rgba(240, 236, 222, .6)';
  g.lineWidth = Math.max(0.8, 0.28 * s);
  for (const q of calles) if (q.t === 'secondary' && q.s === 'asfalto') { via(q.p); g.stroke(); }
  g.setLineDash([]);
  g.lineCap = 'round';

  // el monumento a Andresito, sobre el agua
  const k = ciudad.muelle;
  g.strokeStyle = g.fillStyle = '#c9bfa8';
  g.lineWidth = 4 * s;
  via([k.x, k.z, k.ox, k.oz]);
  g.stroke();
  for (const [r, color] of [[k.r, '#c9bfa8'], [k.r * 0.86, '#a9a091'], [k.r * 0.42, '#7b5a45']] as const) {
    g.fillStyle = color;
    g.beginPath();
    g.arc(X(k.x), Y(k.z), r * s, 0, 6.29);
    g.fill();
  }

  // edificios, de bajos a altos: la sombra de cada uno cae sobre los más bajos
  const totalChapas = CHAPAS.reduce((t, q) => t + q[0], 0);
  const chapa = (azar: number) => { let r = azar * totalChapas; for (const [n, q] of CHAPAS) if ((r -= n) <= 0) return deRGB(q.color); return LOSAS[0]; };
  for (const e of [...m.edificios].sort((a, b) => a.h - b.h)) {
    const azar = suerte(e.e), otro = suerte(e.e + 0.37), largo = Math.min(e.h, 45) * ALTO_DE_SOMBRA * s;
    g.fillStyle = 'rgba(28, 26, 34, .36)';
    // muchas copias corridas en un solo trazo: se pintan como una sola mancha
    g.beginPath();
    for (let d = largo; d > 0; d -= 2.5) {
      for (let i = 0; i < e.p.length; i += 2) g[i ? 'lineTo' : 'moveTo'](X(e.p[i]) + d, Y(e.p[i + 1]) + d * 0.8);
      g.closePath();
    }
    g.fill();
    const baja = e.t === 'casa' || e.t === 'antigua' || e.t === 'local' ? e.t : null;
    const teja = !!baja && azar * 100 < TEJA[baja], losa = e.t === 'edificio' || e.t === 'publico' || (!!baja && !teja && azar * 100 < TEJA[baja] + TERRAZA[baja]);
    const color = e.t === 'rosadita' ? '#c58a79' : e.t === 'catedral' ? '#cdbb98' : teja ? TEJAS[Math.floor(otro * 3)] : losa ? LOSAS[Math.floor(otro * 5)] : chapa(otro);
    via(e.p, true);
    g.fillStyle = color;
    g.fill();
    if (e.p.length === 8 && !losa) {
      // techo a dos aguas: la mitad que no mira al sol va más oscura
      const p = e.p, a = Math.hypot(p[2] - p[0], p[3] - p[1]), b = Math.hypot(p[4] - p[2], p[5] - p[3]), i = a > b ? 2 : 0;
      const q = (n: number) => p[(i + n) % 8], m1 = [(q(0) + q(2)) / 2, (q(1) + q(3)) / 2], m2 = [(q(4) + q(6)) / 2, (q(5) + q(7)) / 2];
      const una = [m1[0], m1[1], q(2), q(3), q(4), q(5), m2[0], m2[1]], dos = [m1[0], m1[1], q(0), q(1), q(6), q(7), m2[0], m2[1]];
      const alSol = (l: number[]) => (l[4] + l[2]) - (l[5] + l[3]);
      via(alSol(una) > alSol(dos) ? una : dos, true);
      g.fillStyle = 'rgba(24, 18, 22, .22)';
      g.fill();
      via([...m1, ...m2]);
      g.strokeStyle = 'rgba(255, 248, 232, .35)';
      g.lineWidth = Math.max(0.6, 0.25 * s);
      g.stroke();
    } else if (losa) {
      // parapeto y sala de máquinas de los que tienen terraza
      g.save();
      via(e.p, true);
      g.clip();
      g.strokeStyle = 'rgba(255, 252, 244, .5)';
      g.lineWidth = 1.5 * s;
      g.stroke();
      g.restore();
      if (e.n > 3) {
        let x = 0, z = 0;
        for (let i = 0; i < e.p.length; i += 2) { x += e.p[i]; z += e.p[i + 1]; }
        x /= e.p.length / 2;
        z /= e.p.length / 2;
        g.fillStyle = 'rgba(28, 26, 34, .3)';
        g.fillRect(X(x) - 1.2 * s, Y(z) - 1.2 * s, 4 * s, 4 * s);
        g.fillStyle = tono(color, 1.14);
        g.fillRect(X(x) - 2 * s, Y(z) - 2 * s, 4 * s, 4 * s);
      }
    }
    via(e.p, true);
    g.strokeStyle = 'rgba(38, 32, 28, .55)';
    g.lineWidth = Math.max(0.6, 0.22 * s);
    g.stroke();
  }

  // árboles: sombra, copa y luz
  const copa = (x: number, z: number, r: number, verde: string, luz: string) => {
    const a = X(x), b = Y(z);
    g.fillStyle = 'rgba(24, 28, 22, .26)';
    g.beginPath();
    g.arc(a + r * 0.45, b + r * 0.4, r, 0, 6.29);
    g.fill();
    g.fillStyle = verde;
    g.beginPath();
    g.arc(a, b, r, 0, 6.29);
    g.fill();
    g.fillStyle = luz;
    g.beginPath();
    g.arc(a - r * 0.28, b - r * 0.28, r * 0.52, 0, 6.29);
    g.fill();
  };
  const VERDES = [['#4d6237', '#647b46'], ['#435a35', '#58713f'], ['#586b3a', '#71854b']];
  m.arboles.forEach(([x, z, alto], i) => { const [v, l] = VERDES[i % 3]; copa(x, z, Math.min(4.6, 1.1 + alto * 0.17) * s, v, l); });
  for (const a of ciudad.adornos) if (a.t === 'lapacho') copa(a.x, a.z, 3.2 * s, '#a4557f', '#c77ba1');

  // por dónde se entra
  g.lineCap = 'butt';
  g.lineWidth = Math.max(1.6, 0.9 * s);
  for (const i of ciudad.interiores) {
    const p = ciudad.puertas[i.puertas[0]];
    if (!p) continue;
    g.strokeStyle = '#f2b43c';
    via([p.x - p.nz * 1.1 + p.nx * 0.3, p.z + p.nx * 1.1 + p.nz * 0.3, p.x + p.nz * 1.1 + p.nx * 0.3, p.z - p.nx * 1.1 + p.nz * 0.3]);
    g.stroke();
  }
  // un baño apagado: es una ciudad abandonada, no un folleto
  g.fillStyle = 'rgba(34, 30, 24, .13)';
  g.fillRect(0, 0, c.width, c.height);
  return c;
}
