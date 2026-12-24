// Computer players for balancing. They choose towers at random on purpose: a bot that
// only builds what it believes to be strong would hide weak and overpowered towers.
import {
  AIR, ALL_SPELLS, available, blowOf, BOOK_COST, CATACLYSM, CATACLYSM_RADIUS, CATACLYSMS, combination, DARK, FINAL_BOSS, isBoss, levelCost, LIGHT, SPELL_COST, SPELLS, STRONG, TICKS_PER_SECOND, TOWER_FACTOR, TOWERS, WARD,
  type Book,
} from '../shared/data.ts';
import { cellsInRange, type Creep, type Game, type Tower } from '../shared/game.ts';
import { BUILD } from '../shared/map.ts';
import { shuffled, type Random } from '../shared/random.ts';

export type Skill = 'weak' | 'average' | 'strong';
const SKILL: Record<Skill, { tilesCompared: number; seconds: number; counter: number }> = {
  weak: { tilesCompared: 1, seconds: 8, counter: 0 },
  average: { tilesCompared: 3, seconds: 4, counter: 0.5 },
  strong: { tilesCompared: 10, seconds: 1, counter: 1 },
};

/** What can be bought in the cottage: the next level of an element's spell, or of a book. */
export type Ware = number | Book;
export const WARES: Ware[] = [...SPELLS.keys(), 'speed', 'range'];
/** How a bot treats the cottage. */
export interface Habit {
  /** How often it thinks of the cottage instead of its towers. */
  visits: number;
  /** It spends no more on one thing there than its towers have cost, divided by this. */
  towersFirst: number;
}
export const USUAL: Habit = { visits: 0.25, towersFirst: 4 };
/** Wants Cataclysm as soon as possible. */
export const MAGE: Habit = { visits: 0.8, towersFirst: 2 };

/** How a bot builds. */
export interface Style {
  /** Finishes a tower before it builds the next, like most people. Otherwise it spreads its gold. */
  focus: boolean;
  /** Builds nothing but this tower, or its elements' single towers until it is available. */
  only?: number;
  /** Stops for good after this many finished towers. */
  towers?: number;
}
export const SENSIBLE: Style = { focus: true };
export const SPREAD: Style = { focus: false };

type Plan = { ware: Ware; cost: number } | { upgrade: number; cost: number } | { kind: number; tile: number; cost: number };

export class Bot {
  private readonly tiles: number[];
  private readonly elements: number[];
  private readonly taste: number[];
  private plan: Plan | null = null;
  /** Per spell, and how many combinations this player finished. */
  readonly casts = ALL_SPELLS.map(() => 0);
  combined = 0;
  private readonly offset: number;
  private readonly book: Book | undefined;

  constructor(
    private readonly game: Game, private readonly player: number, private readonly skill: Skill,
    private readonly random: Random, mustHave: number[] = [], private readonly wares: Ware[] = WARES, private readonly habit = USUAL, private readonly style = SENSIBLE,
  ) {
    const { map } = game;
    this.tiles = [];
    map.plot.forEach((p, t) => { if (p === game.players[player].plot && map.tile[t] === BUILD) this.tiles.push(t); });
    const others = shuffled([0, 1, 2, 3, 4, 5].filter((e) => !mustHave.includes(e)), random);
    this.elements = style.only === undefined ? shuffled([...mustHave, ...others].slice(0, 3), random) : [...mustHave, ...others].slice(0, 3);
    this.book = this.wares.filter((w): w is Book => typeof w === 'string')[Math.floor(random() * 2)] ?? this.wares.find((w): w is Book => typeof w === 'string');
    this.taste = TOWERS.map(() => 0.5 + random());
    this.offset = Math.floor(random() * SKILL[skill].seconds * TICKS_PER_SECOND);
  }

  act(): void {
    const { game, player } = this;
    if ((game.tick + this.offset) % (SKILL[this.skill].seconds * TICKS_PER_SECOND) !== 0) return;
    while (game.openPicks(player) > 0) game.pick(player, this.elements[game.players[player].elements.length]);
    if (game.cottage) this.castSpells();
    for (let i = 0; i < 5; i++) {
      this.plan ??= this.choose();
      if (!this.plan) return;
      if (game.players[player].gold < this.plan.cost) return;
      if ('ware' in this.plan) {
        const { ware } = this.plan;
        if (typeof ware === 'number') game.learn(player, ware);
        else game.study(player, ware);
      } else if ('upgrade' in this.plan) game.upgrade(player, this.plan.upgrade);
      else {
        const { kind, tile } = this.plan, { dim } = game.map;
        const t = game.build(player, kind, tile % dim, Math.floor(tile / dim));
        if (t && (TOWERS[kind].percent || TOWERS[kind].range > 6)) game.setMode(player, t.id, 'strong');
      }
      this.plan = null;
    }
  }

