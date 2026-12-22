// Computer players for balancing. They choose towers at random on purpose: a bot that
// only builds what it believes to be strong would hide weak and overpowered towers.
import {
  available, BANISH, BANISH_LIMIT, BOOK_COST, CATACLYSM, CATACLYSM_BOSS_SHARE, CATACLYSM_LIMIT, CATACLYSM_SHARE, FROST, FROST_LIMIT, GOLEM, levelCost, SPELLS, STRONG, TICKS_PER_SECOND, TOWER_FACTOR, TOWERS, WARDBANE, WARDBANE_LIMIT,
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

/** What can be bought in the cottage: a spell, or the next level of a book. */
export type Ware = number | Book;
export const WARES: Ware[] = [...SPELLS.keys(), 'speed', 'range'];
/** Nobody spends more on one thing in the cottage than this part of what the towers have cost. */
const TOWERS_FIRST = 4;
/** How often a bot thinks of the cottage instead of its towers. */
const COTTAGE_VISITS = 0.25;

type Plan = { ware: Ware; cost: number } | { upgrade: number; cost: number } | { kind: number; tile: number; cost: number };

export class Bot {
  private readonly tiles: number[];
  private readonly elements: number[];
  private readonly taste: number[];
  private plan: Plan | null = null;
  readonly casts = SPELLS.map(() => 0);
  private readonly offset: number;
  private readonly book: Book | undefined;

  constructor(
    private readonly game: Game, private readonly player: number, private readonly skill: Skill,
    private readonly random: Random, mustHave: number[] = [], private readonly wares: Ware[] = WARES,
  ) {
    const { map } = game;
    this.tiles = [];
    map.plot.forEach((p, t) => { if (p === game.players[player].plot && map.tile[t] === BUILD) this.tiles.push(t); });
    const others = shuffled([0, 1, 2, 3, 4, 5].filter((e) => !mustHave.includes(e)), random);
    this.elements = shuffled([...mustHave, ...others].slice(0, 3), random);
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

  private choose(): Plan {
    const { game, player, random } = this;
    const own = [...game.towers.values()].filter((t) => t.owner === player);
    const wares = this.onSale();
    if (wares.length && random() < COTTAGE_VISITS) return wares[Math.floor(random() * wares.length)];
    const open = own.filter((t) => t.level < 2);
    if (own.length >= 4 && open.length && random() < 0.6) {
      const t = this.weighted(open, (o) => this.worth(o.kind) * o.cells.length);
      return { upgrade: t.id, cost: levelCost(t.kind)[t.level + 1] };
    }
    const auras = own.filter((t) => TOWERS[t.kind].aura).length;
    const { elements } = game.players[player];
    const kinds = TOWERS.map((_, k) => k).filter((k) => available(k, elements)
      && (!TOWERS[k].aura || own.length >= 6 * (auras + 1)));
    const dual = kinds.filter((k) => TOWERS[k].elements.length === 2);
    const kind = this.weighted(dual.length && random() < 0.7 ? dual : kinds, (k) => this.worth(k));
    return { kind, tile: this.bestTile(kind, own), cost: levelCost(kind)[0] };
  }

  private onSale(): { ware: Ware; cost: number }[] {
    const { game, player } = this, { spells, book } = game.players[player];
    if (!game.cottage) return [];
    const invested = [...game.towers.values()].reduce((sum, t) => sum + (t.owner === player ? t.invested : 0), 0);
    return this.wares.flatMap((ware) => {
      const cost = typeof ware === 'number' ? (spells[ware] === -1 && game.wave >= SPELLS[ware].wave ? SPELLS[ware].cost : undefined)
        : ware === this.book ? BOOK_COST[book?.level ?? 0] : undefined;
      return cost === undefined || cost * TOWERS_FIRST > invested ? [] : [{ ware, cost }];
    });
  }

  /** Looks at a few creeps and casts where a spell does the most, if that is enough. */
  private castSpells(): void {
    const { game, player, random } = this, { map, creeps } = game;
    if (!creeps.length) return;
    const place = (c: Creep) => Math.min(map.cellX.length - 1, Math.round(c.dist));
    for (let spell = 0; spell < SPELLS.length; spell++) {
      if (game.spellWait(player, spell) !== 0) continue;
      let best = 0, x = 0, y = 0;
      for (let i = 0; i < 2 * SKILL[this.skill].tilesCompared; i++) {
        const at = place(creeps[Math.floor(random() * creeps.length)]), cx = map.cellX[at], cy = map.cellY[at];
        const near = creeps.filter((c) => Math.hypot(map.cellX[place(c)] - cx, map.cellY[place(c)] - cy) <= SPELLS[spell].radius);
        const value = this.value(spell, near);
        if (value > best) { best = value; x = cx; y = cy; }
      }
      if (best >= 1 && game.cast(player, spell, x, y)) this.casts[spell]++;
    }
  }

  /** 1 = worth casting. */
  private value(spell: number, near: Creep[]): number {
    const { centre, cellX } = this.game.map, count = (test: (c: Creep) => boolean, limit: number) => Math.min(limit, near.filter(test).length);
    switch (spell) {
      case FROST: return count((c) => c.dist > 5, FROST_LIMIT) / 5 + (near.some((c) => c.kind === GOLEM) ? 1 : 0);
      case WARDBANE: return count((c) => c.dist < centre && c.dist > 5, WARDBANE_LIMIT) / 5 + (near.some((c) => c.kind === GOLEM && c.dist < centre) ? 1 : 0);
      // Only for those who are about to escape
      case BANISH: return count((c) => c.kind !== GOLEM && !c.banished && c.dist > cellX.length * 0.8, BANISH_LIMIT) / 2;
      case CATACLYSM: {
        const taken = near.map((c) => Math.min(c.hp / c.maxHp, c.kind === GOLEM ? CATACLYSM_BOSS_SHARE * 60 : CATACLYSM_SHARE)).sort((a, b) => b - a).slice(0, CATACLYSM_LIMIT);
        return taken.reduce((a, b) => a + b, 0) / 3;
      }
      default: return 0;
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
        : cellsInRange(map, x, y, range).length * (1 + auraAt(own, x, y));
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
