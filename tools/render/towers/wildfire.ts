// Wildfire: a small whirl of fire on a copper dish, a wheel of blades that a fire drives, and a storm of fire between three wings.
import * as THREE from 'three';
import { drum, forward, glow, horn, matte, part, ring, TURN } from '../parts.ts';
import { rough } from '../studio.ts';
import { spiral } from './air.ts';
import { around, blaze, GOLD, lathe, painted, plinth, SILVER, surface, wave, type Model } from './kit.ts';

const STONE = matte(0xa8674e), DARK = matte(0x5e3a3c), PALE = matte(0xd09a72), COPPER = matte(0x35a08e, { metalness: 0.2, roughness: 0.45 }), IRON = matte(0x5a4148, { metalness: 0.3, roughness: 0.5 });
const FLAME = glow(0xff8a1e), HOT = glow(0xffd25a);
const BLADE = painted(0x1c1410, { roughness: 0.6 });
BLADE.color.setScalar(1.25);
const STONES = (trim: THREE.Material) => ({ stone: STONE, dark: DARK, trim, glow: FLAME });
const WIND = [0x4fd8c0, 0xc8fff0, 0xffffff];

/** Burning leaves that the wind carries up and round. */
const leaves = (g: THREE.Object3D, t: number, n: number, y: number, up: number, r: number, size = 0.04): void => {
  for (let i = 0; i < n; i++) {
    const f = (t + i / n) % 1, a = i * 2.4 - f * 2.5;
    const l = part(g, new THREE.OctahedronGeometry(size * (1 - 0.6 * f)).scale(1.5, 0.5, 0.9), i % 2 ? HOT : FLAME, Math.cos(a) * r * (0.7 + 0.4 * f), y + up * f, Math.sin(a) * r * (0.7 + 0.4 * f));
    l.rotation.set(i, -a, f * 4);
  }
};
const BURNS = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, side: THREE.DoubleSide });
/** A whirlwind of fire: tongues that wind up around the middle, each with a tip that is blown outwards. */
function storm(g: THREE.Object3D, t: number, r: (v: number) => number, y0: number, y1: number, thick: number, turns = 0.8): void {
  // tongues, distance from the middle, height, thickness, colours shifted to red, towards the camera
  for (const [n, far, high, wide, red, near] of [[9, 1, 1, 0.8, 0.08, 0], [6, 0.72, 0.95, 0.85, -0.02, 0.1], [6, 0.6, 0.62, 0.8, -0.2, 0.24]]) {
    for (let i = 0; i < n; i++) { // a third of a turn per loop; every third tongue is the same, so that the loop closes
      const k = i % 3, long = high * [1, 0.76, 0.88][k] * (1 + 0.05 * wave(t, k * 0.37)), start = i / n - t / 3;
      const m = part(g, surface(7, 26, (u, v) => {
        const h = v * long, a = -(start + h * turns) * TURN, b = u * TURN, blown = 1 + 0.12 * v ** 6;
        const w = thick * wide * Math.sin(Math.PI * Math.min(1, 0.2 + 0.8 * v)) ** 0.8 * (0.55 + 0.75 * h) * (1 + 0.12 * Math.sin((v * 2 - t + k * 0.3) * TURN)), c = r(h) * far * blown + Math.cos(b) * w;
        return [Math.cos(a) * c, y0 + (y1 - y0) * h + Math.sin(b) * w * 1.7, Math.sin(a) * c];
      }, [0xfff3b8, 0xffcf4a, 0xff8a14, 0xf4460e, 0xb81e06], (u, v) => 0.05 + red + v * 0.62 + 0.13 * Math.cos(u * TURN)), BURNS);
      m.castShadow = far < 1; // the outer tips would throw it out of the picture
      forward(m, near * thick * 4);
    }
  }
}

