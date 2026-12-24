// Sandstorm: a whirl that rises from a buried urn, a giant hourglass, and a storm that carries a ruined temple.
import * as THREE from 'three';
import { ball, drum, forward, glow, horn, matte, part, ring, shiny, TURN } from '../parts.ts';
import { rough } from '../studio.ts';
import { around, facing, GOLD, lathe, lean, painted, plinth, SILVER, surface, wave, type Model } from './kit.ts';

const STONE = matte(0xc99c60), DARK = matte(0x8a663e), PALE = matte(0xe6c890), CLAY = matte(0xb4643c, { flatShading: false }), SAND = matte(0xf0c470, { flatShading: false, emissive: 0x8a5a18, emissiveIntensity: 0.6 });
const WIND = glow(0x5ff0dc), CORE = glow(0xe0fff8), DUST = painted(0x4a3208, { roughness: 0.9 }), AMBER = glow(0xffe6a8);
const YELLOW = [0xb9813a, 0xe0ae58, 0xf6d48a, 0xfff0c4];
const STONES = (trim: THREE.Material) => ({ stone: STONE, dark: DARK, trim, glow: WIND });
type Line = (v: number) => number;

const STORM = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, side: THREE.DoubleSide, transparent: true, opacity: 0.5, depthWrite: false }), GRAIN = [0x9c6a30, 0xd9a552, 0xf3cd80, 0xfff2cc].map((c) => glow(c));
const chance = (n: number) => { const v = Math.sin(n * 127.1) * 43758.5; return v - Math.floor(v); };
/** A funnel of sand that turns: `arms` sheets wind up `turns` times, each one sticks out over the next. Light and shade are painted on. */
function funnel(g: THREE.Object3D, t: number, arms: number, turns: number, y0: number, high: number, r: Line, sway: Line = () => 0): void {
  const place = (u: number, v: number) => (((v * turns - u) * arms + t) % 1 + arms) % 1, sheet = (u: number, v: number) => { const p = place(u, v); return p < 0.8 ? p / 0.8 : (1 - p) / 0.2; };
  const at = (u: number, v: number, far: number): [number, number, number] => [Math.cos(u * TURN) * far + sway(v), y0 + high * v, Math.sin(u * TURN) * far + sway(v + 0.2)];
  const shade = [0x7a4a1c, 0xb87a34, 0xe6ae56, 0xffd98c, 0xfff4d0];
  part(g, surface(56, 150, (u, v) => at(u, v + 0.035 * Math.sin((u * 3 + t) * TURN) * v ** 6, r(v) * (0.86 + 0.24 * sheet(u, v))), shade,
    (u, v) => -0.02 + 0.72 * sheet(u, v) ** 1.3 + 0.17 * Math.cos(u * TURN - 1.9) + 0.09 * Math.sin((u * 5 + v * 3 + t) * TURN)), STORM).castShadow = true;
  // Thousands of grains hide its surface; they are dense on the sheets, thin outside, and fly round once
  GRAIN.forEach((m, tone) => {
    const p: number[] = [], count = Math.round(high * 420);
    for (let i = 0; i < count; i++) {
      const n = i * 4 + tone, v = chance(n) ** 0.8, start = chance(n + 0.3), u = (start + t) % 1, wild = chance(n + 0.6) ** 3, s = 0.009 + 0.016 * chance(n + 0.8);
      const [x, y, z] = at(u, Math.min(1.04, v + 0.03 * wild), r(v) * (0.95 + 0.14 * sheet(u, v) + 0.5 * wild) + 0.03 * wild);
      // a triangle across the view, stretched along its flight
      const a = u * TURN, dx = -Math.sin(a) * s * 2.2, dz = Math.cos(a) * s * 2.2;
      p.push(x - dx, y - s * 0.6, z - dz, x + dx, y - s * 0.2, z + dz, x, y + s, z);
    }
    const grain = new THREE.BufferGeometry();
    grain.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    m.side = THREE.DoubleSide;
    part(g, grain, m);
  });
  part(g, surface(40, 10, (u, v) => { const [x, , z] = at(u, 1, r(1) * v * 0.98); return [x, y0 + high * (0.86 + 0.13 * v * v), z]; }, shade, (u, v) => 0.12 + 0.4 * v + 0.25 * Math.sin((u * arms + t) * TURN + v * 7)), STORM); // look into its mouth
}
/** Bands of wind that wind up around the axis. */
function bands(g: THREE.Object3D, t: number, n: number, turns: number, y0: number, high: number, r: Line, thick: number, m: THREE.Material, sway: Line = () => 0): void {
  for (let i = 0; i < n; i++) part(g, horn(Array.from({ length: 12 }, (_, k): [number, number, number] => {
    const v = 0.12 + (k / 11) * 0.8, a = (i / n + t / n + v * turns) * TURN; return [Math.cos(a) * r(v) + sway(v), y0 + high * v, Math.sin(a) * r(v) + sway(v + 0.2)];
  }), thick * 0.4, thick, 5, 44), m);
}
const dune = (g: THREE.Object3D, r: number, y: number, h: number, turn = 0): THREE.Mesh => part(g, surface(32, 8, (u, v) => {
  const a = -u * TURN, wave = 0.5 + 0.5 * Math.sin(a * 2 + turn); return [Math.cos(a) * r * v, y + h * (1 - v ** 2) * (0.45 + 0.55 * wave * v) + 0.014 * Math.sin(v * 16 + a) * (1 - v), Math.sin(a) * r * v];
}, [0xf6d48a, 0xe8bf70, 0xcf9c52], (_u, v) => v), painted(0, { roughness: 0.95 }));
const column = (g: THREE.Object3D, x: number, y: number, z: number, h: number, r: number, cap = true): THREE.Group => {
  const o = new THREE.Group();
  o.position.set(x, y, z);
  g.add(o);
  part(o, drum(r * 1.35, r * 1.4, 0.05, 6), DARK, 0, 0.02);
  part(o, rough(new THREE.CylinderGeometry(r * 0.88, r, h, 8, 3).translate(0, h / 2, 0), r * 0.3, h * 9), PALE);
  if (cap) part(o, drum(r * 1.45, r * 1.05, 0.07, 6), STONE, 0, h + 0.02);
  return o;
};
/** Grains that fly along with it. */
const grains = (g: THREE.Object3D, t: number, n: number, y0: number, high: number, r: Line): void => {
  for (let i = 0; i < n; i++) { const v = (t + i * 0.618) % 1, a = (i * 0.382 + v * 1.3) * TURN, s = Math.sin(v * Math.PI); part(g, new THREE.TetrahedronGeometry(0.042 * s + 0.006), i % 4 ? PALE : WIND, Math.cos(a) * r(v) * 1.18, y0 + high * v, Math.sin(a) * r(v) * 1.18); }
};

