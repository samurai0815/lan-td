// The bosses, built and animated in code: one for each element, and the last one that belongs to none.
// They look towards +z. The earth golem has its own file.
import * as THREE from 'three';
import { ELEMENTS } from '../../shared/data.ts';
import type { Figure } from './golem.ts';
import { ball, drum, glow, matte, part, shiny, TURN } from './parts.ts';
import { rough } from './studio.ts';

const { sin, cos, abs, min, max, PI } = Math;
const mix = (a: number, b: number, f: number): number => a + (b - a) * f;
const clamp = (f: number): number => min(1, max(0, f));
/** Speeds up like something that falls. */
const drop = (f: number): number => clamp(f) ** 2;
const group = (parent: THREE.Object3D, x = 0, y = 0, z = 0): THREE.Group => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
/** A flat shape with a little thickness, drawn in x and y. */
const plate = (points: [number, number][], depth: number): THREE.BufferGeometry =>
  new THREE.ExtrudeGeometry(new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y))), { depth, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 1 }).translate(0, 0, -depth / 2);
/** A tube with a round cross-section that gets thinner along the points. */
function horn(points: [number, number, number][], from: number, to: number, sides = 7): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), steps = 10, g = new THREE.TubeGeometry(curve, steps, 1, sides), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const ring = Math.floor(i / (sides + 1)), at = curve.getPointAt(ring / steps), r = mix(from, to, ring / steps);
    p.setXYZ(i, at.x + (p.getX(i) - at.x) * r, at.y + (p.getY(i) - at.y) * r, at.z + (p.getZ(i) - at.z) * r);
  }
  g.computeVertexNormals();
  return g;
}

