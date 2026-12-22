// Computer players for balancing. They choose towers at random on purpose: a bot that
// only builds what it believes to be strong would hide weak and overpowered towers.
import { available, levelCost, STRONG, TICKS_PER_SECOND, TOWER_FACTOR, TOWERS } from '../shared/data.ts';
import { cellsInRange, type Game, type Tower } from '../shared/game.ts';
import { BUILD } from '../shared/map.ts';
import { shuffled, type Random } from '../shared/random.ts';

export type Skill = 'weak' | 'average' | 'strong';
const SKILL: Record<Skill, { tilesCompared: number; seconds: number; counter: number }> = {
  weak: { tilesCompared: 1, seconds: 8, counter: 0 },
  average: { tilesCompared: 3, seconds: 4, counter: 0.5 },
  strong: { tilesCompared: 10, seconds: 1, counter: 1 },
};

type Plan = { upgrade: number; cost: number } | { kind: number; tile: number; cost: number };

export class Bot {
  private readonly tiles: number[];
  private readonly elements: number[];
  private readonly taste: number[];
  private plan: Plan | null = null;
  private readonly offset: number;

  constructor(
    private readonly game: Game, private readonly player: number, private readonly skill: Skill,
    private readonly random: Random, mustHave: number[] = [],
  ) {
    const { map } = game;
    this.tiles = [];
    map.plot.forEach((p, t) => { if (p === game.players[player].plot && map.tile[t] === BUILD) this.tiles.push(t); });
    const others = shuffled([0, 1, 2, 3, 4, 5].filter((e) => !mustHave.includes(e)), random);
    this.elements = shuffled([...mustHave, ...others].slice(0, 3), random);
    this.taste = TOWERS.map(() => 0.5 + random());
    this.offset = Math.floor(random() * SKILL[skill].seconds * TICKS_PER_SECOND);
  }

  act(): void {
    const { game, player } = this;
    if ((game.tick + this.offset) % (SKILL[this.skill].seconds * TICKS_PER_SECOND) !== 0) return;
    while (game.openPicks(player) > 0) game.pick(player, this.elements[game.players[player].elements.length]);
    for (let i = 0; i < 5; i++) {
      this.plan ??= this.choose();
      if (game.players[player].gold < this.plan.cost) return;
      if ('upgrade' in this.plan) game.upgrade(player, this.plan.upgrade);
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
