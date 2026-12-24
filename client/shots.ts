// How the shots of each tower look, as data. What the styles mean is drawn in effects.ts.
import { AIR, DARK, EARTH, ELEMENTS, FIRE, LIGHT, TOWERS, WATER } from '../shared/data.ts';
import { shade } from './view.ts';

/**
 * orb: flies in an arc, with a trail and a bright core from level 2 on. beam: straight ray. bolt: jagged ray.
 * gust: a whirl of wind.
 */
export type Style = 'orb' | 'beam' | 'bolt' | 'gust';
/** What flies around when it hits: tongues of fire, drops, stones that fall, or lights that rise. */
export type Debris = 'flames' | 'drops' | 'stones' | 'motes';
/**
 * What a tower on level 3 does all the time. embers: sparks rise from the top. mist: haze at the foot.
 * motes: lights circle around it. glimmer: flashes on its sides. storm: small bolts at the top. wisps: dark smoke rises.
 */
export type Idle = 'embers' | 'mist' | 'motes' | 'glimmer' | 'storm' | 'wisps';

export interface ShotLook {
  style: Style;
  /** The shot itself, its bright middle, and what it leaves behind. */
  color: number; core: number; trail: number;
  debris: Debris;
  idle: Idle;
}

const DEBRIS: Record<number, Debris> = { [FIRE]: 'flames', [WATER]: 'drops', [EARTH]: 'stones', [AIR]: 'motes', [LIGHT]: 'motes', [DARK]: 'motes' };
const IDLE: Record<number, Idle> = { [FIRE]: 'embers', [WATER]: 'mist', [EARTH]: 'glimmer', [AIR]: 'motes', [LIGHT]: 'motes', [DARK]: 'wisps' };

/** Follows from the elements, as long as a tower has nothing of its own below. */
function usual(kind: number): ShotLook {
  const t = TOWERS[kind], [first, second = first] = t.elements, has = (e: number) => t.elements.includes(e), color = ELEMENTS[first].color;
  return {
    style: t.splash || t.burn ? 'orb' : has(LIGHT) && has(AIR) ? 'bolt' : has(LIGHT) ? 'beam' : has(AIR) ? 'gust' : 'orb',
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
};
export const LOOKS: ShotLook[] = TOWERS.map((t, kind) => ({ ...usual(kind), ...OWN[t.name] }));

/** By level: size of the shot, and the time it gathers strength before it flies, in milliseconds. */
export const POWER = [0.8, 1.15, 1.75], CHARGE_MS = [0, 0, 130];
