// How spells look. The cataclysm is in cataclysm.ts.
import { Container, Graphics, Mesh, Sprite, type Text } from 'pixi.js';
import {
  AIR, BLESSING_SECONDS, blowOf, CATACLYSM, CATACLYSM_DELAY, CATACLYSM_RADIUS, CATACLYSMS, combination, DARK, EARTH, ELEMENTS, FIRE, LIGHT, SPELL_SECONDS, SPELLS, TOWERS, WATER,
} from '../shared/data.ts';
import type { Art } from './art.ts';
import { cataclysm, Dust } from './cataclysm.ts';
import type { Effects } from './effects.ts';
import { CIRCLE_H, CIRCLE_W, screenX, screenY } from './view.ts';

export const SPELL_COLOR = [0xff8a2a, 0x8fdcff, 0xd8a860, 0x5ff0c0, 0xffe08a, 0xb070ff, 0xff7a2a];

const TURN = Math.PI * 2;
/** A random place in an ellipse. */
const within = (w: number, h: number): [number, number] => { const a = Math.random() * TURN, r = Math.sqrt(Math.random()); return [Math.cos(a) * r * w, Math.sin(a) * r * h]; };
/** Clouds of the combinations, from Steam on; `amount` per tile of radius. */
const CLOUDS: { smoke: number[]; amount: number }[] = [
  { smoke: [0xffffff, 0xd3e2ea, 0xb4c8d6], amount: 26 }, // Steam
  { smoke: [0x4a2a1c, 0xff6a1a, 0x2a1812], amount: 14 }, // Magma
  { smoke: [0xff8a2a, 0x7a3a18, 0xffc060], amount: 10 }, // Wildfire
  { smoke: [0xffe9b0, 0xffc060], amount: 6 }, // Sunlance
  { smoke: [0x1c0a10, 0x7a1010, 0x3a0c1c], amount: 24 }, // Hellfire
  { smoke: [0x6b5a34, 0x4a5a2c, 0x7d6b45], amount: 20 }, // Swamp
  { smoke: [0xf4fbff, 0xcfeaff, 0xa8d4f4], amount: 26 }, // Blizzard
  { smoke: [0xe8fbff, 0xfff4c8], amount: 7 }, // Wellspring
  { smoke: [0x0c1c48, 0x1a2f78, 0x120a30], amount: 22 }, // Abyss
  { smoke: [0xb89a68, 0xe0d0b0, 0x8a7350], amount: 24 }, // Sandstorm
  { smoke: [0xffe0f8, 0xd8f4ff], amount: 7 }, // Crystal
  { smoke: [0x4c4658, 0x2c2838, 0x6a6478], amount: 16 }, // Tomb
  { smoke: [0x3c4a6a, 0x8aa0d0], amount: 10 }, // Lightning
  { smoke: [0x6a9a2c, 0x3f6a1c, 0x9ac840], amount: 24 }, // Plague
  { smoke: [0x181024, 0x3a2458], amount: 16 }, // Eclipse
];
/** Colour of the rocks, for combinations with earth. */
const SPIKES: Record<number, number> = { 1: 0xff9a6a, 5: 0x9aa060, 10: 0xf0c8ff, 11: 0x8a80a8 };

/** Draws one frame; false when it is over. */
type Show = (now: number) => boolean;

function remove(p: Container): void {
  if (p instanceof Mesh) { p.geometry.destroy(true); p.shader?.destroy(); }
  p.destroy({ children: true });
}

/** One tongue of fire, standing on its position. */
function flameShape(): Graphics {
  const g = new Graphics();
  for (const [w, h, color] of [[9, 34, 0xe8420e], [6.4, 25, 0xff8a1c], [3.6, 15, 0xffe27a]]) {
    g.moveTo(0, -h).bezierCurveTo(w * 0.3, -h * 0.62, w, -h * 0.5, w, -h * 0.2).bezierCurveTo(w, h * 0.1, -w, h * 0.1, -w, -h * 0.2).bezierCurveTo(-w, -h * 0.45, -w * 0.5, -h * 0.55, 0, -h).fill(color);
  }
  return g;
}

/**
 * Seven signs in the manner of alchemists: lines through points from -1 to 1. Not taken from real runes,
 * because some of those (the arrow, the zigzag, the forked line) are used by neo-Nazis.
 */
