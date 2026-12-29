// Life in the forest: animals, birds, butterflies, fireflies, and the pulse of everything that glows.
// It is only for the eye. The trees themselves are part of the ground picture, see tools/render/forest.ts.
import { Container, Graphics, Sprite, type Texture } from 'pixi.js';
import type { GameMap } from '../shared/map.ts';
import type { Art } from './art.ts';
import { CIRCLE, circleAt, forest, type Plant } from './forest-plan.ts';
import { ANIMAL_FRAMES, ANIMALS } from './sheets.ts';
import { isDark } from './style.ts';
import { screenX, screenY } from './view.ts';

/** Screen pixels per tile of height, for things in the rendered pictures. */
const HEIGHT = 32 * Math.SQRT2 * Math.cos(Math.PI / 6);
const [HARE, FOX, FAWN, OWL, BIRD] = ANIMALS.keys();
/** Tiles per second, tiles per loop of the animation, and the seconds between rests. */
const GAIT = { [HARE]: { speed: 1.5, stride: 0.62, moves: 1.2, rests: 2.2 }, [FOX]: { speed: 1.1, stride: 0.75, moves: 4, rests: 1.6 }, [FAWN]: { speed: 0.65, stride: 0.8, moves: 5, rests: 4.5 } };
/** Butterflies of the bright style are little bats in the dark one. */
const BAT = 0x75628a;
const FEATHERS = [0x7fc8ff, 0xffc36a, 0xff8f8f, 0xf4f4ff, 0x9fe88a];
const WINGS = [0xffd24a, 0x7fd8ff, 0xff9ad0, 0xc9a2ff, 0xffffff];
/** The free strip between the plants and the track. */
const STRIP = 1.28;

interface Animal { sprite: Sprite; kind: number; /** Which of the two sides at the back, and how far along it. */ side: 0 | 1; at: number; way: 1 | -1; walked: number; moving: boolean; changeAt: number; leavesAt: number; visible: number; scared: boolean }
interface Bird { sprite: Sprite; shadow: Sprite; from: [number, number]; to: [number, number]; high: number; born: number; life: number; beat: number }
interface Butterfly { wings: Container; tint: number; dark: boolean; x: number; y: number; seed: number }
interface Glow { sprite: Sprite; seed: number; strength: number; /** Only in the dark style. */ dark?: boolean }

const any = (from: number, to: number): number => from + Math.random() * (to - from);
const pick = <T>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)];

export class Forest {
  /** Birds, above everything on the ground. */
  readonly air = new Container();
  private readonly lights = new Container();
  private map!: GameMap;
  private size = 0;
  private plants: Plant[] = [];
  private trees: Plant[] = [];
  private animals: Animal[] = [];
  private owls: { sprite: Sprite; seed: number; direction: number }[] = [];
  private birds: Bird[] = [];
  private butterflies: Butterfly[] = [];
  private glows: Glow[] = [];
  private fireflies: { sprite: Sprite; x: number; y: number; seed: number }[] = [];
  private eyes: { both: Graphics; seed: number }[] = [];
  private nextFlock = 0;
  private last = 0;

  /** `things` holds what can stand behind or in front of something else. */
  constructor(private readonly things: Container, lights: Container, private readonly art: Art) { lights.addChild(this.lights); }

