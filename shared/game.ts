// The complete game rules, without network, graphics or clock. The server and
// the balance bots both drive this class.
import {
  available, BANISH, BANISH_LIMIT, BLAZE_SECONDS, BOOK_COST, CHILL, CHILL_SECONDS, combination, COMBINE_SHARE, elementFactor, FIRE, SPELL_SECONDS, SPELL_VALUE, STEAM_SLOW, STEAM_SLOW_SECONDS, bossCount, bookBonus, BURN_SECONDS, CATACLYSM, CATACLYSM_BOSS_SHARE, CATACLYSM_DELAY, CATACLYSM_LIMIT, CATACLYSM_SHARE, CONTRIBUTION_CAP, CONTRIBUTION_SHARE, CREEPS, DIFFICULTY, WARDBANE, WARDBANE_LIMIT, WARDBANE_SECONDS, BOSS, ELEMENTS, FINAL_BOSS, HEAL_RADIUS,
  FROST, FROST_LIMIT, FROST_SECONDS, FROST_SLOW, HEAL_SHARE, ARMOURED, ARMOUR, isBoss, LATE_JOIN_SHARE, LEVEL_DAMAGE, levelCost, NEUTRAL, PICK_WAVES, playerScaling,
  SECONDS_BETWEEN_WAVES, SECONDS_TO_FIRST_WAVE, SELL_REFUND, HEALER, SLOW_SECONDS, SPAWN_SECONDS, SPELLS, SPLASH_LIMIT, START_GOLD,
  startLives, STUN_IMMUNITY_SECONDS, TICKS_PER_SECOND, TOWER_FACTOR, TOWERS, waveBaseGold, waveGroups, waveHealth,
  waveKillGold, waveKind, WAVES, WEAKEN_SECONDS, WARD, type Book, type Difficulty, type TargetMode,
} from './data.ts';
import { BUILD, createMap, type GameMap, type MapSize } from './map.ts';
import type { Phase } from './protocol.ts';
import { seeded, shuffled } from './random.ts';

/** Who gets the credit for damage: a tower, or a player's spells. */
interface Source { owner: number; credit: number }
export interface Creep {
  id: number; wave: number; kind: number; element: number; hp: number; maxHp: number; dist: number; bounty: number;
  slow: number; slowUntil: number; slowBy: Source | null;
  weaken: number; weakenUntil: number; weakenBy: Tower | null;
  stunUntil: number;
  /** Without its ward until then. */
  bareUntil: number;
  /** Was sent back to the entrance before. */
  banished: boolean;
  /** From a tower, or from a spell, where armour and elements are already in the damage. */
  burns: { by: Source; tower?: Tower; perSecond: number; until: number }[];
}
export interface Tower {
  id: number; kind: number; level: number; x: number; y: number; owner: number; mode: TargetMode;
  readyAt: number;
  invested: number;
  /** Damage dealt, minus what others enabled, plus what this tower enabled for others. */
  credit: number;
  /** Track cells in range: furthest along first, and nearest to the tower first. */
  cells: number[];
  nearCells: number[];
  damageAura: { bonus: number; by: Tower } | null;
  speedAura: { bonus: number; by: Tower } | null;
}
export interface Player {
  name: string; gold: number; plot: number; online: boolean; elements: number[];
  /** Credit of all this player's towers, over the game and since the last payout. */
  score: number; waveScore: number;
  /** Per spell: the tick from which it can be cast again, or -1 if not learned. */
  spells: number[];
  book: { kind: Book; level: number } | null;
}

const ticks = (seconds: number) => Math.round(seconds * TICKS_PER_SECOND);
/** A spell on the ground. */
interface Cast {
  spell: number; level: number; by: Source; x: number; y: number; radius: number; cells: number[]; at: number; until: number;
  /** Creeps it has caught. */
  hit: Set<Creep>;
  combined: boolean;
}
/** Two spells became one; for the players to see. */
export interface Combination { tower: number; players: [number, number]; x: number; y: number; radius: number; tick: number }

/** Health of the weakest creeps in the showcase. */
const SHOWCASE_HEALTH = 600;
const BURN_TICKS = TICKS_PER_SECOND / 2;

export interface GameOptions { size: MapSize; difficulty?: Difficulty; seed?: number; stress?: number; showcase?: boolean; sandbox?: boolean; cottage?: boolean }
/** More than this in the sandbox helps nobody. */
const SANDBOX_CREEPS = 1000;

