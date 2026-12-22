// The monsters: loads their models, colours them by element and scales them to their size in the game.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { CREEP_LOOKS } from '../../client/sheets.ts';
import { golem, type Figure } from './golem.ts';
import { HEIGHT_UNIT } from './studio.ts';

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

export async function creature(kind: number): Promise<Figure & { color: THREE.Color }> {
  const m: CreepModel | undefined = MODELS[kind], figure = m ? await loadFigure(m) : golem(), color = { value: new THREE.Color() };
  const box = new THREE.Box3().setFromObject(figure.object, true);
  figure.object.scale.setScalar(CREEP_LOOKS[kind].tall / HEIGHT_UNIT / (box.max.y - box.min.y));
  figure.object.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    o.castShadow = o.receiveShadow = true;
    o.frustumCulled = false;
    const dyed = (old: THREE.Material) => {
      if (!(old instanceof THREE.MeshStandardMaterial)) return old;
      const material = old.clone();
      material.metalness = 0;
      material.roughness = 0.75;
      dye(material, color, m?.dye ?? 0.72, m?.bright ?? 1);
      return material;
    };
    o.material = Array.isArray(o.material) ? o.material.map(dyed) : dyed(o.material);
  });
  return { ...figure, color: color.value };
}
