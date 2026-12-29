import { Application, Container, Graphics, Sprite, Text, type Texture } from 'pixi.js';
import {
  AIR, available, beats, BLAZE_SECONDS, BOOK_COST, bookBonus, BOOKS, BOSS, BOSS_POWERS, CATACLYSM, CATACLYSM_COOLDOWN, CATACLYSM_RADIUS, CATACLYSMS, CREEPS, DIFFICULTY, EARTH, elementColor, ELEMENTS, FINAL_BOSS, FIRE, isBoss, LEVEL_DAMAGE, levelCost, NEUTRAL, PICK_WAVES, SELL_REFUND, SPLASH_LIMIT, SWARM, WALKER, wardedAt,
  SPELL_COOLDOWN, SPELL_COST, SPELLS, TARGET_MODES, TICKS_PER_SECOND, TICKS_PER_SNAPSHOT, TOWERS, waveKind, WAVES, type Book, type Difficulty, type TargetMode,
} from '../shared/data.ts';
import { BUILD, createMap, MAP_SIZES, positionAt, TRACK, type GameMap } from '../shared/map.ts';
import {
  decodeSnapshot, type ClientMessage, type ServerMessage, type Snapshot, type TowerView,
  type Phase,
} from '../shared/protocol.ts';
import { createArt, creepLift, restyle, uploadCreeps, WARD_RING } from './art.ts';
import { Effects, MEND_MS } from './effects.ts';
import { DRUM_SECONDS, ROAR_AT } from './recipes.ts';
import {
  getVolume, mixSounds, play, playBoss, playDrums, playPlacing, playShot, playUpgrade, setVolume, startSound, stopBoss,
} from './sound.ts';
import { Powers } from './powers.ts';
import { CREEP_LOOKS, DIRECTIONS, MUZZLE, TOWER_FRAME_MS, TOWER_FRAMES, WALK, type CreepLook } from './sheets.ts';
import { colourOf } from './colours.ts';
import { Grips, type Victim } from './grips.ts';
import { diamond, Terrain } from './terrain.ts';
import { Vortex } from './vortex.ts';
import { Cottage } from './cottage.ts';
import { Forest } from './forest.ts';
import { Gates } from './gates.ts';
import { showIntro } from './intro.ts';
import { showResult, type Ending } from './result.ts';
import { SPELL_COLOR, Spells } from './spells.ts';
import { closeCard, endCard, inspected, openCard, setHealth, setMaxHp } from './creep-card.ts';
import { getStyle, isDark, onStyle, setStyle, STYLES, type Style } from './style.ts';
import { creepIcon, creepName, el, elementIcon, icon, key, price, row, towerIcon, type Item } from './ui.ts';
import { CIRCLE_H, CIRCLE_W, css, HALF_H, HALF_W, screenX, screenY, shade, UNIT } from './view.ts';

const TICK_MS = 1000 / TICKS_PER_SECOND;
/** Draw this far in the past, so there is always a newer snapshot to move towards. */
const DELAY_TICKS = TICKS_PER_SNAPSHOT + 1.5;

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

// Before the graphics load, and only into empty fields: people start typing while they wait.
const nameInput = $<HTMLInputElement>('name'), passwordInput = $<HTMLInputElement>('password');
nameInput.value ||= localStorage.getItem('lan-td-name') ?? '';
passwordInput.value ||= localStorage.getItem('lan-td-password') ?? '';

const app = new Application();
await app.init({ resizeTo: window, background: 0x0b0e13, antialias: true, autoDensity: true, resolution: devicePixelRatio, preference: 'webgl' });
document.body.prepend(app.canvas);

const art = await createArt(app.renderer);
const world = new Container();
// Towers, creeps and decoration share a layer, sorted from back to front.
const marks = new Graphics(), things = new Container({ sortableChildren: true }), healthBars = new Graphics();
// Glow of the towers, the gates and the vortex; one additive layer, so that it stays one draw call
const lights = new Container();
lights.blendMode = 'add';
const vortex = new Vortex(things, lights, art);
const effects = new Effects(art), gates = new Gates(things, lights, art), cottage = new Cottage(lights, art, effects);
const forest = new Forest(things, lights, art), terrain = new Terrain(gates, cottage, vortex, forest);
const spells = new Spells(things, art, effects);
// Names of the towers in the showcase
const names = new Container();
const powers = new Powers(art, effects, (name, x, y) => { if (!showcase && onScreen(x, y)) play(name, { pan: side(x), gap: 90, vary: 0.1 }); });
/** The rings of the wards, on the ground under all creeps. Squeezed as a whole, so that each ring can turn. */
const wards = new Container();
wards.scale.y = 0.5;
/** Whose tower it is: an edge in the player's colour on the ground. And while placing one, where it may stand. */
const owners = new Graphics(), spots = new Graphics();
world.addChild(terrain.layer, spots, owners, spells.ground, powers.ground, wards, marks, things, cottage.smoke, lights, effects.layer, healthBars, spells.air, forest.air, gates.air, names);
app.stage.addChild(world);

function nameTag(text: string, x: number, y: number, size = 15): Text {
  const t = new Text({ text, resolution: 3, style: { fontFamily: 'Alegreya Sans', fontSize: size + 1, fontWeight: '800', fill: 0xffffff, stroke: { color: 0x0b0e13, width: 4 } } });
  t.anchor.set(0.5);
  t.position.set(x, y);
  return t;
}

function stand(texture: Texture): Sprite {
  const s = new Sprite(texture);
  things.addChild(s);
  return s;
}

// ---- state from the server

let ws: WebSocket;
let map: GameMap | null = null;
let me = -1;
let state: Extract<ServerMessage, { t: 'state' }> | null = null;
let towers = new Map<number, TowerView>();
let snapshots: Snapshot[] = [];
/** performance.now() minus server time; follows the fastest recent delivery. */
let clockOffset = Infinity;
let playedShotsUntil = -1;
let waveElements: number[] = [];
let stress = false;
/** The server allows the showcase, and whether it is on. */
let test = false, showcase = false;
/** Free towers, and creeps on request. */
let sandbox = false;
let namesShown = true;
let addresses: string[] = [];
let building = -1; // tower kind being placed
let selected = -1; // tower id
let casting = -1; // spell being aimed
let shopOpen = false;
/** Phase of the last state; empty at first. */
let introducedIn: Phase | '' = '';
let changingElement = false;
let hover: { x: number; y: number } | null = null;
/** Where the mouse is on the screen. */
let mouse = { x: 0, y: 0 }, pointing = false;

const send = (m: ClientMessage) => ws.send(JSON.stringify(m));

/** `?p=2` lets several tabs of one browser act as different players. */
const storageKey = `lan-td-key${new URLSearchParams(location.search).get('p') ?? ''}`;
function playerKey(): string {
  let key = localStorage.getItem(storageKey);
  if (!key) {
    // crypto.randomUUID() is unavailable here: plain http is not a secure context.
    key = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
    localStorage.setItem(storageKey, key);
  }
  return key;
}

