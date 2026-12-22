// Pictures: rendered from 3D models (see tools/render) or drawn in code once and kept as textures.
import { Assets, Graphics, Rectangle, Texture, type Renderer } from 'pixi.js';
import { AIR, CREEPS, DARK, EARTH, ELEMENTS, FIRE, GHOUL, GOLEM, IMP, KNIGHT, LEVEL_DAMAGE, LIGHT, SHAMAN, TOWERS, WATER, WOLF } from '../shared/data.ts';
import { CREEP, DIRECTIONS, GATE, SCALE, TOWER } from './sheets.ts';
import { shade, UNIT } from './view.ts';

/** All upright sprites use the same frame; its anchor is the point where they touch the ground. */
const FRAME = new Rectangle(-36, -76, 72, 98);
export const ANCHOR_Y = 76 / 98;

/** Height of a creep's centre above the ground. */
export const creepLift = (kind: number): number => CREEPS[kind].radius * UNIT + 4;
/** Height of the tower's crown; low enough that a tower never hides the track behind it. */
export const crownHeight = (level: number): number => 24 + level * 7;

export interface Art {
  /** [kind][element][0 = free, 1 = still warded] */
  creeps: Texture[][][];
  /** [kind][level] */
  towers: Texture[][];
  trees: Texture[];
  rocks: Texture[];
  crystals: Texture[];
  gates: { entrance: Texture; exit: Texture };
  /** White dot with a soft edge, to be tinted. */
  glow: Texture;
  shard: Texture;
  /** Ward around a rendered creep. */
  bubble: Texture;
  rendered: Rendered;
}

/** Pictures rendered from 3D models. Kinds that are missing here still use the drawn ones. */
export interface Rendered {
  /** [kind][element][direction][frame] */
  walk: (Texture[][][] | undefined)[];
  death: (Texture[][][] | undefined)[];
  /** [kind][level][frame] */
  towers: (Texture[][] | undefined)[];
  /** By map size. */
  ground: Record<number, Texture | undefined>;
  gates: { entrance: Texture; exit: Texture };
}

async function loadRendered(): Promise<Rendered> {
  const load = (name: string) => Assets.load<Texture>(`/assets/${name}.webp`);
  const cut = (sheet: Texture, frame: { width: number; height: number }, row: number, from: number, count: number) =>
    Array.from({ length: count }, (_, i) => new Texture({
      source: sheet.source,
      frame: new Rectangle((from + i) * frame.width * SCALE, row * frame.height * SCALE, frame.width * SCALE, frame.height * SCALE),
      orig: new Rectangle(0, 0, frame.width, frame.height),
    }));
  const [ground, entrance, exit, fire, ...ghouls] = await Promise.all([
    load('ground-4'), load('gate-in'), load('gate-out'), load(`tower-${FIRE}`), ...ELEMENTS.map((_, e) => load(`creep-${GHOUL}-${e}`)),
  ]);
  for (const t of [ground, fire, ...ghouls]) t.source.autoGenerateMipmaps = true; // smooth when zoomed out
  return {
    walk: [ghouls.map((s) => DIRECTIONS.map((_, d) => cut(s, CREEP, d, 0, CREEP.walk)))],
    death: [ghouls.map((s) => DIRECTIONS.map((_, d) => cut(s, CREEP, d, CREEP.walk, CREEP.death)))],
    towers: [LEVEL_DAMAGE.map((_, level) => cut(fire, TOWER, level, 0, TOWER.frames))],
    ground: { 4: ground },
    gates: { entrance: cut(entrance, GATE, 0, 0, 1)[0], exit: cut(exit, GATE, 0, 0, 1)[0] },
  };
}

