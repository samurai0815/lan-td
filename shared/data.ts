// All tunable values. Tower damage, player scaling and difficulty were set with
// `npm run balance`; rerun it after changing anything here.
import type { MapSize } from './map.ts';

export const TICKS_PER_SECOND = 20;
export const TICKS_PER_SNAPSHOT = 2;

export const WAVES = 25;
export const SECONDS_TO_FIRST_WAVE = 45;
export const SECONDS_BETWEEN_WAVES = 75;
/** This long until the wave comes when everyone has called it early. */
export const HURRY_SECONDS = 3;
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
/** Only the last boss: no tower is strong or weak against it. */
export const NEUTRAL = 6;
export const elementColor = (e: number): number => ELEMENTS[e]?.color ?? 0xe8c8ff;
/** Each element beats the next: light > dark > water > fire > air > earth > light. */
const CYCLE = [LIGHT, DARK, WATER, FIRE, AIR, EARTH];
export const STRONG = 1.5, WEAK = 0.65;
export const beats = (element: number): number => CYCLE[(CYCLE.indexOf(element) + 1) % 6];
export function elementFactor(attack: number, creep: number): number {
  if (creep === NEUTRAL) return 1;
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
  { name: 'Fire', elements: [FIRE], text: 'Hits up to 4 creeps in an area', damage: 16, range: 3.5, cooldown: 1, splash: 1.5 },
  { name: 'Water', elements: [WATER], text: 'Slows', damage: 15, range: 4, cooldown: 0.8, slow: [0.25, 0.32, 0.4] },
  { name: 'Earth', elements: [EARTH], text: 'Heavy hits, ignores armour', damage: 42, range: 3.2, cooldown: 2, pierce: true },
  { name: 'Air', elements: [AIR], text: 'Fast, long range', damage: 4.5, range: 5.5, cooldown: 0.4 },
  { name: 'Light', elements: [LIGHT], text: 'Hits 3 creeps', damage: 10.3, range: 4, cooldown: 0.9, targets: 3 },
  { name: 'Dark', elements: [DARK], text: 'Curse: damage over time, blocks healing', damage: 6.2, range: 4, cooldown: 1, burn: 2 },

  { name: 'Steam', elements: [FIRE, WATER], text: 'Hits and slows an area', damage: 36.5, range: 3.5, cooldown: 1, splash: 1.2, slow: [0.2, 0.27, 0.35] },
  { name: 'Magma', elements: [FIRE, EARTH], text: 'Burns an area, short range', damage: 26, range: 3, cooldown: 1.4, splash: 1.5, burn: 1.5 },
  { name: 'Wildfire', elements: [FIRE, AIR], text: 'Burns 3 creeps', damage: 12.7, range: 4.5, cooldown: 1, targets: 3, burn: 1 },
  { name: 'Sunlance', elements: [FIRE, LIGHT], text: 'Very long range, ignores armour', damage: 71, range: 7, cooldown: 1.8, pierce: true },
  { name: 'Hellfire', elements: [FIRE, DARK], text: 'Slow, huge explosions', damage: 106, range: 4, cooldown: 3, splash: 1.9 },
  { name: 'Swamp', elements: [WATER, EARTH], text: 'Slows an area strongly', damage: 37, range: 3.5, cooldown: 1, splash: 1.9, slow: [0.35, 0.43, 0.5] },
  { name: 'Blizzard', elements: [WATER, AIR], text: 'Slows 4 creeps', damage: 18.5, range: 4.8, cooldown: 0.9, targets: 4, slow: [0.25, 0.32, 0.4] },
  { name: 'Wellspring', elements: [WATER, LIGHT], text: 'Nearby towers shoot faster', damage: 0, range: 3.5, cooldown: 1, aura: { type: 'speed', bonus: [0.25, 0.4, 0.6] } },
  { name: 'Abyss', elements: [WATER, DARK], text: 'Takes a share of current health', damage: 66, range: 4, cooldown: 1.5, percent: 0.06 },
  { name: 'Sandstorm', elements: [EARTH, AIR], text: 'Area takes more damage', damage: 32, range: 4, cooldown: 1.2, splash: 1.5, weaken: [0.12, 0.18, 0.25] },
  { name: 'Crystal', elements: [EARTH, LIGHT], text: 'Nearby towers hit harder', damage: 0, range: 3.5, cooldown: 1, aura: { type: 'damage', bonus: [0.25, 0.4, 0.6] } },
  { name: 'Tomb', elements: [EARTH, DARK], text: 'Stuns', damage: 126, range: 3.5, cooldown: 2, stun: [0.6, 0.8, 1] },
  { name: 'Lightning', elements: [AIR, LIGHT], text: 'Hits 5 creeps', damage: 14, range: 5, cooldown: 0.8, targets: 5 },
  { name: 'Plague', elements: [AIR, DARK], text: 'Area damage over time, blocks healing', damage: 11.5, range: 4.5, cooldown: 1.5, splash: 1.5, burn: 3 },
  { name: 'Eclipse', elements: [LIGHT, DARK], text: 'Target takes much more damage, ignores armour', damage: 27, range: 4.5, cooldown: 1, pierce: true, weaken: [0.2, 0.3, 0.4] },
];
export const levelCost = (kind: number): number[] =>
  TOWERS[kind].elements.length === 1 ? LEVEL_COST.single : LEVEL_COST.dual;