/** Fire: basalt with lava in the cracks. It has no legs, it rides on a flame. */
export function infernal(): Figure {
  const object = new THREE.Group(), stone = matte(0x7d4a4c), dark = matte(0x553038), lava = glow(0xff7a1a), hot = glow(0xffd24a), red = glow(0xff4410);
  const body = group(object, 0, 1.15, 0), head = group(body, 0, 0.72, 0.2), tail = group(object, 0, 0.95, 0);
  const rock = (o: THREE.Object3D, w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number, seed: number) => part(o, rough(new THREE.BoxGeometry(w, h, d, 2, 2, 2), min(w, h, d) * 0.28, seed), m, x, y, z);
  part(body, ball(0.5, 8).scale(1.1, 0.95, 0.72), lava, 0, 0.22, 0.02);
  for (const x of [-0.27, 0.27]) rock(body, 0.46, 0.4, 0.6, stone, x, 0.38, 0.03, 1 + x);
  for (const x of [-0.17, 0.17]) rock(body, 0.29, 0.22, 0.5, dark, x, 0.08, 0.05, 3 + x);
  rock(body, 0.4, 0.2, 0.42, dark, 0, -0.14, 0, 5);
  rock(body, 0.7, 0.5, 0.3, stone, 0, 0.32, -0.25, 6);
  rock(head, 0.4, 0.34, 0.36, stone, 0, 0.08, 0.02, 7);
  rock(head, 0.32, 0.13, 0.3, dark, 0, -0.13, 0.08, 8);
  part(head, new THREE.BoxGeometry(0.25, 0.045, 0.05), hot, 0, -0.055, 0.19);
  for (const s of [-1, 1]) {
    part(head, new THREE.BoxGeometry(0.11, 0.06, 0.05), hot, s * 0.1, 0.09, 0.2).rotation.z = s * 0.4;
    part(head, horn([[s * 0.15, 0.15, 0], [s * 0.42, 0.22, 0.02], [s * 0.55, 0.45, 0.08], [s * 0.46, 0.68, 0.16]], 0.1, 0.015), matte(0xd8c0a0));
  }
  const flame = (parent: THREE.Object3D, r: number, h: number, m: THREE.Material, x: number, y: number, z: number) => part(parent, new THREE.ConeGeometry(r, h, 7).translate(0, h / 2, 0), m, x, y, z);
  const mane = [[-0.16, 0.4], [0.02, 0.55], [0.18, 0.44], [-0.05, 0.36], [0.1, 0.34]].map(([x, h], i) => flame(head, 0.12, h, i % 2 ? hot : lava, x, 0.16, -0.12 - (i % 3) * 0.05));
  const back = [-0.38, 0, 0.38].map((x, i) => flame(body, 0.13, 0.5, i % 2 ? hot : red, x, 0.5, -0.2));
  const arms = [-1, 1].map((s, i) => {
    const arm = group(body, s * 0.62, 0.42, 0.02);
    rock(arm, 0.42, 0.38, 0.44, stone, 0, 0.02, 0, 10 + i);
    part(arm, ball(0.19, 6), lava, s * 0.06, -0.23, 0.05);
    rock(arm, 0.32, 0.46, 0.34, dark, s * 0.09, -0.48, 0.1, 12 + i);
    for (const c of [-0.11, 0, 0.11]) part(arm, new THREE.ConeGeometry(0.05, 0.26, 5).rotateX(PI), hot, s * 0.09 + c, -0.8, 0.2).rotation.x = -0.35;
    return arm;
  });
  // The flame below: rings of cones that point down
  const tongues = Array.from({ length: 11 }, (_, i) => {
    const a = i * 2.4, r = i ? 0.26 : 0, h = i ? 0.62 + (i % 3) * 0.14 : 0.95;
    const t = part(tail, new THREE.ConeGeometry(i ? 0.21 : 0.32, h, 7).rotateX(PI).translate(0, -h / 2, 0), [hot, lava, red][i % 3], cos(a) * r, 0.05, sin(a) * r);
    t.rotation.set(sin(a) * 0.14, 0, -cos(a) * 0.14);
    return t;
  });
  const flicker = (f: number, size: number) => {
    mane.forEach((m, i) => { m.scale.set(1, size * (1 + 0.25 * sin(TURN * (f * (i % 2 ? 2 : 3) + i * 0.3))), 1); m.rotation.set(-0.5 - 0.12 * sin(TURN * (2 * f + i * 0.2)), 0, 0.15 * sin(TURN * (f + i * 0.37))); });
    back.forEach((m, i) => { m.scale.set(1, size * (1 + 0.3 * sin(TURN * (2 * f + i * 0.33))), 1); m.rotation.x = -0.55; });
    tongues.forEach((t, i) => t.scale.set(size, size * (1 + 0.16 * sin(TURN * (2 * f + i * 0.21))), size));
  };
  return {
    object,
    walk(f) {
      const s = sin(TURN * f);
      body.position.y = 1.15 + 0.05 * sin(TURN * 2 * f);
      body.rotation.set(0.2, 0.12 * s, 0.04 * s);
      head.rotation.set(-0.1, -0.12 * s, 0);
      arms.forEach((a, i) => a.rotation.set(-0.35 + 0.35 * (i ? s : -s), 0, (i ? 1 : -1) * 0.18));
      tail.rotation.set(0.3, 0, 0.08 * sin(TURN * f + 1));
      tail.visible = true;
      flicker(f, 1);
    },
    die(f) {
      const g = drop(f * 1.1);
      flicker(f * 2, max(0.02, 1 - f * 1.3));
      body.position.y = mix(1.15, 0.34, g);
      body.rotation.set(mix(0.2, 1.15, g), 0.2 * g, 0.25 * g);
      head.rotation.set(0.35 * g, 0.5 * g, 0);
      arms.forEach((a, i) => a.rotation.set(mix(-0.35, -1.5, g), 0, (i ? 1 : -1) * mix(0.18, 0.9, g)));
      tail.visible = f < 0.75;
    },
  };
}

