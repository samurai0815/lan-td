// Fills the tables in GUIDE.md from shared/data.ts. Usage: npm run guide
import { readFileSync, writeFileSync } from 'node:fs';
import {
  BOSS, BOSS_POWERS, DASH_EVERY, DASH_SPEED, DASH_TILES, GHOSTS, HEAT_RADIUS, HEAT_SLOW, REGROW_SHARE,
  beats, BOOK_COST, BOOKS, BURN_SECONDS, CATACLYSMS, COMBINATIONS, CREEPS, ELEMENTS, ARMOUR, FINAL_BOSS, LEVEL_COST, NEUTRAL, LEVEL_DAMAGE, playerScaling, SPELL_COST, SPELLS, SPLASH_LIMIT, START_GOLD, TOWERS,
  waveBaseGold, waveGroups, waveHealth, waveKillGold, waveKind, WAVES, type TowerType,
} from '../shared/data.ts';

const FILE = new URL('../GUIDE.md', import.meta.url);
/** Contribution per gold in complete games of bots, 1 = average: the last column of `npm run balance -- towers`. */
const VALUE = [1.27, 0.94, 0.78, 0.78, 1.22, 0.90, 1.19, 1.27, 1.00, 0.96, 1.21, 1.41, 1.32, 0.80, 1.07, 1.27, 0.62, 0.69, 1.24, 1.33, 0.81];

const TOP = LEVEL_DAMAGE.length - 1;
const number = (n: number): string => Math.round(n).toLocaleString('en-US');
const round = (n: number): string => number(n < 1000 ? n : Math.round(n / 10) * 10);
const percent = (n: number): string => `${Math.round(n * 100)}%`;
const levels = (values: number[], unit = ''): string => values.join('/') + unit;
const table = (head: string[], rows: string[][]): string => [head, head.map((h) => (h.endsWith(' ') ? '---:' : '---')), ...rows].map((r) => `| ${r.map((c) => c.trim()).join(' | ')} |`).join('\n');

/** Damage per second against a lone creep. A burn is renewed there, so it never adds up. */
const alone = (t: TowerType, level: number): number => t.damage * LEVEL_DAMAGE[level] * (1 / t.cooldown + (t.burn ?? 0) / BURN_SECONDS);
/** The same against as many creeps as it can hit. */
const crowd = (t: TowerType, level: number): number => (t.damage * LEVEL_DAMAGE[level] * (1 + (t.burn ?? 0)) * (t.splash ? SPLASH_LIMIT : t.targets ?? 1)) / t.cooldown;

function special(t: TowerType): string {
  const share = (values: number[]) => levels(values.map((v) => Math.round(v * 100)), '%');
  return [
    t.aura && `towers in range ${t.aura.type === 'speed' ? 'shoot' : 'deal'} ${share(t.aura.bonus)} ${t.aura.type === 'speed' ? 'faster' : 'more damage'}`,
    t.splash && `hits up to ${SPLASH_LIMIT} within ${t.splash} tiles`,
    t.targets && `hits ${t.targets}`,
    t.slow && `slows by ${share(t.slow)}`,
    t.weaken && `target takes ${share(t.weaken)} more damage from everyone`,
    t.stun && `stuns for ${levels(t.stun, ' s')}, not bosses`,
    t.percent && `plus ${percent(t.percent)} of current health (bosses ${(t.percent * 20).toFixed(1)}%)`,
    t.burn && 'damage over time, stops healing',
    t.pierce && 'ignores armour',
  ].filter(Boolean).join('; ') || 'nothing, just fast';
}

const byValue = TOWERS.map((t, i) => ({ ...t, value: VALUE[i] })).sort((a, b) => b.value - a.value);
const sum = (values: number[]): number => values.reduce((a, b) => a + b, 0);
const waves = Array.from({ length: WAVES }, (_, i) => i + 1);