export class Game {
  readonly map: GameMap;
  /** May change until the game starts. */
  difficulty: Difficulty;
  /** Keeps this many creeps on the map and makes towers free. */
  readonly stress: number;
  /** With `stress`: shows every tower and every creep, and the creeps can die. */
  readonly showcase: boolean;
  /** For trying things out: every tower is free, creeps come on request, and nobody loses. */
  readonly sandbox: boolean;
  /** Whether players can learn spells. May change until the game starts. */
  cottage: boolean;
  private readonly random: () => number;
  /** Creep element of every wave; index 0 is wave 1. */
  readonly waveElements: number[];
  phase: Phase = 'waiting';
  tick = 0;
  wave = 0;
  lives = 0;
  creeps: Creep[] = [];
  towers = new Map<number, Tower>();
  players: Player[] = [];
  /** Shots of the last step as pairs of tower id, creep id. */
  shots: number[] = [];
  /** Factor on creep health for calibration runs. */
  healthFactor = 1;
  /** The same for the last boss alone. */
  lastBossFactor = 1;
  contributionShare = CONTRIBUTION_SHARE;
  ward = WARD;

  private nextWaveAt = 0;
  private spawnQueue: { at: number; kind: number; element: number; hp: number; bounty: number; dist: number }[] = [];
  private nextCreepId = 0;
  private nextTowerId = 0;
  private contributionPool = 0;
  /** Spells that are at work, or about to be. */
  private spells: Cast[] = [];
  /** Spells that combined; the server takes them out and tells everyone. */
  combinations: Combination[] = [];
  /** What a player who was there from the start has earned so far. */
  private earned = 0;
  private occupied = new Set<number>();
  /** Creeps per track cell, rebuilt every step. */
  private byCell: Creep[][];
  /** Number of creeps per cell; checking this is much faster than looking into `byCell`. */
  private crowd: Uint16Array;

  constructor({ size, difficulty = 'normal', seed = 1, stress = 0, showcase = false, sandbox = false, cottage = false }: GameOptions) {
    this.map = createMap(size);
    this.difficulty = difficulty;
    this.stress = stress;
    this.showcase = showcase;
    this.sandbox = sandbox;
    this.cottage = cottage || sandbox;
    this.byCell = Array.from({ length: this.map.cellX.length }, () => []);
    this.crowd = new Uint16Array(this.map.cellX.length);
    const random = this.random = seeded(seed);
    // Every block of 6 waves brings every element once, so no element is luckier than another.
    this.waveElements = [];
    while (this.waveElements.length < WAVES) this.waveElements.push(...shuffled([0, 1, 2, 3, 4, 5], random));
    this.waveElements.length = WAVES;
    this.waveElements[WAVES - 1] = NEUTRAL;
  }

  // ---- players

  /** Returns the player index, or -1 if every plot is taken. */
  addPlayer(name: string): number {
    if (this.players.length >= this.map.size) return -1;
    // Plots are handed out evenly across the spiral, so a small group is not all on the outside.
    const taken = new Set(this.players.map((p) => p.plot));
    const plot = plotOrder(this.map.size).find((p) => !taken.has(p))!;
    const gold = START_GOLD + this.earned * LATE_JOIN_SHARE;
    return this.players.push({ name, gold, plot, online: true, elements: [], score: 0, waveScore: 0, spells: SPELLS.map(() => (this.sandbox ? 0 : -1)), book: null }) - 1;
  }

  start(): void {
    if (this.phase !== 'waiting') return;
    this.phase = 'running';
    this.lives = startLives(this.activePlayers);
    this.nextWaveAt = this.tick + (this.stress ? 0 : ticks(SECONDS_TO_FIRST_WAVE));
  }

  /** Before the start: the lives the group would get now. */
  get livesLeft(): number { return this.phase === 'waiting' ? startLives(this.activePlayers) : Math.ceil(this.lives); }

  get activePlayers(): number { return Math.max(1, this.players.filter((p) => p.online).length); }

  get secondsToNextWave(): number {
    if (this.phase !== 'running' || this.wave >= WAVES || this.sandbox) return 0;
    return Math.max(0, Math.ceil((this.nextWaveAt - this.tick) / TICKS_PER_SECOND));
  }

  /** How many elements this player may still choose now. */
  openPicks(player: number): number {
    if (this.sandbox) return 0;
    return PICK_WAVES.filter((w) => this.wave >= w).length - this.players[player].elements.length;
  }

  /** The first element may be swapped as long as the player owns no tower. */
  canChangeElement(player: number): boolean {
    return this.players[player].elements.length === 1 && this.openPicks(player) <= 0
      && ![...this.towers.values()].some((t) => t.owner === player);
  }

  pick(player: number, element: number): boolean {
    const { elements } = this.players[player];
    if (!ELEMENTS[element] || elements.includes(element)) return false;
    if (this.openPicks(player) > 0) elements.push(element);
    else if (this.canChangeElement(player)) elements[0] = element;
    else return false;
    return true;
  }

