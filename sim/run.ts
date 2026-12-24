import { ALL_SPELLS, BOOK_COST, BOSS, CREEPS, ELEMENTS, SPELL_COST, TOWERS, WALKER, waveKind, WAVES, type Difficulty } from '../shared/data.ts';
import { Game, type Creep, type Tower } from '../shared/game.ts';
import type { MapSize } from '../shared/map.ts';
import { seeded } from '../shared/random.ts';
import { Bot, type Habit, type Skill, type Style, type Ware } from './bot.ts';

export interface Job {
  size: MapSize; players: number; seed: number;
  /** 'mixed' alternates weak, average and strong players. */
  skill?: Skill | 'mixed'; difficulty?: Difficulty; healthFactor?: number; lastBossFactor?: number; contributionShare?: number; ward?: number;
  /** What the bots may buy in the cottage; without it the cottage is closed. */
  wares?: Ware[];
  habit?: Habit;
  /** How the bots build; without it they finish one tower after the other. */
  style?: Style;
  /** Elements that every bot takes. */
  mustHave?: number[];
  /** Every boss but the last has this element, with its power or without. */
  boss?: { element: number; power: boolean };
  /** Replaces the damage of every tower type while tuning. */
  damage?: number[];
}
export interface Result {
  won: boolean; wave: number; lives: number; livesShare: number; minutes: number;
  /** Lives lost while each wave was the newest one. */
  lost: number[];
  /** How far the best creep of each wave got, 0.5 = centre, 1 = escaped. */
  reach: number[];
  /** Every boss but the last: how far it got, 0.5 = centre; plus the share of its health that was left if it escaped. */
  bosses: number[];
  /** Lives per boss that it and its ghosts cost. */
  bossLives: number;
  /** Per tower type: sum over waves of its share of credit, and of its share of invested gold. */
  credit: number[]; gold: number[];
  /** Per plot: credit relative to the average player. */
  plots: [plot: number, share: number][];
  /** Best and worst player's credit, relative to the average. */
  spread: [number, number];
  peakCreeps: number;
  /** Share of all damage that spells did, and casts of each spell per player. */
  magic: number; casts: number[]; combined: number;
  /** Share of all gold in towers, spells and books that went into spells. */
  spent: number;
  /** Number of players who own each element. */
  owners: number[];
}

const MIX: Skill[] = ['weak', 'average', 'strong'];

export function run(job: Job): Result {
  const { size, players, seed, skill = 'average' } = job;
  job.damage?.forEach((d, k) => { TOWERS[k].damage = d; });
  const g = new Game({ size, difficulty: job.difficulty, seed, cottage: !!job.wares });
  g.healthFactor = job.healthFactor ?? 1;
  g.lastBossFactor = job.lastBossFactor ?? 1;
  g.contributionShare = job.contributionShare ?? g.contributionShare;
  g.ward = job.ward ?? g.ward;
  if (job.boss) {
    g.bossPowers = job.boss.power;
    g.waveElements.forEach((_, i) => { if (waveKind(i + 1) === BOSS) g.waveElements[i] = job.boss!.element; });
  }
  for (let i = 0; i < players; i++) g.addPlayer(`Bot ${i + 1}`);
  const bots = g.players.map((_, i) => new Bot(g, i, skill === 'mixed' ? MIX[(i + seed) % 3] : skill, seeded(seed * 1000 + i), job.mustHave, job.wares, job.habit, job.style));
  g.start();

  const startLives = g.lives;
  const lost = new Array<number>(WAVES + 1).fill(0);
  const reach = new Array<number>(WAVES + 1).fill(0), end = g.map.cellX.length - 2;
  const bosses = new Map<Creep, number>(), escaped = new Set<Creep>();
  const credit = TOWERS.map(() => 0), gold = TOWERS.map(() => 0);
  let before = new Map<Tower, number>(), wave = 0, peakCreeps = 0;
  const measure = () => {
    const towers = [...g.towers.values()];
    const delta = towers.map((t) => t.credit - (before.get(t) ?? 0));
    const allCredit = delta.reduce((a, b) => a + b, 0), allGold = towers.reduce((a, t) => a + t.invested, 0);
    if (allCredit > 0) towers.forEach((t, i) => {
      credit[t.kind] += delta[i] / allCredit;
      gold[t.kind] += t.invested / allGold;
    });
    before = new Map(towers.map((t) => [t, t.credit]));
  };
  while (g.phase === 'running') {
    for (const b of bots) b.act();
    const lives = g.lives;
    g.step();
    for (const c of g.creeps) {
      if (c.dist > reach[c.wave]) reach[c.wave] = c.dist;
      if (c.kind === WALKER || waveKind(c.wave) !== BOSS) continue;
      if (c.kind === BOSS) bosses.set(c, c.dist < end ? c.dist / end : 1 + c.hp / c.maxHp);
      if (c.dist >= end) escaped.add(c);
    }
    lost[g.wave] += lives - g.lives;
    peakCreeps = Math.max(peakCreeps, g.creeps.length);
    if (g.wave !== wave) { wave = g.wave; measure(); }
  }
  const average = g.players.reduce((sum, p) => sum + p.score, 0) / players;
  const price = (costs: number[], level: number) => costs.slice(0, level).reduce((a, b) => a + b, 0);
  const spells = g.players.reduce((sum, p) => sum + p.spells.reduce((s, level) => s + price(SPELL_COST, level), 0), 0);
  const shares = g.players.map((p) => p.score / average);
  return {
    won: g.phase === 'won', wave: g.wave, lives: g.lives, livesShare: g.lives / startLives, minutes: g.tick / 1200,
    lost, reach: reach.map((d) => Math.min(1, d / end)), bosses: [...bosses.values()], bossLives: [...escaped].reduce((sum, c) => sum + CREEPS[c.kind].lives, 0) / Math.max(1, bosses.size), credit, gold, plots: g.players.map((p, i) => [p.plot, shares[i]]),
    spread: [Math.max(...shares), Math.min(...shares)], peakCreeps,
    magic: 1 - [...g.towers.values()].reduce((sum, t) => sum + t.credit, 0) / (average * players),
    casts: ALL_SPELLS.map((_, s) => bots.reduce((sum, b) => sum + b.casts[s], 0) / players),
    spent: spells / ([...g.towers.values()].reduce((sum, t) => sum + t.invested, 0) + spells + g.players.reduce((sum, p) => sum + price(BOOK_COST, p.book?.level ?? 0), 0)),
    combined: bots.reduce((sum, b) => sum + b.combined, 0) / players,
    owners: ELEMENTS.map((_, e) => g.players.filter((p) => p.elements.includes(e)).length),
  };
}
