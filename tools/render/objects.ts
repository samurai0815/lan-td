// Single things on and around the map: gates, crystals, the meteor, rocks and the stones of the portal.
import * as THREE from 'three';
import { ball, drum, glow, horn, matte, part } from './parts.ts';
import { dice, rough } from './studio.ts';
import { style } from './style.ts';

const STONE = matte(0x8d93a6), DARK_STONE = matte(0x4d5163);
const GOLD = matte(0xe0a93c, { metalness: 0.35, roughness: 0.4 });
const TURN = Math.PI * 2;

/**
 * Stone arch over the track, open towards +x; the game draws the veil. The front is the pillar that stands
 * before the creeps, the back is everything behind them, with the shadow of both.
 */
export function gate(color: number, front: boolean): THREE.Object3D {
  if (style.dark) return darkGate(front, color);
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
  return front ? near : g.add(back, onlyShadow(near));
}
function onlyShadow(near: THREE.Object3D): THREE.Object3D {
  near.traverse((o) => { // only its shadow
    if (o instanceof THREE.Mesh) { o.material = (o.material as THREE.Material).clone(); o.material.colorWrite = o.material.depthWrite = false; }
  });
  return near;
}

/** The same arch in the dark style: cracked black stone with horns, a skull, and thorny vines that hang into the opening. */
function darkGate(front: boolean, color: number): THREE.Object3D {
  const g = new THREE.Group(), back = new THREE.Group(), near = new THREE.Group(), r = dice(41), light = glow(color);
  const stone = [matte(0x4a454f), matte(0x3c3842), matte(0x57505a)], bone = matte(0xcfc4a8), vine = matte(0x6d8c48), old = matte(0x5a5a3a), leaf = matte(0x86a848, { side: THREE.DoubleSide }), iron = matte(0x4a3a34, { metalness: 0.4, roughness: 0.6 });
  const leafShape = new THREE.Shape([[0, 0], [0.05, 0.05], [0.035, 0.12], [0, 0.17], [-0.035, 0.12], [-0.05, 0.05]].map(([x, y]) => new THREE.Vector2(x, y)));
  /** A vine along points, with thorns and leaves. */
  const grow = (to: THREE.Object3D, points: [number, number, number][], thick: number, leaves: number, m = vine) => {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), steps = points.length * 4;
    part(to, horn(points, thick, thick * 0.4, 5, steps), m);
    for (let i = 1; i < leaves; i++) {
      const p = curve.getPointAt(i / leaves), l = part(to, i % 3 ? new THREE.ShapeGeometry(leafShape) : new THREE.ConeGeometry(0.018, 0.13, 4), i % 3 ? leaf : m, p.x + 0.03, p.y, p.z);
      l.rotation.set((r() - 0.5) * 2, Math.PI / 4 + (r() - 0.5) * 1.8, Math.PI + (r() - 0.5) * 2.2);
      l.scale.setScalar(0.9 + r() * 0.7);
    }
  };
  for (const [to, z, turn] of [[back, -1.02, 0.6], [near, 1.02, 3.4]] as const) {
    part(to, rough(new THREE.BoxGeometry(0.82, 0.38, 0.66, 3, 2, 3), 0.1), stone[1], 0, 0.12, z);
    for (let i = 0; i < 6; i++) {
      const block = part(to, rough(new THREE.BoxGeometry(0.56 - i * 0.02, 0.34, 0.45 - i * 0.012, 2, 2, 2), 0.085, i + (z > 0 ? 9 : 0)), stone[Math.floor(r() * 3)], (r() - 0.5) * 0.04, 0.46 + i * 0.34, z);
      block.rotation.y = (r() - 0.5) * 0.14;
    }
    // Light from inside, through jagged cracks
    for (const [x, y, dz, h, tilt] of [[0.29, 0.62, 0.05, 0.34, 0.35], [0.285, 0.9, -0.03, 0.32, -0.4], [0.28, 1.19, 0.04, 0.32, 0.3], [0.27, 1.45, -0.02, 0.26, -0.45], [0.27, 1.68, 0.05, 0.26, 0.4]]) part(to, new THREE.OctahedronGeometry(0.5), light, x, y, z + dz).scale.set(0.05, h, 0.055), to.children.at(-1)!.rotation.x = tilt;
    part(to, drum(0.36, 0.34, 0.1, 6), iron, 0, 2.44, z);
    for (let i = 0; i < 4; i++) { const a = (i / 4) * TURN + TURN / 8; part(to, new THREE.ConeGeometry(0.045, 0.2, 4), iron, Math.cos(a) * 0.3, 2.56, z + Math.sin(a) * 0.3); }
    const out = Math.sign(z); // two horns that bend outwards and up
    part(to, horn([[0, 2.42, z], [0, 2.72, z + out * 0.14], [0, 3.0, z + out * 0.1], [0, 3.3, z - out * 0.1]], 0.17, 0.015, 7, 12), bone);
    // Vines wind around the pillar, roots hold its foot
    for (const [phase, way, thick, top] of [[turn, 1, 0.055, 2.5], [turn + 2.6, -1, 0.04, 2.1]] as const) {
      grow(to, Array.from({ length: 15 }, (_, i) => { const f = i / 14, a = phase + way * f * 8.5, wide = 1 - f * 0.12; return [Math.cos(a) * 0.36 * wide, f * top, z + Math.sin(a) * 0.32 * wide] as [number, number, number]; }), thick, 26, way > 0 ? vine : old);
    }
    for (let i = 0; i < 5; i++) { const a = i * 1.256 + turn, far = 0.55 + r() * 0.16; part(to, horn([[Math.cos(a) * 0.3, 0.45, z + Math.sin(a) * 0.26], [Math.cos(a) * 0.46, 0.2, z + Math.sin(a) * 0.4], [Math.cos(a + 0.3) * far, 0.0, z + Math.sin(a + 0.3) * far * 0.9]], 0.06, 0.015, 5, 8), old); }
  }
  for (let i = 0; i < 8; i++) { // arch
    const a = Math.PI * (0.06 + i * 0.126);
    part(back, rough(new THREE.BoxGeometry(0.5, 0.33, 0.42, 2, 2, 2), 0.09, i + 5), stone[i % 3], 0, 2.08 + Math.sin(a) * 0.6, Math.cos(a) * 0.86).rotation.x = -a + Math.PI / 2;
  }
  const on = (f: number, wave: number): [number, number, number] => { const a = Math.PI * (1.04 - f * 1.08); return [0.27 * Math.cos(wave), 2.08 + Math.sin(a) * (0.62 + 0.23 * Math.sin(wave)), Math.cos(a) * (0.88 + 0.22 * Math.sin(wave))]; };
  grow(back, Array.from({ length: 13 }, (_, i) => on(i / 12, i * 1.35)), 0.05, 30);
  grow(back, Array.from({ length: 13 }, (_, i) => on(1 - i / 12, i * 1.2 + 2)), 0.038, 20, old);
  for (const [z, long] of [[-0.62, 0.75], [-0.4, 0.42], [-0.16, 0.62], [0.2, 0.36], [0.42, 0.7], [0.64, 0.45]]) { // they hang into the opening
    const y = 2.02 + Math.sqrt(Math.max(0, 1 - (z / 0.86) ** 2)) * 0.5;
    grow(back, [[0.2, y + 0.1, z], [0.27, y - long * 0.35, z + 0.05], [0.24, y - long * 0.7, z - 0.04], [0.26, y - long, z + 0.03]], 0.028, 9);
  }
  // A horned skull looks down at whatever comes through
  const skull = new THREE.Group();
  part(skull, rough(new THREE.IcosahedronGeometry(0.21, 2), 0.03), bone).scale.set(0.95, 1, 0.95);
  part(skull, rough(new THREE.BoxGeometry(0.2, 0.15, 0.2, 2, 1, 2), 0.02), bone, 0.07, -0.19, 0);
  for (const e of [-1, 1]) {
    part(skull, ball(0.06, 8), glow(0x080406), 0.155, 0.0, e * 0.082);
    part(skull, ball(0.028, 6), light, 0.2, 0.0, e * 0.082);
    part(skull, horn([[0, 0.1, e * 0.15], [0.03, 0.2, e * 0.36], [0.08, 0.42, e * 0.42], [0.06, 0.58, e * 0.32]], 0.07, 0.01, 6, 10), bone);
  }
  for (let i = -1; i <= 1; i++) part(skull, new THREE.BoxGeometry(0.02, 0.07, 0.012), glow(0x080406), 0.18, -0.24, i * 0.05);
  skull.position.set(0.3, 2.72, 0);
  skull.rotation.z = -0.25;
  back.add(skull);
  return front ? near : g.add(back, onlyShadow(near));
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
