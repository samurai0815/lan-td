// Balance reports from simulated games. Usage: npm run balance -- <report> [--games n]
import { parseArgs } from 'node:util';
import { BOSS, COTTAGE_SCALING, CREEPS, DIFFICULTY, ELEMENTS, PLAYER_SCALING, playerScaling, SPELLS, TOWERS, WAVES, type Difficulty } from '../shared/data.ts';
import type { MapSize } from '../shared/map.ts';
import { MAGE, SENSIBLE, SPREAD, WARES } from './bot.ts';
import { runAll, stopPool } from './pool.ts';
import type { Job, Result } from './run.ts';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    games: { type: 'string', default: '140' },
    rounds: { type: 'string', default: '4' },
    size: { type: 'string' },
    players: { type: 'string' },
    health: { type: 'string', default: '1' },
    cottage: { type: 'boolean', default: false },
  },
});
const games = Number(values.games), healthFactor = Number(values.health);
const ALL_GROUPS: [MapSize, number][] = [[4, 4], [8, 8], [12, 10], [12, 12], [16, 16]];
/** `--size` picks one map. */
const GROUPS = ALL_GROUPS.filter(([size]) => !values.size || size === Number(values.size)).map(([size, n]): [MapSize, number] => [size, Number(values.players ?? n)]);
/**
 * How often average bots should win on normal. People who think about their towers are clearly better than these bots, most
 * of all alone, where nobody makes up for a bad choice.
 */
const target = (players: number): number => (players === 1 ? 0.4 : 0.55);
const wares = values.cottage ? WARES : undefined;

const mean = (list: number[]) => list.reduce((a, b) => a + b, 0) / list.length;
const pct = (x: number) => `${Math.round(x * 100)}%`.padStart(4);
const winRate = (r: Result[]) => mean(r.map((x) => (x.won ? 1 : 0)));
const batch = (n: number, job: Omit<Job, 'seed'>, from = 1): Job[] => Array.from({ length: n }, (_, i) => ({ ...job, seed: from + i }));
/** Runs several batches at once, so the processor stays busy until the end. */
async function runBatches(batches: Job[][]): Promise<Result[][]> {
  const all = await runAll(batches.flat());
  return batches.map((b) => all.splice(0, b.length));
}