  private choose(): Plan | null {
    const { game, player, random } = this;
    const own = [...game.towers.values()].filter((t) => t.owner === player);
    const open = own.filter((t) => t.level < 2);
    const { focus, only, towers = Infinity } = this.style;
    if (focus && own.length >= towers) return open.length ? this.raise(open[0]) : null;
    const wares = this.onSale();
    if (wares.length && random() < this.habit.visits) return wares[Math.floor(random() * wares.length)];
    // With a second element, single towers that were only just begun stay as they are.
    const begun = open.filter((t) => t.level > 0 || TOWERS[t.kind].elements.length === 2 || t.kind === only || game.players[player].elements.length === 1);
    if (focus && begun.length) return this.raise(begun.reduce((a, b) => (b.invested > a.invested ? b : a)));
    if (!focus && own.length >= 4 && open.length && random() < 0.6) {
      return this.raise(this.weighted(open, (o) => this.worth(o.kind) * o.cells.length));
    }
    const auras = own.filter((t) => TOWERS[t.kind].aura).length;
    const { elements } = game.players[player];
    const kinds = TOWERS.map((_, k) => k).filter((k) => available(k, elements)
      && (!TOWERS[k].aura || (only === undefined && own.length >= (focus ? 4 : 6) * (auras + 1))));
    if (only !== undefined) {
      const kind = available(only, elements) ? only : elements[0];
      return { kind, tile: this.bestTile(kind, own), cost: levelCost(kind)[0] };
    }
    const dual = kinds.filter((k) => TOWERS[k].elements.length === 2);
    const kind = this.weighted(dual.length && random() < 0.7 ? dual : kinds, (k) => this.worth(k));
    return { kind, tile: this.bestTile(kind, own), cost: levelCost(kind)[0] };
  }

  private raise(t: Tower): Plan {
    return { upgrade: t.id, cost: levelCost(t.kind)[t.level + 1] };
  }

  private onSale(): { ware: Ware; cost: number }[] {
    const { game, player } = this, { spells, book, elements } = game.players[player];
    if (!game.cottage) return [];
    const invested = [...game.towers.values()].reduce((sum, t) => sum + (t.owner === player ? t.invested : 0), 0);
    return this.wares.flatMap((ware) => {
      const cost = typeof ware === 'number' ? (elements.includes(ware) ? SPELL_COST[spells[ware]] : undefined)
        : ware === this.book ? BOOK_COST[book?.level ?? 0] : undefined;
      return cost === undefined || cost * this.habit.towersFirst > invested ? [] : [{ ware, cost }];
    });
  }

  /** Looks at a few creeps and casts where a spell does the most, if that is enough. Prefers a place where another element waits. */
  private castSpells(): void {
    const { game, player, random } = this, { map, creeps } = game;
    if (!creeps.length) return;
    const place = (c: Creep) => Math.min(map.cellX.length - 1, Math.round(c.dist));
    // Two spells together break the ward of the last boss, so everybody aims at it.
    const citadel = creeps.find((c) => c.kind === FINAL_BOSS && game.warded(c));
    for (const spell of ALL_SPELLS) {
      const level = game.spellLevel(player, spell);
      if (!level || game.spellWait(player, spell)) continue;
      // Spells that help towers belong where many of them shoot. Everyone can see where that is.
      const helps = spell === LIGHT || spell === DARK, guns = this.guns();
      const radius = spell === CATACLYSM ? CATACLYSM_RADIUS : SPELLS[spell].radius[level - 1];
      let best = 0, x = 0, y = 0;
      const consider = (cx: number, cy: number, factor: number) => {
        const near = creeps.filter((c) => Math.hypot(map.cellX[place(c)] - cx, map.cellY[place(c)] - cy) <= radius);
        const value = factor * (this.value(spell, level - 1, near) + (citadel && spell !== CATACLYSM && near.includes(citadel) ? 2 : 0)) * (helps ? 0.6 + 0.6 * guns(cx, cy) : 1);
        if (value > best) { best = value; x = cx; y = cy; }
      };
      if (spell !== CATACLYSM) for (const w of game.waiting) if (w.element !== spell) consider(w.x, w.y, blowOf(combination(w.element, spell)).limit ? 2 : 1 + 2 * guns(w.x, w.y));
      if (citadel) consider(map.cellX[place(citadel)], map.cellY[place(citadel)], 1);
      for (let i = 0; i < 2 * SKILL[this.skill].tilesCompared; i++) { const at = place(creeps[Math.floor(random() * creeps.length)]); consider(map.cellX[at], map.cellY[at], 1); }
      if (best < 1) continue;
      const waiting = game.waiting.some((w) => w.element !== spell && Math.hypot(w.x - x, w.y - y) <= Math.max(w.radius, radius));
      if (!game.cast(player, spell, x, y)) continue;
      this.casts[spell]++;
      if (waiting && spell !== CATACLYSM) this.combined++;
    }
  }

