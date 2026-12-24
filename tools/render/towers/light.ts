// Light: a gate of two white blades, a slender tower with leaves of gold, and a high tower with four small ones.
import * as THREE from 'three';
import { ball, forward, glow, horn, matte, part, ring, shiny, TURN } from '../parts.ts';
import { around, facing, GOLD, lancet, lathe, leaf, plinth, wave, type Model } from './kit.ts';

const WHITE = matte(0xf6f3ff, { flatShading: false, roughness: 0.5 }), SHADE = matte(0xb9bddb), PETAL = matte(0xfff3d6, { flatShading: false, roughness: 0.45, side: THREE.DoubleSide, emissive: 0xffe9c4, emissiveIntensity: 0.42 });
const LEAF = matte(0xe9b445, { flatShading: false, metalness: 0.3, roughness: 0.35, side: THREE.DoubleSide, emissive: 0xa86c10, emissiveIntensity: 0.45 });
const BLADE = matte(0xf6f3ff, { flatShading: false, roughness: 0.5, side: THREE.DoubleSide });
const SUN = glow(0xffe27a), CORE = glow(0xfffdf0);
const STONES = { stone: WHITE, dark: SHADE, trim: GOLD, glow: SUN };

/** A cut crystal with four faces that floats freely. It turns by one face per loop, so that the loop closes. */
function sun(g: THREE.Object3D, t: number, y: number, size: number): void {
  const at = y + 0.025 * wave(t), c = part(g, new THREE.OctahedronGeometry(1).scale(size * 0.44, size, size * 0.44), shiny(0xffd84a, { flatShading: true, emissiveIntensity: 0.6 }), 0, at);
  c.rotation.y = (t * TURN) / 4;
  const inner = forward(part(g, new THREE.OctahedronGeometry(1).scale(size * 0.17, size * 0.5, size * 0.17), CORE, 0, at), 0.5);
  inner.rotation.y = c.rotation.y;
}
const windows = (g: THREE.Object3D, n: number, turn: number, r: number, y: number, w: number, h: number, lean = 0): void => around(n, r, turn, (x, z, a) => {
  const o = new THREE.Group();
  o.position.set(x, y, z);
  o.rotation.set(0, Math.PI / 2 - a, 0);
  g.add(o);
  part(o, lancet(w * 1.55, h * 1.18), GOLD, 0, -h * 0.05, 0.002).rotation.x = -lean;
  part(o, lancet(w, h), SUN, 0, 0, 0.012).rotation.x = -lean;
});
/** A bud of white and golden leaves instead of a roof: cones on white towers look like a fairy tale castle. */
function bud(g: THREE.Object3D, x: number, y: number, z: number, r: number, h: number, m = PETAL): void {
  const o = new THREE.Group();
  o.position.set(x, y, z);
  g.add(o);
  around(5, r * 0.8, 0.3, (lx, lz, a) => { part(o, leaf(h, r * 1.25, r * 0.2, -r * 0.9), m, lx, 0, lz).rotation.y = Math.PI / 2 - a; });
  if (m === PETAL) around(5, r, 0.3 + TURN / 10, (lx, lz, a) => { part(o, leaf(h * 0.55, r * 0.9, r * 0.75, r * 0.3), LEAF, lx, -0.01, lz).rotation.y = Math.PI / 2 - a; });
  part(o, ring(r, 0.016), GOLD);
}

