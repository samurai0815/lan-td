// Steam: a hot spring that boils over, a copper boiler, and an engine with a flywheel and three bent chimneys.
import * as THREE from 'three';
import { ball, drum, glow, horn, matte, part, ring, shiny, TURN } from '../parts.ts';
import { rough } from '../studio.ts';
import { around, blaze, bubbles, drops, facing, GOLD, lancet, lathe, painted, plinth, SILVER, surface, wave, type Model } from './kit.ts';

const metal = (color: number) => matte(color, { metalness: 0.4, roughness: 0.38, flatShading: false });
const STONE = matte(0x75707e), DARK = matte(0x4a4654), IRON = metal(0x565466), COPPER = metal(0xd07a48), BRASS = metal(0xe8b04a), RUST = metal(0x9c5234);
const HOT = glow(0xff7a1c), CORE = glow(0xffd257), FOAM = glow(0xe8faff), WET = painted(0x0b3a70);
const STONES = (trim: THREE.Material) => ({ stone: STONE, dark: DARK, trim, glow: HOT });
type Point = [number, number, number];

/** Clouds that grow and fade while they rise from a point; `push` is where they are blown at first. */
function steamFrom(g: THREE.Object3D, t: number, [x, y, z]: Point, [dx, dy, dz]: Point, size: number, n = 5, shift = 0): void {
  for (let i = 0; i < n; i++) {
    const q = (t + shift + i / n) % 1, out = 1 - (1 - q) ** 2, m = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x9fb4cc, emissiveIntensity: 0.75, roughness: 1, transparent: true, opacity: 0.88 * (1 - q) ** 0.7 * Math.min(1, q * 8 + 0.3), depthWrite: false });
    for (const [a, r] of [[i * 2.4, 1], [i * 2.4 + 2.2, 0.72], [i * 2.4 + 4.2, 0.8]]) {
      const s = size * (0.4 + 0.75 * q) * r, c = part(g, ball(s, 7), m, x + dx * out + Math.cos(a) * size * 0.55 * q, y + dy * out + Math.sin(a * 1.7) * size * 0.3 * q, z + dz * out + Math.sin(a) * size * 0.55 * q);
      c.castShadow = c.receiveShadow = false;
    }
  }
}
/** Boiling water, seen from above. */
const pool = (g: THREE.Object3D, t: number, r: number, y: number): THREE.Mesh => part(g, surface(36, 8, (u, v) => { const a = u * TURN; return [Math.cos(a) * r * v, y + 0.014 * Math.sin((u * 4 + t) * TURN + v * 9) * v, Math.sin(a) * r * v]; },
  [0x0a4fc0, 0x1f9dff, 0x7fe0ff, 0xf4fdff], (u, v) => 0.5 + 0.4 * Math.sin((v * 1.6 - t) * TURN + Math.sin(u * TURN * 3) * 1.2)), WET);
const rivets = (g: THREE.Object3D, n: number, r: number, y: number, size = 0.022): void => around(n, r, 0.1, (x, z) => part(g, ball(size, 4), BRASS, x, y, z));