function connect(name: string): void {
  let final = false;
  // Behind a tunnel the page comes over https, and browsers then refuse plain ws.
  ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}`);
  ws.binaryType = 'arraybuffer';
  ws.onopen = () => { showMessage(''); send({ t: 'hello', name, key: playerKey(), password: passwordInput.value }); };
  ws.onmessage = (e) => {
    if (e.data instanceof ArrayBuffer) { addSnapshot(decodeSnapshot(e.data)); return; }
    const m = JSON.parse(e.data) as ServerMessage;
    if (m.t === 'full') { final = true; showMessage('No room left', 'All plots are taken.'); }
    else if (m.t === 'kicked') { final = true; showMessage('Removed', 'The host removed you from this game.'); }
    else if (m.t === 'locked') { final = true; askPassword(m.wait); }
    else if (m.t === 'welcome') welcome(m);
    else if (m.t === 'tower') { setTower(m.tower); updateBar(); }
    else if (m.t === 'sold') { removeTower(m.id); updateBar(); }
    else if (m.t === 'creep') setMaxHp(m.id, m.maxHp);
    else if (m.t === 'wave') waveStarts(m.wave, 2.7);
    else if (m.t === 'cast') showCast(m);
    else if (m.t === 'combine') showCombination(m);
    else { const before = state; state = m; if (before) announce(before, m); updateHud(); }
  };
  ws.onclose = () => {
    if (final) return;
    showMessage('Connection lost', 'Trying again...');
    setTimeout(() => connect(name), 1000);
  };
}

function welcome(m: Extract<ServerMessage, { t: 'welcome' }>): void {
  me = m.you;
  $('title').hidden = true;
  ({ waveElements, stress, test, showcase, sandbox, addresses } = m);
  // Players from outside cannot use the addresses of the local network.
  if (location.protocol === 'https:') addresses = [location.origin];
  map = createMap(m.size);
  terrain.setMap(map);
  effects.clear();
  spells.clear();
  snapshots = [];
  clockOffset = Infinity;
  playedShotsUntil = -1;
  building = selected = casting = -1;
  changingElement = shopOpen = false;
  barContent = pickContent = lobbyContent = spellContent = '';
  closeCard();
  updateSandbox();
  showResult(null);
  towers = new Map();
  for (const s of towerSprites.values()) s.destroy();
  towerSprites.clear();
  for (const s of towerLights.values()) s.destroy();
  towerLights.clear();
  risen.clear();
  for (const c of corpses.splice(0)) c.sprite.destroy();
  for (const c of creeps.values()) { c.sprite.destroy(); c.ring.destroy(); grips.drop(c); }
  creeps.clear();
  m.towers.forEach(setTower);
  for (const l of names.removeChildren()) l.destroy();
  if (showcase) for (const t of m.towers) if (t.level === 1) names.addChild(nameTag(TOWERS[t.kind].name, screenX(t.x, t.y), screenY(t.x, t.y) + 24));
  state = null;
  needsCentering = true;
  for (const id of ['top', 'left', 'mini']) $(id).hidden = false;
  $('perf').hidden = !stress || showcase;
}

function addSnapshot(s: Snapshot): void {
  if (snapshots.at(-1)?.tick === s.tick) return; // the game is paused
  snapshots.push(s);
  if (snapshots.length > 8) snapshots.shift();
  const offset = performance.now() - s.tick * TICK_MS;
  // A big step means that the game was paused or stalled, not that one message was slow.
  clockOffset = offset - clockOffset > 500 ? offset : Math.min(offset, clockOffset + 0.5);
}

// ---- map and towers

const towerSprites = new Map<number, Sprite>(), towerLights = new Map<number, Sprite>();
/** When a tower got its last level; it grows out of the ground for a moment. */
const risen = new Map<number, number>();
const RISE_MS = 320;
function setTower(t: TowerView): void {
  const before = towers.get(t.id);
  towers.set(t.id, t);
  let s = towerSprites.get(t.id);
  const x = screenX(t.x, t.y), y = screenY(t.x, t.y);
  if (!s) {
    s = stand(art.towers[t.kind][t.level][0]);
    s.position.set(x, y);
    s.zIndex = t.x + t.y;
    towerSprites.set(t.id, s);
    const light = new Sprite(art.cloud); // softer than `glow`, whose bright middle would look like a disc
    light.anchor.set(0.5);
    light.tint = ELEMENTS[TOWERS[t.kind].elements[0]].color;
    lights.addChild(light);
    towerLights.set(t.id, light);
  }
  const [right, up] = MUZZLE[t.kind][t.level];
  towerLights.get(t.id)!.position.set(x + right, y - up);
  if (!state) return; // part of the welcome message, not news
  const color = ELEMENTS[TOWERS[t.kind].elements[0]].color, now = performance.now();
  if (!before || before.level < t.level) {
    if (before) risen.set(t.id, now);
    if (before && t.level === 2) effects.ascend(t.kind, x, y, right, up, now);
    effects.ring(x, y, before ? 1.1 : 0.8, color, now, 400);
    effects.spark(x, y - 12, before ? 0xffe08a : 0xa09a8c, before ? 14 : 8, now);
    if (t.owner === me) { if (before) playUpgrade(t.kind, t.level, side(x)); else playPlacing(t.kind, side(x)); }
  }
}

function removeTower(id: number): void {
  const t = towers.get(id);
  if (t?.owner === me) play('sell');
  if (t) effects.spark(screenX(t.x, t.y), screenY(t.x, t.y) - 10, 0xffd36b, 12, performance.now());
  towers.delete(id);
  towerSprites.get(id)?.destroy();
  towerSprites.delete(id);
  towerLights.get(id)?.destroy();
  towerLights.delete(id);
  risen.delete(id);
  if (selected === id) selected = -1;
}

/** Draws the edges around the towers. Not needed alone, and in the showcase the towers belong to nobody in particular. */
let ownersShown = '';
function drawOwners(): void {
  const show = state && !showcase && !stress && state.players.length > 1;
  const edges = show ? [...towers.values()].map((t) => [t.x, t.y, colourOf(state!.players, t.owner, me)]) : [];
  const content = edges.join();
  if (content === ownersShown) return;
  ownersShown = content;
  owners.clear();
  for (const [x, y, color] of edges) {
    diamond(owners, x, y, 1).fill({ color, alpha: 0.45 }).stroke({ width: 3.5, color: 0x0b0e13, alpha: 0.4 });
    diamond(owners, x, y, 1).stroke({ width: 2, color });
  }
}

/** Free tiles where this player may build light up, everything else gets darker. */
let spotsShown = '';
function drawSpots(m: GameMap): void {
  const on = building >= 0 && state;
  const taken = new Set(on ? [...towers.values()].map((t) => t.y * m.dim + t.x) : []);
  const closed = new Set(on ? state!.players.filter((p, i) => p.online && i !== me).map((p) => p.plot) : []);
  const content = on ? JSON.stringify([m.size, [...taken], [...closed]]) : '';
  if (content === spotsShown) return;
  spotsShown = content;
  spots.clear();
  if (!on) return;
  m.tile.forEach((tile, i) => {
    if (tile !== BUILD || taken.has(i)) return;
    const open = !closed.has(m.plot[i]);
    diamond(spots, i % m.dim, Math.floor(i / m.dim), open ? 1 : 0).fill(open ? { color: 0xeaffd8, alpha: 0.2 } : { color: 0x0b0e13, alpha: 0.4 });
  });
}

// ---- camera

let needsCentering = false;
let keepOwnPlot = false;
const clampZoom = (z: number) => Math.max(0.25, Math.min(3, z));

function lookAt(x: number, y: number): void {
  world.position.set(app.screen.width / 2 - screenX(x, y) * world.scale.x, app.screen.height / 2 - screenY(x, y) * world.scale.y);
}
function showWholeMap(m: GameMap): void {
  // Leave room for the bars at the top and bottom.
  world.scale.set(clampZoom(Math.min(app.screen.width / HALF_W, (app.screen.height - 140) / HALF_H) / (2 * m.dim)));
  lookAt((m.dim - 1) / 2, (m.dim - 1) / 2);
}
function showOwnPlot(): void {
  if (!state) return;
  const { x, y } = terrain.plotCentre(state.players[me].plot);
  world.scale.set(1);
  lookAt(x, y);
}

const canvas = app.canvas;
/** `creep` is the one under the mouse when it was pressed, because it walks on until the button is up again. */
let drag: { x: number; y: number; moved: boolean; house: boolean; creep: number } | null = null;
/** Hands are not steady: a press on the cottage stays a click for longer than elsewhere. */
const STEADY = 6, STEADY_HOUSE = 40;
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('pointerdown', (e) => {
  drag = { x: e.clientX, y: e.clientY, moved: false, house: atCottage(e.clientX, e.clientY), creep: creepUnder(e.clientX, e.clientY) };
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', (e) => {
  hover = tileAt(e.clientX, e.clientY);
  mouse = { x: e.clientX, y: e.clientY };
  pointing = true;
  if (!drag) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  if (!drag.moved && Math.hypot(dx, dy) < (drag.house ? STEADY_HOUSE : STEADY)) return;
  drag = { x: e.clientX, y: e.clientY, moved: true, house: false, creep: -1 };
  world.position.set(world.x + dx, world.y + dy);
});
canvas.addEventListener('pointerup', (e) => {
  // It only opens, so that a double click does not close it again.
  if (drag?.house && e.button === 0) { shopOpen = true; building = -1; updateBar(); }
  else if (drag && !drag.moved) click(e.button, e.clientX, e.clientY, drag.creep);
  drag = null;
});
canvas.addEventListener('pointerleave', () => { pointing = false; });
canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  const before = world.scale.x, after = clampZoom(before * Math.exp(-e.deltaY * 0.0015));
  world.position.set(
    e.clientX - ((e.clientX - world.x) * after) / before,
    e.clientY - ((e.clientY - world.y) * after) / before,
  );
  world.scale.set(after);
}, { passive: false });

/** Tile coordinates of a point on the screen, not rounded. */
function groundAt(px: number, py: number): { x: number; y: number } {
  const a = (px - world.x) / world.scale.x / HALF_W, b = (py - world.y) / world.scale.y / HALF_H;
  return { x: (a + b) / 2, y: (b - a) / 2 };
}
function tileAt(px: number, py: number): { x: number; y: number } {
  const { x, y } = groundAt(px, py);
  return { x: Math.round(x), y: Math.round(y) };
}
/** The tower drawn at a point on the screen, including the part that stands in front of other tiles. */
function towerUnder(px: number, py: number): TowerView | undefined {
  const x = (px - world.x) / world.scale.x, y = (py - world.y) / world.scale.y;
  let best: TowerView | undefined;
  for (const t of towers.values()) {
    const dx = Math.abs(x - screenX(t.x, t.y)), up = screenY(t.x, t.y) - y;
    if (dx < 16 && up > -10 && up < MUZZLE[t.kind][t.level][1] + 12 && (!best || t.x + t.y > best.x + best.y)) best = t;
  }
  return best;
}
/**
 * The creep at a point on the screen, or -1. They are small and walk, so close is enough, but not in front of a tower:
 * towers are clicked far more often.
 */
function creepUnder(px: number, py: number): number {
  if (building >= 0 || casting >= 0) return -1;
  const x = (px - world.x) / world.scale.x, y = (py - world.y) / world.scale.y, reach = 13 / world.scale.x, tower = towerUnder(px, py);
  let best = -1, closest = 1;
  for (const [id, { sprite: s, look }] of creeps) {
    if (tower && tower.x + tower.y > s.zIndex) continue;
    const width = look.tall * (look.long ? 0.6 : 0.4), middle = s.y - (look.tall + look.low) / 2, height = (look.tall - look.low) / 2 + 4;
    const away = Math.hypot((x - s.x) / (tower ? width : Math.max(width, reach)), (y - middle) / (tower ? height : Math.max(height, reach)));
    if (away < closest) [best, closest] = [id, away];
  }
  return best;
}
function towerAt(x: number, y: number): TowerView | undefined {
  return [...towers.values()].find((t) => t.x === x && t.y === y);
}

/** Where something is on the screen, from left (-1) to right (1). */
const side = (x: number): number => ((world.x + x * world.scale.x) / app.screen.width) * 2 - 1;

/** Test mode: a click makes a thing heard. A second click on a tower is its upgrade. */
let demo = 0;
function listen(tower: TowerView | undefined, hit: ShownCreep | undefined): void {
  clearTimeout(demo);
  stopBoss();
  shakeUntil = 0;
  if (tower) {
    const pan = side(screenX(tower.x, tower.y));
    if (tower.id === selected) { playUpgrade(tower.kind, Math.max(1, tower.level), pan); return; }
    playPlacing(tower.kind, pan);
    if (!TOWERS[tower.kind].aura) demo = window.setTimeout(() => playShot(tower.kind, tower.level, pan), 2000);
    return;
  }
  if (!hit) return;
  if (isBoss(hit.kind)) { playDrums(2.7); bossEntrance(hit.element, 2.7); } else play(`death${hit.kind}-${hit.element}`, { pan: side(hit.sprite.x) });
}

/** Whether a click there goes to the cottage. */
const atCottage = (px: number, py: number): boolean => casting < 0 && hasCottage() && cottage.contains((px - world.x) / world.scale.x, (py - world.y) / world.scale.y);

function click(button: number, px: number, py: number, pressed: number): void {
  if (button === 2) { building = selected = casting = -1; closeCard(); updateBar(); return; }
  if (button !== 0 || !state || !map) return;
  if (casting >= 0) {
    send({ t: 'cast', spell: casting, level: sandboxLevel, ...groundAt(px, py) });
    casting = -1;
    updateBar();
    return;
  }
  // While building only the tile counts, so that tall towers do not block the tiles behind them.
  const at = tileAt(px, py);
  if (state.phase === 'waiting' && !stress) {
    const plot = map.plot[at.y * map.dim + at.x];
    if (at.x >= 0 && at.x < map.dim && plot >= 0) send({ t: 'plot', plot });
    return;
  }
  const creep = creeps.get(pressed), tower = building >= 0 ? towerAt(at.x, at.y) : creep ? undefined : towerUnder(px, py);
  if (showcase) listen(tower, creep);
  closeCard();
  if (creep) {
    openCard(pressed, creep.kind, creep.element, state.cottage, snapshots.at(-1)?.health[snapshots.at(-1)!.index.get(pressed) ?? -1] ?? 0);
    send({ t: 'inspect', id: pressed });
  }
  if (tower) { selected = tower.id; building = -1; }
  else if (building >= 0) send({ t: 'build', kind: building, ...at });
  else selected = -1;
  updateBar();
}

const PAN: Record<string, [number, number]> = { ArrowLeft: [80, 0], ArrowRight: [-80, 0], ArrowUp: [0, 80], ArrowDown: [0, -80] };
addEventListener('keydown', (e) => {
  if (!map || e.target instanceof HTMLInputElement) return;
  const kind = buildable()[Number(e.key) - 1];
  const pressedKey = e.key.toLowerCase(), spell = spellKeys().find(([k]) => k === pressedKey)?.[1];
  if (kind !== undefined) { building = building === kind ? -1 : kind; selected = casting = -1; }
  else if (pressedKey === 's' && selected >= 0) send({ t: 'sell', id: selected });
  else if (spell !== undefined && hasCottage()) aim(spell);
  else if (pressedKey === 'g' && !$('hurry').hidden) send({ t: 'hurry' });
  else if (pressedKey === 'b' && hasCottage()) shopOpen = !shopOpen;
  else if (e.key === 'u' && selected >= 0) send({ t: 'upgrade', id: selected });
  else if (e.key === 't' && selected >= 0) nextMode();
  else if (e.key === 'Escape') { building = selected = casting = -1; closeCard(); changingElement = shopOpen = false; updatePick(); }
  else if (e.key === 'n' && showcase) names.visible = namesShown = !namesShown;
  else if (e.key === 'f') $('perf').hidden = !$('perf').hidden;
  else if (PAN[e.key]) world.position.set(world.x + PAN[e.key][0], world.y + PAN[e.key][1]);
  else if (e.key === ' ') {
    e.preventDefault();
    keepOwnPlot = !keepOwnPlot;
    if (keepOwnPlot) showOwnPlot(); else showWholeMap(map);
  } else return;
  updateBar();
});

// ---- HUD

let message = '';
function showMessage(title: string, text = ''): void {
  if (message === title + text) return;
  message = title + text;
  const e = $('message');
  e.hidden = !title;
  e.replaceChildren(el('h2', 'golden', title), ...(text ? [el('p', '', text)] : []));
}

function button(label: Item | Item[], onClick: () => void, on = false, disabled = false): HTMLButtonElement {
  const b = el('button', on ? 'on' : '', ...[label].flat());
  b.disabled = disabled;
  b.onclick = () => { onClick(); b.blur(); updateBar(); };
  return b;
}

const MODE_NAME: Record<TargetMode, string> = { exit: 'closest to exit', strong: 'strongest', near: 'nearest' };

const buildable = (): number[] =>
  TOWERS.map((_, k) => k).filter((k) => state && (stress || sandbox || (state.phase === 'running' && available(k, state.players[me].elements))));
const mayUse = (t: TowerView) => t.owner === me || !state!.players[t.owner].online;

function nextMode(): void {
  const t = towers.get(selected);
  if (t) send({ t: 'mode', id: t.id, mode: TARGET_MODES[(TARGET_MODES.indexOf(t.mode) + 1) % TARGET_MODES.length] });
}

function describe(kind: number, level: number, owner = me): string {
  const k = TOWERS[kind], damage = k.damage * LEVEL_DAMAGE[level], effect = k.slow ?? k.weaken ?? k.aura?.bonus;
  return [
    k.damage && `${damage.toFixed(damage < 20 ? 1 : 0)} damage every ${+(k.cooldown / (1 + bookOf(owner, 'speed'))).toFixed(2)} s`,
    effect && `effect ${Math.round(effect[level] * 100)}%`,
    k.stun && `${k.stun[level]} s stun`,
    `range ${+(k.range + bookOf(owner, 'range')).toFixed(1)}`,
  ].filter(Boolean).join(', ');
}

const hasCottage = (): boolean => !!state && state.cottage && state.phase === 'running' && !showcase;
/** Q, W, E: the spells of the own elements, in the order they were chosen; R: Cataclysm. The sandbox has all of them. */
function spellKeys(): [key: string, spell: number][] {
  const own = sandbox ? ELEMENTS.map((_, i) => i) : state?.players[me].elements ?? [];
  return [...own.map((e, i): [string, number] => ['qweasd'[i], e]), ['r', CATACLYSM]];
}
/** Sandbox: the level at which spells are cast, 1 to 3. */
let sandboxLevel = 3;
const levelOf = (spell: number): number => (sandbox && spell !== CATACLYSM ? sandboxLevel : state!.players[me].spells[spell]);
const radiusOf = (spell: number): number => (spell === CATACLYSM ? CATACLYSM_RADIUS : SPELLS[spell].radius[levelOf(spell) - 1]);
/** Picks a spell to cast with the next click. */
function aim(spell: number): void {
  const wait = state!.players[me].waits[spell], known = levelOf(spell) > 0;
  if (!known) shopOpen = true;
  casting = known && wait === 0 && casting !== spell ? spell : -1;
  building = selected = -1;
}

let spellContent = '';
/** There is a spell the player could learn now. */
let news = false;
/** The spells a player has, and the shop. */
function updateSpells(): void {
  if (!state) return;
  const open = hasCottage(), { spells: levels, waits, gold, book, elements } = state.players[me];
  $('spells').hidden = !open;
  $('spells').classList.toggle('many', sandbox);
  shopOpen &&= open;
  $('shop').hidden = !shopOpen;
  const canLearn = SPELLS.map((_, i) => elements.includes(i) && gold >= (SPELL_COST[levels[i]] ?? Infinity));
  const canStudy = (Object.keys(BOOKS) as Book[]).map((b) => (!book || book.kind === b || sandbox) && gold >= (BOOK_COST[book?.kind === b ? book.level : 0] ?? Infinity));
  news = open && !sandbox && canLearn.some((can, i) => can && !levels[i]);
  const content = JSON.stringify([open, shopOpen, levels, waits, casting, sandboxLevel, sandbox, elements, canLearn, book, canStudy, news]);
  if (content === spellContent) return;
  spellContent = content;
  // The countdown rebuilds the buttons every second, so they react to pressing, not to a complete click.
  const pressed = (b: HTMLButtonElement, action: () => void) => { b.onclick = null; b.onpointerdown = () => { action(); updateBar(); }; return b; };
  const house = pressed(button([key('B'), icon('cottage'), el('div', 'tip', el('b', '', "Wizard's cottage"), el('span', '', 'Learn and improve spells, or study a book.'))], () => {}, shopOpen), () => { shopOpen = !shopOpen; });
  if (news) house.classList.add('news');
  const choose = el('div', 'levels', ...['I', 'II', 'III'].map((name, l) => pressed(button(name, () => {}, l + 1 === sandboxLevel), () => { sandboxLevel = l + 1; })));
  choose.title = 'Level of the element spells';
  $('spells').replaceChildren(house, ...(sandbox ? [choose] : []), ...spellKeys().flatMap(([k, i]) => {
    if (!levelOf(i)) return [];
    const level = levelOf(i), next = i === CATACLYSM || sandbox ? undefined : SPELLS[i].text[level];
    const facts = i !== CATACLYSM ? [`${SPELLS[i].name}, level ${level}`, SPELLS[i].text[level - 1]] : sandbox ? ['Cataclysm', 'Every cast shows the next element'] : [`Cataclysm: ${CATACLYSMS[elements[0]].name}`, CATACLYSMS[elements[0]].text];
    const tip = el('div', 'tip', el('b', '', facts[0]), el('span', '', `${facts[1]}.`), el('span', 'dim', `Radius ${radiusOf(i)} tiles, returns after ${i === CATACLYSM ? CATACLYSM_COOLDOWN : SPELL_COOLDOWN} s`), ...(next ? [el('span', 'next', `Level ${level + 1}: ${next}. `, price(SPELL_COST[level]))] : []));
    const b = pressed(button([key(k.toUpperCase()), icon(SPELL_ICON[i]), tip], () => {}, casting === i, waits[i] > 0), () => aim(i));
    if (waits[i]) b.append(el('b', 'wait', String(waits[i])));
    else if (i !== CATACLYSM) b.append(el('small', '', '•'.repeat(levelOf(i))));
    return [b];
  }));

  const line = (picture: HTMLElement, title: Item[], text: string, after: Item, dim = false) => { const e = row(picture, el('div', '', el('h3', '', ...title), el('span', '', text)), after); if (dim) e.className = 'off'; return e; };
  const own = sandbox ? spellKeys().filter(([, i]) => i !== CATACLYSM).map(([k, i]) =>
    line(icon(SPELL_ICON[i]), [`${SPELLS[i].name} `, key(k.toUpperCase()), ' ', el('span', 'pips', '•'.repeat(sandboxLevel), el('i', '', '•'.repeat(SPELL_COST.length - sandboxLevel)))], `${SPELLS[i].text[sandboxLevel - 1]}.`, elementIcon(i))) : [0, 1, 2].map((slot) => {
    const e = elements[slot], k = key('QWE'[slot]);
    if (e === undefined) return line(icon('star'), [`Your ${['first', 'second', 'third'][slot]} element `, k], slot ? `Its spell is for sale as soon as you have chosen it, from wave ${PICK_WAVES[slot]}.` : 'Choose it at the top of the screen.', el('span', ''), true);
    const level = levels[e], cost = SPELL_COST[level], next = Math.min(level, SPELL_COST.length - 1);
    return line(icon(SPELL_ICON[e]), [`${SPELLS[e].name} `, k, ' ', el('span', 'pips', '•'.repeat(level), el('i', '', '•'.repeat(SPELL_COST.length - level)))], `${level && cost ? `Level ${level + 1}: ` : ''}${SPELLS[e].text[next]}.`,
      cost === undefined ? el('span', 'dim', 'Mastered') : pressed(button([level ? `Level ${level + 1} ` : 'Learn ', price(cost)], () => {}, false, !canLearn[e]), () => { send({ t: 'learn', spell: e }); play('learn'); }));
  });
  const ready = elements.filter((e) => levels[e] === SPELL_COST.length).length, big = elements.length ? CATACLYSMS[elements[0]] : undefined;
  $('shop').replaceChildren(
    el('h2', 'golden', "Wizard's cottage"),
    ...own,
    ...(sandbox ? [el('p', 'dim', 'In a real game you get the spells of your three elements, on Q, W and E.')] : [line(icon('cataclysm'), [`Cataclysm${big ? `: ${big.name}` : ''} `, key('R')], `Not for sale. It wakes up when three spells are on level 3.${big ? ` ${big.text}.` : ''}`, el('span', levels[CATACLYSM] ? 'golden' : 'dim', levels[CATACLYSM] ? 'Awake' : `${ready} of 3`), !levels[CATACLYSM])]),
    el('h3', 'books', sandbox ? 'One book for all your towers (try both in the sandbox)' : 'One book for all your towers. You cannot change it.'),
    row(...(Object.keys(BOOKS) as Book[]).map((b, i) => {
      const { name, bonus } = BOOKS[b], level = book?.kind === b ? book.level : 0, cost = BOOK_COST[level];
      const other = !!book && !level && !sandbox;
      const values = bonus.map((v, l) => el('span', l < level ? 'has' : '', b === 'speed' ? `${Math.round(v * 100)}%` : String(v)));
      return el('div', other ? 'book off' : 'book', icon(b), el('div', '', el('h3', '', name),
        el('div', 'values', b === 'speed' ? 'Attack speed +' : 'Range +', ...values.flatMap((v, l) => (l ? [' / ', v] : [v])))),
      cost === undefined ? el('span', 'dim', 'Mastered') : other ? el('span', 'dim', 'Not yours') : pressed(button([level ? 'Level ' + (level + 1) + ' ' : 'Study ', price(cost)], () => {}, false, !canStudy[i]), () => { send({ t: 'study', book: b }); play('learn'); }));
    })),
    el('p', 'dim', `Two different elements on the same spot combine, also with a teammate's spell. ${sandbox ? 'You know all spells here, without waiting.' : `Spells return after ${SPELL_COOLDOWN} s, Cataclysm after ${CATACLYSM_COOLDOWN} s.`}`),
    pressed(button('Close', () => {}), () => { shopOpen = false; }),
  );
}
const SPELL_ICON = ['blaze', 'frost', 'quake', 'banish', 'wardbane', 'hex', 'cataclysm'] as const;
/** What the player's book adds, for everything shown about towers. */
const bookOf = (owner: number, kind: Book): number => bookBonus(state?.players[owner]?.book ?? null, kind);

