import assert from 'node:assert/strict';
import { test } from 'node:test';
import { TOWERS } from '../shared/data.ts';
import { Game, plotOrder } from '../shared/game.ts';
import { BUILD, createMap, MAP_SIZES, TRACK } from '../shared/map.ts';
import { decodeSnapshot, DIST_SCALE, encodeSnapshot } from '../shared/protocol.ts';

for (const size of MAP_SIZES) {
  test(`map ${size}: track is continuous and tracks never touch`, () => {
    const m = createMap(size);
    const n = m.cellX.length;
    for (let i = 1; i < n; i++) {
      assert.equal(Math.abs(m.cellX[i] - m.cellX[i - 1]) + Math.abs(m.cellY[i] - m.cellY[i - 1]), 1);
    }
    for (let i = 0; i < n; i++) {
      for (let j = i + 7; j < n; j++) {
        const gap = Math.max(Math.abs(m.cellX[i] - m.cellX[j]), Math.abs(m.cellY[i] - m.cellY[j]));
        assert.ok(gap >= 3, `cells ${i} and ${j} are only ${gap} apart`);
      }
    }
    assert.ok(n * DIST_SCALE < 65536, 'distance fits the snapshot format');
  });

  test(`map ${size}: entrance and exit are neighbours, halves are similar`, () => {
    const m = createMap(size), last = m.cellX.length - 1;
    assert.equal(m.cellX[0], 0);
    assert.equal(m.cellX[last], 0);
    assert.equal(m.cellY[0] - m.cellY[last], 3);
    assert.ok(Math.abs(m.centre - last / 2) / last < 0.1);
  });

  test(`map ${size}: every plot is the same size and in one piece`, () => {
    const m = createMap(size);
    const count = new Array<number>(size).fill(0);
    for (let t = 0; t < m.tile.length; t++) if (m.tile[t] === BUILD) count[m.plot[t]]++;
    assert.ok(Math.max(...count) - Math.min(...count) <= 1, count.join());
    for (let p = 0; p < size; p++) {
      const seen = new Set<number>([m.plot.indexOf(p)]);
      // Track may be crossed: a plot includes the strips on both sides of a track.
      for (const t of seen) {
        const x = t % m.dim, y = Math.floor(t / m.dim);
        for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
          const u = (y + dy) * m.dim + x + dx;
          if (x + dx >= 0 && x + dx < m.dim && m.plot[u] === p) seen.add(u);
        }
      }
      assert.equal(seen.size, count[p], `plot ${p} is split`);
    }
  });
}

test('plots are handed out once each', () => {
  for (const n of MAP_SIZES) assert.deepEqual([...plotOrder(n)].sort((a, b) => a - b), [...Array(n).keys()]);
});

function firstTile(g: Game, plot: number): [number, number] {
  const t = g.map.plot.indexOf(plot);
  return [t % g.map.dim, Math.floor(t / g.map.dim)];
}

test('building: own and open plots only, costs gold, no stacking', () => {
  const g = new Game(4);
  const a = g.addPlayer('a'), b = g.addPlayer('b');
  const [x, y] = firstTile(g, g.players[a].plot);
  assert.equal(g.build(b, 0, x, y), null);
  assert.ok(g.build(a, 0, x, y));
  assert.equal(g.players[a].gold, 200 - TOWERS[0].levels[0].cost);
  assert.equal(g.build(a, 0, x, y), null);
  const open = [0, 1, 2, 3].find((p) => !g.players.some((q) => q.plot === p))!;
  assert.ok(g.build(b, 1, ...firstTile(g, open)));
  assert.equal(g.build(a, 0, g.map.cellX[5], g.map.cellY[5]), null);
  assert.equal(g.map.tile[g.map.cellY[5] * g.map.dim + g.map.cellX[5]], TRACK);
});

test('undefended game is lost, and the same inputs give the same result', () => {
  const run = () => {
    const g = new Game(4);
    g.addPlayer('a');
    g.build(0, 0, ...firstTile(g, g.players[0].plot));
    g.start();
    while (g.phase === 'running') g.step();
    return [g.phase, g.tick, g.wave, g.players[0].gold];
  };
  const r = run();
  assert.equal(r[0], 'lost');
  assert.ok((r[3] as number) > 140, 'the tower earned gold');
  assert.deepEqual(run(), r);
});

test('snapshot survives the round trip', () => {
  const g = new Game(16, 500);
  g.addPlayer('a');
  g.build(0, 1, ...firstTile(g, g.players[0].plot));
  g.start();
  let shots: number[] = [];
  for (let i = 0; i < 40; i++) { g.step(); if (g.shots.length) shots = g.shots; }
  const s = decodeSnapshot(encodeSnapshot(g, shots));
  assert.equal(s.count, 500);
  assert.equal(s.tick, 40);
  assert.deepEqual([...s.shots], shots);
  g.creeps.forEach((c, i) => {
    assert.equal(s.id[i], c.id);
    assert.equal(s.kind[i], c.kind);
    assert.ok(Math.abs(s.dist[i] - c.dist) <= 0.5 / DIST_SCALE + 1e-3);
  });
});