  /** Moves a player to a free plot; only before the start. */
  choosePlot(player: number, plot: number): boolean {
    if (this.phase !== 'waiting' || plot < 0 || plot >= this.map.size) return false;
    if (this.players.some((p) => p.plot === plot)) return false;
    this.players[player].plot = plot;
    return true;
  }

  gift(from: number, to: number, amount: number): boolean {
    const a = this.players[from], b = this.players[to];
    if (!b || from === to || amount <= 0 || a.gold < amount) return false;
    a.gold -= amount;
    b.gold += amount;
    return true;
  }

  // ---- spells

  learn(player: number, spell: number): boolean {
    const type = SPELLS[spell], { spells } = this.players[player];
    if (!type || !this.cottage || !this.open || spells[spell] !== -1 || this.wave < type.wave || !this.pay(player, type.cost)) return false;
    spells[spell] = this.tick;
    return true;
  }

  /** The next level of a book. Nobody studies two, except for a look at both in the sandbox. */
  study(player: number, kind: Book): boolean {
    const p = this.players[player], level = p.book?.kind === kind ? p.book.level : 0, cost = BOOK_COST[level];
    if (!this.cottage || !this.open || cost === undefined || (p.book && p.book.kind !== kind && !this.sandbox) || !this.pay(player, cost)) return false;
    p.book = { kind, level: level + 1 };
    for (const t of this.towers.values()) if (t.owner === player) this.aimTower(t);
    this.updateAuras();
    return true;
  }

  /** Casts a spell anywhere on the map. */
  cast(player: number, spell: number, x: number, y: number, level = 0): boolean {
    const type = SPELLS[spell], { spells } = this.players[player], { dim } = this.map;
    if (!type || !this.open || spells[spell] === -1 || spells[spell] > this.tick || !(x >= 0 && y >= 0 && x < dim && y < dim)) return false;
    const radius = type.levels ? type.levels.radius[level] : type.radius;
    if (!radius) return false;
    // No waiting in the sandbox.
    if (!this.sandbox) spells[spell] = this.tick + ticks(type.cooldown);
    const at = this.tick + (spell === CATACLYSM ? ticks(CATACLYSM_DELAY) : 1);
    const seconds = type.levels ? SPELL_SECONDS : spell === FROST ? FROST_SECONDS : 0;
    this.spells.push({ spell, level, by: { owner: player, credit: 0 }, x, y, radius, cells: cellsInRange(this.map, x, y, radius), at, until: at + ticks(seconds), hit: new Set(), combined: false });
    return true;
  }

  /** Seconds until a spell can be cast, or -1 if it is not learned. */
  spellWait(player: number, spell: number): number {
    const at = this.players[player].spells[spell];
    return at === -1 ? -1 : Math.max(0, Math.ceil((at - this.tick) / TICKS_PER_SECOND));
  }

  private workSpells(): void {
    const { centre } = this.map;
    for (const s of this.spells) {
      if (this.tick < s.at) continue;
      // The cells are sorted: those closest to the exit come first.
      const reached = s.cells.flatMap((cell) => this.byCell[cell]).filter((c) => c.hp > 0);
      if (SPELLS[s.spell].levels) {
        this.touch(s, reached);
        if (this.tick === s.at && !s.combined) this.combine(s);
      }
      if (s.spell === FROST) for (const c of reached.slice(0, FROST_LIMIT)) this.slow(s.by, c, FROST_SLOW, 0.25);
      if (s.spell === CATACLYSM) {
        for (const c of reached.slice(0, CATACLYSM_LIMIT)) this.deal(s.by, c, c.maxHp * (isBoss(c.kind) ? CATACLYSM_BOSS_SHARE * this.bossPart(c) : CATACLYSM_SHARE));
      }
      if (s.spell === WARDBANE) {
        for (const c of reached.filter((c) => c.dist < centre).slice(0, WARDBANE_LIMIT)) c.bareUntil = this.tick + ticks(WARDBANE_SECONDS);
      }
      if (s.spell === BANISH) {
        for (const c of reached.filter((c) => !isBoss(c.kind) && !c.banished).slice(0, BANISH_LIMIT)) {
          c.dist = 0;
          c.banished = true;
        }
      }
    }
    this.spells = this.spells.filter((s) => this.tick < s.until);
  }

