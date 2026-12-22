// How spells look: ice that grows out of the ground, and a meteor.
import { Container, Graphics, Sprite, type Text } from 'pixi.js';
import { CATACLYSM, CATACLYSM_DELAY, FROST_SECONDS, SPELLS } from '../shared/data.ts';
import type { Art } from './art.ts';
import type { Effects } from './effects.ts';
import { CIRCLE_H, CIRCLE_W, screenX, screenY } from './view.ts';

export const SPELL_COLOR = [0x8fdcff, 0xff7a2a];

/** Draws one frame; false when it is over. */
type Show = (now: number) => boolean;

export class Spells {
  /** Lies flat, below towers and creeps. */
  readonly ground = new Container();
  /** Above everything. */
  readonly air = new Container();
  private shows: { show: Show; parts: Container[] }[] = [];

  constructor(private readonly things: Container, private readonly art: Art, private readonly effects: Effects) {}

  /** `start` is when the cast happens on the screen; `landed` is called when it hits the ground. */
  cast(spell: number, tileX: number, tileY: number, start: number, by: Text, landed: () => void): void {
    const x = screenX(tileX, tileY), y = screenY(tileX, tileY);
    this.air.addChild(by);
    this.shows.push({ parts: [by], show: (now) => {
      const f = (now - start) / 2200;
      by.position.set(x, y - 70 - 26 * f);
      by.alpha = Math.min(1, 3 * (1 - f));
      return f < 1;
    } });
    if (spell === CATACLYSM) this.meteor(x, y, start + CATACLYSM_DELAY * 1000, landed); else this.frost(x, y, tileX + tileY, start, landed);
  }

  clear(): void {
    for (const { parts } of this.shows) for (const p of parts) p.destroy();
    this.shows = [];
  }

  update(now: number): void {
    this.shows = this.shows.filter(({ show, parts }) => {
      if (show(now)) return true;
      for (const p of parts) p.destroy();
      return false;
    });
  }

  private frost(x: number, y: number, depth: number, start: number, landed: () => void): void {
    const { radius } = SPELLS[0], end = start + FROST_SECONDS * 1000, color = SPELL_COLOR[0];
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

  private meteor(x: number, y: number, impact: number, landed: () => void): void {
    const { radius } = SPELLS[CATACLYSM], from = performance.now(), color = SPELL_COLOR[CATACLYSM];
    const mark = new Graphics(), scorch = new Graphics(), rock = new Sprite(this.art.meteor[0]);
    for (let i = 8; i > 0; i--) scorch.ellipse(0, 0, (i / 8) * radius * 0.75 * CIRCLE_W, (i / 8) * radius * 0.75 * CIRCLE_H).fill({ color: 0x1a0d08, alpha: 0.13 });
    scorch.visible = false;
    mark.position.set(x, y);
    scorch.position.set(x, y);
    this.ground.addChild(scorch, mark);
    this.air.addChild(rock);
    let down = false;
    this.shows.push({ parts: [mark, scorch, rock], show: (now) => {
      const f = Math.min(1, (now - from) / (impact - from));
      if (f < 1) {
        const fall = f * f, rx = x - 330 * (1 - fall), ry = y - 24 - 620 * (1 - fall);
        mark.clear().ellipse(0, 0, radius * CIRCLE_W, radius * CIRCLE_H).fill({ color, alpha: 0.1 + 0.2 * f }).stroke({ width: 3, color: 0xffb060, alpha: 0.9 })
          .ellipse(0, 0, radius * (1 - f) * CIRCLE_W, radius * (1 - f) * CIRCLE_H).stroke({ width: 2, color: 0xffe0a0, alpha: 0.8 });
        rock.position.set(rx, ry);
        rock.scale.set(1.25);
        rock.texture = this.art.meteor[Math.floor(now / 55) % this.art.meteor.length];
        this.effects.flame(rx - 14, ry - 26, 3.4, now);
        this.effects.flame(rx - 22, ry - 42, 2.4, now);
        return true;
      }
      if (!down) {
        down = true;
        landed();
        rock.visible = mark.visible = false;
        scorch.visible = true;
        this.effects.glow(x, y - 24, 0xffffff, 7, now, 220);
        this.effects.glow(x, y - 20, 0xff8a2a, 13, now, 520);
        for (const [size, life] of [[1.15, 380], [0.8, 520], [0.45, 700]]) this.effects.ring(x, y, radius * size, color, now, life);
        this.effects.spark(x, y - 10, 0xffc060, 50, now, 230);
        this.effects.spark(x, y - 10, 0xff5a1a, 40, now, 130);
        for (let i = 0; i < 26; i++) { // a wall of fire that runs outwards
          const a = (i / 26) * Math.PI * 2, r = radius * (0.35 + 0.6 * Math.random());
          this.effects.flame(x + Math.cos(a) * r * CIRCLE_W, y + Math.sin(a) * r * CIRCLE_H - 8, 1.8 + Math.random(), now);
        }
      }
      const age = now - impact;
      if (age < 1800 && Math.random() < 0.8 - age / 2400) { // still burning
        const a = Math.random() * Math.PI * 2, r = radius * 0.7 * Math.sqrt(Math.random());
        this.effects.flame(x + Math.cos(a) * r * CIRCLE_W, y + Math.sin(a) * r * CIRCLE_H - 5, 0.9 * (1.2 - age / 1800), now);
      }
      scorch.alpha = Math.min(1, (4500 - age) / 2000);
      return age < 4500;
    } });
  }
}