const RUNES: [number, number][][][] = [
  [[[-1, -0.8], [0, 1], [1, -0.8], [-1, -0.8]], [[-0.5, 0.1], [0.5, 0.1]]], [[[0, -1], [0, 0]], [[0, 0], [0.8, 0.5], [0, 1], [-0.8, 0.5], [0, 0]]],
  [[[-1, 1], [-1, 0.1], [0, -0.5], [1, 0.1], [1, 1]], [[-0.5, -1], [0.5, -1]]], [[[-1, 0.8], [1, 0.8], [0, -1], [-1, 0.8]]],
  [[[-0.9, -0.9], [-0.9, 0.9], [0.9, 0.9], [0.9, -0.9]], [[0, 0.2], [0, -0.9]]], [[[0, -1], [0.9, 0], [0, 1], [-0.9, 0], [0, -1]], [[-0.3, 0], [0.3, 0]]],
  [[[-0.9, 0.9], [0.9, 0.9]], [[-0.9, 0.3], [0.9, 0.3]], [[0, 0.3], [0, -1]]],
];

export class Spells {
  /** Lies flat, below towers and creeps. */
  readonly ground = new Container();
  /** Above everything. */
  readonly air = new Container();
  private shows: { show: Show; parts: Container[] }[] = [];
  /** Burning ground, and the creeps that were set on fire there. */
  private fires: { x: number; y: number; radius: number; left: number; start: number; end: number; caught: Set<number> }[] = [];

  /** Element spells on the ground that can still combine. Only a hint for players: the server decides. */
  private waiting: { element: number; player: number; x: number; y: number; radius: number; start: number; end: number; name: Text }[] = [];

  constructor(private readonly things: Container, private readonly art: Art, private readonly effects: Effects) {}

  /** `start` is when the cast happens on the screen; `landed` is called when it hits the ground. */
  cast(spell: number, level: number, element: number, player: number, tileX: number, tileY: number, start: number, by: Text, landed: () => void): void {
    const x = screenX(tileX, tileY), y = screenY(tileX, tileY);
    this.air.addChild(by);
    this.shows.push({ parts: [by], show: (now) => {
      const f = (now - start) / 2200;
      by.position.set(x, y - 70 - 26 * f);
      by.alpha = Math.min(1, 3 * (1 - f));
      return f < 1;
    } });
    const depth = tileX + tileY, { ground, air, things, art, effects } = this;
    if (spell === CATACLYSM) {
      const impact = start + CATACLYSM_DELAY * 1000;
      this.shows.push(cataclysm({ ground, air, things, art, effects }, element, x, y, depth, impact, landed));
      if (CATACLYSMS[element].burn) this.burn(x, y, CATACLYSM_RADIUS, CATACLYSMS[element].limit, impact);
      return;
    }
    const radius = SPELLS[spell].radius[level];
    this.waiting.push({ element, player, x: tileX, y: tileY, radius, start, end: start + SPELL_SECONDS * 1000, name: by });
    if (spell === FIRE) this.blaze(x, y, depth, start, level, landed);
    else if (spell === WATER) this.frost(x, y, depth, start, radius, SPELL_SECONDS, landed);
    else if (spell === EARTH) this.quake(x, y, depth, start, radius, landed);
    else this.sign(spell, x, y, start, radius, landed);
  }

  clear(): void {
    for (const { parts } of this.shows) parts.forEach(remove);
    this.shows = [];
    this.fires = [];
    this.waiting = [];
  }

  /** What waits for another element, for someone who is aiming. */
  open(now: number): readonly { element: number; x: number; y: number; radius: number }[] {
    this.waiting = this.waiting.filter((w) => now < w.end);
    return this.waiting.filter((w) => now >= w.start);
  }

  /** The tower whose name a spell cast here would get together with one that waits, or -1. */
  partner(element: number, x: number, y: number, radius: number, now: number): number {
    const other = this.open(now).find((w) => w.element !== element && Math.hypot(w.x - x, w.y - y) <= Math.max(w.radius, radius));
    return other ? combination(element, other.element) : -1;
  }

  update(now: number): void {
    this.shows = this.shows.filter(({ show, parts }) => {
      if (show(now)) return true;
      parts.forEach(remove);
      return false;
    });
  }

