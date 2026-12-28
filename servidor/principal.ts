/**
 * El programa del servidor. En tu computadora: `npm run servidor`.
 * Contesta la lista (`/servidores`) y lleva las partidas (`/jugar/<id>`). Por ahora hay uno solo, el principal:
 * para sumar otro alcanza con agregarlo a `salas`.
 * Se ajusta con PUERTO, DESDE (qué direcciones escucha), MAPA, CUPO, NOMBRE y GUARDADO (el archivo donde anota dónde quedó cada uno).
 */
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { createServer, type IncomingMessage } from 'node:http';
import { WebSocketServer } from 'ws';
import { VERSION, type ListaServidores } from '../src/red/mensajes';
import { Ciudad, type MapaCrudo } from '../src/reglas/ciudad';
import { PASOS_POR_SEGUNDO } from '../src/reglas/mundo';
import { Sala, type Recuerdos } from './sala';

const { PUERTO = '5895', DESDE = '0.0.0.0', MAPA = 'public/mapa/posadas.json', CUPO = '16', NOMBRE = 'Tierra Colorada · Principal', GUARDADO = 'dist-servidor/guardado.json' } = process.env;
const POR_CASA = 12, EN_TOTAL = 200;   // conexiones a la vez desde una misma dirección, y entre todas

const mapa = JSON.parse(readFileSync(MAPA, 'utf8')) as MapaCrudo;
const salas = new Map([
  new Sala('principal', NOMBRE, 'Centro y Costanera de Posadas, abierto para todos', new Ciudad(mapa), Number(CUPO)),
].map((s) => [s.id, s]));

// dónde quedó cada uno, para que aguante apagar y prender. Si cambió la versión, no sirve: puede haber cambiado el mapa
interface Guardado { v: number; salas: Record<string, Recuerdos> }
try {
  const g = existsSync(GUARDADO) ? JSON.parse(readFileSync(GUARDADO, 'utf8')) as Guardado : null;
  if (g?.v === VERSION) for (const s of salas.values()) s.cargar(g.salas[s.id] ?? []);
} catch (e) { console.error('No se pudo leer lo guardado: se empieza de cero.', e); }
const guardar = () => {
  try {
    const g: Guardado = { v: VERSION, salas: Object.fromEntries([...salas.values()].map((s) => [s.id, s.guardar()])) };
    writeFileSync(`${GUARDADO}.nuevo`, JSON.stringify(g), { mode: 0o600 });
    renameSync(`${GUARDADO}.nuevo`, GUARDADO);   // de un saque: si se corta la luz, queda el anterior entero
  } catch (e) { console.error('No se pudo guardar', e); }
};
setInterval(guardar, 60_000);

const http = createServer((q, r) => {
  r.setHeader('Access-Control-Allow-Origin', '*');
  r.setHeader('Cache-Control', 'no-store');
  if (q.method !== 'GET' || q.url?.split('?')[0] !== '/servidores') { r.writeHead(404).end(); return; }
  r.setHeader('Content-Type', 'application/json');
  r.end(JSON.stringify({ v: VERSION, servidores: [...salas.values()].map((s) => s.ficha) } satisfies ListaServidores));
});

// detrás de un proxy en la misma máquina, la dirección de verdad es la última que anotó el proxy
const casas = new Map<string, number>();
const casaDe = (q: IncomingMessage) => {
  const directa = q.socket.remoteAddress ?? '';
  const proxy = String(q.headers['x-forwarded-for'] ?? '').split(',').pop()!.trim();
  return /^(::ffff:)?127\.|^::1$/.test(directa) && proxy ? proxy : directa;
};
const ws = new WebSocketServer({ noServer: true, maxPayload: 4096 });
http.on('upgrade', (q, enchufe, cabeza) => {
  const sala = salas.get(/^\/jugar\/([\w-]+)$/.exec(q.url ?? '')?.[1] ?? ''), casa = casaDe(q), hay = casas.get(casa) ?? 0;
  if (!sala || hay >= POR_CASA || ws.clients.size >= EN_TOTAL) { enchufe.end(`HTTP/1.1 ${sala ? '429 Too Many Requests' : '404 Not Found'}\r\n\r\n`); return; }
  ws.handleUpgrade(q, enchufe, cabeza, (c) => {
    casas.set(casa, (casas.get(casa) ?? 0) + 1);
    const { recibir, irse } = sala.conectar({
      mandar: (t) => { if (c.readyState === c.OPEN) c.send(t); },
      atascado: () => c.bufferedAmount > 200_000,
      cerrar: () => { c.close(); setTimeout(() => c.terminate(), 2000).unref(); },
    });
    c.on('message', (d, binario) => { if (!binario) recibir(String(d)); });
    c.on('error', () => c.terminate());
    c.on('close', () => {
      const quedan = (casas.get(casa) ?? 1) - 1;
      if (quedan > 0) casas.set(casa, quedan); else casas.delete(casa);
      irse();
    });
  });
});

setInterval(() => {
  for (const s of salas.values()) try { s.paso(); } catch (e) { console.error(`${s.id}: falló un paso`, e); }
}, 1000 / PASOS_POR_SEGUNDO);
http.listen(Number(PUERTO), DESDE, () => console.log(`Servidor prendido en el puerto ${PUERTO}: ${[...salas.values()].map((s) => `${s.nombre} (hasta ${s.cupo})`).join(', ')}`));
for (const s of ['SIGINT', 'SIGTERM'] as const) process.on(s, () => { guardar(); process.exit(0); });
