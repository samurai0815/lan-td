// Towers built from simple shapes, so that all of them look like one family.
import * as THREE from 'three';
import { rough } from './studio.ts';

const matte = (color: number, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, flatShading: true, ...extra });
const STONE = matte(0x8d93a6), DARK_STONE = matte(0x4d5163), BASALT = matte(0x3b3036);
const GOLD = matte(0xe0a93c, { metalness: 0.35, roughness: 0.4 });
const LAVA = new THREE.MeshBasicMaterial({ color: 0xff7a1c, toneMapped: false });
const TURN = Math.PI * 2;

function part(parent: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const mesh = new THREE.Mesh(g, m);
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
const drum = (top: number, bottom: number, h: number, sides = 8) => new THREE.CylinderGeometry(top, bottom, h, sides).rotateY(Math.PI / sides);

/** Square stepped base that every tower shares; it shows the level through its trim. */
function base(level: number): THREE.Group {
  const g = new THREE.Group();
  part(g, rough(new THREE.BoxGeometry(0.86, 0.1, 0.86, 3, 1, 3), 0.025), DARK_STONE, 0, 0.05);
  for (let i = 0; i < 4; i++) { // corner blocks
    const x = i % 2 ? 0.34 : -0.34, z = i < 2 ? 0.34 : -0.34;
    part(g, rough(new THREE.BoxGeometry(0.2, 0.17, 0.2), 0.03, i + 2), STONE, x, 0.12, z);
    if (level === 1) part(g, new THREE.ConeGeometry(0.055, 0.12, 4), STONE, x, 0.26, z);
    if (level === 2) part(g, new THREE.ConeGeometry(0.055, 0.3, 4), GOLD, x, 0.34, z);
  }
  part(g, drum(0.31, 0.36, 0.14), STONE, 0, 0.17);
  if (level > 0) part(g, drum(0.325, 0.325, 0.035), GOLD, 0, 0.255);
  return g;
}

/** Tongues of fire that sway in a loop; time runs from 0 to 1. */
function flames(size: number, time: number): THREE.Group {
  const g = new THREE.Group(), t = TURN * time;
  // count, height, colour, distance from the middle, shift towards the camera so that the hot core shows
  for (const [count, height, color, spread, front] of [[7, 1, 0xf23c0c, 0.34, 0], [5, 0.74, 0xff8a14, 0.22, 0.3], [4, 0.5, 0xffdf6a, 0.13, 0.6]]) {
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
      mesh.position.set(Math.cos(a) * spread * size + front, front * 0.82, Math.sin(a) * spread * size + front);
      g.add(mesh);
    }
  }
  return g;
}

export function fireTower(level: number, time: number): THREE.Object3D {
  const g = base(level), top = 0.52 + level * 0.17, w = 0.2 + level * 0.02, bowl = 0.23 + level * 0.045;
  part(g, rough(drum(w * 0.8, w * 1.15, top - 0.24, 6), 0.03), BASALT, 0, 0.24 + (top - 0.24) / 2);
  for (let i = 0; i < 6; i++) { // glowing cracks
    const a = (i / 6) * TURN + 0.4;
    part(g, rough(new THREE.BoxGeometry(0.035, (top - 0.3) * (i % 2 ? 0.85 : 0.6), 0.03, 1, 4, 1), 0.03, i), LAVA, Math.cos(a) * w * 0.98, 0.3 + (top - 0.3) * 0.42, Math.sin(a) * w * 0.98).rotation.y = -a;
  }
  part(g, drum(bowl, bowl * 0.5, 0.15), BASALT, 0, top + 0.06);
  part(g, drum(bowl * 1.08, bowl * 1.08, 0.045), level > 0 ? GOLD : DARK_STONE, 0, top + 0.14);
  part(g, drum(bowl * 0.88, bowl * 0.88, 0.02), LAVA, 0, top + 0.165);
  for (let i = 0; level > 0 && i < 4; i++) { // claws around the bowl
    const a = (i / 4) * TURN + Math.PI / 4, long = 0.18 + level * 0.07;
    part(g, new THREE.ConeGeometry(0.05, long, 5).translate(0, long / 2, 0), level > 1 ? GOLD : BASALT, Math.cos(a) * bowl * 1.1, top + 0.12, Math.sin(a) * bowl * 1.1)
      .rotation.set(Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35);
  }
  const fire = flames(0.36 + level * 0.1, time);
  fire.position.y = top + 0.15;
  const light = new THREE.PointLight(0xff7a2a, 0.7 + level * 0.35 + 0.2 * Math.sin(time * TURN), 2.4, 1.6);
  light.position.set(0.25, top + 0.45, 0.25);
  g.add(fire, light);
  return g;
}

