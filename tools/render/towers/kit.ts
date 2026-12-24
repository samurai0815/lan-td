// Pieces that several towers share. A tower's own ideas belong in its own file. See README.md in this folder.
import * as THREE from 'three';
import { ball, drum, forward, glow, matte, part, shiny, towards, TURN } from '../parts.ts';
import { rough } from '../studio.ts';

/** Builds one level into `g`; the ground is at 0. `t` runs from 0 to 1, and the motion must close the loop. */
export type Stage = (g: THREE.Group, t: number) => void;
/** A tower type: a design of its own for each of the three levels. */
export type Model = readonly [Stage, Stage, Stage];

export const SILVER = matte(0xc3cfdd, { metalness: 0.35, roughness: 0.35 }), GOLD = matte(0xe6ae3e, { metalness: 0.35, roughness: 0.4 });
export const wave = (t: number, shift = 0) => Math.sin((t + shift) * TURN);

/** Tongues of fire that sway in a loop; time runs from 0 to 1. */
export function flames(size: number, time: number, colors = [0xf23c0c, 0xff8a14, 0xffdf6a]): THREE.Group {
  const g = new THREE.Group(), t = TURN * time;
  // count, height, colour, distance from the middle, shift towards the camera so that the hot core shows
  for (const [count, height, color, spread, front] of [[7, 1, colors[0], 0.34, 0], [5, 0.74, colors[1], 0.22, 0.3], [4, 0.5, colors[2], 0.13, 0.6]]) {
    const m = new THREE.MeshBasicMaterial({ color, toneMapped: false });
    for (let i = 0; i < count; i++) {
      const a = (i / count) * TURN + height * 4, phase = i * 2.4 + height * 9;
      const h = size * height * (0.75 + 0.22 * Math.sin(t + phase) + 0.13 * Math.sin(2 * t + phase * 1.7)) * (i % 2 ? 0.75 : 1);
      const cone = new THREE.ConeGeometry(size * 0.2, h, 6, 5), p = cone.attributes.position;
      for (let v = 0; v < p.count; v++) { // swell in the middle, bend at the top
        const up = p.getY(v) / h + 0.5, swell = 1 + Math.sin(up * Math.PI) * 0.7;
        p.setXYZ(v, p.getX(v) * swell + Math.sin(t + phase + up * 3) * up * size * 0.1, p.getY(v) + h / 2, p.getZ(v) * swell + Math.cos(t + phase + up * 2) * up * size * 0.08);
      }
      const mesh = new THREE.Mesh(cone, m);
      const near = front * towards.camera;
      mesh.position.set(Math.cos(a) * spread * size + near, near * 0.82, Math.sin(a) * spread * size + near);
      g.add(mesh);
    }
  }
  return g;
}

/** Calls `make` for n places on a circle. */
export function around(n: number, r: number, turn: number, make: (x: number, z: number, a: number, i: number) => void): void {
  for (let i = 0; i < n; i++) { const a = (i / n) * TURN + turn; make(Math.cos(a) * r, Math.sin(a) * r, a, i); }
}
/** Leans something outwards at angle a. */
export const lean = (o: THREE.Object3D, a: number, by: number) => o.rotation.set(Math.sin(a) * by, 0, -Math.cos(a) * by);
export const spike = (r: number, h: number, sides = 5) => new THREE.ConeGeometry(r, h, sides).translate(0, h / 2, 0);

export function bowl(g: THREE.Object3D, m: THREE.Material, rim: THREE.Material, content: THREE.Material, r = 0.27): void {
  part(g, drum(r, r * 0.5, 0.15), m, 0, 0.06);
  part(g, drum(r * 1.08, r * 1.08, 0.045), rim, 0, 0.14);
  part(g, drum(r * 0.88, r * 0.88, 0.02), content, 0, 0.165);
}
/** Puffs that rise and fade. */
export function puffs(g: THREE.Object3D, t: number, color: number, y: number, x = 0, z = 0, size = 0.12): void {
  for (let i = 0; i < 4; i++) {
    const f = (t + i / 4) % 1;
    part(g, new THREE.IcosahedronGeometry(size * (0.5 + f), 1), glow(color, 0.85 * (1 - f)), x + Math.sin(i * 2.1 + f * 3) * 0.07, y + f * 0.55, z + Math.cos(i * 2.1) * 0.05);
  }
}
/** Bubbles that swell on a surface. */
export function bubbles(g: THREE.Object3D, t: number, m: THREE.Material, y: number, r: number): void {
  for (let i = 0; i < 6; i++) {
    const f = (t + i / 6) % 1, a = i * 2.4;
    part(g, ball(0.075 * Math.sin(f * Math.PI) + 0.012, 6), m, Math.cos(a) * r * (0.3 + 0.12 * i), y + f * 0.05, Math.sin(a) * r * (0.3 + 0.12 * i));
  }
}