let barContent = '';
function updateBar(): void {
  if (!state) return;
  updateSpells();
  const { gold, elements, picks, canChange } = state.players[me], kinds = buildable();
  if (building >= 0 && !kinds.includes(building)) building = -1;
  const t = towers.get(selected), next = t && levelCost(t.kind)[t.level + 1];
  const use = !!t && mayUse(t);
  // Rebuild only on real changes; replacing a button mid-click would swallow the click.
  const content = JSON.stringify([state.phase, elements, picks, canChange, building, t, use, state.players.map((p) => p.book), sandbox || (next && gold >= next), kinds.map((k) => [k, gold >= levelCost(k)[0]])]);
  if (content === barContent) return;
  barContent = content;

  const rows: HTMLElement[] = [], tools: HTMLElement[] = [];
  /** Picture, name and facts of a tower, and what can be done with it. */
  const chosen = (kind: number, level: number, after: Item, actions: HTMLElement[] = [], owner = me) => {
    const stars = Array.from({ length: level + 1 }, () => icon('star'));
    tools.push(el('div', 'chosen', towerIcon(kind, level), el('div', '',
      el('h3', '', `${TOWERS[kind].name} `, ...stars, ' ', after),
      el('div', 'facts', TOWERS[kind].text, el('br', ''), describe(kind, level, owner)),
      ...(actions.length ? [el('div', 'actions', ...actions)] : []))));
  };
  if (t) {
    const actions: HTMLElement[] = [];
    if (use) {
      if (next) actions.push(button([key('U'), ' ', icon('arrow'), ' Upgrade ', price(next)], () => send({ t: 'upgrade', id: t.id }), false, gold < next && !sandbox));
      if (!TOWERS[t.kind].aura) actions.push(button([key('T'), ' ', icon('target', 'Which creep it shoots first'), ` ${MODE_NAME[t.mode]}`], nextMode));
      if (t.owner === me) {
        const worth = levelCost(t.kind).slice(0, t.level + 1).reduce((a, b) => a + b, 0) * SELL_REFUND;
        actions.push(button([key('S'), ' Sell ', price(Math.floor(worth))], () => send({ t: 'sell', id: t.id })));
      }
    }
    chosen(t.kind, t.level, t.owner === me ? '' : el('small', 'dim', state.players[t.owner].name), actions, t.owner);
  } else if (building >= 0) chosen(building, 0, '');
  if (showcase) {
    rows.push(el('div', 'hint', key('N'), ' names on or off. Click a tower to hear it, again for its upgrade. Click a monster, too: a boss announces itself.'));
    const more = [['Game starts', 'start'], ['Wave', 'wave'], ['Life lost', 'leak'], ['Last boss falls', `death${FINAL_BOSS}-${NEUTRAL}`], ['Victory', 'won'], ['Defeat', 'lost'], ['Sell', 'sell'], ['Gift', 'gift']];
    rows.push(el('div', 'actions', ...more.map(([label, sound]) => button(label, () => play(sound)))));
  }
  else if (kinds.length) {
    tools.push(el('div', sandbox ? 'cards all' : 'cards', ...(stress ? kinds.slice(0, 9) : kinds).map((k, i) => {
      const cost = levelCost(k)[0], { name, text, elements } = TOWERS[k];
      const b = button([...(i < 9 ? [key(String(i + 1))] : []), towerIcon(k, 0), el('div', 'elements', ...elements.map(elementIcon)), el('b', '', name), price(cost),
        el('div', 'tip', el('b', '', text), el('span', '', describe(k, 0)))], () => { building = building === k ? -1 : k; selected = casting = -1; }, building === k, gold < cost && !stress && !sandbox);
      b.classList.add('card');
      return b;
    })));
  }
  if (!stress && !sandbox && state.phase !== 'won' && state.phase !== 'lost') {
    const hint = row();
    if (canChange) hint.append(button(`Change ${ELEMENTS[elements[0]].name}`, () => { changingElement = !changingElement; updatePick(); }));
    if (picks <= 0 && elements.length < PICK_WAVES.length) hint.append(`Next element at wave ${PICK_WAVES[elements.length]}`);
    hint.className = 'hint';
    if (hint.childNodes.length) rows.push(hint);
  }
  if (tools.length) rows.unshift(el('div', 'tools', ...tools));
  if (sandbox && tools.length) rows[0].style.flexDirection = 'column';
  $('bar').replaceChildren(...rows);
  $('bar').hidden = !rows.length;
}

