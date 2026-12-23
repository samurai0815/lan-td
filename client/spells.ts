// How spells look. The cataclysm is in cataclysm.ts.
import { Container, Graphics, Mesh, Sprite, type Text } from 'pixi.js';
import { BANISH, BLAZE, CATACLYSM, CATACLYSM_DELAY, CHILL, SPELL_SECONDS, WARDBANE, FROST, FROST_SECONDS, SPELLS } from '../shared/data.ts';
import type { Art } from './art.ts';
import { cataclysm, Dust } from './cataclysm.ts';
import type { Effects } from './effects.ts';
import { CIRCLE_H, CIRCLE_W, screenX, screenY } from './view.ts';

export const SPELL_COLOR = [0x8fdcff, 0xd6b0ff, 0x5ff0c0, 0xff7a2a, 0xff8a2a, 0x8fdcff];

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

export class Spells {
  /** Lies flat, below towers and creeps. */
  readonly ground = new Container();
  /** Above everything. */
  readonly air = new Container();
  private shows: { show: Show; parts: Container[] }[] = [];
  /** Burning ground, and the creeps that were set on fire there. */
  private fires: { x: number; y: number; radius: number; left: number; start: number; end: number; caught: Set<number> }[] = [];

  constructor(private readonly things: Container, private readonly art: Art, private readonly effects: Effects) {}

  /** `start` is when the cast happens on the screen; `landed` is called when it hits the ground. */
  cast(spell: number, level: number, element: number, tileX: number, tileY: number, start: number, by: Text, landed: () => void): void {
    const x = screenX(tileX, tileY), y = screenY(tileX, tileY);
    this.air.addChild(by);
    this.shows.push({ parts: [by], show: (now) => {
      const f = (now - start) / 2200;
      by.position.set(x, y - 70 - 26 * f);
      by.alpha = Math.min(1, 3 * (1 - f));
      return f < 1;
    } });
    const depth = tileX + tileY, { ground, air, things, art, effects } = this;
    if (spell === CATACLYSM) this.shows.push(cataclysm({ ground, air, things, art, effects }, element, x, y, depth, start + CATACLYSM_DELAY * 1000, landed));
    else if (spell === FROST) this.frost(x, y, depth, start, SPELLS[FROST].radius, FROST_SECONDS, landed);
    else if (spell === CHILL) this.frost(x, y, depth, start, SPELLS[CHILL].levels!.radius[level], SPELL_SECONDS, landed);
    else if (spell === BLAZE) this.blaze(x, y, depth, start, level, landed);
    else this.sign(spell, x, y, start, landed);
  }

  clear(): void {
    for (const { parts } of this.shows) parts.forEach(remove);
    this.shows = [];
    this.fires = [];
  }

  update(now: number): void {
    this.shows = this.shows.filter(({ show, parts }) => {
      if (show(now)) return true;
      parts.forEach(remove);
      return false;
    });
  }