  /** Every creep that steps on it is caught once, until the spell has enough. */
  private touch(s: Cast, reached: Creep[]): void {
    const { limit } = SPELLS[s.spell].levels!;
    for (const c of reached) {
      if (s.hit.size >= limit[s.level]) return;
      if (s.hit.has(c)) continue;
      s.hit.add(c);
      if (s.spell === CHILL) this.slow(s.by, c, FROST_SLOW, CHILL_SECONDS[s.level]);
      else {
        const amount = (SPELL_VALUE[s.level] / limit[s.level]) * spellFactor(c, FIRE);
        // The last part is dealt before it ends, wherever this tick lies between two.
        c.burns.push({ by: s.by, perSecond: amount / BLAZE_SECONDS, until: this.tick + ticks(BLAZE_SECONDS) - BURN_TICKS });
      }
    }
  }

  /** Looks for another element on the same ground. Everyone's spells count, but each combines only once. */
  private combine(s: Cast): void {
    const type = SPELLS[s.spell].levels!;
    const other = this.spells.find((o) => {
      const levels = SPELLS[o.spell].levels;
      return levels && !o.combined && o.at <= this.tick && levels.element !== type.element && Math.hypot(o.x - s.x, o.y - s.y) <= Math.max(o.radius, s.radius);
    });
    if (!other) return;
    const b = SPELLS[other.spell].levels!;
    s.combined = other.combined = true;
    const x = (s.x + other.x) / 2, y = (s.y + other.y) / 2, radius = Math.max(s.radius, other.radius), limit = Math.max(type.limit[s.level], b.limit[other.level]);
    const damage = (COMBINE_SHARE * (SPELL_VALUE[s.level] + SPELL_VALUE[other.level])) / limit;
    this.combinations.push({ tower: combination(type.element, b.element), players: [other.by.owner, s.by.owner], x, y, radius, tick: this.tick });
    const caught = cellsInRange(this.map, x, y, radius).flatMap((cell) => this.byCell[cell]).filter((c) => c.hp > 0).slice(0, limit);
    for (const c of caught) {
      this.slow(s.by, c, STEAM_SLOW, STEAM_SLOW_SECONDS);
      for (const [by, element] of [[other.by, b.element], [s.by, type.element]] as const) this.deal(by, c, (damage / 2) * spellFactor(c, element));
    }
  }

  // ---- towers

  /** Own plot, unclaimed plots, and plots of players who left. */
  canBuildAt(player: number, x: number, y: number): boolean {
    const { map } = this;
    if (x < 0 || y < 0 || x >= map.dim || y >= map.dim) return false;
    const t = y * map.dim + x;
    if (map.tile[t] !== BUILD || this.occupied.has(t)) return false;
    const owner = this.players.findIndex((p) => p.plot === map.plot[t]);
    return owner === -1 || this.controls(player, owner);
  }

  build(player: number, kind: number, x: number, y: number): Tower | null {
    const type = TOWERS[kind];
    if (!type || !this.open || !this.canBuildAt(player, x, y)) return null;
    if (!this.free && !available(kind, this.players[player].elements)) return null;
    const cost = levelCost(kind)[0];
    if (!this.pay(player, cost)) return null;
    this.occupied.add(y * this.map.dim + x);
    const tower: Tower = {
      id: this.nextTowerId++, kind, level: 0, x, y, owner: player, mode: 'exit', readyAt: 0, invested: cost, credit: 0,
      cells: [], nearCells: [], damageAura: null, speedAura: null,
    };
    this.aimTower(tower);
    this.towers.set(tower.id, tower);
    this.updateAuras();
    return tower;
  }

  private rangeOf(t: Tower): number { return TOWERS[t.kind].range + bookBonus(this.players[t.owner].book, 'range'); }

  /** Finds the track cells in range. */
  private aimTower(t: Tower): void {
    const { cellX, cellY } = this.map, far = (i: number) => Math.hypot(cellX[i] - t.x, cellY[i] - t.y);
    t.cells = cellsInRange(this.map, t.x, t.y, this.rangeOf(t));
    t.nearCells = [...t.cells].sort((a, b) => far(a) - far(b) || b - a);
  }

  upgrade(player: number, id: number): Tower | null {
    const t = this.towers.get(id);
    if (!t || !this.open || !this.controls(player, t.owner)) return null;
    const cost = levelCost(t.kind)[t.level + 1];
    if (cost === undefined || !this.pay(player, cost)) return null;
    t.level++;
    t.invested += cost;
    if (TOWERS[t.kind].aura) this.updateAuras();
    return t;
  }

  /** Only the owner may sell; helpers of a player who left cannot cash in on the towers. */
  sell(player: number, id: number): boolean {
    const t = this.towers.get(id);
    if (!t || !this.open || t.owner !== player) return false;
    if (!this.free) this.players[player].gold += t.invested * SELL_REFUND;
    this.towers.delete(id);
    this.occupied.delete(t.y * this.map.dim + t.x);
    this.updateAuras();
    return true;
  }

