// Sunlance: a burning mirror, a row of lenses on a turret, and a great lance that floats in turning rings.
import * as THREE from 'three';
import { ball, drum, forward, glow, horn, matte, part, ring, shiny, TURN } from '../parts.ts';
import { rough } from '../studio.ts';
import { around, blaze, facing, GOLD, lancet, lathe, plinth, SILVER, surface, wave, type Model } from './kit.ts';

const STONE = matte(0xd48f4a), DARK = matte(0x8e3434), BRASS = matte(0xf0b040, { flatShading: false, metalness: 0.35, roughness: 0.3, emissive: 0x8a4a08, emissiveIntensity: 0.4 });
const RED = matte(0xb8242a, { flatShading: false, roughness: 0.4 }), HOT = glow(0xffb02e), WHITE = glow(0xfffbe0), ORANGE = glow(0xff7a1c), EMBER = glow(0xe8420e), GLASS = glow(0xffedb0, 0.85);
const MIRROR = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, side: THREE.DoubleSide });
const BEHIND = new THREE.MeshBasicMaterial({ color: 0xff9a1c, toneMapped: false, side: THREE.BackSide }); // an edge around something bright
const STONES = (trim: THREE.Material) => ({ stone: STONE, dark: DARK, trim, glow: HOT });

/** A dish that looks towards +z; light runs over it. */
const dish = (r: number, deep: number, t: number): THREE.BufferGeometry => surface(40, 8, (u, v) => [Math.cos(u * TURN) * r * v, Math.sin(u * TURN) * r * v, deep * v * v - deep],
  [0xa8380c, 0xe87a10, 0xffb824, 0xfff2b0], (u, v) => 0.95 - 0.75 * v + 0.16 * (Math.floor(u * 40 / 4) % 2) + 0.12 * Math.cos((u - t) * TURN));
/** A ring that stands upright and looks towards +z. */
const hoop = (r: number, thick: number) => new THREE.TorusGeometry(r, thick, 8, 40);
/** Something that points to the upper right and a little to the viewer: its +z axis is the direction of the shot. */
function aim(g: THREE.Object3D, y: number, up: number, side: number): THREE.Group {
  const o = new THREE.Group();
  o.position.y = y;
  o.rotation.set(-up, side, 0, 'YXZ');
  g.add(o);
  return o;
}

/** A small sun with flames, `z` in front of what `o` holds. The flames point upwards, however `o` is turned. */
function star(g: THREE.Object3D, o: THREE.Object3D, t: number, z: number, r: number): void {
  g.updateWorldMatrix(true, true);
  const at = g.worldToLocal(o.localToWorld(new THREE.Vector3(0, 0, z)));
  blaze(g, t, r * 4, at.x, at.y - r * 0.9, at.z);
  forward(part(g, ball(r), WHITE, at.x, at.y, at.z), r * 1.2);
}

