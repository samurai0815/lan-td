// The island for one map size: grass, sunken stone tracks, rocks and cliffs. The forest behind it is in forest.ts.
import { crystalGroup } from './crystals.ts';
import * as THREE from 'three';
import { cottage } from './cottage.ts';
import { Copies, flat, vary } from './copies.ts';
import { plantForest } from './forest.ts';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { FOREST_DEPTH } from '../../client/forest-plan.ts';
import { GROUND, SCALE } from '../../client/sheets.ts';
import { createMap, NONE, TRACK, type GameMap, type MapSize } from '../../shared/map.ts';
import { addLights, camera, dice, rough } from './studio.ts';
import { portalRing } from './objects.ts';
import { gloom, style } from './style.ts';

const NOISE = `
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
  float fbm(vec2 p) { return noise(p) * 0.5 + noise(p * 2.1 + 7.0) * 0.3 + noise(p * 4.3 + 3.0) * 0.2; }`;

/** Dark style: dead grass over ash, and cracks in the bare earth. */
const BLIGHT = `
        vec3 ash = mix(vec3(0.050, 0.046, 0.042), vec3(0.135, 0.112, 0.072), smoothstep(0.25, 0.75, big * 0.5 + fine * 0.5)) * (0.8 + 0.4 * blades);
        ash = mix(ash, vec3(0.052, 0.072, 0.048), smoothstep(0.42, 0.62, fbm(vMap * 0.35 + 50.0)) * 0.8);
        float crack = abs(noise(vMap * 2.3 + fine * 1.6) - 0.5), bare = smoothstep(0.5, 0.62, fbm(vMap * 0.7 + 90.0));
        ash = mix(ash, vec3(0.105, 0.080, 0.062) * (0.75 + 0.5 * fine), bare * 0.8);
        ash *= 1.0 - 0.65 * bare * (1.0 - smoothstep(0.0, 0.035, crack));
        ash *= 1.0 - 0.3 * vBuild * (1.0 - smoothstep(0.012, 0.035, min(cell.x, cell.y)));
        ash *= mix(1.0, 0.55, deep);
        diffuseColor.rgb = mix(ash, soil * 0.45, smoothstep(0.25, 0.6, vShare));
        diffuseColor.rgb *= 1.35 * (1.0 - 0.4 * lip);`;

/** 1 on the track, 0 away from it, with a soft and slightly ragged edge. */
function trackShare(map: GameMap, x: number, y: number): number {
  if (x < -0.5 || y < -0.5) return 0;
  let away = 9;
  for (let ty = Math.round(y) - 1; ty <= Math.round(y) + 1; ty++) {
    for (let tx = Math.round(x) - 1; tx <= Math.round(x) + 1; tx++) {
      if (map.tile[ty * map.dim + tx] !== TRACK) continue;
      away = Math.min(away, Math.hypot(Math.max(0, Math.abs(x - tx) - 0.42), Math.max(0, Math.abs(y - ty) - 0.42)));
    }
  }
  const ragged = 0.035 * Math.sin(x * 9.1 + y * 3.3) + 0.03 * Math.sin(y * 11.7 - x * 5.1);
  return 1 - THREE.MathUtils.smoothstep(away + ragged, 0.02, 0.17);
}