let pickContent = '';
function updatePick(): void {
  if (!state) return;
  const { picks, elements, canChange } = state.players[me];
  changingElement &&= canChange;
  const content = `${picks} ${elements} ${changingElement} ${state.phase}`;
  if (content === pickContent) return;
  pickContent = content;
  $('pick').hidden = showcase || (picks <= 0 && !changingElement) || (state.phase !== 'waiting' && state.phase !== 'running');
  $('pick').replaceChildren(
    el('h3', '', changingElement ? 'Change your element (possible until your first tower)' : `Choose your ${['first', 'second', 'third'][elements.length]} element`),
    row(...ELEMENTS.map((e, i) => {
      const small = el('small', '', 'beats ', elementIcon(beats(i)));
      return button([elementIcon(i), e.name, small], () => { send({ t: 'pick', element: i }); play(`element${i}`); changingElement = false; }, false, elements.includes(i));
    })),
  );
}

/** Lobby settings: everyone sees them, the host changes them. */
let lobbyContent = '';
function updateLobby(): void {
  if (!state || !map) return;
  const { host, difficulty, players } = state, isHost = host === me, present = players.filter((p) => p.online).length;
  const lobby = state.phase === 'waiting';
  $('lobby').hidden = !lobby;
  const content = JSON.stringify([lobby, isHost, difficulty, state.cottage, map.size, present, players[host]?.name, state.paused, state.phase]);
  if (content === lobbyContent) return;
  lobbyContent = content;

  const text = (s: string) => el('p', '', s);
  const start = button('Start game', () => send({ t: 'start' }));
  start.className = 'main';
  $('lobby').replaceChildren(
    el('h3', '', `Lobby: ${present} player${present === 1 ? '' : 's'}`),
    text('Choose an element, and click a free plot on the map to move there.'),
    text('Map for up to'),
    row(...MAP_SIZES.map((size) => button(String(size), () => send({ t: 'size', size }), size === map!.size, !isHost || size < present))),
    text('Difficulty'),
    row(...(Object.keys(DIFFICULTY) as Difficulty[]).map((d) => button(d, () => send({ t: 'difficulty', difficulty: d }), d === difficulty, !isHost))),
    text("Wizard's cottage: spells for gold"),
    row(...[false, true].map((on) => button(on ? 'on' : 'off', () => send({ t: 'cottage', on }), on === state!.cottage, !isHost))),
    isHost ? start : text(`${players[host]?.name} starts the game.`),
    button('How to play', () => showIntro(state!.cottage)),
    ...(test && isHost ? [
      button('Test mode: show all towers and monsters', () => send({ t: 'showcase' })),
      button('Sandbox: free towers, monsters on request', () => send({ t: 'sandbox' })),
    ] : []),
    ...(addresses.length ? [text(`Others join at ${addresses.join(' or ')}`)] : []),
  );

  const running = state.phase === 'running';
  $('host').hidden = !isHost || lobby;
  $('host').replaceChildren(
    ...(running ? [button(state.paused ? 'Resume' : 'Pause', () => send({ t: 'pause' }))] : []),
    running ? confirmButton('End game', () => send({ t: 'lobby' })) : button('Back to lobby', () => send({ t: 'lobby' })),
  );
}

