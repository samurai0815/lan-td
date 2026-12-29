// Pictures: figures and ground are rendered from 3D models (see tools/render), small things are drawn here.
import { Assets, Graphics, Rectangle, Texture, type Renderer, type WebGLRenderer } from 'pixi.js';
import { LEVEL_DAMAGE, TOWERS } from '../shared/data.ts';
import type { MapSize } from '../shared/map.ts';
import { drawShots, type Picture } from './shot-art.ts';
import { getStyle, picturePath } from './style.ts';
import { ANIMAL, ANIMAL_FRAMES, ANIMALS, CREEP_COLUMNS, CREEP_LOOKS, DEATH, DIRECTIONS, GATE, ICE, ICE_KINDS, METEOR, METEOR_FRAMES, RUNE_FRAMES, RUNE_STONE, SCALE, SPIKE, SPIKE_KINDS, TOWER, TOWER_FRAMES, WALK, type Frame } from './sheets.ts';

/** Height of a creep's centre above the ground. */
export const creepLift = (kind: number, element: number): number => (CREEP_LOOKS[kind][element].tall + CREEP_LOOKS[kind][element].low) / 2;

export interface Art {
  /** [kind][element][direction][frame] */
  walk: Texture[][][][];
  death: Texture[][][][];
  /** [kind][level][frame] */
  towers: Texture[][][];
  gates: { entrance: Texture[]; exit: Texture[] };
  /** Stone that floats around the vortex, one turn. */
  runeStone: Texture[];
  meteor: Texture[];
  ice: Texture[];
  spikes: Texture[];
  /** White dot with a soft edge, to be tinted. */
  glow: Texture;
  /** Like `glow`, but soft to the middle: for smoke and dust. */
  cloud: Texture;
  shard: Texture;
  /** A flash with four long rays. */
  star: Texture;
  /** Light that shines up from the ground and fades; it stands on its lower edge. */
  pillar: Texture;
  /** By kind, direction and frame. */
  animals: Texture[][][];
  /** Half a butterfly; its middle is on the left. */
  wing: Texture;
  /** Half a bat, the same way. */
  batWing: Texture;
  /** A small whirl of wind. */
  gust: Texture;
  /** What towers throw, and what is left of it on the ground. */
  shots: Record<Picture, Texture>;
  /** The ward of a creep: a ring on the ground with the radius WARD_RING, seen from above. */
  ward: Texture;
}
export const WARD_RING = 40;

const load = async (name: string): Promise<Texture> => {
  const path = picturePath(name), t = loaded.get(name) ?? await Assets.load<Texture>(path);
  if (loaded.has(name)) return t;
  t.source.autoGenerateMipmaps = true; // smooth when zoomed out
  loaded.set(name, t);
  if (picturePath(name) !== path) await repaint(name, t); // the player changed the style in the meantime
  return t;
};
/** Every picture in use. Both styles are cut the same way, so a change of style only replaces what is on them. */
const loaded = new Map<string, Texture>();
async function repaint(name: string, t: Texture): Promise<void> {
  const path = picturePath(name), response = await fetch(path);
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  const bitmap = await createImageBitmap(await response.blob(), { premultiplyAlpha: 'premultiply' });
  if (picturePath(name) !== path) { bitmap.close(); return; } // changed again
  const old = t.source.resource as ImageBitmap;
  t.source.resource = bitmap;
  t.source.update();
  old.close?.();
}
/** Paints everything in the chosen style, a few pictures at a time. */
export async function restyle(): Promise<void> {
  const style = getStyle(), all = [...loaded];
  // What fills the screen comes first
  all.sort(([a], [b]) => Number(b.startsWith('ground')) - Number(a.startsWith('ground')));
  await Promise.all(Array.from({ length: 4 }, async () => { for (let next = all.shift(); next && style === getStyle(); next = all.shift()) await repaint(...next); }));
}
/** Creeps that appear for the first time would hold up the game for a moment, so their pictures go to the graphics card in the lobby, one by one. */
export async function uploadCreeps(renderer: Renderer, art: Art): Promise<void> {
  for (const [first] of art.walk.flat(2)) {
    if (first.source.autoGarbageCollect === false) continue; // another direction of the same picture
    first.source.autoGarbageCollect = false; // otherwise it is thrown out after a minute without this creep
    (renderer as WebGLRenderer).texture.initSource(first.source);
    await new Promise((r) => setTimeout(r, 60));
  }
}
/** Large, so only the one in use is loaded. */
export const loadGround = (size: MapSize): Promise<Texture> => load(`ground-${size}`);

