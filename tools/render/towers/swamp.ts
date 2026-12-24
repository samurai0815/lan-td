// Swamp: a bog with mushrooms, a crooked hut on stilts, and a hollow tree that drinks from a whirlpool.
import * as THREE from 'three';
import { ball, drum, glow, horn, matte, part, shiny, TURN } from '../parts.ts';
import { rough } from '../studio.ts';
import { around, bubbles, facing, GOLD, lancet, lathe, painted, plinth, puffs, SILVER, surface, wave, type Model } from './kit.ts';

const MUD = matte(0x6a5640), DARK = matte(0x44403a), BARK = matte(0x6e5a48), PALE = matte(0x927a5e), MOSS = matte(0x71913a), FERN = matte(0x3d6648, { side: THREE.DoubleSide }), WOOD = matte(0x80664c);
const LIGHT = glow(0xb4ff5a), WISP = glow(0xeaffb0), SLIME = shiny(0x5fae3a), CAP = shiny(0x2fae98, { emissiveIntensity: 0.45, roughness: 0.4 }), WET = painted(0x0c3a28);
const STONES = (trim: THREE.Material) => ({ stone: MUD, dark: DARK, trim, glow: LIGHT });
type Point = [number, number, number];

/** Murky water that turns slowly; green scum winds into the middle. */
const bog = (g: THREE.Object3D, t: number, r: number, y: number, deep = 0, arms = 3): THREE.Mesh => part(g, surface(40, 8, (u, v) => {
  const a = u * TURN; return [Math.cos(a) * r * v, y - deep * (1 - v) ** 2, Math.sin(a) * r * v];
}, deep ? [0xd8ff80, 0x4aa04a, 0x1a5a50, 0x2f8a5a, 0xa8d850] : [0x1c5a50, 0x237058, 0x3f8f4c, 0x9ccc4c], (u, v) => (deep ? Math.min(0.55, v * 0.9) : 0.3) + 0.34 * Math.sin((u + t / arms) * arms * TURN + v * 6) * (0.3 + 0.7 * v)), WET);
function mushroom(g: THREE.Object3D, x: number, y: number, z: number, h: number, r: number, bend: number): void {
  const o = new THREE.Group();
  o.position.set(x, y, z);
  g.add(o);
  part(o, horn([[0, 0, 0], [bend * 0.7, h * 0.5, 0], [bend, h, 0]], r * 0.24, r * 0.17, 7), PALE);
  const cap = new THREE.Group();
  cap.position.set(bend, h, 0);
  cap.rotation.z = -bend * 1.4;
  o.add(cap);
  part(cap, lathe([[r * 0.2, -0.01], [r * 0.95, -r * 0.12], [r, 0], [r * 0.85, r * 0.3], [r * 0.45, r * 0.58], [0, r * 0.68]], 14), CAP);
  part(cap, drum(r * 0.9, r * 0.3, r * 0.1, 14), LIGHT, 0, -r * 0.13);
  for (let i = 0; i < 5; i++) part(cap, ball(r * 0.12, 4).scale(1, 0.5, 1), WISP, Math.cos(i * 1.26 + 0.3) * r * 0.66, r * 0.44, Math.sin(i * 1.26 + 0.3) * r * 0.66);
}
const pad = (g: THREE.Object3D, x: number, y: number, z: number, r: number, turn: number): THREE.Mesh => part(g, new THREE.CylinderGeometry(r, r * 0.9, 0.02, 12, 1, false, turn, TURN * 0.87), MOSS, x, y, z);
/** A strip of moss that hangs down and swings. */
const beard = (g: THREE.Object3D, t: number, x: number, y: number, z: number, long: number, w: number, shift: number): THREE.Mesh => part(g, surface(3, 6, (u, v) => {
  const wide = w * (1 - 0.75 * v) * (1 - 0.25 * (Math.round(u * 3) % 2) * v), s = 0.05 * wave(t, shift - v * 0.25) * v; return [x + (u - 0.5) * wide + s, y - long * v * (1 - 0.18 * (Math.round(u * 3) % 2)), z + s * 0.5];
}, [0x6f9a40, 0x54803a, 0x3c6238], (_u, v) => v), painted(0, { roughness: 0.9 }));
/** Lights that wander over the bog. */
const wisps = (g: THREE.Object3D, t: number, n: number, r: number, y: number, up: number): void => around(n, r, (t * TURN) / n, (x, z, a) => {
  const h = y + up * Math.sin(a * 2);
  part(g, ball(0.034, 6), WISP, x, h, z);
  part(g, ball(0.065, 6), glow(0xb4ff5a, 0.4), x, h, z);
});

