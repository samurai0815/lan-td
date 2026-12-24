// Fire: a fire between standing stones, a furnace with a burning roof, and a fortress of black stone that holds a sun.
import * as THREE from 'three';
import { drum, glow, horn, matte, part, ring, TURN } from '../parts.ts';
import { rough } from '../studio.ts';
import { around, blaze, GOLD, lancet, lean, plinth, SILVER, surface, wave, type Model } from './kit.ts';

const BASALT = matte(0x54464c), DARK = matte(0x362c34), WARM = matte(0x5c4440), IRON = matte(0x4a434c, { metalness: 0.4, roughness: 0.5 });
const LAVA = glow(0xff7a1c), HOT = glow(0xffc24a);
const STONES = (trim: THREE.Material) => ({ stone: BASALT, dark: DARK, trim, glow: LAVA });

const embers = (g: THREE.Object3D, t: number, n: number, y: number, up: number, r: number) => {
  for (let i = 0; i < n; i++) {
    const f = (t + i * 0.618) % 1, a = i * 2.4 + f * 1.5;
    part(g, new THREE.OctahedronGeometry(0.028 * (1 - 0.7 * f)), i % 2 ? HOT : LAVA, Math.cos(a) * r * (0.5 + 0.5 * f), y + up * f, Math.sin(a) * r * (0.5 + 0.5 * f));
  }
};
/** Openings in a wall through which the fire shows. */
const mouths = (g: THREE.Object3D, n: number, turn: number, r: number, y: number, w: number, h: number, tilt: number, t: number) => around(n, r, turn, (x, z, a, i) => {
  const o = new THREE.Group();
  o.position.set(x, y, z);
  o.rotation.y = Math.PI / 2 - a;
  g.add(o);
  part(o, lancet(w * 1.5, h * 1.22), DARK, 0, -0.02, 0.004).rotation.x = -tilt;
  part(o, lancet(w, h), LAVA, 0, 0, 0.014).rotation.x = -tilt;
  part(o, lancet(w * 0.62, h * (0.62 + 0.09 * wave(t, i * 0.37))), HOT, 0, 0, 0.024).rotation.x = -tilt;
});
/** Cracks that glow: thin crooked lines down a wall. */
const cracks = (g: THREE.Object3D, n: number, turn: number, r0: number, r1: number, y0: number, y1: number) => {
  for (let i = 0; i < n; i++) {
    const a = turn + (i / n) * TURN;
    const points = Array.from({ length: 5 }, (_, k): [number, number, number] => { const f = k / 4, r = r0 + (r1 - r0) * f, b = a + 0.16 * Math.sin(i * 5 + k * 2.3); return [Math.cos(b) * r, y0 + (y1 - y0) * f, Math.sin(b) * r]; });
    part(g, horn(points, 0.024, 0.009, 5), i % 2 ? HOT : LAVA);
  }
};

