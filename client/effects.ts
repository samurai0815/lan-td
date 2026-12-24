// Short-lived effects: projectiles, beams, explosions, sparks. Nothing here affects the game.
import { Container, Graphics, Sprite, type Texture } from 'pixi.js';
import { TOWERS } from '../shared/data.ts';
import type { Art } from './art.ts';
import { CHARGE_MS, LOOKS, POWER, type Debris } from './shots.ts';
import { CIRCLE_H, CIRCLE_W, shade } from './view.ts';

interface Particle {
  sprite: Sprite; born: number; life: number;
  x: number; y: number; vx: number; vy: number; gravity: number; scale: number; grow: number;
  /** Then x and y count from there. */
  on?: Target;
  /** Stretches it upwards, and turns it. */
  tall?: number; spin?: number;
  /** Fades in and out, and is never stronger than this. */
  faint?: number;
}
/** What a shot flies to. It moves on, and stays where it was when the creep dies. `lift` is the height of its middle. */
export interface Target { x: number; y: number; lift: number }
interface Shot { sprite: Sprite; core?: Sprite; x1: number; y1: number; to: Target; arc: number; born: number; life: number; kind: number; level: number }
interface Line { x1: number; y1: number; to: Target; color: number; core: number; born: number; life: number; jagged: boolean; level: number }
interface Ring { x: number; y: number; on?: Target; radius: number; color: number; born: number; life: number }

