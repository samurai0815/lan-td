// Small pictures for the interface: elements, symbols, towers, monster portraits and the frame of the panels.
import * as THREE from 'three';
import { CREEP_LOOKS, ICON_COLUMNS, ICONS } from '../../client/sheets.ts';
import { ELEMENTS, FINAL_BOSS, isBoss, LEVEL_DAMAGE, NEUTRAL, TOWERS } from '../../shared/data.ts';
import { creature } from './figures.ts';
import { ball, drum, glow, matte, part, shiny, TURN } from './parts.ts';
import { addLights, camera } from './studio.ts';
import { meteor } from './objects.ts';
import { tower } from './towers/index.ts';

const GOLD = new THREE.MeshStandardMaterial({ color: 0xf0b740, metalness: 0.45, roughness: 0.32 });
const DARK = matte(0x2b2440, { flatShading: false }), STEEL = shiny(0xc4d2e6, { emissiveIntensity: 0.12, flatShading: true });
const front = (reach: number) => { const c = new THREE.OrthographicCamera(-reach, reach, reach, -reach, 0.1, 40); c.position.z = 20; return c; };

/** Renders square pictures side by side. */
function squares(renderer: THREE.WebGLRenderer, columns: number, rows: number, size: number, draw: (column: number, row: number) => [THREE.Scene, THREE.Camera] | null): string {
  const canvas = document.createElement('canvas'), c = canvas.getContext('2d')!;
  canvas.width = columns * size;
  canvas.height = rows * size;
  c.imageSmoothingQuality = 'high';
  renderer.setSize(size * 2, size * 2);
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const view = draw(column, row);
      if (!view) continue;
      renderer.render(...view);
      c.drawImage(renderer.domElement, column * size, row * size, size, size);
    }
  }
  return canvas.toDataURL('image/webp', 0.92);
}

/** A flat shape with rounded edges; `path` is written like the d of an SVG path, with y downwards. */
function cutout(path: (s: THREE.Shape) => void, depth = 0.22): THREE.BufferGeometry {
  const s = new THREE.Shape();
  path(s);
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.06, bevelSegments: 4, curveSegments: 24 });
}
const flame = cutout((s) => s.moveTo(0, -0.62).bezierCurveTo(-0.62, -0.6, -0.62, -0.02, -0.3, 0.28).bezierCurveTo(-0.28, 0.12, -0.2, 0.06, -0.12, 0.04).bezierCurveTo(-0.16, 0.34, 0.0, 0.6, 0.2, 0.74).bezierCurveTo(0.16, 0.42, 0.56, 0.2, 0.52, -0.16).bezierCurveTo(0.5, -0.46, 0.28, -0.62, 0, -0.62));
const drop = cutout((s) => s.moveTo(0, 0.72).bezierCurveTo(0.12, 0.36, 0.5, 0.1, 0.5, -0.18).bezierCurveTo(0.5, -0.46, 0.27, -0.64, 0, -0.64).bezierCurveTo(-0.27, -0.64, -0.5, -0.46, -0.5, -0.18).bezierCurveTo(-0.5, 0.1, -0.12, 0.36, 0, 0.72));
const mountain = cutout((s) => s.moveTo(-0.68, -0.42).lineTo(-0.16, 0.52).lineTo(0.06, 0.16).lineTo(0.24, 0.34).lineTo(0.68, -0.42).lineTo(-0.68, -0.42));
const moon = cutout((s) => s.absarc(0.02, 0, 0.6, 0.75, TURN - 0.75, false).bezierCurveTo(0.02, -0.34, 0.02, 0.34, 0.459, 0.409));
const star = (points: number, outer: number, inner: number) => cutout((s) => {
  for (let i = 0; i < points * 2; i++) { const a = (i / points / 2) * TURN + TURN / 4, r = i % 2 ? inner : outer; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
  s.closePath();
});
const heart = cutout((s) => s.moveTo(0, -0.78).bezierCurveTo(-0.5, -0.36, -0.86, -0.06, -0.86, 0.3).bezierCurveTo(-0.86, 0.8, -0.2, 0.86, 0, 0.38).bezierCurveTo(0.2, 0.86, 0.86, 0.8, 0.86, 0.3).bezierCurveTo(0.86, -0.06, 0.5, -0.36, 0, -0.78), 0.3);

function emblem(e: number): THREE.Group {
  const g = new THREE.Group(), color = new THREE.Color(ELEMENTS[e].color), light = new THREE.Color(0xffffff).lerp(color, 0.12).getHex();
  const back = part(g, new THREE.CylinderGeometry(0.92, 0.92, 0.2, 48).rotateX(Math.PI / 2), matte(color.clone().multiplyScalar(e === 3 || e === 4 ? 0.42 : 0.62).getHex(), { flatShading: false }), 0, 0, -0.2);
  back.castShadow = false;
  part(g, new THREE.TorusGeometry(0.9, 0.1, 12, 64), GOLD, 0, 0, -0.08);
  const symbol = matte(light, { flatShading: false, emissive: color, emissiveIntensity: 0.35 });
  if (e === 3) { // three gusts that curl at the end
    for (const [y, from, r, up] of [[0.2, -0.6, 0.2, 1], [0, -0.68, 0.16, 1], [-0.2, -0.5, 0.18, -1]]) {
      const points = [new THREE.Vector3(from, y, 0), new THREE.Vector3(0.05, y, 0)];
      for (let i = 0; i <= 10; i++) { const a = (-TURN / 4 + (i / 10) * TURN * 0.68) * up; points.push(new THREE.Vector3((up > 0 && y ? 0.2 : 0.38) + Math.cos(a) * r, y + up * r + Math.sin(a) * r, 0)); }
      if (y) part(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 60, 0.065, 8), symbol, 0, 0, 0.05);
      else part(g, new THREE.CapsuleGeometry(0.065, 1.1, 4, 10).rotateZ(Math.PI / 2), symbol, 0, 0, 0.05);
    }
  } else if (e === 4) {
    part(g, star(8, 0.7, 0.36), symbol, 0, 0, -0.1);
    part(g, ball(0.27), shiny(0xfff6c0), 0, 0, 0.14).scale.z = 0.5;
  } else part(g, [flame, drop, mountain, null, null, moon][e]!, symbol, e === 5 ? 0.08 : 0, e === 0 ? -0.03 : 0, -0.1);
  return g;
}

