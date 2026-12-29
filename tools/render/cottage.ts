// The wizard's crooked house between the trees. It looks towards +x, where the track is.
import * as THREE from 'three';
import { COTTAGE } from '../../client/sheets.ts';
import { ball, drum, glow, matte, part, TURN } from './parts.ts';
import { Copies, flat, vary } from './copies.ts';
import { dice, rough } from './studio.ts';

const PLASTER = matte(0xe6cf9f), BEAM = matte(0x5f3a22), ROOF = matte(0x6d45b8), ROOF_DARK = matte(0x533292), STONE = matte(0x8d93a6), LIGHT = glow(0xffd466), GOLD = matte(0xf0b740, { metalness: 0.4, roughness: 0.35 });

/** The hollow sides of the roof, from the ridge down: like an old hat. */
const slope = (half: number, high: number, side: 1 | -1): THREE.QuadraticBezierCurve =>
  new THREE.QuadraticBezierCurve(new THREE.Vector2(0.06, high), new THREE.Vector2(side * half * (side > 0 ? 0.42 : 0.36), high * (side > 0 ? 0.26 : 0.3)), new THREE.Vector2(side * half, 0));
/** `half` is half its width and `deep` its length along x. */
function roof(half: number, high: number, deep: number): THREE.BufferGeometry {
  const s = new THREE.Shape(), [left, right] = [slope(half, high, -1), slope(half, high, 1)];
  s.moveTo(-half, 0).quadraticCurveTo(left.v1.x, left.v1.y, 0.06, high).quadraticCurveTo(right.v1.x, right.v1.y, half, 0).quadraticCurveTo(0, 0.13, -half, 0);
  return new THREE.ExtrudeGeometry(s, { depth: deep, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 1, steps: 5, curveSegments: 7 }).translate(0, 0, -deep / 2).rotateY(TURN / 4);
}
const TILE = 0.185, TURRET = [-0.3, 0, -1.02] as const;
/** One beaver tail tile, and a dark rim below it, so that its round end can be seen from far away. */
function tileCopies() {
  const R = TILE / 2 - 0.006, s = new THREE.Shape();
  s.moveTo(R, 0.17).lineTo(R, -0.015).absarc(0, -0.015, R, 0, -Math.PI, true).lineTo(-R, 0.17);
  const one = new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: false, curveSegments: 12 });
  const all = new Copies(one, flat()), edges = new Copies(one, flat(), false);
  return {
    put(at: THREE.Matrix4, r: () => number): void {
      const c = vary(r() < 0.16 ? 0x8a5fd6 : r() < 0.3 ? 0x573596 : 0x6d45b8, 0.09, r);
      if (r() < 0.05) c.set(0x5f8a4a); // moss
      all.put(at.clone(), c);
      edges.put(at.clone().multiply(new THREE.Matrix4().makeTranslation(0, -0.016, -0.012)), new THREE.Color(0x2c1658));
    },
    meshes: () => [all.mesh(), edges.mesh()],
  };
}
/** Beaver tail tiles: flat, with a round end, in rows that overlap by half a tile, each a little different, and a ridge of half pipes. */
function tiles(half: number, high: number, deep: number): THREE.Object3D {
  const g = new THREE.Group(), r = dice(5), wide = TILE, all = tileCopies();
  const x = new THREE.Vector3(), up = new THREE.Vector3(), out = new THREE.Vector3(), at = new THREE.Matrix4();
  for (const side of [-1, 1] as const) {
    const curve = slope(half, high, side), rows = Math.round(curve.getLength() / 0.15);
    for (let row = 0; row < rows; row++) {
      const f = (row + 0.45) / rows, p = curve.getPointAt(f), t = curve.getTangentAt(f), count = Math.floor(deep / wide);
      // The roof runs along x, and its left side looks to +z.
      up.set(0, -t.y, t.x);
      x.set(-side, 0, 0);
      out.crossVectors(x, up);
      if (out.y < 0) { x.negate(); out.negate(); }
      for (let i = 0; i <= count; i++) {
        const along = (i - count / 2 + (row % 2) / 2 - 0.25) * wide;
        at.makeBasis(x, up, out).setPosition(along + (r() - 0.5) * 0.012, p.y + out.y * 0.035 + (r() - 0.5) * 0.01, -p.x + out.z * 0.035);
        at.multiply(new THREE.Matrix4().makeRotationX(-0.2).multiply(new THREE.Matrix4().makeRotationZ((r() - 0.5) * 0.05)));
        all.put(at, r);
      }
    }
  }
  g.add(...all.meshes());
  for (let i = 0; i < 9; i++) part(g, new THREE.CylinderGeometry(0.075, 0.085, 0.19, 8).rotateZ(TURN / 4), i % 2 ? ROOF_DARK : ROOF, (i - 4) * (deep / 8.6), high + 0.05, -0.06).rotation.z = i % 2 ? 0.05 : -0.05;
  return g;
}
/** The wizard's tower behind the house: a stone shaft, a room with lit windows that looks over the roof, and a tall bent hat of tiles. */
function turret(): THREE.Object3D {
  const g = new THREE.Group(), r = dice(9), room = 2.6, eaves = 3.34;
  part(g, rough(new THREE.CylinderGeometry(0.31, 0.4, room, 11, 7), 0.045), STONE, 0, room / 2);
  // Single stones that stick out
  const stones = new Copies(rough(new THREE.BoxGeometry(0.17, 0.1, 0.06), 0.02), flat());
  for (let i = 0; i < 34; i++) {
    const h = 0.25 + r() * (room - 0.5), a = r() * TURN, far = 0.395 - 0.09 * (h / room);
    stones.add(Math.sin(a) * far, h, Math.cos(a) * far, [0.8 + r() * 0.5, 1, 1], a, vary(0x9a93a8, 0.14, r));
  }
  g.add(stones.mesh());
  part(g, rough(new THREE.CylinderGeometry(0.47, 0.31, 0.2, 11), 0.015), BEAM, 0, room - 0.06);
  part(g, rough(new THREE.CylinderGeometry(0.44, 0.44, eaves - room, 11), 0.012), PLASTER, 0, (room + eaves) / 2);
  for (const h of [room + 0.06, eaves - 0.04]) part(g, new THREE.CylinderGeometry(0.47, 0.47, 0.07, 11), BEAM, 0, h);
  // Windows to the front, the left and the right, with posts between them
  for (const a of [0, TURN / 8, TURN / 4]) {
    const w = new THREE.Group(), arch = (half: number, high: number) => { const s = new THREE.Shape(); s.moveTo(-half, 0).lineTo(-half, high).absarc(0, high, half, TURN / 2, 0, true).lineTo(half, 0); return s; };
    if (a === TURN / 8) {
      part(w, new THREE.ExtrudeGeometry(arch(0.15, 0.22), { depth: 0.04, bevelEnabled: false }), BEAM, 0, room + 0.12, 0.42);
      part(w, new THREE.ExtrudeGeometry(arch(0.115, 0.2), { depth: 0.05, bevelEnabled: false }), LIGHT, 0, room + 0.15, 0.42);
      part(w, new THREE.BoxGeometry(0.025, 0.32, 0.02), BEAM, 0, room + 0.3, 0.475);
      part(w, new THREE.BoxGeometry(0.23, 0.025, 0.02), BEAM, 0, room + 0.3, 0.475);
    } else part(w, new THREE.BoxGeometry(0.07, eaves - room, 0.07), BEAM, 0, (room + eaves) / 2, 0.43);
    w.rotation.y = a;
    g.add(w);
  }
  // The hat: its middle line bends more and more towards the top
  const high = 1.5, middle = (f: number) => new THREE.Vector3(0.36 * f ** 3, eaves - 0.06 + high * f, -0.36 * f ** 3), wide = (f: number) => 0.045 + 0.62 * (1 - f) ** 1.45;
  const hat = new THREE.CylinderGeometry(1, 1, 1, 14, 14).translate(0, 0.5, 0), p = hat.attributes.position;
  for (let i = 0; i < p.count; i++) { const f = p.getY(i), m = middle(f), k = wide(f) - 0.02; p.setXYZ(i, m.x + p.getX(i) * k, m.y, m.z + p.getZ(i) * k); }
  hat.computeVertexNormals();
  part(g, hat, ROOF_DARK);
  const cover = tileCopies(), rows = 11, x = new THREE.Vector3(), up = new THREE.Vector3(), out = new THREE.Vector3();
  for (let row = 0; row < rows; row++) {
    const f = 0.035 + (row / rows) * 0.88, count = Math.max(5, Math.round((TURN * wide(f)) / TILE)), size = (TURN * wide(f)) / count / TILE;
    for (let i = 0; i < count; i++) {
      const a = ((i + (row % 2) / 2) / count) * TURN, on = (k: number) => middle(k).add(new THREE.Vector3(Math.sin(a) * wide(k), 0, Math.cos(a) * wide(k)));
      const at = on(f);
      up.copy(on(f + 0.03)).sub(at).normalize();
      x.set(Math.cos(a), 0, -Math.sin(a));
      out.crossVectors(x, up).normalize();
      x.crossVectors(up, out);
      const m = new THREE.Matrix4().makeBasis(x, up, out).setPosition(at.addScaledVector(out, 0.03));
      cover.put(m.multiply(new THREE.Matrix4().makeRotationX(-0.2)).multiply(new THREE.Matrix4().makeRotationZ((r() - 0.5) * 0.06)).multiply(new THREE.Matrix4().makeScale(size * 1.04, Math.min(1, size + 0.15), 1)), r);
    }
  }
  g.add(...cover.meshes());
  part(g, new THREE.TorusGeometry(wide(0.2) + 0.05, 0.03, 6, 24).rotateX(TURN / 4), GOLD, middle(0.2).x, middle(0.2).y, middle(0.2).z);
  const top = middle(1);
  part(g, new THREE.OctahedronGeometry(0.11), glow(0xffe88a), top.x + 0.05, top.y + 0.08, top.z - 0.05);
  const lamp = new THREE.PointLight(0xffb860, 1.5, 1.6, 1.4);
  lamp.position.set(0.62, room + 0.25, 0.62);
  g.add(lamp);
  g.position.set(...TURRET);
  return g;
}
/** The wall below the roof, with an oval window. It looks to +x. */
function gable(g: THREE.Object3D, half: number, high: number, x: number, [wx, wh, wz]: readonly number[]): void {
  const s = new THREE.Shape(), k = 0.8, [left, right] = [slope(half * k, high * k, -1), slope(half * k, high * k, 1)];
  s.moveTo(-half * k, 0.03).quadraticCurveTo(left.v1.x, left.v1.y, 0.05, high * k).quadraticCurveTo(right.v1.x, right.v1.y, half * k, 0.03);
  part(g, new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: false, curveSegments: 7 }).rotateY(TURN / 4), PLASTER, x, 1.04, 0);
  // Boards along the edge of the roof
  for (const side of [-1, 1] as const) {
    const line = slope(half * 0.97, high * 0.97, side), curve = new THREE.CatmullRomCurve3(line.getSpacedPoints(8).map((p) => new THREE.Vector3(x + 0.03, 1.0 + p.y, -p.x)));
    part(g, rough(new THREE.TubeGeometry(curve, 12, 0.05, 5), 0.008), BEAM);
  }
  const oval = (r: number, m: THREE.Material, out: number) => part(g, new THREE.CylinderGeometry(r, r, 0.03, 24).rotateZ(TURN / 4).scale(1, 1.42, 1), m, wx + out, wh, wz);
  oval(0.16, LIGHT, 0);
  part(g, new THREE.TorusGeometry(0.168, 0.032, 7, 26).rotateY(TURN / 4).scale(1, 1.42, 1), BEAM, wx + 0.02, wh, wz);
  part(g, new THREE.BoxGeometry(0.045, 0.44, 0.026), BEAM, wx + 0.02, wh, wz);
  part(g, new THREE.BoxGeometry(0.045, 0.026, 0.31), BEAM, wx + 0.02, wh, wz);
}
function window(g: THREE.Object3D, [x, h, z]: readonly number[], w: number, tall: number, side: boolean): void {
  const pane = part(g, new THREE.BoxGeometry(0.05, tall, w), LIGHT, x, h, z), frame = new THREE.Group();
  for (const e of [-1, 1]) {
    part(frame, new THREE.BoxGeometry(0.1, tall + 0.1, 0.055), BEAM, 0, 0, (e * (w + 0.04)) / 2);
    part(frame, new THREE.BoxGeometry(0.1, 0.055, w + 0.12), BEAM, 0, (e * (tall + 0.04)) / 2, 0);
  }
  part(frame, new THREE.BoxGeometry(0.075, tall, 0.03), BEAM);
  part(frame, new THREE.BoxGeometry(0.075, 0.03, w), BEAM);
  frame.position.copy(pane.position);
  if (side) pane.rotation.y = frame.rotation.y = -TURN / 4;
  g.add(frame);
}

