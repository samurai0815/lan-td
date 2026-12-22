// All tunable values. Tower damage, player scaling and difficulty were set with
// `npm run balance`; rerun it after changing anything here.
import type { MapSize } from './map.ts';

export const TICKS_PER_SECOND = 20;
export const TICKS_PER_SNAPSHOT = 2;

export const WAVES = 25;
export const SECONDS_TO_FIRST_WAVE = 45;
export const SECONDS_BETWEEN_WAVES = 75;
/** A wave always enters over this time, no matter how many creeps it has. */
export const SPAWN_SECONDS = 25;

// ---- elements

export const FIRE = 0, WATER = 1, EARTH = 2, AIR = 3, LIGHT = 4, DARK = 5;
export const ELEMENTS = [
  { name: 'Fire', color: 0xff6a2b },
  { name: 'Water', color: 0x35a7ff },
  { name: 'Earth', color: 0xb98a4a },
  { name: 'Air', color: 0xb8f0e0 },
  { name: 'Light', color: 0xffe66b },
  { name: 'Dark', color: 0xa05cff },
] as const;
/** Each element beats the next: light > dark > water > fire > air > earth > light. */
const CYCLE = [LIGHT, DARK, WATER, FIRE, AIR, EARTH];
export const STRONG = 1.5, WEAK = 0.65;
export const beats = (element: number): number => CYCLE[(CYCLE.indexOf(element) + 1) % 6];
export function elementFactor(attack: number, creep: number): number {
  return beats(attack) === creep ? STRONG : beats(creep) === attack ? WEAK : 1;
}
/** Wave number from which a player owns 1, 2 and 3 elements. */
export const PICK_WAVES = [0, 6, 12];

// ---- economy

export const START_GOLD = 200;
export const SELL_REFUND = 0.75;
/** Share of kill gold paid by contribution; the rest is split equally. */
export const CONTRIBUTION_SHARE = 0.25;
/** Nobody gets more than this many equal shares of the contribution gold. */
export const CONTRIBUTION_CAP = 2;
/** Late joiners get this share of what the others earned on average. */
export const LATE_JOIN_SHARE = 0.8;
/** Gold per player that a wave is worth, if every creep dies. */
export const waveKillGold = (wave: number): number => 60 * 1.085 ** (wave - 1);
/** Gold every player gets when a wave starts. */
export const waveBaseGold = (wave: number): number => (wave === 1 ? 0 : 0.4 * waveKillGold(wave - 1));
export const startLives = (players: number): number => 20 + 4 * players;

// ---- towers

export type Aura = 'damage' | 'speed';
export interface TowerType {
  name: string;
  elements: number[];
  text: string;
  /** Damage per hit on level 1. */
  damage: number;
  range: number;
  cooldown: number; // seconds
  /** Splash radius in tiles. Must stay below 2, so it never reaches a neighbouring track. */
  splash?: number;
  /** Creeps hit per shot. */
  targets?: number;
  /** Ignores armour. */
  pierce?: boolean;
  /** Extra damage as a share of the target's current health; a fifth of that on bosses. */
  percent?: number;
  /** The hit's damage is dealt again over `burnSeconds`, times this factor. Blocks healing. */
  burn?: number;
  /** Per level: share of speed taken away. */
  slow?: number[];
  /** Per level: extra damage taken from all sources. */
  weaken?: number[];
  /** Per level: seconds. Does not work on bosses. */
  stun?: number[];
  /** Per level: bonus for towers in range. Aura towers do not shoot. */
  aura?: { type: Aura; bonus: number[] };
}

export const LEVEL_DAMAGE = [1, 3.3, 10];
export const LEVEL_COST = { single: [60, 120, 300], dual: [150, 300, 750] };
/** A splash hits at most this many creeps; otherwise it would get ever better with more players. */
export const SPLASH_LIMIT = 4;
export const SLOW_SECONDS = 1.5, WEAKEN_SECONDS = 3, BURN_SECONDS = 4;
/** After a stun a creep cannot be stunned again for this long. */
export const STUN_IMMUNITY_SECONDS = 3;

