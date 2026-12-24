// Magma: a small volcano, a cauldron of iron that boils over, and a mountain that has split in two.
import * as THREE from 'three';
import { ball, glow, horn, matte, part, ring, TURN } from '../parts.ts';
import { rough } from '../studio.ts';
import { around, facing, GOLD, lathe, lean, plinth, SILVER, surface, wave, type Model } from './kit.ts';

const ROCK = matte(0x745a52), DARK = matte(0x4c3a3e), BROWN = matte(0x8a6450), IRON = matte(0x51495a, { metalness: 0.45, roughness: 0.45, flatShading: false });
const LAVA = glow(0xff6a12), HOT = glow(0xffd257), SKIN = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, side: THREE.DoubleSide });
const HEAT = [0x9c1a04, 0xe83c08, 0xff7a14, 0xffb52e, 0xfff0a0];
const STONES = (trim: THREE.Material) => ({ stone: ROCK, dark: DARK, trim, glow: LAVA });
type Line = (v: number) => number;

/** Lava that runs down a slope at angle `a`; v runs from top to bottom. The crust swims on it in dark bars. */
const river = (g: THREE.Object3D, t: number, a: number, r: Line, y: Line, wide: Line, bend = 0.12, speed = 1): THREE.Mesh => part(g, surface(6, 26, (u, v) => {
  const b = a + bend * Math.sin(v * 7 + a * 3) * v, side = u * 2 - 1, far = r(v) + 0.035 * (1 - side * side), w = wide(v) * side;
  return [Math.cos(b) * far - Math.sin(b) * w, y(v), Math.sin(b) * far + Math.cos(b) * w];
}, HEAT, (u, v) => 0.72 - 0.42 * Math.abs(u * 2 - 1) ** 2 - 0.12 * v + 0.26 * Math.sin((v * 2.5 - t * speed + Math.sin(u * 5) * 0.12) * TURN)), SKIN);
/** A lake of lava whose skin tears open and moves outwards. */
const lake = (g: THREE.Object3D, t: number, r: number, y: number, high = 0): THREE.Mesh => part(g, surface(28, 8, (u, v) => {
  const a = u * TURN; return [Math.cos(a) * r * v, y + high * (1 - v * v), Math.sin(a) * r * v];
}, HEAT, (u, v) => 0.6 + 0.24 * Math.sin((v * 2 - t) * TURN + Math.sin(u * TURN * 3) * 1.1) + 0.14 * Math.sin((u * 5 + v) * TURN)), SKIN);
/** Lumps of lava thrown out in an arc, with a tail. */
const bombs = (g: THREE.Object3D, t: number, n: number, y: number, up: number, out: number, size: number, fall = 0.3): void => {
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + 0.5, start = (t + (i * 0.618) % 1) % 1, far = out * (0.6 + 0.4 * ((i * 0.37) % 1)), high = up * (0.7 + 0.3 * ((i * 0.71) % 1));
    for (let k = 0; k < 4; k++) {
      const q = start - k * 0.05;
      if (q > 0) part(g, new THREE.IcosahedronGeometry(size * (1 - 0.2 * k) * (1 - 0.35 * q), 0), k ? (k > 1 ? LAVA : glow(0xff9a24)) : HOT, Math.cos(a) * far * q, y + high * 4 * q * (1 - q) - fall * q * q, Math.sin(a) * far * q);
    }
  }
};
/** A slope of broken rock between two lines of radius and height. */
const slope = (g: THREE.Object3D, r: Line, y: Line, edge: number, seed: number): THREE.Mesh => part(g, surface(18, 8, (u, v) => {
  const k = Math.round(v * 8), a = u * TURN, jag = Math.sin(u * TURN * 4 + k * 1.9 + seed) * 0.5 + Math.sin(u * TURN * 7 + k * 4.1) * 0.5, far = r(v) * (1 + edge * jag);
  return [Math.cos(a) * far, y(v) + edge * 0.2 * jag * (v < 1 ? 1 : 0), Math.sin(a) * far];
}, [0x8a6a5a, 0x6e5650, 0x5a4648, 0x745646, 0x4c3a3e], (_u, v) => v), matte(0xffffff, { vertexColors: true, side: THREE.DoubleSide }));

