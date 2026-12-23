// The monsters: loads their models, colours them by element and scales them to their size in the game.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { CREEP_LOOKS } from '../../client/sheets.ts';
import { AIR, BOSS, DARK, EARTH, elementColor, FINAL_BOSS, FIRE, LIGHT, WATER } from '../../shared/data.ts';
import { citadel, infernal, leviathan, reaper, roc, seraph } from './bosses.ts';
import { HEADS, WEAPONS } from './gear.ts';
import { golem, type Figure } from './golem.ts';
import { HEIGHT_UNIT } from './studio.ts';

interface CreepModel {
  file: string;
  /** How much the element colours it. */
  dye: number;
  /** Share of the death animation in which the body moves. */
  fall?: number;
  /** KayKit figures move away while they fall; this keeps their hips in place. */
  hips?: boolean;
  /** Brightens models with dark colours. */
  bright?: number;
  /** Lifts it off the ground by this share of its height. */
  hover?: number;
  /** Light from inside. */
  glow?: number;
  /** Turns a model that does not look towards +z. */
  turn?: number;
  /** Meshes that are not shown, by a part of their name. */
  hide?: RegExp;
  /** Another amount of dye for some meshes. */
  dyes?: [RegExp, number][];
  /** Only for figures from the character packs: they get the proportions of adults, and gear from gear.ts. */
  adult?: { head?: string; right?: string; left?: string };
  /** Replaces the colours of materials, by name. */
  materials?: Record<string, number>;
}
const skeleton = { fall: 0.3, hips: true }, hero = { fall: 0.8, hips: true };
/** By creep kind and element, like CREEP_LOOKS. The bosses come after them. */
const MODELS: CreepModel[][] = [
  [{ file: 'demon', dye: 0.4, bright: 1.8 }, { file: 'fishman', dye: 0.3, bright: 1.3 }, { file: 'orc', dye: 0.5, bright: 1.3 }, { file: 'yeti', dye: 0.4, bright: 1.3 }, { file: 'hooded', dye: 0.4, hide: /Head|Throwable|1H_Crossbow|Knife/, adult: { head: 'archer' }, ...hero }, { file: 'ghoul', dye: 0.32, bright: 0.62, dyes: [[/Cloak/, 0.85]], adult: { head: 'skull' }, ...skeleton }],
  [{ file: 'raptor', dye: 0.65, bright: 3 }, { file: 'frog', dye: 0.7 }, { file: 'bull', dye: 0.7, bright: 4 }, { file: 'horse', dye: 0.5, bright: 1.6 }, { file: 'stag', dye: 0.6, bright: 2 }, { file: 'wolf', dye: 0.7, bright: 1.5 }],
  [{ file: 'drake', dye: 0.4, bright: 1.2 }, { file: 'piranha', dye: 0.65, bright: 2.5, hover: 0.5 }, { file: 'rat', dye: 0.7, bright: 3 }, { file: 'wasp', dye: 0.5, turn: -Math.PI / 2 }, { file: 'ghost', dye: 0.8, bright: 9, glow: 0.35 }, { file: 'bat', dye: 0.7, bright: 5 }],
  [{ file: 'barbarian', dye: 0.4, bright: 0.85, hide: /Head|Hat|Mug|1H_Axe|Shield/, adult: { head: 'raider' }, ...hero }, { file: 'crab', dye: 0.9, bright: 2 }, { file: 'giant', dye: 0.45, bright: 1.3 }, { file: 'hornet', dye: 0.5, bright: 1.3, materials: { Eye_White: 0x7a0400, Eye_Black: 0xffb020 } }, { file: 'knight', dye: 0.35, bright: 0.9, hide: /Head|Offhand|2H|Badge|Rectangle|Round/, adult: { head: 'knight' }, ...hero }, { file: 'warrior', dye: 0.04, bright: 1.02, hide: /Helmet|Cloak/, adult: { head: 'crown', right: 'blade', left: 'shield' }, ...skeleton }],
  [{ file: 'tribal', dye: 0.45, bright: 1.4 }, { file: 'squid', dye: 0.85, bright: 1.8 }, { file: 'mushroom', dye: 0.45, bright: 1.2 }, { file: 'alpaking', dye: 0.55, bright: 1.6 }, { file: 'mage', dye: 0.4, hide: /Head|Hat|Spellbook|Wand/, adult: { head: 'priest' }, ...hero }, { file: 'shaman', dye: 0.7, hide: /Hat/, dyes: [[/Skull|Jaw|Eyes/, 0.04]], adult: { head: 'antlers', right: 'staff' }, ...hero }],
];
const BOSSES: Record<number, () => Figure> = { [FIRE]: infernal, [WATER]: leviathan, [EARTH]: golem, [AIR]: roc, [LIGHT]: seraph, [DARK]: reaper };

/** Colours a model by element, but keeps its light and dark parts. Adds a coloured outline light. */
function dye(material: THREE.MeshStandardMaterial, color: THREE.Color, amount: number, bright: number, light: number): void {
  material.onBeforeCompile = (s) => {
    s.uniforms.dye = { value: color };
    s.uniforms.dyeAmount = { value: amount };
    s.uniforms.bright = { value: bright };
    s.uniforms.light = { value: light };
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 dye; uniform float dyeAmount, bright, light;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        diffuseColor.rgb = min(diffuseColor.rgb * bright, vec3(1.0));
        float lum = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
        diffuseColor.rgb = mix(diffuseColor.rgb, dye * (0.12 + 1.25 * lum), dyeAmount);`)
      .replace('#include <opaque_fragment>', `
        outgoingLight += dye * light + dye * 0.9 * pow(1.0 - saturate(dot(normalize(vViewPosition), normal)), 2.5);
        #include <opaque_fragment>`);
  };
}