  place(map: GameMap): void {
    this.map = map;
    if (this.size === map.size) return;
    this.size = map.size;
    for (const o of [...this.animals.map((a) => a.sprite), ...this.owls.map((o) => o.sprite), ...this.butterflies.map((b) => b.wings), ...this.eyes.map((e) => e.both)]) o.destroy({ children: true });
    for (const c of [this.lights, this.air]) for (const o of c.removeChildren()) o.destroy();
    this.birds = [];
    this.plants = forest(map);
    this.trees = this.plants.filter((p) => p.kind === 'ancient' || p.kind === 'pine' || p.kind === 'willow');

    const light = (x: number, y: number, tint: number, size: number) => {
      const s = new Sprite(this.art.cloud);
      s.anchor.set(0.5);
      s.position.set(x, y);
      s.scale.set(size);
      s.tint = tint;
      this.lights.addChild(s);
      return s;
    };
    const shine: Partial<Record<Plant['kind'], [size: number, high: number, strength: number]>> = { toadstool: [4.4, 0.75, 0.16], mushrooms: [2.4, 0.2, 0.13], bells: [2, 0.25, 0.1], rune: [2, 0.5, 0.2], menhir: [2.2, 0.75, 0.26] };
    this.glows = this.plants.filter((p) => shine[p.kind]).map((p) => {
      const [size, high, strength] = shine[p.kind]!;
      return { sprite: light(screenX(p.x, p.y), screenY(p.x, p.y) - high * p.size * HEIGHT, p.color, size * p.size), seed: p.turn, strength };
    });
    const c = circleAt(map);
    this.glows.push({ sprite: light(screenX(c.x, c.y), screenY(c.x, c.y), CIRCLE.color, 5), seed: 0, strength: 0.2 });
    // The lava in the cliffs breathes slowly
    for (let a = 0; a < map.dim - 1; a += 2.3) for (const [x, y] of [[a, map.dim - 1.6], [map.dim - 1.6, a]]) {
      this.glows.push({ sprite: light(screenX(x, y), screenY(x, y) + 1.75 * HEIGHT, 0xff3c08, 4.2), seed: a * 0.7 + (x > y ? 2 : 0), strength: 0.13, dark: true });
    }
    this.fireflies = Array.from({ length: map.dim }, () => {
      const p = pick(this.plants);
      return { sprite: light(0, 0, Math.random() < 0.7 ? 0xd8ff7a : 0x8ff0ff, 0.3), x: screenX(p.x, p.y), y: screenY(p.x, p.y) - any(4, 40), seed: Math.random() * 1000 };
    });

    const hollows = this.plants.filter((p) => p.kind === 'hollow');
    this.owls = hollows.filter((_, i) => i % 2 === 0).map((p) => {
      const direction = p.x < p.y ? 0 : 2, sprite = this.stand(this.art.animals[OWL][direction][0]);
      sprite.position.set(screenX(p.x, p.y), screenY(p.x, p.y) - 1.36 * p.size * HEIGHT);
      sprite.zIndex = p.x + p.y + 0.5;
      return { sprite, seed: p.turn * 100, direction };
    });
    this.eyes = hollows.map((p) => {
      const both = new Graphics().ellipse(-2.6, 0, 1.5, 2).ellipse(2.6, 0, 1.5, 2).fill(0xffffff);
      both.position.set(screenX(p.x, p.y), screenY(p.x + 0.17 * p.size, p.y + 0.17 * p.size) - 0.66 * p.size * HEIGHT);
      both.zIndex = p.x + p.y + 0.4;
      this.things.addChild(both);
      return { both, seed: p.turn * 100 };
    });

    const kinds = [HARE, FOX, HARE, FAWN, HARE, FOX, HARE, HARE];
    this.animals = kinds.slice(0, 4 + map.size / 4).map((kind) => {
      const a: Animal = { sprite: this.stand(this.art.animals[kind][0][0]), kind, side: 0, at: 0, way: 1, walked: 0, moving: false, changeAt: 0, leavesAt: 0, visible: 0, scared: false };
      a.sprite.visible = false;
      a.leavesAt = -any(0, 8000); // comes some time later
      return a;
    });
    const bells = this.plants.filter((p) => (p.kind === 'bells' || p.kind === 'bush' || p.kind === 'fern') && Math.min(p.x, p.y) > 0.4);
    this.butterflies = Array.from({ length: Math.round(map.dim / 4) }, () => {
      const p = pick(bells), wings = new Container(), tint = pick(WINGS);
      for (const side of [-1, 1]) { const w = new Sprite(this.art.wing); w.anchor.set(0, 0.5); w.scale.x = side; w.tint = tint; wings.addChild(w); }
      wings.zIndex = p.x + p.y + 1;
      this.things.addChild(wings);
      return { wings, tint, dark: false, x: screenX(p.x, p.y), y: screenY(p.x, p.y) - 18, seed: Math.random() * 1000 };
    });
  }

  /** A boss or a cataclysm: animals run away and birds take off. */
  startle(now: number): void {
    for (const a of this.animals) if (a.visible > 0) { a.scared = a.moving = true; a.leavesAt = Math.min(a.leavesAt, now + 1300); a.changeAt = now + 5000; }
    if (this.trees.length) for (let i = 0; i < 2; i++) this.flock(now, 7);
    this.nextFlock = now + 25000;
  }

