// Blizzard: a snowflake over a snowdrift, a watchtower that the wind has covered in ice, and a frozen whirlwind.
import * as THREE from 'three';
import { ball, drum, glow, horn, matte, part, ring, shiny, TURN } from '../parts.ts';
import { rough } from '../studio.ts';
import { spiral } from './air.ts';
import { around, facing, GOLD, lancet, lean, plinth, SILVER, spike, wave, type Model } from './kit.ts';

const STONE = matte(0x9fb6cf), DARK = matte(0x4a6488), SNOW = matte(0xffffff, { flatShading: false, emissive: 0x8fb4d8, emissiveIntensity: 0.25 }), WOOD = matte(0x5a5a78);
const ICE = shiny(0x5fc4ff, { flatShading: true, emissiveIntensity: 0.3 }), CLEAR = shiny(0xa8e6ff, { flatShading: true, emissiveIntensity: 0.35 }), FLAKE = shiny(0xd8f6ff, { flatShading: true, emissiveIntensity: 0.55 });
const SLOPE = matte(0xb4dcff, { emissive: 0x3f7fc0, emissiveIntensity: 0.25 });
const COLD = glow(0x8fe4ff), WHITE = glow(0xffffff);
const STONES = (trim: THREE.Material) => ({ stone: STONE, dark: DARK, trim, glow: COLD });
const WIND = [0x6fc8ff, 0xd8f4ff, 0xffffff];

/** A snowflake with six branched arms, upright, looking towards +z. */
function snowflake(g: THREE.Object3D, r: number, m: THREE.Material, y = 0, z = 0): THREE.Group {
  const s = new THREE.Group(), w = r * 0.12;
  s.position.set(0, y, z);
  g.add(s);
  const bar = (o: THREE.Object3D, x: number, at: number, l: number, turn: number, wide: number) => { const b = part(o, new THREE.CylinderGeometry(wide * 0.45, wide * 0.65, l, 4).rotateY(Math.PI / 4).translate(0, l / 2, 0), m, x, at); b.rotation.z = turn; };
  for (let i = 0; i < 6; i++) {
    const arm = new THREE.Group();
    arm.rotation.z = (i / 6) * TURN;
    s.add(arm);
    bar(arm, 0, 0, r, 0, w * 1.5);
    for (const [at, l] of [[0.4, 0.3], [0.66, 0.28]]) for (const side of [-1, 1]) bar(arm, 0, r * at, r * l, side * 0.95, w * 1.15);
  }
  part(s, new THREE.CylinderGeometry(r * 0.2, r * 0.2, w * 1.8, 6).rotateX(Math.PI / 2), m);
  return s;
}
/** Snow that drives around in a circle and falls a little. */
const flurry = (g: THREE.Object3D, t: number, n: number, y0: number, y1: number, r: number, size = 0.028): void => {
  for (let i = 0; i < n; i++) {
    const f = (i * 0.618 + 0.13 * i) % 1, a = ((i % 3) / 3) * TURN + i * 0.21 - (t * TURN) / 3, far = r * (0.8 + 0.25 * f);
    for (let k = 0; k < 3; k++) part(g, ball(size * (0.7 + 0.5 * ((i * 0.37) % 1)), 4), WHITE, Math.cos(a + (k * TURN) / 3) * far, y0 + (y1 - y0) * f + 0.03 * wave(t, f), Math.sin(a + (k * TURN) / 3) * far);
  }
};
const icicles = (g: THREE.Object3D, n: number, r: number, y: number, l: number, turn = 0): void => around(n, r, turn, (x, z, _, i) => part(g, new THREE.ConeGeometry(0.032, l * (0.55 + 0.45 * ((i * 0.618) % 1)) * 1.2, 5).rotateX(Math.PI).translate(0, -l * 0.4, 0), i % 2 ? CLEAR : ICE, x, y, z));
const drift = (g: THREE.Object3D, r: number, h: number, x: number, y: number, z: number, seed = 1) => part(g, rough(new THREE.IcosahedronGeometry(1, 2).scale(r, h, r), r * 0.12, seed), SNOW, x, y, z);