export const swamp: Model = [
  (g, t) => {
    const top = plinth(g, 0, STONES(SILVER));
    part(g, rough(new THREE.TorusGeometry(0.31, 0.085, 5, 13).rotateX(Math.PI / 2), 0.05, 3), MUD, 0, top + 0.02);
    bog(g, t, 0.29, top + 0.05);
    bubbles(g, t, SLIME, top + 0.06, 0.24);
    const f = facing(g, top + 0.03);
    mushroom(f, -0.12, 0, -0.1, 0.55, 0.23, -0.08);
    mushroom(f, 0.17, 0, -0.08, 0.32, 0.14, 0.07);
    mushroom(f, -0.27, 0, 0.12, 0.17, 0.09, -0.03);
    for (let i = 0; i < 5; i++) { // reeds
      const x = [0.03, 0.12, 0.26, 0.32, -0.3][i], h = [0.85, 0.98, 0.78, 0.55, 0.62][i], s = 0.03 * wave(t, i * 0.17) + (i - 2) * 0.012, z = -0.23 + (i % 2) * 0.05;
      part(f, horn([[x, 0, z], [x + s * 0.4, h * 0.5, z], [x + s * 1.5, h, z]], 0.018, 0.013, 5), FERN);
      part(f, horn([[x + s * 0.9, h * 0.76, z], [x + s * 1.4, h * 0.96, z]], 0.036, 0.03, 6), BARK);
      part(f, horn([[x, 0, z], [x + 0.06, h * 0.4, z + 0.03], [x + (i % 2 ? 0.17 : -0.15), h * 0.55, z + 0.05]], 0.026, 0.005, 4), MOSS);
    }
    pad(g, 0.2, top + 0.065, 0.14, 0.085, 0.5); pad(g, 0.06, top + 0.065, 0.23, 0.06, 2);
    wisps(g, t, 2, 0.33, top + 0.5, 0.06);
  },
  (g, t) => {
    const top = plinth(g, 1, STONES(SILVER));
    part(g, rough(new THREE.TorusGeometry(0.4, 0.07, 5, 14).rotateX(Math.PI / 2), 0.05, 3), MUD, 0, top + 0.01);
    bog(g, t, 0.38, top + 0.04, 0, 4);
    bubbles(g, t, SLIME, top + 0.05, 0.32);
    pad(g, 0.3, top + 0.055, 0.14, 0.08, 1); pad(g, 0.06, top + 0.055, 0.33, 0.07, 3);
    const h = new THREE.Group(); // the hut stands a little askew
    h.position.y = top;
    h.rotation.y = 0.12;
    g.add(h);
    for (const [x, z, i] of [[1, 1, 0], [1, -1, 1], [-1, 1, 2], [-1, -1, 3]]) {
      part(h, horn([[x * 0.31, -0.02, z * 0.31], [x * 0.25, 0.22, z * 0.22], [x * 0.21, 0.52, z * 0.24]], 0.05, 0.035, 5), BARK);
      part(h, horn([[x * 0.31, 0.02, z * 0.31], [x * 0.38, 0.05, z * 0.36]], 0.04, 0.01, 5), BARK).name = String(i);
    }
    part(h, rough(new THREE.BoxGeometry(0.72, 0.06, 0.72, 4, 1, 4), 0.03, 2), WOOD, 0, 0.52);
    // Walls of upright boards that lean outwards
    const walls = part(h, rough(new THREE.CylinderGeometry(0.4, 0.33, 0.44, 4, 3).rotateY(Math.PI / 4), 0.03, 5), BARK, 0, 0.77);
    walls.rotation.z = 0.05;
    for (const side of [0, 1]) for (let i = 0; i < 4; i++) {
      const o = new THREE.Group();
      o.rotation.y = side * Math.PI / 2;
      h.add(o);
      part(o, rough(new THREE.BoxGeometry(0.055, 0.45, 0.035, 1, 2, 1), 0.02, i + side * 5), i % 2 ? WOOD : PALE, (i - 1.5) * 0.155, 0.77, 0.27).rotation.x = 0.1;
    }
    const front = new THREE.Group(); // door on the left, window on the right
    h.add(front);
    part(front, lancet(0.21, 0.36), DARK, 0, 0.56, 0.3).rotation.x = 0.1;
    part(front, lancet(0.14, 0.29), LIGHT, 0, 0.57, 0.31).rotation.x = 0.1;
    const win = new THREE.Group();
    win.rotation.y = Math.PI / 2;
    h.add(win);
    part(win, new THREE.CircleGeometry(0.125, 7), DARK, 0, 0.79, 0.305).rotation.x = 0.08;
    part(win, new THREE.CircleGeometry(0.09, 7), LIGHT, 0, 0.79, 0.315).rotation.x = 0.08;
    part(win, new THREE.BoxGeometry(0.025, 0.2, 0.02), BARK, 0, 0.79, 0.325);
    // Heavy thatch like a sunken haystack: wide, low, without a point, and moss grows down from the top
    const roof = (u: number, v: number): Point => {
      const a = u * TURN, sag = 1 + 0.07 * Math.sin(a * 2 + 0.6) + 0.04 * Math.sin(a * 5), ragged = v > 0.99 ? 0.045 * Math.sin(u * 151) : 0, step = 0.028 * Math.sin(v * 3 * TURN);
      return [Math.cos(a) * 0.56 * v ** 0.8 * sag, 1.5 - 0.56 * v ** 1.9 - 0.05 * Math.cos(a * 2) * (1 - v) + step + ragged - 0.07 * Math.max(0, Math.sin(a * 2 + 0.6)) * v, Math.sin(a) * 0.52 * v ** 0.8 * sag];
    };
    part(h, surface(60, 18, roof, [0x4a4a2c, 0x746a3c, 0xa39452, 0x7f9a44, 0x5a8a3c, 0x3f6e3a], (u, v) => {
      const moss = v < 0.5 + 0.16 * Math.sin(u * TURN * 3) + 0.1 * Math.sin(u * TURN * 7); return moss ? 0.72 + 0.2 * Math.sin(u * 60 + v * 9) : 0.24 + 0.16 * Math.sin(u * 190) - 0.12 * Math.cos(v * 3 * TURN);
    }), painted(0, { roughness: 0.95, flatShading: true }));
    for (const [u, v, r] of [[0.16, 0.5, 0.13], [0.3, 0.72, 0.1], [0.02, 0.6, 0.12], [0.6, 0.3, 0.14]]) part(h, rough(new THREE.IcosahedronGeometry(r, 1), 0.06, r * 90).scale(1.2, 0.5, 1), MOSS, ...roof(u, v));
    for (const [u, v, k] of [[0.33, 0.55, 1], [0.38, 0.72, 0.7], [0.07, 0.8, 0.75]]) { const [x, y, z] = roof(u, v); mushroom(h, x, y - 0.02, z, 0.1 * k, 0.09 * k, 0); }
    for (let i = 0; i < 9; i++) { const [x, y, z] = roof(((i * 0.7 - 0.9) / TURN + 1) % 1, 0.96); beard(h, t, x, y, z, 0.13 + (i % 3) * 0.08, 0.1, i * 0.3); }
    part(h, horn([[0.2, 1.1, -0.2], [0.24, 1.36, -0.22], [0.2, 1.55, -0.21]], 0.06, 0.075, 6), DARK);
    puffs(h, t, 0x9fd06a, 1.58, 0.2, -0.21, 0.08);
    for (const x of [-0.07, 0.07]) part(h, horn([[x, 0, 0.48], [x, 0.54, 0.36]], 0.018, 0.018, 4), WOOD);
    for (let i = 0; i < 4; i++) part(h, new THREE.BoxGeometry(0.17, 0.03, 0.03), PALE, 0, 0.1 + i * 0.12, 0.465 - i * 0.027);
    wisps(g, t, 3, 0.44, top + 0.35, 0.05);
  },
  (g, t) => {
    const top = plinth(g, 2, STONES(GOLD)), f = facing(g, top);
    part(g, rough(new THREE.TorusGeometry(0.41, 0.075, 5, 16).rotateX(Math.PI / 2), 0.05, 3), MUD, 0, top + 0.01);
    bog(g, t, 0.4, top + 0.05, 0.05, 4);
    bubbles(g, t, SLIME, top + 0.06, 0.36);
    f.scale.set(0.96, 0.94, 0.96); // or its shadow leaves the picture
    // The trunk is a bundle of twisted strands that stand on roots like legs
    const strand = (i: number, n: number, twist: number): Point[] => [0, 0.16, 0.4, 0.72, 1.05, 1.36, 1.6].map((h, k): Point => {
      const a = (i / n) * TURN + twist * h, r = [0.46, 0.4, 0.28, 0.17, 0.125, 0.12, 0.15][k]; return [Math.cos(a) * r, h - 0.04, Math.sin(a) * r];
    });
    for (let i = 0; i < 7; i++) part(f, horn(strand(i, 7, 0.95), 0.075, 0.07, 6, 22), [BARK, PALE, WOOD][i % 3]);
    part(f, new THREE.CylinderGeometry(0.11, 0.2, 1.2, 8), DARK, 0, 0.95);
    // Something shines in the hollow
    const hole = new THREE.Group();
    hole.position.set(0, 0.62, 0.31);
    hole.rotation.x = -0.12;
    f.add(hole);
    part(hole, surface(24, 6, (u, v) => { const a = u * TURN; return [Math.cos(a) * 0.115 * v, Math.sin(a) * 0.215 * v, 0]; }, [0xf6ffd0, 0xc8ff60, 0x5fc040, 0x1c5a3c], (u, v) => v * 0.8 + 0.2 * Math.sin((u * 2 + t) * TURN - v * 5) * v), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, side: THREE.DoubleSide }));
    part(hole, new THREE.TorusGeometry(1, 0.2, 6, 18).scale(0.13, 0.235, 0.18), PALE);
    for (const [a, from, to] of [[0.2, 0.95, 1.5], [-0.75, 0.55, 1.25], [0.85, 0.6, 1.2]]) { // sap that shines through the bark
      part(f, horn(Array.from({ length: 6 }, (_, i): Point => { const h = from + ((to - from) * i) / 5, b = a + 0.17 * Math.sin(i * 2.1 + a * 3), r = 0.205 + 0.14 * Math.max(0, 1 - h) ** 1.2; return [Math.sin(b) * r, h, Math.cos(b) * r]; }), 0.024, 0.01, 5, 14), LIGHT);
    }
    // Branches, bent and bare, with clouds of leaves on some of them
    const boughs: [Point[], number][] = [
      [[[0, 1.45, 0], [-0.13, 1.68, 0.03], [-0.36, 1.78, 0.06], [-0.44, 2.0, 0.04], [-0.36, 2.2, 0]], 0.095],
      [[[0, 1.45, 0], [0.12, 1.72, 0], [0.3, 1.9, 0.05], [0.47, 1.93, 0.08], [0.5, 2.1, 0.05]], 0.09],
      [[[0, 1.45, 0], [-0.02, 1.8, -0.05], [0.08, 2.08, -0.06], [0.02, 2.36, -0.03], [0.14, 2.52, 0]], 0.1],
      [[[-0.1, 1.68, 0], [-0.17, 1.95, 0.05], [-0.1, 2.15, 0.1], [-0.2, 2.35, 0.1]], 0.06],
      [[[0.15, 1.75, 0], [0.2, 2.0, -0.1], [0.32, 2.2, -0.08]], 0.06],
      [[[-0.3, 1.76, 0.06], [-0.46, 1.8, 0.12], [-0.52, 1.95, 0.12], [-0.6, 2.06, 0.1]], 0.05], // these reach out of the leaves
      [[[0.38, 1.92, 0.06], [0.5, 1.8, 0.1], [0.58, 1.88, 0.12], [0.6, 2.02, 0.1]], 0.045],
      [[[0.08, 2.36, 0], [0.2, 2.5, 0.05], [0.18, 2.66, 0.05], [0.27, 2.76, 0.03]], 0.05],
      [[[-0.3, 2.1, 0.02], [-0.42, 2.26, 0.05], [-0.38, 2.42, 0.05], [-0.46, 2.52, 0.04]], 0.05],
    ];
    for (const [points, r] of boughs) part(f, horn(points, r, 0.014, 6, 16), BARK);
    for (const [x, y, z, r] of [[-0.33, 2.17, 0, 0.2], [0.38, 2.12, 0.02, 0.18], [0.08, 2.46, -0.02, 0.23], [-0.14, 2.36, 0.08, 0.15], [0.24, 2.28, -0.08, 0.15]]) {
      part(f, rough(new THREE.IcosahedronGeometry(r, 1), 0.09, r * 40).scale(1.1, 0.5, 0.9), FERN, x, y, z);
      part(f, rough(new THREE.IcosahedronGeometry(r * 0.75, 1), 0.07, r * 60).scale(1.1, 0.45, 0.9), MOSS, x, y + r * 0.28, z);
    }
    for (const [x, y, z, long, w] of [[-0.42, 2.08, 0.08, 0.62, 0.11], [-0.28, 2.02, 0.14, 0.4, 0.1], [-0.35, 1.78, 0.09, 0.42, 0.09], [0.46, 2.04, 0.1, 0.66, 0.11], [0.33, 2.02, 0.12, 0.42, 0.1], [0.4, 1.94, 0.1, 0.4, 0.08], [0.02, 2.36, 0.16, 0.34, 0.1], [-0.12, 2.28, 0.18, 0.3, 0.09], [0.18, 2.34, 0.13, 0.3, 0.09]]) beard(f, t, x, y, z, long, w, x * 2 + y);
    // Vines reach out of the water
    for (const [a, high, s] of [[0.15, 0.62, 1], [2.85, 0.78, -1], [1.25, 0.34, 1]]) {
      const at = (r: number, h: number, by: number): Point => { const w = 0.07 * wave(t, h + a) * h; return [Math.cos(a + by) * r + w, h, Math.sin(a + by) * r + w * 0.3]; };
      part(f, horn([at(0.36, 0, 0), at(0.44, high * 0.35, 0.05 * s), at(0.42, high * 0.75, 0.25 * s), at(0.48, high, 0.1 * s), at(0.5, high * 0.9, -0.1 * s), at(0.46, high * 0.78, -0.08 * s)], 0.055, 0.012, 7, 20), SLIME);
    }
    mushroom(f, -0.27, 0.78, 0.15, 0.09, 0.09, -0.07); mushroom(f, 0.2, 1.05, 0.12, 0.08, 0.075, 0.06); mushroom(f, -0.17, 1.3, 0.1, 0.07, 0.065, -0.05);
    pad(g, 0.36, top + 0.07, 0.2, 0.08, 1); pad(g, 0.2, top + 0.07, 0.36, 0.07, 4);
    wisps(g, t, 4, 0.46, top + 1.15, 0.12);
    wisps(g, t, 3, 0.4, top + 0.4, 0.06);
  },
];