/** Needs a second click within 3 seconds. */
function confirmButton(label: string, onClick: () => void): HTMLButtonElement {
  let armed = false;
  const b = button(label, () => {
    if (armed) { onClick(); return; }
    armed = true;
    b.textContent = 'Really?';
    setTimeout(() => { armed = false; b.textContent = label; }, 3000);
  });
  return b;
}

/** When the creeps on the screen are where they were for the server in this tick. */
function onScreenAt(tick: number): number {
  const shown = clockOffset + (tick + DELAY_TICKS) * TICK_MS;
  return Number.isFinite(shown) ? shown - 50 : performance.now(); // health bars are up to one snapshot ahead
}

/** Combinations that were seen since the page was opened. Players find out for themselves what there is. */
const discovered = new Set<number>();
/** Two spells became one. */
function showCombination(m: Extract<ServerMessage, { t: 'combine' }>): void {
  const label = new Container(), who = [...new Set(m.players)].map((p) => state?.players[p]?.name ?? '').join(' + '), { name } = TOWERS[m.tower], title = nameTag(`${name}!`, 0, 0, 34);
  title.tint = 0xffe9b0;
  discovered.add(m.tower);
  label.addChild(title, nameTag(who, 0, 26, 18));
  spells.combine(m.tower, m.players, m.x, m.y, m.radius, onScreenAt(m.tick), label, () => {
    const pan = side(screenX(m.x, m.y));
    if (name === 'Steam') play('steam', { pan });
    else { play('combine', { pan }); playPlacing(m.tower, pan); }
    shake(350);
  });
}

/** Everyone sees every spell. */
function showCast(m: Extract<ServerMessage, { t: 'cast' }>): void {
  const x = screenX(m.x, m.y), pan = side(x), big = m.spell === CATACLYSM;
  if (big) play(m.element === FIRE ? 'meteor-falls' : 'power-rises', { pan });
  const name = nameTag(state?.players[m.player]?.name ?? '', 0, 0, 20);
  spells.cast(m.spell, m.level, m.element, m.player, m.x, m.y, onScreenAt(m.tick), name, () => {
    play(big ? `cataclysm${m.element}` : `spell${m.spell}`, { pan });
    if (big) shake(m.element === EARTH ? 1300 : 700);
  });
}

let drumming = false;
/** Horn, roar and a shaking screen, `delay` seconds from now. */
function bossEntrance(element: number, delay = 0): void {
  playBoss(element, delay);
  shake(1400, (delay + ROAR_AT) * 1000);
}

const capital = (text: string): string => text[0].toUpperCase() + text.slice(1);

/** With `drumSeconds` the drums before a boss are still to come. */
function waveStarts(wave: number, drumSeconds = 0): void {
  const kind = waveKind(wave), e = waveElements[wave - 1];
  if (!isBoss(kind)) play('wave');
  else {
    if (drumSeconds) { stopBoss(); playDrums(drumSeconds); }
    bossEntrance(e, drumSeconds);
  }
  $('banner').replaceChildren(creepIcon(kind, e), el('span', 'golden', `Wave ${wave}: ${creepName(kind, e)}`), ...(ELEMENTS[e] ? [elementIcon(e)] : []), ...(kind === BOSS ? [el('small', '', capital(BOSS_POWERS[e].text))] : kind === FINAL_BOSS && state?.cottage ? [el('small', '', 'Combine two spells to break its ward')] : []));
  restartAnimation($('banner'));
}

/** Sounds and banners for what changed since the last state. */
function announce(before: NonNullable<typeof state>, now: NonNullable<typeof state>): void {
  if (now.wave > before.wave && !sandbox) waveStarts(now.wave);
  const bossNext = now.phase === 'running' && !now.paused && now.wave < WAVES && isBoss(waveKind(now.wave + 1)) && now.nextWaveIn > 0 && now.nextWaveIn <= DRUM_SECONDS;
  if (bossNext && !drumming) playDrums(now.nextWaveIn);
  else if (!bossNext && drumming && now.wave === before.wave) stopBoss(); // paused or ended
  drumming = bossNext;
  if (now.phase === 'running' && now.lives < before.lives) {
    play('leak', { gap: 1000 });
    restartAnimation($('hurt'));
    restartAnimation(lives);
    gates.lose(before.lives - now.lives, performance.now(), () => Object.assign(nameTag('', 0, 0, 40), { tint: 0xff5a4a }));
  }
  if (now.phase !== before.phase && (now.phase === 'won' || now.phase === 'lost')) play(now.phase);
}
function restartAnimation(e: HTMLElement): void {
  e.classList.remove('run');
  void e.offsetWidth; // makes the browser notice the removal
  e.classList.add('run');
}

/** What the buttons of the sandbox send. */
const order = { element: 0, wave: 1, count: 1, portal: false };
function updateSandbox(): void {
  $('sandbox').hidden = !sandbox;
  if (!sandbox) return;
  const change = (label: Item, to: Partial<typeof order>, disabled = false) => {
    const on = Object.entries(to).every(([k, v]) => order[k as keyof typeof order] === v);
    return button(label, () => { Object.assign(order, to); updateSandbox(); }, on, disabled);
  };
  const { wave, element } = order, kind = waveKind(wave), e = waveElements[wave - 1];
  const step = (by: number) => change(`${by > 0 ? '+' : '\u2212'}${Math.abs(by)}`, { wave: Math.max(1, Math.min(WAVES, wave + by)) }, by > 0 ? wave === WAVES : wave === 1);
  const sendWave = button(`Send wave ${wave}: ${creepName(kind, e)}`, () => send({ t: 'wave', wave }));
  sendWave.className = 'main';
  const monsters = row(...CREEPS.map((_, kind) => button([creepIcon(kind, kind === FINAL_BOSS ? NEUTRAL : element), creepName(kind, kind === FINAL_BOSS ? NEUTRAL : element)], () => send({ t: 'spawn', kind, ...order }))));
  monsters.className = 'monsters';
  const steps = row(step(-5), step(-1), `Wave ${wave}`, step(1), step(5));
  steps.className = 'steps';
  for (const b of steps.querySelectorAll('button')) b.classList.remove('on');
  $('sandbox').replaceChildren(
    el('h3', '', 'Sandbox'),
    el('p', '', 'As strong as in'), steps, sendWave,
    el('p', '', 'Or single monsters'),
    row(...ELEMENTS.map((_, i) => change(elementIcon(i), { element: i }))),
    row(...[1, 10, 50].map((count) => change(`\u00d7 ${count}`, { count }))),
    row(change('From the entrance', { portal: false }), change('From the portal', { portal: true })),
    el('p', '', ''), monsters,
    button('Remove all monsters', () => send({ t: 'clear' })),
    el('p', '', 'The end of a game'),
    row(button('Victory', () => tryEnding(true)), button('Defeat', () => tryEnding(false))),
  );
}

/** The lives in the bar at the top. It stays the same element, or its animations would start again with every state. */
const lives = el('span', '', icon('heart'), el('b', ''), el('div', 'tip',
  el('b', '', 'Lives'), el('span', '', 'Shared by the whole team. At 0 the game is lost. What gets out at the blue gate costs:'),
  ...([[SWARM, 'Swarm'], [WALKER, 'Other monsters'], [BOSS, 'Boss'], [FINAL_BOSS, creepName(FINAL_BOSS, NEUTRAL)]] as const).map(([kind, name]) => {
    const cost = CREEPS[kind].lives;
    return el('span', 'cost', name, el('b', '', kind === FINAL_BOSS ? 'all' : cost === 0.5 ? '\u00bd' : String(cost)));
  })));
lives.id = 'lives';
const FEW_LIVES = 10;

let hurryContent = '';
/** The button that calls the next wave. Everyone has to press it, so that nobody is overruled. */
function updateHurry(): void {
  const { canHurry, paused, players } = state!, { eager, picks } = players[me];
  $('hurry').hidden = !canHurry || paused || showcase || picks > 0; // the choice of an element is shown at the same place
  const here = players.filter((p) => p.online), missing = here.filter((p) => !p.eager).map((p) => p.name);
  const content = JSON.stringify([eager, here.length, missing]);
  if (content === hurryContent) return; // a click needs the same button from start to end
  hurryContent = content;
  $('hurry').replaceChildren(button([key('G'), here.length === 1 ? ' Next wave now' : eager ? ' Ready' : ' Ready for the next wave'], () => send({ t: 'hurry' }), eager),
    ...(here.length > 1 ? [el('small', '', eager ? `Waiting for ${missing.length > 3 ? `${missing.length} players` : missing.join(', ')}` : `${here.length - missing.length} of ${here.length} are ready`)] : []));
}