  setMode(player: number, id: number, mode: TargetMode): Tower | null {
    const t = this.towers.get(id);
    if (!t || !this.controls(player, t.owner)) return null;
    t.mode = mode;
    return t;
  }

  private controls(player: number, owner: number): boolean {
    return owner === player || !this.players[owner].online;
  }

  private get free(): boolean { return this.stress > 0 || this.sandbox; }

  private pay(player: number, cost: number): boolean {
    if (this.free) return true;
    const p = this.players[player];
    if (p.gold < cost) return false;
    p.gold -= cost;
    return true;
  }

  /** Auras of the same type do not add up; the strongest counts. */
  private updateAuras(): void {
    const auras = [...this.towers.values()].filter((t) => TOWERS[t.kind].aura);
    for (const t of this.towers.values()) {
      t.damageAura = t.speedAura = null;
      if (TOWERS[t.kind].aura) continue;
      for (const by of auras) {
        const { aura } = TOWERS[by.kind], range = this.rangeOf(by);
        if (Math.hypot(by.x - t.x, by.y - t.y) > range) continue;
        const key = aura!.type === 'damage' ? 'damageAura' : 'speedAura', bonus = aura!.bonus[by.level];
        if (bonus > (t[key]?.bonus ?? 0)) t[key] = { bonus, by };
      }
    }
  }

  // ---- one tick

  step(): void {
    this.shots = [];
    if (this.phase !== 'running') return;
    this.tick++;
    if (this.showcase) this.refillShowcase(); else if (this.stress) this.refillStress(); else this.spawn();
    this.move();
    if (this.lives <= 0 && this.sandbox) this.lives = startLives(this.activePlayers);
    if (this.lives <= 0) { this.lives = 0; this.phase = 'lost'; return; }
    this.workSpells();
    if (this.tick % BURN_TICKS === 0) this.burn();
    if (this.tick % TICKS_PER_SECOND === 0) this.heal();
    this.fire();
    if (this.stress && !this.showcase) return;
    this.removeDead();
    if (this.showcase || this.sandbox) return;
    if (this.wave >= WAVES && !this.spawnQueue.length && !this.creeps.length) this.phase = 'won';
  }

  /** Whether towers may be changed. */
  private get open(): boolean { return this.phase === 'running' || (this.stress > 0 && this.phase === 'waiting'); }

  private spawn(): void {
    if (!this.sandbox && this.wave < WAVES && this.tick >= this.nextWaveAt) this.startWave();
    while (this.spawnQueue.length && this.tick >= this.spawnQueue[0].at) {
      const { kind, element, hp, bounty, dist } = this.spawnQueue.shift()!;
      this.addCreep(kind, element, hp, bounty, dist);
    }
  }

  private startWave(): void {
    this.payContribution();
    this.wave++;
    this.nextWaveAt = this.tick + ticks(SECONDS_BETWEEN_WAVES);
    const active = this.activePlayers;
    const income = waveBaseGold(this.wave);
    for (const p of this.players) if (p.online) p.gold += income;
    this.earned += income;

    const health = this.healthOf(this.wave);
    const groups = waveGroups(this.wave, active);
    const gold = waveKillGold(this.wave) * active;
    const totalHealth = groups.reduce((sum, g) => sum + g.count * g.health, 0);
    const element = this.waveElements[this.wave - 1];
    for (const g of groups) {
      for (let i = 0; i < g.count; i++) {
        this.spawnQueue.push({
          at: this.tick + (g.kind === FINAL_BOSS ? 1 : (i + 0.5) / g.count) * ticks(SPAWN_SECONDS), // behind its guards
          kind: g.kind, element: element === NEUTRAL && g.kind !== FINAL_BOSS ? i % ELEMENTS.length : element,
          hp: health * g.health * (g.kind === FINAL_BOSS ? this.lastBossFactor : 1), bounty: (gold * g.health) / totalHealth, dist: 0,
        });
      }
    }
    this.spawnQueue.sort((a, b) => a.at - b.at);
  }

  /** Health of a whole wave per player. */
  private healthOf(wave: number): number {
    return waveHealth(wave) * playerScaling(this.map.size, this.activePlayers, this.cottage) * DIFFICULTY[this.difficulty] * this.healthFactor;
  }

  // ---- sandbox

