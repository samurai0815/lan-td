// The small animals of the forest. They look towards +z; `f` is 0..1 of one step, or of looking around for the owl.
import * as THREE from 'three';
import type { ANIMALS } from '../../client/sheets.ts';
import { ball, glow, matte, part, TURN } from './parts.ts';
import { rough } from './studio.ts';

const BLACK = matte(0x1d1a22), WHITE = matte(0xf6f0e6);
/** A round shape, stretched. */
const lump = (g: THREE.Object3D, m: THREE.Material, at: [number, number, number], size: [number, number, number]): THREE.Mesh => {
  const mesh = part(g, rough(new THREE.IcosahedronGeometry(0.5, 2), 0.03), m, ...at);
  mesh.scale.set(...size);
  return mesh;
};
const leg = (g: THREE.Object3D, m: THREE.Material, x: number, y: number, z: number, long: number, thick: number, swing: number): void => {
  const hip = new THREE.Group();
  hip.position.set(x, y, z);
  hip.rotation.x = swing;
  part(hip, new THREE.CylinderGeometry(thick, thick * 0.65, long, 6), m, 0, -long / 2);
  g.add(hip);
};
const eyes = (g: THREE.Object3D, x: number, y: number, z: number, size: number, m: THREE.Material = BLACK): void => {
  for (const e of [-1, 1]) part(g, ball(size, 6), m, e * x, y, z);
};

