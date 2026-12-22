// Runs in Chrome: builds the 3D scenes and returns pictures as data URLs.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { CREEP_LOOKS, DEATH, DIRECTIONS, GATE, RUNE_FRAMES, RUNE_STONE, SCALE, TOWER, TOWER_FRAMES, WALK, type Frame } from '../../client/sheets.ts';
import { ELEMENTS, GOLEM, TOWERS } from '../../shared/data.ts';
import { MAP_SIZES } from '../../shared/map.ts';
import { golem, type Figure } from './golem.ts';
import { groundPicture } from './ground.ts';
import { addLights, camera, createRenderer, HEIGHT_UNIT, shadowCatcher } from './studio.ts';
import { gate, runeStone, tower } from './towers.ts';

const renderer = createRenderer();

/** Renders frames one by one into a sheet. */
function sheet(columns: number, rows: number, frame: Frame, scene: THREE.Scene, pose: (column: number, row: number) => void): string {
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

interface CreepModel {
  file: string; walk: string; death: string;
  /** Share of the death animation in which the body moves. */
  fall: number;
  /** How much the element colours it. */
  dye: number;
  /** Bone that stays in place while the body falls. */
  hips: string;
  /** Brightens models with dark colours. */
  bright?: number;
}
/** By creep kind, like CREEP_LOOKS. The golem comes after them. */
const MODELS: CreepModel[] = [
  { file: 'ghoul', walk: 'Walking_D_Skeletons', death: 'Death_C_Skeletons', fall: 0.3, dye: 0.6, hips: 'hips' },
  { file: 'wolf', walk: 'Gallop', death: 'Death', fall: 0.9, dye: 0.7, hips: '', bright: 1.5 },
  { file: 'imp', walk: 'CharacterArmature|Run', death: 'CharacterArmature|Death', fall: 0.9, dye: 0.7, hips: '', bright: 3 },
  { file: 'knight', walk: 'Walking_A', death: 'Death_A', fall: 0.8, dye: 0.5, hips: 'hips' },
  { file: 'shaman', walk: 'Walking_A', death: 'Death_A', fall: 0.8, dye: 0.6, hips: 'hips' },
];

/** Colours a model by element, but keeps its light and dark parts. Adds a coloured outline light. */
function dye(material: THREE.MeshStandardMaterial, color: { value: THREE.Color }, amount: number, bright: number): void {
  material.onBeforeCompile = (s) => {
    s.uniforms.dye = color;
    s.uniforms.dyeAmount = { value: amount };
    s.uniforms.bright = { value: bright };
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 dye; uniform float dyeAmount, bright;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        diffuseColor.rgb = min(diffuseColor.rgb * bright, vec3(1.0));
        float lum = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
        diffuseColor.rgb = mix(diffuseColor.rgb, dye * (0.12 + 1.25 * lum), dyeAmount);`)
      .replace('#include <opaque_fragment>', `
        outgoingLight += dye * 0.9 * pow(1.0 - saturate(dot(normalize(vViewPosition), normal)), 2.5);
        #include <opaque_fragment>`);
  };
}

async function loadFigure(m: CreepModel): Promise<Figure> {
  const gltf = await new GLTFLoader().loadAsync(`/models/${m.file}.glb`), object = new THREE.Group(), mixer = new THREE.AnimationMixer(gltf.scene);
  object.add(gltf.scene);
  const show = (name: string) => {
    const clip = gltf.animations.find((a) => a.name === name);
    if (!clip) throw new Error(`${m.file} has no animation ${name}`);
    return (f: number) => {
      mixer.stopAllAction();
      const action = mixer.clipAction(clip).play();
      action.time = f * clip.duration;
      mixer.update(0);
    };
  };
  const hips = m.hips ? gltf.scene.getObjectByName(m.hips) : null;
  if (hips === undefined) throw new Error(`${m.file} has no ${m.hips}`);
  const walk = show(m.walk), death = show(m.death);
  return {
    object,
    walk(f) { gltf.scene.position.set(0, 0, 0); walk(f); },
    die(f) {
      death(f ** 1.3 * m.fall);
      if (!hips) return;
      // Falling moves the body away from its place; keep the hips where they were.
      gltf.scene.position.set(0, 0, 0);
      object.updateWorldMatrix(true, true);
      const at = object.worldToLocal(hips.getWorldPosition(new THREE.Vector3()));
      gltf.scene.position.set(-at.x, 0, -at.z);
    },
  };
}

function creepSheet(kind: number, figure: Figure, amount: number, bright: number): string {
  const look = CREEP_LOOKS[kind], color = { value: new THREE.Color() }, scene = new THREE.Scene(), { object } = figure;
  addLights(scene, 4);
  scene.add(shadowCatcher(0.5), object);
  const box = new THREE.Box3().setFromObject(object, true);
  object.scale.setScalar(look.tall / HEIGHT_UNIT / (box.max.y - box.min.y));
  object.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    o.castShadow = o.receiveShadow = true;
    o.frustumCulled = false;
    const dyed = (old: THREE.Material) => {
      if (!(old instanceof THREE.MeshStandardMaterial)) return old;
      const material = old.clone();
      material.metalness = 0;
      material.roughness = 0.75;
      dye(material, color, amount, bright);
      return material;
    };
    o.material = Array.isArray(o.material) ? o.material.map(dyed) : dyed(o.material);
  });
  return sheet(WALK + DEATH, ELEMENTS.length * DIRECTIONS.length, look, scene, (column, row) => {
    const [dx, dy] = DIRECTIONS[row % DIRECTIONS.length];
    color.value.set(ELEMENTS[Math.floor(row / DIRECTIONS.length)].color);
    object.rotation.y = Math.atan2(dx, dy);
    if (column < WALK) figure.walk(column / WALK); else figure.die((column - WALK + 1) / DEATH);
  });
}

function towerSheet(): string {
  const scene = new THREE.Scene(), place = new THREE.Group();
  addLights(scene, 4);
  scene.add(shadowCatcher(0.45), place);
  return sheet(TOWER_FRAMES * 3, TOWERS.length, TOWER, scene, (column, kind) => {
    place.clear();
    place.add(tower(kind, Math.floor(column / TOWER_FRAMES), (column % TOWER_FRAMES) / TOWER_FRAMES));
  });
}

function gatePicture(color: number): string {
  const scene = new THREE.Scene();
  addLights(scene, 4);
  scene.add(shadowCatcher(0.45), gate(color));
  return sheet(1, 1, GATE, scene, () => {});
}

function runeStonePicture(): string {
  const scene = new THREE.Scene(), stone = runeStone();
  addLights(scene, 4);
  scene.add(stone);
  return sheet(RUNE_FRAMES, 1, RUNE_STONE, scene, (column) => { stone.rotation.y = (column / RUNE_FRAMES) * Math.PI * 2; });
}

const pictures: Record<string, () => string | Promise<string>> = {
  'gate-in': () => gatePicture(0xff7a3a),
  'gate-out': () => gatePicture(0x5f9cff),
  'rune-stone': runeStonePicture,
  towers: towerSheet,
};
MODELS.forEach((m, kind) => { pictures[`creep-${kind}`] = async () => creepSheet(kind, await loadFigure(m), m.dye, m.bright ?? 1); });
pictures[`creep-${GOLEM}`] = () => creepSheet(GOLEM, golem(), 0.72, 1);
for (const size of MAP_SIZES) pictures[`ground-${size}`] = () => groundPicture(renderer, size);
Object.assign(window, { pictures });
