// The two graphics styles. Both use the same models at the same places, so that the client can swap the pictures.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Set by bake.ts before the first picture. */
export const style = { dark: false };

/** Takes the cheerful colours out of a scenery. What shines by itself keeps its colour. */
export function gloom(scene: THREE.Object3D): void {
  if (!style.dark) return;
  const done = new Set<THREE.Material>(), hsl = { h: 0, s: 0, l: 0 };
  const grade = (c: THREE.Color) => {
    c.getHSL(hsl);
    const green = Math.max(0, 1 - Math.abs(hsl.h - 0.33) / 0.2);
    c.setHSL(hsl.h - 0.09 * green, hsl.s * (0.62 - 0.22 * green), hsl.l * (0.66 - 0.16 * green));
  };
  scene.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    for (const m of [o.material].flat()) {
      if (!(m instanceof THREE.MeshStandardMaterial) || m.userData.shines) continue;
      if (o instanceof THREE.InstancedMesh && o.instanceColor) {
        const c = new THREE.Color();
        for (let i = 0; i < o.count; i++) { o.getColorAt(i, c); grade(c); o.setColorAt(i, c); }
      } else if (!done.has(m)) grade(m.color);
      done.add(m);
    }
  });
}

type V3 = [number, number, number];
/** Bare branches that fork twice, to be put on a trunk. `limb` makes one bent, pointed piece. */
export function branches(limb: (points: V3[], bottom: number, top: number, sides: number) => THREE.BufferGeometry, seed: number): THREE.BufferGeometry {
  const all: THREE.BufferGeometry[] = [], wild = (n: number) => { const v = Math.sin(n * 12.9898 + seed * 78.233) * 43758.5; return v - Math.floor(v); };
  let n = 0;
  const grow = (from: THREE.Vector3, turn: number, up: number, long: number, thick: number, forks: number) => {
    const on = (f: number, bend: number) => from.clone().add(new THREE.Vector3(Math.cos(turn + bend) * f * long * (1 - up * 0.6), f * long * up, Math.sin(turn + bend) * f * long * (1 - up * 0.6)));
    const mid = on(0.5, 0.35 * (wild(++n) - 0.5)), end = on(1, 0.9 * (wild(++n) - 0.5));
    mid.y -= long * 0.09; // hangs, then claws upwards
    all.push(limb([from.toArray(), mid.toArray(), end.toArray()], thick, thick * 0.22, 5));
    if (forks) for (const side of [-1, 1]) grow(mid.clone().lerp(end, wild(++n) * 0.8), turn + side * (0.55 + wild(++n) * 0.5), up * (0.7 + wild(++n) * 0.6), long * 0.58, thick * 0.55, forks - 1);
  };
  for (let i = 0; i < 6; i++) grow(new THREE.Vector3(0.01, 0.85 + i * 0.12, 0), i * 2.4 + seed, 0.55 + 0.09 * i, 0.95 - i * 0.07, 0.085 - i * 0.006, 2);
  return mergeGeometries(all);
}