const MAKE: Record<(typeof ANIMALS)[number], (f: number) => THREE.Object3D> = {
  hare(f) {
    const g = new THREE.Group(), fur = matte(0xb98d66), up = Math.sin(f * Math.PI), lean = Math.cos(f * Math.PI) * 0.3 * Math.min(1, up * 3);
    lump(g, fur, [0, 0.2, -0.02], [0.26, 0.27, 0.42]);
    lump(g, fur, [0, 0.35, 0.2], [0.18, 0.19, 0.22]);
    lump(g, WHITE, [0, 0.24, -0.25], [0.12, 0.12, 0.12]);
    for (const e of [-1, 1]) {
      const ear = part(g, new THREE.ConeGeometry(0.038, 0.27, 5), fur, e * 0.05, 0.54, 0.14);
      ear.rotation.set(-0.25 - up * 0.6, 0, -e * 0.15);
      leg(g, fur, e * 0.09, 0.14, -0.1, 0.17, 0.05, up * 0.9);
      leg(g, fur, e * 0.06, 0.14, 0.13, 0.15, 0.032, -up * 0.8);
    }
    eyes(g, 0.075, 0.38, 0.26, 0.024);
    g.position.y = up * 0.24;
    g.rotation.x = -lean;
    return new THREE.Group().add(g);
  },
  fox(f) {
    const g = new THREE.Group(), fur = matte(0xe07a35), a = f * TURN;
    lump(g, fur, [0, 0.33, 0], [0.24, 0.25, 0.56]);
    lump(g, WHITE, [0, 0.3, 0.2], [0.17, 0.2, 0.2]);
    lump(g, fur, [0, 0.5, 0.33], [0.24, 0.21, 0.23]);
    part(g, new THREE.ConeGeometry(0.055, 0.17, 6).rotateX(TURN / 4), WHITE, 0, 0.46, 0.48);
    part(g, ball(0.024, 6), BLACK, 0, 0.465, 0.57);
    for (const e of [-1, 1]) {
      part(g, new THREE.ConeGeometry(0.05, 0.15, 4), fur, e * 0.08, 0.65, 0.3);
      leg(g, BLACK, e * 0.07, 0.25, 0.2, 0.25, 0.032, Math.sin(a + (e > 0 ? 0 : Math.PI)) * 0.6);
      leg(g, BLACK, e * 0.07, 0.25, -0.2, 0.25, 0.036, Math.sin(a + (e > 0 ? Math.PI : 0)) * 0.6);
    }
    const tail = new THREE.Group();
    lump(tail, fur, [0, 0, -0.2], [0.17, 0.17, 0.42]);
    lump(tail, WHITE, [0, 0, -0.41], [0.12, 0.12, 0.17]);
    tail.position.set(0, 0.36, -0.24);
    tail.rotation.set(0.25 + 0.1 * Math.sin(a * 2), 0.25 * Math.sin(a), 0);
    g.add(tail);
    eyes(g, 0.07, 0.53, 0.425, 0.02);
    return g;
  },
  fawn(f) { // white, with antlers of light
    const g = new THREE.Group(), fur = matte(0xe9f2ff, { emissive: 0x9fc4ff, emissiveIntensity: 0.25 }), horn = glow(0x9ff4ff), a = f * TURN;
    lump(g, fur, [0, 0.58, 0], [0.27, 0.29, 0.6]);
    const neck = part(g, new THREE.CylinderGeometry(0.06, 0.1, 0.4, 7), fur, 0, 0.78, 0.29);
    neck.rotation.x = 0.45;
    lump(g, fur, [0, 0.98, 0.42], [0.17, 0.17, 0.28]);
    part(g, ball(0.028, 6), BLACK, 0, 0.96, 0.56);
    lump(g, WHITE, [0, 0.64, -0.3], [0.1, 0.16, 0.1]);
    for (const e of [-1, 1]) {
      part(g, new THREE.ConeGeometry(0.035, 0.14, 4), fur, e * 0.12, 1.05, 0.33).rotation.z = -e * 1.1;
      for (const [x, y, z, long, tilt] of [[0.08, 1.17, 0.34, 0.26, 0.35], [0.15, 1.31, 0.32, 0.18, 0.9], [0.1, 1.33, 0.36, 0.16, -0.2]]) {
        part(g, new THREE.CylinderGeometry(0.01, 0.018, long, 4), horn, e * x, y, z).rotation.z = -e * tilt;
      }
      leg(g, fur, e * 0.08, 0.5, 0.2, 0.5, 0.032, Math.sin(a + (e > 0 ? 0 : Math.PI)) * 0.4);
      leg(g, fur, e * 0.08, 0.5, -0.2, 0.5, 0.036, Math.sin(a + (e > 0 ? Math.PI : 0)) * 0.4);
    }
    eyes(g, 0.075, 1.01, 0.47, 0.022);
    return g;
  },
  owl(f) {
    const g = new THREE.Group(), i = Math.round(f * 8), down = matte(0x9a7452), dark = matte(0x6d4f3a), head = new THREE.Group();
    lump(g, down, [0, 0.2, 0], [0.3, 0.42, 0.28]);
    lump(g, matte(0xd8bf98), [0, 0.18, 0.07], [0.2, 0.32, 0.2]);
    for (const e of [-1, 1]) lump(g, dark, [e * 0.14, 0.2, -0.01], [0.09, 0.32, 0.22]);
    lump(head, down, [0, 0, 0], [0.32, 0.25, 0.27]);
    for (const e of [-1, 1]) {
      part(head, new THREE.ConeGeometry(0.04, 0.12, 4), dark, e * 0.11, 0.13, 0).rotation.z = -e * 0.4;
      if (i === 1) continue; // blinks
      part(head, new THREE.CylinderGeometry(0.068, 0.068, 0.03, 10).rotateX(TURN / 4), glow(0xffd23a), e * 0.075, 0.015, 0.125);
      part(head, ball(0.03, 6), BLACK, e * 0.075, 0.015, 0.145);
    }
    part(head, new THREE.ConeGeometry(0.025, 0.07, 4).rotateX(2.2), matte(0xe8a030), 0, -0.04, 0.15);
    head.position.y = 0.46;
    head.rotation.y = [0, 0, 0.6, 1.1, 0.6, -0.6, -1.1, -0.6][i];
    g.add(head);
    return g;
  },
  bird(f) { // white, the client colours it
    const g = new THREE.Group(), m = matte(0xffffff, { side: THREE.DoubleSide }), up = Math.sin(f * TURN) * 0.85;
    lump(g, m, [0, 0, 0], [0.13, 0.12, 0.34]);
    lump(g, m, [0, 0.04, 0.17], [0.12, 0.12, 0.13]);
    part(g, new THREE.ConeGeometry(0.022, 0.08, 4).rotateX(TURN / 4), matte(0xffc050), 0, 0.035, 0.27);
    const flat = (points: number[]) => { const s = new THREE.BufferGeometry(); s.setAttribute('position', new THREE.Float32BufferAttribute(points, 3)); s.computeVertexNormals(); return s; };
    part(g, flat([0, 0, -0.1, 0.09, 0.01, -0.33, -0.09, 0.01, -0.33]), m);
    for (const e of [-1, 1]) {
      const wing = part(g, flat([0, 0, 0.11, 0, 0, -0.1, e * 0.24, 0.02, 0.08, 0, 0, -0.1, e * 0.22, 0.02, -0.1, e * 0.24, 0.02, 0.08, e * 0.24, 0.02, 0.08, e * 0.22, 0.02, -0.1, e * 0.42, 0, -0.08]), m);
      wing.rotation.z = e * up;
    }
    g.position.y = 0.35;
    return new THREE.Group().add(g);
  },
};
export const animal = (kind: (typeof ANIMALS)[number], f: number): THREE.Object3D => MAKE[kind](f);