  private frost(x: number, y: number, depth: number, start: number, radius: number, seconds: number, landed: () => void): void {
    const end = start + seconds * 1000, color = SPELL_COLOR[FROST];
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
    const { radius: radii, limit } = SPELLS[BLAZE].levels!, radius = radii[level], end = start + SPELL_SECONDS * 1000, scorch = new Graphics();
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
        this.effects.ring(x, y, radius * 1.1, SPELL_COLOR[BLAZE], now, 420);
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

  /** Whether this creep has just stepped into a fire that still has some for it. The server decides who is hurt; this is only for the look. */
  ignites(id: number, x: number, y: number, now: number): boolean {
    this.fires = this.fires.filter((f) => now < f.end);
    const fire = this.fires.find((f) => f.left > 0 && now >= f.start && !f.caught.has(id) && Math.hypot((x - f.x) / CIRCLE_W, (y - f.y) / CIRCLE_H) <= f.radius);
    if (!fire) return false;
    fire.left--;
    fire.caught.add(id);
    return true;
  }

  /** Fire and water on the same ground: everything disappears in steam. */
  steam(tileX: number, tileY: number, radius: number, start: number, label: Container, landed: () => void): void {
    const x = screenX(tileX, tileY), y = screenY(tileX, tileY), dust = new Dust(this.art);
    this.air.addChild(dust.layer, label);
    label.visible = false;
    let begun = false, puffs = 0;
    this.shows.push({ parts: [dust.layer, label], show: (now) => {
      const age = now - start, f = age / 2600;
      if (f < 0) return true;
      if (!begun) {
        begun = label.visible = true;
        landed();
        this.effects.glow(x, y - 10, 0xffffff, 2 + 1.2 * radius, now, 260);
        this.effects.ring(x, y, radius * 1.35, 0xffffff, now, 480);
        this.effects.ring(x, y, radius * 0.9, 0xffb070, now, 320);
        this.effects.spark(x, y - 14, 0xe8f8ff, 40, now, 210);
      }
      for (; puffs < 26 * radius * Math.min(1, age / 1300); puffs++) {
        const a = Math.random() * Math.PI * 2, r = radius * Math.sqrt(Math.random());
        dust.add(x + Math.cos(a) * r * CIRCLE_W, y + Math.sin(a) * r * CIRCLE_H - Math.random() * 45, [0xffffff, 0xd3e2ea, 0xb4c8d6][puffs % 3], 2.8 + Math.random() * 1.7, now, 45);
      }
      dust.update(now);
      label.position.set(x, y - 135 - 30 * f);
      label.scale.set(Math.min(1, 0.5 + age / 240));
      label.alpha = Math.min(1, 3 * (1 - f));
      return f < 1;
    } });
  }

  /** Wardbane and Banish: a sign on the ground that turns. */
  private sign(spell: number, x: number, y: number, start: number, landed: () => void): void {
    const { radius } = SPELLS[spell], color = SPELL_COLOR[spell], place = new Container(), g = new Graphics(), life = spell === WARDBANE ? 1300 : 1000;
    if (spell === BANISH) {
      for (let arm = 0; arm < 4; arm++) { // a whirl that runs backwards
        const points: number[] = [];
        for (let i = 0; i <= 24; i++) { const a = (arm / 4) * Math.PI * 2 + i * 0.14, r = 12 + i * 3.6; points.push(Math.cos(a) * r, Math.sin(a) * r); }
        g.poly(points, false).stroke({ width: 11, color, alpha: 0.35, cap: 'round' }).poly(points, false).stroke({ width: 4, color: 0xd8fff0, alpha: 0.9, cap: 'round' });
      }
    } else {
      g.circle(0, 0, 100).stroke({ width: 5, color }).circle(0, 0, 80).stroke({ width: 2, color: 0xffffff, alpha: 0.8 });
      for (const turn of [0, Math.PI / 3]) g.poly([0, 1, 2].flatMap((i) => [Math.cos(turn + (i * Math.PI * 2) / 3) * 80, Math.sin(turn + (i * Math.PI * 2) / 3) * 80])).stroke({ width: 3, color: 0xfff0c0, alpha: 0.9 });
    }
    place.addChild(g);
    place.position.set(x, y);
    place.visible = false;
    this.ground.addChild(place);
    let begun = false;
    this.shows.push({ parts: [place], show: (now) => {
      const f = (now - start) / life;
      if (f < 0) return true;
      if (!begun) {
        begun = place.visible = true;
        landed();
        this.effects.glow(x, y, color, 7, now, 380);
        this.effects.ring(x, y, radius * 1.1, color, now, 420);
        this.effects.spark(x, y - 14, spell === WARDBANE ? 0xffeebb : 0xb8ffe4, 36, now, 150);
      }
      const grow = Math.min(1, 0.4 + f * 4) * (radius / 100);
      place.scale.set(grow * CIRCLE_W, grow * CIRCLE_H);
      place.alpha = Math.min(1, 2 * (1 - f));
      g.rotation = (spell === BANISH ? -7 : 1.5) * f;
      if (Math.random() < 0.5) {
        const a = Math.random() * Math.PI * 2, r = radius * Math.sqrt(Math.random());
        this.effects.ember(x + Math.cos(a) * r * CIRCLE_W, y + Math.sin(a) * r * CIRCLE_H, color, now);
      }
      return f < 1;
    } });
  }
}