export const sandstorm: Model = [
  (g, t) => {
    const top = plinth(g, 0, STONES(SILVER)), f = facing(g, top);
    dune(g, 0.37, top - 0.02, 0.15, 1);
    const urn = new THREE.Group();
    urn.position.set(0, 0.0, 0);
    urn.rotation.set(0.1, 0, -0.2);
    f.add(urn);
    part(urn, lathe([[0.08, 0], [0.19, 0.1], [0.225, 0.22], [0.17, 0.35], [0.095, 0.41], [0.1, 0.44], [0.135, 0.48], [0.11, 0.48], [0.07, 0.42]], 18), CLAY);
    part(urn, ring(0.222, 0.018), WIND, 0, 0.23);
    part(urn, ring(0.18, 0.016), PALE, 0, 0.335);
    for (const s of [-1, 1]) part(urn, horn([[s * 0.1, 0.42, 0], [s * 0.21, 0.43, 0], [s * 0.2, 0.31, 0]], 0.022, 0.02, 6), CLAY);
    const w = new THREE.Group();
    w.position.set(0.09, 0.42, 0.04);
    f.add(w);
    const r: Line = (v) => 0.05 + 0.22 * v ** 1.3;
    funnel(w, t, 2, 2.4, 0, 0.6, r, (v) => 0.05 * Math.sin((v * 0.8 + t) * TURN) * v);
    bands(w, t, 2, 1.2, 0, 0.6, (v) => r(v) * 1.35, 0.018, WIND);
    grains(w, t, 9, 0, 0.66, r);
    const c = column(f, -0.27, 0.0, -0.12, 0.42, 0.055, false); c.rotation.z = 0.16;
    column(f, 0.3, -0.02, 0.1, 0.14, 0.055, false).rotation.z = -0.3;
  },
  (g, t) => {
    const top = plinth(g, 1, STONES(SILVER));
    part(g, rough(drum(0.4, 0.42, 0.12, 8), 0.02), STONE, 0, top + 0.05);
    dune(g, 0.39, top + 0.1, 0.05);
    // Two bulbs of glass that share a narrow waist
    const y = top + 0.13, glass = shiny(0x6fe8dc, { transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide });
    part(g, lathe([[0.17, 0], [0.27, 0.1], [0.285, 0.24], [0.2, 0.42], [0.05, 0.55], [0.05, 0.6], [0.2, 0.73], [0.285, 0.91], [0.27, 1.05], [0.17, 1.15]], 28), glass, 0, y).castShadow = false;
    part(g, lathe([[0, 0.02], [0.16, 0.02], [0.25, 0.1], [0.262, 0.17], [0.15, 0.25], [0, 0.36]], 20), SAND, 0, y);
    part(g, surface(32, 6, (u, v) => { const a = u * TURN, r = 0.235 * v; return [Math.cos(a) * r, y + 0.86 - 0.12 * (1 - v) ** 1.5, Math.sin(a) * r]; }, YELLOW, (u, v) => 0.5 + 0.4 * Math.sin((u * 3 + t) * TURN + v * 8)), DUST);
    part(g, lathe([[0.03, 0.57], [0.17, 0.73], [0.235, 0.86]], 20), SAND, 0, y);
    part(g, new THREE.CylinderGeometry(0.02, 0.028, 0.34, 6), glow(0xffe09a), 0, y + 0.45);
    for (let i = 0; i < 6; i++) { const q = (t + i / 6) % 1, a = i * 2.4; part(g, ball(0.024, 4), glow(0xfff0c4), Math.cos(a) * 0.17 * q, y + 0.36 - 0.13 * q, Math.sin(a) * 0.17 * q); }
    // Posts, bent inwards like the glass
    around(4, 0.36, TURN / 8, (x, z) => {
      if (x + z > 0.3) return; // none in front of the glass
      part(g, horn([[x, top + 0.08, z], [x * 0.93, top + 0.42, z * 0.93], [x * 0.72, top + 0.7, z * 0.72], [x * 0.93, top + 0.98, z * 0.93], [x, top + 1.34, z]], 0.058, 0.055, 6, 18), PALE);
      for (const h of [0.14, 1.26]) part(g, drum(0.09, 0.09, 0.07, 6), DARK, x, top + h, z);
    });
    part(g, rough(drum(0.45, 0.4, 0.13, 8), 0.02), STONE, 0, top + 1.36);
    part(g, drum(0.455, 0.455, 0.03, 8), SILVER, 0, top + 1.43);
    part(g, rough(drum(0.27, 0.36, 0.12, 8), 0.02), PALE, 0, top + 1.5);
    around(8, 0.415, 0, (x, z, a) => { part(g, new THREE.BoxGeometry(0.03, 0.07, 0.09), WIND, x * 1.03, top + 1.36, z * 1.03).rotation.y = -a; });
    // The wind turns around the waist
    for (const [r, tilt, way] of [[0.42, 0.22, 1], [0.34, -0.25, -1]]) {
      const o = new THREE.Group();
      o.position.y = y + 0.575;
      o.rotation.set(tilt, 0, -tilt);
      g.add(o);
      around(3, 0, (way * t * TURN) / 3, (_x, _z, a) => part(o, horn(Array.from({ length: 7 }, (_, k): [number, number, number] => { const b = a + way * k * 0.21; return [Math.cos(b) * r, 0, Math.sin(b) * r]; }), 0.006, 0.03, 6, 14), way > 0 ? WIND : AMBER));
    }
    funnel(g, t, 2, 1.6, top + 1.54, 0.36, (v) => 0.07 + 0.17 * v ** 1.4);
  },
  (g, t) => {
    const top = plinth(g, 2, STONES(GOLD)), f = facing(g, top);
    dune(g, 0.43, top - 0.02, 0.24);
    // What is left of the temple on the ground
    for (const [x, z, h, by] of [[-0.41, 0, 0.5, 0.06], [0.41, 0, 0.32, -0.12], [0, -0.42, 0.62, 0]]) column(f, x, -0.03, z, h, 0.068, h > 0.4).rotation.z = by;
    const sway: Line = (v) => 0.055 * Math.sin((v * 0.9 + t) * TURN) * Math.sin(Math.min(1, v * 1.2) * 1.57), r: Line = (v) => 0.085 + 0.06 * v + 0.29 * v ** 2.4;
    const high = 2.08;
    // The heart of the storm floats in its mouth
    const eye = new THREE.Group();
    eye.position.set(sway(0.95), top + 2.28 + 0.03 * wave(t), sway(1.15));
    g.add(eye);
    part(eye, new THREE.OctahedronGeometry(1).scale(0.13, 0.27, 0.13), shiny(0x2fe0cc, { flatShading: true, emissiveIntensity: 0.8 })).rotation.y = (t * TURN) / 4;
    forward(part(eye, new THREE.OctahedronGeometry(1).scale(0.055, 0.14, 0.055), CORE), 0.2);
    part(eye, ball(0.21, 10), glow(0x7ff5e4, 0.25));
    funnel(g, t, 2, 5.5, top + 0.05, high, r, sway);
    bands(g, t, 3, 1.5, top + 0.1, high - 0.1, (v) => r(v) * 1.3, 0.024, WIND, sway);
    bands(g, t + 0.5, 3, 1.3, top + 0.1, high - 0.2, (v) => r(v) * 1.45, 0.018, AMBER, sway);
    grains(g, t, 22, top + 0.1, high, r);
    // Dust on the ground
    for (let i = 0; i < 9; i++) { const q = (t + i * 0.618) % 1, a = i * 2.4 + q * 2, far = 0.16 + 0.26 * q; part(g, ball(0.06 + 0.07 * q, 6).scale(1, 0.7, 1), glow(i % 2 ? 0xf2cc84 : 0xffe2a6, 0.75 * Math.sin(q * Math.PI)), Math.cos(a) * far, top + 0.12 + 0.1 * q, Math.sin(a) * far); }
    // Pieces of it that the storm has torn off
    const carried = (v: number, n: number, turn: number, make: (o: THREE.Group) => void): void => around(n, r(v) + 0.09, (t * TURN) / n + turn, (x, z, a) => {
      const o = new THREE.Group();
      o.position.set(x + sway(v), top + 0.05 + high * v + 0.03 * wave(a / TURN), z + sway(v + 0.2));
      o.rotation.set(0.35, -a, 0.3);
      g.add(o);
      make(o);
    });
    carried(0.83, 2, 0.5, (o) => { // an arch
      for (const s of [-1, 1]) part(o, rough(new THREE.BoxGeometry(0.09, 0.2, 0.08), 0.02, s), PALE, 0, -0.05, s * 0.11);
      part(o, rough(new THREE.BoxGeometry(0.11, 0.08, 0.36), 0.025, 2), STONE, 0, 0.08);
    });
    carried(0.62, 3, 1.2, (o) => { column(o, 0, -0.14, 0, 0.22, 0.055); });
    carried(0.4, 3, 0, (o) => part(o, rough(new THREE.BoxGeometry(0.12, 0.1, 0.14), 0.04, 2), PALE));
    around(6, 0.33, 0.3, (x, z, a, i) => lean(part(g, rough(new THREE.BoxGeometry(0.12, 0.13, 0.12), 0.04, i), i % 2 ? STONE : PALE, x, top + 0.06, z), a, 0.4));
  },
];
