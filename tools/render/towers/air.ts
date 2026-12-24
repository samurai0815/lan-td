// Air: standing stones that hold a ball of wind, a mill with six sails, and a floating island with a turning crown of sails.
import * as THREE from 'three';
import { ball, drum, glow, horn, matte, part, ring, TURN } from '../parts.ts';
import { rough } from '../studio.ts';
import { around, facing, GOLD, lancet, lathe, painted, plinth, SILVER, surface, wave, type Model } from './kit.ts';

const STONE = matte(0xc2d6cc), DARK = matte(0x55807f), WALL = matte(0xd3dfd2, { flatShading: false, roughness: 0.6 }), COPPER = matte(0x2f9c8c, { metalness: 0.2, roughness: 0.45 });
const MINT = glow(0x9dffe0), WHITE = glow(0xf2fffa), WOOD = matte(0x7c5a40);
const SAIL = [0xffe2a0, 0xfff0c8, 0x35d0b4, 0x0a8c80], CLOTH = painted(0x143c34, { roughness: 0.9 });
CLOTH.color.setScalar(1.35);
const STONES = (trim: THREE.Material) => ({ stone: STONE, dark: DARK, trim, glow: MINT });

/** A band of wind along a line, broad in the middle and pointed at both ends. `at` gives the middle for v = 0 to 1. */
export function gust(g: THREE.Object3D, at: (v: number) => [number, number, number], wide: number, colors: number[], steps = 26, opacity = 1): THREE.Mesh {
  const m = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, side: THREE.DoubleSide, transparent: opacity < 1, opacity, depthWrite: opacity === 1 });
  const mesh = part(g, surface(2, steps, (u, v) => { const [x, y, z] = at(v), w = wide * Math.sin(Math.PI * v ** 0.75) ** 0.8; return [x, y + (u - 0.5) * w, z]; }, colors, (_u, v) => v), m);
  return mesh;
}
/** Bands of wind that wind upwards around the middle, `n` of them, and move on by one place per loop. */
export function spiral(g: THREE.Object3D, t: number, n: number, turns: number, r: (v: number) => number, y0: number, y1: number, wide: number, colors: number[], opacity = 1): void {
  for (let i = 0; i < n; i++) gust(g, (v) => { const a = (v * turns + (i - t) / n) * -TURN; return [Math.cos(a) * r(v), y0 + (y1 - y0) * v, Math.sin(a) * r(v)]; }, wide, colors, 30, opacity);
}
const WIND = [0x4fd8c0, 0xc8fff0, 0xffffff];

