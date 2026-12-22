// Starts a stress server and connects 16 simulated players who each fill their
// plot with towers. Reports how evenly snapshots arrive and what the server spends.
import { spawn } from 'node:child_process';
import { parseArgs } from 'node:util';
import { WebSocket } from 'ws';
import { TICKS_PER_SECOND, TICKS_PER_SNAPSHOT, TOWERS } from '../shared/data.ts';
import { BUILD, createMap } from '../shared/map.ts';
import { decodeSnapshot, type ServerMessage } from '../shared/protocol.ts';

const { values } = parseArgs({
  options: {
    clients: { type: 'string', default: '16' },
    creeps: { type: 'string', default: '500' },
    towers: { type: 'string', default: '40' },
    seconds: { type: 'string', default: '20' },
    port: { type: 'string', default: '8099' },
  },
});
const clientCount = Number(values.clients), towersEach = Number(values.towers), seconds = Number(values.seconds);

const server = spawn(process.execPath, [
  '--import', 'tsx', new URL('../server/main.ts', import.meta.url).pathname,
  '--size', '16', '--stress', values.creeps, '--port', values.port,
], { stdio: ['ignore', 'pipe', 'inherit'] });
process.on('exit', () => server.kill());
await new Promise((ok) => server.stdout.once('data', ok));

const map = createMap(16);
let measuring = false, bytes = 0, shots = 0, minCreeps = Infinity;
const gaps: number[] = [], tickAvg: number[] = [], tickMax: number[] = [];

const sockets = Array.from({ length: clientCount }, (_, n) => {
  const ws = new WebSocket(`ws://localhost:${values.port}`);
  ws.binaryType = 'arraybuffer';
  let built = false, last = 0, me = -1;
  ws.on('open', () => ws.send(JSON.stringify({ t: 'hello', name: `Bot ${n + 1}`, key: `bot-${n}` })));
  ws.on('message', (data, binary) => {
    if (measuring) bytes += binary ? (data as ArrayBuffer).byteLength : String(data).length;
    if (binary) {
      const now = performance.now();
      if (measuring && last) gaps.push(now - last);
      last = now;
      if (measuring && n === 0) {
        const s = decodeSnapshot(data as ArrayBuffer);
        shots += s.shots.length / 2;
        minCreeps = Math.min(minCreeps, s.count);
      }
      return;
    }
    const m = JSON.parse(data instanceof ArrayBuffer ? Buffer.from(data).toString() : String(data)) as ServerMessage;
    if (m.t === 'welcome') me = m.you;
    if (m.t !== 'state') return;
    if (measuring && n === 0) { tickAvg.push(m.tickAvg); tickMax.push(m.tickMax); }
    if (built) return;
    built = true;
    const own: number[] = [];
    map.plot.forEach((p, t) => { if (p === m.players[me].plot && map.tile[t] === BUILD) own.push(t); });
    for (let i = 0; i < towersEach; i++) {
      const t = own[Math.floor((i * own.length) / towersEach)];
      ws.send(JSON.stringify({ t: 'build', kind: i % TOWERS.length, x: t % map.dim, y: Math.floor(t / map.dim) }));
    }
  });
  return ws;
});

await new Promise((ok) => setTimeout(ok, 2000));
// Only the host's message counts, and any of them may have joined first.
for (const s of sockets) s.send(JSON.stringify({ t: 'start' }));
await new Promise((ok) => setTimeout(ok, 3000));
measuring = true;
await new Promise((ok) => setTimeout(ok, seconds * 1000));
measuring = false;

gaps.sort((a, b) => a - b);
const pct = (p: number) => gaps[Math.min(gaps.length - 1, Math.floor(gaps.length * p))].toFixed(1);
const expected = (seconds * clientCount * TICKS_PER_SECOND) / TICKS_PER_SNAPSHOT;
console.log(`${clientCount} players, ${clientCount * towersEach} towers, at least ${minCreeps} creeps, ${(shots / seconds).toFixed(0)} shots/s, ${seconds} s`);
console.log(`Snapshots received: ${gaps.length} of about ${expected}`);
console.log(`Gap between snapshots (ideal ${(1000 * TICKS_PER_SNAPSHOT) / TICKS_PER_SECOND} ms): median ${pct(0.5)}, 99% ${pct(0.99)}, max ${pct(1)} ms`);
console.log(`Traffic: ${((bytes * 8) / seconds / clientCount / 1e6).toFixed(2)} Mbit/s per player, ${((bytes * 8) / seconds / 1e6).toFixed(1)} Mbit/s total`);
console.log(`Server work per tick (budget ${1000 / TICKS_PER_SECOND} ms): average ${(tickAvg.reduce((a, b) => a + b) / tickAvg.length).toFixed(2)}, worst ${Math.max(...tickMax).toFixed(1)} ms`);
process.exit(0);
