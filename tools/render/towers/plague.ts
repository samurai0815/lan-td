// Plague: a brood pod between bones, a ruin that a hive has burst, and a huge hive that hangs from a giant's rib.
import * as THREE from 'three';
import { ball, glow, horn, matte, part, ring, TURN } from '../parts.ts';
import { rough } from '../studio.ts';
import { around, facing, GOLD, lancet, lean, painted, plinth, SILVER, surface, wave, type Model } from './kit.ts';

const EARTH = matte(0x8a7a5c), DARK = matte(0x5c4a4c), BONE = matte(0xe4d8b8, { flatShading: false, roughness: 0.6 }), ROT = matte(0x6e4a5e);
const ACID = glow(0xb6f22a), HOT = glow(0xf2ffb0), BLACK = matte(0x2c2430);
const AIR = new THREE.MeshBasicMaterial({ color: 0x9fe8dc, toneMapped: false, side: THREE.DoubleSide, transparent: true, opacity: 0.6, depthWrite: false }), BREEZE = new THREE.MeshBasicMaterial({ color: 0xe6fff8, toneMapped: false, side: THREE.DoubleSide });
const PAPER = painted(0, { roughness: 0.9 });
const STONES = (trim: THREE.Material) => ({ stone: EARTH, dark: DARK, trim, glow: ACID });
const BANDS = [0x4a3a48, 0x8a7a62, 0xcfc49c, 0x9c9070], RUIN = matte(0x7c8070), MOULD = matte(0x5c6a4a);

interface Hole { u: number; v: number; r: number }
/** A nest of layers like grey paper: [radius, height] outline, bent by `bend`, with glowing holes. */
function nest(g: THREE.Object3D, t: number, line: (v: number) => [number, number], layers: number, holes: Hole[], bend: (v: number) => [number, number] = () => [0, 0]): void {
  const at = (u: number, v: number, more = 0): [number, number, number] => {
    const [r, y] = line(v), [bx, bz] = bend(v), a = u * TURN, edge = ((v * layers + 0.12 * Math.sin(a * 3) + 0.08 * Math.sin(a * 5 + 1)) % 1 + 1) % 1, far = r * (1 + 0.13 * (1 - edge)) + more;
    return [Math.cos(a) * far + bx, y, Math.sin(a) * far + bz];
  };
  part(g, surface(36, layers * 8, at, BANDS, (u, v) => { const a = u * TURN; return (((v * layers + 0.12 * Math.sin(a * 3) + 0.08 * Math.sin(a * 5 + 1)) % 1) + 1) % 1; }), PAPER);
  holes.forEach(({ u, v, r }, i) => {
    const p = new THREE.Vector3(...at(u, v, 0.012)), q = new THREE.Vector3(...at(u + 0.01, v, 0.012)), w = new THREE.Vector3(...at(u, v + 0.02, 0.012));
    const [bx, bz] = bend(v), out = q.sub(p).cross(w.sub(p)).normalize();
    if (out.dot(new THREE.Vector3(p.x - bx, 0, p.z - bz)) < 0) out.negate();
    out.set(Math.cos(u * TURN), out.y * 0.5, Math.sin(u * TURN)).normalize();
    const o = new THREE.Group();
    o.position.copy(p);
    o.lookAt(p.clone().add(out));
    g.add(o);
    part(o, new THREE.TorusGeometry(r, r * 0.32, 6, 12), ROT, 0, 0, 0.005);
    part(o, new THREE.CircleGeometry(r, 12), ACID, 0, 0, 0.012);
    part(o, new THREE.CircleGeometry(r * (0.5 + 0.1 * wave(t, i * 0.37)), 10), HOT, 0, 0, 0.018);
  });
}
/** Poison that wells up, spreads and thins out. */
function clouds(g: THREE.Object3D, t: number, n: number, x: number, y: number, z: number, size: number, up: number, out: number): void {
  for (let i = 0; i < n; i++) {
    const f = (t + i / n) % 1, a = i * 2.4 + f * 1.5;
    const m = glow([0x9ad82a, 0xc4f04a, 0x6aa838][i % 3], 0.62 * Math.sin(Math.PI * Math.min(1, f + 0.12)) ** 0.8);
    part(g, new THREE.IcosahedronGeometry(size * (0.45 + 0.75 * f), 2), m, x + Math.cos(a) * out * f, y + up * f, z + Math.sin(a) * out * f);
  }
}
/** Flies: everyone has a loop of its own. */
function flies(g: THREE.Object3D, t: number, n: number, y: number, r: number, high: number): void {
  for (let i = 0; i < n; i++) {
    const a = (t * (i % 2 ? 1 : -1) + i * 0.618) * TURN, far = r * (0.75 + 0.25 * Math.sin(i * 1.7 + a));
    const x = Math.cos(a) * far, z = Math.sin(a) * far, h = y + high * Math.sin(i * 2.1 + a) * 0.5;
    part(g, new THREE.OctahedronGeometry(0.04).scale(1.3, 0.9, 1), BLACK, x, h, z);
    part(g, new THREE.OctahedronGeometry(0.03).scale(1.5, 0.4, 0.8), i % 2 ? HOT : ACID, x, h + 0.028, z);
  }
}