export const TOWERS: TowerType[] = [
  { name: 'Fire', elements: [FIRE], text: 'Hits up to 4 creeps in an area', damage: 14, range: 3.5, cooldown: 1, splash: 1.5 },
  { name: 'Water', elements: [WATER], text: 'Slows', damage: 32, range: 4, cooldown: 0.8, slow: [0.25, 0.32, 0.4] },
  { name: 'Earth', elements: [EARTH], text: 'Heavy hits, ignores armour', damage: 65, range: 3.2, cooldown: 2, pierce: true },
  { name: 'Air', elements: [AIR], text: 'Fast, long range', damage: 5.5, range: 5.5, cooldown: 0.4 },
  { name: 'Light', elements: [LIGHT], text: 'Hits 3 creeps', damage: 12.7, range: 4, cooldown: 0.9, targets: 3 },
  { name: 'Dark', elements: [DARK], text: 'Curse: damage over time, blocks healing', damage: 5.9, range: 4, cooldown: 1, burn: 2 },

  { name: 'Steam', elements: [FIRE, WATER], text: 'Hits and slows an area', damage: 49, range: 3.5, cooldown: 1, splash: 1.2, slow: [0.2, 0.27, 0.35] },
  { name: 'Magma', elements: [FIRE, EARTH], text: 'Burns an area, short range', damage: 22.5, range: 3, cooldown: 1.4, splash: 1.5, burn: 1.5 },
  { name: 'Wildfire', elements: [FIRE, AIR], text: 'Burns 3 creeps', damage: 9.8, range: 4.5, cooldown: 1, targets: 3, burn: 1 },
  { name: 'Sunlance', elements: [FIRE, LIGHT], text: 'Very long range, ignores armour', damage: 84, range: 7, cooldown: 1.8, pierce: true },
  { name: 'Hellfire', elements: [FIRE, DARK], text: 'Slow, huge explosions', damage: 57, range: 4, cooldown: 3, splash: 1.9 },
  { name: 'Swamp', elements: [WATER, EARTH], text: 'Slows an area strongly', damage: 51, range: 3.5, cooldown: 1, splash: 1.9, slow: [0.35, 0.43, 0.5] },
  { name: 'Blizzard', elements: [WATER, AIR], text: 'Slows 4 creeps', damage: 20.5, range: 4.8, cooldown: 0.9, targets: 4, slow: [0.25, 0.32, 0.4] },
  { name: 'Wellspring', elements: [WATER, LIGHT], text: 'Nearby towers shoot faster', damage: 0, range: 3.5, cooldown: 1, aura: { type: 'speed', bonus: [0.25, 0.4, 0.6] } },
  { name: 'Abyss', elements: [WATER, DARK], text: 'Takes a share of current health', damage: 54, range: 4, cooldown: 1.5, percent: 0.06 },
  { name: 'Sandstorm', elements: [EARTH, AIR], text: 'Area takes more damage', damage: 20.5, range: 4, cooldown: 1.2, splash: 1.5, weaken: [0.12, 0.18, 0.25] },
  { name: 'Crystal', elements: [EARTH, LIGHT], text: 'Nearby towers hit harder', damage: 0, range: 3.5, cooldown: 1, aura: { type: 'damage', bonus: [0.25, 0.4, 0.6] } },
  { name: 'Tomb', elements: [EARTH, DARK], text: 'Stuns', damage: 138, range: 3.5, cooldown: 2, stun: [0.6, 0.8, 1] },
  { name: 'Lightning', elements: [AIR, LIGHT], text: 'Hits 5 creeps', damage: 13.5, range: 5, cooldown: 0.8, targets: 5 },
  { name: 'Plague', elements: [AIR, DARK], text: 'Area damage over time, blocks healing', damage: 6.4, range: 4.5, cooldown: 1.5, splash: 1.5, burn: 3 },
  { name: 'Eclipse', elements: [LIGHT, DARK], text: 'Target takes much more damage, ignores armour', damage: 26, range: 4.5, cooldown: 1, pierce: true, weaken: [0.2, 0.3, 0.4] },
];
export const levelCost = (kind: number): number[] =>
  TOWERS[kind].elements.length === 1 ? LEVEL_COST.single : LEVEL_COST.dual;