/** Beyond this the screen is full anyway. */
const MAX_PARTICLES = 1500;
const FLAMES = [0xff5a1a, 0xff8a2a, 0xffc060];
/** Above this, shots lose their trails first, and impacts become simple. */
const MAX_TRAIL = 700;
/** With more shots than this in the air at once, level 3 leaves out its extras: nobody could tell them apart, and it would only be white. */
const MANY_SHOTS = 40;
/** Rings are drawn anew for every picture, which costs more than sprites. */
const MAX_RINGS = 40;
/** The constant effects of level 3 share this with everything else that is going on: they are the first to give way. */
const MAX_IDLE = 170;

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

  private get crowded(): boolean { return this.shots.length + this.beams.length > MANY_SHOTS || this.particles.length > MAX_TRAIL; }

  /** Returns when it hits. Things may be born in the future: nobody sees them before. */
  shoot(kind: number, level: number, x1: number, y1: number, to: Target, now: number): number {
    const { style, color, core } = LOOKS[kind], power = POWER[level], born = now + CHARGE_MS[level];
    if (level === 2 && !this.crowded) this.charge(kind, x1, y1, now);
    if (style === 'gust') {
      const sprite = this.sprite(this.art.gust, shade(color, 0.5)), life = 210;
      this.shots.push({ sprite, x1, y1, to, arc: 9, born, life, kind, level });
      return born + life;
    }
    if (style !== 'orb') {
      this.beams.push({ x1, y1, to, color, core, born, life: (style === 'beam' ? 170 : 130) + level * 30, jagged: style === 'bolt', level });
      this.impact(kind, level, to, born);
      return born;
    }
    const splash = TOWERS[kind].splash ?? 0, life = splash ? 230 : 160 + level * 15;
    const sprite = this.sprite(this.art.glow, color);
    sprite.scale.set((splash ? 1.1 : 0.85) * power);
    this.shots.push({ sprite, core: level && !this.crowded ? this.sprite(this.art.glow, core) : undefined, x1, y1, to, arc: splash ? 26 + level * 4 : 6 + level * 3, born, life, kind, level });
    return born + life;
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
    const { color, core, debris, style } = LOOKS[kind], splash = TOWERS[kind].splash, few = this.crowded;
    if (splash) {
      if (this.rings.length < MAX_RINGS) this.rings.push({ x: 0, y: 0, on: to, radius: splash, color, born: now, life: 300 + level * 40 });
      this.particle(this.art.glow, 0, -to.lift, 0, 0, color, now, 200 + level * 40, few ? 1.4 : 1.4 + level * 0.5, 0.9, 0, to);
    }
    if (style === 'gust' && this.rings.length < MAX_RINGS) this.rings.push({ x: 0, y: -to.lift, on: to, radius: 0.36 + level * 0.12, color: shade(color, 0.4), born: now, life: 220 + level * 40 });
    if (level === 0 || few) { this.spark(0, -to.lift, color, splash ? 4 : 2, now, 60, to); return; }
    this.debris(debris, 0, -to.lift, color, level === 2 ? 9 : 4, 0.75 + level * 0.3, now, to);
    if (level < 2) return;
    this.particle(this.art.star, 0, -to.lift, 0, 0, core, now, 210, 0.55, 0.7, 0, to).spin = 0.6;
    this.particle(this.art.glow, 0, -to.lift * 0.4, 0, 0, color, now, 300, 1.7, 0.8, 0, to);
    if (this.rings.length < MAX_RINGS) this.rings.push({ x: 0, y: 0, on: to, radius: (splash ?? 0.7) * 0.75, color: core, born: now + 50, life: 260 });
  }

  /** Pieces that fly around, with the character of an element. */
  debris(what: Debris, x: number, y: number, color: number, count: number, size: number, now: number, on?: Target): void {
    for (let i = 0; i < count && this.particles.length < MAX_PARTICLES; i++) {
      const a = Math.random() * Math.PI * 2, r = 0.4 + Math.random() * 0.6, vx = Math.cos(a) * r, vy = Math.sin(a) * r * 0.5;
      if (what === 'flames') this.particle(this.art.glow, x + vx * 6, y + vy * 6, vx * 42, vy * 30 - 45 - Math.random() * 45, FLAMES[i % 3], now, 300 + Math.random() * 260, 0.95 * size, -0.8 * size, 0, on);
      else if (what === 'drops') this.particle(this.art.shard, x, y, vx * 85, vy * 60 - 70 - Math.random() * 60, i % 3 ? shade(color, 0.45) : 0xffffff, now, 380 + Math.random() * 200, 1.25 * size, -0.8 * size, 360, on);
      else if (what === 'stones') this.particle(this.art.shard, x, y, vx * 70, vy * 50 - 80 - Math.random() * 40, shade(color, i % 2 ? 0.2 : -0.1), now, 400 + Math.random() * 180, 1.7 * size, -0.7 * size, 420, on);
      else this.particle(this.art.glow, x + vx * 8, y + vy * 8, vx * 50, vy * 50 - 18, i % 3 ? color : 0xffffff, now, 320 + Math.random() * 300, 0.4 * size, -0.3 * size, 0, on);
    }
  }

  /** The constant effect of a level 3 tower, called now and then. The foot of the tower is at (x, y), its top at (topX, topY). */
  idle(kind: number, x: number, y: number, topX: number, topY: number, now: number): void {
    if (this.particles.length > MAX_IDLE) return;
    const { idle, color, core, trail } = LOOKS[kind], some = Math.random() - 0.5, a = Math.random() * Math.PI * 2;
    switch (idle) {
      case 'embers': this.particle(this.art.glow, topX + some * 22, topY - 8, some * 26, -26 - Math.random() * 24, FLAMES[Math.floor(Math.random() * 3)], now, 900 + Math.random() * 500, 0.26, -0.2, 0); break;
      case 'mist': { const p = this.particle(this.art.cloud, x + Math.cos(a) * 20, y + Math.sin(a) * 10, Math.cos(a) * 9, Math.sin(a) * 4 - 3, trail, now, 1500, 0.7, 1.1, 0); p.faint = 0.2; break; }
      case 'motes': this.particle(this.art.glow, x + Math.cos(a) * 21, y + Math.sin(a) * 10 - 4, -Math.sin(a) * 16, -34 - Math.random() * 22, Math.random() < 0.4 ? core : color, now, 1300, 0.22, -0.12, 0); break;
      case 'glimmer': this.particle(this.art.star, topX + some * 26, topY + 26 - Math.random() * 62, 0, -3, Math.random() < 0.5 ? core : trail, now, 420, 0.12, 0.34, 0).spin = 0.8; break;
      case 'wisps': { const p = this.particle(this.art.cloud, topX + some * 18, topY + 4, some * 14, -20 - Math.random() * 10, color, now, 1400, 0.4, 0.7, 0); p.faint = 0.35; break; }
      case 'storm': {
        const to = { x: topX + Math.cos(a) * 22, y: topY + Math.sin(a) * 14, lift: 0 };
        this.beams.push({ x1: topX, y1: topY, to, color, core, born: now, life: 110, jagged: true, level: 0 });
      }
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
      const f = (now - s.born) / s.life, x2 = s.to.x, y2 = s.to.y - s.to.lift, { style, color, trail, debris } = LOOKS[s.kind];
      s.sprite.visible = f >= 0;
      if (s.core) s.core.visible = f >= 0;
      if (f < 0) return true;
      if (f >= 1) {
        this.impact(s.kind, s.level, s.to, now);
        this.release(s.sprite);
        if (s.core) this.release(s.core);
        return false;
      }
      const x = s.x1 + (x2 - s.x1) * f, y = s.y1 + (y2 - s.y1) * f - s.arc * 4 * f * (1 - f), free = this.particles.length < MAX_TRAIL;
      s.sprite.position.set(x, y);
      if (style === 'gust') {
        s.sprite.rotation = (now - s.born) / 32;
        s.sprite.scale.set((0.5 + 0.45 * f) * (0.9 + s.level * 0.35));
        // Threads of air that wind around its path
        const side = (7 + s.level * 3) * Math.sin(f * 14);
        if (free) for (const e of this.shots.length > MANY_SHOTS ? [Math.sign(Math.sin(f * 40))] : [-1, 1]) this.particle(this.art.shard, x, y + e * side, 0, 0, shade(color, 0.55), now, 200 + s.level * 70, 0.8 + s.level * 0.25, -0.6, 0);
        return true;
      }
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
      p.sprite.position.set((p.on?.x ?? 0) + p.x + p.vx * t, (p.on?.y ?? 0) + p.y + p.vy * t + (p.gravity * t * t) / 2);
      const size = Math.max(0, p.scale + p.grow * f);
      p.sprite.scale.set(size, size * (p.tall ?? 1));
      if (p.spin) p.sprite.rotation = p.spin * t;
      p.sprite.alpha = p.faint ? p.faint * Math.sin(f * Math.PI) : 1 - f;
      return true;
    });
    this.beams = this.beams.filter((b) => {
      const f = (now - b.born) / b.life;
      if (f >= 1) return false;
      if (f < 0) return true;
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
      const wide = [0.8, 1.2, 2][b.level];
      const busy = this.beams.length > 24;
      if (b.level === 2 && !busy) path((b.jagged ? 15 : 22) * (1 - 0.5 * f), b.color, 0.16);
      path((b.jagged ? 7 : 9) * wide, b.color, 0.25);
      path((b.jagged ? 2 : 4 * (1 - f) + 1) * wide, b.jagged ? shade(b.color, 0.55) : b.color, 0.95);
      if (!b.jagged || (b.level && !busy)) this.lines.poly(points, false).stroke({ width: 1.2 * wide, color: b.core, alpha: 0.85 * (1 - f) });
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

  private particle(
    texture: Texture, x: number, y: number, vx: number, vy: number, color: number, born: number,
    life: number, scale: number, grow: number, gravity: number, on?: Target,
  ): Particle {
    const p: Particle = { sprite: this.sprite(texture, color), x, y, vx, vy, born, life, scale, grow, gravity, on };
    this.particles.push(p);
    return p;
  }

  private sprite(texture: Texture, color: number): Sprite {
    const s = this.spare.pop() ?? new Sprite();
    s.texture = texture;
    s.anchor.set(0.5);
    s.tint = color;
    s.alpha = 1;
    s.visible = true;
    s.rotation = 0;
    this.sprites.addChild(s);
    return s;
  }

  private release(s: Sprite): void {
    this.sprites.removeChild(s);
    this.spare.push(s);
  }
}