/** How much longer the legs of the character packs get. */
const LEGS = 1.5;

/** The files hold two animations: walking and dying. */
async function loadFigure({ file, fall = 0.9, hips, hover, turn = 0, hide, adult, materials = {} }: CreepModel): Promise<Figure> {
  const gltf = await new GLTFLoader().loadAsync(`/models/${file}.glb`), object = new THREE.Group(), mixer = new THREE.AnimationMixer(gltf.scene);
  object.add(gltf.scene);
  gltf.scene.rotation.y = turn;
  const bone = (name: string) => gltf.scene.getObjectByName(THREE.PropertyBinding.sanitizeNodeName(name))!;
  gltf.scene.traverse((o) => {
    if (hide?.test(o.name) && o instanceof THREE.Mesh) o.visible = false;
    for (const m of o instanceof THREE.Mesh ? [o.material].flat() : []) if (materials[m.name] !== undefined) m.color.set(materials[m.name]);
  });
  const wear = (name: string, make: (g: THREE.Object3D) => void) => {
    const gear = new THREE.Group();
    make(gear);
    gear.traverse((o) => { o.userData.gear = true; });
    bone(name).add(gear);
  };
  if (adult?.head) wear('head', HEADS[adult.head]);
  if (adult?.right) wear('handslot.r', WEAPONS[adult.right]);
  if (adult?.left) wear('handslot.l', WEAPONS[adult.left]);
  /** Smaller head, longer legs. The animation knows nothing about it, so it is done again for every picture. */
  const grow = () => {
    if (!adult) return;
    bone('head').scale.setScalar(0.62);
    bone('spine').scale.set(1.04, 1.12, 1.04);
    bone('hips').position.y += 0.38 * (LEGS - 1);
    for (const side of ['l', 'r']) { bone(`upperleg.${side}`).scale.y = LEGS; bone(`foot.${side}`).scale.set(1, 1 / LEGS ** 0.5, 1); }
  };
  const show = (clip: THREE.AnimationClip) => (f: number) => {
    mixer.stopAllAction();
    const action = mixer.clipAction(clip).play();
    action.time = f * clip.duration;
    mixer.update(0);
    grow();
  };
  const [walk, death] = gltf.animations.map(show), middle = hips ? gltf.scene.getObjectByName('hips')! : null;
  let up = 0;
  if (hover !== undefined) {
    walk(0);
    object.updateWorldMatrix(true, true);
    const { min, max } = new THREE.Box3().setFromObject(object, true);
    up = (max.y - min.y) * hover - min.y;
  }
  return {
    object,
    walk(f) { gltf.scene.position.set(0, up, 0); walk(f); },
    die(f) {
      gltf.scene.position.y = up * (1 - 0.6 * f * f);
      death(f ** 1.3 * fall);
      if (!middle) return;
      gltf.scene.position.set(0, 0, 0);
      object.updateWorldMatrix(true, true);
      const at = object.worldToLocal(middle.getWorldPosition(new THREE.Vector3()));
      gltf.scene.position.set(-at.x, 0, -at.z);
    },
  };
}

/** Scales a figure to its height and makes its materials fit the game. */
function prepare(figure: Figure, tall: number, paint?: { color: number; dye: number; bright?: number; glow?: number; dyes?: [RegExp, number][] }): Figure {
  figure.walk(0);
  figure.object.updateWorldMatrix(true, true);
  // From the ground, so that flying creatures keep their distance to it
  figure.object.scale.setScalar(tall / HEIGHT_UNIT / new THREE.Box3().setFromObject(figure.object, true).max.y);
  figure.object.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    o.castShadow = o.receiveShadow = !(o.material instanceof THREE.MeshBasicMaterial);
    o.frustumCulled = false;
    if (!paint) return;
    const dyed = (old: THREE.Material) => {
      if (!(old instanceof THREE.MeshStandardMaterial)) return old;
      const material = old.clone();
      material.metalness = 0;
      material.roughness = 0.75;
      const gear = o.userData.gear, amount = gear ? 0 : paint.dyes?.find(([name]) => name.test(o.name))?.[1] ?? paint.dye;
      dye(material, new THREE.Color(paint.color), amount, gear ? 1 : paint.bright ?? 1, paint.glow ?? 0);
      return material;
    };
    o.material = Array.isArray(o.material) ? o.material.map(dyed) : dyed(o.material);
  });
  return figure;
}

/** A monster as it is in the game. */
export async function creature(kind: number, element: number): Promise<Figure> {
  const { tall } = CREEP_LOOKS[kind][element], color = elementColor(element);
  if (kind === FINAL_BOSS) return prepare(citadel(), tall);
  if (kind === BOSS) return prepare(BOSSES[element](), tall, element === EARTH ? { color, dye: 0.72 } : undefined);
  const m = MODELS[kind][element];
  return prepare(await loadFigure(m), tall, { ...m, color });
}

/** Any model in any colour, for the title picture. */
export async function actor(file: string, color: number, tall: number): Promise<Figure> {
  if (file === 'golem') return prepare(golem(), tall, { color, dye: 0.72 });
  const m = MODELS.flat().find((m) => m.file === file)!;
  return prepare(await loadFigure(m), tall, { ...m, color });
}
