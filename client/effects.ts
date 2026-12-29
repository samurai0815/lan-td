// Short-lived effects: projectiles, beams, explosions, sparks. Nothing here affects the game.
import { Container, Graphics, Sprite, type Texture } from 'pixi.js';
import { TOWERS } from '../shared/data.ts';
import type { Art } from './art.ts';
import { CHARGE_MS, LOOKS, POWER, type Debris, type Mark, type ShotLook } from './shots.ts';
import { CIRCLE_H, CIRCLE_W, shade } from './view.ts';

export interface Particle {
  sprite: Sprite; born: number; life: number;
  x: number; y: number; vx: number; vy: number; gravity: number; scale: number; grow: number;
  /** Then x and y count from there. */
  on?: Target;
  /** Stretches it upwards, and turns it, from `angle` on. */
  tall?: number; spin?: number; angle?: number;
  /** Lies on the ground. */
  flat?: boolean;
  /** Circles around its place, this many radians per second, starting at `angle`. Then x is the radius, and vx makes it wider. */
  orbit?: number;
  /** Stays strong almost to the end. */
  hold?: boolean;
  /** Fades in and out, and is never stronger than this. */
  faint?: number;
  mirror?: boolean;
}
/** What a shot flies to. It moves on, and stays where it was when the creep dies. `lift` is the height of its middle. */
export interface Target { x: number; y: number; lift: number }
interface Shot { sprite: Sprite; core?: Sprite; x1: number; y1: number; to: Target; arc: number; side: number; born: number; life: number; kind: number; level: number }
interface Line { x1: number; y1: number; to: Target; color: number; core: number; trail: number; born: number; life: number; style: 'beam' | 'bolt' | 'lance' | 'tendril'; level: number }
/** How the pieces of a kind of debris look and fly. Speeds are in pixels per second. */
interface Pieces {
  picture: Texture; solid?: boolean; tints?: number[];
  start: number; out: number; outDown: number; up: number; upMore: number; gravity: number;
  life: number; lifeMore: number; size: number; grow: number;
  spin?: number; faint?: number; hold?: boolean;
}
interface Ring { x: number; y: number; on?: Target; radius: number; color: number; born: number; life: number }

/** Beyond this the screen is full anyway. */
const MAX_PARTICLES = 1500;
const FLAMES = [0xff5a1a, 0xff8a2a, 0xffc060], SOOT = 0x2a1a22, TURN = Math.PI * 2;
/** Above this, shots lose their trails first, and impacts become simple. */
const MAX_TRAIL = 700;
/** With more shots than this in the air at once, level 3 leaves out its extras: nobody could tell them apart, and it would only be white. */
const MANY_SHOTS = 40;
/** Rings are drawn anew for every picture, which costs more than sprites. */
const MAX_RINGS = 40;
/** The constant effects of level 3 share this with everything else that is going on: they are the first to give way. */
const MAX_IDLE = 170;
/** Share of its life in which an arm of water gets to its target. */
const REACH = 0.3;
/** Shots of one volley swerve this far, as a share of `side`. */
const SIDES = [1, -1, 0.45, -0.45, 0.1];

/** A ward needs this long to grow again. */
export const MEND_MS = 450;

export class Effects {
  readonly layer = new Container();
  private readonly lines = new Graphics();
  /** Stone, smoke and mud: things that do not glow. */
  private readonly solid = new Container();
  private readonly sprites = new Container();
  private readonly pieces: Record<Debris, Pieces>;
  private readonly spare: Sprite[] = [];
  private particles: Particle[] = [];
  private shots: Shot[] = [];
  private beams: Line[] = [];
  private rings: Ring[] = [];

  constructor(private readonly art: Art) {
    this.sprites.blendMode = 'add';
    this.layer.addChild(this.lines, this.solid, this.sprites);
    const { glow, shard, shots: { rock, disc, flake, puff, bubble } } = art;
    this.pieces = {
      flames: { picture: glow, tints: FLAMES, start: 6, out: 42, outDown: 30, up: 45, upMore: 45, gravity: 0, life: 300, lifeMore: 260, size: 0.95, grow: -0.8 },
      drops: { picture: shard, start: 0, out: 85, outDown: 60, up: 70, upMore: 60, gravity: 360, life: 380, lifeMore: 200, size: 1.25, grow: -0.8 },
      stones: { picture: shard, start: 0, out: 70, outDown: 50, up: 80, upMore: 40, gravity: 420, life: 400, lifeMore: 180, size: 1.7, grow: -0.7 },
      motes: { picture: glow, start: 8, out: 50, outDown: 50, up: 18, upMore: 0, gravity: 0, life: 320, lifeMore: 300, size: 0.4, grow: -0.3 },
      rocks: { picture: rock, solid: true, start: 4, out: 80, outDown: 45, up: 95, upMore: 60, gravity: 480, life: 430, lifeMore: 160, size: 0.21, grow: -0.06, spin: 9, hold: true },
      lava: { picture: glow, tints: [0xff4a10, 0xff8a20, 0xffd870], start: 3, out: 72, outDown: 45, up: 95, upMore: 60, gravity: 430, life: 420, lifeMore: 180, size: 0.5, grow: -0.3 },
      mud: { picture: disc, solid: true, tints: [0x545c24, 0x8a963c, 0x6c7630], start: 3, out: 78, outDown: 45, up: 80, upMore: 60, gravity: 430, life: 420, lifeMore: 160, size: 0.17, grow: -0.08, hold: true },
      snow: { picture: flake, tints: [0xb8e4ff, 0x78bce8], start: 4, out: 66, outDown: 40, up: 34, upMore: 30, gravity: 80, life: 420, lifeMore: 300, size: 0.2, grow: -0.08, spin: 5 },
      threads: { picture: shard, start: 4, out: 110, outDown: 66, up: 10, upMore: 0, gravity: 0, life: 200, lifeMore: 140, size: 1.2, grow: -0.9 },
      wisps: { picture: puff, solid: true, tints: [0x32104e, 0x1c0a2c], start: 4, out: 30, outDown: 16, up: 22, upMore: 24, gravity: 0, life: 520, lifeMore: 300, size: 0.2, grow: 0.22, spin: 2, faint: 0.8 },
      steam: { picture: puff, solid: true, tints: [0xffffff, 0xdcecf2], start: 6, out: 44, outDown: 22, up: 26, upMore: 34, gravity: 0, life: 460, lifeMore: 300, size: 0.24, grow: 0.36, spin: 1.5, faint: 0.8 },
      sand: { picture: shard, solid: true, tints: [0xf4d898, 0xc89a50], start: 4, out: 90, outDown: 45, up: 40, upMore: 40, gravity: 190, life: 340, lifeMore: 200, size: 0.6, grow: -0.3 },
      spores: { picture: bubble, tints: [0x9ae83a, 0xd8ff7a], start: 5, out: 40, outDown: 22, up: 20, upMore: 30, gravity: 0, life: 480, lifeMore: 340, size: 0.17, grow: 0.06 },
    };
  }

