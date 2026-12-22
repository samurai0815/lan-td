// Layout of the rendered pictures, shared by the render tool and the client.
// Sizes are pixels at zoom 1; the files hold SCALE times as many.
export const SCALE = 2;
/** One creep and element: a row per direction, first the walking frames, then the dying ones. */
export const CREEP = { width: 84, height: 72, anchorX: 36, anchorY: 54, walk: 12, death: 8 };
/** One tower type: a row per level, the columns are a loop. */
export const TOWER = { width: 100, height: 104, anchorX: 42, anchorY: 80, frames: 8 };
/** Entrance and exit, two single pictures. */
export const GATE = { width: 144, height: 150, anchorX: 72, anchorY: 112 };
/** Order of the rows: walking towards +x, -x, +y, -y on the map. */
export const DIRECTIONS = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
/** Free space around the diamond of the ground picture. */
export const GROUND = { top: 80, side: 40, bottom: 130 };