  /** How many towers reach a place, from 0 to 1 for the best place on the track. */
  private guns(): (x: number, y: number) => number {
    const { map, towers } = this.game, reach = new Float32Array(map.dim * map.dim);
    let most = 1;
    for (const t of towers.values()) for (const cell of t.cells) most = Math.max(most, reach[map.cellY[cell] * map.dim + map.cellX[cell]] += t.invested);
    return (x, y) => reach[Math.round(y) * map.dim + Math.round(x)] / most;
  }

  /** 1 = worth casting: about half of the creeps it could catch. */
  private value(spell: number, level: number, near: Creep[]): number {
    const { map: { centre, cellX }, tick } = this.game, bosses = near.filter((c) => isBoss(c.kind)).length;
    if (spell === CATACLYSM) {
      const { limit } = CATACLYSMS[this.game.players[this.player].elements[0]];
      return (2 * Math.min(limit, near.length)) / limit + (bosses ? 1 : 0);
    }
    const limit = SPELLS[spell].limit[level], share = (test: (c: Creep) => boolean) => (2 * Math.min(limit, near.filter(test).length)) / limit;
    switch (spell) {
      // They work on everyone, but do more where nobody has done the same.
      case DARK: return share((c) => c.weakenUntil <= tick) + (bosses ? 1 : 0);
      case LIGHT: return share((c) => this.game.warded(c)) + (near.some((c) => isBoss(c.kind) && c.dist < centre) ? 1 : 0);
      case AIR: return share((c) => !isBoss(c.kind) && !c.banished && c.dist > cellX.length * 0.5);
      default: return share(() => true) + (bosses ? 1 : 0);
    }
  }

  /** Personal taste, raised for towers that are strong against the coming wave. */
  private worth(kind: number): number {
    const next = this.game.waveElements[Math.min(this.game.wave, this.game.waveElements.length - 1)];
    const factor = TOWER_FACTOR[kind][next];
    return this.taste[kind] * (1 + (SKILL[this.skill].counter * (factor - 1)) / (STRONG - 1));
  }

  private bestTile(kind: number, own: Tower[]): number {
    const { map } = this.game, { range, aura } = TOWERS[kind];
    let best = -1, bestScore = -1;
    // Even an average player looks where an aura reaches many towers.
    const compare = SKILL[this.skill].tilesCompared * (aura ? 4 : 1);
    for (let i = 0; i < compare; i++) {
      let t: number, x = 0, y = 0, tries = 0;
      do {
        t = this.tiles[Math.floor(this.random() * this.tiles.length)];
        x = t % map.dim; y = Math.floor(t / map.dim);
      } while (!this.game.canBuildAt(this.player, x, y) && ++tries < 50);
      const score = aura
        ? own.reduce((sum, o) => sum + (Math.hypot(o.x - x, o.y - y) <= range ? o.invested : 0), 0)
        : cellsInRange(map, x, y, range).reduce((sum, c) => sum + (c < map.centre ? WARD : 1), 0) * (1 + auraAt(own, x, y));
      if (score > bestScore) { bestScore = score; best = t; }
    }
    return best;
  }

  private weighted<T>(list: T[], weight: (item: T) => number): T {
    const weights = list.map(weight);
    let r = this.random() * weights.reduce((a, b) => a + b, 0);
    for (let i = 0; i < list.length; i++) if ((r -= weights[i]) <= 0) return list[i];
    return list[list.length - 1];
  }
}

/** Bonus a new tower would get from the player's own auras. */
function auraAt(own: Tower[], x: number, y: number): number {
  let bonus = 0;
  for (const o of own) {
    const { aura, range } = TOWERS[o.kind];
    if (aura && Math.hypot(o.x - x, o.y - y) <= range) bonus = Math.max(bonus, aura.bonus[o.level]);
  }
  return bonus;
}
