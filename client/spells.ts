// How spells look. The cataclysm is in cataclysm.ts.
import { Container, Graphics, Mesh, Sprite, type Text } from 'pixi.js';
import { BANISH, CATACLYSM, CATACLYSM_DELAY, WARDBANE, FROST, FROST_SECONDS, SPELLS } from '../shared/data.ts';
import type { Art } from './art.ts';
import { cataclysm } from './cataclysm.ts';
import type { Effects } from './effects.ts';
import { CIRCLE_H, CIRCLE_W, screenX, screenY } from './view.ts';

export const SPELL_COLOR = [0x8fdcff, 0xd6b0ff, 0x5ff0c0, 0xff7a2a];

/** Draws one frame; false when it is over. */
type Show = (now: number) => boolean;

function remove(p: Container): void {
  if (p instanceof Mesh) { p.geometry.destroy(true); p.shader?.destroy(); }
  p.destroy({ children: true });
}

export class Spells {
  /** Lies flat, below towers and creeps. */
  readonly ground = new Container();
  /** Above everything. */
  readonly air = new Container();
  private shows: { show: Show; parts: Container[] }[] = [];

  constructor(private readonly things: Container, private readonly art: Art, private readonly effects: Effects) {}

  /** `start` is when the cast happens on the screen; `landed` is called when it hits the ground. */
  cast(spell: number, element: number, tileX: number, tileY: number, start: number, by: Text, landed: () => void): void {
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
    else if (spell === FROST) this.frost(x, y, depth, start, landed);
    else this.sign(spell, x, y, start, landed);
  }

  clear(): void {
    for (const { parts } of this.shows) parts.forEach(remove);
    this.shows = [];
  }

  update(now: number): void {
    this.shows = this.shows.filter(({ show, parts }) => {
      if (show(now)) return true;
      parts.forEach(remove);
      return false;
    });
  }

  private frost(x: number, y: number, depth: number, start: number, landed: () => void): void {
    const { radius } = SPELLS[FROST], end = start + FROST_SECONDS * 1000, color = SPELL_COLOR[FROST];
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