const SYMBOLS: Record<string, () => THREE.Group> = {
  heart() { const g = new THREE.Group(); part(g, heart, shiny(0xff3b4e, { emissiveIntensity: 0.3 }), 0, 0, -0.15); part(g, ball(0.13).scale(1.3, 0.8, 0.3), glow(0xffd0d4), -0.42, 0.42, 0.22).rotation.z = 0.6; return g; },
  coin() {
    const g = new THREE.Group();
    part(g, new THREE.CylinderGeometry(0.86, 0.86, 0.2, 48).rotateX(Math.PI / 2), GOLD);
    part(g, new THREE.TorusGeometry(0.76, 0.09, 10, 48), GOLD, 0, 0, 0.1);
    part(g, star(4, 0.52, 0.2), matte(0xfff0a8, { flatShading: false, emissive: 0xffc030, emissiveIntensity: 0.4 }), 0, 0, 0.02);
    g.rotation.y = -0.35;
    return g;
  },
  hourglass() {
    const g = new THREE.Group(), glass = new THREE.MeshStandardMaterial({ color: 0xcfeaff, transparent: true, opacity: 0.45, roughness: 0.1 });
    for (const s of [1, -1]) {
      part(g, new THREE.CylinderGeometry(0.62, 0.62, 0.17, 32), GOLD, 0, s * 0.82);
      part(g, new THREE.CylinderGeometry(s > 0 ? 0.46 : 0.07, s > 0 ? 0.07 : 0.46, 0.74, 24), glass, 0, s * 0.37);
      part(g, new THREE.CylinderGeometry(0.05, 0.05, 1.6, 8), GOLD, s * 0.52, 0);
    }
    part(g, new THREE.ConeGeometry(0.3, 0.42, 24).rotateX(Math.PI), glow(0xffc95a), 0, 0.27);
    part(g, new THREE.ConeGeometry(0.42, 0.4, 24), glow(0xffc95a), 0, -0.54);
    g.rotation.set(0.15, 0, -0.18);
    return g;
  },
  swords() {
    const g = new THREE.Group();
    for (const s of [1, -1]) {
      const sword = new THREE.Group();
      part(sword, new THREE.CylinderGeometry(0.1, 0.13, 1.25, 4).scale(1, 1, 0.5), STEEL, 0, 0.28);
      part(sword, new THREE.ConeGeometry(0.1, 0.24, 4).scale(1, 1, 0.5), STEEL, 0, 1.02);
      part(sword, new THREE.BoxGeometry(0.52, 0.12, 0.16), GOLD, 0, -0.38);
      part(sword, new THREE.CylinderGeometry(0.065, 0.065, 0.34, 8), matte(0x8a4b2e), 0, -0.58);
      part(sword, ball(0.1), GOLD, 0, -0.8);
      sword.rotation.z = s * 0.72;
      sword.position.set(s * 0.06, -0.06, s * 0.12);
      g.add(sword);
    }
    return g;
  },
  arrow() { const g = new THREE.Group(); part(g, cutout((s) => s.moveTo(0, 0.82).lineTo(0.7, 0.08).lineTo(0.3, 0.08).lineTo(0.3, -0.74).lineTo(-0.3, -0.74).lineTo(-0.3, 0.08).lineTo(-0.7, 0.08).lineTo(0, 0.82), 0.25), shiny(0x58d95a, { emissiveIntensity: 0.3 }), 0, 0, -0.1); return g; },
  target() {
    const g = new THREE.Group(), red = shiny(0xff5140, { emissiveIntensity: 0.3 });
    part(g, new THREE.TorusGeometry(0.62, 0.11, 10, 48), red);
    part(g, ball(0.17), red);
    for (let i = 0; i < 4; i++) part(g, new THREE.BoxGeometry(0.13, 0.42, 0.16), WHITE, Math.sin((i * TURN) / 4) * 0.68, Math.cos((i * TURN) / 4) * 0.68).rotation.z = (-i * TURN) / 4;
    return g;
  },
  crown() {
    const g = new THREE.Group();
    part(g, cutout((s) => s.moveTo(-0.62, -0.5).lineTo(0.62, -0.5).lineTo(0.8, 0.42).lineTo(0.36, 0.06).lineTo(0, 0.66).lineTo(-0.36, 0.06).lineTo(-0.8, 0.42).lineTo(-0.62, -0.5)), GOLD, 0, 0, -0.1);
    for (const [x, y, c] of [[-0.8, 0.5, 0xff4d5e], [0, 0.74, 0x5fb8ff], [0.8, 0.5, 0xff4d5e], [0, -0.26, 0xb070ff]]) part(g, ball(0.12), shiny(c), x, y, y < 0 ? 0.2 : 0.05);
    return g;
  },
  cottage() {
    const g = new THREE.Group(), roof = matte(0x7a4fc0), wall = matte(0xe9d3a6, { flatShading: false }), beam = matte(0x6b4226), light = glow(0xffd25a);
    part(g, new THREE.BoxGeometry(1.0, 0.72, 0.5), wall, 0, -0.42);
    for (const x of [-0.5, 0.5]) part(g, new THREE.BoxGeometry(0.1, 0.78, 0.56), beam, x, -0.42);
    part(g, cutout((s) => s.moveTo(-0.86, -0.12).lineTo(0.86, -0.12).lineTo(0.3, 0.36).lineTo(0.2, 0.9).lineTo(-0.3, 0.36).lineTo(-0.86, -0.12), 0.6), roof, 0, 0.02, -0.25);
    part(g, new THREE.BoxGeometry(0.17, 0.4, 0.17), matte(0x8d93a6), 0.5, 0.36, -0.1);
    part(g, new THREE.BoxGeometry(0.26, 0.46, 0.06), beam, -0.2, -0.55, 0.26);
    part(g, new THREE.BoxGeometry(0.28, 0.26, 0.06), light, 0.22, -0.4, 0.26);
    part(g, ball(0.09), light, 0, 0.2, 0.42);
    g.rotation.y = -0.3;
    return g;
  },
  frost() {
    const g = new THREE.Group(), ice = shiny(0xa8ecff, { flatShading: true });
    for (let i = 0; i < 6; i++) {
      const arm = new THREE.Group();
      part(arm, new THREE.OctahedronGeometry(0.13).scale(0.8, 3.4, 0.8), ice, 0, 0.44);
      for (const x of [-1, 1]) part(arm, new THREE.OctahedronGeometry(0.075).scale(0.8, 2.6, 0.8), ice, x * 0.15, 0.6).rotation.z = -x * 0.85;
      arm.rotation.z = (i * TURN) / 6;
      g.add(arm);
    }
    part(g, new THREE.OctahedronGeometry(0.22), glow(0xf0fcff), 0, 0, 0.05);
    return g;
  },
  cataclysm() {
    const g = new THREE.Group(), rock = meteor();
    rock.scale.setScalar(0.62);
    rock.rotation.set(0.5, 0.3, 0);
    rock.position.set(-0.3, -0.3, 0.3);
    g.add(rock);
    for (const [size, color, z] of [[1, 0xff5a1a, -0.5], [0.72, 0xffa030, -0.4], [0.42, 0xfff0a0, -0.3]]) {
      const tail = part(g, flame, glow(color), 0.08 - (1 - size) * 0.32, 0.08 - (1 - size) * 0.32, z);
      tail.scale.set(1.15 * size, 1.35 * size, 0.2);
      tail.rotation.z = -TURN / 8;
    }
    return g;
  },
  wardbane() { // a bubble that bursts
    const g = new THREE.Group(), shell = shiny(0xb48cff, { emissiveIntensity: 0.35 });
    for (let i = 0; i < 7; i++) {
      const a = (i * TURN) / 7, piece = part(g, new THREE.TorusGeometry(0.6, 0.1, 8, 10, 0.66), shell, Math.cos(a + 0.33) * 0.13, Math.sin(a + 0.33) * 0.13);
      piece.rotation.z = a + (i % 2 ? 0.06 : -0.06);
    }
    part(g, star(4, 0.62, 0.17), shiny(0xfff3b0, { emissiveIntensity: 0.6 }), 0, 0, 0.02);
    return g;
  },
  banish() { // an arrow that turns back
    const g = new THREE.Group(), m = shiny(0x4be3b4, { emissiveIntensity: 0.3 }), points: THREE.Vector3[] = [];
    for (let i = 0; i <= 40; i++) { const a = -0.9 + (i / 40) * 5.1, r = 0.3 + 0.36 * (i / 40); points.push(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, 0)); }
    part(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 80, 0.105, 10), m);
    const end = points[40], tip = part(g, new THREE.ConeGeometry(0.29, 0.46, 20), m, end.x + 0.1, end.y - 0.16);
    tip.rotation.z = Math.PI + 0.55;
    return g;
  },
  blaze() { // three tongues of fire
    const g = new THREE.Group();
    for (const [x, y, size, color, z] of [[-0.44, -0.24, 0.62, 0xe8420e, -0.2], [0.44, -0.2, 0.66, 0xe8420e, -0.2], [0, 0.06, 1.02, 0xff6a1a, 0], [0.02, -0.16, 0.62, 0xffb030, 0.2], [0.03, -0.32, 0.34, 0xfff0a0, 0.4]]) part(g, flame, glow(color), x, y, z).scale.setScalar(size);
    return g;
  },
  quake() { // rock breaks out of the ground
    const g = new THREE.Group(), rock = shiny(0xb98a52, { flatShading: true, emissiveIntensity: 0.12 }), dark = shiny(0x7d5a34, { flatShading: true, emissiveIntensity: 0.1 });
    for (const [x, y, wide, tall, lean, back] of [[0, 0.14, 0.27, 1.5, 0.05, 0], [-0.36, -0.08, 0.23, 1.05, 0.38, 0], [0.36, -0.06, 0.23, 1.1, -0.36, 0], [-0.62, -0.3, 0.17, 0.62, 0.75, 1], [0.62, -0.3, 0.17, 0.62, -0.75, 1]]) {
      const s = part(g, new THREE.ConeGeometry(wide, tall, 5), back ? dark : rock, x, y, back ? -0.2 : 0.1);
      s.rotation.z = lean;
    }
    part(g, cutout((s) => s.moveTo(-0.85, -0.5).lineTo(-0.5, -0.36).lineTo(-0.2, -0.46).lineTo(0.1, -0.34).lineTo(0.4, -0.46).lineTo(0.85, -0.42).lineTo(0.6, -0.72).lineTo(-0.6, -0.72).lineTo(-0.85, -0.5), 0.1), matte(0x4a3420), 0, 0, 0.3);
    return g;
  },
  hex() { // an evil eye
    const g = new THREE.Group(), rim = shiny(0x7a35d8, { emissiveIntensity: 0.4 });
    part(g, cutout((s) => s.moveTo(-0.8, 0).quadraticCurveTo(0, 0.86, 0.8, 0).quadraticCurveTo(0, -0.86, -0.8, 0), 0.05), rim, 0, -0.04, -0.1);
    part(g, cutout((s) => s.moveTo(-0.58, 0).quadraticCurveTo(0, 0.6, 0.58, 0).quadraticCurveTo(0, -0.6, -0.58, 0), 0.05), glow(0x1a0a2c), 0, -0.04, 0.05);
    part(g, ball(0.27).scale(1, 1, 0.4), glow(0xd070ff), 0, -0.04, 0.2);
    part(g, ball(0.2).scale(0.36, 1.1, 0.4), glow(0x12041f), 0, -0.04, 0.36);
    for (const x of [-0.46, 0, 0.46]) part(g, new THREE.ConeGeometry(0.09, 0.32, 8), rim, x, x ? 0.5 : 0.66, 0).rotation.z = -x * 0.9;
    return g;
  },
  speed() { return book(0xc8442e, (g) => { part(g, cutout((s) => s.moveTo(0.12, 0.46).lineTo(-0.26, -0.04).lineTo(-0.02, -0.04).lineTo(-0.12, -0.46).lineTo(0.26, 0.08).lineTo(0.02, 0.08).lineTo(0.12, 0.46), 0.05), shiny(0xffe066), 0.06, 0, 0.2); }); },
  range() { return book(0x2f6fc4, (g) => {
    part(g, cutout((s) => s.moveTo(-0.42, 0).quadraticCurveTo(0, 0.42, 0.42, 0).quadraticCurveTo(0, -0.42, -0.42, 0), 0.05), shiny(0xf4f0e0), 0.06, 0, 0.2);
    part(g, ball(0.15).scale(1, 1, 0.5), shiny(0x35c8ff), 0.06, 0, 0.32);
    part(g, ball(0.07).scale(1, 1, 0.5), DARK, 0.06, 0, 0.4);
  }); },
  star() { const g = new THREE.Group(); part(g, star(5, 0.86, 0.38), GOLD, 0, -0.06, -0.1); return g; },
};
const WHITE = matte(0xf4f7ff, { flatShading: false });

