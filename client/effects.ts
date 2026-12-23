// Short-lived effects: projectiles, beams, explosions, sparks. Nothing here affects the game.
import { Container, Graphics, Sprite, type Texture } from 'pixi.js';
import { AIR, ELEMENTS, LIGHT, TOWERS } from '../shared/data.ts';
import type { Art } from './art.ts';
import { CIRCLE_H, CIRCLE_W, shade } from './view.ts';

interface Particle {
  sprite: Sprite; born: number; life: number;
  x: number; y: number; vx: number; vy: number; gravity: number; scale: number; grow: number;
  /** Then x and y count from there. */
  on?: Target;
}
/** What a shot flies to. It moves on, and stays where it was when the creep dies. `lift` is the height of its middle. */
export interface Target { x: number; y: number; lift: number }
interface Shot { sprite: Sprite; x1: number; y1: number; to: Target; arc: number; born: number; life: number; kind: number }
interface Line { x1: number; y1: number; to: Target; color: number; born: number; life: number; jagged: boolean }
interface Ring { x: number; y: number; on?: Target; radius: number; color: number; born: number; life: number }

/** Beyond this the screen is full anyway. */
const MAX_PARTICLES = 1500;
type Style = 'orb' | 'beam' | 'bolt' | 'gust';
const STYLE: Style[] = TOWERS.map((t) =>
  t.splash || t.burn ? 'orb' : t.elements.includes(LIGHT) && !t.elements.includes(AIR) ? 'beam' : t.elements.includes(AIR) ? (t.elements.includes(LIGHT) ? 'bolt' : 'gust') : 'orb');
const COLOR = TOWERS.map((t) => ELEMENTS[t.elements[0]].color);
/** Trail of a shot: the second element, or a lighter shade of the only one. */
const TRAIL = TOWERS.map((t) => (t.elements.length > 1 ? ELEMENTS[t.elements[1]].color : shade(ELEMENTS[t.elements[0]].color, 0.35)));
/** Above this, shots lose their trails first. */
const MAX_TRAIL = 700;

/** A ward needs this long to grow again. */
export const MEND_MS = 450;

export class Effects {
  readonly layer = new Container();
  private readonly lines = new Graphics();
  private readonly sprites = new Container();
  private readonly spare: Sprite[] = [];
  private particles: Particle[] = [];
  private shots: Shot[] = [];
  private beams: Line[] = [];
  private rings: Ring[] = [];

  constructor(private readonly art: Art) {
    this.sprites.blendMode = 'add';
    this.layer.addChild(this.lines, this.sprites);
  }

  /** Returns when it hits. */
  shoot(kind: number, x1: number, y1: number, to: Target, now: number): number {
    const style = STYLE[kind], color = COLOR[kind];
    if (style === 'gust') {
      const sprite = this.sprite(this.art.gust, shade(color, 0.5)), life = 210;
      this.shots.push({ sprite, x1, y1, to, arc: 9, born: now, life, kind });
      return now + life;
    }
    if (style !== 'orb') {
      this.beams.push({ x1, y1, to, color, born: now, life: style === 'beam' ? 170 : 130, jagged: style === 'bolt' });
      this.spark(to.x, to.y - to.lift, color, 2, now);
      return now;
    }
    const splash = TOWERS[kind].splash ?? 0, life = splash ? 230 : 160;
    const sprite = this.sprite(this.art.glow, color);
    sprite.scale.set(splash ? 1.1 : 0.75);
    this.shots.push({ sprite, x1, y1, to, arc: splash ? 26 : 6, born: now, life, kind });
    return now + life;
  }