function meadow(map: GameMap): THREE.Mesh {
  const size = map.dim - 1 + FOREST_DEPTH, n = size * 9;
  const g = new THREE.PlaneGeometry(size, size, n, n).rotateX(-Math.PI / 2).translate(size / 2 - 0.5 - FOREST_DEPTH, 0, size / 2 - 0.5 - FOREST_DEPTH);
  const p = g.attributes.position, share = new Float32Array(p.count), build = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getZ(i);
    share[i] = trackShare(map, x, y);
    build[i] = x > -0.5 && y > -0.5 && map.plot[Math.round(y) * map.dim + Math.round(x)] >= 0 ? 1 : 0;
    p.setY(i, -0.2 * share[i] + 0.02 * Math.sin(x * 2.3) * Math.sin(y * 1.9) * (1 - share[i]));
  }
  g.setAttribute('share', new THREE.BufferAttribute(share, 1));
  g.setAttribute('build', new THREE.BufferAttribute(build, 1));
  g.computeVertexNormals();
  const m = new THREE.MeshStandardMaterial({ roughness: 0.95 });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float share, build; varying float vShare, vBuild; varying vec2 vMap;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvShare = share; vBuild = build; vMap = position.xz;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying float vShare, vBuild; varying vec2 vMap;${NOISE}`)
      .replace('#include <color_fragment>', `
        float big = fbm(vMap * 0.45), fine = fbm(vMap * 2.6 + 20.0), blades = noise(vMap * vec2(26.0, 9.0));
        vec3 grass = mix(vec3(0.075, 0.215, 0.085), vec3(0.21, 0.40, 0.09), smoothstep(0.3, 0.72, big * 0.65 + fine * 0.35));
        grass = mix(grass, vec3(0.05, 0.22, 0.16), smoothstep(0.55, 0.8, fbm(vMap * 0.3 + 50.0)) * 0.6);
        grass *= 0.88 + 0.24 * blades;
        vec3 wild = grass * vec3(0.72, 0.85, 0.85);
        vec2 cell = 0.5 - abs(fract(vMap + 0.5) - 0.5); // distance to the edges between tiles
        cell = 0.5 - cell;
        grass *= 1.0 - 0.22 * (1.0 - smoothstep(0.012, 0.035, min(cell.x, cell.y)));
        float deep = 1.0 - smoothstep(-0.6, 1.5, min(vMap.x, vMap.y)); // shade and moss under the trees
        wild = mix(wild, mix(vec3(0.035, 0.12, 0.10), vec3(0.08, 0.20, 0.09), fine), deep * 0.8);
        grass = mix(wild, grass, vBuild);
        vec3 soil = mix(vec3(0.10, 0.065, 0.045), vec3(0.17, 0.115, 0.075), fine);
        diffuseColor.rgb = mix(grass, soil, smoothstep(0.25, 0.6, vShare));
        float lip = smoothstep(0.02, 0.15, vShare) * (1.0 - smoothstep(0.15, 0.4, vShare));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.33, 0.46, 0.13), lip * 0.55);${style.dark ? BLIGHT : ''}`);
  };
  const mesh = new THREE.Mesh(g, m);
  mesh.receiveShadow = true;
  return mesh;
}

function paving(map: GameMap, scene: THREE.Scene): void {
  const r = dice(3), stones = new Copies(new RoundedBoxGeometry(1, 1, 1, 2, 0.16), new THREE.MeshStandardMaterial({ roughness: 0.85 }));
  const arrow = new THREE.ShapeGeometry(new THREE.Shape([[0.36, 0], [-0.2, 0.3], [-0.06, 0], [-0.2, -0.3]].map(([a, b]) => new THREE.Vector2(a, b)))).rotateX(-Math.PI / 2);
  const last = map.cellX.length - 1;
  for (let i = 0; i <= last; i++) {
    const x = map.cellX[i], y = map.cellY[i], inbound = i <= map.centre;
    for (let row = 0; row < 3; row++) { // three rows of two stones with shifted joints
      const cut = -0.12 + r() * 0.28;
      for (const [from, to] of [[-0.48, cut], [cut, 0.48]]) {
        stones.add(x + (from + to) / 2, -0.17 + r() * 0.03, y - 0.32 + row * 0.32, [to - from - 0.035, 0.16, 0.285], (r() - 0.5) * 0.07, vary(inbound ? 0xb89a78 : 0x8294b4, 0.12, r), (r() - 0.5) * 0.05);
      }
    }
    if (i % 5 === 2 && i < last - 1 && Math.abs(i - map.centre) > 2) { // glowing arrow
      const mesh = new THREE.Mesh(arrow, new THREE.MeshBasicMaterial({ color: inbound ? 0xffa050 : 0x7fc0ff }));
      mesh.position.set(x, -0.05, y);
      mesh.rotation.y = Math.atan2(-(map.cellY[i + 1] - y), map.cellX[i + 1] - x);
      scene.add(mesh);
    }
  }
  scene.add(stones.mesh());
}

function plants(map: GameMap, scene: THREE.Scene): void {
  const r = dice(11), edge = map.dim - 2;
  const leaves = new Copies(rough(new THREE.IcosahedronGeometry(0.5, 1), 0.12), flat());
  const rock = new Copies(rough(new THREE.DodecahedronGeometry(0.3), 0.13), flat());
  const blade = new Copies(new THREE.ConeGeometry(0.022, 0.17, 3).translate(0, 0.08, 0), flat());
  const petal = new Copies(new THREE.IcosahedronGeometry(0.032), flat());

  const bush = (x: number, z: number, s: number, color: number) => {
    for (let i = 0; i < 3; i++) leaves.add(x + (r() - 0.5) * 0.45 * s, (0.18 + i * 0.1) * s, z + (r() - 0.5) * 0.45 * s, [0.6 * s, 0.5 * s, 0.6 * s], r() * 6, vary(color, 0.07, r));
  };
  const tuft = (x: number, z: number, s: number) => {
    const c = vary(0x7cc04a, 0.12, r);
    for (let i = 0; i < 5; i++) blade.add(x + (r() - 0.5) * 0.13, 0, z + (r() - 0.5) * 0.13, [s, s * (0.7 + r() * 0.7), s], r() * 6, c, (r() - 0.5) * 0.7);
  };
  const flowers = (x: number, z: number) => {
    const c = new THREE.Color([0xffffff, 0xffd84a, 0xff8fc0, 0xb9a2ff][Math.floor(r() * 4)]);
    for (let i = 0; i < 4; i++) petal.add(x + (r() - 0.5) * 0.22, 0.09 + r() * 0.05, z + (r() - 0.5) * 0.22, [1, 1, 1], 0, c);
  };
  const aside = () => 0.8 * (r() - 0.5);
  let grown = 0;

  for (let y = 0; y <= edge; y++) {
    for (let x = 0; x <= edge; x++) {
      const kind = map.tile[y * map.dim + x];
      if (kind === TRACK) continue;
      for (let i = 0; i < 3; i++) if (r() < 0.55) tuft(x + aside(), y + aside(), kind === NONE ? 1.2 : 0.75);
      if (r() < 0.2) flowers(x + aside(), y + aside());
      if (kind !== NONE) {
        if (r() < 0.1) rock.add(x + aside(), 0.01, y + aside(), [0.28, 0.2, 0.28], r() * 6, vary(0x9aa2ae, 0.08, r));
        continue;
      }
      if (x <= 1 || y <= 1) continue; // the forest
      if (x === edge || y === edge) {
        if (r() < 0.45) rock.add(x + aside() * 0.6, 0.05, y + aside() * 0.6, [0.6 + r() * 0.6, 0.5 + r() * 0.4, 0.6 + r() * 0.6], r() * 6, vary(0x8f97a6, 0.08, r));
        else if (r() < 0.5) bush(x, y, 0.5 + r() * 0.2, 0x57a83f);
      } else if (Math.hypot(x - map.cellX[map.centre], y - map.cellY[map.centre]) > 1.7 && r() < 0.6) {
        // The ground is one picture below the creeps, so a crystal must not reach over a track behind it.
        let free = 1;
        while (free < 3 && map.tile[(y - free) * map.dim + x - free] === NONE) free++;
        const size = free > 1 ? 0.75 + r() * 0.75 : 0.5 + r() * 0.55, c = crystalGroup(r, (0.35 + free * 0.55) / size, grown++);
        c.scale.setScalar(size);
        c.position.set(x + aside() * 0.3, 0, y + aside() * 0.3);
        scene.add(c);
      }
    }
  }
  for (const c of [leaves, rock, blade, petal]) scene.add(c.mesh());
}

/** Dark style: rock with cracks that glow like lava, deep down more than at the top, so that it does not distract from the map. */
function molten(): THREE.MeshStandardMaterial {
  const m = flat();
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vAt;${NOISE}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        vec2 at = vec2(vAt.x - vAt.z, vAt.y * 1.25);
        at += 0.35 * vec2(noise(at * 2.7), noise(at * 2.7 + 40.0));
        float deep = smoothstep(-0.75, -2.1, vAt.y), spot = smoothstep(0.38, 0.62, noise(at * 0.55 + 11.0));
        float line = min(abs(noise(at * 1.9) - 0.5), abs(noise(at * 3.3 + 70.0) - 0.5) * 1.5);
        float share = deep * (0.25 + 0.75 * spot), core = 1.0 - smoothstep(0.0, 0.012 + 0.03 * share, line), halo = exp(-line * 17.0);
        totalEmissiveRadiance += share * (vec3(1.0, 0.30, 0.04) * core * 1.7 + vec3(0.55, 0.05, 0.01) * halo * 0.75);`);
  };
  return m;
}

