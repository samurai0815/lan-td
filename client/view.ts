// Isometric view: a tile is a diamond, twice as wide as it is high. Everything outside the
// client only knows tile coordinates.
export const HALF_W = 32, HALF_H = 16; // pixels at zoom 1
export const UNIT = 32; // pixels per tile for things that stand upright
/** A circle on the ground with radius 1 tile, as seen on screen. */
export const CIRCLE_W = HALF_W * Math.SQRT2, CIRCLE_H = HALF_H * Math.SQRT2;
export const screenX = (x: number, y: number): number => (x - y) * HALF_W;
export const screenY = (x: number, y: number): number => (x + y) * HALF_H;

/** Mixes a colour with black (amount < 0) or white (amount > 0). */
export function shade(color: number, amount: number): number {
  const to = amount < 0 ? 0 : 255, k = Math.abs(amount);
  const mix = (shift: number) => Math.round(((color >> shift) & 255) * (1 - k) + to * k) << shift;
  return mix(16) | mix(8) | mix(0);
}
export const css = (color: number): string => `#${color.toString(16).padStart(6, '0')}`;