  /** How many particles there are. */
  get load(): number { return this.particles.length; }
  private get crowded(): boolean { return this.shots.length + this.beams.length > MANY_SHOTS || this.particles.length > MAX_TRAIL; }

  /** Returns when it hits. Things may be born in the future: nobody sees them before. */
  shoot(kind: number, level: number, x1: number, y1: number, to: Target, now: number): number {
    const { style, body, color, core, trail } = LOOKS[kind], power = POWER[level], born = now + CHARGE_MS[level];
    if (level === 2 && !this.crowded) this.charge(kind, x1, y1, now);
    if (body) {
      const { picture, tint, solid, halo, ms: life } = body;
      const sprite = this.sprite(this.art.shots[picture], tint, solid), side = (body.side ?? 0) * SIDES[this.volley(x1, y1, now) % SIDES.length];
      const light = halo && (level || halo !== 'glow') && !this.crowded ? this.sprite(halo === 'glow' ? this.art.glow : this.art.shots[halo], color) : undefined;
      this.shots.push({ sprite, core: light, x1, y1, to, arc: body.arc * (1 + level * 0.12), side, born, life, kind, level });
      return born + life;
    }
    if (style !== 'orb' && style !== 'body') {
      const life = { beam: 170 + level * 30, bolt: 130 + level * 30, lance: 180 + level * 90, tendril: 320 + level * 90 }[style], hit = style === 'tendril' ? born + life * REACH : born;
      this.beams.push({ x1, y1, to, color, core, trail, born, life, style, level });
      this.impact(kind, level, to, hit);
      return hit;
    }
    const splash = TOWERS[kind].splash ?? 0, life = splash ? 230 : 160 + level * 15;
    const sprite = this.sprite(this.art.glow, color);
    sprite.scale.set((splash ? 1.1 : 0.85) * power);
    this.shots.push({ sprite, core: level && !this.crowded ? this.sprite(this.art.glow, core) : undefined, x1, y1, to, arc: splash ? 26 + level * 4 : 6 + level * 3, side: 0, born, life, kind, level });
    return born + life;
  }

  private volleyKey = '';
  private volleyShots = 0;
  /** Counts the shots that a tower fires at the same moment. */
  private volley(x: number, y: number, now: number): number {
    const key = `${x},${y},${now}`;
    this.volleyShots = key === this.volleyKey ? this.volleyShots + 1 : 0;
    this.volleyKey = key;
    return this.volleyShots;
  }

  private charged = '';
  /** Light flows into the top of a level 3 tower, then it flares up. A tower with several targets does it once. */
  private charge(kind: number, x: number, y: number, now: number): void {
    const key = `${x},${y},${now}`, { color, core } = LOOKS[kind], ms = CHARGE_MS[2];
    if (key === this.charged) return;
    this.charged = key;
    this.particle(this.art.glow, x, y, 0, 0, color, now, ms + 60, 0.5, 2.2, 0);
    this.particle(this.art.star, x, y, 0, 0, core, now + ms - 40, 190, 0.35, 0.75, 0).spin = 1.2;
    for (let i = 0; i < 5; i++) {
      const a = Math.random() * Math.PI * 2, r = 22 + Math.random() * 10, x0 = Math.cos(a) * r, y0 = Math.sin(a) * r;
      this.particle(this.art.glow, x + x0, y + y0, (-x0 * 1000) / ms, (-y0 * 1000) / ms, core, now, ms, 0.12, 0.25, 0);
    }
  }

  /** What a hit looks like; it stays with the creep, or it would seem to miss. */
  private impact(kind: number, level: number, to: Target, now: number): void {
    const look = LOOKS[kind], { color, core, debris, mark, body } = look, splash = TOWERS[kind].splash, few = this.crowded, y = body?.low ? -8 : -to.lift;
    if (splash) {
      if (this.rings.length < MAX_RINGS) this.rings.push({ x: 0, y: 0, on: to, radius: splash, color, born: now, life: 300 + level * 40 });
      if (!mark) this.particle(this.art.glow, 0, y, 0, 0, color, now, 200 + level * 40, few ? 1.4 : 1.4 + level * 0.5, 0.9, 0, to);
    }
    if (mark) {
      const tint = body?.solid ? body.tint : color;
      if (level === 0 || few) { this.debris(debris, 0, y, tint, 3, 0.8, now, to); return; }
      const volley = (TOWERS[kind].targets ?? 1) > 1; // together they are enough
      this.debris(debris, 0, y, tint, level === 2 ? (volley ? 5 : 9) : 4, 0.75 + level * 0.3, now, to);
      this.mark(mark, look, level === 2 ? 1 : 0.6, to, now);
      return;
    }
    if (level === 0 || few) { this.spark(0, y, color, splash ? 4 : 2, now, 60, to); return; }
    this.debris(debris, 0, y, color, level === 2 ? 9 : 4, 0.75 + level * 0.3, now, to);
    if (level < 2) return;
    this.particle(this.art.star, 0, -to.lift, 0, 0, core, now, 210, 0.55, 0.7, 0, to).spin = 0.6;
    this.particle(this.art.glow, 0, -to.lift * 0.4, 0, 0, color, now, 300, 1.7, 0.8, 0, to);
    if (this.rings.length < MAX_RINGS) this.rings.push({ x: 0, y: 0, on: to, radius: (splash ?? 0.7) * 0.75, color: core, born: now + 50, life: 260 });
  }

