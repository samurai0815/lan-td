import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { test } from 'node:test';
import {
  AIR, ARMOUR, beats, BLAZE_SECONDS, BLESSING_SECONDS, blowOf, BOOK_COST, BOSS, CATACLYSM, CATACLYSM_DELAY, CATACLYSM_VALUE, CATACLYSMS, combination, COMBINE_SHARE, CREEPS, DARK, EARTH, elementFactor, ELEMENTS,
  FINAL_BOSS, FIRE, HEX_WEAKEN, LIGHT, NEUTRAL, SPELL_COOLDOWN, SPELL_COST, SPELL_SECONDS, SPELL_VALUE, TOWER_FACTOR, WALKER, WARDBANE_SECONDS, WAVES, SELL_REFUND, SPELLS, START_GOLD, startLives, TOWERS, WARD, WATER, waveBaseGold,
  CITADEL_OPEN_SECONDS, CITADEL_SPELL_CAP, CITADEL_WEAR, GHOSTS, HEAT_SLOW, HURRY_SECONDS, STRONG, TICKS_PER_SECOND, wardedAt, waveKillGold, waveKind, WEAK,
} from '../shared/data.ts';
import { Game, plotOrder, type Creep } from '../shared/game.ts';
import { BUILD, createMap, MAP_SIZES, type MapSize } from '../shared/map.ts';
import { BESTIARY } from '../shared/bestiary.ts';
import { CREEP_LOOKS } from '../client/sheets.ts';
import { filled, readGuide } from '../tools/guide.ts';
import { Recorder } from '../server/record.ts';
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
    assert.ok(n * DIST_SCALE < 0x8000, 'distance fits the snapshot format');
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

/** A running game in which every player owns the given elements. */
function game(players: number, elements: number[], size: MapSize = 4): Game {
  const g = new Game({ size });
  for (let i = 0; i < players; i++) g.addPlayer(`p${i}`);
  g.wave = 12; // all three picks are open
  g.players.forEach((_, i) => elements.forEach((e) => assert.ok(g.pick(i, e))));
  g.wave = 0;
  g.start();
  return g;
}
const kindOf = (name: string) => TOWERS.findIndex((t) => t.name === name);

test('building: own and open plots only, needs the elements, costs gold, no stacking', () => {
  const g = game(2, [FIRE]);
  const [x, y] = firstTile(g, g.players[0].plot);
  assert.equal(g.build(1, 0, x, y), null, 'plot of another player');
  assert.equal(g.build(0, kindOf('Water'), x, y), null, 'element not chosen');
  assert.ok(g.build(0, 0, x, y));
  assert.equal(g.players[0].gold, START_GOLD - 60);
  assert.equal(g.build(0, 0, x, y), null, 'tile is taken');
  const open = [0, 1, 2, 3].find((p) => !g.players.some((q) => q.plot === p))!;
  assert.ok(g.build(1, 0, ...firstTile(g, open)));
  assert.equal(g.build(0, 0, g.map.cellX[5], g.map.cellY[5]), null, 'on the track');
});

test('element picks open at waves 6 and 12, without repeats', () => {
  const g = new Game({ size: 4 });
  g.addPlayer('a');
  assert.ok(g.pick(0, FIRE));
  assert.equal(g.openPicks(0), 0);
  g.wave = 6;
  assert.ok(!g.pick(0, FIRE));
  assert.ok(g.pick(0, WATER));
  assert.equal(g.openPicks(0), 0);
});

test('the first element can be swapped until the first tower stands', () => {
  const g = new Game({ size: 4 });
  g.addPlayer('a');
  g.pick(0, FIRE);
  assert.ok(g.pick(0, WATER));
  assert.deepEqual(g.players[0].elements, [WATER]);
  g.start();
  assert.ok(g.build(0, kindOf('Water'), ...firstTile(g, g.players[0].plot)));
  assert.ok(!g.pick(0, EARTH));
  g.wave = 6;
  assert.ok(g.pick(0, EARTH), 'the second pick adds an element');
  assert.deepEqual(g.players[0].elements, [WATER, EARTH]);
  g.sell(0, 0);
  assert.ok(!g.pick(0, FIRE), 'no swapping with two elements');
});

test('lobby: free plots can be chosen, and nothing is built before the start', () => {
  const g = new Game({ size: 4 });
  g.addPlayer('a');
  g.addPlayer('b');
  assert.ok(!g.choosePlot(0, g.players[1].plot));
  assert.ok(g.choosePlot(0, 2));
  g.pick(0, FIRE);
  assert.equal(g.build(0, 0, ...firstTile(g, 2)), null);
  g.start();
  assert.ok(!g.choosePlot(0, 1));
  assert.ok(g.build(0, 0, ...firstTile(g, 2)));
});

test('every element beats one and is beaten by one', () => {
  assert.equal(new Set(ELEMENTS.map((_, e) => beats(e))).size, 6);
  ELEMENTS.forEach((_, e) => assert.equal(elementFactor(beats(e), e), WEAK));
});

