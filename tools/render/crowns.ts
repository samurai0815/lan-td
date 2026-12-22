// What stands on top of each tower type. `t` runs from 0 to 1 and the motion must close the loop.
import * as THREE from 'three';
import { ball, drum, forward, glow, matte, part, ring, shiny, towards, TURN } from './parts.ts';
import { rough } from './studio.ts';

type Crown = (g: THREE.Object3D, t: number, level: number) => void;
const IRON = matte(0x3d3a48), WOOD = matte(0x7a5232), BASALT = matte(0x3b3036), WHITE = matte(0xf2f6ff), OBSIDIAN = matte(0x3a2c58, { roughness: 0.35 });
const GOLD = matte(0xe6ae3e, { metalness: 0.35, roughness: 0.4 }), COPPER = matte(0xc9743f, { metalness: 0.3, roughness: 0.4 });
const MUD = matte(0x6a4c33), SAND = matte(0xd9b36c), ROCK = matte(0x9a7650), MOSS = matte(0x5f9a3c);
const wave = (t: number, shift = 0) => Math.sin((t + shift) * TURN);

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
function around(n: number, r: number, turn: number, make: (x: number, z: number, a: number, i: number) => void): void {
  for (let i = 0; i < n; i++) { const a = (i / n) * TURN + turn; make(Math.cos(a) * r, Math.sin(a) * r, a, i); }
}
/** Leans something outwards at angle a. */
const lean = (o: THREE.Object3D, a: number, by: number) => o.rotation.set(Math.sin(a) * by, 0, -Math.cos(a) * by);
const spike = (r: number, h: number, sides = 5) => new THREE.ConeGeometry(r, h, sides).translate(0, h / 2, 0);

function bowl(g: THREE.Object3D, m: THREE.Material, rim: THREE.Material, content: THREE.Material, r = 0.27): void {
  part(g, drum(r, r * 0.5, 0.15), m, 0, 0.06);
  part(g, drum(r * 1.08, r * 1.08, 0.045), rim, 0, 0.14);
  part(g, drum(r * 0.88, r * 0.88, 0.02), content, 0, 0.165);
}
/** Puffs that rise and fade. */
function puffs(g: THREE.Object3D, t: number, color: number, y: number, x = 0, z = 0, size = 0.12): void {
  for (let i = 0; i < 4; i++) {
    const f = (t + i / 4) % 1;
    part(g, new THREE.IcosahedronGeometry(size * (0.5 + f), 1), glow(color, 0.85 * (1 - f)), x + Math.sin(i * 2.1 + f * 3) * 0.07, y + f * 0.55, z + Math.cos(i * 2.1) * 0.05);
  }
}
/** Bubbles that swell on a surface. */
function bubbles(g: THREE.Object3D, t: number, m: THREE.Material, y: number, r: number): void {
  for (let i = 0; i < 6; i++) {
    const f = (t + i / 6) % 1, a = i * 2.4;
    part(g, ball(0.075 * Math.sin(f * Math.PI) + 0.012, 6), m, Math.cos(a) * r * (0.3 + 0.12 * i), y + f * 0.05, Math.sin(a) * r * (0.3 + 0.12 * i));
  }
}

