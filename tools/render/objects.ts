// Single things on and around the map: gates, crystals, the meteor, rocks and the stones of the portal.
import * as THREE from 'three';
import { drum, glow, matte, part } from './parts.ts';
import { rough } from './studio.ts';

const STONE = matte(0x8d93a6), DARK_STONE = matte(0x4d5163);
const GOLD = matte(0xe0a93c, { metalness: 0.35, roughness: 0.4 });
const TURN = Math.PI * 2;

/**
 * Stone arch over the track, open towards +x; the game draws the veil. The front is the pillar that stands
 * before the creeps, the back is everything behind them, with the shadow of both.
 */
export function gate(color: number, front: boolean): THREE.Object3D {
  const g = new THREE.Group(), back = new THREE.Group(), near = new THREE.Group();
  const glow = new THREE.MeshBasicMaterial({ color, toneMapped: false });
  for (const [to, z] of [[back, -1.02], [near, 1.02]] as const) {
    part(to, rough(new THREE.BoxGeometry(0.76, 0.36, 0.6, 2, 1, 2), 0.05), DARK_STONE, 0, 0.12, z);
    for (let i = 0; i < 5; i++) part(to, rough(new THREE.BoxGeometry(0.54 - i * 0.02, 0.43, 0.44 - i * 0.01), 0.05, i), STONE, 0, 0.48 + i * 0.42, z);
    part(to, rough(new THREE.ConeGeometry(0.38, 0.8, 4).rotateY(Math.PI / 4), 0.03), DARK_STONE, 0, 2.84, z);
    part(to, new THREE.OctahedronGeometry(0.13), glow, 0.32, 1.6, z);
    part(to, new THREE.OctahedronGeometry(0.07), glow, 0.32, 1.0, z);
    part(to, drum(0.37, 0.37, 0.07), GOLD, 0, 2.42, z);
  }
  for (let i = 0; i < 7; i++) { // arch
    const a = Math.PI * (0.07 + i * 0.143);
    part(back, rough(new THREE.BoxGeometry(0.48, 0.36, 0.42), 0.04, i + 5), i === 3 ? DARK_STONE : STONE, 0, 2.08 + Math.sin(a) * 0.6, Math.cos(a) * 0.86).rotation.x = -a + Math.PI / 2;
  }
  part(back, new THREE.OctahedronGeometry(0.17), glow, 0.3, 2.68, 0);
  if (front) return near;
  near.traverse((o) => { // only its shadow
    if (o instanceof THREE.Mesh) { o.material = (o.material as THREE.Material).clone(); o.material.colorWrite = o.material.depthWrite = false; }
  });
  g.add(back, near);
  return g;
}

/** A group of tall crystals. */
export function crystals(color: number, turn: number): THREE.Object3D {
  const g = new THREE.Group(), m = matte(color, { emissive: color, emissiveIntensity: 0.45, roughness: 0.25 });
  for (const [x, z, h, w] of [[0, 0, 0.95, 0.15], [0.2, 0.08, 0.55, 0.11], [-0.17, 0.13, 0.65, 0.11], [0.03, 0.24, 0.35, 0.09], [-0.1, -0.18, 0.5, 0.1]]) {
    const c = part(g, new THREE.CylinderGeometry(w * 0.75, w, h, 6), m, x, h / 2, z);
    part(c, new THREE.ConeGeometry(w * 0.75, w * 1.7, 6), m, 0, h / 2 + w * 0.85, 0);
    c.rotation.set(z * 0.9, 0, -x * 0.9);
  }
  g.rotation.y = turn;
  return g;
}

/** Glowing rock with cracks of lava. */
export function meteor(): THREE.Object3D {
  const g = new THREE.Group();
  part(g, rough(new THREE.IcosahedronGeometry(0.78, 2), 0.16, 3), matte(0x4a3430, { emissive: 0xff3a08, emissiveIntensity: 0.28 }));
  part(g, rough(new THREE.IcosahedronGeometry(0.735, 2), 0.09, 8), glow(0xff8a24));
  for (let i = 0; i < 9; i++) { // craters
    const a = i * 2.4, up = 1 - (2 * i + 1) / 9, flat = Math.sqrt(1 - up * up);
    part(g, new THREE.IcosahedronGeometry(0.1 + (i % 3) * 0.05, 0), glow(i % 2 ? 0xffc04a : 0xff7a1c), Math.cos(a) * flat * 0.72, up * 0.72, Math.sin(a) * flat * 0.72);
  }
  return g;
}

