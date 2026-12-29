import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { readdir, readFile } from 'node:fs/promises';
import { networkInterfaces } from 'node:os';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { build } from 'esbuild';
import { WebSocket, WebSocketServer } from 'ws';
import { ALL_SPELLS, CATACLYSM, BOOKS, DIFFICULTY, ELEMENTS,  TARGET_MODES, TICKS_PER_SECOND, TICKS_PER_SNAPSHOT, type Difficulty } from '../shared/data.ts';
import { Game, type Tower } from '../shared/game.ts';
import { MAP_SIZES, type MapSize } from '../shared/map.ts';
import { Recorder } from './record.ts';
import { encodeSnapshot, type ClientMessage, type ServerMessage, type TowerView } from '../shared/protocol.ts';

const { values: args } = parseArgs({
  options: {
    port: { type: 'string', default: '8080' },
    size: { type: 'string', default: '8' },
    stress: { type: 'string', default: '0' },
    test: { type: 'boolean', default: false },
  },
});
const port = Number(args.port), stress = Number(args.stress);
const firstSize = Number(args.size) as MapSize;
if (!MAP_SIZES.includes(firstSize)) {
  console.error(`--size must be one of ${MAP_SIZES.join(', ')}`);
  process.exit(1);
}

/** Only for games that can be reached from the internet. Not an argument, because every user of the computer can read those. */
const password = process.env.LAN_TD_PASSWORD ?? '';
/** Wrong passwords per minute, from everybody together: behind a tunnel, all players have the same address. */
const MAX_GUESSES = 20;
let guesses = 0, guessesEnd = 0;

/** Whether a player may not join: 0 = wrong password, more = seconds to wait, because there were too many wrong ones. */
function refused(m: Extract<ClientMessage, { t: 'hello' }>): number | null {
  if (!password) return null;
  const now = Date.now();
  if (now >= guessesEnd) guesses = 0;
  // Whoever is in the game already can always come back, so a stranger cannot keep them out.
  if (guesses >= MAX_GUESSES && !keys.has(m.key)) return Math.ceil((guessesEnd - now) / 1000);
  if (m.password === password) return null;
  if (guesses++ === 0) guessesEnd = now + 60_000;
  return 0;
}