  /** What makes a hit of this tower special. `size` is 1 on level 3. Everything stays with the target. */
  private mark(mark: Mark, { color, core, trail }: ShotLook, size: number, to: Target, now: number): void {
    const { cloud, glow, star, pillar, gust, shots: P } = this.art, big = size === 1, mid = -to.lift, some = () => Math.random() - 0.5;
    const put = (picture: Texture, tint: number, x: number, y: number, born: number, life: number, scale: number, grow: number, more: Partial<Particle> = {}, solid = false) =>
      Object.assign(this.particle(picture, x, y, 0, 0, tint, now + born, life, scale * size, grow * size, 0, to, solid), more);
    /** Clouds that roll away over the ground. */
    const dust = (count: number, tint: number, out: number, up: number, life: number, scale: number, faint: number) => {
      for (let i = 0; i < count; i++) {
        const a = (i / count) * TURN + Math.random() * 0.6;
        put(P.puff, tint, Math.cos(a) * 9, Math.sin(a) * 5 - 5, 0, life * (0.8 + Math.random() * 0.4), scale, scale * 0.8, { vx: Math.cos(a) * out, vy: Math.sin(a) * out * 0.5 - up, faint, spin: some() * 3, angle: Math.random() * TURN }, true);
      }
    };
    switch (mark) {
      case 'crater':
        put(P.crack, 0x2c1c10, 0, 0, 0, 750, 1.15, 0.12, { flat: true, hold: true, angle: Math.random() * TURN }, true);
        if (big) put(P.crack, 0xffa040, 0, 0, 0, 380, 1.1, 0.1, { flat: true });
        dust(big ? 8 : 4, 0xc4a478, 62, 8, 560, 0.36, 0.75);
        put(P.wave, 0xffdca0, 0, 0, 0, 300, 0.5, 1.7, { flat: true });
        break;
      case 'slash': {
        const a = Math.random() * TURN;
        put(P.blade, 0xffffff, 0, mid, 0, 190, 0.7, 0.75, { angle: a });
        if (big) put(P.blade, color, 0, mid, 60, 210, 0.75, 0.85, { angle: a + 2.4 });
        put(gust, color, 0, mid, 0, 300, 0.8, 0.9, { spin: 16 });
        break;
      }
      case 'curse':
        put(P.disc, 0x10041a, 0, mid, 0, 260, 0.95, -0.6, { hold: true }, true); // falls into itself
        put(P.wave, color, 0, mid, 0, 280, 1.35, -1.1);
        put(P.sigil, 0x2a0a44, 0, 0, 60, 900, 1.05, 0.2, { flat: true, spin: 1.6, faint: 0.8 }, true);
        put(P.sigil, color, 0, 0, 60, 900, 1.05, 0.2, { flat: true, spin: 1.6, faint: 1 });
        if (big) for (let i = 0; i < 6; i++) put(glow, core, 46, mid / 2, 60 + i * 30, 420, 0.26, 0.1, { vx: -100, orbit: 4, angle: (i / 6) * TURN });
        break;
      case 'geyser':
        put(pillar, 0xd8f4ff, 0, 4, 0, 420, 1.5, 0.7, { tall: 0.34 }).sprite.anchor.set(0.5, 1);
        for (let i = 0; i < (big ? 9 : 4); i++) put(P.puff, i % 2 ? 0xffffff : 0xd4e6ee, some() * 14, -4, i * 32, 620, 0.32, 0.55, { vx: some() * 46, vy: -74 - Math.random() * 40, faint: 0.85, spin: some() * 4 }, true);
        dust(big ? 5 : 2, 0xeaf6fa, 58, 4, 520, 0.34, 0.6);
        break;
      case 'puddle':
        put(P.splat, 0x4a1410, 0, 0, 0, 950, 1.35, 0.25, { flat: true, hold: true, angle: Math.random() * TURN }, true);
        put(P.splat, 0xff5a10, 0, 0, 0, 850, 1.1, 0.2, { flat: true, angle: 1 });
        put(glow, 0xff8a20, 0, -8, 0, 260, 2.4, 0.8);
        if (big) for (let i = 0; i < 6; i++) put(glow, FLAMES[i % 3], some() * 50, some() * 22, 100 + i * 70, 420, 0.8, -0.6, { vy: -44 });
        break;
      case 'mire':
        put(P.splat, 0x4a521e, 0, 0, 0, 1100, 1.7, 0.3, { flat: true, hold: true, angle: Math.random() * TURN }, true);
        put(P.splat, 0x7c8a34, 0, -1, 0, 1000, 1.25, 0.25, { flat: true, hold: true, angle: 2 }, true);
        for (let i = 0; i < (big ? 6 : 3); i++) put(P.bubble, 0xc4e060, some() * 54, some() * 24, 120 + i * 110, 380, 0.08, 0.24, { vy: -9 });
        break;
      case 'firewhirl': {
        const count = big ? 9 : 5;
        for (let i = 0; i < count; i++) put(glow, FLAMES[i % 3], 17 + i, -2, i * 26, 430, 0.85, -0.55, { orbit: 11, angle: (i / count) * TURN * 2, vy: -95, vx: 12 });
        put(P.wave, color, 0, 0, 0, 330, 0.55, 1, { flat: true });
        break;
      }
      case 'flare':
        put(glow, color, 0, mid, 0, 380, 3, 1.4);
        put(P.corona, core, 0, mid, 0, 380, 0.6, 1.5, { spin: 1.5 });
        put(star, 0xffffff, 0, mid, 0, 300, 1, 0.5, { angle: 0.3, spin: 0.7 });
        put(P.wave, color, 0, 0, 40, 340, 0.6, 1.7, { flat: true });
        break;
      case 'blast':
        put(P.crack, 0x1a0808, 0, 0, 0, 1000, 1.5, 0.1, { flat: true, hold: true, angle: Math.random() * TURN }, true);
        put(glow, 0xffc890, 0, -14, 0, 240, 4.4, 1.5);
        put(glow, color, 0, -12, 0, 520, 5.4, 1.6);
        for (const [born, tint] of [[0, 0xffb070], [90, color], [190, 0xa01030]].slice(0, big ? 3 : 1)) put(P.wave, tint, 0, 0, born, 480, 0.5, 3.4, { flat: true });
        dust(big ? 9 : 4, SOOT, 54, 30, 950, 0.5, 0.8);
        for (let i = 0; i < (big ? 10 : 4); i++) { const a = Math.random() * TURN; put(glow, i % 3 ? color : 0xffa050, Math.cos(a) * 14, Math.sin(a) * 7, 40, 560, 1.15, -0.9, { vx: Math.cos(a) * 80, vy: Math.sin(a) * 40 - 55 }); }
        break;
      case 'frost':
        put(P.flake, 0x3a86b4, 0, 0, 0, 800, 0.85, 0.3, { flat: true, angle: Math.random() * TURN });
        put(P.wave, color, 0, mid, 0, 240, 0.35, 0.8);
        dust(big ? 3 : 2, 0xd4ecf8, 50, 16, 480, 0.3, 0.7);
        break;
      case 'whirlpool':
        put(P.whirl, 0x08244e, 0, 0, 0, 850, 1.6, -0.35, { flat: true, spin: -7, hold: true }, true);
        put(P.whirl, color, 0, 0, 0, 850, 1.45, -0.5, { flat: true, spin: -9 });
        for (let i = 0; i < (big ? 8 : 4); i++) put(glow, i % 2 ? core : color, 50, 0, i * 45, 460, 0.36, -0.1, { vx: -100, orbit: -6, angle: (i / 8) * TURN });
        break;
      case 'twister':
        put(P.funnel, 0xe6bc78, 3, -25 * size, 0, 780, 0.95, 0.3, { orbit: 13, hold: true }, true);
        for (let i = 0; i < (big ? 8 : 4); i++) put(P.puff, i % 2 ? 0xe8c890 : 0xc09858, 20 + i * 1.5, -i * 5, i * 25, 700, 0.26, 0.2, { orbit: 8, angle: i * 2.4, vx: 16, vy: -8, faint: 0.8 }, true);
        break;
      case 'grave': {
        put(P.crack, 0x1c1428, 0, 0, 0, 900, 1.1, 0.1, { flat: true, hold: true, angle: Math.random() * TURN }, true);
        put(P.slab, 0xb0a4cc, 0, -21 * size, 0, 620, 0.85, 0, { hold: true }, true);
        put(P.wave, color, 0, 0, 0, 380, 0.5, 1.9, { flat: true });
        dust(big ? 7 : 3, 0x8c80a0, 60, 6, 560, 0.36, 0.75);
        if (big) for (let i = 0; i < 3; i++) put(P.comet, 0xc0b0ff, (i - 1) * 24, -8, 90 + i * 80, 640, 0.45, 0.15, { vy: -62, vx: (i - 1) * 10, angle: -TURN / 4, faint: 0.8 });
        break;
      }
      case 'shock':
        for (let i = 0; i < (big ? 4 : 2); i++) put(P.arcs, i % 2 ? trail : color, 0, mid, i * 55, 90, 0.75, 0.25, { angle: Math.random() * TURN, hold: true });
        put(glow, color, 0, mid, 0, 200, 1.7, 0.4);
        break;
      case 'fumes':
        for (let i = 0; i < (big ? 8 : 4); i++) put(P.puff, [0xb8ea3e, 0x7eb024, 0x4a701a][i % 3], 8 + Math.random() * 18, -6 - Math.random() * 20, i * 18, 900 + Math.random() * 400, 0.6, 0.4, { orbit: 0.9, angle: i * 2.4, vx: 10, vy: -5, faint: 0.92 }, true);
        put(cloud, color, 0, mid / 2, 0, 420, 2, 1.4);
        break;
      case 'eclipse': {
        const y = mid * 2 - 20 * size;
        put(pillar, trail, 0, 4, 0, 520, 1.7, -0.9, { tall: 0.42 }).sprite.anchor.set(0.5, 1);
        put(P.wave, trail, 0, 0, 0, 420, 1.7, -1.1, { flat: true });
        put(P.corona, color, 0, y, 0, 720, 0.75, 0.12, { spin: 1.4 });
        put(P.disc, 0x08020e, 0, y, 0, 720, 0.75, 0.12, { hold: true }, true);
        if (big) put(star, core, 14, y - 11, 60, 420, 0.35, 0.25, { spin: 1.2 });
      }
    }
  }