/** The front yard, from the door to the fence next to the track. */
function yard(): THREE.Object3D {
  const g = new THREE.Group(), WOOD = matte(0x8a6242), OLD = matte(0x74503a), SOIL = matte(0x4d3626), LEAF = matte(0x4f9a46), FRONT = 2.42, SIDE = 1.62, GATE = [0.14, 0.78];
  const wobble = (i: number) => Math.sin(i * 12.9) * 0.5;
  // A crooked fence with an open gate
  const fence = (from: [number, number], to: [number, number], seed: number) => {
    const long = Math.hypot(to[0] - from[0], to[1] - from[1]), n = Math.max(1, Math.round(long / 0.17)), turn = Math.atan2(to[0] - from[0], to[1] - from[1]);
    for (let i = 0; i <= n; i++) {
      const f = i / n, h = 0.34 + 0.07 * wobble(i + seed), picket = part(g, rough(new THREE.BoxGeometry(0.045, h, 0.09), 0.012, i + seed), i % 3 ? WOOD : OLD, from[0] + (to[0] - from[0]) * f, h / 2, from[1] + (to[1] - from[1]) * f);
      picket.rotation.set(0.14 * wobble(i * 3 + seed), turn, 0.1 * wobble(i * 5 + seed));
      part(picket, new THREE.ConeGeometry(0.052, 0.08, 4).rotateY(TURN / 8), i % 3 ? WOOD : OLD, 0, h / 2 + 0.035, 0);
    }
    for (const h of [0.12, 0.25]) part(g, new THREE.BoxGeometry(0.03, 0.04, long), OLD, (from[0] + to[0]) / 2 - 0.03, h, (from[1] + to[1]) / 2).rotation.set(0.02, turn, 0);
  };
  fence([FRONT, -SIDE], [FRONT, GATE[0]], 1);
  fence([FRONT, GATE[1]], [FRONT, SIDE], 20);
  fence([0.55, -SIDE], [FRONT, -SIDE], 40);
  fence([0.75, SIDE], [FRONT, SIDE], 60);
  for (const z of GATE) {
    part(g, rough(new THREE.BoxGeometry(0.11, 0.62, 0.11), 0.02, z), OLD, FRONT, 0.31, z);
    part(g, new THREE.ConeGeometry(0.1, 0.1, 4).rotateY(TURN / 8), ROOF, FRONT, 0.67, z);
    part(g, ball(0.05, 7), glow(0xffd070), FRONT, 0.76, z);
  }
  const wing = part(g, rough(new THREE.BoxGeometry(0.56, 0.3, 0.05, 4, 1, 1), 0.02), WOOD, FRONT - 0.29, 0.21, GATE[1] + 0.03);
  wing.rotation.y = -0.2;
  // Stones that lead to the gate
  for (const [x, z, s] of [[1.04, 0.36, 1], [1.27, 0.24, 0.9], [1.5, 0.3, 1.05], [1.74, 0.44, 0.9], [1.98, 0.5, 1], [2.22, 0.45, 0.95], [2.46, 0.47, 0.9]]) part(g, rough(new THREE.CylinderGeometry(0.125 * s, 0.14 * s, 0.06, 8), 0.025, x), STONE, x, 0.01, z);
  // Pumpkins and cabbages in rows
  for (let row = 0; row < 3; row++) {
    const x = 1.12 + row * 0.4;
    part(g, rough(new THREE.BoxGeometry(0.24, 0.09, 1.24, 2, 1, 8), 0.03, row), SOIL, x, 0.03, -0.86);
    for (let i = 0; i < 4; i++) {
      const z = -1.32 + i * 0.31, s = 0.8 + 0.35 * wobble(row * 7 + i);
      if (row === 1) {
        for (let k = 0; k < 5; k++) part(g, ball(0.075 * s, 6).scale(1, 0.75, 0.5), k % 2 ? LEAF : matte(0x7cc45a), x + Math.cos(k * 1.26) * 0.055, 0.1, z + Math.sin(k * 1.26) * 0.055).rotation.y = -k * 1.26 + TURN / 4;
        part(g, ball(0.06 * s, 6), matte(0xa6dc78), x, 0.12, z);
      } else {
        for (let k = 0; k < 5; k++) part(g, ball(0.075 * s, 6).scale(0.8, 0.95, 0.8), matte(row ? 0x9a5fd0 : 0xf08a28), x + Math.cos(k * 1.26) * 0.045 * s, 0.11, z + Math.sin(k * 1.26) * 0.045 * s);
        part(g, new THREE.CylinderGeometry(0.012, 0.02, 0.07, 5), LEAF, x, 0.2, z).rotation.z = 0.4;
        part(g, ball(0.07, 5).scale(1, 0.2, 0.7), LEAF, x + 0.1, 0.09, z + 0.09).rotation.y = i;
      }
    }
  }
  // Flowers along the fence, some of them glow
  for (let i = 0; i < 13; i++) {
    const front = i < 6, x = front ? FRONT - 0.16 : 1.15 + (i - 6) * 0.19, z = front ? (i < 2 ? 0.98 + i * 0.2 : 1.36 - (i - 4) * 0.06) : SIDE - 0.15, h = 0.15 + 0.06 * wobble(i);
    part(g, new THREE.CylinderGeometry(0.01, 0.014, h, 4), LEAF, x + 0.05 * wobble(i * 3), h / 2, z + 0.05 * wobble(i * 7));
    part(g, new THREE.IcosahedronGeometry(0.05, 0), i % 3 ? matte([0xff8fc0, 0xffd84a, 0xf4f0ff][i % 3]) : glow(0xb58cff), x + 0.05 * wobble(i * 3), h + 0.02, z + 0.05 * wobble(i * 7));
  }
  // A chopping block, and the broom next to the door
  part(g, rough(drum(0.13, 0.15, 0.2, 9), 0.02), OLD, 1.72, 0.1, 1.08);
  part(g, drum(0.115, 0.115, 0.015, 9), matte(0xc9a273), 1.72, 0.205, 1.08);
  const broom = new THREE.Group();
  part(broom, new THREE.CylinderGeometry(0.016, 0.016, 0.72, 5), OLD, 0, 0.5, 0);
  part(broom, rough(new THREE.ConeGeometry(0.09, 0.28, 8), 0.02), matte(0xd9a94c), 0, 0.14, 0);
  part(broom, new THREE.TorusGeometry(0.035, 0.012, 4, 8).rotateX(TURN / 4), matte(0x9a3a3a), 0, 0.25, 0);
  broom.position.set(0.8, 0, 0.72);
  broom.rotation.set(-0.08, 0, 0.2);
  g.add(broom);
  return g;
}