  private frost(x: number, y: number, depth: number, start: number, radius: number, seconds: number, landed: () => void): void {
    const end = start + seconds * 1000, color = SPELL_COLOR[WATER];
    const sheet = new Graphics(), edge = Array.from({ length: 40 }, (_, i) => {
      const a = (i / 40) * Math.PI * 2, r = radius * (0.92 + 0.13 * Math.random());
      return [Math.cos(a) * r * CIRCLE_W, Math.sin(a) * r * CIRCLE_H];
    });
    sheet.poly(edge.flat()).fill({ color: 0xbfeaff, alpha: 0.42 }).stroke({ width: 3, color: 0xf2fcff, alpha: 0.75 });
    for (let i = 0; i < 9; i++) { // cracks
      const a = (i / 9) * Math.PI * 2 + Math.random() * 0.4, points = [0, 0];
      for (let r = 0.3; r < 0.95; r += 0.2) points.push(Math.cos(a + (Math.random() - 0.5) * 0.35) * r * radius * CIRCLE_W, Math.sin(a + (Math.random() - 0.5) * 0.35) * r * radius * CIRCLE_H);
      sheet.poly(points, false).stroke({ width: 1.5, color: 0xffffff, alpha: 0.6 });
    }
    sheet.position.set(x, y);
    this.ground.addChild(sheet);
    const crystals = Array.from({ length: 13 }, (_, i) => {
      const a = i * 2.4, r = radius * Math.sqrt((i + 0.7) / 13) * 0.93, dx = Math.cos(a) * r, dy = Math.sin(a) * r;
      const s = new Sprite(this.art.ice[i % this.art.ice.length]);
      s.position.set(x + dx * CIRCLE_W, y + dy * CIRCLE_H);
      s.zIndex = depth + dy * Math.SQRT2; // see vortex.ts
      this.things.addChild(s);
      return { s, wait: (r / radius) * 220, size: 0.55 + Math.random() * 0.4 };
    });
    let begun = false;
    this.shows.push({ parts: [sheet, ...crystals.map((c) => c.s)], show: (now) => {
      const age = now - start, left = end - now;
      if (age < 0) { sheet.alpha = 0; for (const { s } of crystals) s.visible = false; return true; }
      if (!begun) {
        begun = true;
        landed();
        this.effects.ring(x, y, radius * 1.1, color, now, 450);
        this.effects.glow(x, y, color, 5, now, 350);
        this.effects.spark(x, y - 10, 0xe8fbff, 26, now, 130);
      }
      sheet.alpha = Math.min(1, age / 150, left / 500);
      sheet.scale.set(Math.min(1, 0.3 + age / 280));
      for (const { s, wait, size } of crystals) {
        const f = Math.max(0, Math.min(1, (age - wait) / 160, left / 400));
        s.visible = f > 0;
        s.scale.set(size * (0.6 + 0.4 * f), size * f * (f < 1 && left > 400 ? 1.15 : 1));
      }
      if (Math.random() < 0.35) {
        const a = Math.random() * Math.PI * 2, r = radius * Math.sqrt(Math.random());
        this.effects.ember(x + Math.cos(a) * r * CIRCLE_W, y + Math.sin(a) * r * CIRCLE_H, 0xd6f6ff, now);
      }
      return left > 0;
    } });
  }

