// Runs the real server and plays through lobby, kick, pause and reconnect.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { after, before, test } from 'node:test';
import { WebSocket } from 'ws';
import { waveHealth } from '../shared/data.ts';
import { decodeSnapshot, type ClientMessage, type ServerMessage, type Snapshot } from '../shared/protocol.ts';

type State = Extract<ServerMessage, { t: 'state' }>;
type Welcome = Extract<ServerMessage, { t: 'welcome' }>;
const PORT = 8097;
const PASSWORD = 'open sesame';
const start = (port: number, ...more: string[]) => spawn(process.execPath, ['--import', 'tsx', new URL('../server/main.ts', import.meta.url).pathname, '--port', String(port), '--size', '4', ...more], { stdio: ['ignore', 'pipe', 'inherit'], env: { ...process.env, LAN_TD_PASSWORD: port === PORT - 1 ? PASSWORD : '' } });
const servers = [start(PORT), start(PORT + 1, '--test'), start(PORT - 1)];
before(() => Promise.all(servers.map((s) => new Promise((ok) => s.stdout.once('data', ok)))));
after(() => { for (const s of servers) s.kill(); });

class Client {
  state!: State;
  welcome!: Welcome;
  snapshots = 0;
  kicked = false;
  locked = false;
  wait = 0;
  last: Snapshot | null = null;
  creep: Extract<ServerMessage, { t: 'creep' }> | null = null;
  private ws: WebSocket;
  constructor(readonly name: string, port = PORT, password?: string) {
    this.ws = new WebSocket(`ws://localhost:${port}`);
    this.ws.on('open', () => this.send({ t: 'hello', name, key: name, password }));
    this.ws.on('message', (data, binary) => {
      if (binary) { this.snapshots++; this.last = decodeSnapshot(new Uint8Array(data as Buffer).buffer); return; }
      const m = JSON.parse(String(data)) as ServerMessage;
      if (m.t === 'state') this.state = m;
      if (m.t === 'welcome') this.welcome = m;
      if (m.t === 'creep') this.creep = m;
      if (m.t === 'kicked') this.kicked = true;
      if (m.t === 'locked') { this.locked = true; this.wait = m.wait; }
    });
  }
  send(m: ClientMessage | { t: 'hello'; name: string; key: string; password?: string }): void { this.ws.send(JSON.stringify(m)); }
  close(): void { this.ws.close(); }
  async until(what: string, check: () => boolean): Promise<void> {
    for (let i = 0; i < 150; i++) {
      if (this.state && this.welcome && check()) return;
      await new Promise((ok) => setTimeout(ok, 20));
    }
    assert.fail(`${this.name}: never saw "${what}"`);
  }
}

test('a password keeps strangers out', async () => {
  const strangers = [new Client('none', PORT - 1), new Client('wrong', PORT - 1, 'guess')];
  const friend = new Client('friend', PORT - 1, PASSWORD);
  await friend.until('own state', () => friend.state.players.length === 1);
  await friend.until('strangers sent away', () => strangers.every((s) => s.locked));
  assert.ok(strangers.every((s) => !s.welcome && !s.state), 'strangers learn nothing about the game');
  assert.equal(friend.state.players.length, 1);
  for (const [port, field] of [[PORT, 'hidden'], [PORT - 1, 'required']] as const) {
    assert.match(await (await fetch(`http://localhost:${port}/`)).text(), new RegExp(`id="password"[^>]* ${field}>`));
  }
  // Many guesses at once: only some are looked at, and then even the right password has to wait.
  const guesses = Array.from({ length: 40 }, (_, i) => new Client(`guess ${i}`, PORT - 1, `guess ${i}`));
  await friend.until('all guesses refused', () => guesses.every((g) => g.locked));
  assert.equal(guesses.filter((g) => !g.wait).length, 18, '20 a minute, with the two strangers');
  const late = new Client('late', PORT - 1, PASSWORD);
  await friend.until('newcomer has to wait', () => late.locked);
  assert.ok(late.wait > 50 && late.wait <= 60 && !late.welcome);
  friend.close();
  const back = new Client('friend', PORT - 1, PASSWORD);
  await back.until('player comes back', () => !!back.welcome);
  back.close();
});

test('browsers download a file only once', async () => {
  for (const path of ['', 'main.js', 'assets/title.webp', 'assets/dark/title.webp']) {
    const url = `http://localhost:${PORT}/${path}`, first = await fetch(url), etag = first.headers.get('etag')!;
    assert.equal(first.status, 200);
    assert.ok((await first.arrayBuffer()).byteLength > 0);
    assert.equal(first.headers.get('cache-control'), 'no-cache', 'the browser has to ask, or it misses updates');
    const again = await fetch(url, { headers: { 'if-none-match': etag } });
    assert.equal(again.status, 304);
    assert.equal((await again.arrayBuffer()).byteLength, 0);
    assert.equal((await fetch(url, { headers: { 'if-none-match': '"old"' } })).status, 200);
  }
  assert.equal((await fetch(`http://localhost:${PORT}/nothing`)).status, 404);
});