export const wildfire: Model = [
  (g, t) => {
    const top = plinth(g, 0, STONES(SILVER));
    around(3, 0.2, 0.26, (_x, _z, a) => { // feet like claws hold the dish
      const at = (r: number, y: number): [number, number, number] => [Math.cos(a) * r, y, Math.sin(a) * r];
      part(g, horn([at(0.33, top - 0.05), at(0.29, top + 0.1), at(0.34, top + 0.26), at(0.44, top + 0.42)], 0.06, 0.012, 6), COPPER);
    });
    part(g, lathe([[0.1, 0], [0.24, 0.05], [0.3, 0.14], [0.27, 0.14], [0.2, 0.09], [0, 0.07]], 14), IRON, 0, top + 0.05);
    part(g, drum(0.24, 0.24, 0.02, 14), FLAME, 0, top + 0.16);
    storm(g, t, (v) => 0.07 + 0.2 * v ** 1.3, top + 0.16, top + 0.86, 0.075);
    blaze(g, t, 0.5, -0.2, top + 0.5 - 0.163, -0.2);
    spiral(g, t, 2, 0.8, (v) => 0.26 + 0.1 * v, top + 0.2, top + 0.7, 0.06, WIND);
    leaves(g, t, 5, top + 0.4, 0.55, 0.32, 0.036);
  },
  (g, t) => {
    const top = plinth(g, 1, STONES(SILVER));
    part(g, lathe([[0.2, 0], [0.33, 0.07], [0.36, 0.2], [0.31, 0.2], [0.24, 0.14], [0, 0.12]], 16), IRON, 0, top);
    part(g, ring(0.345, 0.024), COPPER, 0, top + 0.2);
    around(4, 0, 0.1, (_x, _z, a) => { // pillars that are twisted by the draught
      const at = (b: number, r: number, y: number): [number, number, number] => [Math.cos(a + b) * r, top + y, Math.sin(a + b) * r];
      part(g, horn([at(0, 0.36, -0.02), at(0.25, 0.37, 0.35), at(0.6, 0.31, 0.7), at(0.95, 0.24, 1.0)], 0.06, 0.036, 6, 12), STONE);
    });
    blaze(g, t, 0.72, 0, top + 0.14, 0);
    part(g, ring(0.25, 0.036), COPPER, 0, top + 1.02);
    around(7, 0, (-t * TURN) / 7, (_x, _z, a) => { // the wheel: blades that glow where the fire touches them
      part(g, surface(4, 8, (u, v) => {
        const r = 0.09 + 0.5 * v, b = a - 0.35 * v, w = (u - 0.5) * (0.1 + 0.26 * v);
        return [Math.cos(b) * r - Math.sin(b) * w, top + 1.12 + (u - 0.5) * 0.13 + 0.05 * v * v, Math.sin(b) * r + Math.cos(b) * w];
      }, [0xffc24a, 0xff8a2a, 0x1f9c8a, 0x2fb8a4, 0x9ff0dc], (u, v) => 0.1 + v * 0.7 + u * 0.2), BLADE);
    });
    part(g, lathe([[0.1, 0], [0.13, 0.07], [0.07, 0.17], [0.1, 0.24]], 10), GOLD, 0, top + 1.06);
    storm(g, t, (v) => 0.05 + 0.13 * v, top + 1.24, top + 1.6, 0.05);
    blaze(g, t, 0.4, 0, top + 1.3, 0);
    leaves(g, t, 7, top + 0.9, 0.8, 0.42);
  },
  (g, t) => {
    const top = plinth(g, 2, STONES(GOLD));
    part(g, lathe([[0.36, 0], [0.3, 0.12], [0.34, 0.24], [0.28, 0.24], [0, 0.2]], 12), IRON, 0, top);
    part(g, ring(0.33, 0.026), GOLD, 0, top + 0.24);
    storm(g, t, (v) => 0.12 + 0.3 * v ** 1.6, top + 0.2, top + 2.2, 0.115, 1.15);
    blaze(g, t, 0.9, -0.3, top + 1.6 - 0.245, -0.3); // behind the front tongues, so that it burns inside of the storm
    spiral(g, t, 3, 1.1, (v) => 0.3 + 0.17 * v, top + 0.45, top + 1.8, 0.1, WIND);
    // Three broad blades of copper stand around it and bend with the wind
    around(3, 0, TURN / 24, (_x, _z, a) => {
      for (const [turn, h, wide] of [[0, 1.75, 0.5], [0.42, 1.1, 0.42]]) part(g, surface(6, 18, (u, v) => {
        const b = a + turn - v * v * 0.9 + (u - 0.5) * wide * Math.sin(Math.PI * Math.min(1, 0.28 + 0.72 * v)) ** 0.8, r = 0.36 + 0.13 * Math.sin(v * 2.6) + 0.03 * Math.cos((u - 0.5) * 5);
        return [Math.cos(b) * r, top + h * v, Math.sin(b) * r];
      }, [0xa8502c, 0x35a08e, 0x5fd8c0, 0xffe6a0], (u, v) => 0.1 + 0.6 * v + 0.5 * Math.abs(u - 0.5) ** 1.5 * 2), BLADE);
      part(g, rough(drum(0.13, 0.16, 0.16, 6), 0.02), PALE, Math.cos(a + 0.2) * 0.37, top + 0.04, Math.sin(a + 0.2) * 0.37);
    });
    leaves(g, t, 12, top + 0.5, 1.7, 0.45, 0.05);
    for (let i = 0; i < 3; i++) { // comets of fire race around the upper edge
      const a = ((i - t) / 3) * TURN;
      part(g, horn(Array.from({ length: 6 }, (_, k): [number, number, number] => [Math.cos(a + k * 0.2) * 0.5, top + 1.75 - k * 0.012, Math.sin(a + k * 0.2) * 0.5]), 0.055, 0.004, 7, 14), HOT);
    }
  },
];