const parts: Record<string, () => string> = {
  costs: () => table(['Tower', 'Build ', 'Level 2 ', 'Level 3 ', 'All together '], [
    ['One element', ...LEVEL_COST.single.map(String), `**${number(sum(LEVEL_COST.single))}**`],
    ['Two elements', ...LEVEL_COST.dual.map(String), `**${number(sum(LEVEL_COST.dual))}**`],
  ]),
  towers: () => table(['Tower', 'Elements', 'Total cost ', 'Value for gold ', 'Damage/s, one monster ', 'Damage/s, full crowd ', 'Range ', 'Special (level 1/2/3)'], byValue.map((t) => [
    `**${t.name}**`, t.elements.map((e) => ELEMENTS[e].name).join(' + '), number(sum(t.elements.length === 1 ? LEVEL_COST.single : LEVEL_COST.dual)), percent(t.value),
    t.aura ? '-' : round(alone(t, TOP)), t.aura ? '-' : round(crowd(t, TOP)), String(t.range), special(t),
  ])),
  elements: () => table(['Element', 'Strong against', 'Weak against'], ELEMENTS.map((e, i) => [e.name, ELEMENTS[beats(i)].name, ELEMENTS.find((_, o) => beats(o) === i)!.name])),
  monsters: () => table(['Role', 'Speed (tiles/s) ', 'Lives lost ', 'Special'], CREEPS.map((c, i) => [c.role, String(c.speed), c.lives > 100 ? 'all' : String(c.lives),
    ['', 'fast', 'come in large numbers', `take ${percent(1 - ARMOUR)} less damage, unless the tower ignores armour`, 'heal the monsters around them', 'very tough, cannot be stunned, slowed only half as much',
      'comes first, but slowly, so its guards overtake it; no element is strong or weak against it'][i]])),
  families: () => table(['Element', ...CREEPS.slice(0, FINAL_BOSS).map((c) => c.role)], ELEMENTS.map((e, i) => [`**${e.name}**`, ...CREEPS.slice(0, FINAL_BOSS).map((c) => c.names[i])])),
  bosses: () => table(['Boss', 'Element', 'Weak against', 'What it does', 'What helps'], BOSS_POWERS.map((b, e) => [`**${CREEPS[BOSS].names[e]}**`, ELEMENTS[e].name, ELEMENTS.find((_, o) => beats(o) === e)!.name, ...[
    [`Towers within ${HEAT_RADIUS} tiles shoot ${percent(HEAT_SLOW)} slower`, 'Towers with a long range'],
    [`Heals ${percent(REGROW_SHARE)} of its health on the whole way`, 'Anything that burns: Dark, Magma, Wildfire, Plague, Blaze'],
    [`Has armour until half its health is gone: ${percent(1 - ARMOUR)} less damage`, 'Towers and spells that ignore armour, like Quake'],
    [`Dashes ${DASH_TILES} of every ${DASH_EVERY} tiles, ${DASH_SPEED} times as fast`, 'Slowing it. It works during the dash, too'],
    ['Has its ward again for a quarter of the way out', 'Wardbane, or towers near the centre and the exit'],
    [`Sets ${GHOSTS} ghosts free when it dies. They are of the light element`, 'Splash damage, and not killing it right at the exit'],
  ][e]])),
  waves: () => table(['Wave ', 'Monsters', 'Number ', 'Health each ', 'Gold per player '], waves.map((w) => {
    const groups = waveGroups(w, 8), health = waveHealth(w) * playerScaling(8, 8, false, w), last = waveKind(w) === FINAL_BOSS;
    return [String(w), groups.map((g) => (g.kind === FINAL_BOSS ? CREEPS[g.kind].names[NEUTRAL] : CREEPS[g.kind].role + (last ? ' of all elements' : ''))).join(' + '),
      groups.map((g) => g.count).join(' + '), groups.map((g) => round(health * g.health)).join(' + '), number(waveBaseGold(w) + waveKillGold(w))];
  })),
  spells: () => table(['Element', 'Spell', ...SPELL_COST.map((cost, i) => `Level ${i + 1} (${cost} gold)`)], SPELLS.map((s, e) => [ELEMENTS[e].name, `**${s.name}**`, ...s.text])),
  combinations: () => table(['Elements', 'Becomes', 'What it does'], COMBINATIONS.map((c, i) => { const t = TOWERS[ELEMENTS.length + i]; return [t.elements.map((e) => ELEMENTS[e].name).join(' + '), `**${t.name}**`, c.text]; })),
  cataclysms: () => table(['First element', 'Cataclysm', 'What it does'], CATACLYSMS.map((c, e) => [ELEMENTS[e].name, `**${c.name}**`, c.text])),
  books: () => table(['Book', 'Level 1 ', 'Level 2 ', 'Level 3 '], [
    [`**${BOOKS.speed.name}**: attack speed`, ...BOOKS.speed.bonus.map((b) => `+${percent(b)}`)],
    [`**${BOOKS.range.name}**: range in tiles`, ...BOOKS.range.bonus.map((b) => `+${b}`)],
    ['Price', ...BOOK_COST.map(String)],
  ]),
  income: () => `Over all ${WAVES} waves that is about **${number(Math.round((START_GOLD + sum(waves.map((w) => waveBaseGold(w) + waveKillGold(w)))) / 100) * 100)} gold per player**, `
    + `including the ${START_GOLD} you start with, if nothing escapes. Enough for about five fully upgraded towers with two elements.`,
};

/** The guide with fresh tables. */
export function filled(text: string): string {
  return text.replace(/(<!-- (\w+) -->\n)[^]*?(<!-- end -->)/g, (_, start, name, end) => `${start}${parts[name]()}\n${end}`);
}
export const readGuide = (): string => readFileSync(FILE, 'utf8');

if (process.argv[1]?.endsWith('guide.ts')) writeFileSync(FILE, filled(readGuide()));
