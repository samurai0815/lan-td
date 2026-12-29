// Small pictures for shots and hits. All of them are in one texture, so that the graphics card draws them in one go.
// They are white or grey and get their colour later, except `lava`, which glows by itself.
import { Graphics, Rectangle, Texture } from 'pixi.js';

/** Each is a square with this side, and its middle is the middle of the thing. */
const CELL = 64;
const TURN = Math.PI * 2;

/** An uneven lump. */
const lump = (r: number, uneven: number, flat = 1): number[] =>
  Array.from({ length: 11 }, (_, i) => { const a = (i / 11) * TURN, k = r * (1 + uneven * Math.sin(i * 2.4) + uneven * 0.6 * Math.sin(i * 5.1 + 1)); return [Math.cos(a) * k, Math.sin(a) * k * flat]; }).flat();
/** A line from the middle outwards that changes its direction a few times. */
function jagged(g: Graphics, a: number, from: number, to: number, bend: number, width: number, color: number, alpha = 1): void {
  g.moveTo(Math.cos(a) * from, Math.sin(a) * from);
  for (let i = 1; i <= 4; i++) { const r = from + ((to - from) * i) / 4, b = a + (i === 4 ? 0 : (i % 2 ? bend : -bend)); g.lineTo(Math.cos(b) * r, Math.sin(b) * r); }
  g.stroke({ width, color, alpha, join: 'round', cap: 'round' });
}