  animate(now: number): void {
    if (!this.map) return;
    const seconds = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    for (const { sprite, seed, strength, dark } of this.glows) sprite.alpha = dark ? (isDark() ? strength * (0.6 + 0.4 * Math.sin(now / 1700 + seed * 3)) : 0) : strength * (0.75 + 0.25 * Math.sin(now / 900 + seed * 3));
    for (const { sprite, x, y, seed } of this.fireflies) {
      const t = now / 1000 + seed;
      sprite.position.set(x + 34 * Math.sin(t * 0.31) + 12 * Math.sin(t * 0.83), y + 16 * Math.sin(t * 0.43 + 1) + 7 * Math.sin(t * 1.1));
      sprite.alpha = Math.max(0, Math.sin(t * 0.9 + seed)) ** 2;
    }
    for (const { both, seed } of this.eyes) {
      const t = now / 1000 + seed, open = Math.sin(t * 0.37) > 0.1;
      both.tint = isDark() ? 0xff3a1e : 0xffe25a;
      both.alpha = open ? 0.95 : 0;
      both.scale.y = t % 3.1 < 0.13 ? 0.1 : 1; // blinks
    }
    for (const { sprite, seed, direction } of this.owls) {
      const t = now / 1000 + seed, look = Math.floor(t / 1.7) % 6;
      sprite.texture = this.art.animals[OWL][direction][t % 4.3 < 0.16 ? 1 : [0, 0, 3, 0, 6, 0][look]];
    }
    for (const b of this.butterflies) {
      const { wings, x, y, seed } = b, t = now / 1000 + seed;
      if (b.dark !== isDark()) { // the player changed the style
        b.dark = isDark();
        for (const w of wings.children as Sprite[]) { w.texture = b.dark ? this.art.batWing : this.art.wing; w.tint = b.dark ? BAT : b.tint; }
      }
      if (b.dark) { // hunts in quick turns above the bushes
        wings.position.set(x + 58 * Math.sin(t * 0.9) + 20 * Math.sin(t * 2.9), y - 26 + 20 * Math.sin(t * 1.3) + 9 * Math.sin(t * 4.3));
        wings.rotation = 0.3 * Math.sin(t * 2.9);
        wings.scale.set(0.35 + 0.65 * Math.abs(Math.sin(t * 13)), 1);
        continue;
      }
      wings.position.set(x + 40 * Math.sin(t * 0.42) + 9 * Math.sin(t * 2.3), y + 13 * Math.sin(t * 0.61) + 6 * Math.sin(t * 3.1));
      wings.rotation = 0.35 * Math.sin(t * 0.9);
      wings.scale.y = 1;
      wings.scale.x = 0.25 + 0.75 * Math.abs(Math.sin(t * 9));
    }
    for (const a of this.animals) this.move(a, now, seconds);

    if (now > this.nextFlock) {
      if (this.nextFlock) this.flock(now, 4 + Math.floor(Math.random() * 4));
      this.nextFlock = now + any(14000, 32000);
    }
    this.birds = this.birds.filter((b) => {
      const f = (now - b.born) / b.life;
      if (f < 0) return true;
      if (f >= 1) { b.sprite.destroy(); b.shadow.destroy(); return false; }
      const x = b.from[0] + (b.to[0] - b.from[0]) * f, y = b.from[1] + (b.to[1] - b.from[1]) * f, high = b.high * Math.sin(Math.PI * f) ** 0.6;
      b.sprite.visible = b.shadow.visible = true;
      b.shadow.position.set(x + 18, y);
      b.shadow.alpha = 0.22 * Math.min(1, f * 12, (1 - f) * 12);
      b.sprite.position.set(x, y - high + 4 * Math.sin(now / 260 + b.beat));
      b.sprite.alpha = Math.min(1, f * 12, (1 - f) * 12);
      const gliding = !isDark() && (now / 1000 + b.beat) % 2.6 < 0.7; // bats never rest their wings
      b.sprite.texture = this.art.animals[BIRD][this.heading(b)][gliding ? 0 : Math.floor(now / 48 + b.beat * 3) % ANIMAL_FRAMES];
      return true;
    });
  }

  private stand(texture: Texture): Sprite {
    const s = new Sprite(texture);
    this.things.addChild(s);
    return s;
  }