export const magma: Model = [
  (g, t) => {
    const top = plinth(g, 0, STONES(SILVER));
    const r: Line = (v) => 0.19 + 0.25 * v ** 1.1, y: Line = (v) => top + 0.3 - 0.34 * v ** 0.85;
    slope(g, r, y, 0.13, 1);
    lake(g, t, 0.165, top + 0.24, 0.03 + 0.015 * wave(t));
    // The rim is broken in front, where the lava runs out; two crags stand at the back
    around(7, 0.185, 0.3, (x, z, a, i) => { if (x + z < 0.17) lean(part(g, rough(new THREE.ConeGeometry(0.075, 0.13 + (i % 2) * 0.05, 5).translate(0, 0.04, 0), 0.04, i), i % 2 ? ROCK : DARK, x, top + 0.26, z), a, 0.3); });
    for (const [x, z, h, a] of [[-0.3, -0.12, 0.46, 3.5], [-0.1, -0.31, 0.34, 4.4], [0.32, -0.2, 0.2, 5.7]]) lean(part(g, rough(new THREE.CylinderGeometry(0.035, 0.12, h, 5, 3).translate(0, h / 2, 0), 0.05, h * 9), ROCK, x, top - 0.03, z), a, 0.12);
    river(g, t, 0.85, r, y, (v) => 0.085 + 0.05 * v);
    river(g, t, 2.5, r, (v) => y(0.25 + 0.75 * v), (v) => 0.045 * Math.min(1, v * 6));
    bombs(g, t, 3, top + 0.27, 0.3, 0.26, 0.04);
    for (let i = 0; i < 5; i++) { // ash
      const q = (t + i / 5) % 1;
      part(g, rough(new THREE.IcosahedronGeometry(0.05 + 0.1 * q, 1), 0.03, i), new THREE.MeshStandardMaterial({ color: 0x5a4c50, emissive: 0xc03a08, emissiveIntensity: 0.7 * (1 - q) ** 3, roughness: 1, transparent: true, opacity: 0.7 * Math.min(1, (1 - q) * 1.3), depthWrite: false }), -0.05 * q + 0.05 * Math.sin(i * 2.4), top + 0.3 + 0.55 * q, 0.05 * Math.cos(i * 2.4) + 0.04 * q).castShadow = false;
    }
  },
  (g, t) => {
    const top = plinth(g, 1, STONES(SILVER)), y = top + 0.33;
    lake(g, t, 0.37, top + 0.03);
    around(8, 0.39, 0.1, (x, z, _, i) => part(g, rough(new THREE.DodecahedronGeometry(0.07 + (i % 3) * 0.012), 0.04, i), i % 2 ? ROCK : DARK, x, top + 0.03, z));
    // Three claws of rock carry it
    around(3, 0, TURN / 8 + TURN / 6, (_x, _z, a) => {
      const at = (r: number, h: number): [number, number, number] => [Math.cos(a) * r, top + h, Math.sin(a) * r];
      part(g, horn([at(0.36, -0.03), at(0.47, 0.25), at(0.47, 0.6), at(0.36, 0.95), at(0.43, 1.3)], 0.105, 0.012, 5, 14), BROWN);
    });
    const belly: [number, number][] = [[0.03, 0], [0.2, 0.03], [0.34, 0.16], [0.39, 0.34], [0.35, 0.52], [0.285, 0.62], [0.3, 0.68], [0.36, 0.73], [0.345, 0.77], [0.27, 0.74]];
    part(g, lathe(belly, 28), IRON, 0, y);
    part(g, ring(0.355, 0.028), SILVER, 0, y + 0.755);
    part(g, ring(0.393, 0.022), SILVER, 0, y + 0.34);
    const f = facing(g, y);
    for (let i = -2; i <= 2; i++) if (i) part(f, ball(0.032, 5), SILVER, Math.sin(i * 0.42) * 0.395, 0.34, Math.cos(i * 0.42) * 0.395);
    lake(g, t, 0.31, y + 0.72, 0.07 + 0.02 * wave(t));
    // It boils over
    const side = (v: number): [number, number] => { const h = 0.78 - 0.75 * v; for (let i = 8; i > 0; i--) { const [r0, y0] = belly[i - 1], [r1, y1] = belly[i]; if (h >= y0) return [r0 + (r1 - r0) * Math.min(1, (h - y0) / (y1 - y0)), h]; } return belly[0]; };
    for (const [a, long, w] of [[0.95, 0.96, 0.085], [0.1, 0.55, 0.05], [1.75, 0.66, 0.055], [3.6, 0.6, 0.06]]) {
      river(g, t, a, (v) => side(v * long)[0] + 0.01, (v) => y + side(v * long)[1], (v) => w * (1 - 0.35 * v) * Math.min(1, (1 - v) * 7 + 0.25), 0);
    }
    for (let i = 0; i < 3; i++) { const q = (t + i / 3) % 1; part(g, ball(0.045 * (1 - 0.3 * q), 6).scale(0.8, 1.3, 0.8), i ? LAVA : HOT, Math.cos(0.95) * 0.2, y + 0.06 - 0.3 * q * q, Math.sin(0.95) * 0.2); }
    bombs(g, t, 6, y + 0.78, 0.42, 0.3, 0.055, 0.1);
  },
  (g, t) => {
    const top = plinth(g, 2, STONES(GOLD)), f = facing(g, top);
    /** Half of the mountain, which leans away from the other one. */
    const half = (side: number, high: number, wide: number, seed: number): void => {
      const x: Line = (v) => side * (0.35 - 0.1 * v - 0.09 * Math.sin(v * 3)), r: Line = (v) => wide * (0.24 + 0.76 * v ** 0.8), y: Line = (v) => high * (1 - v) - 0.04 * v;
      part(f, surface(12, 9, (u, v) => {
        const k = Math.round(v * 9), a = u * TURN, jag = Math.sin(u * TURN * 3 + k * 1.9 + seed) * 0.5 + Math.sin(u * TURN * 5 + k * 4.1 + seed) * 0.5, far = r(v) * (1 + 0.3 * jag);
        return [x(v) + Math.cos(a) * far * 0.92, y(v) + 0.05 * jag * Math.sin(v * Math.PI), Math.sin(a) * far * 1.15];
      }, [0xc09a80, 0xa07c68, 0x7c625c, 0x93705e, 0x6a5454, 0x5a464a], (u, v) => v + 0.1 * Math.sin(u * 40)), matte(0xffffff, { vertexColors: true, side: THREE.DoubleSide }));
      for (let i = 0; i < 5; i++) { // its top has broken into splinters
        const a = i * 1.4 + seed, c = part(f, rough(new THREE.ConeGeometry(0.075, [0.42, 0.2, 0.3, 0.24, 0.16][i], 4, 2).translate(0, 0.08, 0), 0.03, i), i % 2 ? ROCK : BROWN, x(0) + Math.cos(a) * 0.045 * (i ? 1 : 0), high - 0.02, Math.sin(a) * 0.05);
        c.rotation.z = -side * 0.22;
      }
      for (const [a, v, long] of [[0.3, 0.42, 0.34], [-0.5, 0.62, 0.4], [1.1, 0.75, 0.42]]) { // ledges on the outside
        part(f, rough(new THREE.ConeGeometry(0.11, long, 5, 2), 0.05, long * 20), v > 0.6 ? ROCK : BROWN, x(v) + side * Math.cos(a) * r(v) * 0.8, y(v) + 0.05, Math.sin(a) * r(v)).rotation.z = -side * 0.12;
      }
      // Hot along the broken side
      for (const [z, from, to, thick] of [[0.6, 0.1, 0.62, 0.032], [0.95, 0.38, 0.95, 0.028], [0.1, 0.06, 0.4, 0.03]]) {
        part(f, horn(Array.from({ length: 6 }, (_, i): [number, number, number] => { const v = from + ((to - from) * i) / 5, b = z + 0.22 * Math.sin(i * 2.6 + seed); return [x(v) - side * Math.cos(b) * r(v) * 0.95, y(v), Math.sin(b) * r(v) * 1.15]; }), thick, 0.012, 5, 12), z < 0.5 ? HOT : LAVA);
      }
    };
    half(-1, 2.12, 0.27, 1);
    half(1, 1.6, 0.27, 4);
    // Lava wells up between the halves and pours out in front
    const y: Line = (v) => 1.3 - 1.34 * v ** 1.15, z: Line = (v) => -0.06 + 0.2 * Math.sin(Math.min(1, v * 5) * 1.57) + 0.29 * v ** 1.6;
    part(f, surface(10, 34, (u, v) => {
      const side = u * 2 - 1, w = 0.115 + 0.035 * Math.sin(v * 9) * v + 0.09 * v ** 3;
      return [side * w + 0.02 * Math.sin(v * 8), y(v), z(v) + 0.05 * (1 - side * side)];
    }, HEAT, (u, v) => 0.68 - 0.34 * Math.abs(u * 2 - 1) ** 3 - 0.08 * v + 0.27 * Math.sin((v * 3 - t * 2 + Math.sin(u * 6) * 0.14) * TURN)), SKIN);
    part(f, surface(12, 14, (u, v) => { // the fountain
      const a = u * TURN, w = 0.1 * (1 - v ** 4) * (1 - 0.4 * v) * (1 + 0.25 * Math.sin((v * 2 - t) * TURN + a * 2));
      return [Math.cos(a) * w, 1.24 + v * (0.62 + 0.06 * wave(t)), 0.03 + Math.sin(a) * w];
    }, [0xff7a14, 0xffb52e, 0xfff0a0, 0xffc94a, 0xff8a1c], (u, v) => 0.5 + 0.3 * Math.sin((v * 2 - t) * TURN + u * TURN * 2) + 0.15 * v), SKIN);
    for (const [low, a] of [[0.95, 0], [0.66, 0.4]]) { // strands that still hold on to both sides
      const s = 0.03 * wave(t, a);
      part(f, horn([[-0.22, low + 0.62, 0.02], [-0.1, low + 0.5 + s, 0.05], [0.05, low + 0.47 + s, 0.05], [0.22, low + 0.6, 0.02]], 0.03, 0.03, 6, 14), low > 0.8 ? HOT : LAVA);
    }
    around(5, 0.37, 0.15, (x, zz, a, i) => { if (Math.abs(a - TURN / 8) > 0.3) lean(part(g, rough(new THREE.ConeGeometry(0.12, 0.4 + (i % 2) * 0.2, 5, 3).translate(0, 0.18, 0), 0.05, i), i % 2 ? BROWN : ROCK, x, top - 0.03, zz), a, 0.12); });
    bombs(g, t, 13, top + 1.7, 0.75, 0.4, 0.062, 0.9);
    // Plates of the crust fly around it
    const o = new THREE.Group();
    o.position.y = top + 1.28;
    o.rotation.set(0.14, 0, -0.14);
    g.add(o);
    around(4, 0.5, (t * TURN) / 4, (x, zz, a) => {
      const p = new THREE.Group();
      p.position.set(x, 0.03 * wave(a / TURN), zz);
      p.rotation.y = -a;
      o.add(p);
      part(p, rough(new THREE.BoxGeometry(0.07, 0.17, 0.2, 1, 2, 2), 0.05, 3), BROWN);
      part(p, new THREE.BoxGeometry(0.03, 0.12, 0.15), HOT, -0.035);
    });
  },
];