  private blaze(x: number, y: number, depth: number, start: number, level: number, landed: () => void): void {
    const { radius: radii, limit } = SPELLS[FIRE], radius = radii[level], end = start + SPELL_SECONDS * 1000, scorch = new Graphics();
    for (let i = 12; i > 0; i--) scorch.ellipse(0, 0, (i / 12) * radius * CIRCLE_W, (i / 12) * radius * CIRCLE_H).fill({ color: 0x1c0c04, alpha: 0.13 });
    for (let i = 0; i < 9 * radius; i++) { // glowing cracks
      const a = Math.random() * Math.PI * 2, r = radius * 0.85 * Math.sqrt(Math.random()), turn = a + Math.random() - 0.5, long = 0.25 + Math.random() * 0.35;
      scorch.moveTo(Math.cos(a) * r * CIRCLE_W, Math.sin(a) * r * CIRCLE_H).lineTo((Math.cos(a) * r + Math.cos(turn) * long) * CIRCLE_W, (Math.sin(a) * r + Math.sin(turn) * long) * CIRCLE_H).stroke({ width: 2.5, color: 0xff7a20, alpha: 0.85, cap: 'round' });
    }
    scorch.position.set(x, y);
    this.ground.addChild(scorch);
    const count = Math.round(5 + 2.2 * radius * radius), flames = Array.from({ length: count }, (_, i) => {
      const a = i * 2.4, r = radius * Math.sqrt((i + 0.6) / count) * 0.94, dx = Math.cos(a) * r, dy = Math.sin(a) * r, g = flameShape();
      g.position.set(x + dx * CIRCLE_W, y + dy * CIRCLE_H);
      g.zIndex = depth + dy * Math.SQRT2; // see vortex.ts
      this.things.addChild(g);
      return { g, wait: (r / radius) * 260, size: 0.7 + Math.random() * 0.55, beat: Math.random() * 6 };
    });
    this.fires.push({ x, y, radius, left: limit[level], start, end, caught: new Set() });
    let begun = false, last = start, due = 0;
    this.shows.push({ parts: [scorch, ...flames.map((f) => f.g)], show: (now) => {
      const age = now - start, left = end - now;
      if (age < 0) { scorch.alpha = 0; for (const { g } of flames) g.visible = false; return true; }
      for (const { g, wait, size, beat } of flames) {
        const f = Math.max(0, Math.min(1, (age - wait) / 180, left / 500)), t = now / 1000 + beat;
        g.visible = f > 0;
        g.scale.set(size * f * (0.92 + 0.12 * Math.sin(t * 13)), size * f * (0.95 + 0.22 * Math.sin(t * 9) + 0.12 * Math.sin(t * 23)));
        g.skew.x = 0.16 * Math.sin(t * 6);
      }
      if (!begun) {
        begun = true;
        landed();
        this.effects.ring(x, y, radius * 1.1, SPELL_COLOR[FIRE], now, 420);
        this.effects.glow(x, y, 0xff9a3a, 3 + 1.6 * radius, now, 380);
        this.effects.spark(x, y - 12, 0xffc060, 20 + 8 * level, now, 170);
      }
      scorch.alpha = Math.min(1, age / 120, (left + 700) / 700);
      if (left > 0) {
        due += Math.min(60, now - last) * 0.004 * radius * radius;
        for (; due > 1; due--) {
          const a = Math.random() * Math.PI * 2, r = radius * Math.sqrt(Math.random());
          this.effects.flame(x + Math.cos(a) * r * CIRCLE_W, y + Math.sin(a) * r * CIRCLE_H, (0.55 + Math.random() * 0.4) * Math.min(1, 0.4 + left / 900), now);
        }
      }
      last = now;
      return left > -700;
    } });
  }

  /** Creeps in this place burn from now on. */
  private burn(x: number, y: number, radius: number, left: number, at: number): void {
    this.fires.push({ x, y, radius, left, start: at, end: at + 150, caught: new Set() });
  }

  /** Whether this creep has just stepped into a fire that still has some for it. The server decides who is hurt; this is only for the look. */
  ignites(id: number, x: number, y: number, now: number): boolean {
    this.fires = this.fires.filter((f) => now < f.end);
    const fire = this.fires.find((f) => f.left > 0 && now >= f.start && !f.caught.has(id) && Math.hypot((x - f.x) / CIRCLE_W, (y - f.y) / CIRCLE_H) <= f.radius);
    if (!fire) return false;
    fire.left--;
    fire.caught.add(id);
    return true;
  }