const PAINT = {
  rock(g: Graphics) {
    g.poly(lump(22, 0.1)).fill(0x585858);
    g.poly([-19, -6, -8, -20, 9, -19, 15, -8, 2, 4, -14, 6]).fill(0xb4b4b4);
    g.poly([-8, -20, 9, -19, 3, -9, -11, -8]).fill(0xffffff);
    g.poly([2, 4, 15, -8, 20, 5, 9, 17]).fill(0x868686);
  },
  lava(g: Graphics) {
    for (let r = 28; r > 20; r -= 2) g.circle(0, 0, r).fill({ color: 0xff5a10, alpha: 0.16 });
    g.poly(lump(21, 0.09)).fill(0x3a1c18);
    g.poly([-16, -8, -6, -18, 9, -17, 4, -6, -10, -2]).fill(0x5c302a);
    for (const [width, color] of [[6, 0xff5a10], [2.6, 0xffd870]]) {
      g.moveTo(-18, 4).lineTo(-7, 0).lineTo(1, 7).lineTo(12, 3).lineTo(19, 8).moveTo(1, 7).lineTo(-3, 19).moveTo(-7, 0).lineTo(-3, -11).lineTo(6, -18).moveTo(12, 3).lineTo(14, -9).stroke({ width, color, join: 'round', cap: 'round' });
    }
  },
  /** A sickle that flies to the right. */
  blade(g: Graphics) {
    for (const [thick, alpha] of [[21, 0.2], [14, 0.35], [7, 1]]) {
      const outer: number[] = [], inner: number[] = [];
      for (let i = 0; i <= 16; i++) { const f = i / 8 - 1, x = 26 * Math.cos(f * 1.35) - 6, y = 29 * Math.sin(f * 1.35); outer.push(x, y); inner.unshift(x - thick * (1 - f * f), y); }
      g.poly([...outer, ...inner]).fill({ color: 0xffffff, alpha });
    }
  },
  /** A snow crystal. */
  flake(g: Graphics) {
    for (const [width, alpha] of [[8, 0.2], [3, 1]]) {
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TURN, at = (r: number, b = a): [number, number] => [Math.cos(b) * r, Math.sin(b) * r];
        g.moveTo(0, 0).lineTo(...at(27));
        for (const side of [-1, 1]) for (const r of [11, 18]) { const [x, y] = at(r), [dx, dy] = at(8, a + side * 0.9); g.moveTo(x, y).lineTo(x + dx, y + dy); }
      }
      g.stroke({ width, color: 0xffffff, alpha, cap: 'round' });
    }
  },
  /** A tombstone; it stands on y = 26. */
  slab(g: Graphics) {
    const stone = (x: number, color: number) => g.moveTo(x - 14, 26).lineTo(x - 14, -12).quadraticCurveTo(x - 14, -28, x, -28).quadraticCurveTo(x + 14, -28, x + 14, -12).lineTo(x + 14, 26).closePath().fill(color);
    stone(4, 0x5e5e6e);
    stone(-2, 0xf0f0f8);
    g.moveTo(-12, 24).lineTo(-12, -11).quadraticCurveTo(-12, -25, -2, -25).quadraticCurveTo(9, -25, 9, -11).lineTo(9, 24).closePath().fill(0xb8b8c8);
    g.moveTo(-7, -10).lineTo(5, -10).moveTo(-7, -3).lineTo(5, -3).moveTo(-7, 4).lineTo(1, 4).stroke({ width: 2.4, color: 0x50505e });
    g.moveTo(9, 6).lineTo(3, 11).lineTo(5, 17).lineTo(-1, 24).stroke({ width: 1.8, color: 0x50505e });
  },
  /** Something wet in the air. */
  glob(g: Graphics) {
    g.poly(lump(20, 0.13)).fill(0x8a8a8a).poly(lump(15, 0.12).map((v) => v - 2)).fill(0xc4c4c4).ellipse(-7, -8, 5, 3.4).fill(0xffffff);
    for (const [x, y, r] of [[-25, 8, 4.5], [-20, 19, 3], [22, -15, 3.4]]) g.circle(x, y, r).fill(0x8a8a8a);
  },
  /** Something wet that has hit the ground. */
  splat(g: Graphics) {
    const arms = [25, 21, 27, 23, 20, 26, 22];
    for (const [k, color] of [[1, 0xa0a0a0], [0.78, 0xffffff]]) {
      g.circle(0, 0, 18 * k).fill(color);
      arms.forEach((long, i) => { const a = (i / arms.length) * TURN + 0.2 * Math.sin(i * 7), r = (4.4 + (i % 3) * 1.1) * k; g.moveTo(0, 0).lineTo(Math.cos(a) * long * k, Math.sin(a) * long * k).stroke({ width: r * 2, color, cap: 'round' }).circle(Math.cos(a) * long * k, Math.sin(a) * long * k, r).fill(color); });
    }
  },
  /** Water that turns, and is drawn to the middle. */
  whirl(g: Graphics) {
    for (let r = 30; r > 12; r -= 3) g.circle(0, 0, r).fill({ color: 0xffffff, alpha: 0.1 });
    for (let arm = 0; arm < 4; arm++) {
      for (let i = 0; i < 14; i++) {
        const at = (j: number): [number, number] => { const a = (arm / 4) * TURN + j * 0.19, r = 3 + j * 1.85; return [Math.cos(a) * r, Math.sin(a) * r]; };
        g.moveTo(...at(i)).lineTo(...at(i + 1.15)).stroke({ width: 1.5 + 4.5 * Math.sin((i / 14) * Math.PI), color: 0xffffff, alpha: 0.9 - i * 0.05, cap: 'round' });
      }
    }
  },
  /** Cracks in the ground. */
  crack(g: Graphics) {
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TURN + 0.3 * Math.sin(i * 3), long = 21 + 9 * Math.sin(i * 5 + 1); jagged(g, a, 0, long * 0.65, 0.22, 5, 0xffffff); jagged(g, a, long * 0.5, long, 0.12, 2.2, 0xffffff); }
  },
  /** A wave of heat or pressure. */
  wave(g: Graphics) { for (const [width, alpha] of [[15, 0.14], [10, 0.22], [5, 0.4], [2, 1]]) g.circle(0, 0, 23).stroke({ width, color: 0xffffff, alpha }); },
  /** The mark of a curse: a star with seven points. */
  sigil(g: Graphics) {
    const points = Array.from({ length: 7 }, (_, i) => { const a = ((i * 3) / 7) * TURN - TURN / 4; return [Math.cos(a) * 22, Math.sin(a) * 22]; }).flat();
    for (const [width, alpha] of [[5, 0.22], [1.8, 1]]) g.circle(0, 0, 28).circle(0, 0, 23).stroke({ width, color: 0xffffff, alpha }).poly(points).stroke({ width, color: 0xffffff, alpha });
  },
  disc(g: Graphics) { g.circle(0, 0, 20).fill(0xffffff); },
  /** What one sees of the sun behind the moon. It fits around `disc`. */
  corona(g: Graphics) {
    for (const [width, alpha] of [[13, 0.18], [8, 0.3], [3.5, 1]]) g.circle(0, 0, 20).stroke({ width, color: 0xffffff, alpha });
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * TURN, long = 25 + (i % 2 ? 1 : 6), w = 0.13;
      g.poly([Math.cos(a - w) * 20, Math.sin(a - w) * 20, Math.cos(a) * long, Math.sin(a) * long, Math.cos(a + w) * 20, Math.sin(a + w) * 20]).fill({ color: 0xffffff, alpha: 0.75 });
    }
  },
  bubble(g: Graphics) { g.circle(0, 0, 20).fill({ color: 0xffffff, alpha: 0.28 }).stroke({ width: 4, color: 0xffffff }).circle(-7, -8, 4.5).fill(0xffffff); },
  /** Smoke, steam and dust: lit from above. */
  puff(g: Graphics) {
    for (const [dy, color] of [[3, 0xa8a8a8], [-2, 0xffffff]]) {
      for (const [x, y, r] of [[0, 0, 17], [-12, 5, 12], [12, 4, 13], [-6, -9, 12], [8, -9, 11]]) for (let i = 4; i > 0; i--) g.circle(x, y + dy, r * (0.55 + i * 0.12)).fill({ color, alpha: 0.2 });
    }
  },
  /** A tongue of fire that flies to the right. */
  comet(g: Graphics) {
    for (const [k, alpha] of [[1, 0.3], [0.75, 0.45], [0.45, 1]]) g.moveTo(17 - 48 * k, 0).quadraticCurveTo(0, -13 * k, 15, -11 * k).quadraticCurveTo(17 + 13 * k, 0, 15, 11 * k).quadraticCurveTo(0, 13 * k, 17 - 48 * k, 0).fill({ color: 0xffffff, alpha });
  },
  /** A small tornado; it stands on y = 30. */
  funnel(g: Graphics) {
    for (let i = 0; i < 12; i++) {
      const f = i / 11, x = 4 * Math.sin(f * 5), y = 28 - f * 54, wide = 4 + 21 * f ** 1.3;
      g.ellipse(x, y, wide, 3 + 3 * f).fill({ color: i % 2 ? 0xffffff : 0xb0b0b0, alpha: 0.62 });
      g.moveTo(x - wide, y).quadraticCurveTo(x, y + 9 * f + 3, x + wide, y - 1).stroke({ width: 1.8, color: 0x808080, alpha: 0.5 });
    }
  },
  /** A wave that breaks to the right; it stands on y = 28. */
  surf(g: Graphics) {
    g.moveTo(-31, 28).quadraticCurveTo(-20, 18, -14, -2).quadraticCurveTo(-7, -28, 12, -27).quadraticCurveTo(27, -25, 28, -9).quadraticCurveTo(20, -18, 11, -13).quadraticCurveTo(2, -7, 8, 9).quadraticCurveTo(13, 22, 31, 28).closePath().fill(0xb0b0b0);
    g.moveTo(-20, 26).quadraticCurveTo(-9, 12, -6, -4).quadraticCurveTo(-2, -20, 12, -20).quadraticCurveTo(-1, -10, 1, 5).quadraticCurveTo(3, 18, 12, 26).closePath().fill(0x808080);
    for (const [x, y, r] of [[-9, -17, 3.4], [-2, -24, 4.4], [7, -27, 5], [16, -26, 5], [24, -20, 4.6], [28, -11, 3.8], [22, -9, 2.4], [27, -2, 2], [-24, 25, 4], [-12, 27, 4.4], [2, 27, 4.6], [16, 26, 4.2], [26, 27, 3.4]]) g.circle(x, y, r).fill(0xffffff);
  },
  /** Electricity that crawls over something. */
  arcs(g: Graphics) {
    for (const [width, alpha] of [[3.6, 0.3], [1.3, 1]]) {
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * TURN + 0.4 * Math.sin(i * 4);
        [0, 0.25, -0.2, 0.35, 0.1, 0.5].forEach((bend, j) => { const b = a + bend * (i % 2 ? 1 : -1.3), r = 7 + j * 4.4; if (j) g.lineTo(Math.cos(b) * r, Math.sin(b) * r); else g.moveTo(Math.cos(b) * r, Math.sin(b) * r); });
      }
      g.stroke({ width, color: 0xffffff, alpha, join: 'round', cap: 'round' });
    }
  },
};
export type Picture = keyof typeof PAINT;

export function drawShots(draw: (paint: (g: Graphics) => void, frame: Rectangle) => Texture): Record<Picture, Texture> {
  const names = Object.keys(PAINT) as Picture[], cell = (i: number) => new Rectangle(i * CELL, 0, CELL, CELL);
  const all = draw((g) => names.forEach((name, i) => { g.resetTransform().translateTransform((i + 0.5) * CELL, CELL / 2); PAINT[name](g); }), new Rectangle(0, 0, names.length * CELL, CELL));
  return Object.fromEntries(names.map((name, i) => [name, new Texture({ source: all.source, frame: cell(i) })])) as Record<Picture, Texture>;
}