/** Water: a serpent that swims through the ground as if it were the sea. */
export function leviathan(): Figure {
  const object = new THREE.Group(), skin = shiny(0x1f7fc4, { emissiveIntensity: 0.12, roughness: 0.35 }), belly = matte(0xbfeaf2, { flatShading: false }), fin = shiny(0x46e0d8, { emissiveIntensity: 0.4 }), white = matte(0xffffff);
  const N = 21, segments = Array.from({ length: N }, (_, i) => {
    const s = group(object), r = i < 3 ? 0.25 + 0.03 * i : 0.33 * (1 - ((i - 3) / (N - 2)) ** 1.6) + 0.085;
    part(s, ball(r, 9).scale(1, 1, 1.15), skin);
    part(s, ball(r * 0.86, 8).scale(0.8, 0.9, 1.1), belly, 0, -r * 0.3, 0.01);
    if (i > 0 && i < N - 2) part(s, plate([[-0.16, 0], [0.12, 0], [-0.2, 0.36 * (1 - i / N) + 0.1]], 0.03).rotateY(-PI / 2), fin, 0, r * 0.82, 0);
    return s;
  });
  const head = group(object), jaw = group(head, 0, -0.1, 0.1);
  part(head, rough(new THREE.BoxGeometry(0.46, 0.3, 0.72, 3, 2, 3), 0.05), skin, 0, 0.06, 0.26);
  part(head, rough(new THREE.BoxGeometry(0.34, 0.16, 0.34, 2, 2, 2), 0.04), skin, 0, 0.02, 0.7);
  part(jaw, rough(new THREE.BoxGeometry(0.34, 0.1, 0.72, 2, 1, 3), 0.03), belly, 0, -0.05, 0.3);
  for (const s of [-1, 1]) {
    part(head, ball(0.065), glow(0xffe680), s * 0.21, 0.17, 0.36);
    part(head, horn([[s * 0.14, 0.18, 0.05], [s * 0.22, 0.4, -0.1], [s * 0.26, 0.5, -0.42]], 0.07, 0.01), white);
    part(head, plate([[0, -0.2], [0.42, -0.26], [0.5, 0.02], [0.4, 0.3], [0, 0.2]], 0.025).scale(s, 1, 1).rotateY(s * 0.7), fin, s * 0.2, 0.02, 0.02);
    for (let i = 0; i < 4; i++) {
      part(head, new THREE.ConeGeometry(0.03, 0.12, 4).rotateX(PI), white, s * 0.14, -0.1, 0.44 + i * 0.12);
      if (i < 3) part(jaw, new THREE.ConeGeometry(0.025, 0.1, 4), white, s * 0.12, 0.03, 0.36 + i * 0.12);
    }
  }
  const tail = group(object);
  part(tail, plate([[0, 0], [0.5, -0.32], [0.34, 0], [0.5, 0.32]], 0.03).rotateY(PI / 2), fin);
  // Splashes where it dives in and out
  const foam = Array.from({ length: 26 }, (_, i) => part(object, ball(0.06 + (i % 4) * 0.02, 5), i % 3 ? matte(0xe6f8ff) : shiny(0x7fd8ff)));
  /** Height above the ground along the body; it leaves the ground and dives in again. */
  const wave = (z: number, phase: number): number => (z > 0.35 ? 0.55 + 1.05 * clamp((z - 0.35) / 0.85) ** 0.8 : 0.12 + 0.55 * cos(z * 3.6 + phase));
  const pose = (phase: number, flat: number) => {
    const at = (i: number): THREE.Vector3 => {
      const z = 1.15 - (i / (N - 1)) * 3.1, high = wave(z, phase);
      return new THREE.Vector3(0.2 * sin(z * 2.4 + phase) * (1 + flat), mix(high, 0.16 + 0.03 * (i % 2), flat), z + (i < 3 ? 0.12 : 0));
    };
    segments.forEach((s, i) => { const p = at(i), q = at(i + 1); s.position.copy(p); s.lookAt(p.clone().multiplyScalar(2).sub(q)); s.visible = p.y > -0.35; });
    const h = at(0), e = at(N - 1);
    head.position.set(h.x, h.y + 0.1, h.z + 0.08);
    tail.position.copy(e);
    tail.lookAt(e.clone().add(new THREE.Vector3(0, 0.5, -1)));
    foam.forEach((b, i) => {
      const s = Math.floor((i / foam.length) * (N - 4)) + 3, p = at(s), near = clamp(1 - abs(p.y) / 0.4) * (1 - flat), a = i * 2.4;
      b.position.set(p.x + cos(a) * 0.36, 0.05 + 0.12 * abs(sin(phase * 2 + i)), p.z + sin(a) * 0.3);
      b.scale.setScalar(max(0.01, near));
    });
  };
  return {
    object,
    walk(f) {
      pose(TURN * f, 0);
      head.rotation.set(0.12 + 0.1 * sin(TURN * f), 0.12 * sin(TURN * f + 1), 0);
      jaw.rotation.x = 0.25 + 0.18 * sin(TURN * f);
    },
    die(f) {
      const g = drop(f * 1.15);
      pose(f * 1.5, g);
      head.position.y = mix(head.position.y, 0.2, g);
      head.rotation.set(0.1 * g, 0.5 * g, 1.1 * g);
      jaw.rotation.x = 0.25 + 0.35 * g;
    },
  };
}