  /** Pieces that fly around, with the character of an element. */
  debris(what: Debris, x: number, y: number, color: number, count: number, size: number, now: number, on?: Target): void {
    const k = this.pieces[what], tints = k.tints ?? (what === 'stones' ? [-0.1, 0.2] : what === 'rocks' ? [0, 0.25, -0.2] : [1, what === 'drops' ? 0.45 : 0, what === 'drops' ? 0.45 : 0]).map((amount) => shade(color, amount));
    for (let i = 0; i < count && this.particles.length < MAX_PARTICLES; i++) {
      const a = Math.random() * TURN, r = 0.4 + Math.random() * 0.6, vx = Math.cos(a) * r, vy = Math.sin(a) * r * 0.5;
      const p = this.particle(
        k.picture, x + vx * k.start, y + vy * k.start, vx * k.out, vy * k.outDown - k.up - Math.random() * k.upMore, tints[i % tints.length], now,
        k.life + Math.random() * k.lifeMore, k.size * size, k.grow * size, k.gravity, on, k.solid,
      );
      if (k.spin) { p.spin = k.spin * (Math.random() * 2 - 1); p.angle = a; }
      p.faint = k.faint;
      p.hold = k.hold;
    }
  }

  /** The constant effect of a level 3 tower, called now and then. The foot of the tower is at (x, y), its top at (topX, topY). */
  idle(kind: number, x: number, y: number, topX: number, topY: number, now: number): void {
    if (this.particles.length > MAX_IDLE) return;
    const { idle, color, core, trail } = LOOKS[kind], some = Math.random() - 0.5, a = Math.random() * TURN, up = y - topY;
    const { glow, shard, shots: P } = this.art, foot = { x, y, lift: 0 }, top = { x: topX, y: topY, lift: 0 };
    const put = (on: Target, picture: Texture, tint: number, px: number, py: number, life: number, scale: number, grow: number, more: Partial<Particle>, solid = false) =>
      Object.assign(this.particle(picture, px, py, 0, 0, tint, now, life, scale, grow, 0, on, solid), more);
    switch (idle) {
      case 'embers': this.particle(this.art.glow, topX + some * 22, topY - 8, some * 26, -26 - Math.random() * 24, FLAMES[Math.floor(Math.random() * 3)], now, 900 + Math.random() * 500, 0.26, -0.2, 0); break;
      case 'mist': { const p = this.particle(this.art.cloud, x + Math.cos(a) * 20, y + Math.sin(a) * 10, Math.cos(a) * 9, Math.sin(a) * 4 - 3, trail, now, 1500, 0.7, 1.1, 0); p.faint = 0.2; break; }
      case 'motes': this.particle(this.art.glow, x + Math.cos(a) * 21, y + Math.sin(a) * 10 - 4, -Math.sin(a) * 16, -34 - Math.random() * 22, Math.random() < 0.4 ? core : color, now, 1300, 0.22, -0.12, 0); break;
      case 'glimmer': this.particle(this.art.star, topX + some * 26, topY + 26 - Math.random() * 62, 0, -3, Math.random() < 0.5 ? core : trail, now, 420, 0.12, 0.34, 0).spin = 0.8; break;
      case 'wisps': put(top, P.puff, Math.random() < 0.6 ? 0x2c0e44 : 0x6a2ab0, some * 18, 4, 1500, 0.2, 0.36, { vx: some * 14, vy: -24, faint: 0.65, spin: some * 3 }, true); break;
      case 'storm': {
        const to = { x: topX + Math.cos(a) * 24, y: topY + Math.sin(a) * 18, lift: 0 };
        this.beams.push({ x1: topX, y1: topY, to, color, core, trail, born: now, life: 110, style: 'bolt', level: 0 });
        break;
      }
      case 'pebbles': put(foot, P.rock, 0xc09a70, 24, -2, 1500, 0.13, 0, { orbit: 1.1, angle: a, vy: -26, hold: true, spin: 3 }, true); break;
      case 'breeze': put(top, shard, Math.random() < 0.5 ? core : color, 15 + Math.random() * 12, some * 26, 800, 0.9, -0.5, { orbit: 7, angle: a, vy: -8 }); break;
      case 'steam': put(top, P.puff, 0xf2f8fa, some * 10, -4, 1500, 0.2, 0.5, { vx: 6 + some * 14, vy: -26, faint: 0.6, spin: some * 2 }, true); break;
      case 'lava': put(top, glow, Math.random() < 0.5 ? 0xff5a14 : 0xffb040, some * 8, 0, 800, 0.36, -0.14, { vx: some * 64, vy: -46, gravity: 190 }); break;
      case 'flames': put(foot, P.comet, Math.random() < 0.5 ? color : 0xffd060, 22, -6, 1100, 0.3, -0.12, { orbit: 5, angle: a, vy: -up * 0.8, vx: -10, spin: 0 }); break;
      case 'sun': put(top, P.corona, color, 0, 0, 1500, 0.5, 0.5, { faint: 0.26, spin: some * 1.6, angle: a }); break;
      case 'hell':
        if (some > 0) put(top, P.puff, SOOT, some * 16, -6, 1500, 0.22, 0.4, { vx: some * 16, vy: -26, faint: 0.6, spin: some * 3 }, true);
        else put(top, glow, color, some * 40, up * 0.4, 1100, 0.34, -0.24, { vx: some * 20, vy: -44 });
        break;
      case 'bubbles': put(foot, P.bubble, color, some * 44, 8 - Math.random() * 14, 1200, 0.07, 0.17, { vy: -13 - Math.random() * 12 }); break;
      case 'snow': put(top, P.flake, core, some * 62, -8, 1900, 0.15, 0, { vx: 8, vy: 34, spin: 2, faint: 0.95 }); break;
      case 'spring':
        if (Math.random() < 0.3) put(foot, P.wave, Math.random() < 0.5 ? color : trail, 0, 2, 1500, 0.7, 2.6, { flat: true, faint: 0.55 }); // carries its power to its neighbours
        else put(foot, glow, Math.random() < 0.5 ? color : trail, 25, 2, 1400, 0.28, -0.1, { orbit: 3, angle: a, vx: -9, vy: -46 });
        break;
      case 'depths': put(top, glow, Math.random() < 0.4 ? core : color, 34, 0, 900, 0.14, 0.18, { orbit: 5, angle: a, vx: -34 }); break;
      case 'sand': put(foot, P.puff, Math.random() < 0.5 ? 0xe8c890 : 0xc8a060, 26, 2, 1300, 0.17, 0.12, { orbit: 3.6, angle: a, vy: -13, faint: 0.65 }, true); break;
      case 'souls': put(foot, P.comet, 0xb4a4ff, some * 44, -2, 1600, 0.26, 0.12, { vy: -34, vx: some * -14, angle: -TURN / 4, faint: 0.65 }); break;
      case 'fumes': put(top, P.puff, Math.random() < 0.5 ? 0x8cba34 : 0x5c7c20, some * 16, 2, 1600, 0.2, 0.34, { vx: some * 40, vy: 16, faint: 0.6, spin: some * 2 }, true); break;
      case 'dusk': put(top, glow, Math.random() < 0.5 ? color : trail, 30, 0, 1000, 0.3, -0.12, { orbit: 3.4, angle: a, vx: -16 });
    }
  }

