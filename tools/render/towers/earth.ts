// Earth: balanced stones, a gate in which a block falls like a hammer, and a mountain that floats on chains.
import * as THREE from 'three';
import { drum, forward, glow, horn, matte, part, TURN } from '../parts.ts';
import { rough } from '../studio.ts';
import { around, facing, GOLD, lancet, lean, plinth, SILVER, surface, wave, type Model } from './kit.ts';

const ROCK = matte(0x96714c), DARK = matte(0x614836), PALE = matte(0xb8946a), MOSS = matte(0x6f9a3c), LEAFY = matte(0x4f7a34), IRON = matte(0x4c4654, { metalness: 0.4, roughness: 0.5 });
const AMBER = glow(0xffb224), CORE = glow(0xffe9a0);
const STONES = (trim: THREE.Material) => ({ stone: ROCK, dark: DARK, trim, glow: AMBER });
type Point = [number, number, number];

const boulder = (g: THREE.Object3D, m: THREE.Material, x: number, y: number, z: number, r: number, flat: number, seed: number): THREE.Mesh =>
  part(g, rough(new THREE.IcosahedronGeometry(r, 1), r * 0.34, seed).scale(1, flat, 1), m, x, y, z);
/** Moss on top of a stone, with a ragged edge. */
const moss = (g: THREE.Object3D, x: number, y: number, z: number, r: number, seed: number, m = MOSS): THREE.Mesh =>
  part(g, rough(new THREE.IcosahedronGeometry(r, 1), r * 0.5, seed).scale(1, 0.32, 1), m, x, y, z);
/** A carved line that glows. */
const line = (g: THREE.Object3D, points: Point[], thick = 0.018): THREE.Mesh => part(g, horn(points, thick, thick * 0.8, 5, 14), AMBER);
const spiral = (r: number, turns: number, z: number): Point[] => Array.from({ length: 14 }, (_, i): Point => { const f = i / 13, a = f * turns * TURN; return [Math.cos(a) * r * (0.15 + 0.85 * f), Math.sin(a) * r * (0.15 + 0.85 * f), z]; });