/** Air: a bird as large as a house. */
export function roc(): Figure {
  const object = new THREE.Group(), white = matte(0xeaf6f4), grey = matte(0x9fc4c4), deep = matte(0x4f7f8c), gold = matte(0xf0b03a), spark = glow(0xc8fff4);
  const body = group(object, 0, 1.2, 0), head = group(body, 0, 0.32, 0.55), tail = group(body, 0, 0.02, -0.52);
  part(body, rough(ball(0.42, 7).scale(0.9, 0.85, 1.45), 0.05), white);
  part(body, rough(ball(0.34, 6).scale(0.85, 0.8, 1.2), 0.04), grey, 0, 0.15, -0.12);
  part(body, rough(drum(0.2, 0.3, 0.45, 8), 0.03), white, 0, 0.2, 0.42).rotation.x = 0.8;
  part(head, rough(ball(0.23, 7), 0.03), white);
  part(head, horn([[0, 0.02, 0.16], [0, 0.04, 0.38], [0, -0.1, 0.5]], 0.11, 0.015, 6), gold);
  for (const s of [-1, 1]) { part(head, ball(0.045), spark, s * 0.15, 0.06, 0.13); part(head, new THREE.BoxGeometry(0.05, 0.035, 0.16), deep, s * 0.15, 0.12, 0.12).rotation.set(0.35, s * 0.4, 0); }
  for (let i = 0; i < 4; i++) part(head, plate([[-0.04, 0], [0.05, 0], [0, 0.36 - i * 0.05]], 0.02), i % 2 ? deep : spark, 0, 0.14, -0.02 - i * 0.07).rotation.x = -0.7 - i * 0.25;
  for (let i = -2; i <= 2; i++) part(tail, plate([[-0.09, 0], [0.09, 0], [0.11, 0.7], [0, 0.82], [-0.11, 0.7]], 0.025).rotateX(-PI / 2), i % 2 ? deep : grey, i * 0.05, 0, 0).rotation.y = i * -0.2;
  for (const s of [-1, 1]) for (const c of [-0.08, 0, 0.08]) part(body, horn([[s * 0.17, -0.3, 0.05], [s * 0.17 + c * 0.6, -0.5, 0.1], [s * 0.17 + c, -0.56, 0.24]], 0.04, 0.01, 5), gold);
  // Each wing has two joints with feathers behind them
  const wings = [-1, 1].map((s) => {
    const inner = group(body, s * 0.26, 0.16, 0.1), outer = group(inner, s * 0.78, 0, 0);
    const bone = (o: THREE.Object3D, long: number, r: number) => part(o, rough(new THREE.BoxGeometry(long, r, r * 1.6, 3, 1, 1), 0.03), white, (s * long) / 2, 0, 0.04);
    bone(inner, 0.82, 0.15);
    bone(outer, 0.7, 0.11);
    const feather = (o: THREE.Object3D, x: number, long: number, turn: number, m: THREE.Material) => part(o, plate([[-0.075, 0], [0.075, 0], [0.085, long * 0.8], [0, long], [-0.085, long * 0.8]], 0.02).rotateX(-PI / 2), m, s * x, -0.02, 0).rotation.y = -s * turn;
    for (let i = 0; i < 6; i++) { feather(inner, 0.06 + i * 0.14, 0.6 + i * 0.03, 0.05 + i * 0.03, i % 2 ? grey : white); feather(outer, 0.05 + i * 0.13, 0.72 - i * 0.03, 0.25 + i * 0.2, i % 2 ? deep : grey); }
    return { inner, outer, s };
  });
  // The storm that it brings
  const wind = Array.from({ length: 3 }, (_, i) => part(object, new THREE.TorusGeometry(0.42 + i * 0.17, 0.02, 5, 26, TURN * 0.62).rotateX(PI / 2), glow(0xd8fff6, 0.8), 0, 0.14 + i * 0.13, 0));
  const flap = (up: number, bend: number) => wings.forEach(({ inner, outer, s }) => { inner.rotation.z = s * up; outer.rotation.z = s * bend; });
  return {
    object,
    walk(f) {
      const s = sin(TURN * f);
      flap(0.12 + 0.5 * s, -0.12 + 0.45 * sin(TURN * f - 0.9));
      body.position.y = 1.2 - 0.1 * s;
      body.rotation.x = -0.1 + 0.04 * s;
      body.rotation.set(body.rotation.x, 0, 0);
      head.rotation.set(0.1, 0, 0);
      tail.rotation.x = 0.1 + 0.1 * sin(TURN * f - 1.4);
      wind.forEach((w, i) => { w.rotation.y = TURN * f * (i % 2 ? -1 : 1) + i * 2; w.visible = true; });
    },
    die(f) {
      const g = drop(f * 1.1);
      flap(mix(0.6, 0.02, g), mix(0.9, -0.05, g));
      body.position.y = mix(1.2, 0.36, g);
      body.rotation.set(0.12 * g, 0.5 * g, 0.28 * g);
      head.rotation.set(0.6 * g, 0.6 * g, 0);
      tail.rotation.x = -0.1 * g;
      wind.forEach((w, i) => { w.visible = f < 0.4; w.rotation.y = f * 9 + i * 2; });
    },
  };
}