const reports: Record<string, () => Promise<void>> = {
  /** Chance to win by group size, and how the plots compare. */
  async groups() {
    const results = await runBatches(GROUPS.map(([size, players]) => batch(games, { size, players, healthFactor, wares })));
    GROUPS.forEach(([size, players], g) => {
      const r = results[g];
      console.log(`\n${players} players on map ${size}: ${pct(winRate(r))} won, ${mean(r.map((x) => x.minutes)).toFixed(0)} min, `
        + `winners keep ${pct(mean(r.filter((x) => x.won).map((x) => x.livesShare)))} lives, up to ${Math.max(...r.map((x) => x.peakCreeps))} creeps`);
      const ends = new Array<number>(WAVES + 1).fill(0);
      for (const x of r) if (!x.won) ends[x.wave]++;
      console.log('  lost in wave: ' + (ends.map((n, w) => (n ? `${w}:${n}` : '')).filter(Boolean).join(' ') || '-'));
      console.log('  lives lost by wave: ' + Array.from({ length: WAVES }, (_, w) => mean(r.map((x) => x.lost[w + 1])).toFixed(0)).join(' '));
      console.log('  how far each wave gets:  ' + Array.from({ length: WAVES }, (_, w) => {
        const seen = r.filter((x) => x.reach[w + 1] > 0);
        return seen.length ? Math.round(mean(seen.map((x) => x.reach[w + 1])) * 100) : '-';
      }).join(' '));
      const plots: number[][] = Array.from({ length: size }, () => []);
      for (const x of r) for (const [p, share] of x.plots) plots[p].push(share);
      console.log('  contribution by plot, outside to inside: ' + plots.map((p) => (p.length ? pct(mean(p)) : '   -')).join(' '));
      if (wares) console.log(`  spells did ${pct(mean(r.map((x) => x.magic)))} of the damage; casts per player: ` + [...SPELLS.map((s) => s.name), 'Cataclysm'].map((name, i) => `${name} ${mean(r.map((x) => x.casts[i])).toFixed(1)}`).join(', ') + `, combinations ${mean(r.map((x) => x.combined)).toFixed(1)}`);
      console.log(`  best player ${pct(mean(r.map((x) => x.spread[0])))}, weakest ${pct(mean(r.map((x) => x.spread[1])))} of the average`);
    });
  },

  /** How the ward decides between outer and inner plots. */
  async ward() {
    const list = [0.2, 0.3, 0.4, 0.5, 0.7, 1];
    const groups = [[4, 4], [8, 8], [12, 12]] as const;
    const results = await runBatches(list.flatMap((ward) => groups.map(([size, players]) => batch(games, { size, players, ward, healthFactor: Math.sqrt(ward) }))));
    list.forEach((ward, w) => groups.forEach(([, players], g) => {
      const r = results[w * groups.length + g], plots: number[][] = Array.from({ length: players }, () => []);
      for (const x of r) for (const [p, share] of x.plots) plots[p].push(share);
      console.log(`${String(ward).padEnd(4)} ${String(players).padStart(2)}p ${pct(winRate(r))} won: ${plots.map((p) => pct(mean(p))).join(' ')}`);
    }));
  },

  /** Contribution per gold of every tower, averaged over group sizes. 1 = average. */
  async towers() {
    const results = await runBatches(GROUPS.map(([size, players]) => [SENSIBLE, SPREAD].flatMap((style) => batch(Math.ceil(games / 4), { size, players, style }))));
    const table = results.map(efficiency);
    console.log('Tower'.padEnd(12) + GROUPS.map(([, n]) => `${n}p`.padStart(7)).join('') + '   mean');
    TOWERS.forEach((t, k) => console.log(t.name.padEnd(12) + table.map((e) => e[k].toFixed(2).padStart(7)).join('') + mean(table.map((e) => e[k])).toFixed(2).padStart(7)));
  },

  /**
   * Adjusts tower damage. Two things count half each: how far a team gets that builds nothing else, and the contribution
   * per gold in teams that mix, because an area tower is weak alone and good next to others. Single towers aim a
   * little lower, because they are cheap and available from the start.
   */
  async tune() {
    let damage = TOWERS.map((t) => t.damage);
    for (let round = 0; round < Number(values.rounds); round++) {
      const parts: { team: number; alone: number[]; gold: number[] }[] = [];
      for (const [size, players] of [[4, 1], [4, 4], [8, 8]] as [MapSize, number][]) {
        const n = Math.ceil(games / players ** 0.5), { team, alone } = await strengths(size, players, n, damage, 10000 * (round + 1));
        const [mixed] = await runBatches([batch(4 * n, { size, players, damage, wares, healthFactor: team }, 10000 * (round + 1))]);
        parts.push({ team, alone: alone.map((x) => (x.length ? mean(x) / team : 1)), gold: efficiency(mixed) });
      }
      const middle = (list: number[]) => Math.exp(mean(list.map(Math.log)));
      console.log(`round ${round + 1}: strength of mixed teams ${parts.map((p) => p.team.toFixed(2)).join(' ')}`);
      damage = damage.map((d, k) => {
        if (TOWERS[k].aura) return d;
        const alone = middle(parts.map((p) => p.alone[k])), gold = middle(parts.map((p) => p.gold[k])), goal = TOWERS[k].elements.length === 1 ? 0.8 : 0.95;
        const next = d * (goal / Math.sqrt(alone * gold)) ** 0.7;
        console.log(`  ${TOWERS[k].name.padEnd(11)}alone ${parts.map((p) => pct(p.alone[k])).join(' ')}, per gold ${parts.map((p) => pct(p.gold[k])).join(' ')}: damage ${d.toFixed(1)} -> ${next.toFixed(1)}`);
        return next;
      });
    }
  },

  /** Change of the chance to win per additional owner of an element, in randomly mixed teams; with --cottage including its spell. */
  async owners() {
    const spells = values.cottage ? [...SPELLS.keys()] : undefined;
    const [r] = await runBatches([batch(games, { size: 4, players: 4, healthFactor, wares: spells, habit: spells && MAGE })]);
    console.log(`${games} games, ${pct(winRate(r))} won. Change per owner:`);
    ownerEffect(r).forEach((slope, e) => console.log(`${ELEMENTS[e].name.padEnd(8)}${(slope * 100).toFixed(1).padStart(6)} points`));
  },

  /**
   * What the cottage is worth. Strength is the monster health at which a group still wins as often as it should, compared
   * to the same group without a cottage. 100% means that gold in the cottage is as good as gold in towers.
   */
  async wares() {
    const spells = [...SPELLS.keys()], groups = GROUPS.slice(0, values.size ? 1 : 2);
    const list: [string, Partial<Job>][] = [
      ['no cottage', {}], ['spells', { wares: spells }], ['spells first', { wares: spells, habit: MAGE }], ['books', { wares: ['speed', 'range'] }], ['everything', { wares: WARES }],
    ];
    const spread = 0.35, jobs = list.flatMap(([, options]) => groups.map(([size, players]) => {
      const same = options.wares ? playerScaling(size, players) / playerScaling(size, players, true) : 1;
      return batch(games, { size, players, ...options }, 9000).map((job, i) => ({ ...job, healthFactor: healthFactor * same * (1 - spread + (2 * spread * (i + 0.5)) / games) }));
    }));
    const results = await runBatches(jobs), health = jobs[0].map((j) => j.healthFactor!);
    const strength = (l: number, g: number) => crossing(health, results[l * groups.length + g].map((r) => r.won));
    list.forEach(([name], l) => groups.forEach(([, players], g) => {
      const r = results[l * groups.length + g];
      console.log(`${name.padEnd(14)}${String(players).padStart(2)}p strength ${pct(strength(l, g) / strength(0, g))} (${strength(l, g).toFixed(2)}), gold in spells ${pct(mean(r.map((x) => x.spent)))}, damage by spells ${pct(mean(r.map((x) => x.magic)))}, combinations ${mean(r.map((x) => x.combined)).toFixed(1)}, Cataclysm ${mean(r.map((x) => x.casts.at(-1)!)).toFixed(1)}`);
    }));
  },

  /** What the spell of each element is worth: teams that all own the element, with and without its spell. */
  async spells() {
    const [size, players] = GROUPS[0], spread = 0.35;
    const same = playerScaling(size, players) / playerScaling(size, players, true);
    const jobs = ELEMENTS.flatMap((_, e) => [undefined, [e]].map((some) => batch(games, { size, players, mustHave: [e], wares: some, habit: MAGE }, 9000)
      .map((job, i) => ({ ...job, healthFactor: healthFactor * (some ? same : 1) * (1 - spread + (2 * spread * (i + 0.5)) / games) }))));
    const results = await runBatches(jobs), health = jobs[0].map((j) => j.healthFactor!);
    ELEMENTS.forEach(({ name }, e) => {
      const [without, with_] = [0, 1].map((k) => crossing(health, results[e * 2 + k].map((r) => r.won))), r = results[e * 2 + 1];
      console.log(`${SPELLS[e].name.padEnd(9)} (${name}) ${players}p: strength ${pct(with_ / without)} (${without.toFixed(2)} -> ${with_.toFixed(2)}), won ${pct(winRate(results[e * 2]))} -> ${pct(winRate(r))}, gold ${pct(mean(r.map((x) => x.spent)))}, casts ${mean(r.map((x) => x.casts[e])).toFixed(1)}`);
    });
  },

  /**
   * Whether every boss is equally hard: how far it gets with its power and without,
   * where 100% plus the health it has left means that it escaped. `BOSS_POWERS` holds the health that
   * makes up for the difference.
   */
  async bosses() {
    const [size, players] = GROUPS[0];
    const results = await runBatches(ELEMENTS.flatMap((_, element) => [false, true].map((power) => batch(games, { size, players, healthFactor, wares, boss: { element, power } }, 7000))));
    ELEMENTS.forEach((_, e) => {
      const [without, with_] = [0, 1].map((k) => results[e * 2 + k]);
      const both = (value: (r: Result[]) => string) => `${value(without)} -> ${value(with_)}`, all = (r: Result[]) => r.flatMap((x) => x.bosses);
      console.log(`${CREEPS[BOSS].names[e].padEnd(10)}${players}p: gets ${both((r) => (mean(all(r)) * 100).toFixed(1))}% of the way, escapes ${both((r) => pct(mean(all(r).map((d) => (d > 1 ? 1 : 0)))))}, `
        + `costs ${both((r) => mean(r.map((x) => x.bossLives)).toFixed(2))} lives, won ${both((r) => pct(winRate(r)))}`);
    });
  },

  /** What different contribution shares do to the gap between players. */
  async gold() {
    const shares = [0, 0.25, 0.5, 1];
    for (const skill of ['average', 'mixed'] as const) {
      const results = await runBatches(shares.map((contributionShare) => batch(games, { size: 8, players: 8, contributionShare, healthFactor, skill })));
      console.log(`${skill} players`);
      shares.forEach((s, i) => console.log(`${pct(s)} by contribution: ${pct(winRate(results[i]))} won, best player ${pct(mean(results[i].map((r) => r.spread[0])))}, weakest ${pct(mean(results[i].map((r) => r.spread[1])))} of the average`));
    }
  },

  /**
   * Strength of teams that build only one type of tower, as a share of the strength of sensible teams that mix. Nothing
   * should be far above 100%: then one tower would be the whole game. With two elements, both orders are tried.
   */
  async only() {
    const [size, players] = GROUPS[0], { team, alone } = await strengths(size, players, games);
    console.log(`${players} players on map ${size}: sensible team ${team.toFixed(2)}`);
    TOWERS.forEach((t, k) => { if (alone[k].length) console.log(`${t.name.padEnd(12)}${alone[k].map((x) => pct(x / team)).join('  ')}`); });
  },

  /** How long a few towers hold if their owners then do nothing. One should not be enough for the first boss. */
  async lazy() {
    const groups = [[4, 1], ...GROUPS.slice(0, 2)] as [MapSize, number][], median = (list: number[]) => [...list].sort((a, b) => a - b)[list.length >> 1];
    const list = (['easy', 'normal', 'hard'] as const).flatMap((difficulty) => groups.flatMap(([size, players]) => [1, 2, 3].map((towers) => ({ difficulty, size, players, towers }))));
    const elements = [...ELEMENTS.keys()];
    const results = await runBatches(list.flatMap(({ towers, ...o }) => elements.map((only) => batch(Math.ceil(games / 6), { ...o, skill: 'strong' as const, mustHave: [only], style: { focus: true, only, towers } }))));
    list.forEach((o, i) => console.log(`${o.difficulty.padEnd(7)}${String(o.players).padStart(2)}p, ${o.towers} tower(s) each; first life lost / defeat in wave: `
      + elements.map((e) => { const r = results[i * 6 + e]; return `${ELEMENTS[e].name} ${median(r.map((x) => x.lost.findIndex((n) => n > 0) >>> 0).map((w) => Math.min(w, 99)))}/${median(r.map((x) => x.wave))}`; }).join('  ')));
  },

  /** Different ways to play, on every difficulty. */
  async styles() {
    const list = GROUPS.flatMap(([size, players]) => (Object.keys(DIFFICULTY) as Difficulty[]).flatMap((difficulty) => [SENSIBLE, SPREAD].map((style) => ({ size, players, difficulty, style }))));
    const results = await runBatches(list.map((o) => batch(games, { ...o, wares, healthFactor })));
    list.forEach((o, i) => console.log(`${String(o.players).padStart(2)}p ${o.difficulty.padEnd(7)}${o.style === SENSIBLE ? 'finishes towers' : 'spreads gold   '} ${pct(winRate(results[i]))} won, winners keep ${pct(mean(results[i].filter((x) => x.won).map((x) => x.livesShare)))} lives`));
  },

  async skills() {
    const list = (['weak', 'average', 'strong'] as const).flatMap((skill) => (Object.keys(DIFFICULTY) as Difficulty[]).map((difficulty) => ({ skill, difficulty })));
    const results = await runBatches(list.map((o) => batch(Math.ceil(games / 2), { size: 8, players: 8, ...o })));
    list.forEach((o, i) => console.log(`${o.skill.padEnd(8)} on ${o.difficulty.padEnd(7)}${pct(winRate(results[i]))} won, wave ${mean(results[i].map((r) => r.wave)).toFixed(1)}`));
  },

  /** Finds the health of the last boss that gives the target chance to win, all else equal. */
  async citadel() {
    const from = 0.5, to = 1.7;
    const jobs = GROUPS.map(([size, players]) => batch(games, { size, players, healthFactor, wares }, 5000).map((job, i) => ({ ...job, lastBossFactor: from + ((to - from) * (i + 0.5)) / games })));
    const results = await runBatches(jobs);
    GROUPS.forEach(([size, players], g) => {
      const quarter = (q: number) => pct(winRate(results[g].slice((q * games) / 4, ((q + 1) * games) / 4)));
      console.log(`${players} players on map ${size}: factor ${crossing(jobs[g].map((j) => j.lastBossFactor), results[g].map((x) => x.won), target(GROUPS[g][1])).toFixed(2)}, won from weak to strong: ${[0, 1, 2, 3].map(quarter).join(' ')}`);
    });
  },

  /** Finds the health factor that gives the target chance to win, for every group size. */
  async calibrate() {
    const sizes = values.size ? [Number(values.size) as MapSize] : ([4, 8, 12, 16] as MapSize[]);
    const points = sizes.flatMap((size) => PLAYER_SCALING[size].map(([players]) => ({ size, players })));
    const factor = points.map(() => 1), width = [0.5, 0.2];
    for (const w of width) {
      const jobs = points.map(({ size, players }, p) => batch(games, { size, players, wares }, 5000).map((job, i) => ({
        ...job, healthFactor: factor[p] * (1 - w + (2 * w * (i + 0.5)) / games),
      })));
      const results = await runBatches(jobs);
      results.forEach((r, p) => { factor[p] = crossing(jobs[p].map((j) => j.healthFactor), r.map((x) => x.won), target(points[p].players)); });
    }
    points.forEach(({ size, players }, p) => {
      const now = (wares ? COTTAGE_SCALING : PLAYER_SCALING)[size].find(([n]) => n === players)![1];
      console.log(`map ${size}, ${players} players: ${now} -> ${(now * factor[p]).toFixed(3)}`);
    });
  },
};

