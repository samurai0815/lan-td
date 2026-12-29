// Camera and light, the same for every picture so that they fit together.
import * as THREE from 'three';
import { style } from './style.ts';

/** World units are tiles: x and z are the map's x and y. This many screen pixels are one unit. */
const PER_UNIT = 32 * Math.SQRT2;

/** Screen pixels per unit of height. */
export const HEIGHT_UNIT = PER_UNIT * Math.cos(Math.PI / 6);

export function createRenderer(): THREE.WebGLRenderer {
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.shadowMap.enabled = true;
  r.shadowMap.type = THREE.PCFShadowMap;
  r.toneMapping = THREE.NeutralToneMapping;
  return r;
}

/** Isometric camera for the screen rectangle that starts at (left, top); tile (0, 0) is at (0, 0). */
export function camera(left: number, top: number, w: number, h: number): THREE.OrthographicCamera {
  const c = new THREE.OrthographicCamera(left / PER_UNIT, (left + w) / PER_UNIT, -top / PER_UNIT, -(top + h) / PER_UNIT, 0.1, 400);
  const far = 150, flat = far * Math.cos(Math.PI / 6) / Math.SQRT2;
  c.position.set(flat, far * 0.5, flat); // 30 degrees above the ground: a tile is twice as wide as high
  c.lookAt(0, 0, 0);
  return c;
}

/** Warm sun from the left, cool sky, and a cold light from behind that lifts the outlines. In the dark style a pale moon and embers. */
export function addLights(scene: THREE.Scene, reach: number, centre = new THREE.Vector3()): void {
  const { dark } = style, figure = reach < 10; // figures stay a little brighter than the ground, so that they stand out
  scene.add(dark ? new THREE.HemisphereLight(0x8fa4c8, 0x3a2a26, figure ? 1.15 : 1.35) : new THREE.HemisphereLight(0xc4d8ff, 0x6a5a50, 1.7));
  const sun = dark ? new THREE.DirectionalLight(0xd4dcf4, figure ? 2.8 : 3.3) : new THREE.DirectionalLight(0xffe2b0, 3.1);
  sun.position.copy(centre).add(new THREE.Vector3(-0.15, 1.75, 1).multiplyScalar(reach * 1.5));
  sun.target.position.copy(centre);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(reach > 10 ? 8192 : 1024);
  Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 0.1, far: reach * 5 });
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.02;
  const back = new THREE.DirectionalLight(0x86a8ff, dark && figure ? 1.7 : 1.1);
  back.position.copy(centre).add(new THREE.Vector3(-1, 0.8, -1.4));
  back.target.position.copy(centre);
  const fill = dark ? new THREE.DirectionalLight(figure ? 0xff8a50 : 0xb08a80, 0.55) : new THREE.DirectionalLight(0x9a8cff, 0.7); // so that right-hand walls are not black
  fill.position.copy(centre).add(new THREE.Vector3(1, 0.3, 0.1));
  fill.target.position.copy(centre);
  scene.add(sun, sun.target, back, back.target, fill, fill.target);
}

/** Invisible ground that only shows shadows. */
export function shadowCatcher(opacity: number): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.ShadowMaterial({ opacity, color: 0x0a1020 }));
  m.rotation.x = -Math.PI / 2;
  m.receiveShadow = true;
  return m;
}

/** Repeatable random numbers, 0..1. */
export function dice(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Moves the corners of a shape a little, so that it looks carved. Corners that touch stay together. */
export function rough<T extends THREE.BufferGeometry>(g: T, amount: number, seed = 1): T {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const key = Math.round(p.getX(i) * 50) * 12.98 + Math.round(p.getY(i) * 50) * 78.23 + Math.round(p.getZ(i) * 50) * 37.7 + seed * 3.3;
    const move = (n: number) => { const v = Math.sin(key + n * 9.1) * 43758.5; return (v - Math.floor(v) - 0.5) * amount; };
    p.setXYZ(i, p.getX(i) + move(1), p.getY(i) + move(2), p.getZ(i) + move(3));
  }
  g.computeVertexNormals();
  return g;
}