/** The two sides of the island that face the camera. */
function cliffs(map: GameMap, scene: THREE.Scene): void {
  const r = dice(5), from = -0.5 - FOREST_DEPTH, to = map.dim - 1.5, size = to - from;
  const body = new THREE.Mesh(new THREE.BoxGeometry(size - 0.3, 2.2, size - 0.3), new THREE.MeshStandardMaterial({ color: 0x3a2c2a }));
  body.position.set((from + to) / 2, -1.35, (from + to) / 2);
  scene.add(body);
  const chunks = new Copies(rough(new THREE.BoxGeometry(1, 1, 1, 2, 2, 2), 0.16), style.dark ? molten() : flat());
  const moss = new Copies(rough(new THREE.IcosahedronGeometry(0.5, 1), 0.15), flat());
  for (const side of [0, 1]) {
    const put = (c: Copies, along: number, y: number, out: number, [long, high, deep]: number[], color: THREE.Color) => {
      const u = to - 0.12 + out, turn = (r() - 0.5) * 0.3;
      if (side) c.add(u, y, along, [deep, high, long], turn, color); else c.add(along, y, u, [long, high, deep], turn, color);
    };
    for (let a = from + 0.2; a < to; a += 0.42) {
      [0x8a6f5c, 0x7a6257, 0x63504f, 0x4b3f48].forEach((color, layer) => {
        put(chunks, a + (r() - 0.5) * 0.3, -0.42 - layer * 0.5 - r() * 0.15, -layer * 0.1 + (r() - 0.5) * 0.12, [0.5 + r() * 0.35, 0.55 + r() * 0.35, 0.45], vary(color, 0.05, r));
      });
      if (r() < 0.8) put(moss, a, -0.08 - r() * 0.1, -0.03, [0.55, 0.22 + r() * 0.35, 0.3], vary(0x4f9a3a, 0.07, r));
      if (r() < 0.25) put(moss, a, -0.45 - r() * 0.3, 0.04, [0.18, 0.5 + r() * 0.5, 0.16], vary(0x3f8a45, 0.07, r)); // hanging plants
    }
  }
  scene.add(chunks.mesh(), moss.mesh());
}

