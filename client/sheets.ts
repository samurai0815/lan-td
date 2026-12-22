// Layout of the rendered pictures, shared by the render tool and the client.
// Sizes are pixels at zoom 1; the files hold SCALE times as many.
export const SCALE = 2;

export interface Frame { width: number; height: number; anchorX: number; anchorY: number }

/** Columns of a creep picture: first the walking frames, then the dying ones. Rows: for each element the four directions. */
export const WALK = 12, DEATH = 8;
/** Order of the directions: walking towards +x, -x, +y, -y on the map. */
export const DIRECTIONS = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
export interface CreepLook extends Frame {
  /** Height of the figure. */
  tall: number;
  /** Tiles it walks during one loop of the animation. */
  stride: number;
}
/** By creep kind. */
export const CREEP_LOOKS: CreepLook[] = [
  { width: 84, height: 72, anchorX: 36, anchorY: 54, tall: 42, stride: 1.1 },
  { width: 92, height: 80, anchorX: 44, anchorY: 54, tall: 32, stride: 1.7 },
  { width: 76, height: 68, anchorX: 34, anchorY: 52, tall: 37, stride: 0.8 },
  { width: 88, height: 80, anchorX: 38, anchorY: 60, tall: 48, stride: 1.2 },
  { width: 88, height: 80, anchorX: 38, anchorY: 60, tall: 48, stride: 1.2 },
  { width: 130, height: 126, anchorX: 58, anchorY: 94, tall: 78, stride: 1.9 },
];

/** All towers in one picture: a row per type; columns are level * TOWER_FRAMES + frame. */
export const TOWER: Frame = { width: 100, height: 126, anchorX: 42, anchorY: 102 };
export const TOWER_FRAMES = 8;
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
/** Places on the wizard's cottage, in tiles from its middle: x, height, y. The game adds light and smoke there. */
export const COTTAGE = {
  chimney: [-0.1, 2.35, 0.52], kettle: [0.95, 0, -0.62],
  windows: [[0.6, 0.68, -0.22], [0.02, 0.68, 0.77], [0.16, 1.62, -0.8]],
} as const;
/** Free space around the diamond of the ground picture. */
export const GROUND = { top: 80, side: 40, bottom: 130 };
/** Pictures of the interface, in rows of ICON_COLUMNS; the elements come first. */
export const ICONS = ['fire', 'water', 'earth', 'air', 'light', 'dark', 'heart', 'coin', 'hourglass', 'swords', 'arrow', 'target', 'crown', 'star',
  'cottage', 'frost', 'cataclysm', 'wardbane', 'banish', 'speed', 'range'] as const;
export const ICON_COLUMNS = 7;
