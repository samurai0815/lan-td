// Eclipse: a tilted dial, a pillar that is split into day and night, and two pillars that wind around each other and close around a black sun.
import * as THREE from 'three';
import { ball, drum, glow, horn, matte, part, ring, TURN } from '../parts.ts';
import { around, facing, GOLD, plinth, surface, wave, type Model } from './kit.ts';

const DAY = matte(0xfaf0dc, { roughness: 0.6 }), NIGHT = matte(0x4c4880, { roughness: 0.45, metalness: 0.15 }), SHADE = matte(0x5a5484), LINE = glow(0xffc83c), CORE = glow(0xfffbe8);
const STONES = { stone: DAY, dark: NIGHT, trim: GOLD, glow: LINE };

/** Rays that fade: a ring from radius `from` to `to(angle)`, its colour and strength by the distance. */
function rays(g: THREE.Object3D, from: number, to: (a: number) => number, inner: number, outer: number, strength: number, z: number): void {
  const nu = 180, nv = 8, m = surface(nu, nv, (u, v) => { const a = u * TURN, far = from + (to(a) - from) * v; return [Math.cos(a) * far, Math.sin(a) * far, z]; }, [0, 0], () => 0);
  const c = new Float32Array((nu + 1) * (nv + 1) * 4), one = new THREE.Color(inner), two = new THREE.Color(outer), mix = new THREE.Color();
  for (let i = 0; i < c.length / 4; i++) {
    const v = Math.floor(i / (nu + 1)) / nv;
    mix.copy(one).lerp(two, v).toArray(c, i * 4);
    c[i * 4 + 3] = strength * (1 - v) ** 0.9;
  }
  m.setAttribute('color', new THREE.BufferAttribute(c, 4));
  part(g, m, new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, side: THREE.DoubleSide, transparent: true, depthWrite: false }));
}
/** A black sun that looks at the viewer: a corona with long rays, a thin bright rim, and the spark that runs along it. */
function sun(parent: THREE.Object3D, t: number, x: number, y: number, z: number, r: number, reach: number): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.x = -Math.PI / 6;
  parent.add(g);
  // direction, width and length of the long rays
  const long = [[0.35, 0.16, 1], [1.2, 0.1, 0.62], [1.75, 0.13, 0.85], [2.75, 0.17, 1], [3.6, 0.11, 0.6], [4.25, 0.14, 0.8], [5.1, 0.1, 0.65], [5.65, 0.13, 0.78]];
  const ray = (a: number, wide: number) => long.reduce((sum, [at, w, l], i) => { const d = Math.atan2(Math.sin(a - at), Math.cos(a - at)); return Math.max(sum, l * (0.85 + 0.15 * wave(t, i * 0.37)) * Math.exp(-Math.abs(d) / (w * wide))); }, 0);
  rays(g, r * 0.9, () => r * 1.12 + reach * 0.75, 0xffc040, 0xff7a1c, 0.75, -0.04);
  rays(g, r * 0.9, (a) => r * 1.12 + reach * (0.16 + 1.25 * ray(a, 1.25)), 0xffe08a, 0xffa028, 1, -0.03);
  rays(g, r * 0.9, (a) => r * 1.1 + reach * (0.12 + 0.8 * ray(a, 0.8)), 0xffffff, 0xffe49a, 1, -0.02);
  part(g, ball(r, 16), glow(0x0c0820)).castShadow = true;
  part(g, new THREE.TorusGeometry(r * 1.0, r * 0.055, 6, 48), CORE);
  const a = t * TURN + 0.8;
  part(g, ball(r * 0.16, 7), glow(0xffffff), Math.cos(a) * r * 1.02, Math.sin(a) * r * 1.02, 0.02);
  return g;
}
/** Half of a shape: the right one is day, the left one night. */
const halves = (g: THREE.Object3D, make: (side: 1 | -1) => THREE.BufferGeometry, y = 0, apart = 0): void => {
  part(g, make(1), DAY, apart, y);
  part(g, make(-1), NIGHT, -apart, y);
};

