// Runs in Chrome: builds the 3D scenes and returns pictures as data URLs.
import * as THREE from 'three';
import { CREEP_LOOKS, DEATH, DIRECTIONS, GATE, ICE, ICE_KINDS, METEOR, METEOR_FRAMES, RUNE_FRAMES, RUNE_STONE, SCALE, SPIKE, SPIKE_KINDS, TOWER, TOWER_FRAMES, WALK, type Frame } from '../../client/sheets.ts';
import { ELEMENTS, TOWERS } from '../../shared/data.ts';
import { MAP_SIZES } from '../../shared/map.ts';
import { creature } from './figures.ts';
import { groundPicture } from './ground.ts';
import { creepIcons, favicon, framePicture, icons, towerIcons } from './icons.ts';
import { addLights, camera, createRenderer, shadowCatcher } from './studio.ts';
import { titlePicture } from './title.ts';
import { crystals, gate, meteor, runeStone, spikes, tower } from './towers.ts';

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

async function creepSheet(kind: number): Promise<string> {
  const scene = new THREE.Scene(), c = await creature(kind);
  addLights(scene, 4);
  scene.add(shadowCatcher(0.5), c.object);
  return sheet(WALK + DEATH, ELEMENTS.length * DIRECTIONS.length, CREEP_LOOKS[kind], scene, (column, row) => {
    const [dx, dy] = DIRECTIONS[row % DIRECTIONS.length];
    c.color.set(ELEMENTS[Math.floor(row / DIRECTIONS.length)].color);
    c.object.rotation.y = Math.atan2(dx, dy);
    if (column < WALK) c.walk(column / WALK); else c.die((column - WALK + 1) / DEATH);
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
  const back = new THREE.Group().add(shadowCatcher(0.45), gate(color, false)), front = gate(color, true);
  scene.add(back, front);
  return sheet(2, 1, GATE, scene, (column) => { back.visible = !column; front.visible = !!column; });
}

function runeStonePicture(): string {
  const scene = new THREE.Scene(), stone = runeStone();
  addLights(scene, 4);
  scene.add(stone);
  return sheet(RUNE_FRAMES, 1, RUNE_STONE, scene, (column) => { stone.rotation.y = (column / RUNE_FRAMES) * Math.PI * 2; });
}

function meteorPicture(): string {
  const scene = new THREE.Scene(), rock = meteor();
  addLights(scene, 4);
  scene.add(rock);
  return sheet(METEOR_FRAMES, 1, METEOR, scene, (column) => { rock.rotation.set((column / METEOR_FRAMES) * Math.PI * 2, 0.4, 0); });
}

/** A few objects next to each other, with their shadows. */
function objects(count: number, frame: Frame, make: (kind: number) => THREE.Object3D): string {
  const scene = new THREE.Scene(), place = new THREE.Group();
  addLights(scene, 4);
  scene.add(shadowCatcher(0.3), place);
  return sheet(count, 1, frame, scene, (column) => { place.clear(); place.add(make(column)); });
}

const pictures: Record<string, () => string | Promise<string>> = {
  'gate-in': () => gatePicture(0xff7a3a),
  'gate-out': () => gatePicture(0x5f9cff),
  'rune-stone': runeStonePicture,
  meteor: meteorPicture,
  ice: () => objects(ICE_KINDS, ICE, (kind) => { const c = crystals(0x8fdcff, kind * 1.7); c.scale.y = 0.75 + (kind % 3) * 0.2; return c; }),
  spikes: () => objects(SPIKE_KINDS, SPIKE, spikes),
  towers: towerSheet,
  icons: () => icons(renderer),
  'icons-towers': () => towerIcons(renderer),
  'icons-creeps': () => creepIcons(renderer),
  frame: () => framePicture(renderer),
  favicon: () => favicon(renderer),
  title: () => titlePicture(renderer),
};
CREEP_LOOKS.forEach((_, kind) => { pictures[`creep-${kind}`] = () => creepSheet(kind); });
for (const size of MAP_SIZES) pictures[`ground-${size}`] = () => groundPicture(renderer, size);
Object.assign(window, { pictures });
