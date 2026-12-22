// All tunable values. Everything here is a first guess for the prototype;
// the balance simulation in step 2 decides the real numbers.
export const TICKS_PER_SECOND = 20;
export const TICKS_PER_SNAPSHOT = 2;

export const START_LIVES = 50;
export const START_GOLD = 200;
export const WAVES = 25;
export const SECONDS_BETWEEN_WAVES = 60;
export const SECONDS_BETWEEN_SPAWNS = 0.4;

export interface TowerLevel { cost: number; damage: number }
export interface TowerType {
  name: string;
  color: number;
  range: number;
  cooldown: number; // seconds
  /** Splash radius in tiles. Must stay below 2, so it never reaches a neighbouring track. */
  splash: number;
  /** Speed multiplier applied on hit; 1 = no slow. */
  slow: number;
  slowSeconds: number;
  levels: TowerLevel[];
}

export const TOWERS: TowerType[] = [
  {
    name: 'Fire', color: 0xff6a2b, range: 3.5, cooldown: 1, splash: 1.5, slow: 1, slowSeconds: 0,
    levels: [{ cost: 60, damage: 14 }, { cost: 90, damage: 35 }, { cost: 180, damage: 85 }],
  },
  {
    name: 'Water', color: 0x35a7ff, range: 4.5, cooldown: 0.8, splash: 0, slow: 0.65, slowSeconds: 1.5,
    levels: [{ cost: 50, damage: 12 }, { cost: 75, damage: 30 }, { cost: 150, damage: 72 }],
  },
];

export interface CreepType {
  name: string;
  color: number;
  radius: number; // tiles
  speed: number; // tiles per second
  health: number; // multiplier on the wave's base health
  bounty: number; // gold, shared by all players
  lives: number; // lost when it escapes
}

export const CREEPS: CreepType[] = [
  { name: 'Ghoul', color: 0xa8d65c, radius: 0.32, speed: 4, health: 1, bounty: 6, lives: 1 },
  { name: 'Wolf', color: 0xe0c08a, radius: 0.26, speed: 6, health: 0.6, bounty: 6, lives: 1 },
  { name: 'Golem', color: 0xc77dff, radius: 0.55, speed: 3, health: 12, bounty: 60, lives: 10 },
];

/** Creep types of one wave (1-based) in spawn order. */
export function waveCreeps(wave: number, players: number): number[] {
  const list = new Array<number>((8 + wave) * players).fill(wave % 3 === 0 ? 1 : 0);
  if (wave % 5 === 0) for (let i = 0; i < Math.ceil(players / 4); i++) list.push(2);
  return list;
}

export function waveHealth(wave: number): number {
  return 45 * 1.2 ** (wave - 1);
}