export async function createArt(renderer: Renderer): Promise<Art> {
  const rendered = await loadRendered();
  const bake = (draw: (g: Graphics) => void, frame = FRAME): Texture => {
    const g = new Graphics();
    draw(g);
    return renderer.generateTexture({ target: g, frame, resolution: 3, antialias: true });
  };
  return {
    creeps: CREEPS.map((_, kind) => ELEMENTS.map((e) => [false, true].map((ward) => bake((g) => drawCreep(g, kind, e.color, ward))))),
    towers: TOWERS.map((_, kind) => LEVEL_DAMAGE.map((_, level) => bake((g) => drawTower(g, kind, level)))),
    trees: [0, 1, 2].map((n) => bake((g) => drawTree(g, n))),
    rocks: [0, 1, 2].map((n) => bake((g) => drawRock(g, n))),
    crystals: [0, 1].map((n) => bake((g) => drawCrystals(g, n))),
    gates: { entrance: bake((g) => drawGate(g, 0xd06a3a)), exit: bake((g) => drawGate(g, 0x6f9cff)) },
    glow: bake((g) => {
      for (let r = 16; r > 0; r--) g.circle(0, 0, r).fill({ color: 0xffffff, alpha: 0.018 + 0.1 * (1 - r / 16) ** 2 });
      g.circle(0, 0, 4).fill(0xffffff);
    }, new Rectangle(-16, -16, 32, 32)),
    shard: bake((g) => g.poly([0, -4, 3, 0, 0, 4, -3, 0]).fill(0xffffff), new Rectangle(-4, -5, 8, 10)),
    bubble: bake((g) => {
      for (let i = 0; i < 9; i++) g.ellipse(0, 0, 19 - i, 24 - i).stroke({ width: 1.5, color: 0xa98cff, alpha: 0.3 * (1 - i / 9) ** 2 });
      g.ellipse(0, 18, 15, 6).stroke({ width: 1.5, color: 0xd9ccff, alpha: 0.7 }); // rune ring on the ground
      g.moveTo(-14, -14).quadraticCurveTo(-9, -22, 0, -23).stroke({ width: 1.8, color: 0xffffff, alpha: 0.5, cap: 'round' });
    }, new Rectangle(-22, -28, 44, 56)),
    rendered,
  };
}

const INK = 0x14121a;

