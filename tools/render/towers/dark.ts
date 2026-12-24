// Dark: a broken obelisk over a rift, a crooked tower that shadow leaks out of, and a keep with its own tower hanging upside down above it.
import * as THREE from 'three';
import { drum, forward, glow, horn, matte, part, ring, TURN } from '../parts.ts';
import { rough } from '../studio.ts';
import { around, blaze, GOLD, lancet, lean, plinth, SILVER, surface, wave, type Model } from './kit.ts';

const STONE = matte(0x827ea6), DARK = matte(0x54527a), EDGE = matte(0xa29ecb);
const VIOLET = glow(0xb44cff), HOT = glow(0xf0c8ff);
const ROOF = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.6, flatShading: true });
const HANGING = ROOF.clone(), SPIRE = matte(0x9a8cd8, { roughness: 0.6, emissive: 0x4a3c80 });
HANGING.emissive.set(0x5c4c9c);
const SHADOW = [0xfbe6ff, 0xe29cff, 0xa844ff, 0x6a22d0, 0x351080];
const STONES = (trim: THREE.Material) => ({ stone: STONE, dark: DARK, trim, glow: VIOLET });

/** Shadow that streams upwards and twists; radius by height. */
function stream(g: THREE.Object3D, t: number, y0: number, y1: number, radius: (v: number) => number): void {
  part(g, surface(30, 26, (u, v) => {
    const a = u * TURN + v * 2.5, r = radius(v) * (1 + 0.22 * Math.cos((u * 3 + v * 2 - t) * TURN));
    return [Math.cos(a) * r, y0 + (y1 - y0) * v, Math.sin(a) * r];
  }, [0x3a0f90, 0x8a2cf0, 0xc864ff, 0xfbe0ff], (u, v) => 0.45 + 0.45 * Math.sin((u * 3 + v * 2 - t) * TURN)),
  new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, side: THREE.DoubleSide }));
}
/** A piece of a wall with four sides, broken off at both ends. */
const block = (g: THREE.Object3D, y: number, h: number, low: number, high: number, m: THREE.Material, seed: number, tilt: [number, number], x = 0, z = 0): void => {
  const b = part(g, rough(new THREE.CylinderGeometry(high * 1.41, low * 1.41, h, 4, 3).rotateY(TURN / 8), 0.055, seed), m, x, y + h / 2, z);
  b.rotation.set(tilt[0], 0, tilt[1]);
};
/** Splinters that rise and get smaller. */
const splinters = (g: THREE.Object3D, t: number, n: number, y: number, up: number, r: number): void => {
  for (let i = 0; i < n; i++) {
    const f = (t + i * 0.618) % 1, a = i * 2.4 + f;
    const s = part(g, new THREE.TetrahedronGeometry(0.06 * Math.sin(Math.PI * (0.15 + 0.85 * f))), i % 3 ? STONE : VIOLET, Math.cos(a) * r, y + up * f, Math.sin(a) * r);
    s.rotation.set(i, i * 2 + f * 2, 0);
  }
};
const thorn = (g: THREE.Object3D, a: number, r: number, y: number, h: number, out: number, thick: number, m: THREE.Material): void => {
  const at = (far: number, up: number): [number, number, number] => [Math.cos(a) * far, y + up, Math.sin(a) * far];
  part(g, horn([at(r, 0), at(r + out, h * 0.35), at(r + out * 0.9, h * 0.7), at(r + out * 0.1, h)], thick, 0.006, 5), m);
};
const windows = (g: THREE.Object3D, turn: number, r: number, y: number, w: number, h: number, tilt: number): void => around(4, r, turn, (x, z, a) => {
  const o = new THREE.Group();
  o.position.set(x, y, z);
  o.rotation.y = Math.PI / 2 - a;
  g.add(o);
  part(o, lancet(w * 1.6, h * 1.2), EDGE, 0, -h * 0.05, 0.004).rotation.x = -tilt;
  part(o, lancet(w, h), VIOLET, 0, 0, 0.016).rotation.x = -tilt;
  part(o, lancet(w * 0.45, h * 0.7), HOT, 0, 0, 0.024).rotation.x = -tilt;
});