export const blizzard: Model = [
  (g, t) => {
    const top = plinth(g, 0, STONES(SILVER));
    drift(g, 0.31, 0.13, 0, top, 0);
    drift(g, 0.16, 0.12, 0.2, top - 0.02, -0.16, 2);
    drift(g, 0.13, 0.09, -0.16, top, 0.24, 3);
    const f = facing(g, top);
    for (const [x, z, h, by] of [[-0.24, 0.02, 0.5, 0.35], [-0.13, -0.1, 0.36, 0.1], [0.25, 0, 0.42, -0.4], [0.14, -0.1, 0.3, -0.12], [-0.3, 0.12, 0.26, 0.6], [0.3, 0.1, 0.24, -0.65]]) part(f, spike(0.075, h, 5), x < 0 ? ICE : CLEAR, x, 0, z).rotation.z = by;
    snowflake(f, 0.33, FLAKE, 0.55 + 0.025 * wave(t), 0.02).rotation.z = (t * TURN) / 6;
    flurry(g, t, 4, top + 0.2, top + 0.85, 0.36);
    spiral(g, t, 2, 0.6, (v) => 0.38 - 0.03 * v, top + 0.1, top + 0.4, 0.05, WIND);
  },
  (g, t) => {
    const top = plinth(g, 1, STONES(SILVER));
    part(g, rough(new THREE.CylinderGeometry(0.2, 0.3, 0.95, 8, 4), 0.025, 2), STONE, 0, top + 0.46);
    around(6, 0.33, 0.3, (x, z, _, i) => drift(g, 0.17, 0.08 + (i % 2) * 0.04, x, top - 0.01, z, i));
    const f = facing(g, top);
    part(f, lancet(0.16, 0.36), DARK, 0, 0.2, 0.27).rotation.x = -0.1;
    part(f, lancet(0.1, 0.28), COLD, 0, 0.22, 0.285).rotation.x = -0.1;
    // A platform below the roof, with snow on it and ice below it
    part(g, drum(0.36, 0.24, 0.1, 8), WOOD, 0, top + 0.93);
    icicles(g, 13, 0.33, top + 0.92, 0.3);
    drift(g, 0.375, 0.07, 0, top + 0.99, 0, 5);
    part(g, rough(drum(0.25, 0.27, 0.26, 8), 0.02), STONE, 0, top + 1.1);
    // A steep roof of ice with six hard edges, whose top the wind has bent; blades of ice grow on the lee side
    part(g, rough(drum(0.33, 0.37, 0.08, 6), 0.02), SNOW, 0, top + 1.25);
    icicles(g, 11, 0.33, top + 1.23, 0.2, 0.2);
    const bent: [number, number, number][] = [[0.34, 1.28, 0], [0.22, 1.46, 0.01], [0.13, 1.7, 0.05], [0.004, 2.0, 0.17]];
    bent.slice(1).forEach(([r1, y1, x1], i) => {
      const [r0, y0, x0] = bent[i], piece = new THREE.CylinderGeometry(r1, r0, y1 - y0, 6).rotateY(TURN / 24 + 0.26), p = piece.attributes.position;
      for (let k = 0; k < p.count; k++) p.setX(k, p.getX(k) + (p.getY(k) > 0 ? x1 : x0));
      piece.computeVertexNormals();
      part(f, piece, [SLOPE, ICE, CLEAR][i], 0, (y0 + y1) / 2);
      if (i < 2) part(f, rough(drum(r1 * 1.12, r1 * 1.2, 0.045, 6), 0.012), SNOW, x1, y1);
    });
    for (const [x, y, z, h, by] of [[0.24, 1.3, 0.1, 0.4, -0.75], [0.2, 1.3, -0.12, 0.42, -0.6], [0.17, 1.48, 0.06, 0.32, -0.8]]) part(f, spike(0.06, h, 4), CLEAR, x, y, z).rotation.z = by;
    for (const [y, l, z, x] of [[1.16, 0.2, 0.1, 0.24], [0.72, 0.24, 0.08, 0.2], [0.5, 0.22, 0.12, 0.22]]) part(f, spike(0.05, l, 5), CLEAR, x, y, z).rotation.z = -TURN / 4 + 0.22;
    flurry(g, t, 6, top + 0.3, top + 1.6, 0.44);
    spiral(g, t, 2, 0.8, (v) => 0.45 - 0.05 * v, top + 0.5, top + 1.1, 0.06, WIND);
  },
  (g, t) => {
    const top = plinth(g, 2, STONES(GOLD));
    around(7, 0.36, 0.2, (x, z, _, i) => drift(g, 0.19, 0.07 + (i % 3) * 0.04, x, top - 0.02, z, i));
    part(g, rough(new THREE.CylinderGeometry(0.07, 0.24, 1.75, 7, 6), 0.05, 3), ICE, 0, top + 0.85);
    // Arms of ice wind up around the core; icicles hang from them
    around(3, 0, 0.5, (_x, _z, a, i) => {
      const at = (v: number): [number, number, number] => { const b = a - v * 4.2, r = 0.36 - 0.14 * Math.sin(v * Math.PI) + 0.12 * v; return [Math.cos(b) * r, top + v * 1.75, Math.sin(b) * r]; };
      part(g, horn(Array.from({ length: 12 }, (_, k) => at(k / 11)), 0.115, 0.02, 5, 30), i === 1 ? ICE : CLEAR);
      for (let k = 3; k < 11; k++) { const [x, y, z] = at(k / 11); lean(part(g, spike(0.045, 0.2 + 0.05 * (k % 3), 5), k % 2 ? FLAKE : CLEAR, x, y, z), Math.atan2(z, x), 0.7); part(g, spike(0.035, 0.22 - 0.04 * (k % 3), 5).rotateX(Math.PI), ICE, x * 0.98, y - 0.02, z * 0.98); }
    });
    const f = facing(g, top + 2.12 + 0.03 * wave(t));
    snowflake(f, 0.47, FLAKE, 0, 0.1).rotation.z = (t * TURN) / 6;
    part(f, new THREE.OctahedronGeometry(0.1), WHITE, 0, 0, 0.17);
    flurry(g, t, 11, top + 0.2, top + 2.4, 0.48, 0.032);
    spiral(g, t, 3, 0.9, (v) => 0.42 + 0.06 * v, top + 0.25, top + 1.7, 0.08, WIND);
    part(g, ring(0.2, 0.03), GOLD, 0, top + 1.72);
  },
];
