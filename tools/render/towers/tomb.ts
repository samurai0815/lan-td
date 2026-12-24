// Tomb: a sarcophagus whose lid floats, a crypt with a dark portal, and a burial mound with a cracked obelisk, held by roots.
import * as THREE from 'three';
import { drum, glow, horn, matte, part, TURN } from '../parts.ts';
import { rough } from '../studio.ts';
import { around, facing, GOLD, lancet, lean, plinth, SILVER, surface, wave, type Model } from './kit.ts';

const STONE = matte(0xb09a7c), DARK = matte(0x6e5744), PALE = matte(0xccba96), EARTH = matte(0x6e4f38), SLATE = matte(0x8a7258), ROOT = matte(0x5e4634), MOSS = matte(0x6e8a3e), GRASS = matte(0x4f6e36);
const VIOLET = glow(0xa04cf0), CORE = glow(0xe6c4ff), HOLE = glow(0x1a0c28);
type Point = [number, number, number];
const STONES = (trim: THREE.Material) => ({ stone: STONE, dark: DARK, trim, glow: VIOLET });

/** Cracks in a face that looks towards +z, through which the dark light shows. Each line gets thinner. */
const cracks = (g: THREE.Object3D, z: number, lines: [number, number][][], thick = 0.022): void => {
  for (const l of lines) part(g, horn(l.map(([x, y]): Point => [x, y, z]), thick, 0.006, 5, 16), VIOLET);
};
/** A keyhole, higher than a hand, with a stone rim. */
function keyhole(g: THREE.Object3D, y: number, z: number, r: number): void {
  for (const [k, m, d] of [[1.55, DARK, 0], [1, VIOLET, 0.012], [0.55, HOLE, 0.022]] as const) {
    const q = r * k;
    part(g, new THREE.CircleGeometry(q, 14), m, 0, y, z + d);
    part(g, new THREE.ShapeGeometry(new THREE.Shape([[-0.4 * q, 0], [0.4 * q, 0], [0.75 * q, -2.1 * r - q * 0.4], [-0.75 * q, -2.1 * r - q * 0.4]].map(([a, b]) => new THREE.Vector2(a, b)).reverse())), m, 0, y, z + d);
  }
}
const tuft = (g: THREE.Object3D, x: number, y: number, z: number, r: number, seed: number): THREE.Mesh => part(g, rough(new THREE.IcosahedronGeometry(r, 1), r * 0.5, seed).scale(1, 0.4, 1), seed % 2 ? MOSS : GRASS, x, y, z);
/** A dark door in which something turns; it stands on its lower edge and looks towards +z. */
function portal(g: THREE.Object3D, t: number, w: number, h: number, frame: THREE.Material): void {
  part(g, lancet(w * 1.42, h * 1.18), frame, 0, -0.01, 0.0);
  part(g, surface(30, 9, (u, v) => {
    const a = u * TURN, c = Math.cos(a), s = Math.sin(a), up = s > 0 ? h * 0.55 * s * (1 - 0.12 * Math.abs(c)) : h * 0.45 * Math.max(-1, s * 1.35); // roughly the shape of the door
    return [c * (w / 2) * v, h * 0.45 + up * v, 0.012];
  }, [0x0c0418, 0x2a0c58, 0x6a22c8, 0xb45cff, 0xf0d2ff], (u, v) => 0.1 + v * 0.5 + 0.32 * Math.sin((u * 2 + t) * TURN + v * 6) * Math.min(1, v * 2)), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, side: THREE.DoubleSide }));
}
/** Mist that crawls outwards over the ground. */
const mist = (g: THREE.Object3D, t: number, n: number, from: number, to: number, y: number, size: number): void => {
  for (let i = 0; i < n; i++) { const q = (t + i * 0.618) % 1, a = i * 2.4, r = from + (to - from) * q; part(g, new THREE.IcosahedronGeometry(size * (0.6 + 0.6 * q), 1).scale(1, 0.55, 1), glow(0xa468f0, 0.5 * Math.sin(q * Math.PI)), Math.cos(a) * r, y + 0.03 * q, Math.sin(a) * r); }
};
/** Souls: sparks with a tail that rise in a curve. */
const sparks = (g: THREE.Object3D, t: number, n: number, y: number, up: number, r: number): void => {
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) {
    const q = (t + i / n) % 1 - k * 0.045, a = i * 2.4 + q * 3;
    if (q > 0) part(g, new THREE.OctahedronGeometry((0.036 - k * 0.009) * (1 - 0.6 * q)), k ? VIOLET : CORE, Math.cos(a) * r, y + up * q, Math.sin(a) * r);
  }
};
/** The shape of a coffin, wide at the shoulders: length along y, thickness along z. */
const coffin = (long: number, wide: number, deep: number): THREE.BufferGeometry => {
  const s = new THREE.Shape(([[-0.26, 0], [0.26, 0], [0.5, 0.68], [0.3, 1], [-0.3, 1], [-0.5, 0.68]] as [number, number][]).map(([x, y]) => new THREE.Vector2(x * wide, y * long)));
  return new THREE.ExtrudeGeometry(s, { depth: deep, bevelEnabled: true, bevelSize: 0.014, bevelThickness: 0.014, bevelSegments: 1 });
};