export const light: Model = [
  (g, t) => {
    const top = plinth(g, 0, STONES), f = facing(g, top);
    for (const s of [-1, 1]) {
      part(f, horn([[s * 0.25, -0.02, 0], [s * 0.3, 0.3, 0], [s * 0.22, 0.66, 0], [s * 0.012, 1.02, 0]], 0.082, 0.022, 9), WHITE);
      part(f, horn([[s * 0.17, 0.05, 0.06], [s * 0.225, 0.3, 0.05], [s * 0.15, 0.62, 0.04], [0, 0.9, 0.02]], 0.018, 0.012), GOLD);
      part(f, leaf(0.32, 0.14, 0.05), LEAF, s * 0.33, 0, 0.04).rotation.z = -s * 0.3;
    }
    part(f, new THREE.OctahedronGeometry(0.045).scale(0.7, 1.9, 0.7), LEAF, 0, 1.06);
    sun(g, t, top + 0.42, 0.21);
    part(g, ring(0.13, 0.014), GOLD, 0, top + 0.02);
  },
  (g, t) => {
    const top = plinth(g, 1, STONES);
    part(g, lathe([[0.3, 0], [0.23, 0.1], [0.165, 0.4], [0.135, 0.64], [0.17, 0.74], [0.28, 0.82], [0.28, 0.87], [0, 0.87]], 24), WHITE, 0, top);
    part(g, ring(0.282, 0.02), GOLD, 0, top + 0.84);
    part(g, ring(0.142, 0.018), GOLD, 0, top + 0.6);
    windows(g, 4, 0, 0.19, top + 0.2, 0.1, 0.32, 0.1);
    around(4, 0.27, TURN / 8, (x, z, a) => { const l = part(g, leaf(0.44, 0.17, 0.05), LEAF, x, top - 0.02, z); l.rotation.y = Math.PI / 2 - a; });
    // An open room with pointed arches, where the crystal floats below a high roof
    around(4, 0.235, 0, (x, z, a) => {
      part(g, horn([[x, top + 0.84, z], [x * 1.12, top + 1.1, z * 1.12], [x * 1.02, top + 1.4, z * 1.02]], 0.034, 0.024, 7), WHITE);
      for (const turn of [-1, 1]) { // half an arch to each neighbour
        const b = a + (turn * TURN) / 8, r = 0.17;
        part(g, horn([[x * 1.1, top + 1.2, z * 1.1], [x * 0.95 + Math.cos(b) * 0.05, top + 1.36, z * 0.95 + Math.sin(b) * 0.05], [Math.cos(b) * r, top + 1.45, Math.sin(b) * r]], 0.024, 0.02, 6), GOLD);
      }
      const l = part(g, leaf(0.2, 0.11, 0.08, 0.05), LEAF, x * 1.1, top + 1.4, z * 1.1);
      l.rotation.y = Math.PI / 2 - a;
    });
    bud(g, 0, top + 1.44, 0, 0.2, 0.56);
    sun(g, t, top + 1.13, 0.2);
  },
  (g, t) => {
    const top = plinth(g, 2, STONES);
    part(g, lathe([[0.31, 0], [0.25, 0.12], [0.175, 0.5], [0.135, 1.15], [0.12, 1.42], [0.17, 1.52], [0.26, 1.6], [0.26, 1.65], [0, 1.65]], 24), WHITE, 0, top);
    for (const [r, y] of [[0.262, 1.62], [0.126, 1.36], [0.172, 0.56]]) part(g, ring(r, 0.019), GOLD, 0, top + y);
    windows(g, 4, 0, 0.215, top + 0.13, 0.12, 0.36, 0.14);
    windows(g, 4, 0, 0.148, top + 0.72, 0.075, 0.42, 0.03);
    // Four small towers, tied to the big one by arches
    around(4, 0.4, TURN / 8, (x, z, a) => {
      part(g, lathe([[0.1, 0], [0.07, 0.1], [0.062, 0.62], [0.095, 0.7], [0.095, 0.74]], 10), WHITE, x, top - 0.1, z);
      part(g, new THREE.BoxGeometry(0.035, 0.17, 0.035), SUN, x, top + 0.46, z).scale.set(3.2, 1, 3.2);
      bud(g, x, top + 0.63, z, 0.085, 0.42, LEAF); // white ones on slim towers would be candles
      const inner = 0.15 / 0.4;
      part(g, horn([[x * 0.94, top + 0.4, z * 0.94], [x * 0.75, top + 0.66, z * 0.75], [x * inner, top + 0.92, z * inner]], 0.03, 0.022), WHITE).name = String(a);
    });
    around(6, 0.215, TURN / 24, (x, z, a) => { const l = part(g, leaf(x + z > 0.22 ? 0.5 : 0.8, 0.19, 0.2, -0.1), BLADE, x, top + 1.62, z); l.rotation.y = Math.PI / 2 - a; });
    around(6, 0.23, TURN / 24 + TURN / 12, (x, z, a) => { const l = part(g, leaf(0.4, 0.14, 0.17, 0.1), LEAF, x, top + 1.61, z); l.rotation.y = Math.PI / 2 - a; });
    sun(g, t, top + 2.14, 0.36);
    // Rings of light around the crystal, with sparks that run along them
    for (const [r, tilt, way] of [[0.47, 0.38, 1], [0.4, -0.5, -1]]) {
      const o = new THREE.Group();
      o.position.y = top + 2.14;
      o.rotation.set(tilt * Math.cos(way), 0, tilt);
      g.add(o);
      part(o, ring(r, 0.013), SUN);
      around(3, r, (way * t * TURN) / 3, (x, z) => part(o, ball(0.036, 6), CORE, x, 0, z));
    }
  },
];
