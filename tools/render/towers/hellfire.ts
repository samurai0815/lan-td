// Hellfire: an iron mortar, a battery of three on a furnace, and an iron maw on a cage of ribs. Its fire is crimson and violet.
import * as THREE from 'three';
import { ball, drum, glow, horn, matte, part, ring, TURN } from '../parts.ts';
import { rough } from '../studio.ts';
import { around, blaze, facing, GOLD, lancet, lathe, lean, plinth, SILVER, surface, wave, type Model } from './kit.ts';

const IRON = matte(0x5f5668, { metalness: 0.35, roughness: 0.5 }), DARK = matte(0x453a4c), PLATE = matte(0x7a6c80, { metalness: 0.4, roughness: 0.45 }), RUST = matte(0x8c3a3a, { metalness: 0.2, roughness: 0.6 });
const TOOTH = matte(0xcdb8b4, { metalness: 0.3, roughness: 0.4 });
const BLOOD = glow(0xff1f4a), HOT = glow(0xffe8ea);
const HELL = [0xfffafa, 0xffe0e4, 0xff8a9a, 0xf0246a, 0x7a1cb0];
const STONES = (trim: THREE.Material) => ({ stone: IRON, dark: DARK, trim, glow: BLOOD });

/** Hellfire packed into a ball; it boils. */
const load = (g: THREE.Object3D, t: number, r: number, x: number, y: number, z: number): THREE.Mesh => part(g, surface(36, 20, (u, v) => {
  const a = u * TURN, b = v * Math.PI;
  return [Math.cos(a) * Math.sin(b) * r, Math.cos(b) * r, Math.sin(a) * Math.sin(b) * r];
}, [0xa0147c, 0xff3a5c, 0xffa0ac, 0xffe6ea, 0xffffff], (u, v) => 0.5 + 0.22 * Math.sin((u * 4 + v * 2 + t) * TURN) + 0.22 * Math.sin((u * 3 - v * 4 - t) * TURN) + 0.12 * wave(t)),
new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, side: THREE.DoubleSide }), x, y, z);
const soot = (g: THREE.Object3D, t: number, n: number, x: number, y: number, z: number, up: number): void => {
  for (let i = 0; i < n; i++) {
    const f = (t + i / n) % 1;
    part(g, new THREE.IcosahedronGeometry(0.05 + 0.09 * f, 1), glow(i % 2 ? 0x5a2a78 : 0x7a2460, 0.75 * (1 - f)), x + 0.08 * Math.sin(i * 2 + f * 4), y + up * f, z);
  }
};
const rivets = (g: THREE.Object3D, n: number, r: number, y: number, m: THREE.Material, size = 0.028): void => around(n, r, 0.2, (x, z) => part(g, ball(size, 4), m, x, y, z));

/** One jaw as a scoop from the hinge at (0, 0, 0) along +z, with teeth on its edge that point to +y. */
function jaw(long: number, wide: number, deep: number, teeth: number): THREE.Group {
  const g = new THREE.Group(), half = (v: number) => wide * Math.sqrt(Math.max(0, 1 - (Math.max(0, v - 0.25) / 0.75) ** 2.6)) * (0.8 + 0.2 * Math.min(1, v * 4));
  const plate = (scale: number, m: THREE.Material) => part(g, surface(14, 16, (u, v) => {
    const s = (u - 0.5) * 2, w = half(v) * scale;
    return [s * w, -deep * scale * (1 - s * s) ** 0.6 * Math.sin(Math.PI * (0.18 + 0.72 * v)) ** 0.7, v * long * (0.94 + 0.06 * scale)];
  }, [0xffffff, 0xffffff], () => 0), m);
  plate(1, matte(0x6e6074, { metalness: 0.35, roughness: 0.5, side: THREE.DoubleSide }));
  // Inside, the fire lights the throat and leaves the tip dark
  part(g, surface(14, 16, (u, v) => {
    const s = (u - 0.5) * 2, w = half(v) * 0.88;
    return [s * w, -deep * 0.86 * (1 - s * s) ** 0.6 * Math.sin(Math.PI * (0.18 + 0.72 * v)) ** 0.7, v * long * 0.98];
  }, [0xffd0d6, 0xf02c5c, 0x7a1050, 0x3a1a44], (u, v) => v * 0.9 + 0.08 * Math.cos((u - 0.5) * 6 * TURN) + 0.05 * Math.sin(v * 40)), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, toneMapped: false }));
  const edge = (f: number): [number, number, number] => { const side = f < 0.5 ? -1 : 1, v = 1 - Math.abs(f - 0.5) * 2; return [side * half(v), 0, v * long]; };
  part(g, horn(Array.from({ length: 25 }, (_, i) => edge(i / 24)), 0.04, 0.04, 6, 48), PLATE);
  for (let i = 0; i < teeth; i++) {
    const f = 0.12 + (0.76 * i) / (teeth - 1), [x, , z] = edge(f), front = 1 - Math.abs(f - 0.5) * 2;
    const c = part(g, new THREE.ConeGeometry(0.036, 0.12 + 0.07 * front ** 3 * (i % 2 ? 0.6 : 1), 5).translate(0, 0.07, 0), TOOTH, x * 0.95, 0.01, z * 0.98);
    c.rotation.z = x * 0.6;
  }
  return g;
}