  /** A tower reaches level 3: a pillar of light, waves over the ground, and lights that wind up around it. */
  ascend(kind: number, x: number, y: number, right: number, up: number, now: number): void {
    const { color, core, debris } = LOOKS[kind];
    for (const [tint, wide, life] of [[color, 1.5, 900], [core, 0.55, 650]]) {
      const p = this.particle(this.art.pillar, x, y + 6, 0, 0, tint, now, life, wide, -wide * 0.75, 0);
      p.tall = 1.5 / wide;
      p.sprite.anchor.set(0.5, 1);
    }
    for (let i = 0; i < 3; i++) this.rings.push({ x, y, radius: 1.1 + i * 0.55, color: i === 1 ? core : color, born: now + i * 130, life: 620 });
    for (let i = 0; i < 26; i++) {
      const f = i / 26, a = f * Math.PI * 6, r = 30 * (1 - 0.5 * f);
      this.particle(this.art.glow, x + Math.cos(a) * r, y + Math.sin(a) * r * 0.5 - f * up, -Math.sin(a) * 20, -26, i % 3 ? color : core, now + f * 420, 520, 0.42, -0.3, 0);
    }
    this.particle(this.art.star, x + right, y - up, 0, 0, core, now + 330, 520, 0.8, 1.5, 0).spin = 0.9;
    this.particle(this.art.glow, x + right, y - up, 0, 0, color, now + 330, 520, 3.4, 1.4, 0);
    this.debris(debris, x + right, y - up, color, 16, 1.3, now + 360);
  }

