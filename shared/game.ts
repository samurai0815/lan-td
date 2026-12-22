// The complete game rules, without network, graphics or clock. The server and
// (from step 2) the balance bots both drive this class.
import {
  CREEPS, SECONDS_BETWEEN_SPAWNS, SECONDS_BETWEEN_WAVES, START_GOLD, START_LIVES,
  TICKS_PER_SECOND, TOWERS, WAVES, waveCreeps, waveHealth,
} from './data.ts';
import { BUILD, createMap, type GameMap, type MapSize } from './map.ts';
import type { Phase } from './protocol.ts';

export interface Creep {
  id: number; kind: number; hp: number; maxHp: number; dist: number; slow: number; slowUntil: number;
}
export interface Tower {
  id: number; kind: number; level: number; x: number; y: number; owner: number;
  readyAt: number;
  /** Track cells in range, furthest along first. */
  cells: number[];
}
export interface Player { name: string; gold: number; plot: number; online: boolean }

const SPAWN_TICKS = Math.round(SECONDS_BETWEEN_SPAWNS * TICKS_PER_SECOND);
const WAVE_TICKS = SECONDS_BETWEEN_WAVES * TICKS_PER_SECOND;

export class Game {
  readonly map: GameMap;
  phase: Phase = 'waiting';
  tick = 0;
  wave = 0;
  lives = START_LIVES;
  creeps: Creep[] = [];
  towers: Tower[] = [];
  players: Player[] = [];
  /** Shots of the last step as pairs of tower id, creep id. */
  shots: number[] = [];

  private nextWaveAt = 0;
  private spawnQueue: { kind: number; hp: number }[] = [];
  private nextSpawnAt = 0;
  private nextCreepId = 0;
  private occupied = new Set<number>();
  /** Creeps per track cell, rebuilt every step. */
  private byCell: Creep[][];

  /** `stress` > 0 keeps that many unkillable creeps on the map and makes everything free. */
  constructor(size: MapSize, readonly stress = 0) {
    this.map = createMap(size);
    this.byCell = Array.from({ length: this.map.cellX.length }, () => []);
  }

  /** Returns the player index, or -1 if every plot is taken. */
  addPlayer(name: string): number {
    if (this.players.length >= this.map.size) return -1;
    // Plots are handed out evenly across the spiral, so a small group is not all on the outside.
    const taken = new Set(this.players.map((p) => p.plot));
    const order = plotOrder(this.map.size);
    const plot = order.find((p) => !taken.has(p))!;
    return this.players.push({ name, gold: START_GOLD, plot, online: true }) - 1;
  }

  start(): void {
    if (this.phase !== 'waiting') return;
    this.phase = 'running';
    this.nextWaveAt = this.tick;
  }

  get secondsToNextWave(): number {
    if (this.phase !== 'running' || this.wave >= WAVES) return 0;
    return Math.max(0, Math.ceil((this.nextWaveAt - this.tick) / TICKS_PER_SECOND));
  }

  canBuildAt(player: number, x: number, y: number): boolean {
    const { map } = this;
    if (x < 0 || y < 0 || x >= map.dim || y >= map.dim) return false;
    const t = y * map.dim + x;
    if (map.tile[t] !== BUILD || this.occupied.has(t)) return false;
    const owner = this.players.findIndex((p) => p.plot === map.plot[t]);
    return owner === -1 || owner === player;
  }

  build(player: number, kind: number, x: number, y: number): Tower | null {
    const type = TOWERS[kind];
    if (!type || this.over || !this.canBuildAt(player, x, y)) return null;
    if (!this.pay(player, type.levels[0].cost)) return null;
    this.occupied.add(y * this.map.dim + x);
    const tower: Tower = {
      id: this.towers.length, kind, level: 0, x, y, owner: player, readyAt: 0,
      cells: cellsInRange(this.map, x, y, type.range),
    };
    this.towers.push(tower);
    return tower;
  }

  upgrade(player: number, id: number): Tower | null {
    const tower = this.towers[id];
    if (!tower || this.over || tower.owner !== player) return null;
    const next = TOWERS[tower.kind].levels[tower.level + 1];
    if (!next || !this.pay(player, next.cost)) return null;
    tower.level++;
    return tower;
  }

  step(): void {
    this.shots = [];
    if (this.phase !== 'running') return;
    this.tick++;
    if (this.stress) this.refillStress(); else this.spawn();
    this.move();
    if (this.lives <= 0) { this.lives = 0; this.phase = 'lost'; return; }
    this.fire();
    if (!this.stress) this.removeDead();
    if (this.wave >= WAVES && !this.spawnQueue.length && !this.creeps.length && !this.stress) this.phase = 'won';
  }