/** Damage factor of every tower against every creep element: [tower][element], NEUTRAL included. */
export const TOWER_FACTOR = TOWERS.map((t) =>
  [...ELEMENTS.keys(), NEUTRAL].map((e) => t.elements.reduce((sum, a) => sum + elementFactor(a, e), 0) / t.elements.length));
export const available = (kind: number, elements: number[]): boolean =>
  TOWERS[kind].elements.every((e) => elements.includes(e));

// ---- spells of the wizard's cottage

/** Spells have the numbers of their elements. Everything in arrays is per level. */
export interface SpellType {
  name: string;
  text: string[];
  radius: number[]; // tiles
  /** Creeps that one cast catches. */
  limit: number[];
  /** Part of SPELL_VALUE that is damage. Less for those that do something else as well. */
  share: number;
}
export const SPELLS: SpellType[] = [
  { name: 'Blaze', radius: [1.5, 2.5, 3.5], limit: [3, 5, 8], share: 1, text: ['Sets 3 monsters on fire', 'Sets 5 monsters on fire', 'Sets 8 monsters on fire in a large area'] },
  { name: 'Frost', radius: [1.2, 2.5, 3.5], limit: [1, 4, 8], share: 1.05, text: ['Hurts one monster and slows it', 'Hurts 4 monsters and slows them', 'Hurts 8 monsters in a large area and slows them'] },
  { name: 'Quake', radius: [1.2, 1.8, 2.5], limit: [2, 3, 4], share: 1, text: ['A heavy blow for 2 monsters, ignores armour', 'A heavy blow for 3 monsters, ignores armour', 'A heavy blow for 4 monsters, ignores armour'] },
  { name: 'Banish', radius: [1.2, 1.8, 2.5], limit: [2, 4, 6], share: 1.3, text: ['Hurts 2 monsters and throws them back to the entrance. No bosses, nobody twice', 'Hurts 4 monsters and throws them back to the entrance. No bosses, nobody twice', 'Hurts 6 monsters and throws them back to the entrance. No bosses, nobody twice'] },
  { name: 'Wardbane', radius: [1.5, 2.5, 3.5], limit: [2, 5, 8], share: 1.1, text: ['Hurts 2 monsters and breaks their ward for 8 seconds', 'Hurts 5 monsters and breaks their ward for 8 seconds', 'Hurts 8 monsters in a large area and breaks their ward for 8 seconds'] },
  { name: 'Hex', radius: [1.5, 2.5, 3.5], limit: [2, 4, 7], share: 1.15, text: ['Hurts 2 monsters. They take 20% more damage for 6 seconds', 'Hurts 4 monsters. They take 30% more damage for 6 seconds', 'Hurts 7 monsters in a large area. They take 40% more damage for 6 seconds'] },
];
/** Like towers with one element. */
export const SPELL_COST = [60, 120, 300];
export const SPELL_COOLDOWN = 60; // seconds
/** A spell lies on the ground this long, and waits there for another element. */
export const SPELL_SECONDS = 4;
/**
 * Damage that one cast is worth, per level. Found with `npm run balance -- spells` and `wares`: a team with spells is about
 * as strong as one that puts the same gold into towers, if its players combine; a little weaker if they do not.
 */