  spark(x: number, y: number, color: number, count: number, now: number, speed = 60, on?: Target): void {
    for (let i = 0; i < count && this.particles.length < MAX_PARTICLES; i++) {
      const angle = Math.random() * Math.PI * 2, v = speed * (0.4 + Math.random());
      this.particle(this.art.shard, x, y, Math.cos(angle) * v, Math.sin(angle) * v * 0.6 - speed * 0.6, color, now, 260 + Math.random() * 260, 0.9, -0.7, speed * 4, on);
    }
  }

  /** A creep dies. */
  burst(x: number, y: number, color: number, size: number, now: number): void {
    this.glow(x, y, color, size, now, 240);
    this.spark(x, y, color, Math.round(4 + size * 6), now, 50 + size * 50);
  }

  glow(x: number, y: number, color: number, size: number, now: number, life: number): void {
    this.particle(this.art.glow, x, y, 0, 0, color, now, life, size * 1.6, size * 0.8, 0);
  }

  ring(x: number, y: number, radius: number, color: number, now: number, life = 300): void {
    this.rings.push({ x, y, radius, color, born: now, life });
  }

  /** The ring of a ward, `wide` pixels to each side, breaks into pieces that fly up and fall down. */
  shatter(on: Target, wide: number, now: number): void {
    for (let i = 0; i < 14 && this.particles.length < MAX_PARTICLES; i++) {
      const a = (i / 14) * Math.PI * 2 + Math.random() * 0.4, x = Math.cos(a) * wide, y = (Math.sin(a) * wide) / 2;
      this.particle(this.art.shard, on.x + x, on.y + y, x * 2.6, y * 2.6 - 60 - Math.random() * 50, i % 3 ? 0xb478ff : 0xffffff, now, 420 + Math.random() * 200, 1.7, -1, 330);
    }
  }

  /** Splinters fly back together to a ring. They move with the creep. */
  mend(on: Target, wide: number, now: number): void {
    for (let i = 0; i < 10 && this.particles.length < MAX_PARTICLES; i++) {
      const a = (i / 10) * Math.PI * 2 + Math.random() * 0.4, x = Math.cos(a) * wide, y = (Math.sin(a) * wide) / 2, t = MEND_MS / 1000;
      this.particle(this.art.shard, x * 2.4, y * 2.4, (-x * 1.4) / t, (-y * 1.4) / t, 0xb478ff, now, MEND_MS, 0.7, 1, 0, on);
    }
  }

  /** Embers that rise, for the portal and the gates. */
  ember(x: number, y: number, color: number, now: number): void {
    this.particle(this.art.glow, x, y, (Math.random() - 0.5) * 12, -22 - Math.random() * 20, color, now, 1100, 0.28, -0.2, 0);
  }

  /** A splinter of light that stays behind something fast. */
  wind(x: number, y: number, now: number): void {
    this.particle(this.art.shard, x, y, 0, -6, 0xd6fff4, now, 420, 1.5, -1.3, 0);
  }

  /** A flame that rises and goes out. */
  flame(x: number, y: number, size: number, now: number): void {
    this.particle(this.art.glow, x + (Math.random() - 0.5) * 14 * size, y, (Math.random() - 0.5) * 20, -30 - Math.random() * 30, FLAMES[Math.floor(Math.random() * 3)], now, 380 + Math.random() * 220, size, -size * 0.7, 0);
  }

  /** A light that flies from one place to another, faster and faster. */
  pull(x: number, y: number, toX: number, toY: number, color: number, now: number): void {
    const life = 420, t = life / 1000;
    this.particle(this.art.glow, x, y, (toX - x) / t, (toY - y) / t, color, now, life, 0.6, -0.4, 0);
  }

  clear(): void {
    for (const p of [...this.particles, ...this.shots]) this.release(p.sprite);
    for (const s of this.shots) if (s.core) this.release(s.core);
    this.particles = [];
    this.shots = [];
    this.beams = [];
    this.rings = [];
  }

