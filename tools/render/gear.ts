// Heads, helmets and weapons for the figures from the character packs, whose own heads are large and friendly.
// Everything is in the space of the bone that holds it: a head is about 1 high, and looks towards +z.
import * as THREE from 'three';
import { ball, drum, glow, horn, matte, part, TURN } from './parts.ts';
import { rough } from './studio.ts';

const IRON = matte(0x4a4c58, { roughness: 0.5 }), BRIGHT = matte(0xaab0c0, { roughness: 0.4 }), BONE = matte(0xe9dfc6), SHADOW = glow(0x07050b), WOOD = matte(0x4a3222);
const spike = (g: THREE.Object3D, m: THREE.Material, r: number, long: number, at: [number, number, number], turn: [number, number, number] = [0, 0, 0]): void => {
  part(g, new THREE.ConeGeometry(r, long, 6).translate(0, long / 2, 0), m, ...at).rotation.set(...turn);
};
/** Only two eyes shine out of the dark. */
function dark(g: THREE.Object3D, color: number, z = 0.36, size = 0.4): void {
  part(g, ball(size, 9).scale(1, 1.1, 0.9), SHADOW, 0, 0.42, z - 0.36);
  for (const s of [-1, 1]) part(g, ball(0.075, 7).scale(1.5, 0.75, 0.6), glow(color), s * 0.17, 0.47, z).rotation.z = s * 0.35;
}
/** Makes the holes of a skull large and black, with a spark in each eye. */
function sockets(g: THREE.Object3D, color: number): void {
  for (const s of [-1, 1]) {
    part(g, ball(0.135, 8).scale(1.05, 1, 0.7), SHADOW, s * 0.17, 0.42, 0.36);
    part(g, ball(0.055, 6), glow(color), s * 0.17, 0.42, 0.46);
  }
  part(g, new THREE.ConeGeometry(0.06, 0.13, 3), SHADOW, 0, 0.25, 0.43);
}
/** A hood that hangs over the face, and a collar. */
function cowl(g: THREE.Object3D, cloth: THREE.Material, trim: THREE.Material): void {
  part(g, rough(ball(0.55, 9).scale(0.95, 1.08, 1), 0.04), cloth, 0, 0.47, -0.14);
  part(g, rough(new THREE.ConeGeometry(0.4, 0.75, 9), 0.04), cloth, 0, 0.92, -0.36).rotation.x = -0.85;
  part(g, new THREE.TorusGeometry(0.42, 0.085, 7, 20).scale(0.95, 1.15, 1), trim, 0, 0.46, 0.2).rotation.x = 0.12;
  part(g, rough(new THREE.ConeGeometry(0.78, 0.5, 11, 1, true), 0.05), cloth, 0, -0.05, -0.05);
}