export const tomb: Model = [
  (g, t) => {
    const top = plinth(g, 0, STONES(SILVER)), f = facing(g, top);
    f.rotation.y -= 0.12;
    part(g, rough(drum(0.36, 0.4, 0.06, 9), 0.04, 2), EARTH, 0, top - 0.01);
    // It stands half upright in the earth, and light comes out below the lid
    const box = new THREE.Group();
    box.position.set(0.0, 0.0, 0.14);
    box.rotation.x = -0.62;
    f.add(box);
    part(box, coffin(0.92, 0.5, 0.2), STONE, 0, 0, -0.2);
    part(box, coffin(0.84, 0.42, 0.01), VIOLET, 0, 0.04, 0.012);
    part(box, coffin(0.74, 0.32, 0.01), HOLE, 0, 0.1, 0.022);
    const lid = new THREE.Group();
    lid.position.set(0.1, 0.02, 0.15 + 0.03 * wave(t));
    lid.rotation.set(0.05 + 0.03 * wave(t, 0.2), 0.06, -0.15);
    box.add(lid);
    part(lid, coffin(0.94, 0.52, 0.055), PALE);
    part(lid, coffin(0.76, 0.38, 0.03), STONE, 0, 0.08, 0.055);
    cracks(lid, 0.1, [[[0.14, 0.72], [0.02, 0.62], [0.07, 0.5], [-0.05, 0.36], [0, 0.22]], [[0.05, 0.5], [0.13, 0.44], [0.12, 0.36]]]);
    tuft(lid, -0.13, 0.86, 0.05, 0.13, 3); tuft(lid, 0.17, 0.62, 0.04, 0.08, 4);
    // Roots hold it in the ground
    for (const [x, z, h, s] of [[-0.27, 0.12, 0.42, 1], [0.27, 0.16, 0.32, -1]]) part(f, horn([[x * 1.25, -0.03, z + 0.12], [x * 1.1, h * 0.5, z + 0.08], [x * 0.85, h, z - 0.05], [x * 0.55, h * 1.25, z + 0.02 * s]], 0.045, 0.012, 6, 14), ROOT);
    tuft(f, -0.3, 0.02, 0.12, 0.1, 5); tuft(f, 0.28, 0.02, 0.05, 0.11, 6); tuft(f, 0.08, 0.02, 0.33, 0.08, 7);
    around(5, 0.35, 0.4, (x, z, a, i) => lean(part(g, rough(new THREE.BoxGeometry(0.11, 0.1 + (i % 2) * 0.08, 0.1), 0.04, i), i % 2 ? DARK : STONE, x, 0.17, z), a, 0.2));
    mist(g, t, 6, 0.1, 0.42, top + 0.05, 0.08);
    sparks(g, t, 4, top + 0.3, 0.65, 0.2);
  },
  (g, t) => {
    const top = plinth(g, 1, STONES(SILVER)), h = new THREE.Group();
    h.position.y = top;
    h.rotation.y = 0.26; // the door looks to the viewer's left, one side wall is visible
    g.add(h);
    part(h, rough(new THREE.BoxGeometry(0.78, 0.08, 0.78, 3, 1, 3), 0.03), DARK, 0, 0.03);
    part(h, rough(new THREE.BoxGeometry(0.58, 0.72, 0.6, 3, 4, 3), 0.025, 3), STONE, 0, 0.42);
    // Steep roof of slate slabs, one row above the other
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) {
      const slab = part(h, rough(new THREE.BoxGeometry(0.05, 0.25, 0.82 - i * 0.015, 1, 1, 4), 0.025, i * 2 + s), i % 2 ? SLATE : DARK, s * (0.36 - i * 0.098), 0.82 + i * 0.185, 0);
      slab.rotation.z = s * 0.49;
    }
    for (const z of [0.3, -0.3]) {
      const gable = new THREE.Shape([[-0.29, 0], [0.29, 0], [0, 0.6]].map(([x, y]) => new THREE.Vector2(x, y)));
      part(h, new THREE.ExtrudeGeometry(gable, { depth: 0.03, bevelEnabled: false }), STONE, 0, 0.76, z - 0.015);
    }
    part(h, rough(new THREE.BoxGeometry(0.1, 0.09, 0.9, 1, 1, 5), 0.03), PALE, 0, 1.46);
    for (const z of [0.42, -0.42]) part(h, horn([[0, 1.42, z * 0.95], [0, 1.52, z * 1.08], [0, 1.68, z * 1.02]], 0.055, 0.01, 5), PALE);
    const front = new THREE.Group();
    front.position.set(0, 0.07, 0.315);
    h.add(front);
    portal(front, t, 0.3, 0.64, DARK);
    keyhole(front, 0.99, 0.02, 0.05);
    for (const s of [-1, 1]) { // heavy pillars
      part(h, rough(new THREE.BoxGeometry(0.13, 0.76, 0.13, 1, 4, 1), 0.025, s + 2), PALE, s * 0.3, 0.42, 0.34);
      part(h, new THREE.BoxGeometry(0.18, 0.06, 0.18), DARK, s * 0.3, 0.82, 0.34);
      part(h, new THREE.BoxGeometry(0.17, 0.08, 0.17), DARK, s * 0.3, 0.09, 0.34);
      part(h, rough(new THREE.BoxGeometry(0.13, 0.76, 0.13, 1, 4, 1), 0.025, s + 5), PALE, s * 0.3, 0.42, -0.3);
    }
    for (const [x, y, z, r] of [[-0.3, 0.98, 0.2, 0.15], [0.33, 0.94, -0.12, 0.17], [0.2, 1.2, 0.22, 0.13], [0.03, 1.5, -0.12, 0.13], [0.38, 0.82, 0.28, 0.1]]) tuft(h, x, y, z, r, Math.round(r * 100));
    const side = new THREE.Group();
    side.rotation.y = Math.PI / 2;
    h.add(side);
    for (const x of [-0.13, 0.13]) { part(side, lancet(0.15, 0.4), DARK, x, 0.25, 0.302); part(side, lancet(0.085, 0.3), VIOLET, x, 0.29, 0.31); }
    for (let i = 0; i < 3; i++) part(h, rough(new THREE.BoxGeometry(0.44 - i * 0.03, 0.05, 0.1), 0.012, i), PALE, 0, 0.1 - i * 0.05, 0.4 + i * 0.055);
    for (const [x, z] of [[0.42, 0.12], [0.4, -0.25]]) part(h, horn([[x, 0, z], [x - 0.05, 0.3, z + 0.05], [x - 0.09, 0.55, z - 0.03], [x - 0.1, 0.8, z + 0.08]], 0.04, 0.012, 5), ROOT);
    const o = new THREE.Group(); // mist from the door
    o.position.set(0.08, 0.02, 0.4);
    h.add(o);
    mist(o, t, 6, 0.02, 0.24, 0.05, 0.08);
    sparks(g, t, 5, top + 0.4, 1.25, 0.42);
  },
  (g, t) => {
    const top = plinth(g, 2, STONES(GOLD));
    // A mound of earth, grown over with grass; a door of heavy stones leads into it
    part(g, rough(new THREE.CylinderGeometry(0.24, 0.47, 0.55, 11, 4), 0.09, 2), EARTH, 0, top + 0.25);
    around(9, 0.3, 0.5, (x, z, _, i) => { if (x + z < 0.25) tuft(g, x, top + 0.42 + (i % 2) * 0.08, z, 0.14, i); });
    around(8, 0.43, 0.2, (x, z, _, i) => { if (Math.abs(x - z) > 0.3 || x + z < 0) part(g, rough(new THREE.DodecahedronGeometry(0.08), 0.05, i), i % 3 ? SLATE : STONE, x, top + 0.04, z); });
    const f = facing(g, top), door = new THREE.Group();
    door.position.set(0, 0, 0.46);
    f.add(door);
    portal(door, t, 0.3, 0.56, DARK);
    for (const s of [-1, 1]) part(door, rough(new THREE.BoxGeometry(0.13, 0.6, 0.16, 1, 4, 1), 0.035, s + 4), STONE, s * 0.215, 0.27, 0).rotation.z = s * 0.06;
    part(door, rough(new THREE.BoxGeometry(0.62, 0.14, 0.2, 4, 1, 1), 0.04, 5), PALE, 0, 0.62, 0);
    tuft(door, -0.2, 0.7, 0, 0.11, 3); tuft(door, 0.12, 0.7, 0.02, 0.13, 6);
    // The obelisk: one piece of bone-coloured stone, cracked from top to bottom, its point broken off
    const base = 0.4, high = 1.95, wide = (h: number) => 0.23 - 0.068 * h;
    part(g, rough(new THREE.CylinderGeometry(wide(high) * Math.SQRT2, wide(0) * Math.SQRT2, high, 4, 9).rotateY(Math.PI / 4), 0.028, 3), PALE, 0, top + base + high / 2);
    const tip = part(g, rough(new THREE.ConeGeometry(wide(high) * Math.SQRT2 * 0.9, 0.3, 4, 2).rotateY(Math.PI / 4), 0.02, 2), PALE, 0.02, top + base + high + 0.2 + 0.02 * wave(t), -0.02);
    tip.rotation.z = -0.16;
    part(g, new THREE.CylinderGeometry(0.05, 0.08, 0.1, 4), VIOLET, 0, top + base + high + 0.02);
    // Left and right face are cracked differently
    const splits: [number, number][][][] = [
      [[[0.05, 1.86], [0.0, 1.66], [0.06, 1.46], [-0.04, 1.24], [0.03, 1.02], [-0.07, 0.8], [-0.02, 0.6]], [[-0.04, 1.24], [-0.12, 1.12], [-0.11, 1.0]], [[0.06, 1.46], [0.11, 1.34]], [[0.03, 1.02], [0.12, 0.9], [0.13, 0.76]]],
      [[[-0.16, 0.98], [-0.06, 0.88], [-0.08, 0.72], [0.05, 0.58], [0.03, 0.36]], [[-0.06, 0.88], [0.05, 0.94], [0.12, 0.88]]],
    ];
    splits.forEach((lines, side) => {
      const face = new THREE.Group();
      face.rotation.y = (side * Math.PI) / 2;
      g.add(face);
      const plate = new THREE.Group();
      plate.position.set(0, top + base, wide(0) + 0.012);
      plate.rotation.x = -0.068;
      face.add(plate);
      cracks(plate, 0, lines, 0.028);
    });
    for (const h of [0.3, 0.41]) part(g, rough(new THREE.CylinderGeometry(wide(h) * 1.6, wide(h) * 1.66, 0.09, 4, 1).rotateY(Math.PI / 4), 0.025, h * 7), SLATE, 0, top + base + h);
    // Roots have climbed it and hold it like a hand
    for (const [start, twist, long, thick] of [[0.1, 0.85, 1.75, 0.07], [2.3, 0.7, 1.5, 0.065], [4.2, 0.9, 2.0, 0.07], [5.3, -0.55, 1.1, 0.055], [1.9, -0.6, 1.35, 0.05]]) {
      part(g, horn(Array.from({ length: 11 }, (_, k): Point => {
        const v = k / 10, h = v * long, a = start + v * twist * TURN * 0.8, r = k === 0 ? 0.47 : k === 1 ? 0.4 : k === 10 ? 0.3 : (wide(Math.max(0, h - base)) * 1.27 + (h < 0.55 ? 0.12 * (0.55 - h) / 0.55 : 0));
        return [Math.cos(a) * r, top + (k === 0 ? -0.02 : h), Math.sin(a) * r];
      }), thick, 0.014, 6, 40), ROOT);
    }
    for (const [x, y, z, r] of [[0.14, 1.02, 0.16, 0.08], [-0.05, 1.5, 0.17, 0.07], [0.15, 1.95, 0.0, 0.06], [-0.1, 2.36, 0.06, 0.07]]) tuft(g, x, top + y, z, r, Math.round(r * 100));
    // Three sarcophagi, torn out of the earth, circle it slowly
    around(3, 0.45, (t * TURN) / 3, (x, z, a) => {
      const o = new THREE.Group();
      o.position.set(x, top + 1.0 + 0.24 * wave(a / TURN + 0.1), z);
      o.rotation.set(0, Math.PI / 2 - a, 0.22, 'YXZ');
      g.add(o);
      part(o, coffin(0.5, 0.25, 0.08), SLATE, 0, 0, -0.06);
      part(o, coffin(0.43, 0.19, 0.015), VIOLET, 0, 0.03, 0.04);
      part(o, coffin(0.43, 0.185, 0.035), PALE, 0, 0.03, 0.062);
      part(o, rough(new THREE.DodecahedronGeometry(0.075), 0.04, 2).scale(1, 0.8, 0.8), EARTH, 0, -0.03, 0);
      part(o, horn([[0.02, -0.04, 0], [0.05, -0.14, 0.02], [0.02, -0.24, 0]], 0.02, 0.006, 5), ROOT);
      const q = (t * 2) % 1;
      part(o, new THREE.DodecahedronGeometry(0.022 * (1 - 0.5 * q)), EARTH, -0.03, -0.08 - 0.5 * q * q, 0); // soil falls off
    });
    mist(f, t, 5, 0.42, 0.56, 0.02, 0.06);
  },
];