export const SPELL_VALUE = [460, 1500, 4500];
export const BLAZE_SECONDS = 5;
/** Not more: slowing a part of a wave presses it together, and then it is harder to stop. */
export const FROST_SLOW = 0.35, FROST_SECONDS = [1.5, 2, 2.5];
export const WARDBANE_SECONDS = 8;
export const HEX_WEAKEN = [0.2, 0.3, 0.4], HEX_SECONDS = 6;

/** What happens to the creeps under a combination or a cataclysm. */
export interface Blow {
  text: string;
  /** Creeps it hits. */
  limit: number;
  /** Share of the full damage; less if it does something else as well. */
  share: number;
  /** Chooses those with the most health, not those closest to the exit. */
  strongest?: boolean;
  pierce?: boolean;
  /** The damage comes over `BLAZE_SECONDS` and stops healing. */
  burn?: boolean;
  slow?: number;
  weaken?: number;
  stun?: number; // seconds, not bosses
  /** Towers there become better instead: bonus per level. */
  aura?: { type: Aura; bonus: number[] };
  /** Factor on the radius. */
  wide?: number;
}
/** How long slows, weakening and auras of a blow last. */
export const BLOW_SECONDS = 4, BLESSING_SECONDS = 10;
/** What a combination adds, as a share of the value of both spells. */
export const COMBINE_SHARE = 0.35;
/** Two elements on the same ground become what the tower with both elements is called; in the order of `TOWERS`, from Steam on. */
export const COMBINATIONS: Blow[] = [
  { text: 'Scalds and slows a group', limit: 10, share: 0.9, slow: 0.35 },
  { text: 'Burns a few monsters badly', limit: 5, share: 1.1, burn: true },
  { text: 'Burns many monsters in a very large area', limit: 14, share: 1.1, burn: true, wide: 1.4 },
  { text: 'Hits the 3 strongest, ignores armour', limit: 3, share: 1, strongest: true, pierce: true },
  { text: 'A huge explosion', limit: 14, share: 1.1, wide: 1.5 },
  { text: 'Holds a group in the mud', limit: 12, share: 0.6, slow: 0.6 },
  { text: 'Slows many monsters in a very large area', limit: 16, share: 0.8, slow: 0.4, wide: 1.4 },
  { text: 'Towers there shoot faster for 10 seconds', limit: 0, share: 0, aura: { type: 'speed', bonus: [0.25, 0.4, 0.6] }, wide: 1.4 },
  { text: 'Drags the strongest monster into the deep', limit: 1, share: 0.9, strongest: true },
  { text: 'A group takes 25% more damage', limit: 12, share: 0.6, weaken: 0.25 },
  { text: 'Towers there hit harder for 10 seconds', limit: 0, share: 0, aura: { type: 'damage', bonus: [0.25, 0.4, 0.6] }, wide: 1.4 },
  { text: 'Stuns a group, but no bosses', limit: 8, share: 0.6, stun: 1.5 },
  { text: 'Jumps across very many monsters', limit: 24, share: 1.1, wide: 1.3 },
  { text: 'Damage over time for a group, stops healing', limit: 10, share: 1.1, burn: true },
  { text: 'The 4 strongest take 40% more damage', limit: 4, share: 0.6, strongest: true, pierce: true, weaken: 0.4 },
];
export const combination = (a: number, b: number): number => TOWERS.findIndex((t) => t.elements.length === 2 && a !== b && t.elements.includes(a) && t.elements.includes(b));
export const blowOf = (tower: number): Blow => COMBINATIONS[tower - ELEMENTS.length];