const GIFT = 50;
let kickArmed = { player: -1, until: 0 };
function updateHud(): void {
  if (!state || !map) return;
  // The digits of this font differ in width, and the bar is centred: without cells of one size it would move every second.
  const cells = (text: string | number) => [...String(text)].map((c) => (c >= '0' && c <= '9' ? el('i', '', c) : c));
  const fact = (picture: HTMLElement, text: string | number, slot: string) => el('span', slot, picture, el('b', '', ...cells(text)));
  lives.children[1].replaceChildren(...cells(state.lives));
  lives.classList.toggle('few', state.phase === 'running' && state.lives < FEW_LIVES);
  const facts = [
    fact(icon('coin', 'Your gold'), state.players[me].gold, 'gold'),
  ];
  if (state.nextWaveIn > 0) facts.push(fact(icon('hourglass', 'Next wave'), `${state.nextWaveIn}s`, 'countdown'));
  if (state.wave < WAVES && !showcase && !sandbox) {
    const e = waveElements[state.wave], kind = waveKind(state.wave + 1), counter = ELEMENTS.findIndex((_, i) => beats(i) === e);
    const next = el('span', '', el('small', '', 'Next'), creepIcon(kind, e), creepName(kind, e), el('small', '', [kind === BOSS ? BOSS_POWERS[e].text : CREEPS[kind].trait, 'weak to'].filter(Boolean).join(', ')), counter < 0 ? el('small', '', 'nothing') : elementIcon(counter));
    next.id = 'nextWhat';
    facts.push(next);
  }
  const top = $('top');
  if (lives.parentElement !== top) top.append(lives);
  for (const e of [...top.children]) if (e !== lives) e.remove();
  lives.before(fact(icon('swords', 'Wave'), `${state.wave}/${WAVES}`, 'waves'));
  lives.after(...facts);
  updateHurry();
  const total = state.players.reduce((sum, p) => sum + p.score, 0) || 1;
  const head = row(...['Player', '', 'Share', 'Gold'].map((text) => Object.assign(document.createElement('span'), { textContent: text })));
  head.className = 'head';
  $('players').replaceChildren(head, ...state.players.map((p, i) => {
    const cells = [p.name, '', `${Math.round((p.score / total) * 100)}%`, String(p.gold)].map((text) =>
      Object.assign(document.createElement('span'), { textContent: text }));
    cells[1].append(...p.elements.map(elementIcon));
    if (state!.players.length > 1) {
      const dot = el('i', 'dot');
      dot.style.background = css(colourOf(state!.players, i, me));
      cells[0].prepend(dot);
    }
    if (i === state!.host) cells[0].prepend(icon('crown', 'Host'));
    if (state!.host === me && i !== me && p.online) {
      const armed = kickArmed.player === i && kickArmed.until > performance.now();
      const kick = Object.assign(document.createElement('span'), { textContent: armed ? 'sure?' : '\u00d7', title: 'Remove this player', className: 'kick' });
      kick.onpointerdown = (e) => {
        e.stopPropagation();
        if (armed) send({ t: 'kick', player: i }); else kickArmed = { player: i, until: performance.now() + 3000 };
      };
      cells.push(kick);
    }
    const line = row(...cells);
    line.className = `${p.online ? '' : 'off'} ${i === me ? 'me' : ''}`;
    if (i !== me) {
      line.title = `Click to give ${GIFT} gold`;
      // The list is rebuilt several times per second, so a click might never complete.
      line.onpointerdown = () => { if (state!.phase === 'running') { send({ t: 'gift', to: i, amount: GIFT }); play('gift'); } };
    }
    return line;
  }));
  // Before every game, and for those who join a running one.
  if (!stress && !showcase && introducedIn !== 'waiting' && (state.phase === 'waiting' || (!introducedIn && !state.players[me].elements.length))) showIntro(state.cottage);
  if (introducedIn === 'waiting' && state.phase === 'running' && !showcase) play('start');
  introducedIn = state.phase;
  const over = state.phase === 'won' || state.phase === 'lost', { host, players } = state;
  showMessage(state.paused && !showcase && !over ? 'Paused' : '');
  if (over) {
    showResult(ending(state.phase === 'won', state.wave), () => {
      if (host !== me) return [el('span', 'dim', `${players[host]?.name} can open the lobby for a new game.`)];
      const again = button('Back to lobby', () => send({ t: 'lobby' }));
      again.className = 'main';
      return [again];
    });
  } else if (!sandbox) showResult(null);
  terrain.setPlayers(state.players.map((p, i) => ({ ...p, colour: colourOf(state!.players, i, me) })), me, state.phase === 'waiting');
  updateBar();
  updatePick();
  updateLobby();
  drawMinimap(map);
}

const ending = (won: boolean, wave: number): Ending =>
  ({ won, wave, element: waveElements[wave - 1], players: state!.players.map(({ name, income, damage, score }, i) => ({ name, income, damage, score, me: i === me })) });

/** Sandbox: the end of a game with invented numbers. */
function tryEnding(won: boolean): void {
  const end = ending(won, won ? WAVES : 17);
  end.players = [...end.players.map((p) => p.name), 'Merlin', 'Morgana', 'Gertrude the Beige', 'Ada', 'Bo', 'Circe', 'Prospero'].slice(0, 8)
    .map((name, i) => ({ name, income: [5210, 4890, 5630, 4710, 5080, 4540, 4980, 4460][i], damage: [412600, 288100, 530900, 198700, 365200, 97400, 301800, 154300][i], score: [40, 30, 47, 25, 36, 34, 30, 18][i], me: i === me }));
  showResult(null);
  const close = button('Close', () => showResult(null));
  close.className = 'main';
  showResult(end, () => [el('span', 'dim', 'Invented numbers'), close]);
  play(won ? 'won' : 'lost');
}

const mini = $('mini').querySelector('canvas')!;
const mini2d = mini.getContext('2d')!;
function drawMinimap(m: GameMap): void {
  const k = mini.width / (2 * m.dim); // pixels per half tile
  mini2d.setTransform(1, 0, 0, 1, 0, 0);
  mini2d.clearRect(0, 0, mini.width, mini.height);
  // From here on in tile coordinates, seen from the same angle as the map.
  mini2d.setTransform(k, k / 2, -k, k / 2, mini.width / 2, 0);
  mini2d.imageSmoothingEnabled = false;
  mini2d.drawImage(terrain.mini, 0, 0);
  const s = snapshots.at(-1);
  if (s) {
    for (let i = 0; i < s.count; i++) {
      positionAt(m, s.dist[i], pos);
      mini2d.fillStyle = isBoss(s.kind[i]) ? '#ffffff' : '#ff5a4d';
      mini2d.fillRect(pos.x, pos.y, 1.2, 1.2);
    }
  }
  mini2d.setTransform(1, 0, 0, 1, 0, 0);
  const z = k / world.scale.x / HALF_W;
  mini2d.strokeStyle = '#ffffffaa';
  mini2d.strokeRect(mini.width / 2 - world.x * z, k / 2 - world.y * z, app.screen.width * z, app.screen.height * z);
}
function miniJump(e: PointerEvent): void {
  if (!map || !e.buttons) return;
  const r = mini.getBoundingClientRect(), k = mini.width / (2 * map.dim);
  const a = (e.clientX - r.left - mini.width / 2) / k, b = (e.clientY - r.top) / (k / 2);
  lookAt((a + b) / 2 - 0.5, (b - a) / 2 - 0.5);
}
mini.addEventListener('pointerdown', miniJump);
mini.addEventListener('pointermove', miniJump);

// ---- frame

const pos = { x: 0, y: 0 };
const DEATH_MS = 420, FADE_MS = 500;
/** The screen shakes when a boss arrives or falls. */
let shakeFrom = 0, shakeUntil = 0;
function shake(length: number, delay = 0): void {
  shakeFrom = performance.now() + delay;
  shakeUntil = shakeFrom + length;
  forest.startle(performance.now());
}
interface ShownCreep extends Victim { sprite: Sprite; look: CreepLook; kind: number; element: number; dist: number; direction: number; /** Its ward and how far that reaches to each side, in pixels. */ ring: Sprite; wide: number; warded: boolean; wardAt: number; burnsUntil: number; name?: Text;
  /** Tiles per millisecond, to walk on until the deadly shot arrives. */
  speed: number; hitAt: number;
  /** Colour from the tower that holds it. */
  tint?: number;
}
/** Creeps that are falling over. */
const corpses: { sprite: Sprite; frames: Texture[]; born: number; slower: number }[] = [];