/** Light: an eye between wings, with golden rings that turn around it. */
export function seraph(): Figure {
  const object = new THREE.Group(), gold = matte(0xf2b636, { flatShading: false, metalness: 0.35, roughness: 0.3 }), white = matte(0xfffaf0), cream = matte(0xf3dfa8), shine = glow(0xfff2b0);
  const core = group(object, 0, 1.25, 0), eye = group(core);
  part(eye, ball(0.34, 14), matte(0xfffdf5, { flatShading: false, roughness: 0.3 }));
  part(eye, ball(0.2, 12).scale(1, 1, 0.45), shiny(0xffa51f, { emissiveIntensity: 0.6 }), 0, 0, 0.27);
  part(eye, ball(0.1, 10).scale(0.6, 1.2, 0.4), matte(0x20130a), 0, 0, 0.345);
  part(eye, ball(0.035), glow(0xffffff), 0.07, 0.08, 0.375);
  const rings = [0.56, 0.68, 0.8].map((r, i) => {
    const g = group(core);
    part(g, new THREE.TorusGeometry(r, 0.045 - i * 0.005, 8, 44), gold);
    for (let k = 0; k < 6; k++) { const a = (k / 6) * TURN; part(g, new THREE.OctahedronGeometry(0.075), k % 2 ? shine : shiny(0xffd24a), cos(a) * r, sin(a) * r, 0); }
    return g;
  });
  const wings = [-1, 1].flatMap((s) => [[0.55, 1.25, 0.1], [-0.05, 1.35, 0], [-0.7, 1.0, -0.05]].map(([tilt, long, z], i) => {
    const w = group(core, s * 0.3, 0.12 - i * 0.1, -0.22 + z);
    for (let k = 0; k < 6; k++) {
      const l = long * (1 - k * 0.12), f = part(w, plate([[0, -0.065], [l * 0.8, -0.085], [l, 0], [l * 0.8, 0.07], [0, 0.065]], 0.02).scale(s, 1, 1), k % 2 ? cream : white, 0, -k * 0.075, -k * 0.025);
      f.rotation.z = -s * k * 0.13;
    }
    return { w, s, tilt, i };
  }));
  const halo = part(core, new THREE.TorusGeometry(0.36, 0.035, 8, 36).rotateX(PI / 2), shine, 0, 0.98, 0);
  const rays = Array.from({ length: 8 }, (_, i) => part(halo, new THREE.ConeGeometry(0.03, 0.24, 4).rotateZ(-PI / 2).translate(0.48, 0, 0).rotateY((i / 8) * TURN), shine));
  return {
    object,
    walk(f) {
      const s = sin(TURN * f);
      core.position.y = 1.25 + 0.06 * s;
      core.rotation.set(0, 0, 0);
      eye.rotation.set(0.12, 0.25 * sin(TURN * f + 1), 0);
      rings.forEach((r) => { r.position.y = 0; });
      rings[0].rotation.set(TURN * f, 0.4, 0);
      rings[1].rotation.set(1.1, TURN * f, 0);
      rings[2].rotation.set(0.35, -0.5, TURN * f);
      wings.forEach(({ w, s: side, tilt, i }) => { w.rotation.set(0, side * 0.35, side * (tilt + 0.22 * sin(TURN * f - i * 0.6))); });
      halo.rotation.y = (TURN * f) / 8;
      halo.position.y = 0.98;
      rays.forEach((r) => { r.visible = true; });
    },
    die(f) {
      const g = drop(f * 1.15);
      core.position.y = mix(1.25, 0.34, g);
      eye.rotation.set(0.9 * g, 0.4 * g, 0.4 * g);
      rings.forEach((r, i) => { r.rotation.set(mix(i ? 1.1 : 0.4, PI / 2 + 0.06 * (i - 1), g), mix(0.6 * i, 0.04, g), f * 3); r.position.y = -0.28 * g * (0.6 + i * 0.15); });
      wings.forEach(({ w, s, tilt, i }) => { w.rotation.set(1.2 * g, s * 0.35, s * mix(tilt, -0.15 + i * 0.08, g)); });
      halo.position.y = mix(0.98, -0.24, drop(f * 0.98));
      rays.forEach((r) => { r.visible = f < 0.6; });
    },
  };
}