  /** Rock that breaks out of the ground, then cracks that slowly close. */
  private quake(x: number, y: number, depth: number, start: number, radius: number, landed: () => void): void {
    const cracks = new Graphics(), dust = new Dust(this.art), W = radius * CIRCLE_W, H = radius * CIRCLE_H, end = start + SPELL_SECONDS * 1000;
    const lines = Array.from({ length: 8 }, (_, i) => {
      const a = (i / 8) * TURN + Math.random() * 0.4, points = [0, 0];
      for (let r = 0.2; r <= 1; r += 0.2) { const b = a + (Math.random() - 0.5) * 0.5; points.push(Math.cos(b) * r * W, Math.sin(b) * r * H); }
      return points;
    });
    for (const [width, color] of [[8, 0x4a3018], [4.5, 0x0d0705]]) {
      for (const l of lines) for (let i = 0; i + 3 < l.length; i += 2) cracks.moveTo(l[i], l[i + 1]).lineTo(l[i + 2], l[i + 3]).stroke({ width: width * (1.1 - i / l.length), color, cap: 'round' }); // thinner and thinner
    }
    cracks.position.set(x, y);
    const count = Math.round(4 + 2 * radius), spikes = Array.from({ length: count }, (_, i) => {
      const a = i * 2.4, r = Math.sqrt((i + 0.5) / count) * 0.85, dx = Math.cos(a) * r, dy = Math.sin(a) * r, s = new Sprite(this.art.spikes[i % this.art.spikes.length]);
      s.position.set(x + dx * W, y + dy * H + 3);
      s.zIndex = depth + dy * radius * Math.SQRT2; // see vortex.ts
      this.things.addChild(s);
      return { s, wait: r * 130, size: 0.6 + 0.1 * radius + Math.random() * 0.2 };
    });
    this.ground.addChild(cracks);
    this.air.addChild(dust.layer);
    let begun = false;
    this.shows.push({ parts: [cracks, dust.layer, ...spikes.map((p) => p.s)], show: (now) => {
      const age = now - start, left = end - now;
      cracks.visible = age >= 0;
      if (age < 0) { for (const { s } of spikes) s.visible = false; return true; }
      if (!begun) {
        begun = true;
        landed();
        this.effects.ring(x, y, radius * 1.15, SPELL_COLOR[EARTH], now, 420);
        this.effects.spark(x, y - 12, 0xd8b078, 30, now, 170);
        for (let i = 0; i < 9 * radius; i++) dust.add(x + (Math.random() - 0.5) * 1.6 * W, y + (Math.random() - 0.5) * 1.6 * H, i % 3 ? 0x9a7c55 : 0x6f5840, 1.6 + Math.random() * 1.3, now, 50);
      }
      cracks.alpha = Math.min(1, left / 900);
      for (const { s, wait, size } of spikes) {
        const up = Math.min(1, (age - wait) / 90), f = up * Math.min(1, Math.max(0, (left - 700 + wait) / 500));
        s.visible = f > 0;
        s.scale.set(size, Math.max(0.01, size * f));
      }
      dust.update(now);
      return left > 0;
    } });
  }