/** A group at a place given to the right and to the front, but with the axes of the world, as `blaze` needs it. */
const spot = (parent: THREE.Object3D, x: number, y: number, z: number): THREE.Group => {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = -Math.PI / 4;
  parent.add(g);
  return g;
};
/** A barrel that stands on its thick end and is loaded with fire; its muzzle has teeth. */
function barrel(g: THREE.Object3D, t: number, r: number, h: number): void {
  part(g, lathe([[0, -r * 0.55], [r * 0.7, -r * 0.4], [r * 1.05, 0], [r * 1.08, h * 0.3], [r * 0.82, h * 0.5], [r * 0.78, h * 0.86], [r * 1.05, h * 0.94], [r * 1.08, h], [r * 0.78, h], [r * 0.7, h * 0.8]], 14), IRON);
  for (const [far, y] of [[1.1, 0.02], [1.1, 0.3], [0.84, 0.64]]) part(g, ring(r * far, r * 0.13), RUST, 0, h * y);
  part(g, ring(r * 0.95, r * 0.13), PLATE, 0, h);
  around(8, r * 1.05, 0.2, (x, z, a) => { part(g, new THREE.BoxGeometry(0.03, h * 0.16, r * 0.22), HOT, x * 1.02, h * 0.16, z * 1.02).rotation.y = -a; });
  around(9, r * 0.92, 0.1, (x, z, a) => { const c = part(g, new THREE.ConeGeometry(r * 0.17, r * 0.62, 4).translate(0, r * 0.25, 0), PLATE, x, h, z); lean(c, a, -0.35); });
  load(g, t, r * 0.8, 0, h * 0.9, 0);
}

