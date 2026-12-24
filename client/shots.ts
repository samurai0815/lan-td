// How the shots of each tower look, as data. What the words mean is drawn in effects.ts.
import { AIR, DARK, EARTH, ELEMENTS, FIRE, LIGHT, TOWERS, WATER } from '../shared/data.ts';
import type { Picture } from './shot-art.ts';
import { shade } from './view.ts';

/**
 * orb: flies in an arc, with a trail and a bright core from level 2 on. body: a thing of its own, see `Body`. beam: straight ray.
 * bolt: jagged ray with side branches. lance: a ray that ends in a point behind its target. tendril: an arm of water that reaches out.
 */
export type Style = 'orb' | 'body' | 'beam' | 'bolt' | 'lance' | 'tendril';
/** What flies around when it hits. */
export type Debris = 'flames' | 'drops' | 'stones' | 'motes' | 'rocks' | 'lava' | 'mud' | 'snow' | 'threads' | 'wisps' | 'steam' | 'sand' | 'spores';
/** What a hit of level 2 and 3 leaves at its target. */
export type Mark = 'crater' | 'slash' | 'curse' | 'geyser' | 'puddle' | 'mire' | 'firewhirl' | 'flare' | 'blast' | 'frost' | 'whirlpool' | 'twister' | 'grave' | 'shock' | 'fumes' | 'eclipse';
/**
 * What a tower on level 3 does all the time. embers: sparks rise from the top. mist: haze at the foot.
 * motes: lights circle around it. glimmer: flashes on its sides. storm: small bolts at the top. The others are named after what one sees.
 */
export type Idle = 'embers' | 'mist' | 'motes' | 'glimmer' | 'storm' | 'wisps' | 'pebbles' | 'breeze' | 'steam' | 'lava' | 'flames' | 'sun' | 'hell'
  | 'bubbles' | 'snow' | 'spring' | 'depths' | 'sand' | 'souls' | 'fumes' | 'dusk';

export interface Body {
  picture: Picture; tint: number;
  /** Covers what is behind it. Everything else is made of light. */
  solid?: boolean;
  /** Light around it, in the colour of the shot. */
  halo?: Picture | 'glow';
  ms: number; arc: number; size: number;
  /** Pixels that it swerves to the side; the shots of one volley take different sides. */
  side?: number;
  /** Turns, in radians per second. 0 stays upright; without it, it points to where it flies. */
  spin?: number;
  /** Hits the ground below its target, not its middle. */
  low?: boolean;
  /** What it leaves behind on its way. */
  wake: 'glow' | 'smoke' | 'threads';
}
export interface ShotLook {
  style: Style;
  body?: Body;
  /** The shot itself, its bright middle, and what it leaves behind. */
  color: number; core: number; trail: number;
  debris: Debris;
  mark?: Mark;
  idle: Idle;
}

const DEBRIS: Record<number, Debris> = { [FIRE]: 'flames', [WATER]: 'drops', [EARTH]: 'stones', [AIR]: 'motes', [LIGHT]: 'motes', [DARK]: 'motes' };
const IDLE: Record<number, Idle> = { [FIRE]: 'embers', [WATER]: 'mist', [EARTH]: 'glimmer', [AIR]: 'motes', [LIGHT]: 'motes', [DARK]: 'wisps' };

