// Layout of the rendered pictures, shared by the render tool and the client.
// Sizes are pixels at zoom 1; the files hold SCALE times as many.
import { FOREST_DEPTH } from './forest-plan.ts';
import { FRAMES } from './frames.ts';

export const SCALE = 2;

export interface Frame { width: number; height: number; anchorX: number; anchorY: number }

/**
 * Frames of a creep for each of the four directions: first walking, then dying. They fill CREEP_COLUMNS
 * columns, then the next row, because not every graphics card takes pictures wider than 8192.
 */
export const WALK = 12, DEATH = 8, CREEP_COLUMNS = 10;
/** Order of the directions: walking towards +x, -x, +y, -y on the map. */
export const DIRECTIONS = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
export interface CreepLook extends Frame {
  /** From the ground to the top of the figure. */
  tall: number;
  /** From the ground to its lowest point; flying ones hover. */
  low: number;
  /** Tiles it walks during one loop of the animation. */
  stride: number;
  /** Longer than high, like a wolf. */
  long: boolean;
}
const look = (tall: number, stride: number, long = false) => ({ tall, stride, long });
/** By creep kind and element. How much space each one needs in its picture is measured, see frames.ts. */
export const CREEP_LOOKS: CreepLook[][] = [
  [look(44, 1.1), look(44, 1.1), look(44, 1.1), look(45, 1.1), look(44, 1.2), look(42, 1.1)],
  [look(36, 1.7, true), look(25, 1.9, true), look(38, 1.7, true), look(43, 1.9, true), look(48, 1.9, true), look(32, 1.7, true)],
  [look(46, 0.9), look(54, 0.9), look(24, 0.9, true), look(46, 0.7), look(46, 0.9), look(46, 0.8)],
  [look(48, 1.2), look(38, 1), look(50, 1.2), look(54, 0.9), look(48, 1.2), look(48, 1.2)],
  [look(54, 1), look(52, 1), look(48, 1.1), look(56, 0.9), look(50, 1.2), look(48, 1.2)],
  [look(92, 2), look(86, 2.4, true), look(80, 1.9), look(96, 2.2), look(98, 2.4), look(94, 2)],
  Object.assign([], { 6: look(150, 2.6) }),
].map((row, kind) => row.map((l, element) => ({ ...l, ...FRAMES[`${kind}-${element}`] })));

/** A picture per tower type with a row per level, because a higher level needs more space. The shadow falls to the right. */
export const TOWER: Frame[] = [
  { width: 92, height: 104, anchorX: 40, anchorY: 78 },
  { width: 104, height: 128, anchorX: 42, anchorY: 102 },
  { width: 124, height: 162, anchorX: 48, anchorY: 134 },
];
export const TOWER_FRAMES = 12;
/** Milliseconds per frame. */
export const TOWER_FRAME_MS = 85;
type Muzzle = [right: number, up: number];
/** Where shots start, in pixels from the middle of the tower's tile, by tower type and level. */
export const MUZZLE: Muzzle[][] = [
  /* Fire       */ [[0, 24], [0, 52], [0, 76]],
  /* Water      */ [[0, 26], [0, 63], [16, 76]],
  /* Earth      */ [[0, 34], [0, 32], [0, 75]],
  /* Air        */ [[0, 30], [0, 49], [0, 95]],
  /* Light      */ [[0, 23], [0, 54], [0, 95]],
  /* Dark       */ [[0, 28], [0, 41], [0, 48]],
  /* Steam      */ [[0, 37], [1, 60], [2, 104]],
  /* Magma      */ [[0, 17], [0, 52], [0, 75]],
  /* Wildfire   */ [[0, 30], [0, 65], [0, 86]],
  /* Sunlance   */ [[13, 31], [29, 62], [33, 96]],
  /* Hellfire   */ [[6, 32], [1, 76], [6, 80]],
  /* Swamp      */ [[-9, 30], [-9, 31], [0, 27]],
  /* Blizzard   */ [[0, 27], [6, 76], [0, 92]],
  /* Wellspring */ [[0, 31], [0, 80], [0, 90]],
  /* Abyss      */ [[11, 23], [4, 38], [0, 87]],
  /* Sandstorm  */ [[4, 37], [0, 78], [0, 101]],
  /* Crystal    */ [[0, 20], [0, 48], [0, 72]],
  /* Tomb       */ [[-4, 24], [-7, 18], [0, 72]],
  /* Lightning  */ [[0, 39], [0, 72], [0, 91]],
  /* Plague     */ [[0, 28], [2, 43], [3, 54]],
  /* Eclipse    */ [[0, 33], [0, 53], [0, 86]],
];
/** Entrance and exit, a picture each: what stands behind the creeps, and the pillar in front of them. */
export const GATE: Frame = { width: 200, height: 212, anchorX: 84, anchorY: 158 };
/** Floats around the vortex; the frames are one turn. */
export const RUNE_STONE: Frame = { width: 28, height: 44, anchorX: 14, anchorY: 22 };
export const RUNE_FRAMES = 12;
/** Rock of the cataclysm; the frames are one turn. */
export const METEOR: Frame = { width: 96, height: 96, anchorX: 48, anchorY: 48 };
export const METEOR_FRAMES = 8;
/** Crystals of the frost, a few different ones. */
export const ICE: Frame = { width: 56, height: 76, anchorX: 28, anchorY: 58 };
export const ICE_KINDS = 4;
/** Rocks of the earthquake. */
export const SPIKE: Frame = { width: 84, height: 104, anchorX: 38, anchorY: 86 };
export const SPIKE_KINDS = 4;
/** Animals of the forest: four rows for the directions of each, eight frames of moving. The owl looks around instead. */
export const ANIMAL: Frame = { width: 84, height: 88, anchorX: 36, anchorY: 66 };
export const ANIMALS = ['hare', 'fox', 'fawn', 'owl', 'bird'] as const, ANIMAL_FRAMES = 8;
/** Places on the wizard's cottage, in tiles from its middle: x, height, y. The game adds light and smoke there. */
export const COTTAGE = {
  chimney: [-0.1, 2.35, 0.52], kettle: [0.95, 0, -0.62],
  windows: [[0.6, 0.68, -0.22], [0.02, 0.68, 0.77], [0.16, 1.62, -0.8], [0.78, 1.5, 0]],
} as const;
/** Free space around the diamond of the ground picture. */
export const GROUND = { top: 150 + FOREST_DEPTH * 32, side: 40 + FOREST_DEPTH * 32, bottom: 130 };
/** Pictures of the interface, in rows of ICON_COLUMNS; the elements come first. */
export const ICONS = ['fire', 'water', 'earth', 'air', 'light', 'dark', 'heart', 'coin', 'hourglass', 'swords', 'arrow', 'target', 'crown', 'star',
  'cottage', 'frost', 'cataclysm', 'wardbane', 'banish', 'speed', 'range', 'blaze', 'quake', 'hex'] as const;
export const ICON_COLUMNS = 7;
