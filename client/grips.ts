// What a hit from a tower with two elements does to a creep on screen: it is lifted, spun, flushed or frozen for a moment.
// Only for the eye. Where a creep is, how fast it walks and what it can take is decided by the server alone.
import type { Texture } from 'pixi.js';
import { TOWERS } from '../shared/data.ts';
import type { Art } from './art.ts';
import type { Effects, Particle, Target } from './effects.ts';

/** How the picture of a creep differs from just walking. */
export interface Pose {
  /** Pixels to the side and upwards, and radians. */
  x: number; up: number; lean: number;
  /** Quarter turns around itself. */
  spin: number;
  wide: number; tall: number;
  tint?: number;
}
/** A creep that can be gripped: `wide` pixels to each side, `tall` pixels high. */
export interface Victim extends Target { wide: number; tall: number; heavy: boolean }
interface Held { kind: number; level: number; until: number; /** Start of the movement, and the direction of the shot: 1 = to the right. */ from: number; way: number; begun?: boolean }

type Put = (picture: Texture, tint: number, x: number, y: number, life: number, scale: number, grow: number, more?: Partial<Particle>, solid?: boolean) => void;
interface Grip {
  ms: number;
  tint?: number;
  /** `f` runs from 0 to 1, `k` is 0.6 to 1 with the level. */
  pose?: (p: Pose, f: number, k: number, way: number, now: number) => void;
  /** Once, when the movement starts. */
  start?: (put: Put, c: Victim, k: number, way: number) => void;
  /** Again and again, `rate` times per second. */
  rate: number;
  haze: (put: Put, c: Victim, k: number) => void;
}

const TURN = Math.PI * 2, some = () => Math.random() - 0.5, hop = (f: number) => Math.sin(f * Math.PI);
/** A creep on the ground gets this long before it is thrown again. */
const REST_MS = 900;
/** With more particles than this the grips leave out their haze, and only move the creeps. */
const FULL = 900;