export function cottage(): THREE.Object3D {
  const g = new THREE.Group();
  part(g, rough(new THREE.BoxGeometry(1.36, 0.24, 1.76, 4, 1, 5), 0.05), STONE, 0, 0.08);
  part(g, rough(new THREE.BoxGeometry(1.14, 0.92, 1.5, 3, 3, 3), 0.02), PLASTER, 0, 0.62);
  for (const x of [-0.57, 0.57]) for (const z of [-0.75, 0.75]) part(g, rough(new THREE.BoxGeometry(0.13, 0.98, 0.13), 0.02), BEAM, x, 0.63, z);
  for (const h of [0.24, 1.05]) {
    part(g, new THREE.BoxGeometry(0.07, 0.1, 1.5), BEAM, 0.57, h, 0);
    part(g, new THREE.BoxGeometry(1.14, 0.1, 0.07), BEAM, 0, h, 0.75);
  }
  part(g, new THREE.BoxGeometry(0.07, 0.07, 0.6), BEAM, 0.575, 0.66, -0.5).rotation.x = 0.9;

  // Roof with a ridge that points to the track, its tiles, and an oval window in the gable
  part(g, rough(roof(1.06, 1.34, 1.36), 0.035), ROOF, 0, 1.0).rotation.x = 0.03;
  const cover = tiles(1.09, 1.36, 1.44);
  cover.position.y = 1.0;
  g.add(cover);
  gable(g, 1.06, 1.34, 0.735, COTTAGE.windows[3]);

  g.add(turret());

  // Chimney
  const [cx, ch, cz] = COTTAGE.chimney;
  part(g, rough(new THREE.BoxGeometry(0.27, 1.05, 0.27, 1, 3, 1), 0.03), STONE, cx, ch - 0.58, cz).rotation.z = 0.05;
  part(g, rough(new THREE.BoxGeometry(0.36, 0.11, 0.36), 0.02), matte(0x5a5f70), cx - 0.02, ch - 0.06, cz);

  // Door with a round top, lantern, windows
  const door = new THREE.Shape();
  door.moveTo(-0.17, 0).lineTo(-0.17, 0.36).absarc(0, 0.36, 0.17, TURN / 2, 0, true).lineTo(0.17, 0);
  part(g, new THREE.ExtrudeGeometry(door, { depth: 0.07, bevelEnabled: false }).rotateY(TURN / 4), matte(0x3d6b52), 0.56, 0.2, 0.36);
  part(g, new THREE.TorusGeometry(0.19, 0.035, 6, 14, TURN / 2).rotateY(TURN / 4), BEAM, 0.62, 0.56, 0.36);
  part(g, ball(0.025), GOLD, 0.65, 0.42, 0.45);
  part(g, rough(new THREE.BoxGeometry(0.3, 0.1, 0.5), 0.03), STONE, 0.76, 0.1, 0.36);
  const [front, side] = COTTAGE.windows;
  window(g, front, 0.3, 0.3, false);
  window(g, side, 0.4, 0.32, true);
  part(g, new THREE.BoxGeometry(0.05, 0.05, 0.05), GOLD, 0.68, 0.86, 0.12);
  part(g, new THREE.OctahedronGeometry(0.06), glow(0xffb347), 0.7, 0.76, 0.12);

  // A kettle with a green brew, and mushrooms
  const [kx, , kz] = COTTAGE.kettle;
  part(g, ball(0.17, 8), matte(0x2a2c38), kx, 0.17, kz);
  part(g, new THREE.CylinderGeometry(0.14, 0.14, 0.02, 14), glow(0x7dff6a), kx, 0.29, kz);
  part(g, new THREE.TorusGeometry(0.15, 0.03, 6, 16).rotateX(TURN / 4), matte(0x3a3d4c), kx, 0.29, kz);
  for (const [x, z, s] of [[0.78, 0.98, 1], [0.62, 1.12, 0.7], [0.95, 1.12, 0.6], [0.85, -0.28, 0.6]]) {
    part(g, new THREE.CylinderGeometry(0.035 * s, 0.045 * s, 0.16 * s, 7), matte(0xf2e6d0), x, 0.08 * s, z);
    part(g, new THREE.SphereGeometry(0.11 * s, 10, 6, 0, TURN, 0, TURN / 4), matte(0xe0453a), x, 0.13 * s, z);
  }
  g.add(yard());

  for (const [x, y, z, power, color] of [[1.0, 0.7, 0.1, 2.2, 0xffb860], [0, 0.7, 1.2, 1.6, 0xffb860], [kx, 0.5, kz, 0.8, 0x70ff60], [2.3, 0.9, 0.46, 1.4, 0xffc070]]) {
    const light = new THREE.PointLight(color, power, 2.4, 1.5);
    light.position.set(x, y, z);
    g.add(light);
  }
  return g;
}
