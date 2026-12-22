// The wizard's crooked house between the trees. It looks towards +x, where the track is.
import * as THREE from 'three';
import { COTTAGE } from '../../client/sheets.ts';
import { ball, drum, glow, matte, part, TURN } from './parts.ts';
import { rough } from './studio.ts';

const PLASTER = matte(0xe6cf9f), BEAM = matte(0x5f3a22), ROOF = matte(0x6d45b8), ROOF_DARK = matte(0x533292), STONE = matte(0x8d93a6), LIGHT = glow(0xffd466), GOLD = matte(0xf0b740, { metalness: 0.4, roughness: 0.35 });

/** A roof with hollow sides, like an old hat; `half` is half its width and `deep` its length along x. */
function roof(half: number, high: number, deep: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(-half, 0).quadraticCurveTo(-half * 0.36, high * 0.3, 0.06, high).quadraticCurveTo(half * 0.42, high * 0.26, half, 0).quadraticCurveTo(0, 0.13, -half, 0);
  return new THREE.ExtrudeGeometry(s, { depth: deep, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 1, steps: 5, curveSegments: 7 }).translate(0, 0, -deep / 2).rotateY(TURN / 4);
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

  // Roof with a ridge that points to the track, and its shingles
  part(g, rough(roof(1.06, 1.34, 1.36), 0.035), ROOF, 0, 1.0).rotation.x = 0.03;
  for (let i = 0; i < 4; i++) part(g, new THREE.BoxGeometry(1.42, 0.045, 0.06), ROOF_DARK, 0, 1.13 + i * 0.2 + i * i * 0.025, 0.84 - i * 0.2 + i * i * 0.012).rotation.x = 0.7;

  // Turret with a bent hat
  const turret = new THREE.Group();
  part(turret, rough(drum(0.33, 0.4, 2.1, 9), 0.03), STONE, 0, 1.05);
  part(turret, drum(0.4, 0.36, 0.1, 9), BEAM, 0, 2.08);
  part(turret, rough(new THREE.ConeGeometry(0.58, 0.62, 10), 0.03), ROOF, 0, 2.4);
  part(turret, rough(new THREE.ConeGeometry(0.34, 0.6, 10), 0.02), ROOF, 0.05, 2.8, 0.02).rotation.z = -0.16;
  part(turret, rough(new THREE.ConeGeometry(0.17, 0.5, 9), 0.015), ROOF, 0.17, 3.14, 0.04).rotation.z = -0.5;
  part(turret, new THREE.TorusGeometry(0.43, 0.035, 6, 20).rotateX(TURN / 4), GOLD, 0, 2.29);
  part(turret, new THREE.OctahedronGeometry(0.09), glow(0xffe88a), 0.32, 3.36, 0.04);
  turret.position.set(-0.2, 0, -0.82);
  g.add(turret);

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
  const [front, side, top] = COTTAGE.windows;
  window(g, front, 0.3, 0.3, false);
  window(g, side, 0.4, 0.32, true);
  part(g, new THREE.BoxGeometry(0.06, 0.26, 0.13), LIGHT, ...top);
  part(g, new THREE.BoxGeometry(0.05, 0.05, 0.05), GOLD, 0.68, 0.86, 0.12);
  part(g, new THREE.OctahedronGeometry(0.06), glow(0xffb347), 0.7, 0.76, 0.12);

  // A kettle with a green brew, mushrooms, and stones that lead to the track
  const [kx, , kz] = COTTAGE.kettle;
  part(g, ball(0.17, 8), matte(0x2a2c38), kx, 0.17, kz);
  part(g, new THREE.CylinderGeometry(0.14, 0.14, 0.02, 14), glow(0x7dff6a), kx, 0.29, kz);
  part(g, new THREE.TorusGeometry(0.15, 0.03, 6, 16).rotateX(TURN / 4), matte(0x3a3d4c), kx, 0.29, kz);
  for (const [x, z, s] of [[0.78, 0.98, 1], [0.62, 1.12, 0.7], [0.95, 1.12, 0.6], [0.85, -0.28, 0.6]]) {
    part(g, new THREE.CylinderGeometry(0.035 * s, 0.045 * s, 0.16 * s, 7), matte(0xf2e6d0), x, 0.08 * s, z);
    part(g, new THREE.SphereGeometry(0.11 * s, 10, 6, 0, TURN, 0, TURN / 4), matte(0xe0453a), x, 0.13 * s, z);
  }
  for (const [x, z] of [[1.0, 0.4], [1.2, 0.3], [1.38, 0.42]]) part(g, rough(new THREE.CylinderGeometry(0.12, 0.13, 0.05, 7), 0.02), STONE, x, 0.0, z);

  for (const [x, y, z, power, color] of [[1.0, 0.7, 0.1, 2.2, 0xffb860], [0, 0.7, 1.2, 1.6, 0xffb860], [kx, 0.5, kz, 0.8, 0x70ff60]]) {
    const light = new THREE.PointLight(color, power, 2.4, 1.5);
    light.position.set(x, y, z);
    g.add(light);
  }
  return g;
}