  /** A few birds fly from one tree to another. */
  private flock(now: number, count: number): void {
    const a = pick(this.trees), others = this.trees.filter((p) => Math.hypot(p.x - a.x, p.y - a.y) > this.map.dim * 0.35), b = pick(others.length ? others : this.trees), tint = isDark() ? 0xffffff : pick(FEATHERS);
    const far = Math.hypot(screenX(b.x, b.y) - screenX(a.x, a.y), screenY(b.x, b.y) - screenY(a.x, a.y));
    for (let i = 0; i < count; i++) {
      const spot = (p: Plant): [number, number] => [screenX(p.x, p.y) + any(-50, 50), screenY(p.x, p.y) + any(-26, 26)];
      const shadow = new Sprite(this.art.cloud), sprite = new Sprite(this.art.animals[BIRD][0][0]);
      shadow.anchor.set(0.5);
      shadow.scale.set(0.7, 0.35);
      shadow.tint = 0;
      sprite.tint = tint;
      sprite.scale.set(0.95);
      shadow.visible = sprite.visible = false;
      this.air.addChild(shadow, sprite);
      this.birds.push({ sprite, shadow, from: spot(a), to: spot(b), high: any(95, 150), born: now + any(0, 900), life: (far / any(150, 175)) * 1000, beat: any(0, 10) });
    }
  }

  /** The nearest of the four directions on the map. */
  private heading({ from, to }: Bird): number {
    const dx = to[0] - from[0], dy = (to[1] - from[1]) * 2; // back from the screen to the map
    const x = dx + dy, y = dy - dx;
    return Math.abs(x) > Math.abs(y) ? (x > 0 ? 0 : 1) : y > 0 ? 2 : 3;
  }

  /** The stretches where animals may walk: not in front of the cottage and not at the gates. */
  private stretches(side: 0 | 1): [number, number][] {
    const { cottage, dim, cellY } = this.map;
    return side ? [[3, dim - 3]] : [[3, cottage.y - 2.6], [cottage.y + 2.6, cellY[cellY.length - 1] - 5]];
  }

  private move(a: Animal, now: number, seconds: number): void {
    const { sprite, kind } = a, gait = GAIT[kind];
    if (a.visible <= 0 && now > a.leavesAt) { // away; comes back somewhere else
      if (a.leavesAt > 0) { a.leavesAt = -now - any(4000, 14000); return; }
      if (now < -a.leavesAt) return;
      a.side = Math.random() < 0.5 ? 0 : 1;
      const [from, to] = pick(this.stretches(a.side));
      if (to - from < 2) return;
      Object.assign(a, { at: any(from, to), way: Math.random() < 0.5 ? 1 : -1, moving: true, scared: false, visible: 0.01, changeAt: now + gait.moves * 1000, leavesAt: now + any(14000, 30000) });
    }
    if (now > a.changeAt) {
      a.moving = !a.moving;
      a.changeAt = now + (a.moving ? gait.moves : gait.rests) * any(500, 1500);
      if (a.moving && Math.random() < 0.3) a.way = a.way === 1 ? -1 : 1;
    }
    // A hare lands before it sits.
    const landing = kind === HARE && !a.moving && a.walked % gait.stride > 0.08;
    if (a.moving || landing) {
      const step = gait.speed * (a.scared ? 2.6 : 1) * seconds;
      const next = a.at + a.way * step;
      if (this.stretches(a.side).some(([from, to]) => next >= from && next <= to)) { a.at = next; a.walked += step; } else a.way = a.way === 1 ? -1 : 1;
    }
    a.visible = Math.max(0, Math.min(1, a.visible + (now > a.leavesAt ? -1.6 : 1.6) * seconds));
    const x = a.side ? a.at : STRIP, y = a.side ? STRIP : a.at, frame = a.moving || landing ? Math.floor(((a.walked / gait.stride) % 1) * ANIMAL_FRAMES) : 0;
    sprite.visible = a.visible > 0;
    sprite.alpha = a.visible;
    sprite.position.set(screenX(x, y), screenY(x, y));
    sprite.zIndex = x + y;
    sprite.texture = this.art.animals[kind][a.side ? (a.way > 0 ? 0 : 1) : a.way > 0 ? 2 : 3][frame];
  }
}