/** Damage factor of every tower against every creep element: [tower][element]. */
export const TOWER_FACTOR = TOWERS.map((t) =>
  ELEMENTS.map((_, e) => t.elements.reduce((sum, a) => sum + elementFactor(a, e), 0) / t.elements.length));
export const available = (kind: number, elements: number[]): boolean =>
  TOWERS[kind].elements.every((e) => elements.includes(e));

// ---- spells of the wizard's cottage

export interface SpellType {
  name: string; text: string;
  /** Key on the keyboard. */
  key: string;
  /** On sale from this wave. */
  wave: number;
  cost: number;
  cooldown: number; // seconds
  radius: number; // tiles
}
export const FROST = 0, WARDBANE = 1, BANISH = 2, CATACLYSM = 3;
export const SPELLS: SpellType[] = [
  { name: 'Frost', text: 'Ice that slows up to 12 monsters at a time by half, for 4 seconds', key: 'q', wave: 3, cost: 60, cooldown: 40, radius: 2.5 },
  { name: 'Wardbane', text: 'Breaks the ward of up to 12 monsters. For 8 seconds, towers do full damage to them', key: 'w', wave: 9, cost: 120, cooldown: 60, radius: 2.5 },
  { name: 'Banish', text: 'Sends up to 5 monsters back to the entrance, but no golems, and nobody twice', key: 'e', wave: 15, cost: 150, cooldown: 90, radius: 2.5 },
  { name: 'Cataclysm', text: 'The power of your first element takes 60% of the health of up to 12 monsters (golems 5%)', key: 'r', wave: 20, cost: 750, cooldown: 150, radius: 3.5 },
];
export const FROST_SECONDS = 4, FROST_SLOW = 0.5, FROST_LIMIT = 12;
export const WARDBANE_SECONDS = 8, WARDBANE_LIMIT = 12;
/** Holding up the front of a wave a little makes it denser, and then it is harder to stop. So it is all the way back or nothing. */
export const BANISH_LIMIT = 5;
/** Share of the maximum health, how many creeps it hits, and the time until it lands. The ward does not weaken it. */
export const CATACLYSM_SHARE = 0.6, CATACLYSM_BOSS_SHARE = 0.05, CATACLYSM_LIMIT = 12, CATACLYSM_DELAY = 0.7;

/** Each player may study one book, which improves all their towers. Values per level. */
export type Book = 'speed' | 'range';
export const BOOKS: Record<Book, { name: string; bonus: number[] }> = {
  speed: { name: 'Book of Haste', bonus: [0.08, 0.16, 0.28] },
  range: { name: 'Book of Far Sight', bonus: [0.3, 0.6, 0.9] }, // tiles
};
export const BOOK_COST = [120, 240, 480];
/** What a book adds; `level` 0 means none. */
export const bookBonus = (book: { kind: Book; level: number } | null, kind: Book): number =>
  book?.kind === kind ? BOOKS[kind].bonus[book.level - 1] : 0;

export type TargetMode = 'exit' | 'strong' | 'near';
export const TARGET_MODES: readonly TargetMode[] = ['exit', 'strong', 'near'];

// ---- creeps

export interface CreepType {
  name: string;
  radius: number; // tiles
  speed: number; // tiles per second
  lives: number; // lost when it escapes
}
export const GHOUL = 0, WOLF = 1, IMP = 2, KNIGHT = 3, SHAMAN = 4, GOLEM = 5;
export const CREEPS: CreepType[] = [
  { name: 'Ghouls', radius: 0.32, speed: 4, lives: 1 },
  { name: 'Wolves', radius: 0.27, speed: 6, lives: 1 },
  { name: 'Imps', radius: 0.2, speed: 4.5, lives: 0.5 },
  { name: 'Knights', radius: 0.36, speed: 3.5, lives: 1 },
  { name: 'Shamans', radius: 0.32, speed: 4, lives: 1 },
  { name: 'Golem', radius: 0.6, speed: 3, lives: 5 },
];
/**
 * Factor on all damage until a creep has passed the portal in the centre. Without it the
 * outer plots kill nearly everything on the way in and the inner players have nothing to do.
 */