/** Ribbons of wind that wind upwards around the tower; `n` of them, so the loop closes after 1/n of a turn. */
function wind(g: THREE.Object3D, t: number, n: number, y: number, up: number, r: number, wide: number): void {
  for (let i = 0; i < n; i++) for (const [m, thick, off] of [[AIR, 1, 0], [BREEZE, 0.4, 0.012]] as const) part(g, surface(2, 30, (u, v) => {
    const a = (i / n + t / n + v * 0.46) * TURN, far = (r + off) * (1 - 0.12 * v), w = wide * thick * Math.sin(Math.PI * v) ** 0.8;
    return [Math.cos(a) * far, y + up * v + (u - 0.5) * w, Math.sin(a) * far];
  }, [0, 0], () => 0), m);
}
const egg = (r: number, low: number, h: number) => (v: number): [number, number] => [r * Math.sin(Math.PI * (0.05 + 0.88 * v)) ** 0.62, low + h * v];

export const plague: Model = [
  (g, t) => {
    const top = plinth(g, 0, STONES(SILVER)), f = facing(g, top - 0.03), swell = 0.235 * (1 + 0.035 * wave(t));
    nest(f, t, egg(swell, 0.06, 0.62), 5, [{ u: 0.25, v: 0.5, r: 0.1 }, { u: 0.07, v: 0.64, r: 0.045 }, { u: 0.43, v: 0.36, r: 0.045 }, { u: 0.4, v: 0.72, r: 0.035 }]);
    // Four ribs hold it; the two in front are short
    for (const [x, z, h] of [[-0.3, -0.12, 0.95], [0.3, -0.12, 0.8], [-0.3, 0.17, 0.42], [0.3, 0.17, 0.36]]) {
      part(f, horn([[x * 0.95, -0.03, z], [x * 1.22, h * 0.4, z], [x * 1.05, h * 0.78, z * 0.8], [x * 0.4, h, z * 0.3]], 0.06, 0.012, 7, 14), BONE);
    }
    clouds(f, t, 5, 0, 0.62, 0, 0.12, 0.4, 0.14);
    clouds(f, (t + 0.4) % 1, 3, 0, 0.34, 0.26, 0.07, -0.25, 0.14);
    wind(g, t, 2, top + 0.3, 0.42, 0.41, 0.13);
    flies(g, t, 6, top + 0.6, 0.38, 0.4);
  },
  (g, t) => {
    const top = plinth(g, 1, STONES(SILVER)), f = facing(g, top - 0.03);
    // What is left of a round tower
    part(f, rough(new THREE.CylinderGeometry(0.22, 0.32, 0.74, 9, 5), 0.035, 3), RUIN, 0, 0.36);
    part(f, lancet(0.24, 0.42), DARK, 0, 0.02, 0.315).rotation.x = -0.13;
    part(f, lancet(0.17, 0.35), ACID, 0, 0.02, 0.325).rotation.x = -0.13;
    part(f, lancet(0.1, 0.2 + 0.03 * wave(t)), HOT, 0, 0.02, 0.335).rotation.x = -0.13;
    around(6, 0.33, 0.3, (x, z, _a, i) => part(f, rough(new THREE.DodecahedronGeometry(0.075 + (i % 2) * 0.02), 0.04, i), i % 2 ? RUIN : MOULD, x, 0.03, z));
    // Walls that the hive has pushed apart
    around(7, 0.27, 0.45, (x, z, a, i) => lean(part(f, rough(new THREE.BoxGeometry(0.13, 0.3 + (i % 3) * 0.1 - (z > 0.1 ? 0.12 : 0), 0.13, 1, 3, 1), 0.04, i), i % 2 ? RUIN : MOULD, x, 0.8, z), a, 0.42));
    const swell = 0.38 * (1 + 0.025 * wave(t));
    nest(f, t, egg(swell, 0.64, 0.92), 7,
      [{ u: 0.25, v: 0.5, r: 0.11 }, { u: 0.1, v: 0.62, r: 0.06 }, { u: 0.39, v: 0.66, r: 0.07 }, { u: 0.12, v: 0.34, r: 0.05 }, { u: 0.36, v: 0.36, r: 0.045 }, { u: 0.23, v: 0.8, r: 0.045 }], (v) => [0.05 * v, 0]);
    nest(f, t, (v) => [0.13 - 0.04 * v, 1.45 + 0.34 * v], 3, [], (v) => [0.05 + 0.1 * v * v, 0]);
    part(f, ring(0.09, 0.032), ROT, 0.15, 1.79, 0);
    part(f, new THREE.CircleGeometry(0.09, 12).rotateX(-Math.PI / 2), ACID, 0.15, 1.795, 0);
    clouds(f, t, 5, 0.15, 1.8, 0, 0.13, 0.4, 0.14);
    // Slime drips from it
    for (const [x, z, i] of [[-0.24, 0.16, 0], [0.24, 0.18, 1], [0.05, 0.3, 2]]) {
      part(f, horn([[x * 0.95, 0.84, z * 0.95], [x, 0.74, z], [x, 0.66 - 0.03 * wave(t, i / 3), z]], 0.045, 0.022, 6), ACID);
      const q = (t + i / 3) % 1;
      part(f, ball(0.036, 6).scale(1, 1.5, 1), ACID, x, 0.62 - 0.6 * q * q, z);
    }
    clouds(f, (t + 0.5) % 1, 5, 0, 0.1, 0.25, 0.12, 0.25, 0.34);
    wind(g, t, 2, top + 0.55, 0.75, 0.49, 0.17);
    flies(g, t, 10, top + 1.15, 0.5, 0.8);
  },
  (g, t) => {
    const top = plinth(g, 2, STONES(GOLD)), f = facing(g, top - 0.03);
    part(f, rough(ball(0.4, 6).scale(1, 0.35, 1), 0.05), EARTH, 0, 0.04, 0);
    part(f, new THREE.CircleGeometry(0.25, 16).rotateX(-Math.PI / 2), ACID, 0.06, 0.19, 0.06);
    part(f, ring(0.25, 0.035), ROT, 0.06, 0.185, 0.06);
    // The rib that carries the hive, and what is left of the others
    part(f, horn([[-0.3, -0.05, -0.12], [-0.45, 0.7, -0.14], [-0.44, 1.5, -0.12], [-0.27, 2.2, -0.08], [0.06, 2.5, 0], [0.33, 2.34, 0.02], [0.4, 2.12, 0.02]], 0.115, 0.02, 8, 30), BONE);
    part(f, horn([[0.33, -0.05, -0.14], [0.46, 0.4, -0.14], [0.45, 0.85, -0.12], [0.36, 1.15, -0.1]], 0.085, 0.015, 7, 14), BONE);
    part(f, horn([[-0.38, -0.05, 0.16], [-0.47, 0.25, 0.18], [-0.42, 0.55, 0.18]], 0.07, 0.014, 7, 12), BONE);
    part(f, horn([[0.36, -0.05, 0.18], [0.44, 0.2, 0.2], [0.4, 0.42, 0.2]], 0.06, 0.012, 7, 12), BONE);
    const o = new THREE.Group(); // it sways
    o.position.set(0.07, 2.47, 0);
    o.rotation.z = 0.045 * wave(t);
    f.add(o);
    for (const x of [-0.07, 0.02, 0.1]) part(o, horn([[x * 0.6, 0.02, 0], [x * 1.3, -0.14, 0.02], [x * 1.1, -0.3, 0]], 0.03, 0.035, 5), ROT);
    nest(o, t, (v) => [0.33 * Math.sin(Math.PI * (0.06 + 0.86 * v)) ** 0.65 * (0.75 + 0.35 * Math.sin(v * 2.6)), -1.45 + 1.25 * v], 8,
      [{ u: 0.25, v: 0.36, r: 0.095 }, { u: 0.12, v: 0.56, r: 0.06 }, { u: 0.36, v: 0.62, r: 0.065 }, { u: 0.24, v: 0.8, r: 0.045 }, { u: 0.09, v: 0.28, r: 0.05 }, { u: 0.4, v: 0.3, r: 0.05 }]);
    for (let i = 0; i < 4; i++) { const q = (t + i / 4) % 1; part(f, ball(0.04 * (1 - 0.3 * q), 6).scale(1, 1.5, 1), ACID, 0.06, 0.98 - 0.78 * q * q, 0.02); }
    clouds(f, t, 6, 0.05, 0.25, 0.05, 0.17, 0.5, 0.36);
    clouds(o, (t + 0.4) % 1, 6, 0.02, -0.9, 0.2, 0.13, 0.7, 0.34);
    wind(g, t, 2, top + 0.75, 0.55, 0.5, 0.17);
    wind(g, (t + 0.5) % 1, 2, top + 1.45, 0.7, 0.5, 0.17);
    flies(g, t, 14, top + 1.6, 0.48, 1.1);
  },
];
