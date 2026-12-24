// Abyss: a tide pool with an arm that holds a light, a drowned tower in the grip of arms, and an eye that they lift from the deep.
import * as THREE from 'three';
import { ball, glow, matte, part, ring, shiny, TURN } from '../parts.ts';
import { rough } from '../studio.ts';
import { around, facing, GOLD, lathe, painted, plinth, SILVER, surface, wave, type Model } from './kit.ts';

type Point = [number, number, number];
const STONE = matte(0x5b7f8c), DARK = matte(0x36546a), MOSS = matte(0x3f8f80), SHELL = matte(0xa8c4bc);
const GLOW = glow(0x3effc0), PALE = glow(0xc8ffe8);
const SKIN = painted(0x180820, { roughness: 0.3 }), WET = painted(0x06283c, { roughness: 0.25 });
const STONES = (trim: THREE.Material) => ({ stone: STONE, dark: DARK, trim, glow: GLOW });

/** Dark water that turns, with streaks of light. */
const pool = (r: number, deep: number, t: number, arms = 3) => surface(48, 8, (u, v) => {
  const a = u * TURN, far = r * v;
  return [Math.cos(a) * far, -deep * (1 - v) ** 2, Math.sin(a) * far];
}, [0x050f3a, 0x0c2c70, 0x0f6a90, 0x3effc0], (u, v) => 0.3 + 0.42 * Math.sin((u + t / arms) * arms * TURN + v * 7) * (0.3 + 0.7 * v) + 0.12 * v);

