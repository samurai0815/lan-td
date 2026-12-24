// Whole games, played by bots. Version 0.13.0 was much too easy, and nobody noticed: one water tower held until wave 16,
// and nothing but water won every game on hard.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ELEMENTS } from '../shared/data.ts';
import { run } from '../sim/run.ts';

test('one finished tower each does not hold for long, whatever its element', () => {
  for (const [players, latest] of [[1, 12], [4, 9]] as const) {
    for (const only of ELEMENTS.keys()) {
      const firstLoss = [1, 2, 3, 4, 5].map((seed) => run({ size: 4, players, seed, skill: 'strong', mustHave: [only], style: { focus: true, only, towers: 1 } }).lost.findIndex((n) => n > 0)).sort((a, b) => a - b);
      assert.ok(firstLoss[2] > 0 && firstLoss[2] <= latest, `${ELEMENTS[only].name}, ${players} player(s): first lives lost in waves ${firstLoss.join(', ')}`);
    }
  }
});

test('one element alone does not win on hard', () => {
  for (const only of ELEMENTS.keys()) {
    const won = [1, 2, 3].filter((seed) => run({ size: 4, players: 4, seed, difficulty: 'hard', mustHave: [only], style: { focus: true, only } }).won).length;
    assert.ok(won < 3, `${ELEMENTS[only].name}: ${won} of 3 games won`);
  }
});