/** Stone arch over the track, open towards +x, with a glowing veil. */
export function gate(color: number): THREE.Object3D {
  const g = new THREE.Group();
  const veil = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.5).rotateY(Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.6, toneMapped: false }));
  veil.position.set(-0.1, 0.65, 0);
  g.add(veil);
  const glow = new THREE.MeshBasicMaterial({ color, toneMapped: false });
  for (const z of [-0.68, 0.68]) {
    part(g, rough(new THREE.BoxGeometry(0.62, 0.3, 0.5, 2, 1, 2), 0.05), DARK_STONE, 0, 0.1, z);
    for (let i = 0; i < 4; i++) part(g, rough(new THREE.BoxGeometry(0.44 - i * 0.02, 0.37, 0.36), 0.05, i), STONE, 0, 0.4 + i * 0.36, z);
    part(g, rough(new THREE.ConeGeometry(0.3, 0.6, 4).rotateY(Math.PI / 4), 0.03), DARK_STONE, 0, 1.95, z);
    part(g, new THREE.OctahedronGeometry(0.1), glow, 0.26, 1.15, z);
    part(g, drum(0.3, 0.3, 0.06), GOLD, 0, 1.64, z);
  }
  for (let i = 0; i < 5; i++) { // arch
    const a = Math.PI * (0.1 + i * 0.2);
    part(g, rough(new THREE.BoxGeometry(0.4, 0.3, 0.36), 0.04, i + 5), i === 2 ? DARK_STONE : STONE, 0, 1.4 + Math.sin(a) * 0.42, Math.cos(a) * 0.55).rotation.x = -a + Math.PI / 2;
  }
  part(g, new THREE.OctahedronGeometry(0.13), glow, 0.24, 1.84, 0);
  return g;
}

/** A group of tall crystals. */
export function crystals(color: number, turn: number): THREE.Object3D {
  const g = new THREE.Group(), m = matte(color, { emissive: color, emissiveIntensity: 0.45, roughness: 0.25 });
  for (const [x, z, h, w] of [[0, 0, 0.95, 0.15], [0.2, 0.08, 0.55, 0.11], [-0.17, 0.13, 0.65, 0.11], [0.03, 0.24, 0.35, 0.09], [-0.1, -0.18, 0.5, 0.1]]) {
    const c = part(g, new THREE.CylinderGeometry(w * 0.75, w, h, 6), m, x, h / 2, z);
    part(c, new THREE.ConeGeometry(w * 0.75, w * 1.7, 6), m, 0, h / 2 + w * 0.85, 0);
    c.rotation.set(z * 0.9, 0, -x * 0.9);
  }
  g.rotation.y = turn;
  return g;
}

/** Ring of stones around the portal in the centre. */
export function portalRing(): THREE.Object3D {
  const g = new THREE.Group(), pit = part(g, new THREE.CylinderGeometry(0.95, 0.95, 0.04, 40), new THREE.MeshBasicMaterial({ color: 0x150828 }), 0, 0.0, 0);
  pit.castShadow = false;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TURN;
    part(g, rough(new THREE.BoxGeometry(0.24, 0.16, 0.34), 0.05, i), i % 4 ? STONE : DARK_STONE, Math.cos(a) * 1.05, 0.03, Math.sin(a) * 1.05).rotation.y = -a;
  }
  return g;
}