/** Follows from the elements, as long as a tower has nothing of its own below. */
function usual(kind: number): ShotLook {
  const t = TOWERS[kind], [first, second = first] = t.elements, color = ELEMENTS[first].color;
  return {
    style: t.elements.includes(LIGHT) ? 'beam' : 'orb',
    color, core: shade(color, 0.7), trail: second === first ? shade(color, 0.35) : ELEMENTS[second].color,
    debris: DEBRIS[first], idle: IDLE[first],
  };
}
/** What makes a tower special, by name. */
const OWN: Record<string, Partial<ShotLook>> = {
  Fire: { color: 0xff6a1a, core: 0xfff0b0, trail: 0xff8a2a },
  Water: { color: 0x2f9bff, core: 0xe8fbff, trail: 0x7fdcff },
  Light: { color: 0xffd34a, core: 0xffffff, trail: 0xfff0b0 },
  Crystal: { color: 0x46f0e0, core: 0xffffff, trail: 0xff7ad0, idle: 'glimmer' },

  Earth: {
    color: 0xc08a4c, core: 0xffe2b0, trail: 0xb89468, debris: 'rocks', mark: 'crater', idle: 'pebbles',
    style: 'body', body: { picture: 'rock', tint: 0xc09a70, solid: true, ms: 290, arc: 34, size: 0.4, spin: 9, low: true, wake: 'smoke' },
  },
  Air: {
    color: 0xaef5e2, core: 0xffffff, trail: 0xd8fff4, debris: 'threads', mark: 'slash', idle: 'breeze',
    style: 'body', body: { picture: 'blade', tint: 0xd4fff2, ms: 190, arc: 5, size: 0.5, side: 10, wake: 'threads' },
  },
  Dark: {
    color: 0x9a3cff, core: 0xe6c8ff, trail: 0x4a2478, debris: 'wisps', mark: 'curse', idle: 'wisps',
    style: 'body', body: { picture: 'disc', tint: 0x14061f, solid: true, halo: 'wave', ms: 270, arc: 8, size: 0.36, side: 22, wake: 'smoke' },
  },
  Steam: {
    color: 0xbfe6f5, core: 0xffffff, trail: 0xe6f2f6, debris: 'steam', mark: 'geyser', idle: 'steam',
    style: 'body', body: { picture: 'puff', tint: 0xf4fbff, solid: true, ms: 220, arc: 6, size: 0.45, spin: 3, wake: 'smoke' },
  },
  Magma: {
    color: 0xff5a14, core: 0xffe08a, trail: 0xc8480c, debris: 'lava', mark: 'puddle', idle: 'lava',
    style: 'body', body: { picture: 'lava', tint: 0xffffff, solid: true, ms: 310, arc: 42, size: 0.42, spin: 7, low: true, wake: 'glow' },
  },
  Wildfire: {
    color: 0xe84c08, core: 0xfff3b8, trail: 0x8a340a, debris: 'flames', mark: 'firewhirl', idle: 'flames',
    style: 'body', body: { picture: 'comet', tint: 0xff9226, halo: 'comet', ms: 270, arc: 6, size: 0.45, side: 42, wake: 'glow' },
  },
  Sunlance: { color: 0xffa322, core: 0xfffbe0, trail: 0xffe08a, style: 'lance', debris: 'motes', mark: 'flare', idle: 'sun' },
  Hellfire: {
    color: 0xff1e3c, core: 0xffb090, trail: 0x3a1420, debris: 'flames', mark: 'blast', idle: 'hell',
    style: 'body', body: { picture: 'lava', tint: 0xff8080, solid: true, halo: 'glow', ms: 380, arc: 58, size: 0.62, spin: 5, low: true, wake: 'smoke' },
  },
  Swamp: {
    color: 0x9ab83c, core: 0xe0f08a, trail: 0x5e6a28, debris: 'mud', mark: 'mire', idle: 'bubbles',
    style: 'body', body: { picture: 'glob', tint: 0x98a440, solid: true, ms: 310, arc: 38, size: 0.42, spin: 4, low: true, wake: 'smoke' },
  },
  Blizzard: {
    color: 0x8fdcff, core: 0xffffff, trail: 0x24648c, debris: 'snow', mark: 'frost', idle: 'snow',
    style: 'body', body: { picture: 'flake', tint: 0x6cbcec, ms: 230, arc: 8, size: 0.42, side: 16, spin: 9, wake: 'glow' },
  },
  Wellspring: { color: 0x5ce0ff, core: 0xfff4c0, trail: 0xffe07a, debris: 'drops', idle: 'spring' },
  Abyss: { color: 0x18b4d8, core: 0x9af4ff, trail: 0x0a2a5c, style: 'tendril', debris: 'motes', mark: 'whirlpool', idle: 'depths' },
  Sandstorm: {
    color: 0xe8b860, core: 0xfff0c8, trail: 0xd8b070, debris: 'sand', mark: 'twister', idle: 'sand',
    style: 'body', body: { picture: 'funnel', tint: 0xe6bc78, solid: true, ms: 290, arc: 0, size: 0.5, spin: 0, low: true, wake: 'smoke' },
  },
  Tomb: {
    color: 0x8f7cff, core: 0xdcd4ff, trail: 0x4a34a8, debris: 'rocks', mark: 'grave', idle: 'souls',
    style: 'body', body: { picture: 'slab', tint: 0xb0a4cc, solid: true, ms: 330, arc: 62, size: 0.45, spin: 0, low: true, wake: 'glow' },
  },
  Lightning: { color: 0x5f9cff, core: 0xffffff, trail: 0xffe35a, style: 'bolt', debris: 'motes', mark: 'shock', idle: 'storm' },
  Plague: {
    color: 0x8be02a, core: 0xe4ff9a, trail: 0x86b82c, debris: 'spores', mark: 'fumes', idle: 'fumes',
    style: 'body', body: { picture: 'puff', tint: 0xb4e83c, solid: true, ms: 330, arc: 30, size: 0.52, spin: 4, wake: 'smoke' },
  },
  Eclipse: {
    color: 0xffb52e, core: 0xfff2c0, trail: 0x6420c0, debris: 'motes', mark: 'eclipse', idle: 'dusk',
    style: 'body', body: { picture: 'disc', tint: 0x0a0414, solid: true, halo: 'corona', ms: 240, arc: 4, size: 0.42, spin: 6, wake: 'glow' },
  },
};
export const LOOKS: ShotLook[] = TOWERS.map((t, kind) => ({ ...usual(kind), ...OWN[t.name] }));

/** By level: size of the shot, and the time it gathers strength before it flies, in milliseconds. */
export const POWER = [0.8, 1.15, 1.75], CHARGE_MS = [0, 0, 130];