let animatedAt = 0;
function animate(now: number): void {
  const sinceFrame = Math.min(100, now - animatedAt);
  animatedAt = now;
  const strength = now < shakeFrom || now >= shakeUntil ? 0 : 6 * (shakeUntil - now) / (shakeUntil - shakeFrom);
  app.stage.position.set((Math.random() - 0.5) * strength, (Math.random() - 0.5) * strength);
  for (const [id, light] of towerLights) {
    const t = towers.get(id)!, s = towerSprites.get(id)!, high = t.level === 2;
    s.texture = art.towers[t.kind][t.level][Math.floor(now / TOWER_FRAME_MS + id * 3) % TOWER_FRAMES];
    s.anchor.copyFrom(s.texture.defaultAnchor!); // each level has a frame of its own
    light.scale.set(3 + t.level * 0.6 + 0.2 * Math.sin(now / 110 + id * 2));
    light.alpha = high ? 0.2 : 0.13;
    s.tint = powers.heats(t.x, t.y) ? 0xff9a70 : 0xffffff;
    if (risen.has(id)) { // stretches a little too far, then settles
      const f = (now - risen.get(id)!) / RISE_MS;
      s.scale.y = f >= 1 ? 1 : 0.35 + 0.65 * (1 + 2.7 * (f - 1) ** 3 + 1.7 * (f - 1) ** 2);
      if (f >= 1) risen.delete(id);
    }
    if (high && Math.random() < sinceFrame / 260 && onScreen(s.x, s.y)) {
      const [right, up] = MUZZLE[t.kind][2];
      effects.idle(t.kind, s.x, s.y, s.x + right, s.y - up, now);
    }
  }
  for (let i = corpses.length - 1; i >= 0; i--) {
    const { sprite, frames, born, slower } = corpses[i], age = (now - born) / slower;
    sprite.texture = frames[Math.min(frames.length - 1, Math.floor((age / DEATH_MS) * frames.length))];
    sprite.alpha = Math.min(1, 1 - (age - DEATH_MS) / FADE_MS);
    if (age > DEATH_MS + FADE_MS) { sprite.destroy(); corpses.splice(i, 1); }
  }
}
const creeps = new Map<number, ShownCreep>();
const grips = new Grips(effects, art);
const onScreen = (x: number, y: number): boolean => {
  const px = world.x + x * world.scale.x, py = world.y + y * world.scale.y;
  return px > 0 && py > 0 && px < app.screen.width && py < app.screen.height;
};

/** Puts a creep on the track. */
function walkTo(m: GameMap, id: number, c: ShownCreep, dist: number): void {
  const { sprite: s, kind, element, look } = c;
  positionAt(m, dist + 0.3, pos);
  const aheadX = pos.x, aheadY = pos.y;
  positionAt(m, dist, pos);
  const dx = aheadX - pos.x, dy = aheadY - pos.y;
  if (dx || dy) c.direction = DIRECTIONS.findIndex(([x, y]) => (Math.abs(dx) > Math.abs(dy) ? x === Math.sign(dx) : y === Math.sign(dy)));
  [c.x, c.y] = [screenX(pos.x, pos.y), screenY(pos.x, pos.y)];
  s.position.set(c.x, c.y);
  s.zIndex = pos.x + pos.y;
  const held = grips.move(c, performance.now(), onScreen(c.x, c.y));
  s.rotation = held?.lean ?? 0;
  s.scale.set(held?.wide ?? 1, held?.tall ?? 1);
  if (held) s.position.set(c.x + held.x, c.y - held.up);
  c.tint = held?.tint;
  s.texture = art.walk[kind][element][(c.direction + (held?.spin ?? 0)) % 4][Math.floor(((dist / look.stride + id * 0.37) % 1) * WALK)];
}

/** Creeps fade in and out over this many tiles at the gates. */
const GATE_FADE = 0.7;
function throughGate(gate: Gates['entrance'], { kind, lift }: ShownCreep, now: number): void {
  gate.pulse(isBoss(kind) ? 1.4 : 0.8);
  if (onScreen(gate.x, gate.y)) effects.spark(gate.x, gate.y - lift, gate.color, isBoss(kind) ? 16 : 4, now, 80);
}

let drawnAt = 0;
function drawCreeps(m: GameMap, now: number): void {
  const at = (now - clockOffset) / TICK_MS - DELAY_TICKS;
  let b = snapshots.findIndex((s) => s.tick >= at);
  if (b === -1) b = snapshots.length - 1;
  const to = snapshots[b], from = snapshots[Math.max(0, b - 1)];
  const f = to === from ? 1 : Math.max(0, Math.min(1, (at - from.tick) / (to.tick - from.tick)));

  healthBars.clear();
  powers.begin(!!state?.cottage);
  grips.begin(now);
  for (let i = 0; i < to.count; i++) {
    const id = to.id[i], j = from.index.get(id), kind = to.kind[i], element = to.element[i];
    const banished = j !== undefined && to.dist[i] < from.dist[j] - 1; // back at the entrance, without flying there
    const dist = j === undefined || banished ? to.dist[i] : from.dist[j] + (to.dist[i] - from.dist[j]) * f;
    const look = CREEP_LOOKS[kind][element];
    let c = creeps.get(id);
    if (!c) {
      const ring = new Sprite(art.ward);
      ring.anchor.set(0.5);
      wards.addChild(ring);
      c = { x: 0, y: 0, speed: 0, hitAt: 0, lift: creepLift(kind, element), look, tall: look.tall, heavy: isBoss(kind), sprite: stand(art.walk[kind][element][0][0]), kind, element, dist, direction: 0, ring, wide: look.tall * (look.long ? 0.62 : 0.4) + 6, warded: !!to.warded[i], wardAt: -Infinity, burnsUntil: 0 };
      if (showcase) c.sprite.addChild(c.name = nameTag(creepName(kind, element), 0, 9, 9));
      creeps.set(id, c);
      if (dist < 1.5) throughGate(gates.entrance, c, now);
    }
    const s = c.sprite, warded = !!to.warded[i];
    if (dist < c.dist - 1) {
      effects.burst(c.x, c.y - c.lift, SPELL_COLOR[AIR], 1.6, now);
      throughGate(gates.entrance, c, now);
    }
    walkTo(m, id, c, dist);
    s.alpha = Math.min(1, dist / GATE_FADE, (m.cellX.length - 1 - dist) / GATE_FADE);
    if (j !== undefined && to !== from && !banished) c.speed = (to.dist[i] - from.dist[j]) / ((to.tick - from.tick) * TICK_MS);
    const { x, y: ground } = c;
    if (warded !== c.warded) {
      c.warded = warded;
      c.wardAt = now;
      const broken = !warded && wardedAt(kind, element, dist, m.centre, m.cellX.length - 1, !!state?.cottage); // by a spell, not because it ends here
      if (broken) effects.shatter(c, c.wide, now);
      else if (warded) effects.mend(c, c.wide, now);
      if ((broken || warded) && onScreen(x, ground)) play(broken ? 'ward-breaks' : 'ward-returns', { pan: side(x), gap: 90, vary: 0.2 });
    }
    // It swells and bursts, or grows from nothing.
    const changed = Math.min(1, (now - c.wardAt) / (warded ? MEND_MS : 160)), swell = warded ? 1.35 - 0.35 * changed : 1 + 0.45 * changed;
    c.ring.visible = warded || changed < 1;
    c.ring.position.set(x, ground * 2);
    c.ring.rotation = now / 600 + id;
    c.ring.alpha = s.alpha * (warded ? changed * (0.88 + 0.12 * Math.sin(now / 260 + id)) : 1 - changed);
    c.ring.scale.set((c.wide / WARD_RING) * swell);
    if (spells.ignites(id, s.x, s.y, now)) c.burnsUntil = now + BLAZE_SECONDS * 1000;
    if (now < c.burnsUntil && Math.random() < 0.35) effects.flame(s.x, s.y - c.lift, 0.45 + CREEPS[kind].radius * 0.6, now);
    s.tint = c.tint ?? (now < c.burnsUntil ? 0xffb070 : to.weakened[i] ? 0xffb0b0 : to.slowed[i] ? 0xa8c8ff : 0xffffff);
    if (c.dist < m.centre && dist >= m.centre) { // the vortex takes the ward
      effects.ring(x, ground, 0.9, 0xcdb8ff, now, 350);
      vortex.pulse();
    }
    c.dist = dist;
    powers.show(id, c, to.health[i], now);
    if (id === inspected()) setHealth(to.health[i]);
    if (c.name) c.name.visible = namesShown;
    if (to.health[i] < 1) {
      const r = CREEPS[kind].radius * UNIT, y = s.y - look.tall - 9, w = Math.max(r, 9);
      healthBars.rect(x - w - 1, y - 1, 2 * w + 2, 5).fill({ color: 0x0b0e13, alpha: 0.8 });
      healthBars.rect(x - w, y, 2 * w * to.health[i], 3).fill(to.health[i] > 0.5 ? 0x67d154 : to.health[i] > 0.25 ? 0xe8b93c : 0xe05038);
    }
  }

  // Including those of `to`: who dies from them is missing there already.
  for (const s of snapshots) {
    if (s.tick <= playedShotsUntil || s.tick > to.tick) continue;
    playedShotsUntil = s.tick;
    for (let i = 0; i < s.shots.length; i += 2) {
      const t = towers.get(s.shots[i]), c = creeps.get(s.shots[i + 1]);
      if (!t || !c) continue;
      const [right, up] = MUZZLE[t.kind][t.level], x = screenX(t.x, t.y) + right, y = screenY(t.x, t.y) - up;
      if (!onScreen(x, y) && !onScreen(c.sprite.x, c.sprite.y)) continue;
      const hitAt = effects.shoot(t.kind, t.level, x, y, c, now), splash = TOWERS[t.kind].splash ?? 0;
      c.hitAt = Math.max(c.hitAt, hitAt);
      const fromLeft = x < c.x;
      grips.hit(c, t.kind, t.level, hitAt, fromLeft);
      let left = SPLASH_LIMIT - 1;
      if (splash) for (const near of creeps.values()) if (Math.abs(near.dist - c.dist) <= splash) {
        near.hitAt = Math.max(near.hitAt, hitAt);
        if (near !== c && left-- > 0) grips.hit(near, t.kind, t.level, hitAt, fromLeft);
      }
      if (world.scale.x > 0.6 && !showcase) playShot(t.kind, t.level, side(x));
    }
  }
  const end = m.cellX.length - 2;
  for (const [id, c] of creeps) {
    if (to.index.has(id)) continue;
    if (now < c.hitAt && c.dist < end) {
      walkTo(m, id, c, c.dist += c.speed * (now - drawnAt));
      continue;
    }
    if (id === inspected()) endCard(c.dist >= end);
    const { x, y } = c.sprite, boss = isBoss(c.kind);
    if (c.dist < end && onScreen(x, y)) {
      effects.burst(x, y - c.lift, elementColor(c.element), CREEPS[c.kind].radius * (boss ? 5 : 3), now);
      if (!showcase) play(`death${c.kind}-${c.element}`, { pan: side(x), gap: 80, vary: 0.2 });
      powers.dies(c, now);
      if (boss && !showcase) shake(c.kind === FINAL_BOSS ? 2200 : 900, 900); // when it hits the ground
      const frames = art.death[c.kind][c.element][c.direction], sprite = stand(frames[0]);
      sprite.position.set(c.x, c.y);
      sprite.zIndex = c.sprite.zIndex;
      corpses.push({ sprite, frames, born: now, slower: c.kind === FINAL_BOSS ? 4 : isBoss(c.kind) ? 2 : 1 });
    }
    if (c.dist >= end) throughGate(gates.exit, c, now);
    c.sprite.destroy({ children: true });
    c.ring.destroy();
    grips.drop(c);
    creeps.delete(id);
  }
  drawnAt = now;
}