function drawCreep(g: Graphics, kind: number, color: number, ward: boolean): void {
  const r = CREEPS[kind].radius * UNIT, y = -creepLift(kind);
  const dark = shade(color, -0.45), light = shade(color, 0.35), line = { width: 1.5, color: INK };
  const eyes = (x: number, ey: number, gap: number, size: number, c = 0xfff3b0) =>
    g.circle(x - gap, ey, size).circle(x + gap, ey, size).fill(c);
  g.ellipse(0, 0, r * 1.15, r * 0.55).fill({ color: 0, alpha: 0.45 });

  // Everyone faces right; the client mirrors the sprite when it walks left.
  switch (kind) {
    case WOLF:
      g.poly([-r * 1.5, y - r * 0.7, -r * 0.9, y - r * 0.1, -r * 1.1, y + r * 0.3]).fill(dark).stroke(line);
      for (const x of [-0.8, -0.45, 0.35, 0.7]) g.rect(x * r - 1.5, y + r * 0.3, 3, r * 0.85).fill(dark);
      g.ellipse(-r * 0.1, y, r * 1.1, r * 0.6).fill(color).stroke(line);
      g.poly([r * 0.5, y - r * 0.6, r * 0.6, y - r * 1.35, r * 0.95, y - r * 0.85, r * 1.2, y - r * 1.25, r * 1.35, y - r * 0.6, r * 1.85, y - r * 0.2, r * 1.2, y + r * 0.1, r * 0.6, y]).fill(light).stroke(line);
      g.circle(r * 1.15, y - r * 0.5, 1.5).fill(0xff3b30);
      break;
    case IMP:
      g.poly([-r * 0.3, y, -r * 1.9, y - r * 1.2, -r * 1.3, y + r * 0.2]).poly([r * 0.3, y, r * 1.9, y - r * 1.2, r * 1.3, y + r * 0.2]).fill(dark).stroke(line);
      g.poly([-r * 0.7, y - r * 0.6, -r * 0.8, y - r * 1.6, -r * 0.1, y - r * 0.9]).poly([r * 0.7, y - r * 0.6, r * 0.8, y - r * 1.6, r * 0.1, y - r * 0.9]).fill(light).stroke(line);
      g.circle(0, y, r).fill(color).stroke(line);
      eyes(r * 0.15, y - r * 0.1, r * 0.4, 1.4);
      break;
    case KNIGHT:
      g.rect(-r * 0.55, y + r * 0.5, r * 0.4, r * 0.8).rect(r * 0.15, y + r * 0.5, r * 0.4, r * 0.8).fill(0x4b5160);
      g.roundRect(-r * 0.75, y - r * 0.4, r * 1.5, r * 1.2, 3).fill(0x9aa3b3).stroke(line);
      g.roundRect(-r * 0.55, y - r * 1.25, r * 1.1, r * 0.95, 4).fill(0xc9d1dc).stroke(line);
      g.rect(-r * 0.35, y - r * 0.9, r * 0.9, 2.5).fill(INK);
      g.poly([-r * 0.1, y - r * 1.25, -r * 0.7, y - r * 1.9, r * 0.25, y - r * 1.6]).fill(color).stroke(line);
      g.poly([r * 0.15, y - r * 0.3, r * 1.25, y - r * 0.3, r * 1.25, y + r * 0.35, r * 0.7, y + r * 0.95, r * 0.15, y + r * 0.35]).fill(color).stroke({ width: 2, color: 0xe6ebf2 });
      break;
    case SHAMAN:
      g.moveTo(r * 1.05, y + r * 1.2).lineTo(r * 1.05, y - r * 1.4).stroke({ width: 2.5, color: 0x6b4a2c });
      g.circle(r * 1.05, y - r * 1.55, 6).fill({ color: 0x7dffa0, alpha: 0.35 }).circle(r * 1.05, y - r * 1.55, 3).fill(0xc8ffd6);
      g.poly([0, y - r * 1.5, r * 0.75, y - r * 0.2, r * 0.95, y + r * 1.25, -r * 0.95, y + r * 1.25, -r * 0.75, y - r * 0.2]).fill(color).stroke(line);
      g.ellipse(r * 0.08, y - r * 0.45, r * 0.45, r * 0.5).fill(INK);
      eyes(r * 0.15, y - r * 0.45, r * 0.2, 1.4, 0x7dffa0);
      g.moveTo(-r * 0.55, y + r * 0.75).lineTo(r * 0.6, y + r * 0.75).stroke({ width: 2, color: light });
      break;
    case GOLEM:
      g.roundRect(-r * 0.65, y + r * 0.35, r * 0.5, r * 0.75, 3).roundRect(r * 0.15, y + r * 0.35, r * 0.5, r * 0.75, 3).fill(dark).stroke(line);
      g.poly([-r * 0.9, y - r * 0.8, r * 0.9, y - r * 0.8, r * 0.7, y + r * 0.5, -r * 0.7, y + r * 0.5]).fill(color).stroke({ width: 2, color: INK });
      g.roundRect(-r * 1.35, y - r * 0.85, r * 0.6, r * 1.35, 5).roundRect(r * 0.75, y - r * 0.85, r * 0.6, r * 1.35, 5).fill(shade(color, -0.2)).stroke({ width: 2, color: INK });
      g.roundRect(-r * 0.4, y - r * 1.25, r * 0.85, r * 0.65, 4).fill(light).stroke({ width: 2, color: INK });
      eyes(r * 0.08, y - r * 0.95, r * 0.2, 2.2, 0xff5030);
      g.moveTo(-r * 0.4, y - r * 0.5).lineTo(-r * 0.1, y - r * 0.1).lineTo(-r * 0.3, y + r * 0.3).moveTo(r * 0.4, y - r * 0.6).lineTo(r * 0.2, y).stroke({ width: 2, color: 0xffe0a0, alpha: 0.8 });
      break;
    default:
      g.rect(-r * 0.5, y + r * 0.6, r * 0.35, r * 0.6).rect(r * 0.15, y + r * 0.6, r * 0.35, r * 0.6).fill(dark);
      g.ellipse(-r * 0.85, y + r * 0.35, r * 0.25, r * 0.6).ellipse(r * 0.9, y + r * 0.25, r * 0.25, r * 0.6).fill(dark).stroke(line);
      g.ellipse(0, y + r * 0.2, r * 0.8, r * 0.85).fill(color).stroke(line);
      g.circle(r * 0.15, y - r * 0.65, r * 0.6).fill(light).stroke(line);
      eyes(r * 0.3, y - r * 0.7, r * 0.22, 1.6, 0xd02020);
      g.moveTo(0, y - r * 0.35).lineTo(r * 0.55, y - r * 0.4).stroke({ width: 1.5, color: INK });
  }
  if (ward) {
    g.ellipse(0, y - 1, r * 1.35 + 4, r * 1.35 + 5).fill({ color: 0xcdb8ff, alpha: 0.2 }).stroke({ width: 1.5, color: 0xdccfff, alpha: 0.85 });
    g.ellipse(-r * 0.55, y - r * 0.8, r * 0.35, r * 0.2).fill({ color: 0xffffff, alpha: 0.5 });
  }
}

