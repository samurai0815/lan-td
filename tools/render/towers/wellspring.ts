// Wellspring: a round well from which light rises, warm pools on a mossy rock, and a willow of living water.
import * as THREE from 'three';
import { ball, glow, horn, matte, part, ring, TURN } from '../parts.ts';
import { rough } from '../studio.ts';
import { around, facing, GOLD, leaf, painted, plinth, SILVER, surface, wave, type Model } from './kit.ts';

const STONE = matte(0xb9bfa0), DARK = matte(0x5f7462), ROCK = matte(0x9a9c86), MOSS = matte(0x6fae4a);
const GLEAM = glow(0xfff0a0), AQUA = glow(0x7ff5dc);
const TEAL = 0x12b8a8, MINT = 0x6ff0d8, SUN = 0xffe98a, PALE = 0xfffde8;
const LIVING = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, side: THREE.DoubleSide }), BARK = painted(0x0c5a50, { roughness: 0.3 });
const LIME = matte(0xe6e2c4), BRIGHT = matte(0xc4d8e4), SLATE = matte(0x4f7f9c), PETAL = matte(0xe4f6ff, { flatShading: false, side: THREE.DoubleSide, emissive: 0x7fc8ff, emissiveIntensity: 0.5 }), BLUE = matte(0x4fb4ff, { flatShading: false, side: THREE.DoubleSide, emissive: 0x1f86e8, emissiveIntensity: 0.5 });
const STONES = (trim: THREE.Material) => ({ stone: STONE, dark: DARK, trim, glow: GLEAM });

/** Still water, golden in the middle, over which rings of light run outwards. */
const pool = (g: THREE.Object3D, t: number, r: number, x: number, y: number, z: number): void => {
  part(g, surface(28, 10, (u, v) => [Math.cos(u * TURN) * r * v, 0, Math.sin(u * TURN) * r * v], [TEAL, MINT, SUN, PALE], (_u, v) => 0.95 - 0.85 * v + 0.2 * Math.sin((v * 2 - t) * TURN)), LIVING, x, y, z);
};
/** Lights that rise slowly and get smaller. */
const motes = (g: THREE.Object3D, t: number, n: number, y: number, up: number, r: number, size = 0.034): void => {
  for (let i = 0; i < n; i++) {
    const f = (t + i * 0.618) % 1, a = i * 2.4 + f;
    part(g, ball(size * Math.sin(Math.PI * Math.min(1, f + 0.15)) + 0.006, 5), i % 3 ? GLEAM : AQUA, Math.cos(a) * r * (0.4 + 0.12 * (i % 6)), y + up * f, Math.sin(a) * r * (0.4 + 0.12 * (i % 6)));
  }
};
/** Rings of light that spread from the tower: it helps its neighbours. */
const pulse = (g: THREE.Object3D, t: number, y: number, r0: number, r1: number): void => {
  for (const s of [0, 0.5]) { const f = (t + s) % 1; part(g, ring(r0 + (r1 - r0) * f, 0.014), glow(0xffefa0, 0.9 * (1 - f)), 0, y); }
};
const tuft = (g: THREE.Object3D, x: number, y: number, z: number, size: number, seed: number) => part(g, rough(new THREE.IcosahedronGeometry(size, 1).scale(1, 0.55, 1), size * 0.35, seed), MOSS, x, y, z);

/** A strand of the trunk: water that flows upwards and winds around the middle. */
function strand(g: THREE.Object3D, t: number, a: number, y: number, h: number, shift: number, r: number): void {
  const line = Array.from({ length: 10 }, (_, k): [number, number, number] => { const v = k / 9, b = a + v * 3.4, far = r * (2.2 * (1 - v) ** 2.2 + 0.55); return [Math.cos(b) * far, y + h * v, Math.sin(b) * far]; });
  const geo = horn(line, r, r * 0.55, 7, 28), color = new Float32Array(geo.attributes.position.count * 3), dark = new THREE.Color(0x0fa89c), light = new THREE.Color(0xc8fff0);
  for (let i = 0; i < color.length / 3; i++) dark.clone().lerp(light, 0.5 + 0.5 * Math.sin((Math.floor(i / 8) / 14 - t + shift + (i % 8) / 8) * TURN)).toArray(color, i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(color, 3));
  part(g, geo, BARK);
}
/** The crown: strands of light that spring from the top of the trunk, bend outwards and hang down, moving in the wind. */
function willow(g: THREE.Object3D, t: number, y: number, r: number, long: number, n: number, up: number): void {
  for (const [layer, far, rise, l] of [[0, 1, 0.42, 1], [1, 0.72, 0.62, 0.72], [2, 0.38, 0.75, 0.42]]) {
    const count = Math.round(n * (1 - layer * 0.2));
    around(count, 1, layer * 0.4, (cx, cz, _a, i) => {
      const front = cx + cz > 0.75 ? 0.62 : 1, hang = long * l * front * (0.8 + 0.4 * ((i * 0.618) % 1)), top = rise * (0.35 + 0.35 * up), wide = 0.13 * (0.6 + 0.4 * up);
      const geo = surface(2, 34, (u, v) => {
        const out = Math.min(1, v / 0.45), down = Math.max(0, (v - 0.3) / 0.7), q = r * far * (Math.sin((out * Math.PI) / 2) + 0.1 * down), sway = 0.045 * Math.sin((v * 0.8 - t + i * 0.29) * TURN) * down;
        const w = (u - 0.5) * wide * Math.sin(Math.PI * (0.1 + 0.88 * v)) ** 0.5 * (0.75 + 0.35 * Math.sin(v * 44 + i)); // like many small leaves
        return [cx * q - cz * w + sway, y + top * Math.sin(Math.min(1, v / 0.4) * Math.PI * 0.5) - hang * down ** 1.5, cz * q + cx * w - sway];
      }, [0x0fa89c, 0x3fdcc0, 0xb8f58a, 0xffe98a, 0xfffde8], (_u, v) => 0.78 - 0.72 * v + 0.14 * layer * (1 - v) + 0.16 * Math.sin((v * 2 - t + i * 0.37) * TURN));
      part(g, geo, LIVING).castShadow = true;
    });
  }
}