  /** Creeps as strong as in the given wave, from the entrance or from the portal in the centre. */
  sandboxCreeps(kind: number, element: number, wave: number, count: number, portal: boolean): boolean {
    if (kind === FINAL_BOSS) element = NEUTRAL;
    if (!this.sandbox || !CREEPS[kind]?.names[element] || wave < 1 || wave > WAVES || count < 1) return false;
    const example = Array.from({ length: WAVES }, (_, i) => i + 1).find((w) => waveKind(w) === kind)!;
    const share = waveGroups(example, this.activePlayers).find((g) => g.kind === kind)!.health;
    const room = SANDBOX_CREEPS - this.creeps.length - this.spawnQueue.length;
    for (let i = 0; i < Math.min(count, room); i++) {
      const at = this.tick + i * ticks(0.25);
      this.spawnQueue.push({ at, kind, element, hp: this.healthOf(wave) * share, bounty: 0, dist: portal ? this.map.centre : 0 });
    }
    this.spawnQueue.sort((a, b) => a.at - b.at);
    return true;
  }

  /** The real wave, now. */
  sandboxWave(wave: number): boolean {
    if (!this.sandbox || wave < 1 || wave > WAVES || this.creeps.length + this.spawnQueue.length >= SANDBOX_CREEPS) return false;
    this.wave = wave - 1;
    this.startWave();
    return true;
  }

  sandboxClear(): void {
    if (!this.sandbox) return;
    this.creeps = [];
    this.spawnQueue = [];
  }

  private refillStress(): void {
    const first = this.creeps.length === 0;
    while (this.creeps.length < this.stress) {
      const n = this.creeps.length;
      const dist = first ? (n / this.stress) * (this.map.cellX.length - 2) : 0;
      this.addCreep(n % 40 === 0 ? BOSS : n % 5, n % 6, 1e9, 0, dist);
    }
  }

  /** Equally many of each creep and element, anywhere on the route, some weak and some tough. */
  private refillShowcase(): void {
    const looks = CREEPS.flatMap(({ names }, kind) => [...names.keys()].filter((e) => names[e]).map((element) => ({ kind, element })));
    for (const { kind, element } of looks) {
      const present = this.creeps.filter((c) => c.kind === kind && c.element === element).length;
      for (let i = present; i < (isBoss(kind) ? 1 : this.stress / looks.length); i++) {
        this.addCreep(kind, element, SHOWCASE_HEALTH * 8 ** this.random(), 0, this.random() * (this.map.cellX.length - 2));
      }
    }
  }

  /** Every tower at every level, in groups of three along the way in. */
  buildShowcase(): void {
    const { cellX, cellY, centre, dim, plot } = this.map, step = centre / TOWERS.length;
    TOWERS.forEach((_, kind) => {
      for (let i = Math.floor(kind * step) + 3; i < centre - 3; i++) {
        const dx = cellX[i + 1] - cellX[i], dy = cellY[i + 1] - cellY[i];
        const spots = [0, 1, 2].map((n) => ({ x: cellX[i] + n * dx + dy, y: cellY[i] + n * dy - dx }));
        const owners = spots.map(({ x, y }) => Math.max(0, this.players.findIndex((p) => p.plot === plot[y * dim + x])));
        if (!spots.every(({ x, y }, n) => this.canBuildAt(owners[n], x, y))) continue;
        spots.forEach(({ x, y }, level) => {
          const { id } = this.build(owners[level], kind, x, y)!;
          for (let n = 0; n < level; n++) this.upgrade(owners[level], id);
        });
        return;
      }
    });
  }

  private addCreep(kind: number, element: number, hp: number, bounty: number, dist: number): void {
    this.creeps.push({
      id: this.nextCreepId, wave: this.wave, kind, element, hp, maxHp: hp, dist, bounty,
      slow: 0, slowUntil: 0, slowBy: null, weaken: 0, weakenUntil: 0, weakenBy: null, stunUntil: 0, bareUntil: 0, banished: false, burns: [],
    });
    this.nextCreepId = (this.nextCreepId + 1) & 0xffff;
  }

  private move(): void {
    const end = this.map.cellX.length - 1;
    const { crowd } = this;
    for (let i = 0; i <= end; i++) if (crowd[i]) this.byCell[i].length = crowd[i] = 0;
    let kept = 0;
    for (const c of this.creeps) {
      if (c.stunUntil <= this.tick) {
        let slow = c.slowUntil > this.tick ? c.slow : 0;
        if (isBoss(c.kind)) slow /= 2;
        c.dist += (CREEPS[c.kind].speed * (1 - slow)) / TICKS_PER_SECOND;
      }
      if (c.dist >= end) {
        if (!this.stress) this.lives -= CREEPS[c.kind].lives;
        continue;
      }
      const cell = Math.round(c.dist);
      this.byCell[cell].push(c);
      crowd[cell]++;
      this.creeps[kept++] = c;
    }
    this.creeps.length = kept;
  }

