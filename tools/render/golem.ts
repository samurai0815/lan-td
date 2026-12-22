// The boss: a walking pile of rocks, built and animated in code. It falls apart when it dies.
import * as THREE from 'three';
import { glow, matte, part, shiny, TURN } from './parts.ts';
import { rough } from './studio.ts';

export interface Figure {
  object: THREE.Object3D;
  /** Shares of the walking loop and of the fall, 0..1. */
  walk(f: number): void;
  die(f: number): void;
}

export function golem(): Figure {
  const object = new THREE.Group(), stone = matte(0xb4b4bc), dark = matte(0x7c7c88), gem = shiny(0xffffff, { flatShading: true, emissiveIntensity: 0.6 });
  const rock = (parent: THREE.Object3D, w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number, seed: number) =>
    part(parent, rough(new THREE.BoxGeometry(w, h, d, 2, 2, 2), Math.min(w, h, d) * 0.3, seed), m, x, y, z);
  const joint = (x: number, y: number, z: number) => { const j = new THREE.Group(); j.position.set(x, y, z); object.add(j); return j; };

  const body = joint(0, 1.05, 0), head = joint(0, 1.62, 0.22);
  rock(body, 1.05, 0.62, 0.7, stone, 0, 0.18, 0, 1);
  rock(body, 0.7, 0.45, 0.55, dark, 0, -0.27, 0, 2);
  for (const [x, z, h, a] of [[-0.3, -0.2, 0.42, 0.5], [0.05, -0.28, 0.55, 0], [0.34, -0.18, 0.38, -0.5]]) { // crystals on its back
    const c = part(body, new THREE.ConeGeometry(0.12, h, 5).translate(0, h / 2, 0), gem, x, 0.42, z);
    c.rotation.set(-0.45, 0, a);
  }
  part(body, new THREE.OctahedronGeometry(0.14), gem, 0, 0.12, 0.38);
  rock(head, 0.46, 0.4, 0.42, stone, 0, 0.08, 0, 3);
  rock(head, 0.5, 0.12, 0.2, dark, 0, 0.17, 0.17, 4);
  for (const x of [-0.11, 0.11]) part(head, new THREE.BoxGeometry(0.11, 0.065, 0.05), glow(0xfff2b0), x, 0.05, 0.225);

  const arms = [-1, 1].map((side, i) => {
    const arm = joint(side * 0.68, 1.38, 0);
    rock(arm, 0.46, 0.44, 0.5, stone, 0, 0, 0, 5 + i);
    rock(arm, 0.3, 0.42, 0.32, dark, side * 0.05, -0.36, 0.02, 7 + i);
    rock(arm, 0.44, 0.46, 0.46, stone, side * 0.06, -0.74, 0.08, 9 + i);
    return arm;
  });
  const legs = [-1, 1].map((side, i) => {
    const leg = joint(side * 0.27, 0.66, 0);
    rock(leg, 0.32, 0.4, 0.34, dark, 0, -0.18, 0, 11 + i);
    rock(leg, 0.42, 0.28, 0.52, stone, 0, -0.5, 0.06, 13 + i);
    return leg;
  });

  const parts = [body, head, ...arms, ...legs], rest = parts.map((p) => p.position.clone());
  const reset = () => parts.forEach((p, i) => { p.position.copy(rest[i]); p.rotation.set(0, 0, 0); });
  return {
    object,
    walk(f) {
      reset();
      const swing = Math.sin(f * TURN), bounce = 0.05 * Math.abs(Math.cos(f * TURN));
      legs.forEach((leg, i) => {
        const s = i ? swing : -swing;
        leg.rotation.x = -0.5 * s;
        leg.position.y += 0.1 * Math.max(0, (i ? 1 : -1) * Math.cos(f * TURN));
      });
      arms.forEach((arm, i) => { arm.rotation.x = 0.45 * (i ? swing : -swing); arm.position.y += bounce; });
      body.position.y += bounce;
      head.position.y += bounce;
      body.rotation.set(0.12, 0.12 * swing, 0.05 * Math.cos(f * TURN));
      head.rotation.y = -0.1 * swing;
    },
    die(f) {
      reset();
      // Everything drops to the ground, turns over and rolls a little outwards.
      const lands = [0.42, 0.24, 0.3, 0.3, 0.45, 0.45], rolls = [[0.5, 0.2], [1.6, 0.8], [0.4, 1.3], [-0.3, -1.4], [-0.5, 0.5], [0.4, -0.6]];
      parts.forEach((p, i) => {
        const g = Math.min(1, f * (1.25 - i * 0.03)), fall = g * g;
        p.position.y += (lands[i] - rest[i].y) * fall;
        p.position.x += Math.sign(rest[i].x || 0.3) * 0.22 * g;
        p.position.z += (i === 1 ? 0.55 : i % 2 ? 0.18 : -0.12) * g;
        p.rotation.set(rolls[i][0] * fall, 0, rolls[i][1] * fall);
      });
    },
  };
}