test('selling refunds a share and frees the tile; helpers cannot sell', () => {
  const g = game(2, [FIRE]);
  const [x, y] = firstTile(g, g.players[0].plot);
  const t = g.build(0, 0, x, y)!;
  g.players[0].online = false;
  assert.ok(!g.sell(1, t.id), 'helper must not sell');
  g.players[1].gold = 500;
  assert.ok(g.upgrade(1, t.id), 'helper may upgrade while the owner is away');
  g.players[0].online = true;
  assert.equal(g.upgrade(1, t.id), null, 'owner is back');
  const before = g.players[0].gold;
  assert.ok(g.sell(0, t.id));
  assert.equal(g.players[0].gold, before + 180 * SELL_REFUND);
  assert.ok(g.canBuildAt(0, x, y));
});

test('gifts move gold and cannot create it', () => {
  const g = game(2, [FIRE]);
  assert.ok(g.gift(0, 1, 50));
  assert.deepEqual(g.players.map((p) => p.gold), [150, 250]);
  assert.ok(!g.gift(0, 1, 151));
  assert.ok(!g.gift(0, 1, -10));
  assert.ok(!g.gift(0, 0, 10));
});

test('kill gold is fully paid out, whatever the contribution', () => {
  const g = game(4, [FIRE, EARTH]);
  g.players.forEach((p) => { p.gold = 1e6; });
  // Only one player builds, so the cap on contribution gold applies.
  for (let t = 0, n = 0; n < 60; t++) {
    if (g.map.plot[t] === g.players[0].plot && g.build(0, kindOf('Magma'), t % g.map.dim, Math.floor(t / g.map.dim))) n++;
  }
  const gold = () => g.players.reduce((sum, p) => sum + p.gold, 0);
  const start = gold();
  while (g.phase === 'running' && g.wave < 3) g.step();
  assert.equal(g.lives, startLives(4));
  assert.ok(g.creeps.length === 0);
  const expected = 4 * (waveKillGold(1) + waveKillGold(2) + waveBaseGold(2) + waveBaseGold(3));
  assert.ok(Math.abs(gold() - start - expected) < 1e-3, `${gold() - start} instead of ${expected}`);
});

test('the ward protects creeps only until the centre', () => {
  const dealt = (dist: number) => {
    const g = game(1, [EARTH]);
    g.wave = 1;
    const c = Math.round(dist * (g.map.cellX.length - 1));
    const near = [...g.map.tile.keys()].filter((t) => g.map.tile[t] === BUILD)
      .find((t) => Math.hypot((t % g.map.dim) - g.map.cellX[c], Math.floor(t / g.map.dim) - g.map.cellY[c]) <= 1)!;
    g.build(0, kindOf('Earth'), near % g.map.dim, Math.floor(near / g.map.dim));
    (g as unknown as { addCreep(k: number, e: number, hp: number, b: number, d: number): void }).addCreep(0, FIRE, 1000, 0, c);
    g.step();
    return 1000 - g.creeps[0].hp;
  };
  assert.ok(dealt(0.8) > 0);
  assert.ok(Math.abs(dealt(0.2) / dealt(0.8) - WARD) < 1e-9);
});

test('undefended game is lost, and the same inputs give the same result', () => {
  const play = () => {
    const g = game(1, [FIRE]);
    g.build(0, 0, ...firstTile(g, g.players[0].plot));
    while (g.phase === 'running') g.step();
    return [g.phase, g.tick, g.wave, g.players[0].gold];
  };
  const r = play();
  assert.equal(r[0], 'lost');
  assert.deepEqual(play(), r);
});

test('statistics: all gold from waves and kills, and all damage', () => {
  const g = game(2, [WATER, FIRE]);
  const tile = firstTile(g, g.players[0].plot);
  assert.ok(g.build(0, 1, ...tile), 'a tower');
  const spent = START_GOLD - g.players[0].gold, hurt = new Map<number, number>();
  let dealt = 0;
  while (g.phase === 'running' && g.wave < 3) {
    g.step();
    for (const c of g.creeps) { dealt += (hurt.get(c.id) ?? c.maxHp) - c.hp; hurt.set(c.id, c.hp); }
  }
  const [a, b] = g.players;
  assert.ok(Math.abs(a.income - (a.gold - START_GOLD + spent)) < 1e-6 && a.income > 0, 'income of the first player');
  assert.ok(Math.abs(b.income - (b.gold - START_GOLD)) < 1e-6 && b.income > 0, 'income of the second player');
  assert.equal(b.damage, 0);
  assert.ok(a.damage >= dealt - 1e-6 && a.damage > 0, `${a.damage} of at least ${dealt}`); // the last hit on a creep is not seen here
  assert.ok(Math.abs(a.damage + b.damage - a.score - b.score) < 1e-6, 'credit is the same damage, shared out differently');
});

