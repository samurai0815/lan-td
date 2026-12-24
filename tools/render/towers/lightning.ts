// Lightning: a crooked rod below a small thundercloud, a great fork with a spark between its prongs, and a split mountain that wears a storm.
import * as THREE from 'three';
import { drum, forward, glow, horn, matte, part, ring, shiny, TURN } from '../parts.ts';
import { rough } from '../studio.ts';
import { around, facing, GOLD, lancet, plinth, SILVER, wave, type Model } from './kit.ts';

const STONE = matte(0x7a80a8), DARK = matte(0x454a72), SLATE = matte(0x5a6090), BRASS = matte(0xf0b93c, { flatShading: false, metalness: 0.3, roughness: 0.35, emissive: 0x9a6408, emissiveIntensity: 0.35 });
const STEEL = matte(0x9aa4dc, { metalness: 0.25, roughness: 0.4 });
const GLASS = shiny(0xffd83c, { flatShading: true, emissiveIntensity: 0.62 });
const SPARK = glow(0xffe45a), WHITE = glow(0xffffff), HALO = glow(0xffd83a, 0.38), VIOLET = glow(0x9fb4ff);
const CLOUD = [matte(0x5f6796, { flatShading: false }), matte(0x8088b8, { flatShading: false }), matte(0xb8c0e4, { flatShading: false })];
const STONES = (trim: THREE.Material) => ({ stone: STONE, dark: DARK, trim, glow: SPARK });
type Point = [number, number, number];

