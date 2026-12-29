// Where everything in the forest stands. The render tool paints it, and the client adds light and life at the same places.
import { TRACK, type GameMap } from '../shared/map.ts';
import { seeded } from '../shared/random.ts';

/** Tiles of forest behind the map. */
export const FOREST_DEPTH = 3;
export type PlantKind = 'pine' | 'ancient' | 'birch' | 'willow' | 'toadstool' | 'hollow' | 'fern' | 'bells' | 'mushrooms' | 'rock' | 'log' | 'rune' | 'bush' | 'obelisk';
export interface Plant { kind: PlantKind; x: number; y: number; size: number; turn: number; color: number }

/** A stretch of forest with its own character. */
interface Grove { trees: PlantKind[]; low: PlantKind[]; leaves: number[]; glow: number[] }
const GREEN = [0x2f8f5b, 0x3aa35a, 0x23786b];
const GROVES: Grove[] = [
  { trees: ['pine', 'pine', 'pine', 'birch'], low: ['fern', 'fern', 'bush', 'rock', 'mushrooms'], leaves: GREEN, glow: [0x7fe8ff] },
  { trees: ['ancient', 'ancient', 'pine', 'willow'], low: ['fern', 'fern', 'fern', 'bells', 'log', 'bush', 'rune'], leaves: [0x2f9a62, 0x4aa84a, 0x1f8a7a], glow: [0x7fe8ff, 0xa9ff9a] },
  { trees: ['toadstool', 'pine', 'toadstool', 'ancient', 'ancient'], low: ['mushrooms', 'fern', 'fern', 'mushrooms', 'bells'], leaves: [0x1f7f78, 0x2a6f8a, 0x23786b], glow: [0x3fb8e8, 0x9a62e8, 0xd8589a] },
  { trees: ['ancient', 'birch', 'ancient', 'pine'], low: ['bells', 'fern', 'bush', 'fern'], leaves: [0xc4689e, 0x8f66c0, 0x3f9a62, 0xd486ac, 0x3a8f6a], glow: [0xff9ad8, 0xc79aff] },
  { trees: ['birch', 'birch', 'willow', 'pine'], low: ['fern', 'bells', 'rock', 'fern', 'bush', 'fern', 'rune'], leaves: [0x74b862, 0x58a878, 0xa8bc4e], glow: [0xffe27a, 0x9affc8] },
];
const LENGTH = 7; // tiles of one grove

/** A circle of obelisks in a clearing, on the right side of the forest. */
export const CIRCLE = { radius: 1.15, stones: 7, color: 0x6fe6ff };
export const circleAt = (map: GameMap): { x: number; y: number } => ({ x: Math.round(map.dim * 0.52) + 0.5, y: -1.05 });

export function forest(map: GameMap): Plant[] {
  const r = seeded(29), edge = map.dim - 2, plants: Plant[] = [], pick = <T>(list: readonly T[]): T => list[Math.floor(r() * list.length)];
  const exitY = map.cellY[map.cellY.length - 1], first = Math.floor(r() * GROVES.length);
  // Every tile draws the same amount of random numbers, whatever grows there.
  for (let y = -FOREST_DEPTH; y <= edge; y++) {
    for (let x = -FOREST_DEPTH; x <= edge; x++) {
      const row = Math.min(x, y);
      if (row > 1) continue;
      const along = x < y ? -y : x, grove = GROVES[(((first + Math.floor(along / LENGTH)) % GROVES.length) + GROVES.length) % GROVES.length];
      const [a, b, dice, size] = [r() - 0.5, r() - 0.5, r(), r()];
      const nearGate = x < 4 && y > exitY - 4 && x > -2;
      const add = (kind: PlantKind, px: number, py: number, s: number) => {
        const { cottage } = map;
        if (px > cottage.x - 0.8 && Math.abs(py - cottage.y) < 2.05) return; // no weeds in the wizard's garden
        // Nothing grows on the paths to the gates.
        for (const dx of [-0.55, 0.55]) for (const dy of [-0.55, 0.55]) {
          const tx = Math.round(px + dx), ty = Math.round(py + dy);
          if (row < 1 || nearGate) if (tx >= 0 && ty >= 0 && map.tile[ty * map.dim + tx] === TRACK) return;
        }
        const glows = kind === 'toadstool' || kind === 'bells' || kind === 'mushrooms' || kind === 'rune';
        plants.push({ kind, x: px, y: py, size: s, turn: r() * 6.28, color: glows ? pick(grove.glow) : kind === 'pine' ? pick(GREEN) : pick(grove.leaves) });
      };
      const beside = y - map.cottage.y, before = x - map.cottage.x;
      if (Math.abs(beside) < 1.9 && before > -1.3 && x < 3) continue; // the house and its yard
      const inView = beside + before > 0 && Math.abs(before - beside) < 2.6; // a tree here would hide the house
      // The strip next to the track stays free for the animals, and low plants stand behind it.
      const [px, py] = row === 1 ? [x === 1 ? 0.75 + a * 0.45 : x + a * 0.8, y === 1 ? 0.75 + b * 0.45 : y + b * 0.8] : [x + a * 0.7, y + b * 0.7];
      if (row === 1 || nearGate || inView) {
        const kind = pick(grove.low);
        if (dice < 0.85) add(nearGate && kind !== 'bells' ? 'fern' : kind, px, py, 0.8 + size * 0.5);
        if (size < 0.4) add('fern', px + b * 0.7 - 0.1, py + a * 0.7 - 0.1, 0.6 + dice * 0.5);
      } else if (row === 0) {
        if (dice < 0.05) add('hollow', px, py, 0.85 + size * 0.25);
        else if (dice < 0.5) add(pick(grove.trees), px, py, 0.6 + size * 0.3);
        else add(pick(grove.low), px, py, 1 + size * 0.5);
        add('fern', px + 0.4, py + 0.4, 0.8 + size * 0.4);
      } else {
        // Small clearings, so that single trees can be seen.
        if (dice < 0.45) { add(pick(grove.low), px, py, 1 + size * 0.5); add('fern', px + b, py - a, 0.9 + size * 0.4); }
        else add(pick(grove.trees), px, py, 0.7 - row * 0.08 + size * 0.45);
        if (dice > 0.93) add('pine', px + b, py - a, 0.6 + size * 0.4);
      }
    }
  }
  // Last, so that the rest of the forest does not depend on it.
  const c = circleAt(map), free = plants.filter((p) => {
    const dx = p.x - c.x, dy = p.y - c.y, far = Math.hypot(dx, dy), low = p.kind === 'fern' || p.kind === 'bells' || p.kind === 'mushrooms';
    if (far < CIRCLE.radius + (low ? 0.3 : 0.75)) return false;
    return low || !(dx + dy > 0 && Math.abs(dx - dy) < 2.6); // a tree there would hide the circle
  });
  for (let i = 0; i < CIRCLE.stones; i++) {
    const a = ((i + 0.5) / CIRCLE.stones) * Math.PI * 2;
    free.push({ kind: 'obelisk', x: c.x + Math.cos(a) * CIRCLE.radius, y: c.y + Math.sin(a) * CIRCLE.radius, size: [1, 0.86, 1.08, 0.94, 0.55, 1.04, 0.9][i % 7], turn: i, color: CIRCLE.color });
  }
  return free;
}