  /** Two elements on the same ground: both let loose at once, in the colours of the tower with the same name. */
  combine(tower: number, players: number[], tileX: number, tileY: number, radius: number, start: number, label: Container, landed: () => void): void {
    const x = screenX(tileX, tileY), y = screenY(tileX, tileY), depth = tileX + tileY, W = radius * CIRCLE_W, H = radius * CIRCLE_H, { elements } = TOWERS[tower], blow = blowOf(tower);
    this.waiting = this.waiting.filter((w) => {
      if (!elements.includes(w.element) || !players.includes(w.player) || Math.hypot(w.x - tileX, w.y - tileY) > radius) return true;
      w.name.visible = false; // the label has both names
      return false;
    });
    const dust = new Dust(this.art), { smoke, amount } = CLOUDS[tower - ELEMENTS.length], halo = new Graphics(), colors = elements.map((e) => SPELL_COLOR[e]);
    const lasts = blow.aura ? BLESSING_SECONDS * 1000 : 2600;
    halo.ellipse(0, 0, W, H).fill({ color: colors[0], alpha: 0.13 }).stroke({ width: 4, color: colors[0], alpha: 0.9 }).ellipse(0, 0, W * 0.9, H * 0.9).stroke({ width: 2, color: colors[1], alpha: 0.9 });
    halo.position.set(x, y);
    const spikes = elements.includes(EARTH) ? Array.from({ length: 12 }, (_, i) => {
      const a = i * 2.4, r = Math.sqrt((i + 0.5) / 12) * 0.9, dy = Math.sin(a) * r, rocks = elements.includes(LIGHT) ? this.art.ice : this.art.spikes, s = new Sprite(rocks[i % rocks.length]);
      s.position.set(x + Math.cos(a) * r * W, y + dy * H + 3);
      s.zIndex = depth + dy * radius * Math.SQRT2;
      s.tint = SPIKES[tower - ELEMENTS.length] ?? 0xffffff;
      s.visible = false;
      this.things.addChild(s);
      return { s, wait: r * 220, size: 0.8 + Math.random() * 0.35 };
    }) : [];
    this.ground.addChild(halo);
    this.air.addChild(dust.layer, label);
    label.visible = halo.visible = false;
    if (blow.burn) this.burn(x, y, radius, blow.limit, start);
    let begun = false, puffs = 0, last = start;
    this.shows.push({ parts: [halo, dust.layer, label, ...spikes.map((p) => p.s)], show: (now) => {
      const age = now - start, f = age / 2600;
      if (f < 0) return true;
      if (!begun) {
        begun = label.visible = halo.visible = true;
        landed();
        this.effects.glow(x, y - 10, 0xffffff, 2 + 1.2 * radius, now, 260);
        this.effects.ring(x, y, radius * 1.2, colors[0], now, 480);
        this.effects.ring(x, y, radius * 0.8, colors[1], now, 320);
        for (const c of colors) this.effects.spark(x, y - 14, c, 26, now, 210);
      }
      const steps = Math.min(3, Math.max(1, Math.round((now - last) / 16)));
      last = now;
      if (age < 1500) for (let i = 0; i < steps; i++) for (const e of elements) this.unleash(e, x, y, W, H, age, now);
      else if (blow.aura && Math.random() < 0.3) { const [dx, dy] = within(W, H); this.effects.ember(x + dx, y + dy, colors[Math.random() < 0.5 ? 0 : 1], now); }
      for (; puffs < amount * radius * Math.min(1, age / 1300); puffs++) {
        const [dx, dy] = within(W, H);
        dust.add(x + dx, y + dy - Math.random() * 45, smoke[puffs % smoke.length], 2.4 + Math.random() * 1.7, now, 45);
      }
      dust.update(now);
      for (const { s, wait, size } of spikes) {
        const g = Math.min(1, (age - wait) / 90) * Math.min(1, Math.max(0, (2300 - age + wait) / 400));
        s.visible = g > 0;
        s.scale.set(size, Math.max(0.01, size * g));
      }
      halo.alpha = Math.min(1, (lasts - age) / 600) * (0.8 + 0.2 * Math.sin(now / 200));
      label.visible = f < 1;
      label.position.set(x, y - 135 - 30 * f);
      label.scale.set(Math.min(1, 0.5 + age / 240));
      label.alpha = Math.min(1, 3 * (1 - f));
      return age < lasts;
    } });
  }

  /** What one element adds to a combination, a little in every frame. */
  private unleash(element: number, x: number, y: number, W: number, H: number, age: number, now: number): void {
    const { effects } = this, [dx, dy] = within(W, H);
    switch (element) {
      case FIRE: effects.flame(x + dx, y + dy, 1.1 + Math.random(), now); effects.flame(x + dy, y - dx * 0.4, 0.8, now); break;
      case WATER: effects.spark(x + dx, y + dy, 0xbfeaff, 3, now, 130); break;
      case EARTH: effects.spark(x + dx, y + dy, 0xd8b078, 2, now, 110); break;
      case AIR: // three arms that run outwards
        for (let arm = 0; arm < 3; arm++) {
          const a = age / 130 + (arm / 3) * TURN, r = ((age / 700 + arm * 0.1) % 1) * 1.05;
          effects.spark(x + Math.cos(a) * r * W, y + Math.sin(a) * r * H - 10, 0xc8fff0, 1, now, 60);
          effects.glow(x + Math.cos(a) * r * W, y + Math.sin(a) * r * H - 10, 0x5ff0c0, 0.45, now, 320);
        }
        break;
      case LIGHT: // beams from the sky; as lightning together with air
        if (Math.random() < 0.16) effects.shoot(LIGHT, 1, x + dx - 40, y + dy - 460, { x: x + dx, y: y + dy, lift: 0 }, now);
        effects.ember(x + dy, y + dx * 0.4, 0xfff0a8, now);
        break;
      case DARK: { const a = Math.random() * TURN; effects.pull(x + Math.cos(a) * W, y + Math.sin(a) * H, x, y - 24, Math.random() < 0.5 ? 0xb070ff : 0xe0c0ff, now); break; }
    }
  }