/** Not for sale: it wakes up when all three spells of a player are on the highest level. */
export const CATACLYSM = 6;
export const ALL_SPELLS = [...SPELLS.keys(), CATACLYSM];
export const CATACLYSM_COOLDOWN = 150, CATACLYSM_RADIUS = 3.5, CATACLYSM_VALUE = 12500;
/** The seconds until it lands. */
export const CATACLYSM_DELAY = 0.7;
/** By the first element of the player. */
export const CATACLYSMS: (Blow & { name: string })[] = [
  { name: 'Meteor', text: 'Sets 14 monsters on fire', limit: 14, share: 1.1, burn: true },
  { name: 'Flood', text: 'Stops 20 monsters for 2.5 seconds and slows them', limit: 20, share: 0.5, stun: 2.5, slow: 0.5 },
  { name: 'Earthquake', text: 'Crushes 5 monsters, ignores armour', limit: 5, share: 1, pierce: true },
  { name: 'Tornado', text: 'Tears at 25 monsters', limit: 25, share: 1.1 },
  { name: 'Sunbeam', text: 'Burns a hole into the strongest monster', limit: 1, share: 1.1, strongest: true, pierce: true },
  { name: 'Black hole', text: '14 monsters take 40% more damage', limit: 14, share: 0.6, weaken: 0.4 },
];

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
  /** By element: every element has its own family of creeps. */
  names: string[];
  /** What is special about them, in one or two words. */
  trait: string;
  /** What the guide calls all of them together. */
  role: string;
  radius: number; // tiles
  speed: number; // tiles per second
  lives: number; // lost when it escapes
}
export const WALKER = 0, RUNNER = 1, SWARM = 2, ARMOURED = 3, HEALER = 4, BOSS = 5, FINAL_BOSS = 6;
export const CREEPS: CreepType[] = [
  { names: ['Demons', 'Fishmen', 'Orcs', 'Yetis', 'Rangers', 'Ghouls'], trait: '', role: 'Walkers', radius: 0.32, speed: 4, lives: 1 },
  { names: ['Raptors', 'Frogs', 'Bulls', 'Wind Horses', 'Stags', 'Wolves'], trait: 'fast', role: 'Runners', radius: 0.27, speed: 6, lives: 1 },
  { names: ['Drakes', 'Piranhas', 'Rats', 'Wasps', 'Spirits', 'Bats'], trait: 'many', role: 'Swarms', radius: 0.2, speed: 4.5, lives: 0.5 },
  { names: ['Barbarians', 'Crabs', 'Stone Giants', 'Hornets', 'Knights', 'Skeletons'], trait: 'armour', role: 'Armoured', radius: 0.36, speed: 3.5, lives: 1 },
  { names: ['Fire Priests', 'Squids', 'Mushroom Kings', 'Cloud Kings', 'Mages', 'Shamans'], trait: 'heal', role: 'Healers', radius: 0.32, speed: 4, lives: 1 },
  { names: ['Infernal', 'Leviathan', 'Golem', 'Roc', 'Seraph', 'Reaper'], trait: 'boss', role: 'Boss', radius: 0.6, speed: 3, lives: 5 },
  // If it gets out, the game is lost.
  { names: ['', '', '', '', '', '', 'Walking Citadel'], trait: 'last boss', role: 'Last boss', radius: 0.9, speed: 1.8, lives: 1000 },
];
export const isBoss = (kind: number): boolean => kind >= BOSS;
/**
 * Factor on all damage until a creep has passed the portal in the centre. Without it the
 * outer plots kill nearly everything on the way in and the inner players have nothing to do.
 */
