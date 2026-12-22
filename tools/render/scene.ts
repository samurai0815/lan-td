// Runs in Chrome: builds the 3D scenes and returns pictures as data URLs.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { CREEP, DIRECTIONS, GATE, SCALE, TOWER } from '../../client/sheets.ts';
import { ELEMENTS, FIRE } from '../../shared/data.ts';
import { groundPicture } from './ground.ts';
import { addLights, camera, createRenderer, shadowCatcher } from './studio.ts';
import { fireTower, gate } from './towers.ts';

const renderer = createRenderer();

/** Renders frames one by one into a sheet. */
function sheet(columns: number, rows: number, frame: typeof CREEP | typeof TOWER | typeof GATE, scene: THREE.Scene, pose: (column: number, row: number) => void): string {
  const w = frame.width * SCALE, h = frame.height * SCALE;
  const canvas = document.createElement('canvas');
  canvas.width = columns * w;
  canvas.height = rows * h;
  const c = canvas.getContext('2d')!, cam = camera(-frame.anchorX, -frame.anchorY, frame.width, frame.height);
  c.imageSmoothingQuality = 'high';
  renderer.setSize(w * 2, h * 2); // twice as fine, then scaled down: smooth edges
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      pose(column, row);
      renderer.render(scene, cam);
      c.drawImage(renderer.domElement, column * w, row * h, w, h);
    }
  }
  return canvas.toDataURL('image/webp', 0.9);
}

/** `fall` is the share of the death animation in which the body moves. */
interface CreepModel { file: string; height: number; walk: string; death: string; fall: number }

/** Colours a model by element, but keeps its light and dark parts. Adds a coloured outline light. */
function dye(material: THREE.MeshStandardMaterial, color: number): void {
  material.onBeforeCompile = (s) => {
    s.uniforms.dye = { value: new THREE.Color(color) };
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 dye;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        float lum = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
        diffuseColor.rgb = mix(diffuseColor.rgb, dye * (0.12 + 1.25 * lum), 0.6);`)
      .replace('#include <opaque_fragment>', `
        outgoingLight += dye * 0.9 * pow(1.0 - saturate(dot(normalize(vViewPosition), normal)), 2.5);
        #include <opaque_fragment>`);
  };
}

async function creepSheet(m: CreepModel, color: number): Promise<string> {
  const gltf = await new GLTFLoader().loadAsync(`/models/${m.file}.glb`);
  const scene = new THREE.Scene(), body = gltf.scene, turn = new THREE.Group();
  addLights(scene, 4);
  scene.add(shadowCatcher(0.5), turn);
  turn.add(body);
  const box = new THREE.Box3().setFromObject(body);
  body.scale.setScalar(m.height / (box.max.y - box.min.y));
  body.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    o.castShadow = o.receiveShadow = true;
    o.frustumCulled = false;
    const material = (o.material as THREE.MeshStandardMaterial).clone();
    material.metalness = 0;
    material.roughness = 0.75;
    dye(material, color);
    o.material = material;
  });
  const mixer = new THREE.AnimationMixer(body);
  const clip = (name: string) => {
    const found = gltf.animations.find((a) => a.name === name);
    if (!found) throw new Error(`${m.file} has no animation ${name}`);
    return found;
  };
  const hips = body.getObjectByName('hips');
  if (!hips) throw new Error(`${m.file} has no hips`);
  const walk = clip(m.walk), death = clip(m.death);
  return sheet(CREEP.walk + CREEP.death, DIRECTIONS.length, CREEP, scene, (column, row) => {
    const [dx, dy] = DIRECTIONS[row], dying = column >= CREEP.walk;
    turn.rotation.y = Math.atan2(dx, dy);
    mixer.stopAllAction();
    const action = mixer.clipAction(dying ? death : walk);
    action.play();
    action.time = dying ? ((column - CREEP.walk + 1) / CREEP.death) ** 1.3 * death.duration * m.fall : (column / CREEP.walk) * walk.duration;
    mixer.update(0);
    // Falling moves the body away from its place; keep the hips where they were.
    turn.position.set(0, 0, 0);
    turn.updateMatrixWorld(true);
    if (dying) {
      const at = hips.getWorldPosition(new THREE.Vector3());
      turn.position.set(-at.x, 0, -at.z);
    }
  });
}

function towerSheet(make: (level: number, time: number) => THREE.Object3D): string {
  const scene = new THREE.Scene(), place = new THREE.Group();
  addLights(scene, 4);
  scene.add(shadowCatcher(0.45), place);
  return sheet(TOWER.frames, 3, TOWER, scene, (column, row) => {
    place.clear();
    place.add(make(row, column / TOWER.frames));
  });
}

function gatePicture(color: number): string {
  const scene = new THREE.Scene();
  addLights(scene, 4);
  scene.add(shadowCatcher(0.45), gate(color));
  return sheet(1, 1, GATE, scene, () => {});
}

const GHOUL: CreepModel = { file: 'ghoul', height: 1.05, walk: 'Walking_D_Skeletons', death: 'Death_C_Skeletons', fall: 0.3 };
const pictures: Record<string, () => string | Promise<string>> = {
  'ground-4': () => groundPicture(renderer, 4),
  'gate-in': () => gatePicture(0xff7a3a),
  'gate-out': () => gatePicture(0x5f9cff),
  [`tower-${FIRE}`]: () => towerSheet(fireTower),
};
ELEMENTS.forEach((e, i) => { pictures[`creep-0-${i}`] = () => creepSheet(GHOUL, e.color); });
Object.assign(window, { pictures });