  /** Banish, Wardbane and Hex: a sign on the ground that turns. */
  private sign(spell: number, x: number, y: number, start: number, radius: number, landed: () => void): void {
    const color = SPELL_COLOR[spell], place = new Container(), g = new Graphics(), end = start + SPELL_SECONDS * 1000;
    if (spell === AIR) {
      for (let arm = 0; arm < 4; arm++) { // a whirl that runs backwards
        const points: number[] = [];
        for (let i = 0; i <= 24; i++) { const a = (arm / 4) * TURN + i * 0.14, r = 12 + i * 3.6; points.push(Math.cos(a) * r, Math.sin(a) * r); }
        g.poly(points, false).stroke({ width: 11, color, alpha: 0.35, cap: 'round' }).poly(points, false).stroke({ width: 4, color: 0xd8fff0, alpha: 0.9, cap: 'round' });
      }
    } else if (spell === LIGHT) {
      // A heptagram, an orb on each of its points, and runes between the rings
      g.circle(0, 0, 100).stroke({ width: 5, color }).circle(0, 0, 78).stroke({ width: 2, color: 0xffffff, alpha: 0.8 });
      const star = (step: number) => Array.from({ length: 7 }, (_, i) => (i * step * TURN) / 7).flatMap((a) => [Math.cos(a) * 78, Math.sin(a) * 78]);
      g.poly(star(3)).stroke({ width: 8, color, alpha: 0.35, join: 'round' }).poly(star(3)).stroke({ width: 3, color: 0xfff0c0, alpha: 0.95, join: 'round' });
      g.circle(0, 0, 15).stroke({ width: 2, color: 0xfff0c0, alpha: 0.9 });
      for (let i = 0; i < 7; i++) {
        const a = (i * TURN) / 7, b = a + TURN / 14, spot = (out: number, along: number): [number, number] => [Math.cos(b) * out - Math.sin(b) * along, Math.sin(b) * out + Math.cos(b) * along];
        g.circle(Math.cos(a) * 78, Math.sin(a) * 78, 7).fill({ color: 0xffffff, alpha: 0.95 }).stroke({ width: 2.5, color });
        for (const line of RUNES[i]) g.poly(line.flatMap(([along, out]) => spot(89 + out * 7, along * 6)), false).stroke({ width: 2.5, color: 0xfff6d8, alpha: 0.95, cap: 'round', join: 'round' });
      }
    } else {
      for (let i = 10; i > 0; i--) g.circle(0, 0, i * 10).fill({ color: 0x12041f, alpha: 0.12 });
      g.circle(0, 0, 98).stroke({ width: 5, color }).circle(0, 0, 88).stroke({ width: 2, color: 0xe0c0ff, alpha: 0.7 });
      const corner = (i: number) => [Math.cos((i * TURN) / 5) * 88, Math.sin((i * TURN) / 5) * 88];
      g.poly([0, 2, 4, 1, 3].flatMap(corner)).stroke({ width: 4, color: 0xd8a0ff, alpha: 0.9, join: 'round' });
    }
    place.addChild(g);
    place.position.set(x, y);
    place.visible = false;
    this.ground.addChild(place);
    let begun = false;
    this.shows.push({ parts: [place], show: (now) => {
      const age = now - start, left = end - now;
      if (age < 0) return true;
      if (!begun) {
        begun = place.visible = true;
        landed();
        this.effects.glow(x, y, color, 3 + 1.3 * radius, now, 380);
        this.effects.ring(x, y, radius * 1.1, color, now, 420);
        this.effects.spark(x, y - 14, color, 30, now, 150);
      }
      const grow = Math.min(1, 0.4 + age / 280) * (radius / 100);
      place.scale.set(grow * CIRCLE_W, grow * CIRCLE_H);
      place.alpha = Math.min(1, left / 700);
      g.rotation = (spell === AIR ? -3.2 : spell === DARK ? -0.5 : 0.8) * (age / 1000);
      if (Math.random() < 0.1 + 0.12 * radius) {
        const [dx, dy] = within(radius * CIRCLE_W, radius * CIRCLE_H);
        this.effects.ember(x + dx, y + dy, color, now);
      }
      return left > 0;
    } });
  }
}
