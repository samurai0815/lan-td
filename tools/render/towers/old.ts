// Base and column of the first tower design, used until every tower has a file of its own.
import * as THREE from 'three';
import { AIR, EARTH, FIRE, LIGHT, TOWERS, WATER } from '../../../shared/data.ts';
import { drum, glow, matte, part, TURN } from '../parts.ts';
import { rough } from '../studio.ts';
import type { Model } from './kit.ts';
import { CROWNS } from './old-crowns.ts';

const STONE = matte(0x8d93a6), DARK_STONE = matte(0x4d5163), BASALT = matte(0x3b3036), OBSIDIAN = matte(0x3a2c58, { roughness: 0.35 });
const GOLD = matte(0xe0a93c, { metalness: 0.35, roughness: 0.4 });
const LAVA = glow(0xff7a1c);

/** Square stepped base that every tower shares; it shows the level through its trim. */
function base(level: number): THREE.Group {
  const g = new THREE.Group();
  part(g, rough(new THREE.BoxGeometry(0.86, 0.1, 0.86, 3, 1, 3), 0.025), DARK_STONE, 0, 0.05);
  for (let i = 0; i < 4; i++) { // corner blocks
    const x = i % 2 ? 0.34 : -0.34, z = i < 2 ? 0.34 : -0.34;
    part(g, rough(new THREE.BoxGeometry(0.2, 0.17, 0.2), 0.03, i + 2), STONE, x, 0.12, z);
    if (level === 1) part(g, new THREE.ConeGeometry(0.055, 0.12, 4), STONE, x, 0.26, z);
    if (level === 2) part(g, new THREE.ConeGeometry(0.055, 0.3, 4), GOLD, x, 0.34, z);
  }
  part(g, drum(0.31, 0.36, 0.14), STONE, 0, 0.17);
  if (level > 0) part(g, drum(0.325, 0.325, 0.035), GOLD, 0, 0.255);
  return g;
}

/** The column shows the second element. Its top is at height `top`. */
function column(g: THREE.Object3D, element: number, top: number, w: number): void {
  const h = top - 0.24, middle = 0.24 + h / 2;
  switch (element) {
    case FIRE:
      part(g, rough(drum(w * 0.8, w * 1.15, h, 6), 0.03), BASALT, 0, middle);
      for (let i = 0; i < 6; i++) { // glowing cracks
        const a = (i / 6) * TURN + 0.4;
        part(g, rough(new THREE.BoxGeometry(0.035, h * (i % 2 ? 0.75 : 0.55), 0.03, 1, 4, 1), 0.03, i), LAVA, Math.cos(a) * w * 0.98, middle - 0.02, Math.sin(a) * w * 0.98).rotation.y = -a;
      }
      break;
    case WATER:
      part(g, drum(w * 0.75, w * 1.05, h, 10), matte(0x3f7fae), 0, middle);
      for (let i = 0; i < 3; i++) part(g, new THREE.TorusGeometry(w * (1.02 - i * 0.09), 0.028, 6, 20).rotateX(Math.PI / 2), matte(0x9fe0ff, { emissive: 0x2a86c8, emissiveIntensity: 0.6 }), 0, 0.3 + (i * h) / 3);
      break;
    case EARTH:
      for (let i = 0; i < 3; i++) part(g, rough(new THREE.DodecahedronGeometry(w * (1.12 - i * 0.1)).scale(1, h / 3 / w * 0.75, 1), 0.06, i), matte([0x8a6a48, 0x9c7b56, 0x7d6044][i]), 0, 0.24 + ((i + 0.5) * h) / 3).rotation.y = i;
      part(g, rough(new THREE.IcosahedronGeometry(w * 0.6, 1).scale(1, 0.4, 1), 0.05), matte(0x5f9a3c), 0.09, 0.27, 0.12);
      break;
    case AIR:
      part(g, drum(w * 0.55, w * 0.7, h, 12), matte(0xeef4f2), 0, middle);
      for (let i = 0; i < 14; i++) { // ribbon around the pillar
        const a = i * 0.75, r = w * 0.72;
        part(g, new THREE.BoxGeometry(0.09, 0.035, 0.035), matte(0x7fe0c4), Math.cos(a) * r, 0.27 + (i / 14) * (h - 0.05), Math.sin(a) * r).rotation.y = -a + Math.PI / 2;
      }
      break;
    case LIGHT:
      part(g, drum(w * 0.72, w * 0.9, h, 8), matte(0xfff3d8), 0, middle);
      for (let i = 0; i < 4; i++) part(g, new THREE.BoxGeometry(0.03, h * 0.6, 0.07), glow(0xffd84a), Math.cos((i * TURN) / 4) * w * 0.8, middle, Math.sin((i * TURN) / 4) * w * 0.8).rotation.y = (-i * TURN) / 4;
      part(g, drum(w * 0.95, w * 0.95, 0.05), GOLD, 0, top - 0.03);
      break;
    default: // DARK
      part(g, rough(drum(w * 0.65, w * 1.05, h, 5), 0.03), OBSIDIAN, 0, middle).rotation.y = 0.4;
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * TURN + 0.3;
        part(g, new THREE.ConeGeometry(0.045, 0.26, 4).translate(0, 0.13, 0), matte(0x8d55e0, { emissive: 0x5a20c0, emissiveIntensity: 0.6 }), Math.cos(a) * w * 0.95, 0.27 + (i % 2) * h * 0.35, Math.sin(a) * w * 0.95).rotation.set(Math.sin(a) * 0.8, 0, -Math.cos(a) * 0.8);
      }
  }
}

/** The first design of a tower, where all levels look alike. To be replaced one by one. */
export const old = (kind: number): Model => [0, 1, 2].map((level) => (to: THREE.Group, t: number) => { to.add(build(kind, level, t)); }) as unknown as Model;
function build(kind: number, level: number, time: number): THREE.Object3D {
  const [first, second = first] = TOWERS[kind].elements, g = base(level), top = 0.5 + level * 0.16;
  column(g, second, top, 0.2 + level * 0.02);
  const crown = new THREE.Group();
  crown.position.y = top;
  crown.scale.setScalar([0.86, 1.05, 1.28][level]);
  CROWNS[kind](crown, time, level);
  g.add(crown);
  return g;
}
