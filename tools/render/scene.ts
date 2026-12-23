// Runs in Chrome: builds the 3D scenes and returns pictures as data URLs.
import * as THREE from 'three';
import { ANIMAL, ANIMAL_FRAMES, ANIMALS, CREEP_COLUMNS, CREEP_LOOKS, DEATH, DIRECTIONS, GATE, ICE, ICE_KINDS, METEOR, METEOR_FRAMES, RUNE_FRAMES, RUNE_STONE, SCALE, SPIKE, SPIKE_KINDS, TOWER, TOWER_FRAMES, WALK, type Frame } from '../../client/sheets.ts';
import { TOWERS } from '../../shared/data.ts';
import { MAP_SIZES } from '../../shared/map.ts';
import { animal } from './animals.ts';
import { creature } from './figures.ts';
import { groundPicture } from './ground.ts';
import { creepIcons, favicon, framePicture, icons, towerIcons } from './icons.ts';
import { addLights, camera, createRenderer, HEIGHT_UNIT, shadowCatcher } from './studio.ts';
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

/** Finds out first how much space the figure needs in all its poses. */
async function creepSheet(kind: number, element: number): Promise<{ url: string; frame: Frame & { low: number } }> {
  const scene = new THREE.Scene(), c = await creature(kind, element);
  addLights(scene, 4);
  scene.add(shadowCatcher(0.5), c.object);
  c.walk(0);
  c.object.updateWorldMatrix(true, true);
  const low = Math.max(0, Math.round(new THREE.Box3().setFromObject(c.object, true).min.y * HEIGHT_UNIT));
  const pose = (column: number, row: number) => {
    const [dx, dy] = DIRECTIONS[row];
    c.object.rotation.y = Math.atan2(dx, dy);
    if (column < WALK) c.walk(column / WALK); else c.die((column - WALK + 1) / DEATH);
  };
  const frame = measure(scene, pose);
  const lines = (WALK + DEATH) / CREEP_COLUMNS;
  return {
    url: sheet(CREEP_COLUMNS, DIRECTIONS.length * lines, frame, scene, (column, row) => pose(column + (row % lines) * CREEP_COLUMNS, Math.floor(row / lines))),
    frame: { ...frame, low },
  };
}

/** The smallest frame that holds every pose of a creep. */
function measure(scene: THREE.Scene, pose: (column: number, row: number) => void): Frame {
  const W = 420, H = 420, X = 210, Y = 300, canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext('2d', { willReadFrequently: true })!, cam = camera(-X, -Y, W, H);
  renderer.setSize(W, H);
  let left = W, right = 0, top = H, bottom = 0;
  for (let row = 0; row < DIRECTIONS.length; row++) {
    for (let column = 0; column < WALK + DEATH; column++) {
      pose(column, row);
      renderer.render(scene, cam);
      c.clearRect(0, 0, W, H);
      c.drawImage(renderer.domElement, 0, 0);
      const { data } = c.getImageData(0, 0, W, H);
      for (let i = 0; i < W * H; i++) {
        if (data[i * 4 + 3] < 12) continue;
        const x = i % W, y = Math.floor(i / W);
        left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y);
      }
    }
  }
  const width = right - left + 5, height = bottom - top + 5;
  if (!left || !top || right === W - 1 || bottom === H - 1 || width * SCALE * CREEP_COLUMNS > 8192) throw new Error(`too large: ${width} x ${height}`);
  return { width, height, anchorX: X - left + 2, anchorY: Y - top + 2 };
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

function animalPicture(): string {
  const scene = new THREE.Scene(), place = new THREE.Group();
  addLights(scene, 4);
  const shadow = shadowCatcher(0.4);
  scene.add(shadow, place);
  return sheet(ANIMAL_FRAMES, ANIMALS.length * DIRECTIONS.length, ANIMAL, scene, (column, row) => {
    const [dx, dy] = DIRECTIONS[row % DIRECTIONS.length];
    const kind = ANIMALS[Math.floor(row / DIRECTIONS.length)];
    shadow.visible = kind !== 'bird'; // it flies high above its shadow
    place.clear();
    place.add(animal(kind, column / ANIMAL_FRAMES));
    place.rotation.y = Math.atan2(dx, dy);
  });
}

/** A few objects next to each other, with their shadows. */
function objects(count: number, frame: Frame, make: (kind: number) => THREE.Object3D): string {
  const scene = new THREE.Scene(), place = new THREE.Group();
  addLights(scene, 4);
  scene.add(shadowCatcher(0.3), place);
  return sheet(count, 1, frame, scene, (column) => { place.clear(); place.add(make(column)); });
}

const pictures: Record<string, () => string | Promise<string | { url: string }>> = {
  'gate-in': () => gatePicture(0xff7a3a),
  'gate-out': () => gatePicture(0x5f9cff),
  'rune-stone': runeStonePicture,
  meteor: meteorPicture,
  ice: () => objects(ICE_KINDS, ICE, (kind) => { const c = crystals(0x8fdcff, kind * 1.7); c.scale.y = 0.75 + (kind % 3) * 0.2; return c; }),
  spikes: () => objects(SPIKE_KINDS, SPIKE, spikes),
  animals: animalPicture,
  towers: towerSheet,
  icons: () => icons(renderer),
  'icons-towers': () => towerIcons(renderer),
  'icons-creeps': () => creepIcons(renderer),
  frame: () => framePicture(renderer),
  favicon: () => favicon(renderer),
  title: () => titlePicture(renderer),
};
CREEP_LOOKS.forEach((row, kind) => row.forEach((_, element) => { pictures[`creep-${kind}-${element}`] = () => creepSheet(kind, element); }));
for (const size of MAP_SIZES) pictures[`ground-${size}`] = () => groundPicture(renderer, size);
Object.assign(window, { pictures });