function grips({ glow, shots: P }: Art): Record<string, Grip> {
  /** Something that circles around the creep, `high` pixels above the ground. */
  const around = (put: Put, c: Victim, picture: Texture, tint: number, life: number, scale: number, speed: number, high: number, more: Partial<Particle> = {}, solid = false) =>
    put(picture, tint, c.wide * (0.9 + Math.random() * 0.4), -high, life, scale, 0, { orbit: speed, angle: Math.random() * TURN, hold: true, ...more }, solid);
  return {
    Steam: { // shot up by a hot spring
      ms: 850, rate: 16, tint: 0xffe4dc,
      pose: (p, f, k) => { p.up = 17 * k * hop(f); p.lean = 0.12 * Math.sin(f * 14); },
      haze: (put, c) => put(P.puff, Math.random() < 0.5 ? 0xffffff : 0xd4e6ee, some() * c.wide * 1.6, -2, 700, 0.2, 0.42, { vy: -c.tall * 1.3, vx: some() * 20, faint: 0.6, spin: some() * 3 }, true),
    },
    Magma: { // wades through lava
      ms: 1100, rate: 14, tint: 0xff9a6a,
      pose: (p, f, k) => { p.up = -3 * k * hop(f); p.tall = 1 - 0.1 * k * hop(f); },
      start: (put, c, k) => { put(P.splat, 0x4a1410, 0, 1, 1100, c.wide / 30 * k, 0.1, { flat: true, hold: true }, true); put(P.splat, 0xff5a10, 0, 1, 1050, c.wide / 38 * k, 0.1, { flat: true, hold: true, angle: 1 }); },
      haze: (put, c) => put(glow, [0xff4a10, 0xff8a20, 0xffd870][Math.floor(Math.random() * 3)], some() * c.wide * 1.7, -2, 520, 0.55, -0.4, { vy: -c.tall * 1.1 }),
    },
    Wildfire: { // runs around in circles, in a whirl of fire
      ms: 900, rate: 22, tint: 0xffb070,
      pose: (p, f, k) => { p.spin = Math.floor(f * 8 * k); p.up = 5 * Math.abs(Math.sin(f * 12)); },
      haze: (put, c) => around(put, c, glow, [0xff5a1a, 0xff8a2a, 0xffc060][Math.floor(Math.random() * 3)], 480, 0.6, 10, 0, { vy: -c.tall * 1.6, hold: false }),
    },
    Sunlance: { // pushed back by the light
      ms: 520, rate: 14, tint: 0xfff0a8,
      pose: (p, f, k, way) => { p.x = way * 15 * k * (1 - f) ** 2 * Math.min(1, f * 8); p.lean = way * 0.4 * k * (1 - f) ** 2; },
      start: (put, c, k) => put(P.corona, 0xffc040, 0, -c.lift, 420, 0.5 * k, 0.9, { spin: 1.4 }),
      haze: (put, c) => put(glow, 0xffd870, some() * c.wide * 1.4, -Math.random() * c.tall, 420, 0.32, -0.2, { vy: -30 }),
    },
    Hellfire: { // thrown into the air
      ms: 800, rate: 18, tint: 0xd08a80,
      pose: (p, f, k, way) => { p.up = 34 * k * 4 * f * (1 - f); p.x = way * 5 * hop(f); p.lean = way * 0.75 * k * hop(f); },
      haze: (put, c) => { if (Math.random() < 0.5) put(P.puff, 0x2a1a22, some() * c.wide, -c.lift, 620, 0.2, 0.32, { faint: 0.6, vy: -14, spin: some() * 3 }, true); else put(glow, 0xff3a30, some() * c.wide, -c.lift, 460, 0.5, -0.35, { vy: 26 }); },
    },
    Swamp: { // sinks into the mud
      ms: 1200, rate: 9, tint: 0xc8d088,
      pose: (p, f, k) => { p.up = -5 * k * hop(f); p.tall = 1 - 0.2 * k * hop(f); p.wide = 1 + 0.06 * k * hop(f); },
      start: (put, c, k) => { put(P.splat, 0x4a521e, 0, 2, 1200, c.wide / 26 * k, 0.12, { flat: true, hold: true, angle: Math.random() * TURN }, true); put(P.splat, 0x7c8a34, 0, 3, 1150, c.wide / 34 * k, 0.1, { flat: true, hold: true, angle: 2 }, true); },
      haze: (put, c) => put(P.bubble, 0xc4e060, some() * c.wide * 2, 2 + some() * 8, 460, 0.06, 0.2, { vy: -8 }),
    },
    Blizzard: { // a small blizzard of its own
      ms: 1200, rate: 17, tint: 0x9fd4ff,
      pose: (p, f, k, _, now) => { p.x = 1.1 * k * Math.sin(now / 17); },
      start: (put, c, k) => put(P.flake, 0xc8ecff, 0, 0, 1200, c.wide / 28 * k, 0.1, { flat: true, faint: 0.6, angle: Math.random() * TURN }, true),
      haze: (put, c) => {
        if (Math.random() < 0.25) around(put, c, P.puff, 0xe4f4ff, 800, 0.22, 5, Math.random() * c.tall * 0.8, { faint: 0.5, hold: false }, true);
        else around(put, c, P.flake, Math.random() < 0.5 ? 0xffffff : 0xa8dcff, 800, 0.11 + Math.random() * 0.08, 6 + Math.random() * 3, Math.random() * c.tall * 1.15, { vy: 9 }, true);
      },
    },
    Abyss: { // a dark wave rolls over it
      ms: 950, rate: 12, tint: 0x8fb8e8,
      pose: (p, f, k, way) => { p.x = way * 15 * k * hop(Math.min(1, f * 1.15)); p.lean = way * 0.32 * k * hop(f); p.up = 4 * k * Math.sin(f * 9) * (1 - f); },
      start: (put, c, k, way) => {
        const size = (c.tall / 40) * (0.6 + 0.3 * k), far = c.wide + 20 * size;
        for (const [tint, solid] of [[0x62b4ea, true], [0x3a90c8, false]] as const) put(P.surf, tint, -way * far, -26 * size, 760, size, 0.1, { vx: (way * far * 2) / 0.76, hold: solid, faint: solid ? undefined : 0.35, mirror: way < 0 }, solid);
      },
      haze: (put, c) => put(glow, Math.random() < 0.5 ? 0x9af4ff : 0x3a9ae0, some() * c.wide * 2, -Math.random() * c.tall * 0.6, 460, 0.28, -0.12, { vx: some() * 60, vy: -46, gravity: 240 }),
    },
    Sandstorm: { // whirled up
      ms: 1000, rate: 16, tint: 0xf0d8a8,
      pose: (p, f, k) => { p.up = 24 * k * hop(f) ** 0.7; p.spin = Math.floor(f * 14 * k); p.lean = 0.16 * Math.sin(f * 18); },
      start: (put, c, k) => put(P.funnel, 0xe6bc78, 2, -30 * (c.tall / 42) * k, 1000, (c.tall / 42) * k, 0.12, { orbit: 14, faint: 0.55 }, true),
      haze: (put, c) => around(put, c, P.puff, Math.random() < 0.5 ? 0xe8c890 : 0xc09858, 620, 0.17, 9, Math.random() * c.tall * 0.5, { faint: 0.65, hold: false, vy: -20 }, true),
    },
    Tomb: { // turned to stone, with souls around its head
      ms: 950, rate: 6, tint: 0x8c86a4,
      pose: (p, f, k) => { p.tall = 1 - 0.07 * k * (1 - f); },
      start: (put, c) => { for (let i = 0; i < 3; i++) put(glow, 0xb4a4ff, c.wide * 0.9, -c.tall - 3, 950, 0.42, -0.08, { orbit: 7, angle: (i / 3) * TURN, hold: true }); },
      haze: (put, c) => put(P.puff, 0x8c80a0, some() * c.wide * 2, 0, 560, 0.14, 0.2, { faint: 0.55, vy: -6 }, true),
    },
    Lightning: { // shaken by the current
      ms: 480, rate: 12,
      pose: (p, _, k, __, now) => { p.x = 2.6 * k * some() * 2; p.up = 1.5 * k * Math.random(); p.tint = Math.floor(now / 45) % 2 ? 0xffffff : 0x6f86ff; },
      haze: (put, c) => put(P.arcs, Math.random() < 0.6 ? 0x9ac0ff : 0xffe35a, some() * 5, -c.lift + some() * c.tall * 0.4, 90, c.tall / 80, 0.1, { angle: Math.random() * TURN, hold: true }),
    },
    Plague: { // staggers through a cloud full of flies
      ms: 1500, rate: 13, tint: 0xb4dc70,
      pose: (p, f, k) => { p.lean = 0.2 * k * Math.sin(f * 15); p.wide = 1 + 0.05 * k * Math.sin(f * 22); },
      haze: (put, c) => {
        if (Math.random() < 0.5) around(put, c, P.disc, 0x18200a, 700, 0.045, (Math.random() < 0.5 ? 1 : -1) * (7 + Math.random() * 5), c.tall * (0.3 + Math.random() * 0.8), { vy: some() * 30 }, true);
        else put(P.puff, [0xb8ea3e, 0x7eb024, 0x4a701a][Math.floor(Math.random() * 3)], some() * c.wide * 1.8, -Math.random() * c.tall * 0.5, 900, 0.24, 0.26, { vy: -12, faint: 0.5, spin: some() }, true);
      },
    },
    Eclipse: { // floats under a black sun that drains it
      ms: 1100, rate: 14, tint: 0xa890d0,
      pose: (p, f, k) => { p.up = 11 * k * hop(f) ** 0.6; },
      start: (put, c, k) => { put(P.corona, 0xffb52e, 0, -c.tall - 26, 1100, 0.5 * k, 0.06, { spin: 1.4, hold: true }); put(P.disc, 0x08020e, 0, -c.tall - 26, 1100, 0.5 * k, 0.06, { hold: true }, true); },
      haze: (put, c) => { const x = some() * c.wide * 1.8, y = -Math.random() * c.tall * 0.7, t = 0.5; put(glow, Math.random() < 0.6 ? 0x9a5cff : 0xffc860, x, y, t * 1000, 0.3, -0.14, { vx: -x / t, vy: (-c.tall - 26 - y) / t, hold: true }); },
    },
  };
}