const root = new URL('..', import.meta.url);
const bundle = await build({
  entryPoints: [fileURLToPath(new URL('client/main.ts', root))],
  bundle: true, write: false, format: 'esm', target: 'es2022', minify: true, legalComments: 'none',
});
const { version } = JSON.parse(await readFile(new URL('package.json', root), 'utf8')) as { version: string };
const page = await readFile(new URL('client/index.html', root), 'utf8');
/** Only headings and lists. Long entries go on in the next line, indented. */
const changelog = (await readFile(new URL('CHANGELOG.md', root), 'utf8'))
  .replace(/[&<>]/g, (c) => `&#${c.charCodeAt(0)};`)
  .split(/^## /m).slice(1)
  .map((part) => {
    const [title, ...lines] = part.trim().replace(/\r?\n +/g, ' ').split(/\r?\n/);
    return `<h3>${title}</h3><ul>${lines.filter((l) => l.startsWith('- ')).map((l) => `<li>${l.slice(2)}</li>`).join('')}</ul>`;
  }).join('');
const files: Record<string, { type: string; body: string | Uint8Array }> = {
  '/': { type: 'text/html; charset=utf-8', body: page.replace('{{version}}', version).replace('{{password}}', password ? 'required' : 'hidden').replace('{{changelog}}', () => changelog) },
  '/main.js': { type: 'text/javascript; charset=utf-8', body: bundle.outputFiles[0].contents },
};
const TYPES: Record<string, string> = { webp: 'image/webp', ttf: 'font/ttf', txt: 'text/plain; charset=utf-8', ogg: 'audio/ogg' };
for (const name of await readdir(new URL('client/assets/', root), { recursive: true })) { // also the dark style in a folder of its own
  if (!name.includes('.')) continue;
  files[`/assets/${name.replaceAll('\\', '/')}`] = { type: TYPES[name.split('.').at(-1)!], body: await readFile(new URL(`client/assets/${name}`, root)) };
}
const etags = new Map(Object.entries(files).map(([path, { body }]) => [path, `"${createHash('sha256').update(body).digest('base64url').slice(0, 22)}"`]));
const http = createServer((req, res) => {
  const path = (req.url ?? '/').split('?')[0], file = files[path], etag = etags.get(path);
  if (!file || !etag) { res.writeHead(404).end(); return; }
  // Browsers keep everything but ask every time whether it is still the same, so nobody plays with old files after an update.
  const headers = { etag, 'cache-control': 'no-cache' };
  if (req.headers['if-none-match']?.includes(etag)) { res.writeHead(304, headers).end(); return; }
  res.writeHead(200, { ...headers, 'content-type': file.type }).end(file.body);
});

let difficulty: Difficulty = 'normal';
let cottage = true, cataclysms = 0;
let paused = false;
type Mode = 'normal' | 'showcase' | 'sandbox';
const newGame = (size: MapSize, mode: Mode = 'normal') =>
  new Game({ size, difficulty, cottage, stress: mode === 'showcase' ? 108 : mode === 'sandbox' ? 0 : stress, showcase: mode === 'showcase', sandbox: mode === 'sandbox', seed: Math.floor(Math.random() * 2 ** 32) });
let game = newGame(firstSize);
const record = () => new Recorder(game, new URL('games/', root), version);
let recorder = record();
/** Browser key -> player index, so a reload or crash gets the same plot back. */
let keys = new Map<string, number>();
/** Kicked browsers stay out until the next lobby. */
const banned = new Set<string>();
interface Client { ws: WebSocket; key: string; name: string; player: number }
const clients = new Set<Client>();

const send = (ws: WebSocket, m: ServerMessage) => ws.send(JSON.stringify(m));
const broadcast = (m: ServerMessage) => {
  const text = JSON.stringify(m);
  for (const c of clients) c.ws.send(text);
};
const view = ({ id, kind, level, x, y, owner, mode }: Tower): TowerView => ({ id, kind, level, x, y, owner, mode });
const addresses = Object.values(networkInterfaces()).flatMap((list) => list ?? [])
  .filter((a) => a.family === 'IPv4' && !a.internal).map((a) => `http://${a.address}:${port}`);

/** The first player who is present: whoever joined first, or the next one if they leave. */
const host = () => game.players.findIndex((p) => p.online);

function welcome(c: Client): void {
  send(c.ws, {
    t: 'welcome', you: c.player, size: game.map.size, stress: game.stress > 0, test: args.test, showcase: game.showcase, sandbox: game.sandbox, addresses,
    waveElements: game.waveElements, towers: [...game.towers.values()].map(view),
  });
}

function join(c: Client): void {
  if (banned.has(c.key)) { send(c.ws, { t: 'kicked' }); c.ws.close(); return; }
  let player = keys.get(c.key);
  if (player === undefined && game.players.length >= game.map.size && game.phase === 'waiting') {
    // The lobby makes room: first by dropping players who left, then with a larger map.
    const present = game.players.filter((p) => p.online).length;
    lobby(present < game.map.size ? game.map.size : MAP_SIZES.find((s) => s > present) ?? game.map.size, true);
  }
  if (player === undefined) {
    player = game.addPlayer(c.name);
    if (player === -1) { send(c.ws, { t: 'full' }); c.ws.close(); return; }
    keys.set(c.key, player);
  }
  c.player = player;
  game.players[player].online = true;
  game.players[player].name = c.name;
  clients.add(c);
  welcome(c);
  sendState();
}

/** Sets up a new game with everybody who is present, in the same order. */
function lobby(size: MapSize, keepElements: boolean, mode: Mode = 'normal'): void {
  const old = game, present = [...clients].sort((a, b) => a.player - b.player);
  game = newGame(size, mode);
  recorder = record();
  paused = false;
  keys = new Map();
  const seats = new Map<number, number>();
  for (const c of present) {
    // Two tabs with the same key are the same player.
    let player = seats.get(c.player);
    if (player === undefined) {
      const before = old.players[c.player];
      player = game.addPlayer(before.name);
      seats.set(c.player, player);
      if (keepElements) for (const e of before.elements.slice(0, 1)) game.pick(player, e);
    }
    keys.set(c.key, player);
  }
  // Wanted plots come second, when nobody is given one automatically any more.
  if (size === old.map.size) {
    const wanted = [...seats].map(([from, to]) => [to, old.players[from].plot]);
    for (const [to] of wanted) game.players[to].plot = -1;
    for (const [to, plot] of wanted) game.players[to].plot = plot;
  }
  if (mode !== 'normal') game.start();
  if (mode === 'showcase') game.buildShowcase();
  for (const c of present) { c.player = seats.get(c.player)!; welcome(c); }
  sendState();
}

function parse(data: string): ClientMessage | null {
  let m: Record<string, unknown>;
  try { m = JSON.parse(data); } catch { return null; }
  if (typeof m !== 'object' || m === null) return null;
  const int = (v: unknown) => Number.isInteger(v);
  switch (m.t) {
    case 'hello': return typeof m.name === 'string' && typeof m.key === 'string' ? (m as ClientMessage) : null;
    case 'start':
    case 'showcase':
    case 'sandbox':
    case 'clear':
    case 'hurry':
    case 'pause':
    case 'lobby': return m as ClientMessage;
    case 'plot': return int(m.plot) ? (m as ClientMessage) : null;
    case 'kick': return int(m.player) ? (m as ClientMessage) : null;
    case 'size': return (MAP_SIZES as readonly unknown[]).includes(m.size) ? (m as ClientMessage) : null;
    case 'difficulty': return typeof m.difficulty === 'string' && Object.hasOwn(DIFFICULTY, m.difficulty) ? (m as ClientMessage) : null;
    case 'cottage': return typeof m.on === 'boolean' ? (m as ClientMessage) : null;
    case 'learn': return int(m.spell) ? (m as ClientMessage) : null;
    case 'study': return typeof m.book === 'string' && Object.hasOwn(BOOKS, m.book) ? (m as ClientMessage) : null;
    case 'cast': return int(m.spell) && int(m.level) && Number.isFinite(m.x) && Number.isFinite(m.y) ? (m as ClientMessage) : null;
    case 'pick': return int(m.element) ? (m as ClientMessage) : null;
    case 'build': return int(m.kind) && int(m.x) && int(m.y) ? (m as ClientMessage) : null;
    case 'inspect':
    case 'upgrade':
    case 'sell': return int(m.id) ? (m as ClientMessage) : null;
    case 'mode': return int(m.id) && (TARGET_MODES as readonly unknown[]).includes(m.mode) ? (m as ClientMessage) : null;
    case 'gift': return int(m.to) && int(m.amount) ? (m as ClientMessage) : null;
    case 'wave': return int(m.wave) ? (m as ClientMessage) : null;
    case 'spawn': return int(m.kind) && int(m.element) && int(m.wave) && int(m.count) && typeof m.portal === 'boolean' ? (m as ClientMessage) : null;
    default: return null;
  }
}

function handle(player: number, m: Exclude<ClientMessage, { t: 'hello' | 'inspect' }>): void {
  let changed: Tower | null = null;
  switch (m.t) {
    case 'plot': game.choosePlot(player, m.plot); return;
    case 'pick': game.pick(player, m.element); return;
    case 'hurry': if (!paused) game.hurry(player); return;
    case 'gift': game.gift(player, m.to, m.amount); return;
    case 'learn': game.learn(player, m.spell); return;
    case 'study': game.study(player, m.book); return;
    case 'cast': {
      if (paused) return;
      // In the sandbox every cataclysm is of the next element.
      const cast = game.cast(player, m.spell, m.x, m.y, { level: m.level, element: cataclysms % ELEMENTS.length });
      if (!cast) return;
      if (m.spell === CATACLYSM) cataclysms++;
      broadcast({ t: 'cast', spell: m.spell, level: cast.level, element: cast.element, player, x: m.x, y: m.y, tick: game.tick });
      return;
    }
    case 'spawn': game.sandboxCreeps(m.kind, m.element, m.wave, m.count, m.portal); return;
    case 'wave': if (game.sandboxWave(m.wave)) broadcast({ t: 'wave', wave: m.wave }); return;
    case 'clear': game.sandboxClear(); return;
    case 'sell': if (game.sell(player, m.id)) broadcast({ t: 'sold', id: m.id }); return;
    case 'build': changed = game.build(player, m.kind, m.x, m.y); break;
    case 'upgrade': changed = game.upgrade(player, m.id); break;
    case 'mode': changed = game.setMode(player, m.id, m.mode); break;
    default: if (player === host()) handleHost(player, m);
  }
  if (changed) broadcast({ t: 'tower', tower: view(changed) });
}

function handleHost(player: number, m: Extract<ClientMessage, { t: 'size' | 'difficulty' | 'cottage' | 'start' | 'showcase' | 'sandbox' | 'pause' | 'kick' | 'lobby' }>): void {
  const waiting = game.phase === 'waiting';
  switch (m.t) {
    case 'size':
      if (waiting && game.players.filter((p) => p.online).length <= m.size) lobby(m.size, true);
      return;
    case 'difficulty':
      if (waiting) game.difficulty = difficulty = m.difficulty;
      return;
    case 'cottage':
      if (waiting) game.cottage = cottage = m.on;
      return;
    case 'start':
      if (!waiting) return;
      if (game.players.some((p) => !p.online)) lobby(game.map.size, true);
      game.start();
      return;
    case 'showcase':
    case 'sandbox': if (waiting && args.test) lobby(game.map.size, true, m.t); return;
    case 'pause': if (game.phase === 'running') paused = !paused; return;
    case 'lobby':
      if (waiting) return;
      banned.clear();
      lobby(game.map.size, false);
      return;
    case 'kick': {
      if (m.player === player || !game.players[m.player]) return;
      for (const c of [...clients]) {
        if (c.player !== m.player) continue;
        banned.add(c.key);
        clients.delete(c);
        send(c.ws, { t: 'kicked' });
        c.ws.close();
      }
      game.players[m.player].online = false;
      if (waiting) lobby(game.map.size, true);
    }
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
      if (client || ws.readyState !== WebSocket.OPEN) return;
      const wait = refused(m);
      if (wait !== null) { send(ws, { t: 'locked', wait }); ws.close(); return; }
      client = { ws, key: m.key, name: m.name.trim().slice(0, 16) || 'Player', player: -1 };
      join(client);
      return;
    }
    if (!client || !clients.has(client)) return;
    if (m.t === 'inspect') {
      const creep = game.creeps.find((c) => c.id === m.id);
      if (creep) send(ws, { t: 'creep', id: m.id, maxHp: creep.maxHp });
      return;
    }
    handle(client.player, m);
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
    t: 'state', phase: game.phase, wave: game.wave, lives: game.livesLeft, nextWaveIn: game.secondsToNextWave, canHurry: game.canHurry,
    players: game.players.map(({ name, gold, plot, online, elements, score, income, damage, book }, i) => ({
      name, gold: Math.floor(gold), plot, online, elements, score: Math.round(score), income: Math.round(income), damage: Math.round(damage), book,
      spells: ALL_SPELLS.map((s) => game.spellLevel(i, s)), waits: ALL_SPELLS.map((s) => game.spellWait(i, s)), picks: game.openPicks(i), canChange: game.canChangeElement(i), eager: game.isEager(i),
    })),
    host: host(), paused, difficulty: game.difficulty, cottage: game.cottage, tickAvg, tickMax,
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
    // Nobody there: the game waits for the first player to come back.
    if (clients.size && !paused) {
      game.step();
      if (!game.sandbox && !game.showcase && !game.stress) recorder.step();
    }
    if (!paused) for (const s of game.shots) shots.push(s);
    for (const c of game.combinations.splice(0)) broadcast({ t: 'combine', ...c });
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
  console.log(`Ready${stress ? `, stress test with ${stress} creeps` : ''}. Open in a browser:`);
  for (const a of [`http://localhost:${port}`, ...addresses]) console.log(`  ${a}`);
  loop();
});