/** `forward()` that also works inside of `facing()`. */
const closer = (o: THREE.Mesh, by: number, faces: boolean): THREE.Mesh => { if (!faces) return forward(o, by); o.position.y += by * 0.8165; o.position.z += by * Math.SQRT2; return o; };
/** A stroke of lightning from a to b: crooked, white inside, with a yellow glow. Another `seed` is another way down. */
function bolt(g: THREE.Object3D, a: Point, b: Point, seed: number, wide = 0.02, steps = 6, wild = 0.17): void {
  const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b), long = from.distanceTo(to), points: THREE.Vector3[] = [];
  const dice = (n: number) => { const v = Math.sin(seed * 12.98 + n * 78.23) * 43758.5; return v - Math.floor(v) - 0.5; };
  for (let i = 0; i <= steps; i++) {
    const p = from.clone().lerp(to, i / steps), w = i && i < steps ? long * wild : 0, side = (i % 2 ? 1 : -1) * 0.5 + dice(i);
    points.push(p.add(new THREE.Vector3(side * w * 0.8, dice(i + 20) * w * 0.6, -side * w * 0.8 + dice(i + 40) * w)));
  }
  for (let i = 0; i < steps; i++) {
    const line = points[i + 1].clone().sub(points[i]), middle = points[i].clone().add(points[i + 1]).multiplyScalar(0.5), thin = 1 - 0.45 * (i / steps);
    for (const [m, r, near] of [[HALO, wide * 2.6, 0], [SPARK, wide * 1.45, 0.02], [WHITE, wide * 0.7, 0.06]] as const) {
      const o = closer(part(g, new THREE.CylinderGeometry(r * thin, r * thin, line.length() + r * 0.6, 5), m, middle.x, middle.y, middle.z), near, !!g.rotation.y);
      o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), line.clone().normalize());
    }
  }
}
/** A thundercloud from round lumps; dark below, light above. */
function cloud(g: THREE.Object3D, x: number, y: number, z: number, size: number, seed: number, lit = 0): void {
  const o = new THREE.Group();
  o.position.set(x, y, z);
  g.add(o);
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4 + seed, r = size * (i ? 0.72 : 0), up = i % 3;
    part(o, new THREE.IcosahedronGeometry(size * (0.62 - 0.1 * (i % 3) + (i ? 0 : 0.15)), 2), lit && i % 4 === 1 ? shiny(0xdfe4ff, { emissiveIntensity: lit }) : CLOUD[up], Math.cos(a) * r, size * (0.24 * up - 0.2), Math.sin(a) * r).scale.y = 0.75;
  }
}
/** A stroke that stands still, like glass: square bars with sharp corners along `points`, `r` thick at the start and pointed at the end. */
function frozen(g: THREE.Object3D, points: Point[], r: number): void {
  const last = points.length - 1, up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < last; i++) {
    const a = new THREE.Vector3(...points[i]), b = new THREE.Vector3(...points[i + 1]), line = b.clone().sub(a), thick = (k: number) => r * (1 - (0.94 * k) / last);
    const bar = part(g, new THREE.CylinderGeometry(thick(i + 1), thick(i), line.length() + (i < last - 1 ? r * 0.7 : 0), 4), GLASS, (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
    bar.quaternion.setFromUnitVectors(up, line.normalize());
    bar.castShadow = false; // the picture has no space for it
  }
}
const now = (t: number) => Math.round(t * 12) % 12;

export const lightning: Model = [
  (g, t) => {
    const top = plinth(g, 0, STONES(SILVER)), n = now(t);
    around(4, 0.27, 0.4, (x, z, _, i) => part(g, rough(new THREE.ConeGeometry(0.1, 0.24 + (i % 2) * 0.1, 5), 0.04, i), i % 2 ? SLATE : STONE, x, top + 0.08, z));
    part(g, horn([[0, top - 0.02, 0], [0.03, top + 0.12, -0.03], [-0.03, top + 0.24, 0.03], [0, top + 0.36, 0]], 0.07, 0.03, 6), BRASS);
    part(g, ring(0.09, 0.022), BRASS, 0, top + 0.14);
    const y = top + 0.84 + 0.02 * wave(t);
    cloud(g, 0, y, 0, 0.25, 1, 0.45 + 0.15 * wave(t));
    if (n % 6 !== 5) bolt(g, [0.02, y - 0.12, -0.02], [0, top + 0.34, 0], n, 0.022, 4);
    if (n % 3 !== 2) bolt(g, [0.12, y - 0.1, 0], [0.22, top + 0.1, 0.16], n + 30, 0.013, 5);
  },
  (g, t) => {
    const top = plinth(g, 1, STONES(SILVER)), n = now(t), f = facing(g, top);
    part(g, rough(new THREE.CylinderGeometry(0.17, 0.33, 0.72, 7, 4), 0.05, 2), SLATE, 0, top + 0.34);
    for (const [r, y] of [[0.285, 0.2], [0.24, 0.38], [0.2, 0.56]]) part(g, ring(r, 0.032), BRASS, 0, top + y);
    part(g, drum(0.24, 0.17, 0.1, 8), DARK, 0, top + 0.74);
    // Two crooked prongs; strokes jump across and climb from the bottom to the top
    const edge = [[0.1, 0.72], [0.25, 0.94], [0.2, 1.2], [0.4, 1.44], [0.43, 1.92]], width = (y: number) => { const i = Math.max(1, edge.findIndex(([, at]) => at >= y)), [x0, y0] = edge[i - 1], [x1, y1] = edge[i]; return x0 + ((x1 - x0) * (y - y0)) / (y1 - y0); };
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const a = new THREE.Vector3(s * edge[i][0], edge[i][1], 0), b = new THREE.Vector3(s * edge[i + 1][0], edge[i + 1][1], 0), line = b.clone().sub(a), r = 0.085 - i * 0.017;
        const bar = part(f, new THREE.CylinderGeometry(i === 3 ? 0.004 : r - 0.012, r, line.length() + (i === 3 ? 0 : 0.04), 5), i === 3 ? BRASS : STEEL, (a.x + b.x) / 2, (a.y + b.y) / 2);
        bar.castShadow = i < 3; // the picture has no space for a longer shadow
        bar.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), line.normalize());
      }
    }
    for (const s of [0, 1 / 3, 2 / 3]) { const h = 0.86 + 0.9 * ((t + s) % 1), w = width(h) - 0.03; bolt(f, [-w, h, 0.03], [w, h, 0.03], n + s * 90, 0.021, 5, 0.16); }
    part(g, ring(0.2, 0.03), BRASS, 0, top + 0.78);
    part(f, new THREE.IcosahedronGeometry(0.1 + 0.012 * wave(2 * t), 2), SPARK, 0, 0.86, 0.02);
    around(3, 0.33, (-t * TURN) / 3, (x, z) => cloud(g, x, top + 0.68, z, 0.13, 0));
  },
  (g, t) => {
    const top = plinth(g, 2, STONES(GOLD)), n = now(t), f = facing(g, top);
    // The mountain has been split by the stroke that stands in it
    for (const [s, h, seed] of [[-1, 1.75, 3], [1, 1.5, 6]]) {
      part(f, rough(new THREE.CylinderGeometry(0.035, 0.24, h, 6, 7).translate(0, h / 2, 0), 0.07, seed), s < 0 ? SLATE : STONE, s * 0.16, 0, -0.04).rotation.z = -s * 0.02;
      part(f, rough(new THREE.CylinderGeometry(0.03, 0.15, h * 0.55, 5, 3).translate(0, h * 0.27, 0), 0.05, seed + 1), DARK, s * 0.32, -0.02, 0.05).rotation.z = -s * 0.05;
    }
    part(f, lancet(0.12, 1.3), SPARK, 0, 0.02, 0.1);
    part(f, lancet(0.05, 1.05), WHITE, 0, 0.02, 0.12);
    const y = top + 1.42;
    around(5, 0.37, (-t * TURN) / 5, (x, z, a) => cloud(g, x, y + 0.02 * wave(t, a / TURN), z, 0.2, 0));
    around(4, 0.4, TURN / 8, (x, z, _, i) => { if ((n + i * 3) % 6 < 4) bolt(g, [x * 0.95, y - 0.1, z * 0.95], [x, 0.5, z], n + i * 17, 0.016, 6, 0.11); }); // into the four posts
    // It has turned to glass, and branches like a tree above the clouds
    const y0 = 1.3;
    frozen(f, [[-0.02, y0, 0.04], [-0.14, y0 + 0.32, 0.1], [0.12, y0 + 0.5, 0.02], [-0.06, y0 + 0.86, 0.08], [0.15, y0 + 1.0, 0], [0.04, y0 + 1.5, 0.04]], 0.125);
    frozen(f, [[-0.14, y0 + 0.32, 0.1], [-0.3, y0 + 0.44, 0.02], [-0.27, y0 + 0.56, 0.08], [-0.42, y0 + 0.76, 0.04]], 0.055);
    frozen(f, [[0.12, y0 + 0.5, 0.02], [0.27, y0 + 0.58, 0.1], [0.25, y0 + 0.72, 0], [0.43, y0 + 0.9, 0.06]], 0.06);
    frozen(f, [[-0.06, y0 + 0.86, 0.08], [-0.17, y0 + 0.93, 0.02], [-0.16, y0 + 1.03, 0.06], [-0.27, y0 + 1.2, 0.02]], 0.045);
    around(3, 0.47, (t * TURN) / 3, (x, z) => part(g, new THREE.OctahedronGeometry(0.045), VIOLET, x, top + 1.8 + x * 0.2 - z * 0.25, z));
  },
];