/** Everything on the island, without the sun. */
export function island(map: GameMap): THREE.Scene {
  const scene = new THREE.Scene(), last = map.cellX.length - 1;
  scene.add(meadow(map));
  paving(map, scene);
  plants(map, scene);
  plantForest(map, scene);
  cliffs(map, scene);
  const ring = portalRing();
  ring.position.set(map.cellX[map.centre], 0, map.cellY[map.centre]);
  scene.add(ring);
  const house = cottage();
  house.position.set(map.cottage.x, 0, map.cottage.y);
  scene.add(house);
  gloom(scene);
  // Glow of the portal and the two gates
  for (const [i, color, power, reach] of [[map.centre, 0xa070ff, 5, 5], [0, style.dark ? 0xff2008 : 0xff7a3a, style.dark ? 13 : 5, 4], [last, 0x5f9cff, 5, 4]]) {
    const light = new THREE.PointLight(color, power, reach, 1.4);
    light.position.set(map.cellX[i], 1, map.cellY[i]);
    scene.add(light);
  }
  return scene;
}

export function groundPicture(renderer: THREE.WebGLRenderer, size: MapSize): string {
  const map = createMap(size), scene = island(map), middle = (map.dim - 1) / 2;
  addLights(scene, map.dim * 0.8, new THREE.Vector3(middle, 0, middle));
  const w = map.dim * 64 + 2 * GROUND.side, h = map.dim * 32 + GROUND.top + GROUND.bottom;
  // A browser cuts pictures of more than 5760 x 5760 pixels without a word. The client scales the ground by its width.
  const scale = Math.min(SCALE, (5750 / Math.sqrt(w * h)));
  renderer.setSize(w * scale, h * scale);
  const canvas = renderer.getContext();
  if (canvas.drawingBufferWidth !== Math.floor(w * scale) || canvas.drawingBufferHeight !== Math.floor(h * scale)) throw new Error(`the browser cut the ground of map ${map.dim}`);
  renderer.render(scene, camera(-w / 2, -GROUND.top - 16, w, h));
  return renderer.domElement.toDataURL('image/webp', 0.88);
}