export const WARD = 0.42;
/** Factor on damage that does not ignore armour. */
export const ARMOUR = 0.6;
/** Share of maximum health per second for creeps near a shaman. Several shamans do not add up. */
export const HEAL_SHARE = 0.03, HEAL_RADIUS = 2;

/**
 * What the boss of each element can do. `health` makes up for it, so that no boss is harder than another, from
 * `npm run balance -- bosses`.
 */
export const BOSS_POWERS: { text: string; health: number }[] = [
  { text: 'towers near it shoot slower', health: 0.87 },
  { text: 'heals itself unless it burns', health: 0.84 },
  { text: 'has armour until half its health is gone', health: 0.82 },
  { text: 'dashes forward again and again', health: 0.85 },
  { text: 'gets its ward back for a while on the way out', health: 0.91 },
  { text: 'sets ghosts free when it dies', health: 0.98 },
];
/** The heat of the Infernal: tiles around it, and by how much towers there are slower. */
export const HEAT_RADIUS = 3.5, HEAT_SLOW = 0.35;
/** Share of its health that the Leviathan heals on its way from the entrance to the exit, on every map the same. */
export const REGROW_SHARE = 0.35;
/** The Roc flies this many tiles out of every DASH_EVERY so much faster. */
export const DASH_TILES = 4, DASH_EVERY = 14, DASH_SPEED = 2.5;
/** By place, not by time, so that slowing it always helps. Several Rocs do not dash together. */
export const dashes = (id: number, dist: number): boolean => (dist + id * 5) % DASH_EVERY < DASH_TILES;
/** The part of the way out on which the Seraph has its ward again. */
export const SECOND_WARD = [0.3, 0.55];
export const GHOSTS = 5, GHOST_HEALTH = 0.06;

/**
 * The portal does not take the ward of the last boss. Only a combination of two spells breaks it, for this many seconds;
 * more of them at once do not add up. Without the cottage nobody has spells, so its ward ends in the centre like all others.
 */
export const CITADEL_OPEN_SECONDS = 8;
/** Radius of its ward. The combination only has to touch it, because aiming at something so tall is hard. */
export const CITADEL_RADIUS = 1.5;
/** Towers with two elements wear its ward down: it also breaks when they did this share of its health to it. */
export const CITADEL_WEAR = 0.15;
/** No spell, combination or cataclysm takes more than this share of its health, or one Sunbeam would end the game for a single player. */
export const CITADEL_SPELL_CAP = 0.12;

/** Whether creeps have their ward at this place, if no spell took it. `last` is the end of the track. */
export function wardedAt(kind: number, element: number, dist: number, centre: number, last: number, cottage: boolean): boolean {
  if (dist < centre || (kind === FINAL_BOSS && cottage)) return true;
  const out = (dist - centre) / (last - centre);
  return kind === BOSS && element === LIGHT && out >= SECOND_WARD[0] && out < SECOND_WARD[1];
}

/** Main creep type of a wave (1-based). Every 5th wave brings bosses, the last one its own. */
export function waveKind(wave: number): number {
  if (wave === WAVES) return FINAL_BOSS;
  if (wave % 5 === 0) return BOSS;
  if (wave < 7) return [WALKER, RUNNER, SWARM, ARMOURED][(wave - 1) % 5 % 4];
  return [WALKER, RUNNER, HEALER, ARMOURED, SWARM][(wave + Math.floor(wave / 5)) % 5];
}

/** Several bosses for larger groups. Only the last one is always alone. */
export const bossCount = (players: number): number => Math.ceil(players / 4);
/** Share of the last wave's health per player, from `npm run balance -- citadel`. Low, because it must not escape. */
const FINAL_BOSS_HEALTH = 0.14;
/** Small groups get some on top, or it would be weaker than the boss of wave 20: half as much again for one player, nothing from 4 on. */
const finalBossHealth = (players: number): number => FINAL_BOSS_HEALTH * (players + Math.max(0, 4 - players) / 6);