export const steam: Model = [
  (g, t) => {
    const top = plinth(g, 0, STONES(SILVER));
    // Hot stones hold a pool; the embers show between them
    part(g, drum(0.33, 0.37, 0.12, 10), HOT, 0, top + 0.04);
    around(9, 0.325, 0.12, (x, z, a, i) => { part(g, rough(new THREE.BoxGeometry(0.14, 0.24 + (i % 3) * 0.05, 0.185, 2, 2, 2), 0.05, i), i % 2 ? STONE : DARK, x, top + 0.08, z).rotation.y = -a; });
    part(g, ring(0.275, 0.034), COPPER, 0, top + 0.215);
    pool(g, t, 0.27, top + 0.2);
    // The jet rises and sinks
    const h = 0.6 + 0.13 * wave(t);
    part(g, surface(18, 14, (u, v) => { const a = u * TURN, r = (0.1 * (1 - v) ** 2 + 0.05 + 0.075 * Math.max(0, v - 0.72) / 0.28 - 0.12 * Math.max(0, v - 0.93)) * (1 + 0.14 * Math.sin((v * 2 - t) * TURN + a * 3)); return [Math.cos(a) * r, top + 0.19 + h * v, Math.sin(a) * r]; },
      [0x1f8df8, 0x5fc8ff, 0xc8f4ff, 0xffffff], (u, v) => 0.15 + 0.6 * v + 0.2 * Math.sin((v * 3 - t * 2 + u * 2) * TURN)), WET);
    drops(g, t, FOAM, 9, [0, top + 0.15 + h, 0], 0.06, 0.25, 0.034);
    steamFrom(g, t, [0, top + 0.2 + h, 0], [0.03, 0.42, -0.03], 0.15, 5);
    steamFrom(g, t, [-0.17, top + 0.2, 0.17], [-0.08, 0.26, 0.08], 0.08, 3, 0.2);
    steamFrom(g, t, [0.17, top + 0.2, -0.17], [0.08, 0.26, -0.08], 0.08, 3, 0.5);
  },
  (g, t) => {
    const top = plinth(g, 1, STONES(SILVER)), f = facing(g, top);
    f.rotation.y -= 0.18;
    // A furnace of stone carries the boiler
    part(f, rough(drum(0.36, 0.42, 0.36, 8), 0.03, 2), DARK, 0, 0.17);
    part(f, lancet(0.4, 0.33), IRON, 0, 0.01, 0.405); part(f, lancet(0.3, 0.25), HOT, 0, 0.025, 0.415);
    blaze(f, t, 0.19, 0, 0.03, 0.4);
    for (const x of [-0.09, 0, 0.09]) part(f, new THREE.BoxGeometry(0.022, 0.27, 0.02), IRON, x, 0.13, 0.5);
    const y = 0.35;
    part(f, lathe([[0.26, 0], [0.35, 0.05], [0.385, 0.2], [0.385, 0.46], [0.34, 0.63], [0.22, 0.75], [0.11, 0.79], [0.1, 0.86], [0, 0.86]], 28), COPPER, 0, y);
    for (const h of [0.14, 0.52]) { part(f, ring(0.385, 0.026), BRASS, 0, y + h); rivets(f, 14, 0.408, y + h); }
    // A round window: the water boils behind it
    part(f, new THREE.TorusGeometry(0.185, 0.038, 8, 24), BRASS, 0, y + 0.335, 0.385);
    part(f, surface(24, 14, (u, v) => { const x = (u * 2 - 1), h = Math.sqrt(1 - x * x) * 0.175; return [x * 0.175, y + 0.335 + (v * 2 - 1) * h, 0.4]; }, [0x0a4fc0, 0x1f9dff, 0x5fc8ff, 0xf4fdff, 0xffd9a0],
      (u, v) => { const level = 0.62 + 0.06 * Math.sin((u * 1.5 + t) * TURN); return v > level + 0.06 ? 0.99 : v > level ? 0.75 : 0.12 + 0.35 * v + 0.12 * Math.sin((u * 3 + v * 3 - t) * TURN); }), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, side: THREE.DoubleSide }));
    for (let i = 0; i < 5; i++) { const q = (t + i * 0.618) % 1; part(f, ball(0.016 + 0.014 * q, 5), FOAM, -0.1 + i * 0.05, y + 0.22 + 0.17 * q, 0.41); }
    // Chimney on the left, valve on the top, a pipe of glowing water on the right
    part(f, horn([[-0.28, y + 0.45, -0.1], [-0.42, y + 0.6, -0.1], [-0.4, y + 0.88, -0.1], [-0.36, y + 1.12, -0.1]], 0.07, 0.085, 10, 16), RUST);
    part(f, ring(0.093, 0.026), BRASS, -0.36, y + 1.12, -0.1);
    part(f, horn([[0.3, y + 0.62, 0.06], [0.47, y + 0.66, 0.1], [0.485, y + 0.3, 0.12], [0.46, y - 0.12, 0.12], [0.34, y - 0.2, 0.1]], 0.042, 0.042, 9, 20), shiny(0x2f9dff, { emissiveIntensity: 0.6 }));
    for (const [px, py, pz] of [[0.32, 0.64, 0.07], [0.49, 0.42, 0.12], [0.47, 0.06, 0.12]]) part(f, ball(0.062, 7), BRASS, px, y + py, pz);
    const jump = 0.035 * Math.max(0, wave(t, 0.15));
    part(f, drum(0.075, 0.075, 0.1, 10), IRON, 0.02, y + 0.9 + jump);
    part(f, ring(0.115, 0.024), BRASS, 0.02, y + 0.97 + jump);
    steamFrom(f, t, [-0.35, y + 1.14, -0.1], [0.05, 0.42, 0], 0.17, 5);
    steamFrom(f, t, [0.02, y + 0.95, 0], [0.12, 0.4, 0], 0.11, 4, 0.1);
    steamFrom(f, t, [0.42, y + 0.68, 0.1], [0.15, 0.1, 0.05], 0.055, 3, 0.4);
  },
  (g, t) => {
    const top = plinth(g, 2, STONES(GOLD)), f = facing(g, top);
    // The furnace, with fire on every side
    part(g, rough(drum(0.34, 0.44, 0.52, 8), 0.03, 2), DARK, 0, top + 0.25);
    around(4, 0.375, 0, (x, z, a) => {
      const o = new THREE.Group();
      o.position.set(x, top, z);
      o.rotation.y = Math.PI / 2 - a;
      g.add(o);
      part(o, lancet(0.29, 0.43), IRON, 0, 0, 0.015); part(o, lancet(0.21, 0.34), HOT, 0, 0.01, 0.025); part(o, lancet(0.13, 0.2 + 0.04 * wave(t, a)), CORE, 0, 0.01, 0.035);
    });
    part(g, drum(0.39, 0.36, 0.08, 12), COPPER, 0, top + 0.54);
    part(g, ring(0.39, 0.024), BRASS, 0, top + 0.58);
    // A vessel of glass in which water boils
    const low = top + 0.58, high = 0.72;
    part(g, surface(36, 18, (u, v) => { const a = u * TURN, r = 0.25 + 0.012 * Math.sin((u * 3 + v * 2 - t) * TURN); return [Math.cos(a) * r, low + high * 0.9 * v, Math.sin(a) * r]; },
      [0xff9a4a, 0x2a7cf0, 0x1f9dff, 0x6fd4ff, 0xe8fbff], (u, v) => 0.04 + 0.72 * Math.min(1, v * 1.6) + 0.16 * Math.sin((u * 4 + v * 2.5 - t) * TURN)), WET);
    for (let i = 0; i < 16; i++) { const q = (t + i * 0.618) % 1, a = i * 2.4; part(g, ball(0.02 + 0.02 * q, 5), FOAM, Math.cos(a) * 0.262, low + 0.05 + high * 0.8 * q, Math.sin(a) * 0.262); }
    part(g, new THREE.CylinderGeometry(0.29, 0.29, high, 24, 1, true), shiny(0xbfeeff, { transparent: true, opacity: 0.2, depthWrite: false }), 0, low + high / 2).castShadow = false;
    around(6, 0.3, TURN / 24, (x, z) => part(g, horn([[x, low, z], [x * 1.05, low + high / 2, z * 1.05], [x, low + high, z]], 0.026, 0.026, 6), BRASS));
    part(g, lathe([[0.31, 0], [0.33, 0.05], [0.3, 0.17], [0.2, 0.29], [0.12, 0.34], [0, 0.35]], 24), COPPER, 0, low + high);
    part(g, ring(0.325, 0.028), BRASS, 0, low + high + 0.04);
    rivets(g, 14, 0.345, low + high + 0.04);
    // Three chimneys, bent outwards like horns
    const y = low + high - top;
    for (const [x, z, long, shift, wide] of [[-0.34, 0, 0.9, 0, 0.075], [0.06, -0.12, 1.08, 0.33, 0.085], [0.36, -0.02, 0.68, 0.66, 0.07]]) {
      const e: Point = [x, y + long, z];
      part(f, horn([[x * 0.35, y + 0.2, z], [x * 0.55, y + 0.42, z], [x * 1.22, y + long * 0.62, z], e], wide * 0.85, wide * 1.15, 10, 18), RUST);
      part(f, ring(wide * 1.2, 0.027), BRASS, ...e);
      part(f, ring(wide * 1.08, 0.022), BRASS, x * 1.13, y + long * 0.68, z);
      steamFrom(f, t, [x, y + long, z], [x * 0.25, 0.3, 0], 0.15, 5, shift);
    }
    // The flywheel in front on the right, driven by a rod from the piston on the left
    const wheel = new THREE.Group(), a = t * TURN;
    wheel.position.set(0.27, 0.62, 0.38);
    f.add(wheel);
    part(wheel, new THREE.TorusGeometry(0.235, 0.04, 8, 28), IRON);
    part(wheel, new THREE.TorusGeometry(0.235, 0.018, 6, 28), BRASS, 0, 0, 0.035);
    for (let i = 0; i < 3; i++) part(wheel, new THREE.BoxGeometry(0.036, 0.44, 0.03), BRASS).rotation.z = -a + (i * Math.PI) / 3;
    part(wheel, new THREE.CylinderGeometry(0.06, 0.06, 0.1, 10).rotateX(Math.PI / 2), COPPER);
    const px = Math.sin(a) * 0.14, py = Math.cos(a) * 0.14, head = 0.62 + py * 0.9;
    part(wheel, ball(0.036, 6), COPPER, px, py, 0.05);
    part(f, new THREE.CylinderGeometry(0.075, 0.075, 0.36, 12), COPPER, -0.27, 0.42, 0.36);
    for (const h of [0.26, 0.6]) part(f, ring(0.078, 0.022), BRASS, -0.27, h, 0.36);
    part(f, new THREE.CylinderGeometry(0.03, 0.03, 0.4, 8), SILVER, -0.27, head, 0.36);
    part(f, ball(0.05, 7), BRASS, -0.27, head + 0.2, 0.36);
    part(f, horn([[-0.27, head + 0.2, 0.4], [0.27 + px, 0.62 + py, 0.45]], 0.026, 0.026, 6, 4), SILVER);
    steamFrom(f, t, [-0.38, 0.35, 0.36], [-0.12, 0.08, 0.05], 0.06, 3, 0.3);
    bubbles(g, t, FOAM, low + high * 0.9, 0.2);
  },
];