  update(now: number): void {
    this.lines.clear();
    this.shots = this.shots.filter((s) => {
      const f = (now - s.born) / s.life, { color, trail, debris, body } = LOOKS[s.kind];
      if (body && f < 1) { this.fly(s, f, now); return true; }
      s.sprite.visible = f >= 0;
      if (s.core) s.core.visible = f >= 0;
      if (f < 0) return true;
      if (f >= 1) {
        this.impact(s.kind, s.level, s.to, now);
        this.release(s.sprite);
        if (s.core) this.release(s.core);
        return false;
      }
      const [x, y] = this.place(s, f), free = this.particles.length < MAX_TRAIL;
      s.sprite.position.set(x, y);
      if (s.core) { s.core.position.set(x, y); s.core.scale.set(s.sprite.scale.x * (0.5 + 0.06 * Math.sin(now / 18))); }
      if (free) {
        const wide = (s.arc > 20 ? 0.75 : 0.5) * (0.85 + s.level * 0.35);
        this.particle(this.art.glow, x, y, 0, -14, trail, now, 200 + s.level * 90, wide, -wide * 0.7, 0);
        if (s.level === 2 && s.core) this.debris(debris, x, y, color, 1, 0.75, now);
      }
      return true;
    });
    this.particles = this.particles.filter((p) => {
      const age = now - p.born, f = age / p.life, t = age / 1000;
      if (f >= 1) { this.release(p.sprite); return false; }
      p.sprite.visible = f >= 0;
      if (f < 0) return true;
      let x = p.x + p.vx * t, y = p.y + p.vy * t + (p.gravity * t * t) / 2;
      if (p.orbit) { const a = (p.angle ?? 0) + p.orbit * t; y += (Math.sin(a) * x) / 2; x *= Math.cos(a); }
      p.sprite.position.set((p.on?.x ?? 0) + x, (p.on?.y ?? 0) + y);
      const size = Math.max(0, p.scale + p.grow * f), turned = (p.orbit ? 0 : p.angle ?? 0) + (p.spin ?? 0) * t;
      if (p.flat) lay(p.sprite, size, turned);
      else { p.sprite.scale.set(p.mirror ? -size : size, size * (p.tall ?? 1)); if (turned) p.sprite.rotation = turned; }
      p.sprite.alpha = p.faint ? p.faint * Math.sin(f * Math.PI) : p.hold ? Math.min(1, 4 - 4 * f) : 1 - f;
      return true;
    });
    this.beams = this.beams.filter((b) => {
      const f = (now - b.born) / b.life;
      if (f >= 1) return false;
      if (f < 0) return true;
      const x2 = b.to.x, y2 = b.to.y - b.to.lift, points = [b.x1, b.y1], jagged = b.style === 'bolt', busy = this.beams.length > 24;
      if (b.style === 'lance') { this.lance(b, f, x2, y2, busy); return true; }
      if (b.style === 'tendril') { this.tendril(b, f, x2, y2, now); return true; }
      if (jagged) {
        const steps = 5, dx = x2 - b.x1, dy = y2 - b.y1;
        for (let i = 1; i < steps; i++) {
          const off = (Math.random() - 0.5) * 0.22;
          points.push(b.x1 + (dx * i) / steps - dy * off, b.y1 + (dy * i) / steps + dx * off);
        }
        if (b.level && !busy) { // side branches
          for (let i = 1; i <= b.level + 1; i++) {
            const x = points[2 * i], y = points[2 * i + 1], off = (i % 2 ? 1 : -1) * (0.12 + Math.random() * 0.14), on = 0.1 + Math.random() * 0.08;
            const mx = x + dx * on - dy * off * 0.6, my = y + dy * on + dx * off * 0.6;
            this.lines.poly([x, y, mx, my, mx + dx * on * 0.8 - dy * off, my + dy * on * 0.8 + dx * off], false).stroke({ width: 1 + b.level * 0.7, color: b.trail, alpha: 0.85 * (1 - f), join: 'round', cap: 'round' });
          }
        }
      }
      points.push(x2, y2);
      const path = (width: number, color: number, alpha: number) => this.lines.poly(points, false).stroke({ width, color, alpha: alpha * (1 - f), join: 'round', cap: 'round' });
      const wide = [0.8, 1.2, 2][b.level];
      if (b.level === 2 && !busy) path((jagged ? 15 : 22) * (1 - 0.5 * f), b.color, 0.16);
      path((jagged ? 7 : 9) * wide, b.color, 0.25);
      path((jagged ? 2 : 4 * (1 - f) + 1) * wide, jagged ? b.trail : b.color, 0.95);
      if (!jagged || (b.level && !busy)) this.lines.poly(points, false).stroke({ width: 1.2 * wide, color: b.core, alpha: 0.85 * (1 - f) });
      return true;
    });
    this.rings = this.rings.filter((r) => {
      const f = (now - r.born) / r.life;
      if (f >= 1) return false;
      if (f < 0) return true;
      const size = r.radius * (0.35 + 0.65 * f);
      this.lines.ellipse((r.on?.x ?? 0) + r.x, (r.on?.y ?? 0) + r.y, size * CIRCLE_W, size * CIRCLE_H)
        .fill({ color: r.color, alpha: 0.16 * (1 - f) }).stroke({ width: 2, color: r.color, alpha: 0.8 * (1 - f) });
      return true;
    });
  }

  /** Where a shot is after the share `f` of its way. */
  private place(s: Shot, f: number): [number, number] {
    const { body } = LOOKS[s.kind], x2 = s.to.x, y2 = s.to.y - (body?.low ? 22 * body.size * POWER[s.level] : s.to.lift), dx = x2 - s.x1, dy = y2 - s.y1;
    const aside = s.side ? (s.side * Math.sin(f * Math.PI)) / (Math.hypot(dx, dy) || 1) : 0;
    return [s.x1 + dx * f - dy * aside, s.y1 + dy * f + dx * aside - s.arc * 4 * f * (1 - f)];
  }