test('lobby, kick, pause, reconnect', async () => {
  const a = new Client('a');
  await a.until('own state', () => a.state.players.length === 1);
  const b = new Client('b');
  await b.until('two players', () => b.state.players.length === 2);
  assert.equal(b.state.host, 0);

  // Only the host changes settings.
  b.send({ t: 'difficulty', difficulty: 'hard' });
  b.send({ t: 'start' });
  b.send({ t: 'pick', element: 3 });
  await a.until('element of b', () => a.state.players[1].elements[0] === 3);
  assert.equal(a.state.difficulty, 'normal');
  assert.equal(a.state.phase, 'waiting');

  a.send({ t: 'showcase' });
  a.send({ t: 'sandbox' });
  await new Promise((ok) => setTimeout(ok, 200));
  assert.equal(a.state.phase, 'waiting', 'the test mode needs --test');

  // Plots and elements survive the players who come later, and a fifth player gets a larger map.
  b.send({ t: 'plot', plot: 2 });
  await b.until('new plot', () => b.state.players[1].plot === 2);
  const others = ['c', 'd', 'e'].map((n) => new Client(n));
  await a.until('five players on a larger map', () => a.state.players.length === 5 && a.welcome.size === 8);
  assert.equal(new Set(a.state.players.map((p) => p.plot)).size, 5);
  assert.deepEqual(a.state.players[1].elements, [3]);
  a.send({ t: 'size', size: 4 });

  a.send({ t: 'kick', player: 2 });
  await a.until('four players', () => a.state.players.length === 4);
  assert.equal(a.welcome.size, 8, 'five players do not fit on the small map');
  const out = others.filter((o) => o.kicked);
  assert.equal(out.length, 1);
  const again = new Client(out[0].name);
  await new Promise((ok) => setTimeout(ok, 200));
  assert.ok(again.kicked, 'a kicked player cannot come straight back');

  a.send({ t: 'start' });
  await b.until('running', () => b.state.phase === 'running' && b.snapshots > 3);
  b.send({ t: 'pause' });
  await new Promise((ok) => setTimeout(ok, 200));
  assert.ok(!a.state.paused, 'guests cannot pause');
  a.send({ t: 'pause' });
  await b.until('pause', () => b.state.paused);

  // b loses the connection and gets the same seat back; the host seat moves on when a leaves.
  const seat = b.welcome.you;
  b.close();
  await a.until('b gone', () => !a.state.players[seat].online);
  const b2 = new Client('b');
  await b2.until('back', () => b2.welcome.you === seat && b2.state.players[seat].online);
  a.close();
  await b2.until('new host', () => b2.state.host === seat);
  b2.send({ t: 'lobby' });
  await b2.until('lobby', () => b2.state.phase === 'waiting' && b2.state.players.length === 3);
  assert.deepEqual(b2.state.players[b2.welcome.you].elements, []);
  for (const c of [b2, ...others]) c.close();
});

test('a player can ask how much health a creep has', async () => {
  const a = new Client('a', PORT + 1), b = new Client('b', PORT + 1);
  await b.until('two players', () => b.state.players.length === 2);
  a.send({ t: 'sandbox' });
  await a.until('sandbox', () => a.welcome.sandbox);
  a.send({ t: 'spawn', kind: 0, element: 1, wave: 10, count: 1, portal: false });
  await a.until('a creep', () => !!a.last?.count);
  a.send({ t: 'inspect', id: 60000 });
  a.send({ t: 'inspect', id: a.last!.id[0] });
  await a.until('its health', () => !!a.creep);
  assert.equal(a.creep!.id, a.last!.id[0], 'no answer for creeps that do not exist');
  assert.ok(a.creep!.maxHp > waveHealth(1) / 20, `${a.creep!.maxHp}`);
  assert.equal(b.creep, null, 'only the one who asked gets the answer');
  a.close();
  b.close();
});

test('the start screen shows the whole changelog', async () => {
  const words = (text: string) => text.replace(/<[^>]*>/g, ' ').replace(/&#(\d+);/g, (_, c) => String.fromCharCode(c)).split(/[\s#-]+/).filter(Boolean);
  const file = readFileSync(new URL('../CHANGELOG.md', import.meta.url), 'utf8'), page = await (await fetch(`http://localhost:${PORT}/`)).text();
  const shown = page.slice(page.indexOf('<h3>'), page.indexOf('<form method="dialog">'));
  assert.deepEqual(words(shown), words(file.slice(file.indexOf('## '))));
});