export const eclipse: Model = [
  (g, t) => {
    const top = plinth(g, 0, STONES), f = facing(g, top);
    part(f, drum(0.15, 0.21, 0.2, 8), SHADE, 0, 0.08);
    const o = new THREE.Group(); // the dial leans a little to the viewer
    o.position.set(0, 0.24, 0);
    o.rotation.x = 0.16;
    f.add(o);
    halves(o, (s) => new THREE.CylinderGeometry(0.4, 0.33, 0.1, 14, 1, false, s > 0 ? 0 : Math.PI, Math.PI));
    part(o, ring(0.395, 0.03), GOLD, 0, 0.045);
    part(o, ring(0.27, 0.013), LINE, 0, 0.05);
    part(o, new THREE.BoxGeometry(0.02, 0.02, 0.76), LINE, 0, 0.05);
    for (const s of [-1, 1]) part(f, horn([[s * 0.36, 0.24, -0.02], [s * 0.45, 0.42, -0.03], [s * 0.42, 0.66 + s * 0.05, -0.04]], 0.05, 0.01, 6), s > 0 ? DAY : NIGHT);
    sun(f, t, 0, 0.7 + 0.03 * wave(t), 0.02, 0.17, 0.2);
  },
  (g, t) => {
    const top = plinth(g, 1, STONES), f = facing(g, top);
    // Two halves of one pillar; the night is lower
    const half = (s: 1 | -1, h: number) => {
      const o = new THREE.Group(), m = s > 0 ? DAY : NIGHT;
      f.add(o);
      part(o, horn([[s * 0.17, -0.03, 0], [s * 0.15, 0.45, 0], [s * 0.3, 0.85, 0], [s * 0.36, 1.2, 0], [s * 0.2, h, 0]], 0.17, 0.02, 5, 16), m);
      part(o, horn([[s * 0.05, 0.0, 0.17], [s * 0.045, 0.45, 0.13], [s * 0.17, 0.83, 0.07], [s * 0.235, 1.15, 0.04]], 0.02, 0.012, 5, 14), s > 0 ? GOLD : LINE);
    };
    half(1, 1.75);
    half(-1, 1.5);
    part(f, drum(0.33, 0.38, 0.12, 8), SHADE, 0, 0.05);
    part(f, ring(0.33, 0.02), GOLD, 0, 0.11);
    sun(f, t, 0, 1.12 + 0.03 * wave(t), 0.04, 0.17, 0.15);
  },
  (g, t) => {
    const top = plinth(g, 2, STONES), f = facing(g, top), y = 1.9;
    part(f, drum(0.36, 0.42, 0.12, 8), SHADE, 0, 0.04);
    part(f, ring(0.36, 0.022), GOLD, 0, 0.1);
    // Day and night wind around each other, part, and reach around the sun
    for (const s of [0, 1]) {
      const p = Array.from({ length: 9 }, (_, i): [number, number, number] => { const v = i / 8, a = s * Math.PI + v * 1.5 * Math.PI + 0.5 * Math.PI, r = 0.2 - 0.09 * v; return [Math.cos(a) * r, 1.12 * v - 0.05, Math.sin(a) * r]; });
      const side = s ? -1 : 1, from = -1.25, to = s ? 1 : 1.5; // angles from the horizontal
      for (let i = 0; i < 9; i++) { const b = from + ((to - from) * i) / 8, r = 0.42 + 0.17 * (i / 8) ** 2.5; p.push([side * Math.cos(b) * r, y + Math.sin(b) * r * 1.1, 0.02 - 0.06 * i / 8]); }
      part(f, horn(p, 0.165, 0.016, 7, 70), s ? NIGHT : DAY);
      part(f, horn(p.slice(9).map(([x, h, z]) => [x * 0.86, y + (h - y) * 0.86, z + 0.04]), 0.022, 0.01, 6, 30), LINE);
    }
    sun(f, t, 0, y, 0.05, 0.23, 0.4);
    // Moons run around it
    const o = new THREE.Group();
    o.position.y = y;
    o.rotation.set(0.12, 0, -0.42);
    f.add(o);
    part(o, ring(0.5, 0.015), GOLD);
    around(3, 0.5, (t * TURN) / 3, (x, z) => part(o, ball(0.06, 8), DAY, x, 0, z));
  },
];