function book(color: number, cover: (g: THREE.Group) => void): THREE.Group {
  const g = new THREE.Group(), leather = matte(color, { flatShading: false });
  part(g, new THREE.BoxGeometry(1.2, 1.5, 0.3), matte(0xf3e7c8), 0.05, 0, 0);
  for (const z of [-0.17, 0.17]) part(g, new THREE.BoxGeometry(1.32, 1.64, 0.08), leather, 0.02, 0, z);
  part(g, new THREE.CylinderGeometry(0.21, 0.21, 1.64, 16), leather, -0.62, 0, 0);
  for (const y of [-0.5, 0.5]) part(g, new THREE.CylinderGeometry(0.225, 0.225, 0.1, 16), GOLD, -0.62, y, 0);
  for (const x of [-0.42, 0.6]) for (const y of [-0.74, 0.74]) part(g, new THREE.BoxGeometry(0.2, 0.2, 0.1), GOLD, x, y * 0.95, 0.18);
  cover(g);
  g.rotation.set(0.12, 0.42, -0.08);
  g.scale.setScalar(0.92);
  return g;
}

function lit(object: THREE.Object3D): THREE.Scene {
  const scene = new THREE.Scene(), sun = new THREE.DirectionalLight(0xfff0d0, 2.6), side = new THREE.DirectionalLight(0x9a8cff, 1);
  sun.position.set(-1, 1.6, 2);
  side.position.set(2, -1, 1);
  scene.add(new THREE.HemisphereLight(0xe6eeff, 0x6a5a70, 1.9), sun, side, object);
  return scene;
}

