// The magical forest behind the map: old trees, glowing mushrooms, ferns. Where they stand is in client/forest-plan.ts.
import * as THREE from 'three';
import { CIRCLE, circleAt, forest, type Plant } from '../../client/forest-plan.ts';
import type { GameMap } from '../../shared/map.ts';
import { Copies, flat, vary } from './copies.ts';
import { dice, rough } from './studio.ts';

type V3 = [number, number, number];

/** Shines by itself in its own colour. */
function lit(share: number): THREE.MeshStandardMaterial {
  const m = flat();
  m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * ${share.toFixed(2)};`); };
  m.customProgramCacheKey = () => `lit${share}`;
  return m;
}

/** A trunk along a bent line, thick at the bottom. */
function trunk(points: V3[], bottom: number, top: number, sides = 7): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), steps = 8, g = new THREE.TubeGeometry(curve, steps, 1, sides);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const f = Math.floor(i / (sides + 1)) / steps, c = curve.getPointAt(f), w = top + (bottom - top) * (1 - f) ** 1.8;
    p.setXYZ(i, c.x + (p.getX(i) - c.x) * w, c.y + (p.getY(i) - c.y) * w, c.z + (p.getZ(i) - c.z) * w);
  }
  g.computeVertexNormals();
  return g;
}

/** Fronds in a circle that bend down, each with leaves on both sides. */
function fern(): THREE.BufferGeometry {
  const at: number[] = [], fronds = 8, parts = 7;
  for (let k = 0; k < fronds; k++) {
    const a = (k / fronds) * Math.PI * 2 + (k % 2) * 0.25, long = 0.36 + (k % 3) * 0.05, dx = Math.cos(a), dz = Math.sin(a);
    const point = (f: number): V3 => [dx * long * f, 0.03 + 0.3 * Math.sin(f * 2.35), dz * long * f];
    for (let i = 1; i <= parts; i++) {
      const p = point(i / parts), back = point((i - 0.85) / parts), wide = 0.13 * Math.sin((i / (parts + 0.6)) * Math.PI) ** 0.7 + 0.015;
      for (const side of [-1, 1]) at.push(...back, ...p, p[0] + dx * 0.035 - dz * side * wide, p[1] - 0.025, p[2] + dz * 0.035 + dx * side * wide);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.computeVertexNormals();
  return g;
}

function cap(): THREE.BufferGeometry {
  return new THREE.LatheGeometry([[0, 0.34], [0.2, 0.31], [0.38, 0.19], [0.5, 0], [0.47, -0.05], [0.3, 0.02], [0.08, 0.05]].map(([x, y]) => new THREE.Vector2(x, y)).reverse(), 11);
}

export function plantForest(map: GameMap, scene: THREE.Scene): void {
  const r = dice(17), double = flat();
  double.side = THREE.DoubleSide;
  const crown = new Copies(rough(new THREE.ConeGeometry(0.5, 0.75, 9, 2), 0.09), flat());
  const leaves = new Copies(rough(new THREE.IcosahedronGeometry(0.5, 2), 0.1), flat());
  const wood = new Copies(new THREE.CylinderGeometry(0.06, 0.1, 0.5, 6).translate(0, 0.25, 0), flat());
  const bent = new Copies(rough(trunk([[0, -0.05, 0], [0.1, 0.45, 0.06], [-0.06, 0.95, -0.04], [0.04, 1.5, 0.02]], 0.3, 0.09), 0.05), flat());
  const slim = new Copies(trunk([[0, -0.02, 0], [0.05, 0.6, 0], [0, 1.2, 0.03], [0.03, 1.8, 0]], 0.075, 0.035, 6), flat());
  const root = new Copies(rough(new THREE.ConeGeometry(0.1, 0.55, 5).rotateX(Math.PI / 2 + 0.28).translate(0, 0.07, 0.3), 0.03), flat());
  const strand = new Copies(new THREE.ConeGeometry(0.04, 1, 4).rotateX(Math.PI).translate(0, -0.5, 0), flat());
  const fronds = new Copies(fern(), double);
  const caps = new Copies(rough(cap(), 0.025), lit(0.22)), stem = new Copies(trunk([[0, 0, 0], [0.04, 0.3, 0], [0, 0.62, 0.02]], 0.13, 0.075), lit(0.12));
  const spark = new Copies(new THREE.IcosahedronGeometry(0.5, 1), new THREE.MeshBasicMaterial({ toneMapped: false }), false);
  const petal = new Copies(new THREE.ConeGeometry(0.05, 0.1, 5), lit(0.75)), blade = new Copies(new THREE.ConeGeometry(0.02, 1, 3).translate(0, 0.5, 0), flat());
  const rock = new Copies(rough(new THREE.DodecahedronGeometry(0.3), 0.13), flat()), slab = new Copies(rough(new THREE.BoxGeometry(0.36, 1, 0.2, 2, 4, 2).translate(0, 0.45, 0), 0.07), flat());
  const beam = new Copies(rough(new THREE.CylinderGeometry(0.15, 0.17, 1.1, 8, 3).rotateZ(Math.PI / 2), 0.04), flat()), dark = new Copies(new THREE.SphereGeometry(0.5, 10, 8), new THREE.MeshBasicMaterial(), false);
  const halo = new Copies(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), glowOnGround(), false);
  /** Obelisks: a foot, a shaft that gets thinner, and a pointed top. */
  const plinth = new Copies(rough(new THREE.BoxGeometry(0.46, 0.14, 0.46, 2, 1, 2), 0.02), flat()), square = (top: number, bottom: number) => new THREE.CylinderGeometry(top * Math.SQRT2, bottom * Math.SQRT2, 1, 4, 5).rotateY(Math.PI / 4).translate(0, 0.5, 0);
  const shaft = new Copies(rough(square(0.11, 0.165), 0.008), flat()), point = new Copies(new THREE.ConeGeometry(0.11 * Math.SQRT2, 0.2, 4).rotateY(Math.PI / 4).translate(0, 0.1, 0), flat());
  const outline = (corners: number, turn: number) => new Copies(new THREE.TorusGeometry(0.08, 0.012, 4, corners).rotateZ(turn), new THREE.MeshBasicMaterial({ toneMapped: false, side: THREE.DoubleSide }));
  const triangle = outline(3, Math.PI / 2), diamond = outline(4, 0), ring = outline(20, 0);
  const all = [plinth, shaft, point, triangle, diamond, ring, crown, leaves, wood, bent, slim, root, strand, fronds, caps, stem, spark, petal, blade, rock, slab, beam, dark, halo];

  const BROWN = 0x6b4730, OLD = 0x5a4452, MOSS = 0x5f9a3a, white = new THREE.Color(0xf4fbff);
  const around = (x: number, z: number, turn: number, far: number): [number, number] => [x + Math.cos(turn) * far, z + Math.sin(turn) * far];
  const mushroom = (x: number, z: number, s: number, color: number, turn: number, spots: number) => {
    const c = vary(color, 0.08, r);
    stem.add(x, 0, z, [s, s, s], turn, new THREE.Color(0xe8dcd0));
    caps.add(x, 0.6 * s, z, [s, s * 1.05, s], turn, c, 0.1);
    for (let i = 0; i < spots; i++) {
      const [px, pz] = around(x, z, turn + (i / spots) * 6.28 * 1.6, (0.16 + (i % 3) * 0.1) * s), high = 0.95 - ((i % 3) * 0.1 + 0.02) - (i % 3 === 2 ? 0.07 : 0);
      spark.add(px, high * s, pz, [0.09 * s, 0.05 * s, 0.09 * s], 0, c.clone().lerp(white, 0.75));
    }
    halo.add(x, 0.035, z, [2.4 * s, 1, 2.4 * s], 0, c.clone().multiplyScalar(s > 0.6 ? 0.3 : 0.16));
  };
  const blob = (x: number, y: number, z: number, w: number, high: number, color: THREE.Color) => leaves.add(x, y, z, [w, high, w], r() * 6, color);

  const draw: Record<Plant['kind'], (p: Plant) => void> = {
    pine({ x, y, size: s, turn, color }) {
      const c = vary(color, 0.08, r);
      wood.add(x, -0.03, y, [s, s, s], 0, new THREE.Color(BROWN));
      for (let i = 0; i < 4; i++) crown.add(x, s * (0.62 + i * 0.33), y, [s * (1.05 - i * 0.22), s * 0.85, s * (1.05 - i * 0.22)], turn + i, c.clone().offsetHSL(0, 0, i * 0.028));
    },
    ancient({ x, y, size, turn, color }) {
      const s = size * 1.15, bark = vary(OLD, 0.05, r);
      bent.add(x, 0, y, [s, s, s], turn, bark);
      for (let i = 0; i < 5; i++) root.add(x, 0, y, [s, s, s], turn + i * 1.26, bark);
      const c = vary(color, 0.07, r);
      for (let i = 0; i < 8; i++) {
        const [px, pz] = around(x, y, turn + i * 0.785, (0.5 + (i % 2) * 0.12) * s);
        blob(px, (1.36 + (i % 3) * 0.13) * s, pz, 0.72 * s, 0.5 * s, c.clone().offsetHSL(0, 0, (i % 3) * 0.02 - 0.03));
      }
      for (let i = 0; i < 4; i++) {
        const [px, pz] = around(x, y, turn + i * 1.57 + 0.4, 0.27 * s);
        blob(px, (1.72 + (i % 2) * 0.13) * s, pz, 0.7 * s, 0.5 * s, c.clone().offsetHSL(0.01, 0, 0.02 + i * 0.012));
      }
    },
    birch({ x, y, size, turn, color }) {
      const s = size * 1.1;
      slim.add(x, 0, y, [s, s, s], turn, new THREE.Color(0xe6e4da));
      for (let i = 1; i < 6; i++) dark.add(x + 0.035 * s, i * 0.21 * s, y + 0.03 * s, [0.1 * s, 0.025 * s, 0.1 * s], 0, new THREE.Color(0x3a3634));
      const c = vary(color, 0.1, r);
      for (let i = 0; i < 6; i++) {
        const [px, pz] = around(x, y, turn + i * 2.4, (0.3 - i * 0.04) * s);
        blob(px, (0.9 + i * 0.2) * s, pz, (0.86 - i * 0.09) * s, 0.5 * s, c.clone().offsetHSL(0, 0, i * 0.015));
      }
    },
    willow({ x, y, size, turn, color }) {
      const s = size * 1.1, c = vary(color, 0.06, r);
      bent.add(x, 0, y, [s * 0.75, s * 0.95, s * 0.75], turn, vary(BROWN, 0.05, r));
      blob(x, 1.45 * s, y, 1.45 * s, 0.75 * s, c);
      for (let i = 0; i < 22; i++) {
        const [px, pz] = around(x, y, turn + i * 2.4, (0.4 + (i % 3) * 0.12) * s), long = (0.6 + r() * 0.5) * s;
        strand.add(px, 1.38 * s, pz, [1.5 * s, long, 1.5 * s], 0, c.clone().offsetHSL(0, 0, (i % 4) * 0.02));
        if (i % 3 === 0) spark.add(px, 1.38 * s - long, pz, [0.05, 0.05, 0.05], 0, new THREE.Color(0xc8fff0));
      }
    },
    toadstool({ x, y, size, turn, color }) { mushroom(x, y, size * 1.25, color, turn, 9);
      const [px, pz] = around(x, y, turn, 0.5 * size); mushroom(px, pz, size * 0.55, color, turn + 2, 5); },
    mushrooms({ x, y, size, turn, color }) {
      for (let i = 0; i < 4; i++) { const [px, pz] = around(x, y, turn + i * 1.9, 0.06 + i * 0.08); mushroom(px, pz, size * (0.46 - i * 0.07), color, turn + i, i < 2 ? 5 : 3); }
    },
    hollow({ x, y, size: s, turn }) {
      const bark = vary(OLD, 0.04, r);
      bent.add(x, 0, y, [s * 1.35, s * 0.95, s * 1.35], turn, bark);
      for (let i = 0; i < 6; i++) root.add(x, 0, y, [s * 1.3, s * 1.2, s * 1.3], turn + i * 1.05, bark);
      dark.add(x + 0.17 * s, 0.62 * s, y + 0.17 * s, [0.24 * s, 0.34 * s, 0.24 * s], 0.78, new THREE.Color(0x120c14)); // the hole looks at the camera
      for (const [a, high] of [[0.4, 0.95], [2.9, 1.15], [4.4, 1.25]]) wood.put(new THREE.Matrix4().compose(new THREE.Vector3(x, high * s, y), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, a, -1.1)), new THREE.Vector3(0.6 * s, 1.3 * s, 0.6 * s)), bark);
      for (let i = 0; i < 4; i++) { const [px, pz] = around(x, y, i * 1.7, 0.22 * s); blob(px, (0.08 + i * 0.32) * s, pz, 0.24 * s, 0.14 * s, vary(MOSS, 0.08, r)); }
    },
    fern({ x, y, size, turn }) { fronds.add(x, 0, y, [size * 1.25, size * 1.25, size * 1.25], turn, vary([0x55b04a, 0x3f9f58, 0x86c04a][Math.floor(r() * 3)], 0.1, r)); },
    bells({ x, y, size, turn, color }) {
      const c = vary(color, 0.05, r);
      for (let i = 0; i < 6; i++) {
        const [px, pz] = around(x, y, turn + i * 2.4, 0.07 + i * 0.035), high = (0.22 + r() * 0.2) * size;
        blade.add(px, 0, pz, [1, high, 1], 0, new THREE.Color(0x4f9a4a), (r() - 0.5) * 0.3);
        petal.add(px, high, pz, [size, size, size], r() * 6, c);
        spark.add(px, high - 0.05 * size, pz, [0.035, 0.035, 0.035], 0, white);
      }
      halo.add(x, 0.03, y, [1.1 * size, 1, 1.1 * size], 0, c.clone().multiplyScalar(0.16));
    },
    bush({ x, y, size, color }) {
      const flowers = new THREE.Color(0xfff0f8);
      for (let i = 0; i < 4; i++) blob(x + (r() - 0.5) * 0.45 * size, (0.16 + i * 0.07) * size, y + (r() - 0.5) * 0.45 * size, 0.55 * size, 0.45 * size, vary(color, 0.07, r));
      for (let i = 0; i < 5; i++) spark.add(x + (0.1 + r() * 0.2) * size, (0.2 + r() * 0.25) * size, y + (0.1 + r() * 0.2) * size, [0.05, 0.05, 0.05], 0, flowers);
    },
    rock({ x, y, size, turn }) {
      rock.add(x, 0.06, y, [size, size * 0.8, size], turn, vary(0x8f97a6, 0.08, r));
      blob(x - 0.03, 0.24 * size, y - 0.03, 0.42 * size, 0.16 * size, vary(MOSS, 0.08, r));
    },
    log({ x, y, size, turn }) {
      beam.add(x, 0.13, y, [size, size, size], turn, vary(BROWN, 0.05, r));
      for (let i = 0; i < 4; i++) { const [px, pz] = around(x, y, -turn, (i - 1.5) * 0.26 * size); blob(px, 0.26 * size, pz, 0.3 * size, 0.12 * size, vary(MOSS, 0.08, r)); }
      const [px, pz] = around(x, y, -turn, 0.3 * size);
      caps.add(px, 0.38 * size, pz, [0.24, 0.24, 0.24], 0, new THREE.Color(0xff8a5a));
    },
    rune({ x, y, size, turn, color }) {
      const c = vary(color, 0.04, r), t = 0.78 + (turn - 3.14) * 0.08; // its face looks at the camera
      slab.add(x, 0, y, [size, size * 0.85, size], t, vary(0x7f8798, 0.05, r), 0.05);
      const face = (across: number, high: number, w: number, h: number) => spark.add(x + (Math.cos(t) * across + Math.sin(t) * 0.12) * size, high * size, y + (-Math.sin(t) * across + Math.cos(t) * 0.12) * size, [w, h, 0.06], t, c.clone().lerp(white, 0.35));
      const signs = [[[0, 0.6, 0.05, 0.3], [0.06, 0.68, 0.14, 0.045], [-0.05, 0.52, 0.13, 0.045]], [[-0.05, 0.6, 0.045, 0.3], [0.03, 0.72, 0.13, 0.045], [0.06, 0.63, 0.045, 0.14]], [[0, 0.55, 0.045, 0.36], [0, 0.72, 0.2, 0.045], [0, 0.5, 0.12, 0.045]]];
      for (const [a, h, w, tall] of [...signs[Math.floor(r() * 3)], [0, 0.3, 0.06, 0.06]]) face(a, h, w * size, tall * size);
      blob(x, 0.05, y, 0.4 * size, 0.2 * size, vary(MOSS, 0.08, r));
      halo.add(x, 0.035, y, [1.5 * size, 1, 1.5 * size], 0, c.clone().multiplyScalar(0.25));
    },
    obelisk({ x, y, size, turn, color }) {
      const lean = size < 0.7 ? 0.12 : 0.05 * Math.sin(turn * 2.7), t = 0.12 * Math.sin(turn * 5.1), high = 1.75 * size, stone = vary(0x5d6478, 0.05, r), c = new THREE.Color(color);
      const place = new THREE.Matrix4().compose(new THREE.Vector3(x, 0, y), new THREE.Quaternion().setFromEuler(new THREE.Euler(lean, t, lean * 0.7)), new THREE.Vector3(1, 1, 1));
      const put = (what: Copies, at: V3, scale: V3, tint: THREE.Color, turned = 0) => what.put(place.clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, turned, 0)), new THREE.Vector3(...scale))), tint);
      put(plinth, [0, 0.05, 0], [1, 1, 1], vary(0x747b8e, 0.05, r));
      put(shaft, [0, 0.1, 0], [1, high, 1], stone);
      // The smallest one is broken
      if (size > 0.7) put(point, [0, 0.1 + high, 0], [1, 1, 1], stone.clone().multiplyScalar(1.15));
      // The signs of the six elements on the two sides that one sees
      const light = c.clone().lerp(white, 0.3);
      for (let i = 0; i < Math.floor(high / 0.31) - 1; i++) {
        const h = 0.36 + i * 0.3, half = 0.172 - 0.055 * ((h - 0.1) / high);
        for (const front of [0, 1]) {
          const sign = (turn * 5 + i * 2 + front) % 6, side = front * (Math.PI / 2);
          const on = (what: Copies, up: number, scale: V3) => put(what, front ? [half, h + up, 0] : [0, h + up, half], scale, light, side);
          if (sign < 4) on(triangle, 0, [1, sign % 2 ? -1 : 1, 1]); // fire, water, air, earth
          if (sign === 2 || sign === 3) on(spark, sign === 2 ? 0.012 : -0.012, [0.17, 0.02, 0.022]);
          if (sign > 3) { on(sign === 4 ? ring : diamond, 0, [1, 1, 1]); on(spark, 0, [0.035, 0.035, 0.022]); } // light, dark
        }
      }
      blob(x - 0.08, 0.1, y + 0.12, 0.26, 0.1, vary(MOSS, 0.08, r));
      halo.add(x, 0.04, y, [1.3, 1, 1.3], 0, c.clone().multiplyScalar(0.28));
    },
  };
  for (const p of forest(map)) draw[p.kind](p);
  const middle = circleAt(map);
  scene.add(altar(middle.x, middle.y));
  for (const c of all) if (c.size) scene.add(c.mesh());
}

/** The round floor in the circle of obelisks: flagstones, and a star with seven points that shines. */
function altar(x: number, z: number): THREE.Object3D {
  const g = new THREE.Group(), r = dice(8), stones = new Copies(rough(new THREE.CylinderGeometry(0.17, 0.19, 0.07, 6), 0.02), flat()), light = new THREE.MeshBasicMaterial({ color: CIRCLE.color, toneMapped: false });
  for (const [far, count] of [[0, 1], [0.3, 6], [0.6, 12], [0.88, 17]]) for (let i = 0; i < count; i++) stones.add(Math.cos((i / count) * 6.283 + far) * far, 0.02, Math.sin((i / count) * 6.283 + far) * far, [0.92 + r() * 0.15, 1, 0.92 + r() * 0.15], r() * 6, vary(0x7a8194, 0.1, r));
  g.add(stones.mesh());
  for (const far of [0.5, 0.74]) { const m = new THREE.Mesh(new THREE.TorusGeometry(far, 0.014, 4, 48).rotateX(Math.PI / 2), light); m.position.y = 0.075; g.add(m); }
  for (let i = 0; i < 7; i++) {
    const at = (k: number) => new THREE.Vector3(Math.cos((k * 3 * 6.283) / 7) * 0.5, 0.075, Math.sin((k * 3 * 6.283) / 7) * 0.5), a = at(i), b = at(i + 1);
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.012, a.distanceTo(b)), light);
    m.position.copy(a).add(b).multiplyScalar(0.5);
    m.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
    g.add(m);
  }
  const lamp = new THREE.PointLight(CIRCLE.color, 2.6, 3.2, 1.4);
  lamp.position.y = 0.6;
  g.add(lamp);
  g.position.set(x, 0, z);
  return g;
}

/** Soft light around things that glow. */
function glowOnGround(): THREE.Material {
  const n = 64, data = new Uint8Array(n * n * 4);
  for (let i = 0; i < n * n; i++) {
    const far = Math.hypot((i % n) - n / 2 + 0.5, Math.floor(i / n) - n / 2 + 0.5) / (n / 2);
    data.fill(Math.round(255 * Math.max(0, 1 - far) ** 2), i * 4, i * 4 + 3);
    data[i * 4 + 3] = 255;
  }
  const map = new THREE.DataTexture(data, n, n);
  map.needsUpdate = true;
  map.magFilter = map.minFilter = THREE.LinearFilter;
  return new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
}