export const HEADS: Record<string, (g: THREE.Object3D) => void> = {
  /** Horned iron helmet with a nose guard, and a braided beard. */
  raider(g) {
    dark(g, 0xffa030, 0.38);
    part(g, rough(new THREE.SphereGeometry(0.54, 12, 6, 0, TURN, 0, TURN / 4), 0.03), IRON, 0, 0.52, 0);
    part(g, new THREE.TorusGeometry(0.53, 0.06, 6, 20).rotateX(TURN / 4), BRIGHT, 0, 0.54, 0);
    part(g, rough(new THREE.BoxGeometry(0.11, 0.44, 0.08), 0.02), BRIGHT, 0, 0.42, 0.5);
    for (const s of [-1, 1]) {
      part(g, rough(new THREE.BoxGeometry(0.09, 0.5, 0.42, 1, 2, 2), 0.04), IRON, s * 0.45, 0.28, 0.16);
      part(g, horn([[s * 0.45, 0.72, 0], [s * 0.95, 0.8, 0], [s * 1.12, 1.15, 0.08], [s * 0.98, 1.5, 0.2]], 0.17, 0.02), BONE);
      spike(g, matte(0x9a2f16), 0.13, 0.62, [s * 0.13, 0.12, 0.34], [TURN / 2 - 0.25, 0, s * 0.12]);
    }
    spike(g, matte(0xb43c1c), 0.15, 0.78, [0, 0.14, 0.38], [TURN / 2 - 0.2, 0, 0]);
    spike(g, BRIGHT, 0.08, 0.32, [0, 1.0, 0]);
  },
  knight(g) { dark(g, 0xfff0a0, 0.45, 0.46); },
  archer(g) { cowl(g, matte(0x6d6a34), matte(0x9a8a45)); dark(g, 0xfff07a, 0.3); part(g, rough(new THREE.BoxGeometry(0.62, 0.3, 0.3, 3, 2, 2), 0.05), matte(0x4d4a28), 0, 0.14, 0.2); },
  priest(g) {
    cowl(g, matte(0xd9cfae), matte(0xe0a93a, { metalness: 0.3, roughness: 0.4 }));
    dark(g, 0xffffff, 0.3);
    for (let i = -2; i <= 2; i++) spike(g, glow(0xffdf80), 0.05, i ? 0.36 : 0.5, [i * 0.17, 0.98 - Math.abs(i) * 0.1, 0.12], [0, 0, -i * 0.3]);
  },
  /** What is left of a helmet, on a skull whose eyes burn. */
  crown(g) {
    part(g, new THREE.TorusGeometry(0.45, 0.075, 6, 20).rotateX(TURN / 4), IRON, 0, 0.72, -0.02).scale.y = 1.5;
    for (let i = 0; i < 7; i++) { const a = (i / 7) * TURN; if (i !== 2) spike(g, IRON, 0.08, 0.26 + (i % 3) * 0.12, [Math.sin(a) * 0.45, 0.76, Math.cos(a) * 0.45], [Math.cos(a) * 0.25, 0, -Math.sin(a) * 0.25]); }
    sockets(g, 0xc98bff);
  },
  skull(g) { sockets(g, 0xd9a0ff); },
  /** Antlers on the bare skull. */
  antlers(g) {
    sockets(g, 0xc07bff);
    for (const s of [-1, 1]) {
      part(g, horn([[s * 0.24, 0.8, 0], [s * 0.6, 1.1, -0.1], [s * 0.72, 1.55, 0], [s * 0.52, 1.95, 0.12]], 0.09, 0.015), matte(0x8d7a66));
      part(g, horn([[s * 0.6, 1.12, -0.08], [s * 0.95, 1.3, 0], [s * 1.08, 1.6, 0.1]], 0.06, 0.012), matte(0x8d7a66));
      part(g, horn([[s * 0.7, 1.45, -0.02], [s * 0.95, 1.65, 0.05], [s * 0.98, 1.9, 0.12]], 0.05, 0.012), matte(0x8d7a66));
    }
    part(g, new THREE.TorusGeometry(0.44, 0.06, 6, 18).rotateX(TURN / 4), matte(0x3a2350), 0, 0.72, 0);
  },
};

export const WEAPONS: Record<string, (g: THREE.Object3D) => void> = {
  /** Old and notched. */
  blade(g) {
    const s = new THREE.Shape([[-0.085, 0.16], [0.085, 0.16], [0.1, 0.55], [0.06, 0.62], [0.1, 0.72], [0.09, 1.12], [-0.02, 1.4], [-0.09, 1.1], [-0.07, 0.85], [-0.1, 0.78]].map(([x, y]) => new THREE.Vector2(x, y)));
    part(g, new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 1 }), matte(0x8a8f96, { roughness: 0.45 }), 0, 0, -0.015);
    part(g, new THREE.BoxGeometry(0.42, 0.07, 0.1), IRON, 0, 0.14, 0);
    part(g, drum(0.035, 0.035, 0.3), WOOD, 0, 0, 0);
  },
  shield(g) {
    part(g, rough(drum(0.4, 0.4, 0.07, 11).rotateX(TURN / 4), 0.04), WOOD, 0, 0, 0.12);
    part(g, new THREE.TorusGeometry(0.4, 0.045, 6, 18), IRON, 0, 0, 0.13);
    part(g, ball(0.13, 7), IRON, 0, 0, 0.16);
    spike(g, BRIGHT, 0.06, 0.22, [0, 0, 0.24], [TURN / 4, 0, 0]);
  },
  staff(g) {
    part(g, rough(drum(0.035, 0.05, 1.9, 7), 0.02), WOOD, 0, 0.25, 0);
    for (let i = 0; i < 4; i++) { const a = (i / 4) * TURN; part(g, horn([[0, 1.15, 0], [Math.cos(a) * 0.2, 1.3, Math.sin(a) * 0.2], [Math.cos(a) * 0.13, 1.6, Math.sin(a) * 0.13]], 0.045, 0.01, 5), BONE); }
    part(g, ball(0.13, 8), glow(0xc07bff), 0, 1.38, 0);
  },
};