/** Monster health that sensible teams beat half of the time, and teams that build only one type of tower. */
async function strengths(size: MapSize, players: number, n: number, damage?: number[], seed = 3000): Promise<{ team: number; alone: number[][] }> {
  const plans = TOWERS.flatMap(({ elements: [a, b], aura }, only) => (aura ? [] : b === undefined ? [{ only, mustHave: [a] }] : [{ only, mustHave: [a, b] }, { only, mustHave: [b, a] }]));
  // Evenly spread from hopeless to trivial, so the share of games won tells where the middle is.
  const low = 0.25, high = 4, vary = (job: Partial<Job>) => batch(n, { size, players, damage, ...job }, seed).map((j, i) => ({ ...j, healthFactor: healthFactor * low * (high / low) ** ((i + 0.5) / n) }));
  const middle = (r: Result[]) => healthFactor * low * (high / low) ** winRate(r);
  const [team, ...rest] = await runBatches([vary({ wares }), vary({ wares }).map((j) => ({ ...j, seed: j.seed + 5000 })), ...plans.map(({ only, mustHave }) => vary({ mustHave, style: { focus: true, only } }))]);
  const alone = rest.slice(1).map(middle);
  return { team: middle([...team, ...rest[0]]), alone: TOWERS.map((_, k) => alone.filter((__, i) => plans[i].only === k)) };
}

