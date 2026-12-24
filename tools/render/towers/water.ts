// Water: a spring in a shell, a fountain with two bowls, and a spirit that rises from a whirlpool.
import * as THREE from 'three';
import { ball, forward, glow, horn, matte, part, ring, shiny, TURN } from '../parts.ts';
import { rough } from '../studio.ts';
import { around, drops, facing, GOLD, lathe, painted, plinth, SILVER, surface, wave, type Model } from './kit.ts';

const STONE = matte(0xc4d2dc), DARK = matte(0x44607c), FOAM = glow(0xeafaff), LIGHT = glow(0x7fe0ff), PEARL = shiny(0xf4f0ff, { emissiveIntensity: 0.3 });
const DEEP = 0x0a4fc0, BLUE = 0x1f9dff, PALE = 0x9deaff, WHITE = 0xf4fdff;
const NACRE = painted(0x7a5a60, { roughness: 0.5 }), WET = painted(0x0b3a70);
const step = (x: number, from: number, to: number) => Math.max(0, Math.min(1, (x - from) / (to - from)));

/** Ribbed half of a scallop, open towards +z. */
function shell(r: number, curve: number): THREE.BufferGeometry {
  return surface(56, 10, (u, v) => {
    const a = (u - 0.5) * TURN * 0.4, rib = Math.cos((u - 0.5) * 9 * TURN), far = r * v * (0.94 + 0.07 * rib) * (1 - 0.12 * Math.abs(u - 0.5));
    return [Math.sin(a) * far, Math.cos(a) * far, -curve * Math.sin(v * 1.9) + 0.035 * rib * v];
  }, [0xf58fa0, 0xffc9b8, 0xfff0e2, 0xffffff], (u, v) => v * 0.9 + 0.1 * Math.cos((u - 0.5) * 9 * TURN));
}
/** Round water that turns: `arms` streaks wind into the middle, which is `deep` lower. */
const whirl = (r: number, deep: number, t: number, arms = 3) => surface(48, 8, (u, v) => {
  const a = u * TURN, far = r * v;
  return [Math.cos(a) * far, -deep * (1 - v) ** 2, Math.sin(a) * far];
}, [DEEP, BLUE, BLUE, PALE, WHITE], (u, v) => 0.42 + 0.42 * Math.sin((u + t / arms) * arms * TURN + v * 7) * (0.35 + 0.65 * v));
/** Water that falls over an edge at angle `a`, from radius `r` and height `y0` to `y1`. */
function fall(g: THREE.Object3D, t: number, a: number, r: number, y0: number, y1: number, out: number, wide: number): void {
  const m = part(g, surface(4, 12, (u, v) => [(u - 0.5) * wide * (1 + 0.4 * v), y0 + (y1 - y0) * v ** 1.7, r + out * v ** 0.6 + 0.02 * Math.cos((u - 0.5) * 3)],
    [BLUE, PALE, WHITE], (u, v) => 0.5 + 0.35 * Math.sin((v * 2.5 - t * 2 + (Math.round(u * 4) % 2) * 0.3) * TURN) + 0.3 * step(v, 0.75, 1)), WET);
  m.rotation.y = -a + Math.PI / 2;
  around(3, 0.05, t * TURN / 3, (x, z, _, i) => part(g, ball(0.035 + 0.015 * wave(t, i / 3), 5), FOAM, Math.cos(a) * (r + out) + x, y1, Math.sin(a) * (r + out) + z));
}
const basin = (g: THREE.Object3D, r: number, h: number, y: number, trim: THREE.Material): void => {
  part(g, lathe([[r * 0.45, 0], [r * 0.7, h * 0.18], [r * 0.93, h * 0.6], [r, h], [r * 0.88, h], [r * 0.8, h * 0.7]], 24), STONE, 0, y);
  part(g, ring(r * 0.95, 0.022), trim, 0, y + h);
};