/** A group whose z axis points to the viewer and whose x axis points to the right on screen. */
export function facing(parent: THREE.Object3D, y = 0): THREE.Group {
  const g = new THREE.Group();
  g.rotation.y = Math.PI / 4;
  g.position.y = y;
  parent.add(g);
  return g;
}

export interface Stones { stone: THREE.Material; dark: THREE.Material; trim: THREE.Material; glow: THREE.Material }
/**
 * The foot of a tower. Its shape tells the level from afar: a low round slab, an eight-sided step with a trim, and
 * a wide square terrace with four glowing posts. Returns the height on which the tower stands.
 */
export function plinth(g: THREE.Object3D, level: 0 | 1 | 2, { stone, dark, trim, glow: light }: Stones): number {
  if (level === 0) {
    part(g, rough(drum(0.4, 0.45, 0.09, 9), 0.035), dark, 0, 0.045);
    part(g, rough(drum(0.31, 0.35, 0.07, 9), 0.02, 4), stone, 0, 0.12);
    return 0.155;
  }
  if (level === 1) {
    part(g, rough(drum(0.47, 0.51, 0.11, 8), 0.025), dark, 0, 0.055);
    part(g, drum(0.41, 0.45, 0.11, 8), stone, 0, 0.16);
    part(g, drum(0.42, 0.42, 0.03, 8), trim, 0, 0.22);
    return 0.235;
  }
  part(g, rough(new THREE.BoxGeometry(0.96, 0.11, 0.96, 4, 1, 4), 0.025), dark, 0, 0.055);
  part(g, new THREE.BoxGeometry(0.86, 0.03, 0.86), light, 0, 0.115);
  part(g, drum(0.44, 0.48, 0.16, 8), stone, 0, 0.19);
  part(g, drum(0.45, 0.45, 0.035, 8), trim, 0, 0.275);
  // Wide, cut stones: anything narrow and bright on a post looks like a candle.
  const cut = shiny((light as THREE.MeshBasicMaterial).color.getHex(), { flatShading: true, emissiveIntensity: 0.55 });
  for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    part(g, drum(0.07, 0.095, 0.24, 4), stone, x * 0.4, 0.23, z * 0.4);
    part(g, drum(0.095, 0.095, 0.03, 4), trim, x * 0.4, 0.355, z * 0.4);
    part(g, drum(0.045, 0.085, 0.06, 6), cut, x * 0.4, 0.4, z * 0.4);
  }
  return 0.295;
}

/** Fire whose tongues are bright at the foot and red at the tips. Better than `flames`, which other pictures use. */
export function blaze(g: THREE.Object3D, t: number, size: number, x: number, y: number, z: number, colors = [0xfff3b8, 0xffcf4a, 0xff8a14, 0xf4460e, 0xb81e06]): void {
  const fire = new THREE.Group(), m = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, side: THREE.DoubleSide });
  fire.position.set(x, y, z);
  g.add(fire);
  // tongues, height, distance from the middle, thickness, how far the colours are shifted to red, towards the camera
  for (const [n, high, far, wide, red, near] of [[7, 0.8, 0.3, 0.17, 0.3, 0], [5, 1.2, 0.13, 0.19, 0.12, 0.05], [6, 0.52, 0.24, 0.13, 0.02, 0.3], [3, 0.6, 0.09, 0.13, -0.18, 0.5]]) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TURN + high * 5, phase = i * 0.37 + high, h = size * high * (0.8 + 0.2 * wave(t, phase) + 0.1 * Math.sin((2 * t + phase * 1.7) * TURN)) * (i % 2 ? 0.78 : 1);
      const tongue = part(fire, surface(8, 9, (u, v) => {
        const r = size * wide * (Math.sin(Math.PI * Math.min(1, 0.22 + 0.78 * v)) ** 0.9 * (1 - 0.35 * v)), b = u * TURN, bend = size * 0.15 * v * v * Math.sin((v * 0.8 - t + phase) * TURN), inwards = 1 - 0.45 * v;
        return [Math.cos(a) * far * size * inwards + Math.cos(b) * r + bend, h * v, Math.sin(a) * far * size * inwards + Math.sin(b) * r - bend];
      }, colors, (_u, v) => 0.08 + red + v * 0.85), m);
      tongue.castShadow = false;
      forward(tongue, near * size);
    }
  }
}

