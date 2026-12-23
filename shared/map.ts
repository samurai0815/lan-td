// Square double spiral: the inbound and outbound tracks run side by side to the
// centre and meet there. A 2-tile build strip separates neighbouring tracks.
export type MapSize = 4 | 8 | 12 | 16;
export const MAP_SIZES: readonly MapSize[] = [4, 8, 12, 16];

const LAYOUT: Record<MapSize, { turns: number; width: number }> = {
  4: { turns: 2, width: 30 },
  8: { turns: 3, width: 42 },
  12: { turns: 3, width: 52 },
  16: { turns: 4, width: 54 },
};
const TRACK_GAP = 3; // distance between neighbouring track centre lines
const PITCH = 2 * TRACK_GAP; // how far one track moves inwards per turn
const MARGIN = 2;

export const NONE = 0, TRACK = 1, BUILD = 2;

export interface GameMap {
  size: MapSize;
  /** World is `dim` x `dim` tiles. */
  dim: number;
  /** Track cells in walking order; neighbours are exactly 1 tile apart. */
  cellX: Int16Array;
  cellY: Int16Array;
  /** Index of the cell in the centre where inbound turns into outbound. */
  centre: number;
  /** Per tile (y * dim + x): NONE, TRACK or BUILD. */
  tile: Uint8Array;
  /** Per tile: plot number (0 = outermost), or -1. */
  plot: Int8Array;
  /** Where the wizard lives, between the trees at the back. */
  cottage: { x: number; y: number };
}

type Point = [number, number];

function corners(turns: number, w: number): { inbound: Point[]; outbound: Point[] } {
  const c = w / 2, d = TRACK_GAP;
  const inbound: Point[] = [[-MARGIN, w]];
  const outbound: Point[] = [[-MARGIN, w - d]];
  for (let k = 0; k < turns; k++) {
    const i = k * PITCH, o = i + d, last = k === turns - 1;
    inbound.push([w - i, w - i], [w - i, i], [i, i], [i, w - i - PITCH]);
    outbound.push([w - o, w - o], [w - o, o], [o, o], [o, last ? c : w - o - PITCH]);
  }
  inbound.push([c, w - turns * PITCH], [c, c]);
  outbound.push([c, c]);
  return { inbound, outbound: outbound.reverse() };
}

export function createMap(size: MapSize): GameMap {
  const { turns, width } = LAYOUT[size];
  const { inbound, outbound } = corners(turns, width);
  const xs: number[] = [], ys: number[] = [];
  let centre = 0;
  const walk = (points: Point[]) => {
    for (let p = 0; p < points.length - 1; p++) {
      let [x, y] = points[p];
      const [tx, ty] = points[p + 1];
      const dx = Math.sign(tx - x), dy = Math.sign(ty - y);
      while (x !== tx || y !== ty) {
        xs.push(x + MARGIN); ys.push(y + MARGIN);
        x += dx; y += dy;
      }
    }
  };
  walk(inbound);
  centre = xs.length;
  walk(outbound);
  xs.push(0); ys.push(width - TRACK_GAP + MARGIN);

  const dim = width + 2 * MARGIN + 1;
  const tile = new Uint8Array(dim * dim);
  const plot = new Int8Array(dim * dim).fill(-1);
  // How far along the spiral a tile sits, taken from its outermost nearby track.
  const depth = new Float64Array(dim * dim).fill(Infinity);
  const lastCell = xs.length - 1;
  for (let i = 0; i <= lastCell; i++) {
    // The inbound track is the outer lane and slightly longer, so compare fractions.
    const u = i <= centre ? i / centre : (lastCell - i) / (lastCell - centre);
    for (let y = ys[i] - 2; y <= ys[i] + 2; y++) {
      for (let x = xs[i] - 2; x <= xs[i] + 2; x++) {
        if (x < MARGIN || y < MARGIN || x > width + MARGIN || y > width + MARGIN) continue;
        const t = y * dim + x;
        tile[t] = BUILD;
        depth[t] = Math.min(depth[t], u);
      }
    }
  }
  for (let i = 0; i <= lastCell; i++) tile[ys[i] * dim + xs[i]] = TRACK;

  const build: number[] = [];
  for (let t = 0; t < tile.length; t++) if (tile[t] === BUILD) build.push(t);
  build.sort((a, b) => depth[a] - depth[b] || a - b);
  build.forEach((t, n) => { plot[t] = Math.floor((n * size) / build.length); });

  return { size, dim, cellX: Int16Array.from(xs), cellY: Int16Array.from(ys), centre, tile, plot, cottage: { x: -1.25, y: Math.round(dim * 0.42) } };
}

/** World position (tile centres are integers) at a distance along the track. */
export function positionAt(map: GameMap, dist: number, out: { x: number; y: number }): void {
  const last = map.cellX.length - 1;
  const d = Math.max(0, Math.min(dist, last));
  const i = Math.min(Math.floor(d), last - 1), f = d - i;
  out.x = map.cellX[i] + (map.cellX[i + 1] - map.cellX[i]) * f;
  out.y = map.cellY[i] + (map.cellY[i + 1] - map.cellY[i]) * f;
}
