// All towers by type, in the order of TOWERS.
import * as THREE from 'three';
import { MUZZLE } from '../../../client/sheets.ts';
import { ELEMENTS, TOWERS } from '../../../shared/data.ts';
import { HEIGHT_UNIT } from '../studio.ts';
import { abyss } from './abyss.ts';
import { air } from './air.ts';
import { blizzard } from './blizzard.ts';
import { crystal } from './crystal.ts';
import { dark } from './dark.ts';
import { earth } from './earth.ts';
import { eclipse } from './eclipse.ts';
import { fire } from './fire.ts';
import { hellfire } from './hellfire.ts';
import { light } from './light.ts';
import { lightning } from './lightning.ts';
import { magma } from './magma.ts';
import { plague } from './plague.ts';
import { sandstorm } from './sandstorm.ts';
import { steam } from './steam.ts';
import { sunlance } from './sunlance.ts';
import { swamp } from './swamp.ts';
import { tomb } from './tomb.ts';
import { water } from './water.ts';
import { wellspring } from './wellspring.ts';
import { wildfire } from './wildfire.ts';
import type { Model } from './kit.ts';

const MODELS: Model[] = [
  fire, water, earth, air, light, dark,
  steam, magma, wildfire, sunlance, hellfire,
  swamp, blizzard, wellspring, abyss,
  sandstorm, crystal, tomb,
  lightning, plague, eclipse,
];

/** `time` runs from 0 to 1. The light has the colour of the first element and comes from where shots start. */
export function tower(kind: number, level: number, time: number): THREE.Object3D {
  const g = new THREE.Group(), light = new THREE.PointLight(ELEMENTS[TOWERS[kind].elements[0]].color, 0.7 + level * 0.35, 2.4, 1.6);
  MODELS[kind][level](g, time);
  light.position.set(0.3, MUZZLE[kind][level][1] / HEIGHT_UNIT + 0.1, 0.3);
  return g.add(light);
}