/** A box on a diamond with half width w, from height `from` to `to`; `wTop` makes it taper. */
function block(g: Graphics, w: number, from: number, to: number, color: number, wTop = w): void {
  const h = w / 2, hTop = wTop / 2;
  g.poly([-w, -from, 0, h - from, 0, hTop - to, -wTop, -to]).fill(shade(color, -0.3));
  g.poly([w, -from, 0, h - from, 0, hTop - to, wTop, -to]).fill(shade(color, -0.55));
  g.poly([-wTop, -to, 0, -hTop - to, wTop, -to, 0, hTop - to]).fill(color);
}

/** The first element gives the crown its shape and colour, the second one colours the column. */
function drawTower(g: Graphics, kind: number, level: number): void {
  const { elements, aura } = TOWERS[kind], [first, second = first] = elements;
  const a = ELEMENTS[first].color, b = ELEMENTS[second].color, stone = 0x6a7183;
  const top = 12 + level * 7, y = -crownHeight(level), s = 1 + level * 0.18;
  g.ellipse(0, 4, 29, 14).fill({ color: 0, alpha: 0.35 });
  block(g, 25, 0, 4, shade(stone, -0.25));
  block(g, 20, 4, 7, stone);
  if (level === 2) for (const [x, z] of [[-20, 0], [20, 0], [0, 10], [0, -10]]) {
    g.poly([x - 3, z - 4, x, z - 14, x + 3, z - 4]).fill(shade(b, 0.2));
  }
  block(g, 13, 7, top, shade(b, -0.2), 10);
  if (level > 0) block(g, 12.5, top - 3, top - 1, 0xd9b45a);
  g.circle(0, y, 13 * s).fill({ color: a, alpha: 0.14 + level * 0.06 });

  if (aura) {
    g.ellipse(0, y, 13 * s, 6 * s).stroke({ width: 3, color: a });
    g.ellipse(0, y - 5, 9 * s, 4 * s).stroke({ width: 1.5, color: b });
    g.circle(0, y - 1, 4 * s).fill(shade(b, 0.4));
    return;
  }
  const left = shade(a, 0.3), right = shade(a, -0.25);
  switch (first) {
    case FIRE:
      g.poly([-8 * s, y + 6, 8 * s, y + 6, 5 * s, y + 11, -5 * s, y + 11]).fill(0x3b2d2a);
      g.poly([-7 * s, y + 6, -5 * s, y - 3 * s, -2 * s, y, 1 * s, y - 11 * s, 4 * s, y - 2 * s, 7 * s, y - 5 * s, 7 * s, y + 6]).fill(a);
      g.poly([-4 * s, y + 6, -1 * s, y - 4 * s, 2 * s, y + 1, 4 * s, y + 6]).fill(0xffe27a);
      break;
    case WATER:
      g.poly([0, y - 10 * s, 6 * s, y + 1, 4 * s, y + 6, 0, y + 8, -4 * s, y + 6, -6 * s, y + 1]).fill(a);
      g.ellipse(-2 * s, y + 1, 1.6 * s, 3 * s).fill({ color: 0xffffff, alpha: 0.7 });
      break;
    case EARTH:
      g.poly([-7 * s, y + 7, -8 * s, y - 2, -3 * s, y - 9 * s, 0, y + 10]).fill(left);
      g.poly([-3 * s, y - 9 * s, 5 * s, y - 7 * s, 8 * s, y + 5, 0, y + 10]).fill(right);
      break;
    case AIR:
      g.poly([0, y - 13 * s, 3 * s, y + 9, -3 * s, y + 9]).fill(left);
      g.ellipse(0, y - 1, 10 * s, 3.5 * s).stroke({ width: 2, color: a });
      g.ellipse(0, y - 6 * s, 6 * s, 2 * s).stroke({ width: 1.5, color: a, alpha: 0.8 });
      break;
    case LIGHT:
      g.poly([0, y - 12 * s, -6 * s, y - 1, 0, y + 8]).fill(shade(a, 0.5));
      g.poly([0, y - 12 * s, 6 * s, y - 1, 0, y + 8]).fill(a);
      for (const x of [-1, 1]) g.moveTo(x * 9 * s, y - 2).lineTo(x * 12 * s, y - 2).stroke({ width: 1.5, color: a });
      break;
    case DARK:
      g.poly([-8 * s, y - 9 * s, -3 * s, y + 3, -5 * s, y + 9]).poly([8 * s, y - 9 * s, 3 * s, y + 3, 5 * s, y + 9]).fill(0x3a2a55);
      g.circle(0, y - 1, 5 * s).fill(a).circle(0, y - 1, 2.4 * s).fill(0x1b1026);
  }
}