test('a boss comes first in its wave', () => {
  for (const wave of [5, WAVES]) {
    const g = game(8, [FIRE], 8);
    g.wave = wave - 1;
    while (g.wave < wave) g.step();
    g.step();
    assert.deepEqual(g.creeps.map((c) => c.kind), [waveKind(wave)]);
  }
});

test('the next wave comes early when everyone calls it, but only on an empty map', () => {
  const g = game(2, [FIRE]);
  const until = () => g.secondsToNextWave;
  g.hurry(0);
  g.step();
  assert.ok(until() > HURRY_SECONDS, 'one of two is not enough');
  g.hurry(0);
  g.hurry(1);
  g.step();
  assert.ok(until() > HURRY_SECONDS, 'the first one took it back');
  g.players[0].online = false;
  g.step();
  assert.equal(until(), HURRY_SECONDS, 'who left does not count');
  while (!g.wave) g.step();
  assert.ok(!g.canHurry && !g.isEager(1), 'a new wave starts with nobody ready');
  g.hurry(1);
  g.step();
  assert.ok(until() > HURRY_SECONDS, 'not while monsters are there');
});

test('late joiners get gold for what they missed', () => {
  const g = game(1, [FIRE]);
  const early = g.addPlayer('early');
  assert.equal(g.players[early].gold, START_GOLD);
  while (g.phase === 'running' && g.wave < 2) g.step();
  assert.ok(g.players[g.addPlayer('late')].gold > START_GOLD);
});

test('snapshot survives the round trip', () => {
  const g = new Game({ size: 16, stress: 500 });
  g.addPlayer('a');
  g.build(0, kindOf('Swamp'), ...firstTile(g, g.players[0].plot));
  g.start();
  let shots: number[] = [];
  for (let i = 0; i < 40; i++) { g.step(); if (g.shots.length) shots = g.shots; }
  const s = decodeSnapshot(encodeSnapshot(g, shots));
  assert.equal(s.count, 500);
  assert.equal(s.tick, 40);
  assert.ok(shots.length > 0);
  assert.deepEqual([...s.shots], shots);
  g.creeps.forEach((c, i) => {
    assert.equal(s.id[i], c.id);
    assert.equal(s.kind[i], c.kind);
    assert.equal(s.element[i], c.element);
    assert.equal(s.slowed[i], c.slowUntil > g.tick ? 1 : 0);
    assert.ok(Math.abs(s.dist[i] - c.dist) <= 0.5 / DIST_SCALE + 1e-3);
  });
});

test('the showcase has every tower at every level and keeps every creep on the map', () => {
  for (const size of MAP_SIZES) {
    const g = new Game({ size, stress: 108, showcase: true });
    g.addPlayer('a');
    g.start();
    g.buildShowcase();
    assert.equal(new Set([...g.towers.values()].map((t) => `${t.kind} ${t.level}`)).size, TOWERS.length * 3);
    for (let i = 0; i < 400; i++) g.step();
    assert.equal(g.phase, 'running');
    assert.equal(new Set(g.creeps.map((c) => `${c.kind} ${c.element}`)).size >= 30, true);
  }
});

test('sandbox: free towers, creeps on request, no waves by themselves and no defeat', () => {
  const g = new Game({ size: 4, sandbox: true });
  g.addPlayer('a');
  g.start();
  const gold = g.players[0].gold, [x, y] = firstTile(g, g.players[0].plot);
  assert.ok(g.build(0, kindOf('Eclipse'), x, y), 'without its elements');
  assert.equal(g.players[0].gold, gold);
  for (let i = 0; i < 100 * TICKS_PER_SECOND; i++) g.step();
  assert.equal(g.wave, 0);
  assert.equal(g.creeps.length, 0);

  assert.ok(!g.sandboxCreeps(7, 0, 1, 1, false));
  assert.ok(!g.sandboxCreeps(0, 0, 26, 1, false));
  for (let kind = 0; kind < 7; kind++) assert.ok(g.sandboxCreeps(kind, 2, 25, 1, true));
  g.step();
  assert.equal(new Set(g.creeps.map((c) => c.kind)).size, 7);
  assert.ok(g.creeps.every((c) => c.element === (c.kind === FINAL_BOSS ? NEUTRAL : 2) && c.dist >= g.map.centre));
  g.sandboxClear();
  assert.equal(g.creeps.length, 0);

  assert.ok(g.sandboxWave(20));
  assert.ok(g.sandboxWave(5), 'also backwards');
  for (let i = 0; i < 200 * TICKS_PER_SECOND; i++) g.step();
  assert.equal(g.phase, 'running', 'every creep got through');
  assert.ok(g.lives > 0);
  assert.ok(!new Game({ size: 4 }).sandboxWave(1), 'not in a real game');
});