/** Dark: an empty cloak with a scythe. */
export function reaper(): Figure {
  const object = new THREE.Group(), cloth = matte(0x3b2a5c, { side: THREE.DoubleSide }), inner = matte(0x120a20, { side: THREE.DoubleSide }), trim = matte(0x6e4aa8), bone = matte(0xe8e0cc), soul = glow(0xc07bff), steel = matte(0xc4c8dc, { metalness: 0.4, roughness: 0.3 });
  const body = group(object, 0, 0.12, 0), head = group(body, 0, 1.62, 0.08);
  // The cloak ends in rags
  const profile = [[0.62, 0.1], [0.5, 0.4], [0.38, 0.8], [0.34, 1.15], [0.36, 1.38], [0.2, 1.55]].map(([x, y]) => new THREE.Vector2(x, y));
  const cloak = part(body, new THREE.LatheGeometry(profile, 22), cloth), p = cloak.geometry.attributes.position, rest = p.array.slice();
  part(body, new THREE.LatheGeometry(profile.map((v) => new THREE.Vector2(v.x * 0.93, v.y)), 22), inner);
  const cape = part(body, new THREE.LatheGeometry([[0.5, 0.95], [0.44, 1.2], [0.4, 1.42], [0.2, 1.58]].map(([x, y]) => new THREE.Vector2(x, y)), 14), trim);
  part(head, ball(0.29, 9).scale(0.95, 1.1, 1), cloth, 0, 0.06, -0.05);
  part(head, new THREE.ConeGeometry(0.2, 0.42, 9), cloth, 0, 0.35, -0.16).rotation.x = -0.75;
  part(head, ball(0.23, 9).scale(0.88, 1.05, 0.8), glow(0x0a0514), 0, 0.03, 0.1);
  part(head, new THREE.TorusGeometry(0.235, 0.05, 7, 22).scale(0.95, 1.12, 1), trim, 0, 0.04, 0.14);
  for (const s of [-1, 1]) part(head, ball(0.05).scale(1.2, 0.8, 0.6), soul, s * 0.09, 0.07, 0.29).rotation.z = s * 0.35;
  const arm = (s: number) => {
    const a = group(body, s * 0.38, 1.28, 0.05);
    part(a, new THREE.CylinderGeometry(0.11, 0.2, 0.62, 9, 1, true).translate(0, -0.28, 0), cloth).rotation.set(-0.95, 0, s * 0.32);
    const hand = group(a, s * 0.16, -0.36, 0.5);
    part(hand, ball(0.075, 6), bone);
    for (let i = 0; i < 4; i++) part(hand, new THREE.CylinderGeometry(0.016, 0.022, 0.16, 5), bone, -0.05 + i * 0.033, -0.08, 0.05).rotation.x = -0.5;
    return { a, hand };
  };
  const left = arm(-1), right = arm(1), scythe = group(right.hand);
  part(scythe, new THREE.CylinderGeometry(0.032, 0.038, 2.1, 7), matte(0x4a3020), 0, 0.25, 0);
  part(scythe, new THREE.TorusGeometry(0.06, 0.025, 6, 12).rotateX(PI / 2), steel, 0, 1.18, 0);
  const blade = new THREE.Shape();
  blade.moveTo(0.05, 0.08).quadraticCurveTo(-0.55, 0.22, -1.02, -0.36).quadraticCurveTo(-0.5, -0.06, 0.05, -0.12);
  part(scythe, new THREE.ExtrudeGeometry(blade, { depth: 0.03, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.012, bevelSegments: 1 }), steel, 0, 1.2, -0.015);
  const souls = Array.from({ length: 5 }, (_, i) => part(object, ball(0.06 + (i % 2) * 0.025, 6), soul));
  const sway = (f: number, flat: number) => {
    for (let i = 0; i < p.count; i++) {
      const x = rest[i * 3], y = rest[i * 3 + 1], z = rest[i * 3 + 2], a = Math.atan2(z, x), low = clamp((1.1 - y) / 1.1);
      const move = 0.09 * low * sin(a * 3 + TURN * f), rag = y < 0.15 ? 0.16 * abs(sin(a * 5.5)) : 0;
      p.setXYZ(i, x * (1 + move + flat * 0.7 * low), y + rag, z * (1 + move + flat * 0.7 * low) - 0.22 * low * (1 - flat));
    }
    p.needsUpdate = true;
    cloak.geometry.computeVertexNormals();
  };
  return {
    object,
    walk(f) {
      const s = sin(TURN * f);
      sway(f, 0);
      body.scale.set(1, 1, 1);
      body.position.y = 0.14 + 0.05 * s;
      body.rotation.set(0.1, 0.06 * s, 0);
      head.position.set(0, 1.62, 0.08);
      head.rotation.set(0.05, -0.12 * s, 0.05 * s);
      left.a.rotation.set(-0.15 + 0.12 * s, 0, 0);
      right.a.rotation.set(0.05 - 0.08 * s, 0, 0);
      scythe.rotation.set(0.12, 0.5, -0.12 + 0.04 * s);
      cape.rotation.y = 0;
      souls.forEach((o, i) => { const a = TURN * (f + i / 5); o.visible = true; o.position.set(cos(a) * 0.72, 0.5 + 0.22 * i + 0.1 * sin(a * 2), sin(a) * 0.72); });
    },
    die(f) {
      // Nobody was inside.
      const g = drop(f * 1.1);
      sway(f, g);
      body.scale.set(1 + 0.15 * g, mix(1, 0.2, g), 1 + 0.15 * g);
      body.position.y = 0.05;
      head.rotation.set(0.8 * g, 0.3 * g, 0.5 * g);
      left.a.rotation.set(-0.2, 0, -0.6 * g);
      right.a.rotation.set(0, 0, 0.4 * g);
      scythe.rotation.set(0.12, 0.5, -0.12 - 1.45 * g);
      souls.forEach((o, i) => { const a = i * 1.26 + f; o.visible = f < 0.85; o.position.set(cos(a) * (0.72 + f), 0.6 + 0.2 * i + f * 0.7, sin(a) * (0.72 + f)); });
    },
  };
}

