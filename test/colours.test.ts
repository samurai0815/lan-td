import assert from 'node:assert/strict';
import { test } from 'node:test';
import { colourOf, MY_COLOUR } from '../client/colours.ts';
import { createMap, MAP_SIZES } from '../shared/map.ts';

test('players of one colour are far apart, and nobody else is gold', () => {
  for (const size of MAP_SIZES) {
    const map = createMap(size), tiles: [x: number, y: number][][] = Array.from({ length: size }, () => []);
    map.plot.forEach((p, t) => { if (p >= 0) tiles[p].push([t % map.dim, Math.floor(t / map.dim)]); });
    const players = tiles.map((_, plot) => ({ plot })) as Parameters<typeof colourOf>[0];
    assert.equal(colourOf(players, 1, 1), MY_COLOUR);
    for (let a = 0; a < size; a++) {
      assert.notEqual(colourOf(players, a, -1), MY_COLOUR);
      for (let b = 0; b < a; b++) {
        if (colourOf(players, a, -1) !== colourOf(players, b, -1)) continue;
        const gap = Math.min(...tiles[a].flatMap(([x, y]) => tiles[b].map(([u, v]) => Math.hypot(x - u, y - v))));
        assert.ok(gap >= 8, `plots ${a} and ${b} on the map for ${size}: ${gap}`);
      }
    }
  }
});