/** A steep roof with four sides whose tip bends to the right. */
const roof = (g: THREE.Object3D, y: number, r: number, h: number, bend: number, curve = 1.4): THREE.Mesh => part(g, surface(4, 12, (u, v) => {
  const a = (u + 0.125) * TURN, far = r * (1 - v) ** curve + 0.004;
  return [Math.cos(a) * far + bend * v ** 2.5, h * v, Math.sin(a) * far - bend * v ** 2.5];
}, [0x8a80b8, 0x625a92, 0xa58ad8], (_u, v) => v), ROOF, 0, y);

export const dark: Model = [
  (g, t) => {
    const top = plinth(g, 0, STONES(SILVER)), b = 0.03 * wave(t);
    around(4, 0, 0, (_x, _z, a, i) => thorn(g, a, 0.29, top - 0.03, 0.3 + (i % 2) * 0.06, 0.06, 0.055, DARK));
    stream(g, t, top + 0.2, top + 0.84, (v) => 0.1 - 0.03 * v);
    block(g, top - 0.03, 0.4, 0.21, 0.155, STONE, 2, [0, 0]);
    windows(g, 0, 0.187, top + 0.05, 0.095, 0.25, 0.14);
    const o = new THREE.Group(); // the upper half floats
    o.position.set(0.02, top + 0.61 + b, 0);
    o.rotation.set(0.1, 0, -0.16);
    g.add(o);
    block(o, 0, 0.26, 0.145, 0.11, STONE, 3, [0, 0]);
    part(o, new THREE.ConeGeometry(0.17, 0.26, 4).rotateY(TURN / 8), EDGE, 0, 0.37);
    blaze(g, t, 0.2, 0, top + 0.32, 0, SHADOW);
    splinters(g, t, 6, top + 0.2, 0.6, 0.25);
  },
  (g, t) => {
    const top = plinth(g, 1, STONES(SILVER));
    block(g, top - 0.03, 0.62, 0.28, 0.2, STONE, 4, [0, 0]);
    windows(g, 0, 0.247, top + 0.08, 0.14, 0.36, 0.13);
    around(4, 0, TURN / 8, (_x, _z, a) => thorn(g, a, 0.33, top - 0.02, 0.8, 0.09, 0.075, DARK));
    stream(g, t, top + 0.5, top + 1.1, (v) => 0.12 + 0.05 * Math.sin(v * Math.PI));
    around(4, 0.17, TURN / 8, (x, z, a, i) => { if (i) lean(part(g, rough(new THREE.BoxGeometry(0.075, 0.2 + i * 0.05, 0.075, 1, 2, 1), 0.03, i), STONE, x, top + 0.66, z), a, 0.1); });
    const o = new THREE.Group(); // the upper floor hangs crooked in the air
    o.position.set(0.02, top + 0.98 + 0.025 * wave(t), 0);
    o.rotation.set(0.05, 0, -0.1);
    g.add(o);
    block(o, 0, 0.3, 0.16, 0.2, STONE, 7, [0, 0]);
    windows(o, 0, 0.19, 0.06, 0.08, 0.2, -0.13);
    part(o, new THREE.CylinderGeometry(0.33, 0.29, 0.05, 4).rotateY(TURN / 8), SILVER, 0, 0.31);
    roof(o, 0.33, 0.31, 0.7, 0.13);
    splinters(g, t, 7, top + 0.45, 0.8, 0.31);
  },
  (g, t) => {
    const top = plinth(g, 2, STONES(GOLD));
    block(g, top - 0.03, 0.5, 0.31, 0.235, STONE, 4, [0, 0]);
    windows(g, 0, 0.283, top + 0.05, 0.16, 0.36, 0.13);
    around(4, 0, TURN / 8, (_x, _z, a) => thorn(g, a, 0.37, top - 0.02, 0.55, 0.07, 0.08, DARK));
    around(4, 0.23, TURN / 8, (x, z, a, i) => lean(part(g, rough(new THREE.BoxGeometry(0.12, 0.2 + (i % 2) * 0.1, 0.12, 1, 2, 1), 0.04, i), STONE, x, top + 0.5, z), a, 0.12));
    blaze(g, t, 0.5, 0, top + 0.42, 0, SHADOW);
    // The tower that stood on it, torn out with its foundations. All its roofs point down
    const o = new THREE.Group();
    o.position.y = top + 1.0 + 0.035 * wave(t);
    o.rotation.set(0.03 * wave(t, 0.25), 0, 0.03 * wave(t));
    g.add(o);
    const down = roof(o, 0.72, 0.4, 0.72, 0, 1.12); // it hangs in its own shade, so it shines a little
    down.scale.y = -1;
    down.material = HANGING;
    part(o, new THREE.CylinderGeometry(0.4, 0.44, 0.05, 4).rotateY(TURN / 8), GOLD, 0, 0.74);
    const w = new THREE.Group();
    w.position.y = 1.2;
    w.rotation.z = Math.PI;
    o.add(w);
    block(o, 0.75, 0.46, 0.2, 0.24, STONE, 7, [0, 0]);
    windows(w, 0, 0.225, 0.05, 0.14, 0.34, -0.08);
    around(4, 0.33, TURN / 8, (x, z) => { // turrets on its corners
      part(o, drum(0.07, 0.07, 0.34, 6), EDGE, x, 1.02, z);
      part(o, drum(0.105, 0.105, 0.03, 6), GOLD, x, 0.85, z);
      part(o, new THREE.ConeGeometry(0.1, 0.34, 6).rotateX(Math.PI), SPIRE, x, 0.67, z);
    });
    // The ground it stood on
    part(o, rough(new THREE.CylinderGeometry(0.42, 0.3, 0.12, 9, 2), 0.05, 4), EDGE, 0, 1.20);
    const rock = (y: number, h: number, r: number, x: number, z: number, m: THREE.Material, seed: number) => part(o, rough(new THREE.CylinderGeometry(r * 0.12, r, h, 7, 4).translate(0, h / 2, 0), r * 0.32, seed), m, x, y, z);
    rock(1.23, 0.4, 0.34, 0, 0, STONE, 5);
    rock(1.23, 0.28, 0.2, 0.17, -0.17, DARK, 2);
    rock(1.23, 0.24, 0.2, -0.15, 0.2, DARK, 3);
    rock(1.23, 0.2, 0.17, 0.2, 0.14, STONE, 6);
    // Violet still glows in the cracks of its underside
    around(3, 0.3, 0.05, (x, z, a, i) => { for (const k of [0, 1]) lean(part(o, rough(new THREE.OctahedronGeometry(0.06).scale(0.5, 2.1 - k * 0.7, 0.5), 0.01, i), k ? HOT : VIOLET, x * (1.12 - k * 0.2), 1.35 + k * 0.14, z * (1.12 - k * 0.2)), a, -0.5); });
    // Light where the two once met
    const at = top + 0.93;
    const beat = 1 + 0.12 * wave(t, 0.5);
    for (const [r, m, near] of [[0.2, glow(0xb45cff, 0.4), 0.2], [0.13, glow(0xe0a8ff, 0.7), 0.35], [0.085, glow(0xfff6ff), 0.5]] as const) forward(part(g, new THREE.IcosahedronGeometry(r * beat, 2), m, 0, at, 0), near);
    // Pieces of wall circle the place where it broke
    const c = new THREE.Group();
    c.position.y = at;
    c.rotation.set(0.12, 0, -0.12);
    g.add(c);
    part(c, ring(0.4, 0.016), HOT);
    around(4, 0.4, (t * TURN) / 4, (x, z, a) => { part(c, rough(new THREE.BoxGeometry(0.09, 0.17, 0.14, 1, 2, 1), 0.05, 5), EDGE, x, 0, z).rotation.set(0.3, -a, 0.2); });
    splinters(g, t, 14, top + 0.7, 1.7, 0.36);
  },
];