/** Linear fit of won against the number of owners, per element. */
function ownerEffect(results: Result[]): number[] {
  const m = winRate(results);
  return ELEMENTS.map((_, e) => {
    const n = results.map((r) => r.owners[e]), avg = mean(n);
    return mean(n.map((x, i) => (x - avg) * ((results[i].won ? 1 : 0) - m))) / mean(n.map((x) => (x - avg) ** 2));
  });
}

function efficiency(results: Result[]): number[] {
  return TOWERS.map((_, k) => results.reduce((s, r) => s + r.credit[k], 0) / results.reduce((s, r) => s + r.gold[k], 0));
}

/** Logistic fit of won against health factor; returns where the target chance is met. */
function crossing(x: number[], won: boolean[], chance = 0.5): number {
  const m = mean(x);
  let a = 0, b = -5;
  for (let i = 0; i < 20000; i++) {
    let da = 0, db = 0;
    x.forEach((v, j) => {
      const err = (won[j] ? 1 : 0) - 1 / (1 + Math.exp(-(a + b * (v - m))));
      da += err; db += err * (v - m);
    });
    a += (0.5 * da) / x.length; b += (20 * db) / x.length;
  }
  const at = m + (Math.log(chance / (1 - chance)) - a) / b;
  return Math.max(Math.min(...x), Math.min(Math.max(...x), at));
}

const report = reports[positionals[0] ?? 'groups'];
if (!report) {
  console.error(`Reports: ${Object.keys(reports).join(', ')}`);
  process.exit(1);
}
await report();
await stopPool();