/** `count` frames of a picture, next to each other. `top` is the height of rows with another size above them. */
function cut(sheet: Texture, f: Frame, row: number, from: number, count: number, top = 0): Texture[] {
  return Array.from({ length: count }, (_, i) => new Texture({
    source: sheet.source,
    frame: new Rectangle((from + i) * f.width * SCALE, (top + row * f.height) * SCALE, f.width * SCALE, f.height * SCALE),
    orig: new Rectangle(0, 0, f.width, f.height),
    defaultAnchor: { x: f.anchorX / f.width, y: f.anchorY / f.height },
  }));
}

export async function createArt(renderer: Renderer): Promise<Art> {
  // Text in the game is drawn once, so its fonts must be there before.
  await Promise.all(['700 30px Cinzel', '800 15px "Alegreya Sans"'].map((font) => document.fonts.load(font)));
  const [entrance, exit, stone, meteor, ice, spikes, animals] = await Promise.all(['gate-in', 'gate-out', 'rune-stone', 'meteor', 'ice', 'spikes', 'animals'].map(load));
  const towers = await Promise.all(TOWERS.map((_, kind) => load(`tower-${kind}`)));
  const walk: Texture[][][][] = CREEP_LOOKS.map(() => []), death: Texture[][][][] = CREEP_LOOKS.map(() => []);
  await Promise.all(CREEP_LOOKS.flatMap((row, kind) => row.map(async (look, element) => {
    const sheet = await load(`creep-${kind}-${element}`);
    DIRECTIONS.forEach((_, d) => {
      const lines = (WALK + DEATH) / CREEP_COLUMNS, frames = Array.from({ length: lines }, (_, l) => cut(sheet, look, d * lines + l, 0, CREEP_COLUMNS)).flat();
      (walk[kind][element] ??= []).push(frames.slice(0, WALK));
      (death[kind][element] ??= []).push(frames.slice(WALK));
    });
  })));
  const draw = (paint: (g: Graphics) => void, frame: Rectangle): Texture => {
    const g = new Graphics();
    paint(g);
    return renderer.generateTexture({ target: g, frame, resolution: 3, antialias: true });
  };
  return {
    walk,
    death,
    towers: TOWERS.map((_, kind) => LEVEL_DAMAGE.map((_, level) => {
      const top = TOWER.slice(0, level).reduce((sum, f) => sum + f.height, 0);
      return cut(towers[kind], TOWER[level], 0, 0, TOWER_FRAMES, top);
    })),
    gates: { entrance: cut(entrance, GATE, 0, 0, 2), exit: cut(exit, GATE, 0, 0, 2) },
    runeStone: cut(stone, RUNE_STONE, 0, 0, RUNE_FRAMES),
    meteor: cut(meteor, METEOR, 0, 0, METEOR_FRAMES),
    ice: cut(ice, ICE, 0, 0, ICE_KINDS),
    spikes: cut(spikes, SPIKE, 0, 0, SPIKE_KINDS),
    animals: ANIMALS.map((_, kind) => DIRECTIONS.map((_, d) => cut(animals, ANIMAL, kind * DIRECTIONS.length + d, 0, ANIMAL_FRAMES))),
    wing: draw((g) => g.poly([0, 0, 3, -5, 7, -5, 7, -1, 4, 1, 6, 4, 3, 5, 0, 1]).fill(0xffffff).poly([3, -3, 6, -4, 5, -1]).fill({ color: 0x000000, alpha: 0.3 }), new Rectangle(0, -6, 8, 12)),
    batWing: draw((g) => g.poly([0, -2, 1, -4, 2, -2, 6, -5, 12, -3, 10, 0, 8, -1, 7, 2, 5, 0, 3, 2, 1, 3, 0, 4]).fill(0xffffff), new Rectangle(0, -6, 13, 12)),
    glow: draw((g) => {
      for (let r = 16; r > 0; r--) g.circle(0, 0, r).fill({ color: 0xffffff, alpha: 0.018 + 0.1 * (1 - r / 16) ** 2 });
      g.circle(0, 0, 4).fill(0xffffff);
    }, new Rectangle(-16, -16, 32, 32)),
    cloud: draw((g) => { for (let r = 16; r > 0; r--) g.circle(0, 0, r).fill({ color: 0xffffff, alpha: 0.075 }); }, new Rectangle(-16, -16, 32, 32)),
    gust: draw((g) => {
      for (const [width, alpha] of [[7, 0.22], [2.6, 1]]) {
        for (let arm = 0; arm < 3; arm++) {
          const points: number[] = [];
          for (let i = 0; i <= 12; i++) { const a = (arm / 3) * Math.PI * 2 + i * 0.17, r = 3 + i * 1.15; points.push(Math.cos(a) * r, Math.sin(a) * r * 0.8); }
          g.poly(points, false).stroke({ width, color: 0xffffff, alpha, cap: 'round', join: 'round' });
        }
      }
    }, new Rectangle(-22, -20, 44, 40)),
    shots: drawShots(draw),
    shard: draw((g) => g.poly([0, -4, 3, 0, 0, 4, -3, 0]).fill(0xffffff), new Rectangle(-4, -5, 8, 10)),
    star: draw((g) => {
      for (const [long, wide, alpha] of [[31, 5, 0.25], [28, 3, 0.45], [24, 1.6, 1]]) {
        for (const [x, y] of [[long, 0], [0, long], [long * 0.36, long * 0.36], [-long * 0.36, long * 0.36]]) {
          const k = wide / Math.hypot(x, y);
          g.poly([x, y, -y * k, x * k, -x, -y, y * k, -x * k]).fill({ color: 0xffffff, alpha });
        }
      }
      g.circle(0, 0, 5).fill({ color: 0xffffff, alpha: 0.6 });
    }, new Rectangle(-32, -32, 64, 64)),
    pillar: draw((g) => {
      for (let i = 0; i < 40; i++) for (let wide = 22; wide > 2; wide -= 1.5) g.rect(-wide / 2, -i * 4 - 4, wide, 4).fill({ color: 0xffffff, alpha: 0.075 * (1 - i / 40) ** 1.5 });
    }, new Rectangle(-12, -160, 24, 160)),
    ward: draw((g) => {
      const R = WARD_RING;
      g.circle(0, 0, R).fill({ color: 0x6a22ff, alpha: 0.3 });
      for (let i = 1; i <= 9; i++) g.circle(0, 0, R).stroke({ width: i * 3, color: 0x8a2cff, alpha: 0.17 });
      g.circle(0, 0, R).stroke({ width: 4.5, color: 0xb060ff });
      // Three brighter arms that grow thicker, so that one sees it turn like the portal
      for (let arm = 0; arm < 3; arm++) {
        const to = (arm / 3) * Math.PI * 2 + 1.5;
        for (let i = 0; i < 10; i++) {
          const from = to - 1.5 + i * 0.13;
          g.moveTo(Math.cos(from) * R, Math.sin(from) * R).arc(0, 0, R, from, to).stroke({ width: 1.5 + i * 0.5, color: 0xf4e4ff, alpha: 0.28, cap: 'round' });
        }
      }
    }, new Rectangle(-WARD_RING - 16, -WARD_RING - 16, 2 * WARD_RING + 32, 2 * WARD_RING + 32)),
  };
}