export const air: Model = [
  (g, t) => {
    const top = plinth(g, 0, STONES(SILVER));
    // Three stones like fins, all bent the same way round
    around(3, 0.29, 0.26, (x, z, a) => {
      const at = (r: number, b: number, y: number): [number, number, number] => [Math.cos(a + b) * r, y, Math.sin(a + b) * r];
      part(g, horn([at(0.29, 0, top - 0.05), at(0.39, 0.05, top + 0.16), at(0.42, 0.3, top + 0.34), at(0.36, 0.75, top + 0.52)], 0.1, 0.012, 6, 12), STONE);
      part(g, drum(0.105, 0.12, 0.06, 6), COPPER, x, top + 0.02, z);
    });
    // A small whirlwind between them: bands that wind up and get wider
    const sway = (v: number) => 0.05 * Math.sin((v * 0.9 - t) * TURN) * v;
    for (const [shift, wide, colors] of [[0, 0.21, [0x12948a, 0x2fc4ae, 0x8ff0dc]], [0.5, 0.15, [0xbffbee, 0xffffff, 0xffffff]]] as const) {
      gust(g, (v) => { const a = (v * 3 + shift - t) * -TURN, r = 0.035 + 0.3 * v ** 1.4; return [Math.cos(a) * r + sway(v), top + 0.04 + 0.9 * v, Math.sin(a) * r - sway(v)]; }, wide, [...colors], 70);
    }
    around(4, 0.4, (-t * TURN) / 4, (x, z) => part(g, rough(new THREE.DodecahedronGeometry(0.032), 0.02), COPPER, x, top + 0.36 + 0.4 * (x - z), z));
  },
  (g, t) => {
    const top = plinth(g, 1, STONES(SILVER));
    part(g, lathe([[0.31, 0], [0.24, 0.16], [0.175, 0.6], [0.15, 0.95], [0.21, 1.02], [0.21, 1.08], [0, 1.08]], 8), WALL, 0, top);
    part(g, drum(0.225, 0.225, 0.04, 8), COPPER, 0, top + 1.06);
    part(g, drum(0.272, 0.285, 0.05, 8), COPPER, 0, top + 0.1);
    const f = facing(g, top);
    part(f, lancet(0.17, 0.34), COPPER, 0, 0.13, 0.262).rotation.x = -0.14;
    part(f, lancet(0.11, 0.27), MINT, 0, 0.14, 0.272).rotation.x = -0.14;
    // The cap: a round back that ends in a fin, like the tail of a fish in the wind
    part(f, lathe([[0.2, 0], [0.19, 0.12], [0.12, 0.24], [0, 0.3]], 12), COPPER, 0, 1.08);
    const hub = new THREE.Group();
    hub.position.set(0, 1.2, 0.3);
    hub.rotation.x = -0.12;
    f.add(hub);
    part(f, horn([[0, 1.2, 0], [0, 1.205, 0.32]], 0.05, 0.05), WOOD);
    const wheel = new THREE.Group();
    wheel.rotation.z = (-t * TURN) / 6;
    hub.add(wheel);
    for (let i = 0; i < 6; i++) {
      const s = new THREE.Group();
      s.rotation.z = (i / 6) * TURN;
      wheel.add(s);
      part(s, horn([[0, 0, 0], [0, 0.6, 0]], 0.022, 0.014, 5), WOOD);
      part(s, surface(6, 8, (u, v) => { const w = 0.05 + 0.25 * v ** 0.8; return [u * w, 0.1 + 0.47 * v - 0.12 * u * v, 0.07 * Math.sin(u * Math.PI * 0.8) * v]; }, SAIL, (u, v) => 0.15 + u * 0.75 * v + 0.1 * v), CLOTH);
    }
    part(hub, ball(0.065), GOLD, 0, 0, 0.03);
    part(hub, ball(0.035), WHITE, 0, 0, 0.09);
    spiral(g, t, 2, 0.8, (v) => 0.42 - 0.08 * v, top + 0.15, top + 0.75, 0.05, WIND);
  },
  (g, t) => {
    const top = plinth(g, 2, STONES(GOLD));
    // Wind rises from a ring in the ground and carries the island
    part(g, ring(0.3, 0.035), COPPER, 0, top + 0.02);
    part(g, drum(0.27, 0.27, 0.02, 20), MINT, 0, top + 0.01);
    spiral(g, t, 4, 0.75, (v) => 0.29 - 0.17 * Math.sin(v * Math.PI * 0.75) + 0.22 * v * v, top + 0.05, top + 0.88, 0.13, WIND);
    const bob = 0.03 * wave(t), y = top + 0.98 + bob, o = new THREE.Group();
    o.position.y = y;
    g.add(o);
    part(o, rough(new THREE.ConeGeometry(0.41, 0.58, 9, 4).rotateX(Math.PI), 0.07, 4), DARK, 0, -0.24);
    part(o, rough(drum(0.4, 0.42, 0.07, 9), 0.03), COPPER, 0, 0.05);
    for (const [x, z, h] of [[0.2, 0.08, 0.2], [-0.03, 0.22, 0.26], [-0.2, 0.02, 0.18]]) part(o, rough(new THREE.ConeGeometry(0.09, h, 5).rotateX(Math.PI), 0.03, h), STONE, x, -0.1, z);
    // A low tower that carries a wheel of upright sails; in the middle there is only wind
    part(o, lathe([[0.24, 0], [0.19, 0.08], [0.15, 0.34], [0.23, 0.46], [0.23, 0.53], [0.15, 0.5], [0, 0.48]], 8), WALL, 0, 0.07);
    part(o, ring(0.235, 0.024), GOLD, 0, 0.6);
    part(o, drum(0.215, 0.225, 0.05, 8), COPPER, 0, 0.17);
    const f = facing(o, 0.07);
    part(f, lancet(0.13, 0.27), MINT, 0, 0.13, 0.195).rotation.x = -0.12;
    // The wheel: masts on a ring, each with a three-cornered sail that trails behind it
    part(o, ring(0.38, 0.024), GOLD, 0, 0.68);
    around(5, 0, (-t * TURN) / 5, (_x, _z, a) => {
      const at = (r: number, b: number, y: number): [number, number, number] => [Math.cos(a + b) * r, y, Math.sin(a + b) * r];
      part(o, horn([at(0.16, 0, 0.56), at(0.28, 0, 0.62), at(0.38, 0, 0.68)], 0.028, 0.022, 5), COPPER);
      part(o, horn([at(0.38, 0, 0.66), at(0.41, 0, 1.0), at(0.42, 0, 1.4)], 0.026, 0.014, 5), COPPER);
      part(o, surface(8, 8, (u, v) => at(0.39 + 0.03 * v + 0.07 * Math.sin(u * Math.PI) * (1 - v), u * 1.02 * (1 - v), 0.72 + 0.64 * v + 0.1 * u * (1 - v)), SAIL, (u, v) => 0.08 + 0.85 * u * (1 - v) + 0.25 * v), CLOTH);
    });
    for (const [shift, wide, colors] of [[0, 0.16, [0x12948a, 0x2fc4ae, 0x8ff0dc]], [0.5, 0.12, [0xbffbee, 0xffffff, 0xffffff]]] as const) {
      gust(o, (v) => { const a = (v * 2.5 + shift - t) * -TURN, r = 0.05 + 0.24 * v ** 1.3; return [Math.cos(a) * r, 0.6 + 1.0 * v, Math.sin(a) * r]; }, wide, [...colors], 60);
    }
    around(3, 0.46, (t * TURN) / 3, (x, z) => { // stones that came loose
      part(g, rough(new THREE.DodecahedronGeometry(0.065), 0.04), STONE, x, top + 0.75 + 0.15 * x, z);
    });
    spiral(o, t, 2, 0.6, (v) => 0.47 - 0.05 * v, 0.2, 0.5, 0.05, WIND);
  },
];