export const water: Model = [
  (g, t) => {
    plinth(g, 0, { stone: STONE, dark: DARK, trim: SILVER, glow: LIGHT });
    around(5, 0.36, 0.5, (x, z, _, i) => part(g, rough(new THREE.DodecahedronGeometry(0.07 + (i % 3) * 0.018), 0.03, i), DARK, x, 0.1, z));
    const f = facing(g, 0.14);
    const back = part(f, shell(0.62, 0.17), NACRE, 0, 0.02, -0.13);
    back.rotation.x = -0.12;
    const low = part(f, shell(0.42, 0.13), NACRE, 0, 0.13, -0.17);
    low.rotation.x = Math.PI / 2 + 0.12;
    low.scale.set(1.05, 1, 1);
    part(g, whirl(0.27, 0, t), WET, 0, 0.215);
    part(g, lathe([[0.1, 0], [0.05, 0.08], [0.035, 0.2], [0.06, 0.3 + 0.03 * wave(t)], [0.03, 0.36 + 0.03 * wave(t)], [0, 0.37 + 0.03 * wave(t)]]), shiny(BLUE), 0, 0.2);
    part(g, ball(0.075), PEARL, 0, 0.6 + 0.03 * wave(t));
    drops(g, t, FOAM, 9, [0, 0.52, 0], 0.09, 0.27, 0.036 / 1.2);
  },
  (g, t) => {
    const top = plinth(g, 1, { stone: STONE, dark: DARK, trim: SILVER, glow: LIGHT });
    basin(g, 0.45, 0.24, top, SILVER);
    part(g, whirl(0.39, 0, t, 4), WET, 0, top + 0.2);
    part(g, lathe([[0.15, 0], [0.09, 0.12], [0.065, 0.4], [0.1, 0.5], [0.06, 0.56], [0.12, 0.66]], 12), STONE, 0, top + 0.15);
    part(g, ring(0.1, 0.02), SILVER, 0, top + 0.65);
    basin(g, 0.29, 0.17, top + 0.76, SILVER);
    part(g, whirl(0.25, 0, t), WET, 0, top + 0.9);
    around(4, 0, 0, (_x, _z, a) => fall(g, t, a, 0.28, top + 0.92, top + 0.22, 0.09, 0.15));
    const f = facing(g, top + 0.9); // a small shell holds the pearl
    part(f, shell(0.3, 0.1), NACRE, 0, 0.02, -0.08).rotation.x = -0.15;
    part(g, lathe([[0.07, 0], [0.035, 0.1], [0.03, 0.28], [0.055, 0.38 + 0.03 * wave(t)], [0, 0.44 + 0.03 * wave(t)]]), shiny(BLUE), 0, top + 0.88);
    part(g, ball(0.085), PEARL, 0, top + 1.36 + 0.03 * wave(t));
    drops(g, t, FOAM, 12, [0, top + 1.27, 0], 0.1, 0.27, 0.032);
  },
  (g, t) => {
    const top = plinth(g, 2, { stone: STONE, dark: DARK, trim: GOLD, glow: LIGHT });
    basin(g, 0.5, 0.25, top - 0.03, GOLD);
    part(g, whirl(0.44, 0.05, t, 4), WET, 0, top + 0.19);
    around(4, 0, 0, (_x, _z, a) => fall(g, t, a, 0.48, top + 0.21, 0.1, 0.07, 0.17));
    const y = top + 0.16;
    // The column turns; above the waist it is the spirit's body.
    const lines: [number, number][] = [[0, 0.35], [0.12, 0.27], [0.35, 0.19], [0.62, 0.115], [0.74, 0.105], [0.92, 0.165], [1.02, 0.17], [1.09, 0.08], [1.16, 0.05]];
    const radius = (h: number) => { const i = Math.max(1, lines.findIndex(([at]) => at >= h - 1e-6)), [y0, r0] = lines[i - 1], [y1, r1] = lines[i]; return r0 + (r1 - r0) * step(h, y0, y1); };
    const sway = (h: number) => 0.05 * Math.sin((h * 0.7 + t) * TURN) * step(h, 0.1, 0.5) * (1 - step(h, 0.6, 0.95));
    const f = facing(g, y), skin = painted(0x0d4a90);
    part(f, surface(42, 48, (u, v) => {
      const h = v * 1.16, a = u * TURN, wild = 1 - step(h, 0.5, 0.85), r = radius(h) * (1 + 0.2 * wild * Math.cos(a * 4 - h * 8 - t * TURN)), wide = step(h, 0.8, 0.95) * (1 - step(h, 1.02, 1.1));
      return [Math.cos(a) * r * (1 + 0.3 * wide) + sway(h), h, Math.sin(a) * r * (1 - 0.25 * wide)];
    }, [DEEP, BLUE, BLUE, PALE, WHITE], (u, v) => 0.42 + 0.5 * Math.cos((u * 4 - (v * 1.16 * 8) / TURN - t) * TURN) * (1 - 0.8 * step(v, 0.55, 0.8)) + 0.1 * step(v, 0.6, 1)), skin);
    /** Flowing water between two lines, for sleeves and the cloak. */
    const cloth = (a: (v: number) => [number, number, number], b: (v: number) => [number, number, number], shift: number) => part(f, surface(8, 16, (u, v) => {
      const p = a(v), q = b(v), fold = 0.022 * Math.sin((u * 2 - v + t + shift) * TURN) * v;
      return [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u, p[2] + (q[2] - p[2]) * u + fold];
    }, [BLUE, BLUE, PALE, WHITE], (u, v) => 0.2 + 0.35 * v + 0.35 * Math.sin((u * 2 + v * 1.5 - t + shift) * TURN) * (0.3 + v)), skin);
    const lift = 0.025 * wave(t), arm = shiny(0x37a9ff, { emissiveIntensity: 0.3 });
    // One hand holds the tide, the other one pours it out. Water hangs from both arms like sleeves.
    part(f, horn([[0.15, 1.0, 0], [0.29, 1.03, 0.05], [0.35, 1.2, 0.07], [0.35, 1.36 + lift, 0.07]], 0.058, 0.032, 8, 16), arm);
    part(f, horn([[-0.15, 1.0, 0], [-0.29, 0.95, 0.04], [-0.4, 0.88, 0.1], [-0.47, 0.88 + lift, 0.14]], 0.058, 0.03, 8, 16), arm);
    cloth((v) => [0.2 + 0.16 * v, 1.0 + 0.18 * v, 0.03], (v) => [0.16 + 0.24 * v, 0.88 - 0.12 * v, -0.02 + 0.03 * v], 0);
    cloth((v) => [-0.18 - 0.2 * v, 0.99 - 0.1 * v, 0.03 + 0.06 * v], (v) => [-0.14 - 0.26 * v, 0.86 - 0.36 * v, 0.02 + 0.06 * v], 0.4);
    const head = new THREE.Group();
    head.position.set(0, 1.26, 0.035);
    f.add(head);
    part(head, ball(0.098).scale(0.86, 1.16, 0.95), shiny(0x7fd0ff, { emissiveIntensity: 0.25 }));
    for (const x of [-1, 1]) part(head, ball(0.021).scale(1.4, 0.6, 0.6), glow(0xffffff), x * 0.037, 0.008, 0.088).rotation.z = x * 0.35;
    // Long hair that streams to one side like a breaking wave
    for (let i = 0; i < 9; i++) {
      const up = 0.1 - i * 0.022, s = 0.03 * wave(t, i * 0.11), long = 1 - 0.05 * Math.abs(i - 3), back = -0.03 - (i % 3) * 0.035;
      part(head, horn([[0.07 - i * 0.008, up, 0.03 - (i % 2) * 0.05], [-0.04, up + 0.055, back], [-0.2 * long, up + 0.09 + s, back - 0.03], [-0.36 * long, up + 0.02 - s, back], [-0.47 * long, up + 0.07 - i * 0.012 + s, back + 0.03]], 0.05, 0.006, 7, 18),
        shiny([0x2f9dff, 0x8fe2ff, 0x55bcff][i % 3], { emissiveIntensity: 0.35 }));
    }
    for (let i = 0; i < 7; i++) { const q = (t + i / 7) % 1; part(f, ball(0.036 * (1 - 0.4 * q), 5), i % 2 ? FOAM : LIGHT, -0.48 - 0.05 * q ** 0.5, 0.86 + lift - 0.75 * q * q, 0.15); }
    const orb = new THREE.Group();
    orb.position.set(0.35, 1.53 + lift, 0.08);
    f.add(orb);
    part(orb, ball(0.12), shiny(0x4cc4ff, { emissiveIntensity: 0.9 }));
    forward(part(orb, ball(0.05), FOAM, -0.02, 0.02, 0), 0.2);
    for (let i = 0; i < 3; i++) { // waves run around it
      const o = new THREE.Group();
      o.rotation.set(0.5 + i * 0.9, 0, i * 1.1);
      orb.add(o);
      part(o, horn(Array.from({ length: 9 }, (_, k): [number, number, number] => { const a = (k / 14 + t + i / 3) * TURN; return [Math.cos(a) * 0.175, 0, Math.sin(a) * 0.175]; }), 0.004, 0.024, 6, 16), glow(0xd8f8ff));
    }
    // Two ribbons of water wind around it
    for (const side of [0, 0.5]) {
      const points = Array.from({ length: 13 }, (_, i): [number, number, number] => { const v = i / 12, a = (v * 1.2 + side - t) * TURN, r = 0.42 - 0.16 * v; return [Math.cos(a) * r, 0.04 + v * 0.62, Math.sin(a) * r]; });
      part(f, horn(points, 0.045, 0.006, 7, 40), shiny(PALE, { emissiveIntensity: 0.5 }));
    }
    drops(g, t, FOAM, 10, [0, y + 0.1, 0], 0.22, 0.42, 0.035);
  },
];
