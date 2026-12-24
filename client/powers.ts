// What the powers of the bosses look like. The rules are in shared/game.ts.
import { Graphics, Sprite } from 'pixi.js';
import { AIR, BOSS, DARK, dashes, EARTH, FINAL_BOSS, FIRE, HEAT_RADIUS, WATER } from '../shared/data.ts';
import type { Art } from './art.ts';
import type { Effects, Target } from './effects.ts';
import { CIRCLE_H, CIRCLE_W, screenX, screenY } from './view.ts';

interface Boss extends Target { sprite: Sprite; look: { tall: number }; kind: number; element: number; dist: number; warded: boolean; wide: number }
const STONES = 7;

export class Powers {
  /** The hot ground around an Infernal; lies under creeps and towers. */
  readonly ground = new Graphics();
  private hot: Target[] = [];
  private readonly memory = new WeakMap<Boss, { health: number; healsUntil: number; dashing: boolean; stones: Sprite[] }>();

  /** `hear` plays a sound at a place of the world. */
  constructor(private readonly art: Art, private readonly effects: Effects, private readonly hear: (name: string, x: number, y: number) => void) {}

  /** Whether the last boss keeps its ward until two spells break it. */
  private lasting = false;

  /** Before the creeps of a frame. */
  begin(cottage: boolean): void {
    this.lasting = cottage;
    this.ground.clear();
    this.hot = [];
  }

  /** Once per frame for every creep. `health` is 0..1. */
  show(id: number, c: Boss, health: number, now: number): void {
    if (c.kind === FINAL_BOSS && this.lasting) this.citadel(c, now);
    if (c.kind !== BOSS) return;
    let m = this.memory.get(c);
    if (!m) this.memory.set(c, m = { health, healsUntil: 0, dashing: false, stones: c.element === EARTH && health > 0.5 ? this.armour(c) : [] });
    const { tall } = c.look, effects = this.effects;
    if (c.element === FIRE) {
      this.hot.push(c);
      for (let i = 0; i < 3; i++) { // waves of heat that run outwards
        const f = (now / 1500 + i / 3) % 1;
        this.ground.ellipse(c.x, c.y, HEAT_RADIUS * CIRCLE_W * f, HEAT_RADIUS * CIRCLE_H * f).stroke({ width: 5, color: 0xff7a2a, alpha: 1.6 * f * (1 - f) });
      }
      this.ground.ellipse(c.x, c.y, HEAT_RADIUS * CIRCLE_W, HEAT_RADIUS * CIRCLE_H).fill({ color: 0xff4a10, alpha: 0.15 + 0.04 * Math.sin(now / 200) }).stroke({ width: 2, color: 0xff8a3a, alpha: 0.55 });
      const a = Math.random() * Math.PI * 2, r = HEAT_RADIUS * Math.sqrt(Math.random());
      if (Math.random() < 0.4) effects.ember(c.x + Math.cos(a) * r * CIRCLE_W, c.y + Math.sin(a) * r * CIRCLE_H, 0xff8a3a, now);
    }
    if (c.element === WATER) {
      if (health > m.health) m.healsUntil = now + 1100; // it heals once per second
      if (now < m.healsUntil && Math.random() < 0.45) effects.ember(c.x + (Math.random() - 0.5) * tall * 0.9, c.y - Math.random() * tall * 0.7, 0x6affc0, now);
    }
    if (c.element === EARTH) {
      m.stones.forEach((s, i) => {
        const a = now / 900 + (i / STONES) * Math.PI * 2, near = Math.sin(a);
        s.position.set(Math.cos(a) * tall * 0.62, near * tall * 0.24 - tall * 0.42 + 4 * Math.sin(now / 300 + i * 2));
        s.alpha = Math.max(0, Math.min(1, near * 2.5 + 0.7)); // those behind the Golem fade
      });
      if (health <= 0.5 && m.stones.length) {
        for (const s of m.stones) { effects.spark(c.x + s.x, c.y + s.y, 0xc9a06a, 5, now, 120); s.destroy(); }
        m.stones = [];
        effects.ring(c.x, c.y, 1.6, 0xd9b27a, now, 420);
        this.hear('armour-breaks', c.x, c.y);
      }
    }
    if (c.element === AIR) {
      const dashing = dashes(id, c.dist);
      if (dashing && !m.dashing) { effects.ring(c.x, c.y, 1.2, 0xd6fff4, now, 380); this.hear('dash', c.x, c.y); }
      if (dashing) for (let i = 0; i < 2; i++) effects.wind(c.x + (Math.random() - 0.5) * tall * 0.9, c.y - Math.random() * tall, now);
      m.dashing = dashing;
    }
    m.health = health;
  }

  /** Violet light rises from its ward. While that is broken, golden rings run together below it: now is the time. */
  private citadel(c: Boss, now: number): void {
    const a = Math.random() * Math.PI * 2, color = c.warded ? 0xb478ff : 0xffc94d;
    if (Math.random() < 0.7) this.effects.ember(c.x + Math.cos(a) * c.wide, c.y + (Math.sin(a) * c.wide) / 2, color, now);
    if (c.warded) return;
    this.ground.ellipse(c.x, c.y, c.wide * 1.5, c.wide * 0.75).fill({ color, alpha: 0.3 });
    for (let i = 0; i < 2; i++) {
      const f = 1 - ((now / 900 + i / 2) % 1), r = c.wide * (0.9 + 0.9 * f);
      this.ground.ellipse(c.x, c.y, r, r / 2).stroke({ width: 6, color, alpha: 1 - f });
    }
  }

  /** The ghosts themselves are creeps. */
  dies(c: Boss, now: number): void {
    if (c.kind !== BOSS || c.element !== DARK) return;
    for (let i = 0; i < 26; i++) this.effects.ember(c.x + (Math.random() - 0.5) * 90, c.y - Math.random() * 70, i % 2 ? 0xfff0c0 : 0xb98cff, now);
    this.effects.ring(c.x, c.y, 2, 0xe8dcff, now, 600);
    this.hear('ghosts', c.x, c.y);
  }

  /** Whether the tower on this tile is slowed by heat. */
  heats(x: number, y: number): boolean {
    return this.hot.some((c) => Math.hypot((c.x - screenX(x, y)) / CIRCLE_W, (c.y - screenY(x, y)) / CIRCLE_H) <= HEAT_RADIUS);
  }

  private armour(c: Boss): Sprite[] {
    return Array.from({ length: STONES }, (_, i) => {
      const s = new Sprite(this.art.spikes[i % this.art.spikes.length]);
      s.anchor.set(0.5);
      s.scale.set(0.42 + (i % 3) * 0.07);
      s.rotation = i * 1.3;
      s.tint = 0xffe2b8;
      c.sprite.addChild(s);
      return s;
    });
  }
}