export function icons(renderer: THREE.WebGLRenderer): string {
  const things = ICONS.map((name, i) => (i < ELEMENTS.length ? emblem(i) : SYMBOLS[name]()));
  return squares(renderer, ICON_COLUMNS, Math.ceil(ICONS.length / ICON_COLUMNS), 96, (column, row) => {
    const thing = things[row * ICON_COLUMNS + column];
    return thing ? [lit(thing), front(1.06)] : null;
  });
}
export const favicon = (renderer: THREE.WebGLRenderer): string => squares(renderer, 1, 1, 64, () => [lit(emblem(5)), front(1.02)]);

export function towerIcons(renderer: THREE.WebGLRenderer): string {
  return squares(renderer, TOWERS.length, LEVEL_DAMAGE.length, 128, (kind, level) => {
    const scene = new THREE.Scene(), size = [66, 92, 134][level];
    addLights(scene, 4);
    scene.add(tower(kind, level, 0.1));
    return [scene, camera(-size / 2, 20 - size, size, size)];
  });
}

/** Kinds next to each other, elements below each other; the last boss is in the first row. */
export async function creepIcons(renderer: THREE.WebGLRenderer): Promise<string> {
  const all = await Promise.all(CREEP_LOOKS.map((row, kind) => Promise.all(row.map((_, e) => creature(kind, e)))));
  return squares(renderer, all.length, ELEMENTS.length, 96, (kind, line) => {
    const scene = new THREE.Scene(), e = kind === FINAL_BOSS ? NEUTRAL : line, figure = kind === FINAL_BOSS && line ? null : all[kind][e];
    if (!figure) return null;
    const { tall, low, long } = CREEP_LOOKS[kind][e];
    addLights(scene, 4);
    figure.walk(long ? 0.3 : 0);
    figure.object.rotation.y = long ? -0.35 : Math.PI / 4 - 0.25;
    scene.add(figure.object);
    // Head and shoulders; long, flying and huge ones as a whole
    const whole = long || low > 0 || isBoss(kind) || tall < 40, size = long ? tall * (isBoss(kind) ? 1.35 : 1.8) : tall < 40 ? tall * 1.5 : whole ? (tall - low) * 1.3 : tall * 0.82;
    return [scene, camera(-size / 2, whole ? -(tall + low) / 2 - size / 2 : -tall * 1.04, size, size)];
  });
}