export const sunlance: Model = [
  (g, t) => {
    const top = plinth(g, 0, STONES(SILVER)), f = facing(g, top);
    part(g, rough(drum(0.13, 0.24, 0.16, 8), 0.02), STONE, 0, top + 0.07);
    for (const s of [-1, 1]) part(f, horn([[s * 0.08, 0.1, 0], [s * 0.3, 0.16, -0.02], [s * 0.4, 0.36, -0.02], [s * 0.37, 0.5, 0]], 0.055, 0.035, 7), RED);
    const o = aim(f, 0.56, 0.55, 0.85);
    part(o, dish(0.35, 0.16, t), MIRROR);
    part(o, hoop(0.35, 0.03), BRASS);
    part(o, lathe([[0, -0.24], [0.16, -0.16], [0.34, -0.02]], 16).rotateX(Math.PI / 2), RED);
    part(o, horn([[0, -0.34, 0], [0, -0.3, 0.26], [0, -0.1, 0.42]], 0.028, 0.018, 6), RED);
    star(g, o, t, 0.44, 0.075);
  },
  (g, t) => {
    const top = plinth(g, 1, STONES(SILVER)), f = facing(g, top);
    part(g, lathe([[0.33, 0], [0.27, 0.1], [0.23, 0.5], [0.3, 0.6], [0.3, 0.68], [0, 0.68]], 10), STONE, 0, top);
    part(g, ring(0.3, 0.026), BRASS, 0, top + 0.64);
    part(g, ring(0.275, 0.022), BRASS, 0, top + 0.12);
    around(5, 0.25, TURN / 8, (x, z, a) => { const w = part(g, lancet(0.1, 0.3), HOT, x * 1.04, top + 0.17, z * 1.04); w.rotation.y = Math.PI / 2 - a; });
    for (const s of [-1, 1]) part(f, horn([[s * 0.2, 0.66, 0], [s * 0.33, 0.82, -0.02], [s * 0.3, 1.06, -0.02]], 0.06, 0.04, 7), RED);
    // Lenses in a row, each smaller than the one before; the light is gathered from one to the next
    const o = aim(f, 1.12, 0.5, 1.2);
    part(o, dish(0.3, 0.14, t), MIRROR, 0, 0, -0.42);
    part(o, lathe([[0, -0.2], [0.16, -0.14], [0.3, 0]], 16).rotateX(Math.PI / 2), RED, 0, 0, -0.42);
    for (const [z, r] of [[-0.42, 0.3], [-0.05, 0.25], [0.27, 0.19], [0.54, 0.13]]) {
      part(o, hoop(r, 0.032), BRASS, 0, 0, z);
      if (z > -0.4) part(o, ball(r * 0.95).scale(1, 1, 0.22), GLASS, 0, 0, z);
    }
    around(3, 1, TURN / 12, (x, y) => part(o, horn([[x * 0.31, y * 0.31, -0.42], [x * 0.265, y * 0.265, -0.05], [x * 0.2, y * 0.2, 0.27], [x * 0.14, y * 0.14, 0.54]], 0.026, 0.02, 5), RED));
    part(o, new THREE.CylinderGeometry(0.025, 0.15, 1.0, 10).rotateX(Math.PI / 2), glow(0xffc23a, 0.55), 0, 0, 0.08);
    part(o, new THREE.CylinderGeometry(0.02, 0.06, 1.0, 8).rotateX(Math.PI / 2), WHITE, 0, 0, 0.1);
    star(g, o, t, 0.78, 0.08);
  },
  (g, t) => {
    const top = plinth(g, 2, STONES(GOLD)), f = facing(g, top);
    part(g, lathe([[0.36, 0], [0.28, 0.14], [0.2, 0.55], [0.17, 0.85], [0.25, 0.97], [0.25, 1.04], [0, 1.04]], 8), STONE, 0, top);
    part(g, ring(0.25, 0.028), BRASS, 0, top + 1.0);
    around(4, 0.33, TURN / 8, (x, z, a) => part(g, horn([[x * 1.1, top - 0.02, z * 1.1], [x * 0.95, top + 0.35, z * 0.95], [x * 0.62, top + 0.8, z * 0.62]], 0.085, 0.035, 5), RED));
    around(4, 0.24, 0, (x, z, a) => { const w = part(g, lancet(0.12, 0.42), HOT, x * 1.05, top + 0.18, z * 1.05); w.rotation.set(0, Math.PI / 2 - a, 0); });
    // Two arms open like a pair of horns and hold the outer ring
    for (const s of [-1, 1]) part(f, horn([[s * 0.1, 1.0, 0], [s * 0.38, 1.08, 0], [s * 0.52, 1.38, 0], [s * 0.47, 1.68, 0]], 0.085, 0.03, 7, 14), RED);
    const y = 1.68, float = 0.025 * wave(t);
    part(f, hoop(0.47, 0.034), BRASS, 0, y).rotation.y = 0.0;
    const o = aim(f, y + float, 0.68, 1.22);
    // Rings with three blades turn around the lance
    for (const [z, r, way] of [[-0.2, 0.34, 1], [0.2, 0.27, -1]]) {
      const w = new THREE.Group();
      w.position.z = z;
      w.rotation.z = (way * t * TURN) / 3;
      o.add(w);
      part(w, hoop(r, 0.026), way > 0 ? RED : BRASS);
      around(3, r, 0, (x, yy, a) => { const b = part(w, new THREE.ConeGeometry(0.06, 0.24, 4).scale(1, 1, 0.5), HOT, x * 1.12, yy * 1.12); b.rotation.z = a - Math.PI / 2; });
    }
    // The lance: a long blade of light with a golden guard, and fire that streams from its end
    const head = (k: number, m: THREE.Material) => part(o, lathe([[0, 0.3], [0.04, 0.32], [0.05, 0.42], [0.095, 0.58], [0.06, 1.0], [0, 1.5]].map(([x, h]) => [x * k + (k > 1 ? 0.012 : 0), h + (k > 1 && h > 1 ? 0.06 : 0)]), 4).rotateX(Math.PI / 2).scale(0.55, 1.2, 1), m);
    head(1, shiny(0xffd65a, { flatShading: true, emissiveIntensity: 0.75 })).castShadow = false; // the picture has no space for it
    head(1.3, BEHIND);
    const near = aim(f, y + float + 0.12, 0.68, 1.22); // its white core, moved towards the camera
    near.position.z = 0.2;
    part(near, lathe([[0, 0.36], [0.035, 0.44], [0.062, 0.6], [0.035, 1.0], [0, 1.42]], 4).rotateX(Math.PI / 2).scale(0.55, 1.2, 1), WHITE);
    part(o, new THREE.CylinderGeometry(0.115, 0.05, 0.12, 6).rotateX(Math.PI / 2), BRASS, 0, 0, 0.27);
    part(o, new THREE.CylinderGeometry(0.045, 0.045, 0.75, 8).rotateX(Math.PI / 2), RED, 0, 0, -0.12);
    for (const s of [-1, 1]) part(o, horn([[0, 0, 0.26], [0, s * 0.16, 0.3], [0, s * 0.25, 0.46]], 0.045, 0.008, 6), BRASS);
    forward(part(o, ball(0.1), HOT, 0, 0, 0), 0);
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4, w = 0.09 + 0.05 * wave(t, i / 9), l = 0.34 + 0.05 * (i % 4) + 0.08 * wave(t, i * 0.37), c = Math.cos(a), d = Math.sin(a), k = i < 5 ? 1 : 0.5;
      part(o, horn([[c * 0.03, d * 0.03, -0.3], [c * 0.13 * k, d * 0.13 * k, -0.45], [c * w * k, d * w * k, -0.45 - l * (k + 0.1)]], 0.085, 0.004, 6), i < 3 ? ORANGE : i < 5 ? EMBER : HOT);
    }
  },
];