  spark(x: number, y: number, color: number, count: number, now: number, speed = 60): void {
    for (let i = 0; i < count && this.particles.length < MAX_PARTICLES; i++) {
      const angle = Math.random() * Math.PI * 2, v = speed * (0.4 + Math.random());
      this.particle(this.art.shard, x, y, Math.cos(angle) * v, Math.sin(angle) * v * 0.6 - speed * 0.6, color, now, 260 + Math.random() * 260, 0.9, -0.7, speed * 4);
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
    this.particle(this.art.glow, x + (Math.random() - 0.5) * 14 * size, y, (Math.random() - 0.5) * 20, -30 - Math.random() * 30, [0xff5a1a, 0xff8a2a, 0xffc060][Math.floor(Math.random() * 3)], now, 380 + Math.random() * 220, size, -size * 0.7, 0);
  }

  /** A light that flies from one place to another, faster and faster. */
  pull(x: number, y: number, toX: number, toY: number, color: number, now: number): void {
    const life = 420, t = life / 1000;
    this.particle(this.art.glow, x, y, (toX - x) / t, (toY - y) / t, color, now, life, 0.6, -0.4, 0);
  }

  clear(): void {
    for (const p of [...this.particles, ...this.shots]) this.release(p.sprite);
    this.particles = [];
    this.shots = [];
    this.beams = [];
    this.rings = [];
  }

  update(now: number): void {
    this.lines.clear();
    this.shots = this.shots.filter((s) => {
      const f = (now - s.born) / s.life, x2 = s.to.x, y2 = s.to.y - s.to.lift;
      if (f >= 1) {
        const color = COLOR[s.kind], splash = TOWERS[s.kind].splash;
        if (splash) {
          // The explosion moves with the creep, or it would seem to miss.
          this.rings.push({ x: 0, y: 0, on: s.to, radius: splash, color, born: now, life: 300 });
          this.particle(this.art.glow, 0, -s.to.lift, 0, 0, color, now, 200, 1.76, 0.88, 0, s.to);
        }
        this.spark(x2, y2, color, splash ? 4 : 2, now);
        if (STYLE[s.kind] === 'gust') this.rings.push({ x: 0, y: -s.to.lift, on: s.to, radius: 0.42, color: shade(color, 0.4), born: now, life: 220 });
        this.release(s.sprite);
        return false;
      }
      const x = s.x1 + (x2 - s.x1) * f, y = s.y1 + (y2 - s.y1) * f - s.arc * 4 * f * (1 - f);
      s.sprite.position.set(x, y);
      if (STYLE[s.kind] === 'gust') {
        s.sprite.rotation = (now - s.born) / 32;
        s.sprite.scale.set(0.5 + 0.45 * f);
        // Two threads of air that wind around its path
        const side = 7 * Math.sin(f * 14);
        if (this.particles.length < MAX_TRAIL) for (const e of [-1, 1]) this.particle(this.art.shard, x, y + e * side, 0, 0, shade(COLOR[s.kind], 0.55), now, 200, 0.8, -0.6, 0);
        return true;
      }
      if (this.particles.length < MAX_TRAIL) this.particle(this.art.glow, x, y, 0, -14, TRAIL[s.kind], now, 240, s.arc > 10 ? 0.75 : 0.5, -0.45, 0);
      return true;
    });
    this.particles = this.particles.filter((p) => {
      const age = now - p.born, f = age / p.life, t = age / 1000;
      if (f >= 1) { this.release(p.sprite); return false; }
      p.sprite.position.set((p.on?.x ?? 0) + p.x + p.vx * t, (p.on?.y ?? 0) + p.y + p.vy * t + (p.gravity * t * t) / 2);
      p.sprite.scale.set(Math.max(0, p.scale + p.grow * f));
      p.sprite.alpha = 1 - f;
      return true;
    });
    this.beams = this.beams.filter((b) => {
      const f = (now - b.born) / b.life;
      if (f >= 1) return false;
      const x2 = b.to.x, y2 = b.to.y - b.to.lift, points = [b.x1, b.y1];
      if (b.jagged) {
        const steps = 5, dx = x2 - b.x1, dy = y2 - b.y1;
        for (let i = 1; i < steps; i++) {
          const off = (Math.random() - 0.5) * 0.22;
          points.push(b.x1 + (dx * i) / steps - dy * off, b.y1 + (dy * i) / steps + dx * off);
        }
      }
      points.push(x2, y2);
      const path = (width: number, color: number, alpha: number) => this.lines.poly(points, false).stroke({ width, color, alpha: alpha * (1 - f), join: 'round', cap: 'round' });
      path(b.jagged ? 7 : 9, b.color, 0.25);
      path(b.jagged ? 2 : 4 * (1 - f) + 1, b.jagged ? shade(b.color, 0.55) : b.color, 0.95);
      if (!b.jagged) this.lines.moveTo(b.x1, b.y1).lineTo(x2, y2).stroke({ width: 1.2, color: 0xffffff, alpha: 0.8 * (1 - f) });
      return true;
    });
    this.rings = this.rings.filter((r) => {
      const f = (now - r.born) / r.life;
      if (f >= 1) return false;
      const size = r.radius * (0.35 + 0.65 * f);
      this.lines.ellipse((r.on?.x ?? 0) + r.x, (r.on?.y ?? 0) + r.y, size * CIRCLE_W, size * CIRCLE_H)
        .fill({ color: r.color, alpha: 0.16 * (1 - f) }).stroke({ width: 2, color: r.color, alpha: 0.8 * (1 - f) });
      return true;
    });
  }

  private particle(
    texture: Texture, x: number, y: number, vx: number, vy: number, color: number, born: number,
    life: number, scale: number, grow: number, gravity: number, on?: Target,
  ): void {
    this.particles.push({ sprite: this.sprite(texture, color), x, y, vx, vy, born, life, scale, grow, gravity, on });
  }

  private sprite(texture: Texture, color: number): Sprite {
    const s = this.spare.pop() ?? new Sprite();
    s.texture = texture;
    s.anchor.set(0.5);
    s.tint = color;
    s.alpha = 1;
    s.rotation = 0;
    this.sprites.addChild(s);
    return s;
  }

  private release(s: Sprite): void {
    this.sprites.removeChild(s);
    this.spare.push(s);
  }
}