  private burn(): void {
    for (const c of this.creeps) {
      if (!c.burns.length) continue;
      for (const b of c.burns) {
        const amount = (b.perSecond * BURN_TICKS) / TICKS_PER_SECOND;
        if (b.tower) this.damage(b.tower, c, amount); else this.deal(b.by, c, amount);
      }
      c.burns = c.burns.filter((b) => b.until > this.tick);
    }
  }

  private heal(): void {
    const healed = new Set<Creep>();
    for (const s of this.creeps) {
      if (s.kind !== HEALER) continue;
      const at = Math.round(s.dist), last = this.byCell.length - 1;
      for (let i = Math.max(0, at - HEAL_RADIUS); i <= Math.min(last, at + HEAL_RADIUS); i++) {
        for (const c of this.byCell[i]) if (c.hp > 0 && !c.burns.length) healed.add(c);
      }
    }
    for (const c of healed) c.hp = Math.min(c.maxHp, c.hp + c.maxHp * HEAL_SHARE);
  }

  private fire(): void {
    for (const t of this.towers.values()) {
      if (t.readyAt > this.tick) continue;
      const type = TOWERS[t.kind];
      if (type.aura) continue;
      const targets = this.findTargets(t, type.targets ?? 1, !!type.burn);
      if (!targets.length) continue;
      // Fractions carry over, so that small speed bonuses are not lost to rounding.
      const wait = (type.cooldown * TICKS_PER_SECOND) / (1 + (t.speedAura?.bonus ?? 0) + bookBonus(this.players[t.owner].book, 'speed'));
      t.readyAt = Math.max(t.readyAt, this.tick - 1) + wait;
      for (const target of targets) {
        this.shots.push(t.id, target.id);
        if (type.splash) this.splash(t, target, type.splash);
        else this.hit(t, target);
      }
    }
  }

  private findTargets(t: Tower, count: number, avoidOwnBurn: boolean): Creep[] {
    const found: Creep[] = [], skipped: Creep[] = [], { crowd } = this;
    for (const cell of t.mode === 'near' ? t.nearCells : t.cells) {
      if (!crowd[cell]) continue;
      for (const c of this.byCell[cell]) {
        if (c.hp <= 0) continue;
        // Spread damage over time instead of refreshing it on the same creep.
        if (avoidOwnBurn && c.burns.some((b) => b.by === t)) { skipped.push(c); continue; }
        found.push(c);
        if (t.mode !== 'strong' && found.length === count) return found;
      }
    }
    if (t.mode === 'strong') found.sort((a, b) => b.hp - a.hp);
    return found.concat(skipped).slice(0, count);
  }

  /** Hits the target first and then its neighbours, from the inside out. */
  private splash(t: Tower, target: Creep, radius: number): void {
    const { cellX, cellY } = this.map;
    const at = Math.round(target.dist), reach = Math.ceil(radius * 2);
    this.hit(t, target);
    let left = SPLASH_LIMIT - 1;
    for (let step = 0; step <= 2 * reach; step++) {
      const i = at + (step % 2 ? (step + 1) / 2 : -step / 2);
      if (i < 0 || i >= cellX.length || Math.hypot(cellX[i] - cellX[at], cellY[i] - cellY[at]) > radius) continue;
      for (const c of this.byCell[i]) {
        if (c.hp <= 0 || c === target) continue;
        this.hit(t, c);
        if (--left === 0) return;
      }
    }
  }

  /** All players aim at one last boss instead of several, so whatever takes a share of its health takes less. */
  private bossPart(c: Creep): number { return c.kind === FINAL_BOSS ? 1 / bossCount(this.activePlayers) : 1; }

  private hit(t: Tower, c: Creep): void {
    const type = TOWERS[t.kind], boss = isBoss(c.kind);
    const base = type.damage * LEVEL_DAMAGE[t.level] * (1 + (t.damageAura?.bonus ?? 0));
    this.damage(t, c, base + (type.percent ? (boss ? (type.percent / 5) * this.bossPart(c) : type.percent) * c.hp : 0));
    if (type.burn) {
      const burn = { by: t, tower: t, perSecond: (base * type.burn) / BURN_SECONDS, until: this.tick + ticks(BURN_SECONDS) };
      const i = c.burns.findIndex((b) => b.by === t);
      if (i === -1) c.burns.push(burn); else c.burns[i] = burn;
    }
    if (type.slow) this.slow(t, c, type.slow[t.level], SLOW_SECONDS);
    // A weaker effect never replaces a stronger one that is still active.
    if (type.weaken && (c.weakenUntil <= this.tick || type.weaken[t.level] >= c.weaken)) {
      c.weaken = type.weaken[t.level];
      c.weakenUntil = this.tick + ticks(WEAKEN_SECONDS);
      c.weakenBy = t;
    }
    if (type.stun && !boss && c.stunUntil + ticks(STUN_IMMUNITY_SECONDS) <= this.tick) {
      c.stunUntil = this.tick + ticks(type.stun[t.level]);
    }
  }