/** One wave as groups. `health` is each creep's share of the wave's health per player. */
export function waveGroups(wave: number, players: number): { kind: number; count: number; health: number }[] {
  switch (waveKind(wave)) {
    case RUNNER: return [{ kind: RUNNER, count: 8 * players, health: 0.8 / 8 }];
    case SWARM: return [{ kind: SWARM, count: 20 * players, health: 1 / 20 }];
    case ARMOURED: return [{ kind: ARMOURED, count: 6 * players, health: 0.75 / 6 }];
    case HEALER: return [
      { kind: WALKER, count: 6 * players, health: 0.68 / 8 },
      { kind: HEALER, count: 2 * players, health: 0.68 / 8 },
    ];
    case BOSS: {
      const bosses = bossCount(players);
      return [
        { kind: WALKER, count: 4 * players, health: 0.5 / 4 },
        { kind: BOSS, count: bosses, health: (0.4 * players) / bosses },
      ];
    }
    case FINAL_BOSS: return [
      { kind: WALKER, count: 6 * players, health: 0.3 / 6 }, // some of every element
      { kind: FINAL_BOSS, count: 1, health: finalBossHealth(players) },
    ];
    default: return [{ kind: WALKER, count: 8 * players, health: 1 / 8 }];
  }
}

/** Waves without a boss get this share of health on top in wave 1, then less and less until `EARLY_UNTIL`. */
const EARLY_HEALTH = 0.9, EARLY_UNTIL = 19;
/** 1 in the first wave, 0 from `EARLY_UNTIL` on. */
const early = (wave: number): number => Math.max(0, 1 - (wave - 1) / (EARLY_UNTIL - 1));
/** Health per player and wave, before player scaling and difficulty. */
export const waveHealth = (wave: number): number => 230 * wave ** 0.95 * 1.11 ** (wave - 1)
  * (isBoss(waveKind(wave)) ? 1 : 1 + EARLY_HEALTH * early(wave));

export type Difficulty = 'easy' | 'normal' | 'hard';
export const DIFFICULTY: Record<Difficulty, number> = { easy: 0.8, normal: 1, hard: 1.15 };

/** Health factor by map size and active players, so that every group has the same chance. */
export const PLAYER_SCALING: Record<MapSize, [players: number, factor: number][]> = {
  4: [[1, 0.64], [2, 0.9], [3, 1.1], [4, 1.31]],
  8: [[2, 0.88], [4, 1.13], [6, 1.23], [8, 1.41]],
  12: [[4, 1.07], [8, 1.23], [10, 1.37], [12, 1.47]],
  16: [[6, 1.05], [12, 1.42], [16, 1.53]],
};
/**
 * The same for games with the cottage, because spells make the players stronger. Bots get the same chance as without
 * it. They cast every spell the moment it is ready; people do not, so for them it may be a little harder.
 */
export const COTTAGE_SCALING: typeof PLAYER_SCALING = {
  4: [[1, 0.66], [2, 0.9], [3, 1.12], [4, 1.31]],
  8: [[2, 0.88], [4, 1.14], [6, 1.28], [8, 1.48]],
  12: [[4, 1.13], [8, 1.31], [10, 1.49], [12, 1.64]],
  16: [[6, 1.18], [12, 1.54], [16, 1.74]],
};
/** Small groups start with this factor and come down to their own one: the first tower is as good alone as in a team. */
const FIRST_SCALING = 0.95;
export function playerScaling(size: MapSize, players: number, cottage = false, wave = WAVES): number {
  const points = (cottage ? COTTAGE_SCALING : PLAYER_SCALING)[size];
  let own = points[points.length - 1][1];
  for (let i = points.length - 1; i > 0; i--) {
    const [n0, f0] = points[i - 1], [n1, f1] = points[i];
    if (players <= n1) own = f0 + ((f1 - f0) * (players - n0)) / (n1 - n0);
  }
  return own + Math.max(0, FIRST_SCALING - own) * early(wave);
}
