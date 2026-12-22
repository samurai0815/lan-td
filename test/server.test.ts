// Runs the real server and plays through lobby, kick, pause and reconnect.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { after, before, test } from 'node:test';
import { WebSocket } from 'ws';
import type { ClientMessage, ServerMessage } from '../shared/protocol.ts';

type State = Extract<ServerMessage, { t: 'state' }>;
type Welcome = Extract<ServerMessage, { t: 'welcome' }>;
const PORT = 8097;
const server = spawn(process.execPath, ['--import', 'tsx', new URL('../server/main.ts', import.meta.url).pathname, '--port', String(PORT), '--size', '4'], { stdio: ['ignore', 'pipe', 'inherit'] });
before(() => new Promise((ok) => server.stdout.once('data', ok)));
after(() => { server.kill(); });

class Client {
  state!: State;
  welcome!: Welcome;
  snapshots = 0;
  kicked = false;
  private ws = new WebSocket(`ws://localhost:${PORT}`);
  constructor(readonly name: string) {
    this.ws.on('open', () => this.send({ t: 'hello', name, key: name }));
    this.ws.on('message', (data, binary) => {
      if (binary) { this.snapshots++; return; }
      const m = JSON.parse(String(data)) as ServerMessage;
      if (m.t === 'state') this.state = m;
      if (m.t === 'welcome') this.welcome = m;
      if (m.t === 'kicked') this.kicked = true;
    });
  }
  send(m: ClientMessage | { t: 'hello'; name: string; key: string }): void { this.ws.send(JSON.stringify(m)); }
  close(): void { this.ws.close(); }
  async until(what: string, check: () => boolean): Promise<void> {
    for (let i = 0; i < 150; i++) {
      if (this.state && this.welcome && check()) return;
      await new Promise((ok) => setTimeout(ok, 20));
    }
    assert.fail(`${this.name}: never saw "${what}"`);
  }
}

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