export const wellspring: Model = [
  (g, t) => {
    const top = plinth(g, 0, { ...STONES(SILVER), stone: BRIGHT, dark: SLATE });
    around(8, 0.27, 0.2, (x, z, a, i) => { const b = part(g, rough(new THREE.BoxGeometry(0.12, 0.2, 0.19), 0.035, i), i % 3 ? BRIGHT : LIME, x, top + 0.09, z); b.rotation.y = -a; });
    pool(g, t, 0.22, 0, top + 0.16, 0);

    // An open blossom of light stands over the water
    const y = top + 0.44 + 0.02 * wave(t);
    part(g, horn([[0, top + 0.14, 0], [0.03, top + 0.28, -0.03], [0, y + 0.04, 0]], 0.05, 0.035, 7), BLUE);
    // Six pointed petals, wide open, so that the light in the middle shows; three of them stand a little higher
    around(6, 0.03, 0.26, (x, z, a, i) => { part(g, leaf(i % 2 ? 0.34 : 0.27, 0.21, i % 2 ? 0.28 : 0.36, i % 2 ? 0.12 : 0.05), i % 2 ? PETAL : BLUE, x, y, z).rotation.y = Math.PI / 2 - a; });
    const f = facing(g, y + 0.2), up = 0.02 * wave(t, 0.25);
    part(f, new THREE.IcosahedronGeometry(0.135, 2), GLEAM, 0, up, 0.06);
    part(f, new THREE.IcosahedronGeometry(0.08, 2), glow(0xffffff), 0, up + 0.05, 0.16);
    part(f, new THREE.IcosahedronGeometry(0.21 + 0.015 * wave(t), 2), glow(0xfff0a0, 0.3), 0, up, 0.06);
    motes(g, t, 7, top + 0.18, 0.6, 0.24);
    pulse(g, t, top + 0.04, 0.3, 0.46);
  },
  (g, t) => {
    const top = plinth(g, 1, STONES(SILVER));
    part(g, rough(new THREE.CylinderGeometry(0.2, 0.38, 0.95, 8, 5), 0.1, 4), ROCK, 0, top + 0.42);
    // Pools of lime on the rock, each one flows into the next
    const pools: [number, number, number, number][] = [[0.8, 0.06, 0.95, 0.27], [1.75, 0.27, 0.56, 0.24], [0.2, 0.31, 0.22, 0.25]];
    pools.forEach(([a, r, y, size], i) => {
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      part(g, rough(new THREE.CylinderGeometry(size * 1.12, size * 0.55, 0.34, 10, 3), 0.045, i), LIME, x, top + y - 0.14, z);
      part(g, ring(size * 1.06, 0.024), LIME, x, top + y + 0.02, z);
      pool(g, t, size, x, top + y + 0.035, z);
      const next = pools[i + 1] ?? [0.8, 0.52, 0.0, 0];
      const nx = Math.cos(next[0]) * next[1], nz = Math.sin(next[0]) * next[1], far = Math.hypot(nx - x, nz - z), dx = (nx - x) / far, dz = (nz - z) / far;
      part(g, surface(4, 12, (u, v) => { const d = size * 0.95 + (far - size * 0.6) * 0.45 * v ** 0.6, w = (u - 0.5) * 0.19; return [x + dx * d - dz * w, top + y + 0.045 + (next[2] - y) * v ** 1.8, z + dz * d + dx * w]; },
        [TEAL, MINT, SUN, PALE], (u, v) => 0.5 + 0.4 * Math.sin((v * 2 - t + u * 0.3) * TURN)), LIVING);
      tuft(g, x * 1.3 - dz * size * 0.8, top + y - 0.07, z * 1.3 + dx * size * 0.8, 0.09, i);
    });
    // A young tree of water stands in the highest pool
    for (let i = 0; i < 2; i++) strand(g, t, i * Math.PI + 0.6, top + 0.96, 0.62, i / 2, 0.08);
    willow(g, t, top + 1.5, 0.36, 0.55, 11, 0.6);
    motes(g, t, 10, top + 0.3, 1.2, 0.42);
    pulse(g, t, top + 0.02, 0.36, 0.52);
  },
  (g, t) => {
    const top = plinth(g, 2, STONES(GOLD));
    around(10, 0.4, 0, (x, z, a, i) => { part(g, rough(new THREE.BoxGeometry(0.1, 0.13, 0.22), 0.03, i), i % 3 ? STONE : ROCK, x, top + 0.04, z).rotation.y = -a; });
    pool(g, t, 0.37, 0, top + 0.07, 0);
    for (let i = 0; i < 3; i++) tuft(g, Math.cos(i * 2.1 + 0.4) * 0.42, top + 0.1, Math.sin(i * 2.1 + 0.4) * 0.42, 0.1, i);
    for (let i = 0; i < 3; i++) strand(g, t, (i / 3) * TURN + 0.4, top + 0.05, 1.75, i / 3, 0.105);
    willow(g, t, top + 1.68, 0.5, 0.98, 17, 1.15);
    motes(g, t, 14, top + 0.2, 1.6, 0.5, 0.036);
    pulse(g, t, top + 0.12, 0.36, 0.56);
  },
];