  /** A weaker slow never replaces a stronger one that is still active. */
  private slow(by: Source, c: Creep, share: number, seconds: number): void {
    if (c.slowUntil > this.tick && share < c.slow) return;
    c.slow = share;
    c.slowUntil = this.tick + ticks(seconds);
    c.slowBy = by;
  }

  private damage(t: Tower, c: Creep, amount: number): void {
    let factor = TOWER_FACTOR[t.kind][c.element];
    if (c.kind === ARMOURED && !TOWERS[t.kind].pierce) factor *= ARMOUR;
    if (c.dist < this.map.centre && c.bareUntil <= this.tick) factor *= this.ward;
    this.deal(t, c, amount * factor, t);
  }

  /** Damage from a tower or a spell; armour, elements and the ward are already in the amount. */
  private deal(by: Source, c: Creep, amount: number, t?: Tower): void {
    if (c.hp <= 0) return;
    const weaken = c.weakenUntil > this.tick ? c.weaken : 0;
    const dealt = Math.min(c.hp, amount * (1 + weaken));
    c.hp -= dealt;

    // Support towers get the part that would not have happened without them. A slow gets
    // only a quarter of its share: busy towers would have hit another creep instead.
    let rest = dealt;
    const share = (by: Source, part: number) => { this.addCredit(by, rest * part); rest -= rest * part; };
    if (weaken) share(c.weakenBy!, weaken / (1 + weaken));
    if (t?.damageAura) share(t.damageAura.by, t.damageAura.bonus / (1 + t.damageAura.bonus));
    if (t?.speedAura) share(t.speedAura.by, t.speedAura.bonus / (1 + t.speedAura.bonus + bookBonus(this.players[t.owner].book, 'speed')));
    if (c.slowUntil > this.tick) share(c.slowBy!, c.slow / 4);
    this.addCredit(by, rest);
  }

  private addCredit(by: Source, amount: number): void {
    by.credit += amount;
    const p = this.players[by.owner];
    p.score += amount;
    p.waveScore += amount;
  }

  private removeDead(): void {
    let kept = 0, bounty = 0;
    for (const c of this.creeps) {
      if (c.hp <= 0) bounty += c.bounty;
      else this.creeps[kept++] = c;
    }
    this.creeps.length = kept;
    if (!bounty) return;
    this.contributionPool += bounty * this.contributionShare;
    this.splitEqually(bounty * (1 - this.contributionShare));
    this.earned += bounty / this.activePlayers;
  }

  private splitEqually(gold: number): void {
    const active = this.activePlayers;
    for (const p of this.players) if (p.online) p.gold += gold / active;
  }

  /** Pays the contribution gold of the past wave. What the cap cuts off is split equally. */
  private payContribution(): void {
    const online = this.players.filter((p) => p.online);
    const total = online.reduce((sum, p) => sum + p.waveScore, 0);
    if (total > 0) {
      const cap = (CONTRIBUTION_CAP * this.contributionPool) / online.length;
      let left = this.contributionPool;
      for (const p of online) {
        const gold = Math.min(cap, (this.contributionPool * p.waveScore) / total);
        p.gold += gold;
        left -= gold;
      }
      this.splitEqually(left);
      this.contributionPool = 0;
    }
    for (const p of this.players) p.waveScore = 0;
  }
}

/** Spells ignore the ward, but not armour. */
const spellFactor = (c: Creep, element: number): number => elementFactor(element, c.element) * (c.kind === ARMOURED ? ARMOUR : 1);

export function cellsInRange(map: GameMap, x: number, y: number, range: number): number[] {
  const cells: number[] = [];
  for (let i = map.cellX.length - 1; i >= 0; i--) {
    if (Math.hypot(map.cellX[i] - x, map.cellY[i] - y) <= range) cells.push(i);
  }
  return cells;
}

/** Outermost, innermost, then always the middle of the largest gap. */
export function plotOrder(size: number): number[] {
  const order = [0, size - 1];
  while (order.length < size) {
    const s = [...order].sort((a, b) => a - b);
    let best = 0;
    for (let i = 1; i < s.length - 1; i++) if (s[i + 1] - s[i] > s[best + 1] - s[best]) best = i;
    order.push(Math.floor((s[best] + s[best + 1]) / 2));
  }
  return order;
}