/** The last boss: a fortress that has learned to walk. Every leg holds the crystal of one element, so none is stronger against it. */
export function citadel(): Figure {
  const object = new THREE.Group(), stone = matte(0x5a5670), dark = matte(0x35324a), light = matte(0x8b87a4), roof = matte(0xb9203c), gold = matte(0xf0b740, { metalness: 0.4, roughness: 0.35 }), lamp = glow(0xffd98a);
  const body = group(object, 0, 1.02, 0);
  const battlements = (o: THREE.Object3D, r: number, y: number, n: number, m: THREE.Material) => { for (let i = 0; i < n; i++) { const a = (i / n) * TURN; part(o, new THREE.BoxGeometry(0.11, 0.13, 0.09), m, cos(a) * r, y, sin(a) * r).rotation.y = -a; } };
  // The rock it was torn from, walls, and the keep
  part(body, rough(new THREE.CylinderGeometry(0.86, 0.3, 0.5, 9, 3), 0.12, 3), dark, 0, -0.2, 0);
  part(body, rough(drum(0.8, 0.88, 0.5, 12), 0.03), stone, 0, 0.26, 0);
  part(body, drum(0.86, 0.84, 0.08, 12), light, 0, 0.53, 0);
  battlements(body, 0.8, 0.63, 16, light);
  const keep = group(body, 0, 0.5, -0.12);
  part(keep, rough(drum(0.42, 0.5, 1.15, 8), 0.03), stone, 0, 0.55, 0);
  part(keep, drum(0.52, 0.46, 0.12, 8), light, 0, 1.15, 0);
  battlements(keep, 0.47, 1.27, 10, light);
  part(keep, rough(new THREE.ConeGeometry(0.4, 0.72, 8), 0.02), roof, 0, 1.62, 0);
  part(keep, ball(0.06), gold, 0, 2.0, 0);
  for (const a of [0.55, 2.2, 3.9, 5.6]) part(keep, new THREE.BoxGeometry(0.1, 0.2, 0.05), lamp, sin(a) * 0.45, 0.85, cos(a) * 0.45).rotation.y = a;
  const turrets = [[-0.66, 0.34], [0.66, 0.34], [-0.58, -0.5], [0.58, -0.5]].map(([x, z], i) => {
    const t = group(body, x, 0.2, z);
    part(t, rough(drum(0.19, 0.22, 0.95, 8), 0.02, i), stone, 0, 0.36, 0);
    part(t, drum(0.25, 0.2, 0.1, 8), light, 0, 0.86, 0);
    part(t, rough(new THREE.ConeGeometry(0.27, 0.5, 8), 0.02, i), roof, 0, 1.15, 0);
    part(t, ball(0.035), gold, 0, 1.42, 0);
    part(t, new THREE.BoxGeometry(0.07, 0.15, 0.05), lamp, 0, 0.5, 0.2);
    return t;
  });
  // Where the gate was is an eye, and the portcullis has become teeth.
  const face = group(body, 0, 0.3, 0.74);
  part(face, ball(0.31, 12).scale(1.15, 1, 0.55), matte(0x1a1420), 0, 0.06, 0);
  const eye = group(face, 0, 0.1, 0.06);
  part(eye, ball(0.22, 12), matte(0xfff4e0, { flatShading: false, roughness: 0.3 }));
  part(eye, ball(0.13, 10).scale(1, 1, 0.5), glow(0xff3b30), 0, 0, 0.165);
  part(eye, ball(0.07, 8).scale(0.45, 1.3, 0.4), glow(0x100408), 0, 0, 0.225);
  part(face, new THREE.TorusGeometry(0.31, 0.065, 7, 20).scale(1.15, 1, 1), light, 0, 0.06, 0.07);
  for (let i = -2; i <= 2; i++) part(face, new THREE.ConeGeometry(0.045, 0.2, 4).rotateX(PI), gold, i * 0.12, -0.17 + abs(i) * 0.03, 0.18);

  const legs = Array.from({ length: 6 }, (_, i) => {
    const side = i < 3 ? -1 : 1, row = (i % 3) - 1, turn = side * (PI / 2 - row * 0.62), hip = group(object, side * 0.62, 0.95, row * 0.55);
    hip.rotation.y = turn; // the leg points along +z of the hip
    const thigh = group(hip), shin = group(thigh, 0, 0, 0.72);
    part(thigh, rough(new THREE.BoxGeometry(0.22, 0.24, 0.8, 1, 1, 3), 0.04, i), dark, 0, 0, 0.34);
    part(shin, rough(new THREE.CylinderGeometry(0.13, 0.05, 1.32, 6, 3), 0.03, i).translate(0, -0.62, 0), stone);
    part(shin, new THREE.ConeGeometry(0.08, 0.2, 6).rotateX(PI), gold, 0, -1.3, 0);
    part(shin, rough(ball(0.19, 6), 0.03, i), dark);
    const gem = part(shin, new THREE.OctahedronGeometry(0.17).scale(1, 1.5, 1), shiny(ELEMENTS[i].color, { flatShading: true, emissiveIntensity: 0.75 }), 0, 0.27, 0.02);
    return { hip, thigh, shin, gem, side, rest: turn };
  });
  // The six colours circle above the keep, too.
  const crown = group(keep, 0, 1.62, 0), stars = ELEMENTS.map((e, i) => part(crown, new THREE.OctahedronGeometry(0.095).scale(1, 1.4, 1), shiny(e.color, { flatShading: true, emissiveIntensity: 0.8 }), cos((i / 6) * TURN) * 0.62, 0, sin((i / 6) * TURN) * 0.62));
  const leg = (l: (typeof legs)[number], swing: number, lift: number) => {
    l.hip.rotation.y = l.rest + l.side * swing;
    l.thigh.rotation.x = -0.62 - lift;
    l.shin.rotation.x = 0.5 + lift * 0.8;
  };
  return {
    object,
    walk(f) {
      // Three legs carry it while the other three step forward.
      legs.forEach((l, i) => { const a = TURN * (f + (i % 2 ? 0.5 : 0)); l.hip.position.y = 0.95; l.gem.rotation.y = 0; leg(l, -0.24 * cos(a), 0.3 * max(0, sin(a))); });
      body.position.y = 1.02 + 0.045 * abs(sin(TURN * f));
      body.rotation.set(0.03 * sin(TURN * 2 * f), 0, 0.035 * sin(TURN * f));
      turrets.forEach((t) => t.rotation.set(0, 0, 0));
      eye.scale.y = 1;
      keep.position.set(0, 0.5, -0.12);
      keep.rotation.set(0, 0, -0.03 * sin(TURN * f - 0.5));
      eye.rotation.set(0.1, 0.4 * sin(TURN * f), 0);
      crown.rotation.y = (TURN * f) / 6 * 2;
      stars.forEach((s, i) => { s.position.y = 0.06 * sin(TURN * (f + i / 3)); });
    },
    die(f) {
      const g = drop(f * 1.2), late = drop((f - 0.25) * 1.4);
      legs.forEach((l, i) => { leg(l, 0.25 * g * (i % 2 ? 1 : -1), 0); l.thigh.rotation.x = mix(-0.62, 0.35, g); l.shin.rotation.x = mix(0.5, -1.0, g); l.hip.position.y = mix(0.95, 0.35, g); l.gem.rotation.y = g; });
      body.position.y = mix(1.02, 0.34, g);
      body.rotation.set(0.1 * g, 0, 0.12 * g);
      keep.rotation.set(-0.15 * late, 0, -1.15 * late);
      keep.position.set(0.25 * late, mix(0.5, 0.42, late), -0.12);
      turrets.forEach((t, i) => { t.rotation.set([0.9, 0.7, -0.8, -0.9][i] * late, 0, [0.6, -0.8, 0.7, -0.5][i] * late); });
      eye.rotation.set(0.7 * g, 0.2 * g, 0);
      eye.scale.y = mix(1, 0.35, late);
      stars.forEach((s, i) => { s.position.y = -1.6 * late * (0.8 + (i % 3) * 0.12); });
    },
  };
}