export const WARD = 0.42;
/** Factor on damage that does not ignore armour. */
export const KNIGHT_ARMOUR = 0.6;
/** Share of maximum health per second for creeps near a shaman. Several shamans do not add up. */
export const HEAL_SHARE = 0.03, HEAL_RADIUS = 2;

/** Main creep type of a wave (1-based). Every 5th wave brings golems. */
export function waveKind(wave: number): number {
  if (wave % 5 === 0) return GOLEM;
  if (wave < 7) return [GHOUL, WOLF, IMP, KNIGHT][(wave - 1) % 5 % 4];
  return [GHOUL, WOLF, SHAMAN, KNIGHT, IMP][(wave + Math.floor(wave / 5)) % 5];
}

/** One wave as groups. `health` is each creep's share of the wave's health per player. */
export function waveGroups(wave: number, players: number): { kind: number; count: number; health: number }[] {
  switch (waveKind(wave)) {
    case WOLF: return [{ kind: WOLF, count: 8 * players, health: 0.8 / 8 }];
    case IMP: return [{ kind: IMP, count: 20 * players, health: 1 / 20 }];
    case KNIGHT: return [{ kind: KNIGHT, count: 6 * players, health: 0.75 / 6 }];
    case SHAMAN: return [
      { kind: GHOUL, count: 6 * players, health: 0.68 / 8 },
      { kind: SHAMAN, count: 2 * players, health: 0.68 / 8 },
    ];
    case GOLEM: {
      const golems = Math.ceil(players / 4);
      return [
        { kind: GHOUL, count: 4 * players, health: 0.5 / 4 },
        { kind: GOLEM, count: golems, health: (0.4 * players) / golems },
      ];
    }
    default: return [{ kind: GHOUL, count: 8 * players, health: 1 / 8 }];
  }
}

/** Health per player and wave, before player scaling and difficulty. */
export const waveHealth = (wave: number): number => 230 * wave ** 0.95 * 1.11 ** (wave - 1);

export type Difficulty = 'easy' | 'normal' | 'hard';
export const DIFFICULTY: Record<Difficulty, number> = { easy: 0.85, normal: 1, hard: 1.1 };

/** Health factor by map size and active players, so that every group has the same chance. */
export const PLAYER_SCALING: Record<MapSize, [players: number, factor: number][]> = {
  4: [[1, 0.67], [2, 1.13], [3, 1.34], [4, 1.5]],
  8: [[2, 1.11], [4, 1.2], [6, 1.32], [8, 1.5]],
  12: [[4, 1.09], [8, 1.28], [10, 1.42], [12, 1.52]],
  16: [[6, 1.12], [12, 1.46], [16, 1.58]],
};
/**
 * The same for games with the cottage, because spells make the players stronger. On the two large maps bots would
 * need up to 12% more than this for an even game, but people do not cast every spell the moment it is ready.
 */
export const COTTAGE_SCALING: typeof PLAYER_SCALING = {
  4: [[1, 0.65], [2, 1.05], [3, 1.28], [4, 1.47]],
  8: [[2, 1.05], [4, 1.24], [6, 1.36], [8, 1.53]],
  12: [[4, 1.14], [8, 1.43], [10, 1.58], [12, 1.7]],
  16: [[6, 1.24], [12, 1.66], [16, 1.85]],
};
export function playerScaling(size: MapSize, players: number, cottage = false): number {
  const points = (cottage ? COTTAGE_SCALING : PLAYER_SCALING)[size];
  for (let i = 1; i < points.length; i++) {
    const [n0, f0] = points[i - 1], [n1, f1] = points[i];
    if (players <= n1) return f0 + ((f1 - f0) * (players - n0)) / (n1 - n0);
  }
  return points[points.length - 1][1];
}