export const earth: Model = [
  (g, t) => {
    const top = plinth(g, 0, STONES(SILVER)), y = top + 0.72 + 0.03 * wave(t);
    // A stump of rock that ends in jagged points; the boulder does not touch it
    around(6, 0.17, 0.2, (x, z, a, i) => lean(part(g, rough(new THREE.CylinderGeometry(0.03, 0.12, 0.26 + (i % 3) * 0.05, 5, 2).translate(0, 0.12, 0), 0.04, i), i % 2 ? ROCK : PALE, x, top - 0.03, z), a, 0.2));
    part(g, drum(0.17, 0.2, 0.14, 9), AMBER, 0, top + 0.07);
    part(g, new THREE.CylinderGeometry(0.2, 0.13, 0.4, 10, 1, true), glow(0xffd060, 0.5), 0, top + 0.33);
    const o = new THREE.Group();
    o.position.set(0, y, 0);
    o.rotation.set(0.03 * wave(t, 0.25), 0, 0.03 * wave(t));
    g.add(o);
    boulder(o, ROCK, 0, 0, 0, 0.35, 0.72, 2);
    boulder(o, PALE, 0.05, 0.2, -0.05, 0.22, 0.6, 5);
    moss(o, 0.02, 0.3, -0.02, 0.2, 4);
    moss(o, -0.2, 0.17, 0.12, 0.13, 6, LEAFY);
    const f = facing(o);
    line(f, spiral(0.125, 1.6, 0.345), 0.026).rotation.x = -0.05;
    around(3, 0.36, (t * TURN) / 3, (x, z, a) => boulder(g, PALE, x, top + 0.3 + 0.03 * wave(a / TURN), z, 0.055, 0.9, 1));
    around(4, 0.35, 0.9, (x, z, _, i) => { boulder(g, i % 2 ? DARK : ROCK, x, 0.13, z, 0.07, 0.8, i); if (i % 2) moss(g, x, 0.17, z, 0.07, i, LEAFY); });
  },
  (g, t) => {
    const top = plinth(g, 1, STONES(SILVER)), f = facing(g, top);
    f.rotation.y -= 0.32; // a little to the side, so that it has depth
    part(g, rough(drum(0.4, 0.42, 0.05, 8), 0.02), DARK, 0, top + 0.015);
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++) part(f, rough(new THREE.BoxGeometry(0.25 - i * 0.022, 0.43, 0.38 - i * 0.03, 2, 2, 2), 0.045, i + s * 3), i === 1 ? PALE : ROCK, s * (0.335 - i * 0.012), 0.2 + i * 0.42, 0);
      line(f, [[s * 0.34, 0.12, 0.215], [s * 0.34, 0.5, 0.205], [s * 0.3, 0.66, 0.2], [s * 0.36, 0.84, 0.19], [s * 0.32, 1.12, 0.18]], 0.022);
      moss(f, s * 0.36, 0.44, 0.16, 0.09, s + 4);
    }
    part(f, rough(new THREE.BoxGeometry(1.0, 0.22, 0.46, 4, 1, 2), 0.06, 4), ROCK, 0, 1.36);
    part(f, rough(new THREE.BoxGeometry(0.66, 0.17, 0.38, 3, 1, 2), 0.06, 9), PALE, 0, 1.54);
    moss(f, -0.32, 1.49, 0.06, 0.19, 3); moss(f, 0.34, 1.48, 0.02, 0.17, 5, LEAFY); moss(f, 0.02, 1.65, 0, 0.27, 8);
    for (const [x, long] of [[-0.42, 0.3], [-0.24, 0.17], [0.46, 0.24]]) part(f, new THREE.ConeGeometry(0.045, long, 4).rotateX(Math.PI), LEAFY, x, 1.45 - long / 2, 0.24);
    // The block rises slowly, falls, and the ground answers
    const up = t < 0.72 ? 1 - (1 - t / 0.72) ** 2 : t < 0.84 ? 1 - ((t - 0.72) / 0.12) ** 2 : 0, y = 0.2 + 0.52 * up;
    part(f, rough(new THREE.BoxGeometry(0.36, 0.42, 0.34, 2, 2, 2), 0.03, 2), DARK, 0, y + 0.21);
    part(f, new THREE.BoxGeometry(0.4, 0.06, 0.38), SILVER, 0, y + 0.06);
    line(f, spiral(0.105, 1.6, 0), 0.022).position.set(0, y + 0.26, 0.19);
    for (const x of [-0.1, 0.1]) part(f, new THREE.BoxGeometry(0.04, 1.26 - y - 0.42, 0.04), IRON, x, (1.26 + y + 0.42) / 2);
    part(f, drum(0.19, 0.24, 0.16, 8), PALE, 0, 0.08);
    part(f, drum(0.15, 0.15, 0.03, 8), CORE, 0, 0.17);
    const shock = ((t - 0.84 + 1) % 1) / 0.5;
    if (shock < 1) around(9, 0.2 + 0.3 * shock, 0.3, (x, z, _, i) => part(f, new THREE.DodecahedronGeometry(0.045 * (1 - 0.7 * shock)), i % 3 ? PALE : AMBER, x, 0.08 + (0.5 + (i % 3) * 0.3) * shock * (1 - shock), z));
  },
  (g, t) => {
    const top = plinth(g, 2, STONES(GOLD)), bob = 0.035 * wave(t), y = top + 1.42 + bob;
    // Below: a hollow with light, and four teeth of rock that hold the chains
    part(g, rough(drum(0.34, 0.43, 0.18, 9), 0.06, 3), ROCK, 0, top + 0.07);
    part(g, drum(0.25, 0.25, 0.03, 9), AMBER, 0, top + 0.17);
    part(g, new THREE.CylinderGeometry(0.1, 0.24, 0.6, 12, 1, true), glow(0xffb224, 0.3), 0, top + 0.45);
    part(g, new THREE.CylinderGeometry(0.04, 0.13, 0.6, 12, 1, true), glow(0xffe08a, 0.5), 0, top + 0.45);
    around(4, 0.38, 0, (x, z, a, i) => {
      const at = (r: number, h: number): Point => [Math.cos(a) * r, top + h, Math.sin(a) * r];
      part(g, horn([at(0.36, -0.05), at(0.45, 0.25), at(0.42, 0.5), at(0.3, 0.74)], 0.125, 0.03, 5, 8), i % 2 ? PALE : ROCK);
      part(g, new THREE.TorusGeometry(0.1, 0.025, 6, 12).rotateX(Math.PI / 2), GOLD, ...at(0.45, 0.3));
      const from = new THREE.Vector3(...at(0.44, 0.36)), to = new THREE.Vector3(...at(0.4, 1.36 + bob)), n = 8;
      for (let k = 0; k <= n; k++) {
        const link = part(g, new THREE.TorusGeometry(0.045, 0.017, 5, 9).scale(0.75, 1.35, 1), IRON);
        link.position.lerpVectors(from, to, k / n);
        link.rotation.y = -a + (k % 2 ? Math.PI / 2 : 0);
      }
      moss(g, x * 1.15, top + 0.05, z * 1.15, 0.1, i, i % 2 ? MOSS : LEAFY);
    });
    // The mountain: a jagged root of rock below, a meadow, and a peak with a hall inside
    const jag = (u: number, k: number) => Math.sin(u * TURN * 3 + k * 2.1) * 0.5 + Math.sin(u * TURN * 7 + k * 4.7) * 0.5;
    const rock = matte(0xffffff, { vertexColors: true });
    const m = new THREE.Group();
    m.position.y = y;
    g.add(m);
    part(m, surface(20, 7, (u, v) => { const k = Math.round(v * 7), r = 0.45 * v ** 0.62 * (1 + (v < 1 ? 0.2 * jag(u, k) : 0.05 * jag(u, 1))), a = u * TURN; return [Math.cos(a) * r, -0.62 + 0.62 * v + 0.05 * jag(u, k + 3) * (1 - v), Math.sin(a) * r]; },
      [0x5a4030, 0x6e5038, 0xa67c52, 0x7d5b40, 0xbd986c], (_u, v) => v), rock);
    part(m, rough(drum(0.445, 0.46, 0.07, 14), 0.05, 5), MOSS, 0, 0.02);
    around(9, 0.43, 0.2, (x, z, a, i) => lean(part(m, new THREE.ConeGeometry(0.05, 0.16 + (i % 3) * 0.06, 4).rotateX(Math.PI), LEAFY, x, -0.06 - (i % 3) * 0.03, z), a, 0));
    part(m, surface(14, 6, (u, v) => { const k = Math.round(v * 6), r = 0.34 * (1 - v) ** 0.8 * (1 + 0.24 * jag(u, k + 2)), a = u * TURN; return [Math.cos(a) * r - 0.04 * v, 0.04 + 1.0 * v, Math.sin(a) * r - 0.04 * v]; },
      [0x76553a, 0x96714c, 0xa8825a, 0xc4a47c, 0xe6d6b8], (u, v) => v + 0.08 * jag(u, 3)), rock);
    for (const [x, z, h, r] of [[0.24, -0.16, 0.6, 0.12], [-0.17, 0.25, 0.5, 0.12], [-0.25, -0.12, 0.7, 0.13], [0.3, 0.12, 0.27, 0.08]]) part(m, rough(new THREE.ConeGeometry(r, h, 5, 3), 0.05, h * 10), h > 0.55 ? ROCK : PALE, x, h / 2, z);
    const f = facing(m, 0.03);
    part(f, lancet(0.25, 0.4), IRON, 0, 0, 0.36); part(f, lancet(0.17, 0.32), AMBER, 0, 0, 0.375); part(f, lancet(0.09, 0.22), CORE, 0, 0, 0.385);
    for (const [x, h] of [[-0.12, 0.44], [0.1, 0.5], [0, 0.62]]) forward(part(f, lancet(0.045, 0.12), AMBER, x, h, 0.1), 0.12);
    for (let i = 0; i < 4; i++) { const a = i * 0.55 - 0.85; line(f, [[Math.sin(a) * 0.4, -0.1, Math.cos(a) * 0.4], [Math.sin(a + 0.1) * 0.36, -0.2, Math.cos(a + 0.1) * 0.36], [Math.sin(a - 0.05) * 0.25, -0.34, Math.cos(a) * 0.25], [0, -0.55, 0.06]], 0.02); }
    // Rocks that it has torn along
    around(3, 0.47, (t * TURN) / 3, (x, z, a) => { const y = 0.36 + 0.05 * wave(a / TURN); boulder(m, PALE, x, y, z, 0.075, 0.9, 4); moss(m, x, y + 0.06, z, 0.055, 1); });
    for (let i = 0; i < 7; i++) { const q = (t + i * 0.618) % 1, a = i * 2.4; part(g, new THREE.DodecahedronGeometry(0.04 * Math.sin(q * Math.PI) + 0.01), i % 2 ? PALE : AMBER, Math.cos(a) * 0.2, top + 0.2 + 0.7 * q, Math.sin(a) * 0.2); }
  },
];