/** Sharp rocks that break out of the ground. */
export function spikes(kind: number): THREE.Object3D {
  const g = new THREE.Group(), m = [matte(0x8a6a48), matte(0x6f5439), matte(0x9c7d58)];
  for (let i = 0; i < 4; i++) {
    const a = i * 2.1 + kind * 1.3, r = i ? 0.24 : 0, h = i ? 0.7 + ((i * 7 + kind * 3) % 5) * 0.09 : 1.55 + (kind % 2) * 0.25;
    const s = part(g, rough(new THREE.ConeGeometry(i ? 0.17 : 0.25, h, 5, 3), 0.05, i + kind * 5), m[(i + kind) % 3], Math.cos(a) * r, h * 0.42, Math.sin(a) * r);
    s.rotation.set(Math.sin(a) * r * 1.5, a, -Math.cos(a) * r * 1.5);
  }
  return g;
}

/** Stones with runes around the vortex in the centre, on a flat step. */
export function portalRing(): THREE.Object3D {
  const g = new THREE.Group(), rune = glow(0xb98cff);
  part(g, new THREE.CylinderGeometry(1.0, 1.0, 0.04, 48), glow(0x150828));
  part(g, new THREE.RingGeometry(1.0, 1.42, 48).rotateX(-Math.PI / 2), DARK_STONE, 0, 0.05).castShadow = false;
  part(g, new THREE.CylinderGeometry(1.42, 1.46, 0.3, 48, 1, true), DARK_STONE, 0, -0.1);
  part(g, new THREE.TorusGeometry(1.41, 0.022, 6, 64).rotateX(Math.PI / 2), GOLD, 0, 0.055);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TURN, x = Math.cos(a), z = Math.sin(a), big = i % 4 === 2;
    part(g, rough(new THREE.BoxGeometry(0.25, big ? 0.24 : 0.16, 0.36, 2, 1, 2), 0.04, i), big ? DARK_STONE : STONE, x * 1.1, big ? 0.11 : 0.08, z * 1.1).rotation.y = -a;
    // Runes: a line and a crossbar, different on every other stone
    const mark = new THREE.Group();
    mark.position.set(x * 1.33, 0.055, z * 1.33);
    mark.rotation.y = -a;
    part(mark, new THREE.BoxGeometry(0.13, 0.02, 0.028), rune);
    part(mark, new THREE.BoxGeometry(0.028, 0.02, 0.11), rune, i % 2 ? 0.035 : -0.035).rotation.y = i % 3 ? 0.5 : -0.6;
    g.add(mark);
    if (big) part(g, new THREE.OctahedronGeometry(0.07), rune, x * 1.1, 0.27, z * 1.1);
  }
  return g;
}

/** Floats around the vortex: a splinter of dark rock with a glowing vein. */
export function runeStone(): THREE.Object3D {
  const g = new THREE.Group(), rock = matte(0x6d5a96), vein = glow(0xd9a8ff);
  part(g, drum(0.15, 0.13, 0.16, 5), rock, 0, 0.05);
  part(g, new THREE.ConeGeometry(0.15, 0.17, 5).rotateY(Math.PI / 5), rock, 0, 0.215);
  part(g, new THREE.ConeGeometry(0.13, 0.42, 5).rotateX(Math.PI).rotateY(Math.PI / 5), rock, 0, -0.24);
  for (let i = 0; i < 5; i++) {
    const face = new THREE.Group();
    face.rotation.y = (i * TURN) / 5;
    part(face, new THREE.OctahedronGeometry(0.05).scale(0.7, 1.7, 0.3), vein, 0, 0.06, 0.125);
    g.add(face);
  }
  return g;
}