const fire: Crown = (g, t, level) => {
  bowl(g, BASALT, level > 0 ? GOLD : IRON, glow(0xff7a1c));
  if (level > 0) around(4, 0.3, TURN / 8, (x, z, a) => lean(part(g, spike(0.045, 0.2 + level * 0.04), level > 1 ? GOLD : BASALT, x, 0.12, z), a, 0.35));
  const f = flames(0.44, t);
  f.position.y = 0.15;
  g.add(f);
};
const water: Crown = (g, t, level) => {
  bowl(g, matte(0x2f6d9c), level > 0 ? GOLD : WHITE, shiny(0x3aa8ff));
  const drop = new THREE.LatheGeometry([[0, 0.5], [0.05, 0.36], [0.13, 0.22], [0.19, 0.08], [0.18, -0.04], [0.1, -0.14], [0, -0.17]].map(([x, y]) => new THREE.Vector2(x, y)), 20);
  part(g, drop, shiny(0x2f9bff, { side: THREE.DoubleSide, emissiveIntensity: 0.5 }), 0, 0.42 + 0.03 * wave(t)).scale.set(1 + 0.05 * wave(t, 0.5), 1 + 0.06 * wave(t), 1 + 0.05 * wave(t, 0.5));
  forward(part(g, ball(0.045).scale(0.8, 1.4, 0.8), glow(0xeaf8ff), -0.03, 0.46 + 0.03 * wave(t), 0.05), 0.3);
  around(3 + level, 0.33, (t * TURN) / (3 + level), (x, z, _, i) => part(g, ball(0.05), shiny(0x8fd8ff), x, 0.32 + 0.05 * wave(t, i / 3), z));
};
const earth: Crown = (g, t, level) => {
  part(g, rough(drum(0.24, 0.17, 0.1, 6), 0.03), ROCK, 0, 0.04);
  const rock = part(g, rough(new THREE.DodecahedronGeometry(0.27), 0.09), matte(0xa57f52), 0, 0.44 + 0.03 * wave(t));
  rock.rotation.set(0.3, 0.5 + 0.12 * wave(t, 0.25), 0.1);
  part(rock, rough(new THREE.IcosahedronGeometry(0.22, 1).scale(1, 0.45, 1), 0.05), MOSS, 0, 0.19, 0);
  around(4, 0.37, (t * TURN) / 4, (x, z, a, i) => { part(g, rough(new THREE.DodecahedronGeometry(0.055 + 0.015 * level), 0.03, i), ROCK, x, 0.3 + 0.04 * wave(t, i / 4), z).rotation.y = a; });
  if (level > 1) around(3, 0.16, 1, (x, z, a) => lean(part(rock, spike(0.05, 0.2), shiny(0xffb84a), x, 0.12, z), a, 0.6));
};
const air: Crown = (g, t, level) => {
  part(g, drum(0.07, 0.16, 0.1), WHITE, 0, 0.04);
  part(g, drum(0.025, 0.035, 0.62), GOLD, 0, 0.36);
  const spin = new THREE.Group();
  spin.position.y = 0.42;
  spin.rotation.y = (-t * TURN) / 3;
  around(3, 0, 0, (_x, _z, a) => { // sails
    const shape = new THREE.Shape([[0.03, -0.12], [0.36, -0.03], [0.4, 0.14], [0.2, 0.17], [0.03, 0.1]].map(([x, y]) => new THREE.Vector2(x, y)));
    part(spin, new THREE.ExtrudeGeometry(shape, { depth: 0.02, bevelEnabled: false }).rotateX(-0.5), matte(0x9ff0d8, { side: THREE.DoubleSide, emissive: 0x3fae92, emissiveIntensity: 0.35 })).rotation.y = a;
  });
  g.add(spin);
  for (let i = 0; i <= level; i++) part(g, ring(0.3 - i * 0.07, 0.013), glow(0xd8fff4, 0.8), 0, 0.2 + i * 0.27 + 0.02 * wave(t, i / 3)).rotation.x += 0.12 * wave(t, i / 3);
  part(g, ball(0.055), shiny(0xc8fff0), 0, 0.7);
};
const light: Crown = (g, t, level) => {
  bowl(g, WHITE, GOLD, glow(0xfff0a0), 0.2);
  const c = part(g, new THREE.OctahedronGeometry(0.21).scale(0.8, 1.5, 0.8), shiny(0xffd93a, { flatShading: true, emissiveIntensity: 0.65 }), 0, 0.52 + 0.025 * wave(t));
  c.rotation.y = (t * TURN) / 4;
  forward(part(g, new THREE.OctahedronGeometry(0.09).scale(0.7, 1.6, 0.7), glow(0xfffbe0), 0, 0.52 + 0.025 * wave(t)), 0.3);
  const halo = part(g, ring(0.31, 0.02), GOLD, 0, 0.52);
  halo.rotation.set(0.35 * wave(t), 0, 0.35 * wave(t, 0.25));
  around(4 + level * 2, 0.4, (t * TURN) / (4 + level * 2), (x, z, a) => { part(g, new THREE.ConeGeometry(0.025, 0.13, 4).rotateZ(-Math.PI / 2), glow(0xffe680), x, 0.52, z).rotation.y = -a; });
};
const dark: Crown = (g, t, level) => {
  part(g, drum(0.2, 0.13, 0.1, 5), OBSIDIAN, 0, 0.04);
  around(4, 0.19, TURN / 8, (x, z, a) => { // claws bend inwards again
    const claw = part(g, spike(0.055, 0.3), OBSIDIAN, x, 0.06, z);
    lean(claw, a, 0.45);
    lean(part(claw, spike(0.04, 0.26), OBSIDIAN, 0, 0.27, 0), a, -0.75);
  });
  part(g, ball(0.17), matte(0x2a1248, { flatShading: false, roughness: 0.2 }), 0, 0.42 + 0.02 * wave(t));
  forward(part(g, ball(0.085 + 0.015 * wave(t)), glow(0xb56bff), 0, 0.42 + 0.02 * wave(t)), 0.4);
  forward(part(g, ball(0.04), glow(0xf2e0ff), 0, 0.42 + 0.02 * wave(t)), 0.6);
  for (let i = 0; i <= level; i++) part(g, ring(0.27 + i * 0.05, 0.012), glow(0xa050ff, 0.8), 0, 0.42).rotation.set(0.5 + i * 0.6, 0, 0.4 * wave(t, i / 3));
};
const steam: Crown = (g, t, level) => {
  part(g, ball(0.24), COPPER, 0, 0.24);
  part(g, ring(0.245, 0.025), GOLD, 0, 0.24);
  for (const [r, m, by] of [[0.1, GOLD, 0.12], [0.075, glow(0xffa23a), 0.15]] as const) forward(part(g, new THREE.CylinderGeometry(r, r, 0.03, 14).rotateX(Math.PI / 2), m, 0, 0.2), by).rotation.y = Math.PI / 4;
  part(g, drum(0.06, 0.08, 0.26), IRON, 0, 0.55);
  part(g, drum(0.09, 0.07, 0.05), COPPER, 0, 0.68);
  puffs(g, t, 0xf4fbff, 0.72);
  for (let i = 0; i < level; i++) { const x = i ? -0.22 : 0.22; part(g, drum(0.035, 0.05, 0.22), COPPER, x, 0.42, -x); puffs(g, (t + 0.4) % 1, 0xd8f0ff, 0.52, x, -x, 0.07); }
};
const magma: Crown = (g, t, level) => {
  part(g, rough(drum(0.15, 0.36, 0.42, 9), 0.06), BASALT, 0, 0.2);
  part(g, drum(0.12, 0.12, 0.03), glow(0xffb52e), 0, 0.42);
  around(5, 0.25, 0.5, (x, z, a, i) => { // streams
    const s = part(g, rough(new THREE.BoxGeometry(0.05, 0.36, 0.05, 1, 4, 1), 0.04, i), glow(i % 2 ? 0xff5a14 : 0xff8c1e), x, 0.22, z);
    lean(s, a, -0.5);
  });
  for (let i = 0; i < 4 + level; i++) { // lava fountain
    const f = (t + i / (4 + level)) % 1, a = i * 2.4;
    part(g, new THREE.IcosahedronGeometry(0.055 * (1.2 - f)), glow(f < 0.4 ? 0xffd04a : 0xff6a18), Math.cos(a) * f * 0.3, 0.45 + 1.5 * f * (1 - f), Math.sin(a) * f * 0.3);
  }
};
const wildfire: Crown = (g, t, level) => {
  part(g, drum(0.05, 0.09, 0.3), WHITE, 0, 0.12);
  around(3, 0.27, (-t * TURN) / 3, (x, z, a) => { // three torches on a wheel
    part(g, new THREE.BoxGeometry(0.27, 0.035, 0.035), GOLD, x / 2, 0.25, z / 2).rotation.y = -a;
    part(g, drum(0.085, 0.05, 0.09), IRON, x, 0.28, z);
    const f = flames(0.24 + level * 0.02, (t + a) % 1);
    f.position.set(x, 0.32, z);
    g.add(f);
  });
  part(g, ring(0.38, 0.014), glow(0xa8ffe6, 0.8), 0, 0.24 + 0.03 * wave(t));
};
const sunlance: Crown = (g, t, level) => {
  around(4, 0.15, 0, (x, z, a) => lean(part(g, spike(0.05, 0.3), GOLD, x, 0.02, z), a, 0.45));
  part(g, drum(0.03, 0.05, 0.6), WHITE, 0, 0.32);
  part(g, new THREE.OctahedronGeometry(0.12).scale(0.75, 2.3, 0.75), glow(0xffb02e), 0, 0.78).rotation.y = t * TURN / 4;
  forward(part(g, new THREE.OctahedronGeometry(0.055).scale(0.7, 2.4, 0.7), glow(0xfff6c8), 0, 0.78), 0.3);
  for (let i = 0; i <= level; i++) part(g, ring(0.2 - i * 0.04, 0.018), glow(i % 2 ? 0xffe27a : 0xff7a2a), 0, 0.42 + ((t + i / (level + 1)) % 1) * 0.35);
};
const hellfire: Crown = (g, t, level) => {
  bowl(g, OBSIDIAN, matte(0x7a2030), glow(0xff2a2a), 0.29);
  for (const x of [-1, 1]) { // horns, seen from the front
    const horn = part(g, spike(0.075, 0.3, 6), OBSIDIAN, x * 0.2, 0.12, -x * 0.2);
    horn.rotation.set(-x * 0.55, 0, -x * 0.55);
    part(horn, spike(0.055, 0.28, 6), matte(0x9c2f3f), 0, 0.27, 0).rotation.set(x * 0.7, 0, x * 0.7);
  }
  const f = flames(0.46 + level * 0.02, t, [0x8a1fd0, 0xf0284a, 0xffb45a]);
  f.position.y = 0.16;
  g.add(f);
};
const swamp: Crown = (g, t, level) => {
  bowl(g, MUD, MOSS, shiny(0x3f9c6a), 0.32);
  bubbles(g, t, shiny(0x8fe07a), 0.18, 0.3);
  around(4 + level, 0.3, 0.4, (x, z, a, i) => { // reeds
    const h = 0.25 + (i % 3) * 0.08;
    const reed = part(g, new THREE.CylinderGeometry(0.012, 0.018, h, 5).translate(0, h / 2, 0), matte(0x6fa03e), x, 0.14, z);
    lean(reed, a, 0.12 + 0.06 * wave(t, i / 5));
    part(reed, new THREE.CylinderGeometry(0.032, 0.032, 0.1, 6), WOOD, 0, h, 0);
  });
  part(g, drum(0.03, 0.04, 0.16), matte(0xf0e6d0), 0, 0.24); // mushroom
  part(g, new THREE.SphereGeometry(0.15, 12, 6, 0, TURN, 0, Math.PI / 2), matte(0x3a8fd0), 0, 0.31).scale.y = 0.8 + 0.06 * wave(t);
};
const blizzard: Crown = (g, t, level) => {
  part(g, drum(0.12, 0.17, 0.1), WHITE, 0, 0.04);
  const star = new THREE.Group(), ice = shiny(0x9fe4ff, { flatShading: true });
  star.position.y = 0.46;
  star.rotation.set(0, Math.PI / 4, 0); // faces the camera
  const flat = new THREE.Group();
  flat.rotation.z = (t * TURN) / 6;
  for (let i = 0; i < 6; i++) {
    const arm = new THREE.Group();
    arm.rotation.z = (i / 6) * TURN;
    part(arm, new THREE.OctahedronGeometry(0.06).scale(0.8, 3.3 + level * 0.3, 0.8), ice, 0, 0.19, 0);
    for (const x of [-1, 1]) part(arm, new THREE.OctahedronGeometry(0.032).scale(0.8, 2.2, 0.8), ice, x * 0.06, 0.25, 0).rotation.z = -x * 0.8;
    flat.add(arm);
  }
  part(flat, new THREE.IcosahedronGeometry(0.075), glow(0xf0fcff), 0, 0, 0.04);
  star.add(flat);
  g.add(star);
  around(6, 0.38, (-t * TURN) / 6, (x, z, _, i) => part(g, new THREE.IcosahedronGeometry(0.025), glow(0xffffff), x, 0.2 + 0.4 * ((i * 0.37) % 1) + 0.03 * wave(t, i / 6), z));
};
const wellspring: Crown = (g, t, level) => {
  bowl(g, WHITE, GOLD, shiny(0x3fb4ff), 0.35);
  part(g, drum(0.05, 0.07, 0.24), WHITE, 0, 0.26);
  part(g, drum(0.19, 0.08, 0.07), WHITE, 0, 0.38);
  part(g, drum(0.165, 0.165, 0.02), shiny(0x6fd0ff), 0, 0.42);
  part(g, ball(0.08), glow(0xffe88a), 0, 0.6 + 0.03 * wave(t));
  forward(part(g, ball(0.04), glow(0xffffff), 0, 0.6 + 0.03 * wave(t)), 0.3);
  around(6 + level, 0, 0.3, (_x, _z, a) => { // falling water
    for (let i = 0; i < 3; i++) {
      const f = (t + i / 3) % 1, r = 0.17 + 0.12 * f;
      part(g, ball(0.028, 6), shiny(0x9fe2ff), Math.cos(a) * r, 0.42 + 0.06 * f - 0.3 * f * f, Math.sin(a) * r);
    }
  });
  if (level > 0) part(g, ring(0.2 + level * 0.03, 0.015), glow(0xffe88a), 0, 0.6).rotation.set(0.4 * wave(t), 0, 0.4 * wave(t, 0.25));
};
const abyss: Crown = (g, t, level) => {
  part(g, drum(0.24, 0.14, 0.12, 7), matte(0x24406e), 0, 0.05);
  around(5 + level, 0.22, 0.2, (x, z, a, i) => { // tentacles
    let parent: THREE.Object3D = g, y = 0.08, px = x, pz = z;
    for (let n = 0; n < 4; n++) {
      const s = part(parent, new THREE.CylinderGeometry(0.05 - n * 0.011, 0.058 - n * 0.011, 0.13, 6).translate(0, 0.065, 0), matte(n % 2 ? 0x3b6cc0 : 0x2f57a4), px, y, pz);
      lean(s, a, (n ? -0.32 : 0.75) + 0.12 * wave(t, i / 5 + n * 0.15));
      parent = s; y = 0.12; px = pz = 0;
    }
  });
  const eye = new THREE.Group(); // looks at the camera, and around
  eye.position.y = 0.45;
  eye.rotation.set(-0.45, Math.PI / 4 + 0.25 * wave(t), 0, 'YXZ');
  part(eye, ball(0.19), matte(0xe8f2ff, { flatShading: false, roughness: 0.2 }));
  part(eye, ball(0.125), glow(0x2f8dff), 0, 0, 0.09);
  part(eye, ball(0.07), glow(0x120a2c), 0, 0, 0.162);
  part(eye, ball(0.022), glow(0xffffff), -0.045, 0.06, 0.2);
  g.add(eye);
};
const sandstorm: Crown = (g, t, level) => {
  part(g, drum(0.2, 0.17, 0.06), ROCK, 0, 0.03);
  for (let i = 0; i < 8; i++) { // funnel
    const f = i / 7, a = (t + f * 0.7) * TURN;
    part(g, new THREE.TorusGeometry(0.07 + f * 0.27, 0.035 + f * 0.02, 5, 14).rotateX(Math.PI / 2).rotateY(a), matte([0xe8c680, 0xd2a75e][i % 2], { emissive: 0x7a5520, emissiveIntensity: 0.3 }), Math.cos(a) * 0.035, 0.1 + f * 0.62, Math.sin(a) * 0.035).rotation.set(0.12 * Math.cos(a), 0, 0.12 * Math.sin(a));
  }
  around(4 + level, 0.36, -(t * TURN) / (4 + level), (x, z, a, i) => { part(g, rough(new THREE.DodecahedronGeometry(0.045), 0.03, i), SAND, x, 0.3 + 0.1 * (i % 3), z).rotation.y = a; });
};
const crystal: Crown = (g, t, level) => {
  part(g, rough(drum(0.27, 0.2, 0.12, 7), 0.04), ROCK, 0, 0.04);
  const gem = shiny(0xffb93a, { flatShading: true, emissiveIntensity: 0.45 }), pale = shiny(0xfff0b0, { flatShading: true, emissiveIntensity: 0.5 });
  const one = (x: number, z: number, h: number, w: number, m: THREE.Material, a: number, by: number) => {
    const c = part(g, drum(w * 0.8, w, h, 6).translate(0, h / 2, 0), m, x, 0.06, z);
    part(c, spike(w * 0.8, w * 1.6, 6), m, 0, h, 0);
    lean(c, a, by);
  };
  one(0, 0, 0.46, 0.12, gem, 0, 0);
  around(4 + level, 0.15, 0.6, (x, z, a, i) => one(x, z, 0.2 + (i % 3) * 0.06, 0.07, i % 2 ? pale : gem, a, 0.5));
  around(4, 0.36, (t * TURN) / 4, (x, z, _, i) => part(g, new THREE.OctahedronGeometry(0.045).scale(0.8, 1.6, 0.8), glow(0xffe9a0), x, 0.46 + 0.05 * wave(t, i / 4), z));
};
const tomb: Crown = (g, t, level) => {
  part(g, rough(new THREE.BoxGeometry(0.5, 0.09, 0.5, 2, 1, 2), 0.03), matte(0x6a5a4c), 0, 0.03);
  const stone = new THREE.Group(); // faces the camera
  stone.rotation.y = Math.PI / 4;
  const shape = new THREE.Shape().moveTo(-0.19, 0).lineTo(0.19, 0).lineTo(0.19, 0.38).absarc(0, 0.38, 0.19, 0, Math.PI, false).lineTo(-0.19, 0);
  part(stone, new THREE.ExtrudeGeometry(shape, { depth: 0.12, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 1 }), matte(0x9c8a72), 0, 0.07, -0.1);
  const rune = glow(new THREE.Color(0x9a4dff).lerp(new THREE.Color(0xe2b8ff), 0.5 + 0.5 * wave(t)).getHex());
  part(stone, new THREE.BoxGeometry(0.05, 0.3, 0.02), rune, 0, 0.35, 0.055);
  part(stone, new THREE.BoxGeometry(0.18, 0.05, 0.02), rune, 0, 0.42, 0.055);
  g.add(stone);
  for (const x of level > 0 ? [-1, 1] : [1]) { // grave candles
    part(g, drum(0.035, 0.04, 0.14), matte(0xf0e6d0), x * 0.2 + 0.08, 0.14, -x * 0.2 + 0.08);
    const f = flames(0.13, (t + (x + 1) / 4) % 1, [0x7a2be0, 0xb06bff, 0xf0dcff]);
    f.position.set(x * 0.2 + 0.08, 0.21, -x * 0.2 + 0.08);
    g.add(f);
  }
  if (level > 1) around(5, 0.34, (t * TURN) / 5, (x, z) => part(g, ball(0.028, 6), glow(0xc090ff), x, 0.6 + 0.05 * wave(t, x), z));
};
const lightning: Crown = (g, t, level) => {
  part(g, drum(0.1, 0.17, 0.12), IRON, 0, 0.05);
  for (let i = 0; i < 5; i++) part(g, ring(0.13 - i * 0.012, 0.026), COPPER, 0, 0.15 + i * 0.075);
  part(g, drum(0.05, 0.07, 0.42), WHITE, 0, 0.3);
  part(g, ball(0.13), shiny(0xe8fffb, { emissive: 0x8ff0dc, emissiveIntensity: 0.6 }), 0, 0.6);
  const step = Math.floor(t * 8 + 0.01);
  for (let i = 0; i < 3 + level; i++) { // new arcs in every picture
    let at = new THREE.Vector3(0, 0.6, 0);
    const a = (i / (3 + level)) * TURN + step * 2.1, out = new THREE.Vector3(Math.cos(a), 0.5 * Math.sin(step * 3.7 + i * 2.3), Math.sin(a));
    for (let n = 1; n <= 4; n++) {
      const wobble = (k: number) => 0.09 * Math.sin(step * 7.1 + i * 3.3 + n * 5.7 + k);
      const next = new THREE.Vector3(0, 0.6, 0).addScaledVector(out, n * 0.1).add(new THREE.Vector3(wobble(1), wobble(2), wobble(3)));
      const bolt = part(g, new THREE.CylinderGeometry(0.013, 0.013, at.distanceTo(next), 4).rotateX(Math.PI / 2), glow(n % 2 ? 0xfff6a0 : 0xbffff0));
      bolt.position.copy(at).lerp(next, 0.5);
      bolt.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), next.clone().sub(at).normalize());
      at = next;
    }
  }
};
const plague: Crown = (g, t, level) => {
  part(g, new THREE.SphereGeometry(0.29, 18, 10, 0, TURN, Math.PI * 0.32, Math.PI * 0.68), IRON, 0, 0.27); // cauldron
  part(g, ring(0.25, 0.035), IRON, 0, 0.43);
  part(g, drum(0.24, 0.24, 0.02, 16), glow(0x9be83a), 0, 0.42);
  bubbles(g, t, glow(0xd2ff7a), 0.44, 0.24);
  for (const x of [-1, 1]) part(g, new THREE.ConeGeometry(0.04, 0.16, 5), matte(0xe8e0c8), x * 0.24, 0.5, -x * 0.24).rotation.set(-x * 0.4, 0, -x * 0.4);
  puffs(g, t, 0x9a5cf0, 0.48, 0.05, -0.05, 0.1 + level * 0.015);
  puffs(g, (t + 0.5) % 1, 0x8fd84a, 0.46, -0.08, 0.06, 0.08 + level * 0.01);
};
const eclipse: Crown = (g, t, level) => {
  part(g, drum(0.12, 0.16, 0.12), GOLD, 0, 0.05);
  const sky = new THREE.Group(); // faces the camera
  sky.position.y = 0.5;
  sky.rotation.set(-0.5, Math.PI / 4, 0, 'YXZ');
  const n = 10 + level * 2, rays = new THREE.Group();
  rays.rotation.z = (t * TURN) / (n / 2);
  for (let i = 0; i < n; i++) {
    const ray = part(rays, spike(0.05, (i % 2 ? 0.13 : 0.2) + 0.015 * wave(t, (i % 2) / 2), 4), glow(i % 2 ? 0xffb02e : 0xffe06a));
    ray.position.set(-Math.sin((i / n) * TURN) * 0.2, Math.cos((i / n) * TURN) * 0.2, 0);
    ray.rotation.z = (i / n) * TURN;
  }
  sky.add(rays);
  part(sky, new THREE.CylinderGeometry(0.23, 0.23, 0.03, 28).rotateX(Math.PI / 2), glow(0xfff0b0), 0, 0, 0.02);
  part(sky, ball(0.2), matte(0x1c0f33, { flatShading: false, roughness: 0.4 }), 0.02, -0.01, 0.06);
  g.add(sky);
  part(g, ring(0.36, 0.014), glow(0x9a4dff, 0.9), 0, 0.5).rotation.set(0.3 * wave(t), 0, 0.3 * wave(t, 0.25));
};

/** By tower type, in the order of TOWERS. */
export const CROWNS: Crown[] = [
  fire, water, earth, air, light, dark,
  steam, magma, wildfire, sunlance, hellfire,
  swamp, blizzard, wellspring, abyss,
  sandstorm, crystal, tomb,
  lightning, plague, eclipse,
];
