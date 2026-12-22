import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { networkInterfaces } from 'node:os';
import { parseArgs } from 'node:util';
import { build } from 'esbuild';
import { WebSocket, WebSocketServer } from 'ws';
import { TICKS_PER_SECOND, TICKS_PER_SNAPSHOT } from '../shared/data.ts';
import { Game, type Tower } from '../shared/game.ts';
import { MAP_SIZES, type MapSize } from '../shared/map.ts';
import { encodeSnapshot, type ClientMessage, type ServerMessage, type TowerView } from '../shared/protocol.ts';

const { values: args } = parseArgs({
  options: {
    port: { type: 'string', default: '8080' },
    size: { type: 'string', default: '8' },
    stress: { type: 'string', default: '0' },
  },
});
const port = Number(args.port), stress = Number(args.stress);
const size = Number(args.size) as MapSize;
if (!MAP_SIZES.includes(size)) {
  console.error(`--size must be one of ${MAP_SIZES.join(', ')}`);
  process.exit(1);
}

const root = new URL('..', import.meta.url);
const bundle = await build({
  entryPoints: [new URL('client/main.ts', root).pathname],
  bundle: true, write: false, format: 'esm', target: 'es2022', minify: true, legalComments: 'none',
});
const files: Record<string, { type: string; body: string | Uint8Array }> = {
  '/': { type: 'text/html; charset=utf-8', body: await readFile(new URL('client/index.html', root)) },
  '/main.js': { type: 'text/javascript; charset=utf-8', body: bundle.outputFiles[0].contents },
};
const http = createServer((req, res) => {
  const file = files[(req.url ?? '/').split('?')[0]];
  if (!file) { res.writeHead(404).end(); return; }
  res.writeHead(200, { 'content-type': file.type, 'cache-control': 'no-store' }).end(file.body);
});

let game = new Game(size, stress);
/** Browser key -> player index, so a reload or crash gets the same plot back. */
let keys = new Map<string, number>();
interface Client { ws: WebSocket; key: string; name: string; player: number }
const clients = new Set<Client>();

const send = (ws: WebSocket, m: ServerMessage) => ws.send(JSON.stringify(m));
const broadcast = (m: ServerMessage) => {
  const text = JSON.stringify(m);
  for (const c of clients) c.ws.send(text);
};
const view = ({ id, kind, level, x, y, owner }: Tower): TowerView => ({ id, kind, level, x, y, owner });

function join(c: Client): void {
  let player = keys.get(c.key);
  if (player === undefined) {
    player = game.addPlayer(c.name);
    if (player === -1) { send(c.ws, { t: 'full' }); c.ws.close(); return; }
    keys.set(c.key, player);
  }
  c.player = player;
  game.players[player].online = true;
  game.players[player].name = c.name;
  clients.add(c);
  send(c.ws, { t: 'welcome', you: player, size, towers: game.towers.map(view) });
  sendState();
}

function restart(): void {
  const present = [...clients];
  clients.clear();
  game = new Game(size, stress);
  keys = new Map();
  present.forEach(join);
}

function parse(data: string): ClientMessage | null {
  let m: Record<string, unknown>;
  try { m = JSON.parse(data); } catch { return null; }
  if (typeof m !== 'object' || m === null) return null;
  const int = (v: unknown) => Number.isInteger(v);
  switch (m.t) {
    case 'hello': return typeof m.name === 'string' && typeof m.key === 'string' ? (m as ClientMessage) : null;
    case 'start': return { t: 'start' };
    case 'build': return int(m.kind) && int(m.x) && int(m.y) ? (m as ClientMessage) : null;
    case 'upgrade': return int(m.id) ? (m as ClientMessage) : null;
    default: return null;
  }
}

const wss = new WebSocketServer({ server: http, maxPayload: 4096 });
wss.on('connection', (ws) => {
  let client: Client | null = null;
  ws.on('error', () => ws.terminate());
  ws.on('message', (data) => {
    const m = parse(String(data));
    if (!m) return;
    if (m.t === 'hello') {
      if (client) return;
      client = { ws, key: m.key, name: m.name.trim().slice(0, 16) || 'Player', player: -1 };
      join(client);
      return;
    }
    if (!client || !clients.has(client)) return;
    if (m.t === 'start') {
      if (game.phase === 'waiting') game.start();
      else if (game.phase !== 'running') restart();
    } else {
      const tower = m.t === 'build' ? game.build(client.player, m.kind, m.x, m.y) : game.upgrade(client.player, m.id);
      if (!tower) return;
      broadcast({ t: 'tower', tower: view(tower) });
    }
    sendState();
  });
  ws.on('close', () => {
    if (!client || !clients.delete(client)) return;
    const { player } = client;
    // The same browser may have reconnected before the old connection was noticed as dead.
    if (![...clients].some((c) => c.player === player)) game.players[player].online = false;
  });
});

let costs: number[] = [];
let tickAvg = 0, tickMax = 0;
function sendState(): void {
  broadcast({
    t: 'state', phase: game.phase, wave: game.wave, lives: game.lives, nextWaveIn: game.secondsToNextWave,
    players: game.players.map((p) => ({ ...p, gold: Math.floor(p.gold) })), tickAvg, tickMax,
  });
}

const TICK_MS = 1000 / TICKS_PER_SECOND;
let next = performance.now(), loops = 0, shots: number[] = [];
function loop(): void {
  const now = performance.now();
  // After a long stall (laptop lid closed) carry on instead of fast-forwarding.
  if (now - next > 1000) next = now;
  while (now >= next) {
    next += TICK_MS;
    loops++;
    const begin = performance.now();
    game.step();
    for (const s of game.shots) shots.push(s);
    if (loops % TICKS_PER_SNAPSHOT === 0 && game.phase === 'running') {
      const snapshot = encodeSnapshot(game, shots);
      shots = [];
      for (const { ws } of clients) if (ws.bufferedAmount < 1e6) ws.send(snapshot);
    }
    costs.push(performance.now() - begin);
    if (loops % (TICKS_PER_SECOND / 4) === 0) sendState();
    if (costs.length >= TICKS_PER_SECOND) {
      tickAvg = costs.reduce((a, b) => a + b) / costs.length;
      tickMax = Math.max(...costs);
      costs = [];
    }
  }
  setTimeout(loop, Math.max(1, next - performance.now()));
}

http.listen(port, () => {
  console.log(`Map for ${size} players${stress ? `, stress test with ${stress} creeps` : ''}. Open in a browser:`);
  console.log(`  http://localhost:${port}`);
  for (const list of Object.values(networkInterfaces())) {
    for (const a of list ?? []) if (a.family === 'IPv4' && !a.internal) console.log(`  http://${a.address}:${port}`);
  }
  loop();
});