  /** Moves a shot with a body. While level 3 gathers strength, the body grows at the top of the tower. */
  private fly(s: Shot, f: number, now: number): void {
    const { core, trail, debris, body } = LOOKS[s.kind], { size, spin, wake, tint } = body!, at = Math.max(0, f), [x, y] = this.place(s, at);
    const scale = size * POWER[s.level] * (f < 0 ? Math.max(0, 1 + (f * s.life) / CHARGE_MS[2]) : 1), age = (now - s.born) / 1000;
    let turned = (spin ?? 0) * age;
    if (spin === undefined) { const [nx, ny] = this.place(s, at + 0.03); turned = Math.atan2(ny - y, nx - x); }
    s.sprite.position.set(x, y);
    s.sprite.scale.set(scale);
    s.sprite.rotation = turned;
    if (s.core) {
      s.core.position.set(x, y);
      s.core.rotation = turned;
      s.core.scale.set(scale * (body!.halo === 'glow' ? 2.7 : 1.15 + 0.12 * Math.sin(now / 25)));
    }
    if (f < 0 || this.particles.length > MAX_TRAIL) return;
    const wide = POWER[s.level], busy = this.shots.length > MANY_SHOTS;
    if (wake === 'threads') {
      for (const e of busy ? [Math.sign(Math.sin(f * 40))] : [-1, 1]) { // long thin streaks from both points of the sickle
        const p = this.particle(this.art.shard, x + Math.sin(turned) * e * 12 * wide, y - Math.cos(turned) * e * 12 * wide, 0, 0, trail, now, 120 + s.level * 80, 0.3 + s.level * 0.08, -0.25, 0);
        p.angle = turned + TURN / 4;
        p.tall = 7;
      }
      return;
    }
    if (at < 0.1) return;
    const [bx, by] = this.place(s, at - 0.1); // behind it, or it would shine through
    if (wake === 'smoke') {
      if (busy && Math.random() < 0.5) return;
      const p = this.particle(this.art.shots.puff, bx, by, (Math.random() - 0.5) * 16, -8, trail, now, 200 + s.level * 80, 0.13 * wide, 0.2 * wide, 0, undefined, true);
      p.angle = Math.random() * TURN;
      p.faint = 0.6;
    } else this.particle(this.art.cloud, bx, by, 0, -10, trail, now, 190 + s.level * 80, 0.55 * wide, -0.4 * wide, 0);
    if (s.level === 2 && !busy && Math.random() < 0.6) this.debris(debris, x, y, body!.solid ? tint : core, 1, 0.7, now);
  }

  /** A ray like a spear: widest shortly before its target, with its point behind it. */
  private lance(b: Line, f: number, x2: number, y2: number, busy: boolean): void {
    const dx = x2 - b.x1, dy = y2 - b.y1, long = Math.hypot(dx, dy) || 1, ux = dx / long, uy = dy / long, end = long + 12 + b.level * 14, wide = [3, 5, 10][b.level] * (1 - f) ** 0.7;
    const spear = (w: number, color: number, alpha: number) => {
      const points: number[] = [], back: number[] = [];
      for (const [r, k] of [[0, 0.35], [long * 0.8, 0.6], [long * 0.86, 1.25], [end, 0]]) {
        points.push(b.x1 + ux * r - uy * w * k, b.y1 + uy * r + ux * w * k);
        back.unshift(b.x1 + ux * r + uy * w * k, b.y1 + uy * r - ux * w * k);
      }
      this.lines.poly([...points, ...back]).fill({ color, alpha: alpha * (1 - f * f) });
    };
    if (b.level && !busy) spear(wide * 2.4, b.color, 0.22);
    spear(wide, b.color, 0.9);
    spear(wide * 0.5, b.core, 1);
  }

  /** An arm of dark water: it whips out, holds its target and lets go. */
  private tendril(b: Line, f: number, x2: number, y2: number, now: number): void {
    const dx = x2 - b.x1, dy = y2 - b.y1, long = Math.hypot(dx, dy) || 1, reach = Math.min(1, f / REACH), fade = Math.min(1, 3 - 3 * f), steps = 22;
    const middle = Array.from({ length: steps + 1 }, (_, i) => {
      const r = (i / steps) * reach, wave = Math.sin(r * 9 - now / 70) * (5 + b.level * 3.5) * Math.sin(r * Math.PI) - Math.sin(r * Math.PI) * 14;
      return [b.x1 + dx * r - (dy / long) * wave * 0.4, b.y1 + dy * r + wave];
    });
    const arm = (w: number, color: number, alpha: number, up = 0) => {
      const points: number[] = [], back: number[] = [];
      middle.forEach(([x, y], i) => {
        const [ax, ay] = middle[Math.max(0, i - 1)], [bx, by] = middle[Math.min(steps, i + 1)], l = Math.hypot(bx - ax, by - ay) || 1, k = (w * (1 - 0.72 * (i / steps))) / l;
        points.push(x - (by - ay) * k, y + (bx - ax) * k - up);
        back.unshift(x + (by - ay) * k, y - (bx - ax) * k - up);
      });
      this.lines.poly([...points, ...back]).fill({ color, alpha: alpha * fade });
    };
    const wide = [2.6, 4.2, 7.5][b.level];
    arm(wide * 1.35, b.color, 0.35);
    arm(wide, b.trail, 0.95);
    arm(wide * 0.3, b.color, 0.9, wide * 0.35);
  }

  particle(
    texture: Texture, x: number, y: number, vx: number, vy: number, color: number, born: number,
    life: number, scale: number, grow: number, gravity: number, on?: Target, solid = false,
  ): Particle {
    const p: Particle = { sprite: this.sprite(texture, color, solid), x, y, vx, vy, born, life, scale, grow, gravity, on };
    this.particles.push(p);
    return p;
  }

  private sprite(texture: Texture, color: number, solid = false): Sprite {
    const s = this.spare.pop() ?? new Sprite();
    s.texture = texture;
    s.anchor.set(0.5);
    s.tint = color;
    s.alpha = 1;
    s.visible = true;
    s.rotation = 0;
    s.skew.set(0);
    (solid ? this.solid : this.sprites).addChild(s);
    return s;
  }

  private release(s: Sprite): void {
    s.removeFromParent();
    this.spare.push(s);
  }
}

/** Turns a picture and lays it on the ground, where everything is half as high. */
function lay(s: Sprite, size: number, turned: number): void {
  const c = Math.cos(turned), d = Math.sin(turned);
  s.scale.set(size * Math.hypot(c, d / 2), size * Math.hypot(d, c / 2));
  s.skew.set(-Math.atan2(d, c / 2), Math.atan2(d / 2, c));
}