test('the last wave: one boss without an element, guards of every element, and no second chance', () => {
  for (const players of [1, 8, 16]) {
    const g = new Game({ size: 16 });
    for (let i = 0; i < players; i++) g.addPlayer(String(i));
    g.start();
    g.wave = WAVES - 1;
    for (let i = 0; i < 80 * TICKS_PER_SECOND; i++) g.step();
    const boss = g.creeps.filter((c) => c.kind === FINAL_BOSS);
    assert.equal(g.wave, WAVES);
    assert.equal(boss.length, 1);
    assert.equal(new Set(g.creeps.map((c) => c.element)).size, 7);
    assert.ok(TOWERS.every((_, kind) => TOWER_FACTOR[kind][boss[0].element] === 1));
    g.creeps = boss;
    boss[0].dist = g.map.cellX.length - 2;
    for (let i = 0; i < TICKS_PER_SECOND; i++) g.step();
    assert.equal(g.phase, 'lost');
  }
});

test('the dark style has all pictures of the game', () => {
  const names = (folder: string) => readdirSync(new URL(`../client/assets/${folder}`, import.meta.url)).filter((n) => n.endsWith('.webp') && !/^(icons|frame|favicon)/.test(n)).sort();
  assert.deepEqual(names('dark/'), names(''));
});

test('every creep has a name and a picture, and all of them fit into a snapshot', () => {
  CREEPS.forEach(({ names }, kind) => names.forEach((name, element) => {
    assert.equal(!!name, !!CREEP_LOOKS[kind][element]?.width, `${kind}-${element}`);
    if (name) assert.ok(existsSync(new URL(`../client/assets/creep-${kind}-${element}.webp`, import.meta.url)));
  }));
  const g = new Game({ size: 4, sandbox: true });
  g.addPlayer('a');
  g.start();
  g.sandboxCreeps(FINAL_BOSS, 0, 25, 1, false);
  g.step();
  const s = decodeSnapshot(encodeSnapshot(g, []));
  assert.deepEqual([s.kind[0], s.element[0]], [FINAL_BOSS, NEUTRAL]);
});