function drawTree(g: Graphics, n: number): void {
  const h = 34 + n * 8, green = [0x2f5d43, 0x2a5148, 0x3b6640][n];
  g.ellipse(0, 1, 13, 6).fill({ color: 0, alpha: 0.35 });
  g.rect(-2, -9, 4, 10).fill(0x4a3626);
  for (let i = 0; i < 3; i++) {
    const w = 14 - i * 3.5, y = -7 - i * (h / 4), t = y - h / 2.4;
    g.poly([-w, y, 0, y + 4, 0, t]).fill(shade(green, 0.08 * i));
    g.poly([w, y, 0, y + 4, 0, t]).fill(shade(green, -0.3 + 0.08 * i));
  }
}

function drawRock(g: Graphics, n: number): void {
  const s = 0.8 + n * 0.25;
  g.ellipse(0, 1, 13 * s, 6 * s).fill({ color: 0, alpha: 0.3 });
  g.poly([-12 * s, 0, -8 * s, -9 * s, 1 * s, -12 * s, 2 * s, 4 * s]).fill(0x6d7480);
  g.poly([1 * s, -12 * s, 10 * s, -6 * s, 12 * s, 0, 2 * s, 4 * s]).fill(0x454b57);
}

function drawCrystals(g: Graphics, n: number): void {
  const color = [0x8f6bff, 0x5f8bff][n];
  g.ellipse(0, 0, 18, 9).fill({ color, alpha: 0.18 });
  for (const [x, w, h] of [[-8, 4, 16], [7, 4, 20], [0, 5.5, 32]]) {
    g.poly([x - w, 0, x - w, -h * 0.7, x, -h, x, 3]).fill(shade(color, 0.25));
    g.poly([x + w, 0, x + w, -h * 0.7, x, -h, x, 3]).fill(shade(color, -0.35));
  }
}

function drawGate(g: Graphics, light: number): void {
  g.ellipse(0, -14, 17, 26).fill({ color: light, alpha: 0.28 });
  for (const x of [-20, 20]) {
    g.rect(x - 5, -38, 10, 42).fill(0x565d6c).rect(x + (x < 0 ? 1 : -5), -38, 4, 42).fill(0x3d4350);
    g.poly([x - 7, -38, x, -50, x + 7, -38]).fill(0x7a8294);
    g.circle(x, -30, 3).fill(light);
  }
  g.poly([-22, -38, -12, -50, 12, -50, 22, -38, 12, -40, -12, -40]).fill(0x6a7183);
}