function rangeRing(x: number, y: number, range: number, color: number): void {
  marks.ellipse(screenX(x, y), screenY(x, y), range * CIRCLE_W, range * CIRCLE_H).fill({ color, alpha: 0.06 }).stroke({ width: 2, color, alpha: 0.8 });
}

/** Two circles around the foot of the selected tower, with marks between them that turn. */
function markSelected(t: TowerView): void {
  const x = screenX(t.x, t.y), y = screenY(t.x, t.y), now = performance.now(), r = 0.86 + 0.02 * Math.sin(now / 300);
  const at = (a: number, far: number): [number, number] => [x + Math.cos(a) * far * CIRCLE_W, y + Math.sin(a) * far * CIRCLE_H];
  marks.ellipse(x, y, r * CIRCLE_W, r * CIRCLE_H).fill({ color: 0xffd479, alpha: 0.16 }).stroke({ width: 2.2, color: 0xffd479 });
  marks.ellipse(x, y, (r - 0.16) * CIRCLE_W, (r - 0.16) * CIRCLE_H).stroke({ width: 1.2, color: 0xffd479, alpha: 0.8 });
  for (let i = 0; i < 12; i++) { const a = now / 1800 + (i / 12) * Math.PI * 2; marks.moveTo(...at(a, r - 0.14)).lineTo(...at(a + (i % 3 ? 0 : 0.14), r - 0.02)); }
  marks.stroke({ width: 1.6, color: 0xffeebb });
}

/** Tells that a click would make a combination, and its name if the player has seen it before. */
const hint = nameTag('', 0, 0, 24);
hint.tint = 0xffe9b0;
hint.visible = false;
world.addChild(hint);

/** The owner of the tower under the mouse. */
const ownerTag = nameTag('', 0, 0, 18);
ownerTag.visible = false;
world.addChild(ownerTag);
function drawOwnerTag(): void {
  const t = pointing && state && state.players.length > 1 && !showcase && building < 0 && casting < 0 ? towerUnder(mouse.x, mouse.y) : undefined;
  ownerTag.visible = !!t;
  if (!t) return;
  ownerTag.text = state!.players[t.owner].name;
  ownerTag.tint = shade(colourOf(state!.players, t.owner, me), 0.45);
  ownerTag.scale.set(1 / Math.min(1, world.scale.x)); // readable from far away, too
  ownerTag.position.set(screenX(t.x, t.y), screenY(t.x, t.y) - MUZZLE[t.kind][t.level][1] - 26);
}

function drawCursor(m: GameMap): void {
  marks.clear();
  hint.visible = false;
  drawOwners();
  drawSpots(m);
  drawOwnerTag();
  const creep = creeps.get(inspected());
  if (creep) marks.ellipse(creep.x, creep.y, creep.wide + 8, creep.wide / 2 + 4).stroke({ width: 3, color: 0xffc94d });
  if (casting >= 0) {
    const at = groundAt(mouse.x, mouse.y);
    const radius = radiusOf(casting), now = performance.now(), partner = casting === CATACLYSM ? -1 : spells.partner(casting, at.x, at.y, radius, now);
    if (casting !== CATACLYSM) for (const w of spells.open(now)) if (w.element !== casting) rangeRing(w.x, w.y, w.radius, SPELL_COLOR[w.element]);
    rangeRing(at.x, at.y, radius, partner >= 0 ? 0xffd479 : SPELL_COLOR[casting]);
    if (partner >= 0) {
      hint.text = discovered.has(partner) ? `${TOWERS[partner].name}!` : 'Combine!';
      hint.position.set(screenX(at.x, at.y), screenY(at.x, at.y) - radius * CIRCLE_H - 44);
      hint.visible = true;
    }
    return;
  }
  const t = towers.get(selected);
  if (t) markSelected(t);
  if (t) rangeRing(t.x, t.y, TOWERS[t.kind].range + bookOf(t.owner, 'range'), 0xffd479);
  if (building < 0 || !hover || !state) return;
  const { x, y } = hover, i = y * m.dim + x;
  const inside = x >= 0 && y >= 0 && x < m.dim && y < m.dim;
  if (!inside || m.tile[i] === TRACK) return;
  const owner = state.players.findIndex((p) => p.online && p.plot === m.plot[i]);
  const ok = m.tile[i] === BUILD && !towerAt(x, y) && (owner === -1 || owner === me);
  const color = ok ? 0x7dff8a : 0xff5050;
  diamond(marks, x, y).fill({ color, alpha: 0.4 });
  if (ok) rangeRing(x, y, TOWERS[building].range + bookOf(me, 'range'), color);
}

let frames = 0, work = 0, worst = 0, lastFrame = performance.now(), perfSince = lastFrame;
app.ticker.add(() => {
  const now = performance.now();
  if (map) {
    if (needsCentering) { showWholeMap(map); needsCentering = keepOwnPlot = false; }
    if (snapshots.length) drawCreeps(map, now);
    vortex.animate(now);
    gates.animate(now, world.scale.x);
    forest.animate(now);
    const pointed = atCottage(mouse.x, mouse.y), clickable = pointed || creepUnder(mouse.x, mouse.y) >= 0;
    cottage.animate(now, hasCottage(), news, pointed);
    canvas.style.cursor = casting >= 0 ? 'crosshair' : clickable ? 'pointer' : '';
    if (Math.random() < 0.12) {
      const gate = Math.random() < 0.5 ? gates.entrance : gates.exit, z = Math.random() * 1.6 - 0.8;
      effects.ember(gate.x - z * HALF_W, gate.y + z * HALF_H - Math.random() * 60, gate.color, now);
    }
    if (Math.random() < 0.3) {
      const c = map.centre, a = Math.random() * Math.PI * 2;
      effects.ember(screenX(map.cellX[c], map.cellY[c]) + Math.cos(a) * 34, screenY(map.cellX[c], map.cellY[c]) + Math.sin(a) * 17, Math.random() < 0.3 ? 0x8fd0ff : 0xb98cff, now);
    }
    animate(now);
    spells.update(now);
    effects.update(now);
    drawCursor(map);
  }
  frames++;
  work += performance.now() - now;
  worst = Math.max(worst, now - lastFrame);
  lastFrame = now;
  if (now - perfSince >= 1000) {
    const fps = (frames * 1000) / (now - perfSince);
    $('perf').textContent = `${fps.toFixed(0)} fps, worst frame ${worst.toFixed(0)} ms, script ${(work / frames).toFixed(1)} ms`
      + `, ${snapshots.at(-1)?.count ?? 0} creeps, server ${state?.tickAvg.toFixed(2) ?? '-'} ms (max ${state?.tickMax.toFixed(1) ?? '-'})`;
    frames = work = worst = 0;
    perfSince = now;
  }
});

// ---- join

function askPassword(wait: number): void {
  showMessage('');
  $('title').hidden = $('join').hidden = false;
  if (wait) {
    // The password may be right, so it stays.
    const button = $('join').querySelector('button')!, end = performance.now() + wait * 1000;
    button.disabled = true;
    const count = () => {
      const left = Math.ceil((end - performance.now()) / 1000);
      button.textContent = left > 0 ? `Too many wrong passwords. Wait ${left} s` : 'Join';
      if (left > 0) setTimeout(count, 250); else button.disabled = false;
    };
    count();
    return;
  }
  passwordInput.value = '';
  passwordInput.placeholder = 'Wrong password';
  passwordInput.focus();
}
$('join').addEventListener('submit', (e) => {
  e.preventDefault();
  localStorage.setItem('lan-td-name', nameInput.value);
  localStorage.setItem('lan-td-password', passwordInput.value);
  $('join').hidden = true;
  showMessage('Joining...');
  nameInput.blur();
  startSound();
  connect(nameInput.value);
});
void mixSounds();
void uploadCreeps(app.renderer, art);
$('news').onclick = () => ($('changelog') as HTMLDialogElement).showModal();
const join = $('join').querySelector('button')!;
join.textContent = 'Join';
join.disabled = false;
const showStyle = () => {
  document.documentElement.classList.toggle('dark', isDark());
  for (const b of $('styles').querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.style === getStyle()));
};
$('styles').append(...(Object.keys(STYLES) as Style[]).map((style) => {
  const b = Object.assign(document.createElement('button'), { type: 'button', textContent: STYLES[style], title: style === 'dark' ? 'Dark graphics' : 'Bright graphics', onclick: () => setStyle(style) });
  b.dataset.style = style;
  return b;
}));
showStyle();
onStyle(() => { showStyle(); void restyle().catch((e) => console.error(e)); });
for (let i = 0; i < 26; i++) { // embers in front of the title picture
  const e = document.createElement('i');
  e.style.cssText = `left: ${Math.random() * 100}%; animation-duration: ${7 + Math.random() * 9}s; animation-delay: ${-Math.random() * 16}s; --drift: ${(Math.random() - 0.5) * 200}px`;
  $('title').append(e);
}
const volume = $<HTMLInputElement>('volume');
volume.value = String(getVolume());
volume.addEventListener('input', () => setVolume(Number(volume.value)));
volume.addEventListener('change', () => { play('gift'); volume.blur(); });