test('the changelog starts with the current version', () => {
  const read = (name: string) => readFileSync(new URL(`../${name}`, import.meta.url), 'utf8');
  assert.equal(/^## (\S+)/m.exec(read('CHANGELOG.md'))![1], JSON.parse(read('package.json')).version);
});

test('the tables in the guide match the game; otherwise run `npm run guide`', () => {
  assert.equal(filled(readGuide()), readGuide());
});

const spellCreep = (id: number, kind: number, dist: number, element = NEUTRAL, hp = 1e5) => ({
  id, wave: 20, kind, element, hp, maxHp: hp, dist, bounty: 0,
  slow: 0, slowUntil: 0, slowBy: null, weaken: 0, weakenUntil: 0, weakenBy: null, stunUntil: 0, bareUntil: 0, wear: 0, banished: false, burns: [],
});
/** A game with creeps on the way out, and where they are. Creeps are of no element, so that nothing is strong or weak. */
function spellGame(options: { sandbox?: boolean; cottage?: boolean }, count = 40) {
  const g = new Game({ size: 4, ...options });
  for (const name of ['a', 'b', 'c']) g.addPlayer(name);
  g.start();
  const out = g.map.centre + 30, at = [g.map.cellX[out], g.map.cellY[out]] as const;
  g.creeps = Array.from({ length: count }, (_, id) => spellCreep(id, WALKER, out - 1));
  const seconds = (n: number) => { for (let i = 0; i < Math.round(n * TICKS_PER_SECOND); i++) g.step(); };
  const lost = () => g.creeps.reduce((sum, c) => sum + c.maxHp - c.hp, 0);
  return { g, at, out, seconds, lost };
}

test('spells: one per own element, bought level by level, and Cataclysm for all three', () => {
  const { g, at, seconds } = spellGame({ cottage: true }), [p] = g.players;
  p.gold = 5000;
  assert.ok(!g.learn(0, FIRE), 'not an own element');
  g.pick(0, FIRE);
  assert.ok(g.canChangeElement(0));
  assert.ok(!g.cast(0, FIRE, ...at), 'not learned');
  assert.ok(g.learn(0, FIRE) && !g.learn(0, WATER) && !g.learn(0, CATACLYSM) && !g.learn(0, 99));
  assert.ok(!g.canChangeElement(0), 'or the gold for the spell would be lost');
  assert.equal(p.gold, 5000 - SPELL_COST[0]);
  assert.equal(g.cast(0, FIRE, ...at, { level: 3, element: 0 })?.level, 0, 'the level that was bought, not the one that was asked for');
  assert.ok(!g.cast(0, FIRE, ...at), 'cooling down');
  assert.ok(!g.cast(1, FIRE, ...at), 'someone else has not learned it');
  g.creeps = [];
  seconds(SPELL_COOLDOWN);
  assert.ok(!g.cast(0, FIRE, NaN, 0) && !g.cast(0, FIRE, -1, 0), 'outside');
  assert.ok(g.cast(0, FIRE, ...at));

  p.elements.push(EARTH, DARK);
  for (const e of [FIRE, FIRE, EARTH, EARTH, EARTH, DARK, DARK]) assert.ok(g.learn(0, e));
  assert.ok(!g.learn(0, FIRE), 'mastered');
  assert.ok(!g.cast(0, CATACLYSM, ...at), 'one level is missing');
  assert.ok(g.learn(0, DARK));
  assert.equal(p.gold, 5000 - 3 * SPELL_COST.reduce((a, b) => a + b));
  assert.equal(g.cast(0, CATACLYSM, ...at, { level: 1, element: AIR })?.element, FIRE, 'of the first element');
  assert.ok(!g.cast(0, CATACLYSM, ...at));
  const without = spellGame({});
  without.g.pick(0, FIRE);
  assert.ok(!without.g.learn(0, FIRE), 'no cottage, no spells');
});

test('spells: every level does its damage, and what else it can do', () => {
  SPELL_VALUE.forEach((value, l) => {
    for (const spell of ELEMENTS.keys()) {
      const { g, at, seconds, lost } = spellGame({ sandbox: true });
      assert.ok(g.cast(0, spell, ...at, { level: l + 1, element: 0 }));
      seconds(BLAZE_SECONDS + 1);
      assert.equal(g.creeps.filter((c) => c.hp < c.maxHp).length, SPELLS[spell].limit[l]);
      const worth = value * SPELLS[spell].share;
      assert.ok(Math.abs(lost() - worth) < worth * 0.02, `${SPELLS[spell].name} ${l + 1} is worth ${worth}, was ${lost()}`);
      assert.equal(g.combinations.length, 0);
    }
    const count = (spell: number, test: (g: Game, c: Creep) => boolean, inbound = false) => {
      const { g, at, out, seconds } = spellGame({ sandbox: true }), { centre, cellX, cellY } = g.map;
      if (inbound) for (const c of g.creeps) c.dist = centre - 20;
      const place = inbound ? [cellX[centre - 20], cellY[centre - 20]] as const : at;
      g.creeps.push(spellCreep(99, BOSS, inbound ? centre - 20 : out));
      assert.ok(g.cast(0, spell, ...place, { level: l + 1, element: 0 }));
      seconds(0.2);
      return g.creeps.filter((c) => test(g, c)).length;
    };
    assert.equal(count(WATER, (g, c) => c.slowUntil > g.tick), SPELLS[WATER].limit[l]);
    assert.equal(count(DARK, (g, c) => c.weakenUntil > g.tick && c.weaken === HEX_WEAKEN[l]), SPELLS[DARK].limit[l]);
    assert.equal(count(AIR, (_, c) => c.dist < 5 && c.kind !== BOSS), SPELLS[AIR].limit[l]);
    assert.equal(count(LIGHT, (g, c) => c.bareUntil > g.tick, true), SPELLS[LIGHT].limit[l]);
  });
  const { g, seconds, at, out } = spellGame({ sandbox: true }, 1);
  g.cast(0, AIR, ...at);
  seconds(0.1);
  assert.ok(g.creeps[0].dist < 1);
  g.creeps[0].dist = out;
  g.cast(0, AIR, ...at);
  seconds(0.1);
  assert.ok(g.creeps[0].dist > out - 1, 'nobody goes back twice');
  assert.ok(!g.cast(0, FIRE, ...at, { level: 4, element: 0 }) && !g.cast(0, FIRE, ...at, { level: 0, element: 0 }), 'no such level');
});

test('spells: the ward does not weaken them, and they last until it comes back', () => {
  const { g, seconds } = spellGame({ sandbox: true }, 0), { cellX, cellY } = g.map, view = () => decodeSnapshot(encodeSnapshot(g, [])).warded[0];
  g.creeps = [spellCreep(0, WALKER, 5)];
  g.cast(0, EARTH, cellX[5], cellY[5], { level: 1, element: 0 });
  seconds(0.1);
  assert.ok(Math.abs(1e5 - g.creeps[0].hp - SPELL_VALUE[0] / SPELLS[EARTH].limit[0]) < 1);
  g.creeps = [spellCreep(0, WALKER, 5)];
  assert.ok(view());
  g.cast(0, LIGHT, cellX[5], cellY[5]);
  seconds(0.5);
  assert.ok(!view());
  seconds(WARDBANE_SECONDS);
  assert.ok(view());
});

test('combinations: every pair of elements, also with a teammate, but each spell only once', () => {
  const full = SPELL_VALUE.length;
  for (let a = 0; a < 6; a++) {
    for (let b = 0; b < 6; b++) {
      if (a === b) continue;
      const tower = combination(a, b), blow = blowOf(tower);
      assert.deepEqual([...TOWERS[tower].elements].sort(), [a, b].sort());
      const { g, at, seconds } = spellGame({ sandbox: true });
      const { dim } = g.map, near = [...g.map.tile.keys()].filter((i) => Math.hypot((i % dim) - at[0], Math.floor(i / dim) - at[1]) <= 3);
      const t = near.flatMap((i) => [0, 1, 2].map((p) => g.build(p, 0, i % dim, Math.floor(i / dim)))).find((t) => t)!;
      g.creeps = [];
      seconds(10); // nobody can be stunned at once
      g.cast(0, a, ...at, { level: full, element: 0 });
      g.cast(1, b, ...at, { level: full, element: 0 });
      g.creeps = Array.from({ length: 40 }, (_, id) => spellCreep(id, WALKER, g.map.centre + 30));
      // Only the combination may reach them.
      for (const s of g.waiting) s.hit.clear();
      seconds(0.1);
      assert.deepEqual(g.combinations.map((c) => [c.tower, ...c.players.toSorted()]), [[tower, 0, 1]]);
      if (blow.aura) assert.ok((blow.aura.type === 'speed' ? t.speedAura : t.damageAura)?.bonus === blow.aura.bonus[2], TOWERS[tower].name);
      if (blow.stun) assert.equal(g.creeps.filter((c) => c.stunUntil > g.tick).length, blow.limit);
      if (blow.burn) assert.ok(g.creeps.filter((c) => c.burns.length).length >= blow.limit);
      seconds(BLESSING_SECONDS);
      assert.ok(!t.speedAura && !t.damageAura, 'a blessing ends');
    }
  }
  const { g, at, seconds, lost } = spellGame({ sandbox: true });
  g.cast(0, WATER, ...at, { level: 1, element: 0 });
  g.cast(1, FIRE, ...at, { level: 3, element: 0 });
  g.cast(2, FIRE, ...at, { level: 3, element: 0 });
  seconds(0.1);
  assert.deepEqual(g.combinations.map((c) => [TOWERS[c.tower].name, ...c.players]), [['Steam', 0, 1]], 'only once');
  const frost = SPELL_VALUE[0] * SPELLS[WATER].share, steam = blowOf(combination(FIRE, WATER)).share * COMBINE_SHARE * (SPELL_VALUE[0] + SPELL_VALUE[2]);
  assert.ok(Math.abs(lost() - frost - steam) < 1, `frost and steam should do ${frost + steam}, was ${lost()}`);
  assert.ok(g.players[0].score > 0 && g.players[1].score > 0, 'both get the credit');
  g.cast(0, WATER, at[0] + 9, at[1], { level: 3, element: 0 });
  seconds(0.1);
  assert.equal(g.combinations.length, 1, 'too far away');
  seconds(SPELL_SECONDS);
  g.cast(0, WATER, ...at, { level: 3, element: 0 });
  seconds(0.1);
  assert.equal(g.combinations.length, 1, 'too late');
});

test('cataclysm: fixed damage, by the first element', () => {
  CATACLYSMS.forEach((blow, element) => {
    const { g, at, out, seconds, lost } = spellGame({ sandbox: true });
    g.creeps.push(spellCreep(99, BOSS, out - 1, NEUTRAL, 2e5));
    assert.equal(g.cast(0, CATACLYSM, ...at, { level: 1, element })?.element, element);
    seconds(CATACLYSM_DELAY - 0.1);
    assert.equal(lost(), 0, 'still in the air');
    seconds(BLAZE_SECONDS + 1);
    assert.equal(g.creeps.filter((c) => c.hp < c.maxHp).length, blow.limit, blow.name);
    assert.ok(Math.abs(lost() - CATACLYSM_VALUE * blow.share) < CATACLYSM_VALUE * 0.02, `${blow.name} ${lost()}`);
    if (blow.strongest) assert.ok(g.creeps.find((c) => c.kind === BOSS)!.hp < 2e5);
    assert.equal(g.combinations.length, 0, 'it never combines');
  });
});

test('bosses: every one in a game has another element, and is weak to the one that beats it', () => {
  const seen = new Set<number>();
  for (let seed = 1; seed <= 200; seed++) {
    const { waveElements } = new Game({ size: 4, seed });
    const bosses = waveElements.filter((_, i) => waveKind(i + 1) === BOSS);
    assert.equal(bosses.length, 4);
    assert.equal(new Set(bosses).size, 4, `seed ${seed}: ${bosses}`);
    for (const e of bosses) seen.add(e);
    for (let block = 0; block < 4; block++) assert.equal(new Set(waveElements.slice(block * 6, block * 6 + 6)).size, 6, 'every element once in six waves');
    assert.equal(waveElements[WAVES - 1], NEUTRAL);
  }
  assert.equal(seen.size, 6, 'every boss turns up in some game');
  ELEMENTS.forEach((_, tower) => {
    const { g, at, out, seconds } = spellGame({ sandbox: true }, 0), hurt = (element: number) => {
      g.bossPowers = false;
      g.creeps = [spellCreep(0, BOSS, out, element)];
      g.cast(0, tower === AIR ? EARTH : tower, ...at, { level: 1, element: 0 });
      seconds(BLAZE_SECONDS + 1);
      return 1e5 - g.creeps[0].hp;
    };
    if (tower !== AIR) assert.ok(Math.abs(hurt(beats(tower)) / hurt(NEUTRAL) - STRONG) < 0.01, 'spells'); // Banish does not work on bosses
    assert.equal(TOWER_FACTOR[tower][beats(tower)], STRONG);
  });
});

test('bosses: each one has its power', () => {
  const boss = (element: number, at?: number, powers = true) => {
    const { g, out, seconds } = spellGame({ sandbox: true }, 0);
    g.bossPowers = powers;
    g.creeps = [spellCreep(0, BOSS, at ?? out, element)];
    return { g, c: g.creeps[0], out, seconds };
  };
  { // Infernal: a tower next to it shoots less often
    const shots = (powers: boolean) => {
      const { g, c } = boss(FIRE, undefined, powers), { cellX, cellY, centre, dim, plot } = g.map;
      const tile = plot.findIndex((p) => p === g.players[0].plot), x = tile % dim, y = Math.floor(tile / dim);
      const start = cellX.findIndex((_, i) => i > centre && Math.hypot(cellX[i] - x, cellY[i] - y) < 3);
      assert.ok(start > 0 && g.build(0, AIR, x, y), 'a tower near the track');
      let n = 0;
      for (let i = 0; i < 200; i++) { c.dist = start; g.step(); n += g.shots.length / 2; }
      return n;
    };
    assert.ok(Math.abs(shots(true) / shots(false) - (1 - HEAT_SLOW)) < 0.05, 'towers in the heat are slower');
  }
  { // Leviathan
    const { c, seconds } = boss(WATER);
    c.hp = 5e4;
    seconds(5);
    const healed = c.hp;
    assert.ok(healed > 5e4, 'it heals');
    c.burns = [{ by: { owner: 0, credit: 0 }, perSecond: 0, until: 1e9 }];
    seconds(5);
    assert.equal(c.hp, healed, 'not while it burns');
  }
  { // Golem: a spell shows the armour, because it always does the same damage
    const hurt = (hp: number) => {
      const { g, out, c, seconds } = boss(EARTH);
      c.hp = hp;
      g.cast(0, DARK, g.map.cellX[Math.round(out)], g.map.cellY[Math.round(out)], { level: 1, element: 0 });
      seconds(1);
      return hp - c.hp;
    };
    assert.ok(Math.abs(hurt(9e4) / hurt(4e4) - ARMOUR) < 0.01, 'the armour is gone at half its health');
  }
  { // Roc
    const way = (powers: boolean) => { const { c, seconds } = boss(AIR, 2, powers); seconds(10); return c.dist - 2; };
    assert.ok(way(true) > way(false) * 1.15 && way(true) < way(false) * 1.35, 'it is faster in dashes');
  }
  { // Seraph
    const { g, c } = boss(LIGHT), { centre } = g.map, last = g.map.cellX.length - 1, at = (out: number) => { c.dist = centre + out * (last - centre); return g.warded(c); };
    assert.deepEqual([at(-0.1), at(0.1), at(0.4), at(0.7)], [true, false, true, false], 'the ward comes back once');
    at(0.4);
    c.bareUntil = 1e9;
    assert.equal(g.warded(c), false, 'Wardbane takes it');
    assert.equal(wardedAt(BOSS, DARK, centre + 0.4 * (last - centre), centre, last, true), false, 'only the Seraph');
  }
  { // Reaper
    const { g, c } = boss(DARK), gold = g.players[0].gold;
    c.hp = 0;
    g.step();
    assert.equal(g.creeps.length, GHOSTS);
    for (const ghost of g.creeps) {
      assert.equal(CREEPS[ghost.kind].names[ghost.element], 'Spirits');
      assert.ok(Math.abs(ghost.dist - c.dist) < 3 && ghost.bounty === 0);
    }
    assert.equal(g.players[0].gold, gold);
  }
});

test('books: one per player, for all their towers', () => {
  const g = new Game({ size: 4, cottage: true, seed: 3 });
  g.addPlayer('a');
  g.addPlayer('b');
  g.start();
  g.pick(0, FIRE);
  const [p] = g.players, { map } = g;
  p.gold = 5000;
  const tiles = [...map.plot.keys()].filter((t) => map.plot[t] === p.plot && map.tile[t] === BUILD);
  const build = (t: number) => g.build(0, FIRE, t % map.dim, Math.floor(t / map.dim))!;
  const early = build(tiles[0]), cells = early.cells.length;
  for (let i = 0; i < 3; i++) assert.ok(g.study(0, 'range'));
  assert.ok(!g.study(0, 'range'), 'three levels');
  assert.ok(!g.study(0, 'speed'), 'only one book');
  assert.ok(early.cells.length > cells, 'towers that stand there already see further');
  assert.equal(p.gold, 5000 - 60 - BOOK_COST.reduce((a, b) => a + b));
  assert.equal(g.players[1].book, null);
});

test('games are written down without names', async () => {
  const folder = mkdtempSync(join(tmpdir(), 'lan-td-'));
  try {
    const g = new Game({ size: 4, seed: 5 }), recorder = new Recorder(g, pathToFileURL(`${folder}/games/`), 'x');
    g.addPlayer('Somebody');
    g.start();
    g.pick(0, FIRE);
    const { map } = g, tile = [...map.plot.keys()].find((t) => map.plot[t] === g.players[0].plot && map.tile[t] === BUILD)!;
    assert.ok(g.build(0, FIRE, tile % map.dim, Math.floor(tile / map.dim)));
    while (g.wave < 3) { g.step(); recorder.step(); }
    await recorder.saved();
    const files = readdirSync(`${folder}/games`);
    assert.equal(files.length, 1);
    const text = readFileSync(`${folder}/games/${files[0]}`, 'utf8'), { waves, result } = JSON.parse(text);
    assert.ok(!text.includes('Somebody'), 'no names');
    assert.deepEqual([result, waves.length, waves[0].players[0].towers], ['running', 3, { Fire: [1, 0, 0] }]);
    assert.ok(waves[2].reach > 0.3, `reach ${waves[2].reach}`);
  } finally { rmSync(folder, { recursive: true }); }
});

test('every creep has a short text', () => {
  CREEPS.forEach(({ names }, kind) => names.forEach((name, element) => {
    if (!name) return;
    const [one, text] = BESTIARY[kind][element];
    assert.ok(one && text.endsWith('.') && text.length < 75, `${name}: ${text}`);
  }));
});

test('the last boss keeps its ward until two spells combine', () => {
  const start = (cottage = true) => {
    const s = spellGame({ sandbox: cottage }, 0), boss = spellCreep(0, FINAL_BOSS, s.out);
    s.g.creeps = [boss];
    return { ...s, boss, cast: (spell: number) => { const i = Math.round(boss.dist); return s.g.cast(0, spell, s.g.map.cellX[i], s.g.map.cellY[i]); } };
  };
  const { g, seconds, boss, cast } = start();
  assert.ok(g.warded(boss), 'also on the way out');
  cast(LIGHT);
  seconds(1);
  assert.ok(g.warded(boss), 'Wardbane alone is not enough');
  cast(FIRE);
  seconds(0.2);
  assert.ok(!g.warded(boss));
  seconds(CITADEL_OPEN_SECONDS - 0.5);
  assert.ok(!g.warded(boss));
  seconds(1);
  assert.ok(g.warded(boss), 'it comes back');
  assert.ok(!start(false).g.warded(start(false).boss), 'no spells, no ward on the way out');

  const worn = (kind: number) => {
    const { g, seconds, boss } = start(), { dim, tile } = g.map, cell = Math.round(boss.dist);
    boss.hp = boss.maxHp = 400;
    const spot = [...tile.keys()].filter((i) => tile[i] === BUILD).sort((a, b) => Math.hypot((a % dim) - g.map.cellX[cell + 3], Math.floor(a / dim) - g.map.cellY[cell + 3]) - Math.hypot((b % dim) - g.map.cellX[cell + 3], Math.floor(b / dim) - g.map.cellY[cell + 3])).slice(0, 4);
    for (const i of spot) for (const p of [0, 1, 2]) g.build(p, kind, i % dim, Math.floor(i / dim));
    let open = false;
    for (let i = 0; i < 400; i++) { seconds(0.05); open ||= boss.hp > 0 && !g.warded(boss); }
    assert.ok(boss.hp < (1 - 2 * CITADEL_WEAR) * boss.maxHp, `${boss.hp} left`);
    return open;
  };
  assert.ok(worn(combination(FIRE, LIGHT)), 'towers with two elements wear it down');
  assert.ok(!worn(EARTH), 'towers with one element do not');
});

test('no spell ends the last boss at once, and alone it is no weaker than the bosses before', () => {
  const fresh = (kind: number, wave: number) => {
    const g = new Game({ size: 4, sandbox: true });
    g.addPlayer('a');
    g.start();
    g.sandboxCreeps(kind, 0, wave, 1, true);
    g.step();
    return { g, boss: g.creeps[0] };
  };
  assert.ok(fresh(FINAL_BOSS, 25).boss.maxHp > fresh(BOSS, 20).boss.maxHp);
  assert.equal(fresh(FINAL_BOSS, 1).boss.maxHp, fresh(FINAL_BOSS, 25).boss.maxHp, 'the sandbox shows it at full strength');
  const left = (...spells: [spell: number, element: number][]) => {
    const { g, boss } = fresh(FINAL_BOSS, 25);
    for (const [spell, element] of spells) {
      const i = Math.round(boss.dist);
      assert.ok(g.cast(0, spell, g.map.cellX[i], g.map.cellY[i], { level: 3, element }));
      for (let t = 0; t < 2; t++) g.step();
    }
    for (let t = 0; t < 8 * TICKS_PER_SECOND; t++) g.step();
    return boss.hp / boss.maxHp;
  };
  CATACLYSMS.forEach(({ name }, element) => assert.ok(left([CATACLYSM, element]) >= 0.999 - CITADEL_SPELL_CAP, name));
  for (const { name, elements: [a, b] } of TOWERS) if (b !== undefined) assert.ok(left([a, 0], [b, 0]) > 0.6, name); // two spells, what they become, and more damage from some
});