  private get over(): boolean { return this.phase === 'won' || this.phase === 'lost'; }

  private pay(player: number, cost: number): boolean {
    if (this.stress) return true;
    const p = this.players[player];
    if (p.gold < cost) return false;
    p.gold -= cost;
    return true;
  }

  private spawn(): void {
    if (this.wave < WAVES && this.tick >= this.nextWaveAt) {
      this.wave++;
      this.nextWaveAt = this.tick + WAVE_TICKS;
      const active = Math.max(1, this.players.filter((p) => p.online).length);
      const base = waveHealth(this.wave);
      for (const kind of waveCreeps(this.wave, active)) {
        this.spawnQueue.push({ kind, hp: base * CREEPS[kind].health });
      }
    }
    if (this.spawnQueue.length && this.tick >= this.nextSpawnAt) {
      const { kind, hp } = this.spawnQueue.shift()!;
      this.addCreep(kind, hp, 0);
      // Large groups face more creeps, so they come faster rather than for longer.
      const active = Math.max(1, this.players.filter((p) => p.online).length);
      this.nextSpawnAt = this.tick + Math.max(1, Math.round((SPAWN_TICKS * 4) / Math.max(4, active)));
    }
  }

  private refillStress(): void {
    const first = this.creeps.length === 0;
    while (this.creeps.length < this.stress) {
      const n = this.creeps.length;
      this.addCreep(n % 20 === 0 ? 2 : n % 2, 1e6, first ? (n / this.stress) * (this.map.cellX.length - 2) : 0);
    }
  }

  private addCreep(kind: number, hp: number, dist: number): void {
    this.creeps.push({ id: this.nextCreepId, kind, hp, maxHp: hp, dist, slow: 1, slowUntil: 0 });
    this.nextCreepId = (this.nextCreepId + 1) & 0xffff;
  }

  private move(): void {
    const end = this.map.cellX.length - 1;
    for (const cell of this.byCell) cell.length = 0;
    let kept = 0;
    for (const c of this.creeps) {
      const slow = c.slowUntil > this.tick ? c.slow : 1;
      c.dist += (CREEPS[c.kind].speed * slow) / TICKS_PER_SECOND;
      if (c.dist >= end) {
        if (!this.stress) this.lives -= CREEPS[c.kind].lives;
        continue;
      }
      this.byCell[Math.round(c.dist)].push(c);
      this.creeps[kept++] = c;
    }
    this.creeps.length = kept;
  }

  private fire(): void {
    for (const t of this.towers) {
      if (t.readyAt > this.tick) continue;
      const target = this.findTarget(t);
      if (!target) continue;
      const type = TOWERS[t.kind];
      t.readyAt = this.tick + Math.round(type.cooldown * TICKS_PER_SECOND);
      this.shots.push(t.id, target.id);
      if (type.splash > 0) this.splash(target, type.splash, type.levels[t.level].damage);
      else target.hp -= type.levels[t.level].damage;
      if (type.slow < 1) {
        // A weaker slow never replaces a stronger one that is still active.
        if (target.slowUntil <= this.tick || type.slow <= target.slow) {
          target.slow = type.slow;
          target.slowUntil = this.tick + Math.round(type.slowSeconds * TICKS_PER_SECOND);
        }
      }
    }
  }

  private findTarget(t: Tower): Creep | null {
    for (const cell of t.cells) {
      for (const c of this.byCell[cell]) if (c.hp > 0) return c;
    }
    return null;
  }

  private splash(target: Creep, radius: number, damage: number): void {
    const { cellX, cellY } = this.map;
    const at = Math.round(target.dist), reach = Math.ceil(radius * 2);
    for (let i = Math.max(0, at - reach); i <= Math.min(cellX.length - 1, at + reach); i++) {
      if (Math.hypot(cellX[i] - cellX[at], cellY[i] - cellY[at]) > radius) continue;
      for (const c of this.byCell[i]) c.hp -= damage;
    }
  }

  private removeDead(): void {
    let kept = 0, bounty = 0;
    for (const c of this.creeps) {
      if (c.hp <= 0) bounty += CREEPS[c.kind].bounty;
      else this.creeps[kept++] = c;
    }
    this.creeps.length = kept;
    // Prototype: equal split only. The 25% contribution share comes with the full rules.
    if (bounty) for (const p of this.players) p.gold += bounty / this.players.length;
  }
}

function cellsInRange(map: GameMap, x: number, y: number, range: number): number[] {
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