/** Frame with corners that keep their size when it is stretched (border-image). */
export function framePicture(renderer: THREE.WebGLRenderer): string {
  const g = new THREE.Group(), square = (r: number) => [[-r, -r], [r, -r], [r, r], [-r, r]].map(([x, y]) => new THREE.Vector2(x, y));
  const ringOf = (outer: number, inner: number, depth: number, m: THREE.Material, z: number, bevel: number) => {
    const s = new THREE.Shape(square(outer));
    s.holes.push(new THREE.Path(square(inner)));
    part(g, new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3 }), m, 0, 0, z);
  };
  ringOf(0.95, 0.76, 0.05, DARK, -0.1, 0.01);
  ringOf(0.885, 0.825, 0.06, GOLD, 0, 0.022);
  for (const x of [-1, 1]) for (const y of [-1, 1]) {
    const at = 0.8;
    part(g, new THREE.BoxGeometry(0.3, 0.3, 0.16), DARK, x * at, y * at, 0.1).rotation.z = Math.PI / 4;
    part(g, drum(0.15, 0.19, 0.1, 4).rotateX(Math.PI / 2).rotateZ(Math.PI / 4), GOLD, x * at, y * at, 0.2);
    part(g, new THREE.OctahedronGeometry(0.105).scale(1, 1, 0.6), shiny(0xa45cff, { flatShading: true, emissiveIntensity: 0.6 }), x * at, y * at, 0.27);
  }
  return squares(renderer, 1, 1, 192, () => [lit(g), front(1.03)]);
}