/** A surface from a function of (u, v), both 0 to 1; `tint` mixes from the first to the last colour and may move with time. */
export function surface(
  nu: number, nv: number, at: (u: number, v: number) => [number, number, number], colors: number[], tint: (u: number, v: number) => number,
): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(1, 1, nu, nv), p = g.attributes.position, scale = colors.map((c) => new THREE.Color(c)), c = new THREE.Color();
  const color = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const u = (i % (nu + 1)) / nu, v = Math.floor(i / (nu + 1)) / nv, f = Math.max(0, Math.min(0.9999, tint(u, v))) * (scale.length - 1);
    p.setXYZ(i, ...at(u, v));
    c.copy(scale[Math.floor(f)]).lerp(scale[Math.min(scale.length - 1, Math.floor(f) + 1)], f % 1).toArray(color, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(color, 3));
  g.computeVertexNormals();
  return g;
}
/** For `surface`: takes its colours. `shine` lifts it towards a colour of its own. */
export const painted = (shine = 0, extra: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial =>
  new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.35, emissive: shine, emissiveIntensity: shine ? 1 : 0, ...extra });

/** Outline that is turned around the y axis: [radius, height] from bottom to top. */
export const lathe = (points: [number, number][], sides = 16): THREE.BufferGeometry =>
  new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), sides);

/** A pointed leaf that stands on its stem and bends by `out` towards +z. It has a ridge in the middle. */
export function leaf(h: number, w: number, out: number, tip = 0): THREE.BufferGeometry {
  return new THREE.BufferGeometry().copy(surface(4, 10, (u, v) => {
    const wide = w * Math.sin(Math.PI * Math.min(1, 0.12 + v * 0.88)) ** 0.8 * (1 - v * 0.25), x = (u - 0.5) * wide;
    return [x, h * v, out * Math.sin(v * Math.PI * 0.75) + tip * v ** 3 - Math.abs(u - 0.5) * wide * 0.5];
  }, [0xffffff, 0xffffff], () => 0));
}
/** Window or gate with a pointed arch, flat, standing on its lower edge and looking towards +z. */
export function lancet(w: number, h: number): THREE.BufferGeometry {
  const s = new THREE.Shape(), r = w / 2;
  s.moveTo(-r, 0); s.lineTo(r, 0); s.lineTo(r, h * 0.55);
  s.quadraticCurveTo(r, h * 0.82, 0, h);
  s.quadraticCurveTo(-r, h * 0.82, -r, h * 0.55);
  return new THREE.ShapeGeometry(s, 6);
}
/** A crystal: a column with six sides and a point that sits a little to one side. */
export function gem(h: number, w: number, sides = 6): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(1, 1, 1, sides, 3), p = g.attributes.position;
  const lines = [[0, w * 0.72], [h * 0.12, w], [h * 0.68, w * 0.86], [h, 0.001]];
  for (let i = 0; i < p.count; i++) {
    const [y, r] = lines[Math.round((p.getY(i) + 0.5) * 3)], tip = y === h ? w * 0.25 : 0;
    p.setXYZ(i, p.getX(i) * r + tip, y, p.getZ(i) * r);
  }
  return g;
}
/** Drops that fly up from (x, y, z) and fall outwards. */
export function drops(g: THREE.Object3D, t: number, m: THREE.Material, n: number, [x, y, z]: [number, number, number], up: number, out: number, size = 0.035): void {
  for (let i = 0; i < n; i++) {
    const f = (t + (i * 0.618) % 1) % 1, a = i * 2.4;
    part(g, ball(size * (1 - 0.5 * f), 5), m, x + Math.cos(a) * out * f, y + up * 4 * f * (1 - f) - 0.15 * f, z + Math.sin(a) * out * f);
  }
}
