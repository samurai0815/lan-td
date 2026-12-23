// The crystals that grow around the portal. No two are alike.
import * as THREE from 'three';
import { matte, part, TURN } from './parts.ts';
import { rough } from './studio.ts';

const COLORS = [0x8f5bff, 0x4f8bff, 0x8f5bff, 0xd65bff, 0x3fc4e8];

/** One crystal: uneven sides, a belly, a slanted shoulder and a tip that is not in the middle. Dark at the foot, bright at the top. */
function shard(r: () => number, wide: number, high: number, color: THREE.Color): THREE.BufferGeometry {
  const sides = 5 + Math.floor(r() * 3), slant = (r() - 0.5) * 0.35, side = r() * TURN, blunt = r() < 0.3, shoulder = blunt ? 0.86 : 0.5 + r() * 0.3;
  const corner = Array.from({ length: sides }, (_, i) => ({ a: ((i + (r() - 0.5) * 0.55) / sides) * TURN, f: 0.8 + r() * 0.35 }));
  const levels = [[-0.12, 0.72], [0.2 + r() * 0.15, 1], [shoulder, 0.68 + r() * 0.25], ...(blunt ? [[0.97, 0.35 + r() * 0.2]] : [])];
  const rings = levels.map(([y, f], l) => corner.map(({ a, f: own }) => new THREE.Vector3(Math.cos(a) * wide * f * own, (y + (l > 1 ? slant * Math.cos(a - side) * 0.6 : 0)) * high, Math.sin(a) * wide * f * own)));
  const tip = new THREE.Vector3((r() - 0.5) * wide * 0.9, high, (r() - 0.5) * wide * 0.9), at: number[] = [], tint: number[] = [];
  const dark = color.clone().multiplyScalar(0.5), pale = color.clone().lerp(new THREE.Color(0xffffff), 0.5), c = new THREE.Color();
  const face = (...points: THREE.Vector3[]) => {
    const own = 0.88 + r() * 0.24; // every facet catches the light a little differently
    for (const p of points) { at.push(p.x, p.y, p.z); c.copy(dark).lerp(pale, Math.max(0, p.y / high) ** 1.2).multiplyScalar(own); tint.push(c.r, c.g, c.b); }
  };
  for (let i = 0; i < sides; i++) {
    const n = (i + 1) % sides;
    for (let l = 1; l < rings.length; l++) { const [a, b, d, e] = [rings[l - 1][i], rings[l][i], rings[l][n], rings[l - 1][n]]; face(a, b, d); face(a, d, e); }
    face(rings[rings.length - 1][i], tip, rings[rings.length - 1][n]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(tint, 3));
  g.computeVertexNormals();
  return g;
}

const SHAPES = ['spire', 'fan', 'twins', 'geode', 'broken', 'sprouts'] as const;

/** A group of crystals, at most `room` high. The number decides the shape, so that neighbours differ. */
export function crystalGroup(r: () => number, room: number, number: number): THREE.Object3D {
  const g = new THREE.Group(), color = new THREE.Color(COLORS[(number * 2 + Math.floor(r() * 2)) % COLORS.length]).offsetHSL((r() - 0.5) * 0.05, 0, (r() - 0.5) * 0.06);
  const m = matte(0xffffff, { vertexColors: true, emissive: color, emissiveIntensity: 0.32, roughness: 0.25 }), stone = matte(0x6d6880), dirt = matte(0x4b4660);
  const high = Math.min(room, 0.75 + r() * 1), turn = r() * TURN;
  /** Leans outwards by `lean` in the direction `a`. */
  const grow = (a: number, out: number, h: number, w: number, lean: number) => {
    const c = part(g, shard(r, w, h, color.clone().offsetHSL((r() - 0.5) * 0.06, 0, 0)), m, Math.sin(a) * out, 0, Math.cos(a) * out);
    c.rotation.set(Math.cos(a) * lean, 0, -Math.sin(a) * lean);
  };
  const rubble = (n: number, reach: number) => { for (let i = 0; i < n; i++) { const a = r() * TURN, d = reach * (0.6 + r() * 0.6), s = 0.05 + r() * 0.08; part(g, rough(new THREE.IcosahedronGeometry(s, 0), s * 0.4, i + number), r() < 0.5 ? stone : dirt, Math.sin(a) * d, s * 0.4, Math.cos(a) * d); } };
  switch (SHAPES[number % SHAPES.length]) {
    case 'spire': // one giant and its children
      grow(turn, 0.02, high, 0.12 + high * 0.07, (r() - 0.5) * 0.25);
      for (let i = 0; i < 6; i++) grow(turn + i * 1.05 + r() * 0.5, 0.17 + r() * 0.1, high * (0.18 + r() * 0.35), 0.05 + r() * 0.05, 0.25 + r() * 0.35);
      rubble(4, 0.3);
      break;
    case 'fan': // spread like the fingers of a hand
      for (let i = -3; i <= 3; i++) grow(i < 0 ? turn + Math.PI : turn, Math.abs(i) * 0.07, high * (0.95 - Math.abs(i) * 0.15 + r() * 0.1), 0.07 + r() * 0.05, Math.abs(i) * 0.27);
      rubble(3, 0.28);
      break;
    case 'twins': // two that lean on each other
      grow(turn, 0.2, high * 0.95, 0.15, -0.35);
      grow(turn + Math.PI, 0.18, high * 0.75, 0.13, -0.42);
      for (let i = 0; i < 3; i++) grow(turn + 1 + i * 2, 0.24, high * (0.15 + r() * 0.15), 0.06, 0.3);
      rubble(5, 0.32);
      break;
    case 'geode': // a broken stone, hollow and full of small ones
      for (let i = 0; i < 7; i++) { const a = turn + (i / 7) * TURN, h = 0.16 + (i % 3) * 0.07; part(g, rough(new THREE.BoxGeometry(0.24, h * 2, 0.14, 2, 2, 1), 0.05, i + number), i % 2 ? stone : dirt, Math.sin(a) * 0.32, h * 0.5, Math.cos(a) * 0.32).rotation.set(0.35 * Math.cos(a), a, -0.35 * Math.sin(a)); }
      for (let i = 0; i < 13; i++) grow(turn + i * 2.4, 0.055 * Math.sqrt(i) * 1.25, Math.min(high, 0.75) * (0.75 - i * 0.03 + r() * 0.2), 0.045 + r() * 0.035, 0.1 * Math.sqrt(i) + r() * 0.15);
      break;
    case 'broken': { // a thick stump, the rest of it lies beside it
      grow(turn, 0, high * 0.45, 0.2, 0.1);
      const fallen = part(g, shard(r, 0.13, Math.min(0.75, high * 0.7), color), m, Math.sin(turn) * 0.16, 0.1, Math.cos(turn) * 0.16);
      fallen.rotation.set(Math.cos(turn) * 1.42, 0, -Math.sin(turn) * 1.42);
      for (let i = 0; i < 4; i++) grow(turn + 1.6 + i * 1.1, 0.2 + r() * 0.08, high * (0.15 + r() * 0.3), 0.05 + r() * 0.05, 0.2 + r() * 0.4);
      rubble(6, 0.36);
      break;
    }
    default: // a loose bunch of small ones
      for (let i = 0; i < 9; i++) grow(turn + i * 2.4, 0.13 * Math.sqrt(i), Math.min(high, 0.8) * (0.25 + r() * 0.5), 0.045 + r() * 0.045, r() * 0.4);
      rubble(4, 0.36);
  }
  return g;
}