export const fire: Model = [
  (g, t) => {
    const top = plinth(g, 0, STONES(SILVER));
    around(5, 0.27, 0.16, (x, z, a, i) => lean(part(g, rough(new THREE.CylinderGeometry(0.045, 0.085, 0.36 + (i % 2) * 0.1, 5, 3).translate(0, 0.17, 0), 0.045, i), i % 2 ? BASALT : WARM, x, top - 0.03, z), a, 0.14));
    part(g, drum(0.21, 0.24, 0.05, 9), LAVA, 0, top + 0.01);
    around(4, 0.1, 0.5, (x, z, a) => { const w = part(g, new THREE.CylinderGeometry(0.032, 0.04, 0.34, 6), matte(0x4a3024), x, top + 0.1, z); lean(w, a, -0.6); });
    blaze(g, t, 0.56, 0, top + 0.05, 0);
    embers(g, t, 5, top + 0.4, 0.5, 0.2);
  },
  (g, t) => {
    const top = plinth(g, 1, STONES(SILVER));
    part(g, rough(new THREE.CylinderGeometry(0.235, 0.35, 0.8, 8, 4), 0.035, 2), BASALT, 0, top + 0.4);
    mouths(g, 4, 0, 0.318, top + 0.07, 0.17, 0.4, 0.14, t);
    cracks(g, 5, TURN / 8, 0.355, 0.26, top + 0.02, top + 0.72);
    part(g, drum(0.32, 0.23, 0.1, 8), IRON, 0, top + 0.83);
    part(g, ring(0.32, 0.024), SILVER, 0, top + 0.88);
    around(8, 0.31, TURN / 16, (x, z, a, i) => lean(part(g, new THREE.ConeGeometry(0.06, 0.26 + (i % 2) * 0.1, 4).translate(0, 0.12, 0), i % 2 ? IRON : BASALT, x, top + 0.84, z), a, 0.32));
    part(g, drum(0.26, 0.26, 0.03, 12), LAVA, 0, top + 0.89);
    blaze(g, t, 0.72, 0, top + 0.88, 0);
    embers(g, t, 7, top + 1.3, 0.55, 0.26);
  },
  (g, t) => {
    const top = plinth(g, 2, STONES(GOLD));
    part(g, rough(new THREE.CylinderGeometry(0.2, 0.37, 1.2, 8, 6), 0.04, 6), BASALT, 0, top + 0.6);
    // Buttresses with fires on them
    around(4, 0.36, TURN / 8, (x, z, a) => {
      part(g, rough(new THREE.CylinderGeometry(0.06, 0.12, 0.62, 5, 3), 0.03, 3), WARM, x, top + 0.24, z).rotation.y = -a;
      part(g, drum(0.1, 0.06, 0.07, 6), GOLD, x, top + 0.57, z);
      blaze(g, (t + a) % 1, 0.22, x, top + 0.59, z);
      part(g, horn([[x * 0.9, top + 0.38, z * 0.9], [x * 0.72, top + 0.66, z * 0.72], [x * 0.52, top + 0.84, z * 0.52]], 0.045, 0.03, 5), BASALT);
    });
    mouths(g, 4, 0, 0.332, top + 0.06, 0.19, 0.44, 0.14, t);
    mouths(g, 4, 0, 0.25, top + 0.66, 0.1, 0.3, 0.14, t);
    cracks(g, 5, TURN / 8, 0.29, 0.215, top + 0.55, top + 1.12);
    part(g, drum(0.29, 0.2, 0.12, 8), IRON, 0, top + 1.24);
    part(g, ring(0.292, 0.026), GOLD, 0, top + 1.3);
    // Claws of black stone around the sun
    around(6, 0, 0.26, (_x, _z, a, i) => {
      const at = (r: number, y: number): [number, number, number] => [Math.cos(a) * r, top + y, Math.sin(a) * r];
      const low = Math.cos(a) + Math.sin(a) > 0.5 ? 0.72 : 1; // lower in front, so that the sun shows
      part(g, horn([at(0.25, 1.24), at(0.42, 1.24 + 0.22 * low), at(0.45, 1.24 + 0.5 * low), at(0.3, 1.24 + 0.82 * low)], 0.075, 0.008, 5), i % 2 ? BASALT : IRON);
    });
    const y = top + 1.66 + 0.02 * wave(t);
    // Its surface boils: three patterns that move against each other
    part(g, surface(40, 24, (u, v) => { const a = u * TURN, b = v * Math.PI; return [Math.cos(a) * Math.sin(b) * 0.25, y + Math.cos(b) * 0.25, Math.sin(a) * Math.sin(b) * 0.25]; },
      [0xc22a06, 0xff6a10, 0xffb52e, 0xfff0a8], (u, v) => 0.5 + 0.2 * Math.sin((u * 5 + v * 2 + t) * TURN) + 0.2 * Math.sin((u * 3 - v * 4 - t) * TURN) + 0.15 * Math.sin((u * 8 + v * 5 + t) * TURN)),
      new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, side: THREE.DoubleSide }));
    blaze(g, t, 0.62, 0, y + 0.06, 0);
    const o = new THREE.Group(); // burning rocks fly around it
    o.position.y = y;
    o.rotation.set(0.3, 0, -0.18);
    g.add(o);
    part(o, ring(0.47, 0.012), LAVA);
    around(3, 0.47, (t * TURN) / 3, (x, z, _, i) => { part(o, rough(new THREE.DodecahedronGeometry(0.055), 0.03, i), WARM, x, 0, z); part(o, new THREE.DodecahedronGeometry(0.066), glow(0xff8a2a, 0.45), x, 0, z); });
    embers(g, t, 10, y + 0.2, 0.65, 0.34);
  },
];
