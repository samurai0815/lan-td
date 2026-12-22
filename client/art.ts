// Pictures: figures and ground are rendered from 3D models (see tools/render), small things are drawn here.
import { Assets, Graphics, Rectangle, Texture, type Renderer } from 'pixi.js';
import { ELEMENTS, LEVEL_DAMAGE, TOWERS } from '../shared/data.ts';
import type { MapSize } from '../shared/map.ts';
import { CREEP_LOOKS, DEATH, DIRECTIONS, GATE, ICE, ICE_KINDS, METEOR, METEOR_FRAMES, RUNE_FRAMES, RUNE_STONE, SCALE, SPIKE, SPIKE_KINDS, TOWER, TOWER_FRAMES, WALK, type Frame } from './sheets.ts';

/** Height of a creep's centre above the ground. */
export const creepLift = (kind: number): number => CREEP_LOOKS[kind].tall / 2;
/** Height of the tower's crown, where shots start. */
export const crownHeight = (level: number): number => 34 + level * 10;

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
  /** Ward around a creep, BUBBLE_TALL high. */
  bubble: Texture;
}
export const BUBBLE_TALL = 48;

const load = async (name: string): Promise<Texture> => {
  const t = await Assets.load<Texture>(`/assets/${name}.webp`);
  t.source.autoGenerateMipmaps = true; // smooth when zoomed out
  return t;
};
/** Large, so only the one in use is loaded. */
export const loadGround = (size: MapSize): Promise<Texture> => load(`ground-${size}`);

/** `count` frames of a picture, next to each other. */
function cut(sheet: Texture, f: Frame, row: number, from: number, count: number): Texture[] {
  return Array.from({ length: count }, (_, i) => new Texture({
    source: sheet.source,
    frame: new Rectangle((from + i) * f.width * SCALE, row * f.height * SCALE, f.width * SCALE, f.height * SCALE),
    orig: new Rectangle(0, 0, f.width, f.height),
    defaultAnchor: { x: f.anchorX / f.width, y: f.anchorY / f.height },
  }));
}

export async function createArt(renderer: Renderer): Promise<Art> {
  // Text in the game is drawn once, so its fonts must be there before.
  await Promise.all(['700 30px Cinzel', '800 15px "Alegreya Sans"'].map((font) => document.fonts.load(font)));
  const [towers, entrance, exit, stone, meteor, ice, spikes, ...creeps] = await Promise.all(['towers', 'gate-in', 'gate-out', 'rune-stone', 'meteor', 'ice', 'spikes', ...CREEP_LOOKS.map((_, k) => `creep-${k}`)].map(load));
  const creep = (from: number, count: number) => creeps.map((sheet, kind) =>
    ELEMENTS.map((_, e) => DIRECTIONS.map((_, d) => cut(sheet, CREEP_LOOKS[kind], e * DIRECTIONS.length + d, from, count))));
  const draw = (paint: (g: Graphics) => void, frame: Rectangle): Texture => {
    const g = new Graphics();
    paint(g);
    return renderer.generateTexture({ target: g, frame, resolution: 3, antialias: true });
  };
  return {
    walk: creep(0, WALK),
    death: creep(WALK, DEATH),
    towers: TOWERS.map((_, kind) => LEVEL_DAMAGE.map((_, level) => cut(towers, TOWER, kind, level * TOWER_FRAMES, TOWER_FRAMES))),
    gates: { entrance: cut(entrance, GATE, 0, 0, 2), exit: cut(exit, GATE, 0, 0, 2) },
    runeStone: cut(stone, RUNE_STONE, 0, 0, RUNE_FRAMES),
    meteor: cut(meteor, METEOR, 0, 0, METEOR_FRAMES),
    ice: cut(ice, ICE, 0, 0, ICE_KINDS),
    spikes: cut(spikes, SPIKE, 0, 0, SPIKE_KINDS),
    glow: draw((g) => {
      for (let r = 16; r > 0; r--) g.circle(0, 0, r).fill({ color: 0xffffff, alpha: 0.018 + 0.1 * (1 - r / 16) ** 2 });
      g.circle(0, 0, 4).fill(0xffffff);
    }, new Rectangle(-16, -16, 32, 32)),
    cloud: draw((g) => { for (let r = 16; r > 0; r--) g.circle(0, 0, r).fill({ color: 0xffffff, alpha: 0.075 }); }, new Rectangle(-16, -16, 32, 32)),
    shard: draw((g) => g.poly([0, -4, 3, 0, 0, 4, -3, 0]).fill(0xffffff), new Rectangle(-4, -5, 8, 10)),
    bubble: draw((g) => {
      for (let i = 0; i < 9; i++) g.ellipse(0, 0, 19 - i, 24 - i).stroke({ width: 1.5, color: 0xa98cff, alpha: 0.3 * (1 - i / 9) ** 2 });
      g.ellipse(0, 18, 15, 6).stroke({ width: 1.5, color: 0xd9ccff, alpha: 0.7 }); // rune ring on the ground
      g.moveTo(-14, -14).quadraticCurveTo(-9, -22, 0, -23).stroke({ width: 1.8, color: 0xffffff, alpha: 0.5, cap: 'round' });
    }, new Rectangle(-22, -28, 44, 56)),
  };
}