/** An arm of the thing below: violet back, pale green belly with shining suckers on the side of `belly`. */
function arm(g: THREE.Object3D, points: Point[], from: number, to: number, belly: (f: number) => THREE.Vector3, cups = 9): void {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const steps = 40, sides = 10, frames = Array.from({ length: steps + 1 }, (_, i) => {
    const f = i / steps, at = curve.getPointAt(f), along = curve.getTangentAt(f), side = belly(f).clone().addScaledVector(along, -belly(f).dot(along)).normalize();
    return { at, side, other: along.cross(side), r: from + (to - from) * f ** 0.8 };
  });
  part(g, surface(sides, steps, (u, v) => {
    const { at, side, other, r } = frames[Math.round(v * steps)], a = u * TURN;
    return at.clone().addScaledVector(side, Math.cos(a) * r).addScaledVector(other, Math.sin(a) * r).toArray() as Point;
  }, [0x5c2c6c, 0x7c3c86, 0x4a94a0, 0xa8ffe0], (u, v) => 0.12 + 0.75 * Math.max(0, Math.cos(u * TURN)) ** 1.5 + 0.12 * Math.sin(v * 40)), SKIN);
  for (let i = 0; i < cups; i++) {
    const { at, side, r } = frames[Math.round((0.12 + (0.8 * i) / cups) * steps)];
    part(g, ball(r * 0.42 + 0.006, 5), PALE, at.x + side.x * r * 0.82, at.y + side.y * r * 0.82, at.z + side.z * r * 0.82);
  }
}
const inwards = (x: number, z: number) => new THREE.Vector3(x, 0, z);
/** An eye that looks along +z of its group; its pupil lies flat like that of an octopus. */
function eye(g: THREE.Object3D, t: number, r: number): void {
  const e = new THREE.Group();
  e.rotation.set(-0.3 + 0.06 * wave(t, 0.2), 0.3 * wave(t), 0);
  g.add(e);
  part(e, surface(32, 20, (u, v) => { const a = u * TURN, b = v * Math.PI; return [Math.cos(a) * Math.sin(b) * r, Math.sin(a) * Math.sin(b) * r, Math.cos(b) * r]; },
    [0xf0ffd0, 0x5affb0, 0x14b890, 0x0a4a70, 0x1a2a68, 0x2a2470], (u, v) => v * 1.75 + 0.03 * Math.sin(u * 14 * TURN)), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
  part(e, ball(1, 8).scale(r * 0.42, r * 0.17, r * 0.1), glow(0x05081c), 0, 0, r * 0.95);
  part(e, ball(r * 0.1, 6), glow(0xffffff), -r * 0.25, r * 0.36, r * 0.92);
}
const motes = (g: THREE.Object3D, t: number, n: number, y: number, up: number, r: number): void => {
  for (let i = 0; i < n; i++) { const f = (t + i * 0.618) % 1, a = i * 2.4 + f; part(g, ball(0.03 * Math.sin(Math.PI * f) + 0.006, 5), i % 2 ? GLOW : PALE, Math.cos(a) * r, y + up * f, Math.sin(a) * r); }
};

export const abyss: Model = [
  (g, t) => {
    const top = plinth(g, 0, STONES(SILVER));
    around(8, 0.33, 0.2, (x, z, _, i) => part(g, rough(new THREE.DodecahedronGeometry(0.085 + (i % 3) * 0.02), 0.04, i), i % 3 ? STONE : DARK, x, top + 0.02, z));
    part(g, pool(0.3, 0.02, t), WET, 0, top + 0.04);
    const f = facing(g, top), s = 0.03 * wave(t);
    arm(f, [[-0.08, -0.05, 0], [-0.17, 0.25, 0], [-0.1 + s, 0.55, 0], [0.08 + s, 0.78, 0], [0.24 + s, 0.72, 0.03], [0.25 + s, 0.56, 0.05]], 0.1, 0.02, (v) => new THREE.Vector3(1 - v * 0.5, -v * 2.2, 0.5));
    part(f, ball(0.085), shiny(0x3effc0, { emissiveIntensity: 1 }), 0.25 + s, 0.47, 0.06);
    part(f, ball(0.045), glow(0xf0fff8), 0.25 + s, 0.52, 0.146);
    arm(f, [[0.16, -0.05, 0.1], [0.24, 0.12, 0.12], [0.2, 0.26 - s, 0.12], [0.1, 0.27 - s, 0.12]], 0.055, 0.012, () => inwards(-1, 0.4), 5);
    arm(f, [[-0.12, -0.05, 0.2], [-0.24, 0.08, 0.2], [-0.27, 0.2 + s, 0.18], [-0.19, 0.27 + s, 0.16]], 0.05, 0.012, () => inwards(1, 0.4), 5);
    motes(g, t, 5, top + 0.1, 0.5, 0.2);
  },
  (g, t) => {
    const top = plinth(g, 1, STONES(SILVER));
    part(g, pool(0.41, 0, t, 4), WET, 0, top + 0.01);
    const f = facing(g, top), o = new THREE.Group();
    o.rotation.z = -0.1; // it leans
    f.add(o);
    part(o, rough(new THREE.CylinderGeometry(0.22, 0.29, 1.25, 9, 6), 0.03, 3), STONE, 0, 0.6);
    for (const y of [0.3, 1.2]) part(o, ring(y > 1 ? 0.235 : 0.275, 0.028), MOSS, 0, y);
    around(7, 0.22, 0.3, (x, z, _a, i) => { if (i !== 1 && i !== 2) part(o, rough(new THREE.BoxGeometry(0.11, 0.16 + (i % 3) * 0.09, 0.09, 1, 2, 1), 0.03, i), i % 2 ? STONE : DARK, x, 1.3, z); });
    part(o, pool(0.2, 0, t), WET, 0, 1.24);
    const e = new THREE.Group(); // something looks out of the window
    e.position.set(0, 0.84, 0.19);
    o.add(e);
    part(e, new THREE.TorusGeometry(0.17, 0.035, 7, 20), SILVER, 0, 0, 0.04);
    eye(e, t, 0.155);
    const wind = (turn: number, y0: number, y1: number, r0: number, r1: number, way: number, thick: number, shift: number): void => {
      const p = Array.from({ length: 10 }, (_, i): Point => { const v = i / 9, a = turn + way * v * 4.6, r = r0 + (r1 - r0) * v + 0.02 * wave(t, shift + v); return [Math.cos(a) * r, y0 + (y1 - y0) * v, Math.sin(a) * r]; });
      arm(o, p, thick, 0.014, (v) => { const a = turn + way * v * 4.6; return new THREE.Vector3(Math.cos(a) * 0.4, 1, Math.sin(a) * 0.4); }, 14);
    };
    wind(2.4, -0.05, 0.62, 0.38, 0.29, -1, 0.09, 0);
    const s = 0.04 * wave(t);
    arm(o, [[0.05, 1.1, -0.05], [0.08, 1.45, -0.05], [-0.06 + s, 1.68, -0.03], [-0.26 + s, 1.7, 0], [-0.31 + s, 1.55, 0.02], [-0.22 + s, 1.5, 0.03]], 0.085, 0.014, (v) => new THREE.Vector3(-1 + v, -v * 1.5, 0.6), 9);
    arm(o, [[0.33, -0.05, 0.1], [0.44, 0.25, 0.08], [0.36, 0.55 + s, 0.08], [0.45, 0.8 + s, 0.05], [0.54, 0.74 + s, 0.05]], 0.075, 0.012, () => inwards(-1, 0.5), 8);
    arm(o, [[-0.33, -0.05, 0.05], [-0.42, 0.3, 0.05], [-0.33, 0.62 - s, 0.02], [-0.42, 0.9 - s, 0]], 0.07, 0.012, () => inwards(1, 0.5), 8);
    around(5, 0.31, 1, (x, z, _a, i) => part(o, rough(new THREE.DodecahedronGeometry(0.05), 0.02, i), SHELL, x, 0.1 + (i % 2) * 0.05, z));
    motes(g, t, 7, top + 0.2, 1.1, 0.38);
  },
  (g, t) => {
    const top = plinth(g, 2, STONES(GOLD));
    part(g, lathe([[0.3, 0], [0.45, 0.1], [0.49, 0.2], [0.43, 0.2], [0.4, 0.12]], 24), STONE, 0, top - 0.03);
    part(g, ring(0.47, 0.024), GOLD, 0, top + 0.17);
    part(g, pool(0.43, 0.05, t, 4), WET, 0, top + 0.14);
    // Six arms wind around each other and open under the eye
    const y = top + 1.95 + 0.03 * wave(t);
    around(6, 0, 0.26, (_x, _z, a, i) => {
      const s = wave(t, i / 6), low = Math.cos(a) + Math.sin(a) > 0.4, less = Math.sin(a) < -0.3 ? 0.17 : 0; // the shadow of the right ones has to fit into the picture
      const at = (turn: number, r: number, h: number): Point => [Math.cos(a + turn) * r, top + h, Math.sin(a + turn) * r];
      arm(g, [at(-1.7, 0.36, 0.08), at(-1.2, 0.27, 0.4), at(-0.6, 0.15, 0.85), at(-0.1, 0.17, 1.25), at(0, 0.33, 1.5), at(0.05, 0.43, low ? 1.72 : 1.95), at(0.08, 0.38 + 0.02 * s, low ? 1.95 : 2.34 - less), at(0.12, 0.41 + 0.03 * s, low ? 2.02 : 2.44 - less), at(0.12, 0.45 + 0.03 * s, low ? 1.93 : 2.37 - less)],
        0.11, 0.013, (v) => new THREE.Vector3(-Math.cos(a) * (v > 0.5 ? 1 : -0.6), 0.6, -Math.sin(a) * (v > 0.5 ? 1 : -0.6)), 16);
    });
    const e = facing(g, y);
    eye(e, t, 0.31);
    motes(g, t, 12, top + 0.3, 1.9, 0.42);
  },
];