export const hellfire: Model = [
  (g, t) => {
    const top = plinth(g, 0, STONES(SILVER)), f = facing(g, top);
    // Cradle of the mortar
    for (const s of [-1, 1]) {
      part(f, new THREE.CylinderGeometry(0.045, 0.045, 0.1, 8).rotateZ(Math.PI / 2), PLATE, s * 0.29, 0.3, 0);
      part(f, horn([[s * 0.31, -0.03, 0.26], [s * 0.3, 0.16, 0.12], [s * 0.29, 0.36, 0]], 0.075, 0.055, 5), RUST);
      part(f, horn([[s * 0.31, -0.03, -0.26], [s * 0.3, 0.16, -0.12], [s * 0.29, 0.36, 0]], 0.075, 0.055, 5), RUST);
    }
    const o = new THREE.Group();
    o.position.set(0, 0.2 - 0.012 * wave(t), 0);
    o.rotation.set(0.3, 0, -0.22);
    f.add(o);
    barrel(o, t, 0.215, 0.6);
    const tip = spot(f, 0.13, 0.76, 0.18);
    blaze(tip, t, 0.3, 0, 0, 0, HELL);
    soot(tip, t, 3, 0, 0.25, 0, 0.35);
  },
  (g, t) => {
    const top = plinth(g, 1, STONES(SILVER));
    // The furnace, with barred gates
    part(g, rough(new THREE.CylinderGeometry(0.31, 0.4, 0.56, 8, 3), 0.02, 2), DARK, 0, top + 0.27);
    part(g, drum(0.35, 0.32, 0.07, 8), RUST, 0, top + 0.56);
    rivets(g, 12, 0.36, top + 0.56, PLATE);
    around(4, 0.352, 0, (x, z, a, i) => {
      const o = new THREE.Group();
      o.position.set(x, top + 0.05, z);
      o.rotation.set(0, Math.PI / 2 - a, 0);
      g.add(o);
      part(o, lancet(0.33, 0.5), RUST, 0, -0.02, 0.03).rotation.x = -0.16;
      part(o, lancet(0.25, 0.42), BLOOD, 0, 0, 0.042).rotation.x = -0.16;
      part(o, lancet(0.2, 0.33 + 0.03 * wave(t, i / 4)), HOT, 0, 0, 0.05).rotation.x = -0.16;
      for (const s of [-1, 0, 1]) part(o, new THREE.BoxGeometry(0.026, 0.38, 0.02), DARK, s * 0.075, 0.17, 0.045).rotation.x = -0.16;
      part(o, new THREE.BoxGeometry(0.25, 0.026, 0.02), DARK, 0, 0.18, 0.045);
    });
    around(4, 0.4, TURN / 8, (x, z, a) => part(g, horn([[x, top - 0.03, z], [x * 0.98, top + 0.35, z * 0.98], [x * 0.75, top + 0.68, z * 0.75]], 0.07, 0.04, 5), PLATE).name = String(a));
    // Three barrels that are loaded in turn
    const f = facing(g, top + 0.66);
    for (const [x, z, h, i] of [[0.02, -0.17, 1.0, 0], [-0.19, 0.06, 0.62, 1], [0.19, 0.08, 0.74, 2]]) {
      const o = new THREE.Group(), shift = (t + i / 3) % 1;
      o.position.set(x, 0.02 * wave(shift), z);
      o.rotation.set(z * 0.9, 0, -x * 0.9);
      f.add(o);
      barrel(o, shift, 0.155, h);
      const end = spot(f, x + Math.sin(x * 0.9) * h, h * 0.96, z + Math.sin(z * 0.9) * h);
      blaze(end, shift, 0.26, 0, 0, 0, HELL);
      soot(end, shift, 2, 0, 0.16, 0, 0.17);
    }
  },
  (g, t) => {
    const top = plinth(g, 2, STONES(GOLD)), beat = 0.5 + 0.5 * wave(t);
    // Six iron pylons carry the maw; the load hangs between them
    part(g, drum(0.32, 0.38, 0.16, 10), DARK, 0, top + 0.06);
    part(g, drum(0.24, 0.24, 0.02, 10), BLOOD, 0, top + 0.145);
    load(g, t, 0.23 + 0.02 * beat, 0, top + 0.6, 0).scale.y = 1.35;
    around(6, 0, TURN / 24, (_x, _z, a, i) => {
      const at = (r: number, y: number): [number, number, number] => [Math.cos(a) * r, top + y, Math.sin(a) * r];
      part(g, horn([at(0.42, -0.02), at(0.37, 0.4), at(0.31, 0.95), at(0.27, 1.32)], 0.085, 0.065, 5), i % 2 ? IRON : PLATE);
      part(g, new THREE.ConeGeometry(0.05, 0.2, 4).rotateZ(-Math.PI / 2).translate(0.08, 0, 0), RUST, ...at(0.4, 0.42)).rotation.y = -a;
      part(g, new THREE.ConeGeometry(0.045, 0.17, 4).rotateZ(-Math.PI / 2).translate(0.07, 0, 0), RUST, ...at(0.33, 0.98)).rotation.y = -a;
    });
    for (const [r, y] of [[0.38, 0.28], [0.325, 0.94]]) part(g, ring(r, 0.035), IRON, 0, top + y);
    part(g, drum(0.33, 0.26, 0.16, 10), IRON, 0, top + 1.14);
    part(g, ring(0.33, 0.03), GOLD, 0, top + 1.22);
    part(g, drum(0.24, 0.3, 0.1, 10), BLOOD, 0, top + 1.27);
    part(g, drum(0.27, 0.3, 0.1, 10), PLATE, 0, top + 1.36);
    // The maw is seen a little from the side, so that its outline shows two jaws
    const f = facing(g, top + 1.42), m = new THREE.Group(), bite = 0.1 * wave(t);
    m.rotation.y = 0.75;
    f.add(m);
    part(m, ball(0.27, 7).scale(1, 0.75, 1), IRON, 0, 0.02, 0);
    const low = jaw(0.66, 0.25, 0.17, 12), up = jaw(0.98, 0.27, 0.2, 14);
    low.position.set(0, 0.12, 0.02);
    low.rotation.x = -0.62 + bite * 0.5;
    up.position.set(0, 0.14, -0.08);
    up.rotation.x = -1.62 - bite * 0.5;
    up.scale.set(1, -1, 1);
    m.add(low, up);
    // Plates along the back of the upper jaw
    for (let i = 0; i < 4; i++) part(up, new THREE.ConeGeometry(0.06, 0.18 - i * 0.02, 4).translate(0, 0.06, 0).rotateX(Math.PI - 0.5), RUST, 0, -0.17, 0.2 + i * 0.18);
    for (const s of [-1, 1]) { part(m, drum(0.09, 0.09, 0.05, 10).rotateZ(Math.PI / 2), PLATE, s * 0.27, 0.12, -0.02); part(m, ball(0.04, 5), BLOOD, s * 0.3, 0.12, -0.02); }
    const throat = spot(f, 0.13, 0.36, 0.13);
    load(throat, t, 0.15 + 0.012 * beat, 0, 0, 0);
    blaze(throat, t, 0.42, 0, 0.02, 0, HELL);
    soot(throat, t, 4, 0, 0.5, 0, 0.6);
  },
];
