// The small animals of the forest. They look towards +z; `f` is 0..1 of one step, or of looking around for the owl.
import * as THREE from 'three';
import type { ANIMALS } from '../../client/sheets.ts';
import { ball, glow, horn, matte, part, TURN } from './parts.ts';
import { rough } from './studio.ts';
import { style } from './style.ts';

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

type Makers = Record<(typeof ANIMALS)[number], (f: number) => THREE.Object3D>;
const MAKE: Makers = {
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

/** What lives there instead in the dark style, with the same steps. Nearly black with glowing eyes, so that nobody takes them for monsters of a wave. */
const BEASTS: Makers = {
  hare(f) { // a spider, large as a cat
    const g = new THREE.Group(), hide = matte(0x4e4258), a = f * TURN, bob = 0.015 * Math.sin(a * 2);
    lump(g, hide, [0, 0.27 + bob, -0.22], [0.36, 0.32, 0.42]);
    lump(g, hide, [0, 0.21 + bob, 0.1], [0.22, 0.17, 0.26]);
    for (const [y, z, s] of [[0.42, -0.28, 0.05], [0.44, -0.2, 0.04], [0.42, -0.12, 0.03]]) part(g, new THREE.OctahedronGeometry(s), glow(0xb8ff5a), 0, y + bob, z); // marks on its back
    for (const e of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const step = Math.sin(a + (i % 2 ? Math.PI : 0) + (e > 0 ? 0 : Math.PI)), turn = (i - 1.5) * 0.55 + step * 0.16, lift = Math.max(0, Math.cos(a + (i % 2 ? Math.PI : 0) + (e > 0 ? 0 : Math.PI))) * 0.09;
        const at = (far: number, y: number): [number, number, number] => [e * Math.cos(turn) * far, y, 0.08 - Math.sin(turn) * far];
        part(g, horn([at(0.07, 0.2), at(0.27, 0.47 + lift), at(0.42, 0.25 + lift), at(0.52, lift)], 0.036, 0.012, 5, 8), hide);
      }
      part(g, new THREE.ConeGeometry(0.025, 0.11, 4).rotateX(Math.PI), matte(0xd8ccb0), e * 0.045, 0.13 + bob, 0.23);
      part(g, ball(0.026, 6), glow(0xb8ff5a), e * 0.045, 0.25 + bob, 0.215);
      part(g, ball(0.016, 6), glow(0xb8ff5a), e * 0.085, 0.27 + bob, 0.18);
    }
    return g;
  },
  fox(f) { // a hound with embers in its hide
    const g = new THREE.Group(), hide = matte(0x51424a), bone = matte(0xd8ccb0), ember = glow(0xff5a1e), a = f * TURN;
    lump(g, hide, [0, 0.5, 0.17], [0.36, 0.42, 0.46]); // heavy shoulders, thin behind
    lump(g, hide, [0, 0.43, -0.16], [0.25, 0.27, 0.46]);
    lump(g, hide, [0, 0.55, 0.45], [0.23, 0.22, 0.27]);
    lump(g, hide, [0, 0.51, 0.62], [0.14, 0.11, 0.24]);
    const jaw = part(g, new THREE.BoxGeometry(0.1, 0.035, 0.2), hide, 0, 0.425, 0.58);
    jaw.rotation.x = 0.3;
    part(g, new THREE.BoxGeometry(0.07, 0.03, 0.14), ember, 0, 0.455, 0.59);
    for (let i = 0; i < 6; i++) part(g, new THREE.ConeGeometry(0.04, 0.2 - Math.abs(i - 1.5) * 0.022, 4), hide, 0, 0.73 - i * 0.045, 0.28 - i * 0.115).rotation.x = -0.65;
    for (const e of [-1, 1]) {
      part(g, horn([[e * 0.07, 0.63, 0.42], [e * 0.16, 0.76, 0.36], [e * 0.13, 0.86, 0.22]], 0.035, 0.006, 5, 6), bone);
      part(g, new THREE.ConeGeometry(0.012, 0.06, 4).rotateX(Math.PI), bone, e * 0.045, 0.45, 0.69);
      for (const [y, z, tilt] of [[0.55, 0.12, 0.4], [0.47, 0.0, 0.2], [0.44, -0.12, 0.5]]) part(g, new THREE.BoxGeometry(0.02, 0.13, 0.022), ember, e * (z > 0.1 ? 0.17 : z < 0 ? 0.115 : 0.145), y, z).rotation.x = tilt;
      leg(g, hide, e * 0.11, 0.4, 0.24, 0.4, 0.06, Math.sin(a + (e > 0 ? 0 : Math.PI)) * 0.55);
      leg(g, hide, e * 0.09, 0.38, -0.26, 0.38, 0.05, Math.sin(a + (e > 0 ? Math.PI : 0)) * 0.55);
    }
    part(g, horn([[0, 0.45, -0.34], [0.05 * Math.sin(a), 0.42, -0.52], [0.1 * Math.sin(a), 0.52, -0.7]], 0.045, 0.01, 5, 6), hide);
    eyes(g, 0.075, 0.6, 0.56, 0.026, glow(0xffb02a));
    return g;
  },
  fawn(f) { // a black stag with a bare skull
    const g = new THREE.Group(), hide = matte(0x58526a), bone = matte(0xe4dcc4, { emissive: 0x6a8a70, emissiveIntensity: 0.18 }), a = f * TURN;
    lump(g, hide, [0, 0.66, 0.14], [0.33, 0.42, 0.4]);
    lump(g, hide, [0, 0.62, -0.15], [0.25, 0.29, 0.48]);
    part(g, new THREE.CylinderGeometry(0.085, 0.14, 0.4, 7), hide, 0, 0.85, 0.32).rotation.x = 0.7;
    for (let i = 0; i < 7; i++) { const e = (i % 3) - 1; part(g, new THREE.ConeGeometry(0.035, 0.24, 4).rotateX(Math.PI), hide, e * 0.09, 0.62 - (i % 2) * 0.08, 0.05 + i * 0.05); } // ragged fur
    for (let i = 0; i < 3; i++) for (const e of [-1, 1]) part(g, new THREE.TorusGeometry(0.13, 0.014, 4, 8, 2).rotateZ(e > 0 ? -1 : 2.1), bone, 0, 0.6, -0.06 - i * 0.085); // ribs
    lump(g, bone, [0, 1.0, 0.47], [0.17, 0.18, 0.2]);
    part(g, new THREE.CylinderGeometry(0.035, 0.07, 0.22, 6).rotateX(TURN / 4), bone, 0, 0.95, 0.63).rotation.x = 0.25;
    for (const e of [-1, 1]) {
      part(g, horn([[e * 0.05, 1.08, 0.42], [e * 0.22, 1.2, 0.34], [e * 0.27, 1.38, 0.4], [e * 0.2, 1.52, 0.44]], 0.026, 0.007, 5, 8), bone);
      for (const [x, y, z, long, tilt] of [[0.2, 1.24, 0.4, 0.16, -0.1], [0.32, 1.32, 0.36, 0.17, 0.9], [0.3, 1.45, 0.4, 0.13, 0.6]]) part(g, new THREE.ConeGeometry(0.014, long, 4), bone, e * x, y, z).rotation.z = -e * tilt;
      leg(g, hide, e * 0.1, 0.55, 0.2, 0.55, 0.045, Math.sin(a + (e > 0 ? 0 : Math.PI)) * 0.4);
      leg(g, hide, e * 0.09, 0.55, -0.27, 0.55, 0.045, Math.sin(a + (e > 0 ? Math.PI : 0)) * 0.4);
    }
    eyes(g, 0.07, 1.02, 0.545, 0.03, glow(0x7affb0));
    return g;
  },
  owl(f) { // a raven
    const g = new THREE.Group(), i = Math.round(f * 8), feather = matte(0x4a4660), head = new THREE.Group(), beak = matte(0x57505c);
    lump(g, feather, [0, 0.22, 0], [0.25, 0.4, 0.28]).rotation.x = 0.3;
    for (const e of [-1, 1]) { const w = lump(g, feather, [e * 0.12, 0.2, -0.05], [0.07, 0.36, 0.24]); w.rotation.x = 0.35; }
    part(g, new THREE.BoxGeometry(0.13, 0.025, 0.26), feather, 0, 0.07, -0.2).rotation.x = -0.5;
    lump(head, feather, [0, 0, 0], [0.2, 0.19, 0.22]);
    part(head, new THREE.ConeGeometry(0.042, 0.2, 5).rotateX(TURN / 4), beak, 0, -0.01, 0.18).rotation.x = 0.15;
    for (let k = 0; k < 3; k++) part(head, new THREE.ConeGeometry(0.022, 0.11, 4), feather, (k - 1) * 0.045, 0.08, -0.08).rotation.x = -0.9;
    if (i !== 1) eyes(head, 0.078, 0.03, 0.07, 0.026, glow(0xff3a2a));
    head.position.set(0, 0.46, 0.06);
    head.rotation.y = [0, 0, 0.6, 1.1, 0.6, -0.6, -1.1, -0.6][i];
    g.add(head);
    return g;
  },
  bird(f) { // a bat
    const g = new THREE.Group(), fur = matte(0x5a4a62), skin = matte(0x7a5a74, { side: THREE.DoubleSide }), beat = Math.sin(f * TURN);
    lump(g, fur, [0, 0, 0], [0.13, 0.13, 0.26]);
    lump(g, fur, [0, 0.05, 0.15], [0.13, 0.13, 0.13]);
    eyes(g, 0.035, 0.07, 0.21, 0.016, glow(0xff4a2a));
    const flat = (points: number[][]) => { const s = new THREE.BufferGeometry(); s.setAttribute('position', new THREE.Float32BufferAttribute(points.slice(1, -1).flatMap((p, i) => [...points[0], ...p, ...points[i + 2]]), 3)); s.computeVertexNormals(); return s; };
    for (const e of [-1, 1]) {
      part(g, new THREE.ConeGeometry(0.032, 0.12, 4), fur, e * 0.045, 0.14, 0.14).rotation.z = -e * 0.25;
      // The arm, and the hand that follows a little later; three points at the back edge
      const arm = new THREE.Group(), hand = new THREE.Group();
      part(arm, flat([[0, 0, 0.1], [e * 0.24, 0.03, 0.15], [e * 0.24, 0, -0.17], [e * 0.13, 0, -0.08], [0, 0, -0.12]]), skin);
      part(hand, flat([[0, 0.03, 0.15], [e * 0.3, 0, -0.05], [e * 0.17, 0, -0.07], [e * 0.12, 0, -0.2], [0, 0, -0.17]]), skin);
      hand.position.x = e * 0.24;
      hand.rotation.z = e * Math.sin(f * TURN - 0.9) * 0.6;
      arm.rotation.z = e * beat * 0.75;
      arm.add(hand);
      g.add(arm);
    }
    g.position.y = 0.35 - beat * 0.04;
    return new THREE.Group().add(g);
  },
};
export const animal = (kind: (typeof ANIMALS)[number], f: number): THREE.Object3D => (style.dark ? BEASTS : MAKE)[kind](f);