export class Grips {
  private readonly all: (Grip | undefined)[];
  private readonly held = new Map<Victim, Held[]>();
    private last = 0;
  private seconds = 0;

  constructor(private readonly effects: Effects, art: Art) { const own = grips(art); this.all = TOWERS.map((t) => own[t.name]); }

  /** A shot hits at the time `at`. A creep feels at most two kinds of towers at once. */
  hit(c: Victim, kind: number, level: number, at: number, fromLeft: boolean): void {
    const grip = this.all[kind];
    if (!grip) return;
    let list = this.held.get(c);
    if (!list) this.held.set(c, list = []);
    const h = list.find((o) => o.kind === kind);
    if (h) {
      h.until = Math.max(h.until, at + grip.ms);
      h.level = Math.max(h.level, level);
      if (at > h.from + grip.ms + REST_MS) { h.from = at; h.begun = false; h.way = fromLeft ? 1 : -1; }
      return;
    }
    if (list.length === 2) list.shift();
    list.push({ kind, level, until: at + grip.ms, from: at, way: fromLeft ? 1 : -1 });
  }

  /** Call once per picture, before `move`. */
  begin(now: number): void { this.seconds = Math.min(0.1, (now - this.last) / 1000); this.last = now; }

  /** How the creep looks right now, or null if nothing holds it. */
  move(c: Victim, now: number, visible: boolean): Pose | null {
    const list = this.held.get(c);
    if (!list) return null;
    const p: Pose = { x: 0, up: 0, lean: 0, spin: 0, wide: 1, tall: 1 };
    for (let i = list.length - 1; i >= 0; i--) {
      const h = list[i], grip = this.all[h.kind]!, age = now - h.from, f = age / grip.ms, k = 0.6 + 0.2 * h.level;
      if (now >= h.until && f >= 1) { list.splice(i, 1); continue; }
      if (f < 0) continue;
      p.tint ??= grip.tint;
      // Bosses are too heavy to be thrown around.
      if (f < 1 && !c.heavy) grip.pose?.(p, f, k, h.way, now);
      if (!visible || this.effects.load > FULL) continue;
      const put: Put = (picture, tint, x, y, life, scale, grow, more = {}, solid) =>
        Object.assign(this.effects.particle(picture, x + p.x, y - (more.flat ? 0 : p.up), 0, 0, tint, now, life, scale, grow, 0, c, solid), more);
      if (!h.begun) { h.begun = true; grip.start?.(put, c, k, h.way); }
      if (Math.random() < grip.rate * k * this.seconds * (1 - this.effects.load / FULL)) grip.haze(put, c, k);
    }
    if (!list.length) this.held.delete(c);
    return p;
  }

  drop(c: Victim): void { this.held.delete(c); }
}
