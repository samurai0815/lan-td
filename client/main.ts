import { Application, Container, Graphics, Rectangle, Sprite, type Texture } from 'pixi.js';
import {
  available, beats, CREEPS, DIFFICULTY, ELEMENTS, GOLEM, IMP, KNIGHT, LEVEL_DAMAGE, levelCost, SELL_REFUND, SHAMAN,
  TARGET_MODES, TICKS_PER_SECOND, TICKS_PER_SNAPSHOT, TOWERS, waveKind, WAVES, WOLF, type Difficulty, type TargetMode,
} from '../shared/data.ts';
import { BUILD, createMap, positionAt, TRACK, type GameMap } from '../shared/map.ts';
import {
  decodeSnapshot, type ClientMessage, type ServerMessage, type Snapshot, type TowerView,
} from '../shared/protocol.ts';

// Isometric view: a tile is a diamond, twice as wide as it is high. Everything outside this
// file only knows tile coordinates.
const HALF_W = 32, HALF_H = 16; // pixels at zoom 1
const UNIT = 32; // pixels per tile for things that stand upright
/** A circle on the ground with radius 1 tile, as seen on screen. */
const CIRCLE_W = HALF_W * Math.SQRT2, CIRCLE_H = HALF_H * Math.SQRT2;
const screenX = (x: number, y: number) => (x - y) * HALF_W;
const screenY = (x: number, y: number) => (x + y) * HALF_H;
const TICK_MS = 1000 / TICKS_PER_SECOND;
/** Draw this far in the past, so there is always a newer snapshot to move towards. */
const DELAY_TICKS = TICKS_PER_SNAPSHOT + 1.5;
const SHOT_MS = 140;

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const app = new Application();
await app.init({ resizeTo: window, background: 0x0d1014, antialias: true, autoDensity: true, resolution: devicePixelRatio });
document.body.prepend(app.canvas);

const world = new Container();
// Towers and creeps share a layer, sorted from back to front.
const ground = new Graphics(), marks = new Graphics(), things = new Container({ sortableChildren: true });
const beams = new Graphics(), healthBars = new Graphics();
world.addChild(ground, marks, things, beams, healthBars);
app.stage.addChild(world);

/** All sprites use the same frame; its anchor is the point where they touch the ground. */
const FRAME = new Rectangle(-34, -66, 68, 86), ANCHOR_Y = 66 / 86;
function bake(draw: (g: Graphics) => void): Texture {
  const g = new Graphics();
  draw(g);
  return app.renderer.generateTexture({ target: g, frame: FRAME, resolution: 3, antialias: true });
}
function stand(texture: Texture): Sprite {
  const s = new Sprite(texture);
  s.anchor.set(0.5, ANCHOR_Y);
  things.addChild(s);
  return s;
}
function place(s: Sprite, x: number, y: number): void {
  s.position.set(screenX(x, y), screenY(x, y));
  s.zIndex = x + y;
}
/** Mixes a colour with black (amount < 0) or white (amount > 0). */
function shade(color: number, amount: number): number {
  const to = amount < 0 ? 0 : 255, k = Math.abs(amount);
  const mix = (shift: number) => Math.round(((color >> shift) & 255) * (1 - k) + to * k) << shift;
  return mix(16) | mix(8) | mix(0);
}

/** Height of a creep's centre above the ground. */
const creepLift = (kind: number) => CREEPS[kind].radius * UNIT + 3;
/** [kind][element][0 = free, 1 = still warded] */
const creepTextures = CREEPS.map((c, kind) => ELEMENTS.map((e) => [false, true].map((ward) => bake((g) => {
  const r = c.radius * UNIT, y = -creepLift(kind);
  g.ellipse(0, 0, r * 1.1, r * 0.55).fill({ color: 0, alpha: 0.4 });
  if (kind === WOLF) g.poly([-r, y - r * 1.2, -r * 0.2, y - r * 0.6, r * 0.2, y - r * 0.6, r, y - r * 1.2, r * 0.8, y + r * 0.6, 0, y + r * 1.1, -r * 0.8, y + r * 0.6]);
  else if (kind === IMP) g.regularPoly(0, y, r * 1.3, 3);
  else if (kind === KNIGHT) g.roundRect(-r * 0.85, y - r, r * 1.7, r * 2, 3);
  else if (kind === GOLEM) g.regularPoly(0, y, r * 1.1, 8);
  else g.ellipse(0, y, r * 0.95, r * 1.1);
  g.fill(e.color).stroke({ width: kind === KNIGHT ? 3 : 2, color: kind === KNIGHT ? 0xc9d1dc : 0x101010 });
  g.ellipse(-r * 0.3, y - r * 0.55, r * 0.3, r * 0.18).fill({ color: 0xffffff, alpha: 0.4 });
  if (kind === SHAMAN) g.rect(-r * 0.15, y - r * 0.6, r * 0.3, r * 1.2).rect(-r * 0.6, y - r * 0.15, r * 1.2, r * 0.3).fill(0xffffff);
  else g.circle(-r * 0.35, y - r * 0.05, r * 0.18).circle(r * 0.35, y - r * 0.05, r * 0.18).fill(0x1a0505);
  if (ward) g.circle(0, y, r + 5).fill({ color: 0xd9c8ff, alpha: 0.22 }).stroke({ width: 1.5, color: 0xd9c8ff, alpha: 0.85 });
}))));

/** Height of the crystal's centre; low enough that a tower never hides the track behind it. */
const crystalHeight = (level: number) => 20 + level * 6;
/** A box on a diamond with half width w, from height `from` to `to`. */
function block(g: Graphics, w: number, from: number, to: number, color: number): void {
  const h = w / 2;
  g.poly([-w, -from, 0, h - from, 0, h - to, -w, -to]).fill(shade(color, -0.35));
  g.poly([w, -from, 0, h - from, 0, h - to, w, -to]).fill(shade(color, -0.6));
  g.poly([-w, -to, 0, -h - to, w, -to, 0, h - to]).fill(color);
}
const towerTextures = TOWERS.map((t) => LEVEL_DAMAGE.map((_, level) => bake((g) => {
  const [a, b = a] = t.elements.map((e) => ELEMENTS[e].color);
  const top = 9 + level * 6, y = -crystalHeight(level), r = 7 + level * 1.5;
  block(g, 24, 0, 5, 0x5a6070);
  // The second element colours the column, so that both can be recognised.
  block(g, 13 + level, 5, top, shade(b, -0.25));
  if (t.aura) {
    g.ellipse(0, y, r * 1.7, r * 0.85).stroke({ width: 3, color: a });
    g.circle(0, y, r * 0.55).fill(shade(b, 0.35));
  } else {
    g.circle(0, y, r * 1.5).fill({ color: a, alpha: 0.16 + level * 0.06 });
    g.poly([0, y - r * 1.4, -r * 0.8, y, 0, y + r]).fill(shade(a, 0.25));
    g.poly([0, y - r * 1.4, r * 0.8, y, 0, y + r]).fill(shade(a, -0.25));
  }
})));
const beamColor = TOWERS.map((t) => ELEMENTS[t.elements[0]].color);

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
let difficulty: Difficulty = 'normal';
let building = -1; // tower kind being placed
let selected = -1; // tower id
let hover: { x: number; y: number } | null = null;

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
  let full = false;
  ws = new WebSocket(`ws://${location.host}`);
  ws.binaryType = 'arraybuffer';
  ws.onopen = () => { showMessage(''); send({ t: 'hello', name, key: playerKey() }); };
  ws.onmessage = (e) => {
    if (e.data instanceof ArrayBuffer) { addSnapshot(decodeSnapshot(e.data)); return; }
    const m = JSON.parse(e.data) as ServerMessage;
    if (m.t === 'full') { full = true; showMessage('All plots are taken.'); }
    else if (m.t === 'welcome') welcome(m);
    else if (m.t === 'tower') { setTower(m.tower); updateBar(); }
    else if (m.t === 'sold') { removeTower(m.id); updateBar(); }
    else { state = m; updateHud(); }
  };
  ws.onclose = () => {
    if (full) return;
    showMessage('Connection lost, trying again...');
    setTimeout(() => connect(name), 1000);
  };
}

function welcome(m: Extract<ServerMessage, { t: 'welcome' }>): void {
  me = m.you;
  ({ waveElements, stress, difficulty } = m);
  map = createMap(m.size);
  snapshots = [];
  clockOffset = Infinity;
  playedShotsUntil = -1;
  building = selected = -1;
  barContent = pickContent = '';
  towers = new Map();
  groundPlots = '';
  for (const s of towerSprites.values()) s.destroy();
  towerSprites.clear();
  for (const s of creepSprites.values()) s.destroy();
  creepSprites.clear();
  shots.length = 0;
  m.towers.forEach(setTower);
  state = null;
  needsCentering = true;
  for (const id of ['top', 'players', 'bar', 'mini', 'perf']) $(id).hidden = false;
}

function addSnapshot(s: Snapshot): void {
  snapshots.push(s);
  if (snapshots.length > 8) snapshots.shift();
  const offset = performance.now() - s.tick * TICK_MS;
  clockOffset = Math.min(offset, clockOffset + 0.5);
}

// ---- map and towers

const towerSprites = new Map<number, Sprite>();
function setTower(t: TowerView): void {
  towers.set(t.id, t);
  let s = towerSprites.get(t.id);
  if (!s) {
    s = stand(towerTextures[t.kind][t.level]);
    place(s, t.x, t.y);
    towerSprites.set(t.id, s);
  }
  s.texture = towerTextures[t.kind][t.level];
}

function removeTower(id: number): void {
  towers.delete(id);
  towerSprites.get(id)?.destroy();
  towerSprites.delete(id);
  if (selected === id) selected = -1;
}

/** Draws one tile as a diamond; `inset` leaves a gap to the neighbours. */
const diamond = (g: Graphics, x: number, y: number, inset = 0): Graphics => {
  const cx = screenX(x, y), cy = screenY(x, y), w = HALF_W - 2 * inset, h = HALF_H - inset;
  return g.poly([cx - w, cy, cx, cy - h, cx + w, cy, cx, cy + h]);
};

/** Who may build where, as text; the ground is only redrawn when it changes. */
let groundPlots = '';
const miniGround = document.createElement('canvas');
function drawGround(m: GameMap, players: { plot: number; online: boolean }[]): void {
  const present = players.filter((p) => p.online);
  const plots = present.map((p) => p.plot).join();
  if (plots === groundPlots) return;
  groundPlots = plots;
  const taken = new Set(present.map((p) => p.plot)), mine = players[me].plot;
  miniGround.width = miniGround.height = m.dim;
  const mini = miniGround.getContext('2d')!;
  ground.clear();
  for (let y = 0; y < m.dim; y++) {
    for (let x = 0; x < m.dim; x++) {
      const t = y * m.dim + x;
      if (m.tile[t] !== BUILD) continue;
      const p = m.plot[t];
      const color = p === mine ? 0x4d4526 : taken.has(p) ? (p % 2 ? 0x1d2430 : 0x232b39) : 0x1f3327;
      diamond(ground, x, y, 0.5).fill(color);
      mini.fillStyle = `#${color.toString(16).padStart(6, '0')}`;
      mini.fillRect(x, y, 1, 1);
    }
  }
  const last = m.cellX.length - 1;
  for (let i = 0; i <= last; i++) {
    const color = i <= m.centre ? 0x6e5140 : 0x46536e; // warm on the way in, cold on the way out
    diamond(ground, m.cellX[i], m.cellY[i]).fill(color);
    mini.fillStyle = `#${color.toString(16)}`;
    mini.fillRect(m.cellX[i], m.cellY[i], 1, 1);
    if (i % 6 === 3 && i < last) { // direction arrows
      const dx = m.cellX[i + 1] - m.cellX[i], dy = m.cellY[i + 1] - m.cellY[i];
      const x = m.cellX[i], y = m.cellY[i];
      const corners = [[x + dx * 0.2, y + dy * 0.2], [x - dx * 0.12 - dy * 0.16, y - dy * 0.12 + dx * 0.16], [x - dx * 0.12 + dy * 0.16, y - dy * 0.12 - dx * 0.16]];
      ground.poly(corners.flatMap(([u, v]) => [screenX(u, v), screenY(u, v)]))
        .fill({ color: 0xffffff, alpha: 0.18 });
    }
  }
  const c = m.centre;
  ground.ellipse(screenX(m.cellX[c], m.cellY[c]), screenY(m.cellX[c], m.cellY[c]), CIRCLE_W * 0.9, CIRCLE_H * 0.9).fill({ color: 0x9d5cff, alpha: 0.35 })
    .stroke({ width: 3, color: 0xc79bff });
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
/** A plot can bend around a corner, so aim at its tile closest to the average position. */
function showOwnPlot(m: GameMap): void {
  if (!state) return;
  const mine: { x: number; y: number }[] = [];
  m.plot.forEach((p, t) => { if (p === state!.players[me].plot) mine.push({ x: t % m.dim, y: Math.floor(t / m.dim) }); });
  const ax = mine.reduce((sum, t) => sum + t.x, 0) / mine.length, ay = mine.reduce((sum, t) => sum + t.y, 0) / mine.length;
  const away = (t: { x: number; y: number }) => Math.hypot(t.x - ax, t.y - ay);
  const best = mine.reduce((a, b) => (away(b) < away(a) ? b : a));
  world.scale.set(1);
  lookAt(best.x, best.y);
}

const canvas = app.canvas;
let drag: { x: number; y: number; moved: boolean } | null = null;
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('pointerdown', (e) => {
  drag = { x: e.clientX, y: e.clientY, moved: false };
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', (e) => {
  hover = tileAt(e.clientX, e.clientY);
  if (!drag) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  if (!drag.moved && Math.hypot(dx, dy) < 6) return;
  drag = { x: e.clientX, y: e.clientY, moved: true };
  world.position.set(world.x + dx, world.y + dy);
});
canvas.addEventListener('pointerup', (e) => {
  if (drag && !drag.moved) click(e.button, e.clientX, e.clientY);
  drag = null;
});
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
    if (dx < 16 && up > -10 && up < crystalHeight(t.level) + 12 && (!best || t.x + t.y > best.x + best.y)) best = t;
  }
  return best;
}
function towerAt(x: number, y: number): TowerView | undefined {
  return [...towers.values()].find((t) => t.x === x && t.y === y);
}

function click(button: number, px: number, py: number): void {
  if (button === 2) { building = selected = -1; updateBar(); return; }
  if (button !== 0) return;
  // While building only the tile counts, so that tall towers do not block the tiles behind them.
  const at = tileAt(px, py), tower = building >= 0 ? towerAt(at.x, at.y) : towerUnder(px, py);
  if (tower) { selected = tower.id; building = -1; }
  else if (building >= 0) send({ t: 'build', kind: building, ...at });
  else selected = -1;
  updateBar();
}

addEventListener('keydown', (e) => {
  if (!map || e.target instanceof HTMLInputElement) return;
  const kind = buildable()[Number(e.key) - 1];
  if (kind !== undefined) { building = building === kind ? -1 : kind; selected = -1; }
  else if (e.key === 'u' && selected >= 0) send({ t: 'upgrade', id: selected });
  else if (e.key === 's' && selected >= 0) send({ t: 'sell', id: selected });
  else if (e.key === 't' && selected >= 0) nextMode();
  else if (e.key === 'Escape') building = selected = -1;
  else if (e.key === ' ') {
    e.preventDefault();
    keepOwnPlot = !keepOwnPlot;
    if (keepOwnPlot) showOwnPlot(map); else showWholeMap(map);
  } else return;
  updateBar();
});

// ---- HUD

function showMessage(text: string): void {
  $('message').hidden = !text;
  $('message').textContent = text;
}

function button(label: string, onClick: () => void, on = false, disabled = false): HTMLButtonElement {
  const b = document.createElement('button');
  b.textContent = label;
  b.className = on ? 'on' : '';
  b.disabled = disabled;
  b.onclick = () => { onClick(); b.blur(); updateBar(); };
  return b;
}

const MODE_NAME: Record<TargetMode, string> = { exit: 'closest to exit', strong: 'strongest', near: 'nearest' };
const dots = (elements: number[]) => elements.map((e) => {
  const d = document.createElement('span');
  d.className = 'dot';
  d.style.background = `#${ELEMENTS[e].color.toString(16).padStart(6, '0')}`;
  d.title = ELEMENTS[e].name;
  return d;
});
function row(...items: (HTMLElement | string)[]): HTMLElement {
  const d = document.createElement('div');
  d.append(...items);
  return d;
}

const buildable = (): number[] =>
  TOWERS.map((_, k) => k).filter((k) => state && (stress || available(k, state.players[me].elements)));
const mayUse = (t: TowerView) => t.owner === me || !state!.players[t.owner].online;

function nextMode(): void {
  const t = towers.get(selected);
  if (t) send({ t: 'mode', id: t.id, mode: TARGET_MODES[(TARGET_MODES.indexOf(t.mode) + 1) % TARGET_MODES.length] });
}

function describe(kind: number, level: number): string {
  const k = TOWERS[kind], damage = k.damage * LEVEL_DAMAGE[level], effect = k.slow ?? k.weaken ?? k.aura?.bonus;
  return [
    k.text,
    k.damage && `${damage.toFixed(damage < 20 ? 1 : 0)} damage every ${k.cooldown} s`,
    effect && `effect ${Math.round(effect[level] * 100)}%`,
    k.stun && `${k.stun[level]} s stun`,
    `range ${k.range}`,
  ].filter(Boolean).join(', ');
}

let barContent = '';
function updateBar(): void {
  if (!state) return;
  const { gold } = state.players[me], kinds = buildable();
  if (building >= 0 && !kinds.includes(building)) building = -1;
  const t = towers.get(selected), next = t && levelCost(t.kind)[t.level + 1];
  const use = !!t && mayUse(t);
  // Rebuild only on real changes; replacing a button mid-click would swallow the click.
  const content = JSON.stringify([state.phase, difficulty, building, t, use, next && gold >= next, kinds.map((k) => [k, gold >= levelCost(k)[0]])]);
  if (content === barContent) return;
  barContent = content;

  const rows: HTMLElement[] = [];
  if (t) {
    const info = document.createElement('div');
    info.className = 'info';
    info.textContent = `${TOWERS[t.kind].name} level ${t.level + 1} (${state.players[t.owner].name}): ${describe(t.kind, t.level)}`;
    rows.push(info);
    if (use) {
      const actions = row();
      if (next) actions.append(button(`U Upgrade (${next})`, () => send({ t: 'upgrade', id: t.id }), false, gold < next));
      if (!TOWERS[t.kind].aura) actions.append(button(`T Target: ${MODE_NAME[t.mode]}`, nextMode));
      if (t.owner === me) {
        const worth = levelCost(t.kind).slice(0, t.level + 1).reduce((a, b) => a + b, 0) * SELL_REFUND;
        actions.append(button(`S Sell (+${Math.floor(worth)})`, () => send({ t: 'sell', id: t.id })));
      }
      rows.push(actions);
    }
  } else if (building >= 0) {
    const info = document.createElement('div');
    info.className = 'info';
    info.textContent = `${TOWERS[building].name}: ${describe(building, 0)}`;
    rows.push(info);
  }
  if (kinds.length) {
    rows.push(row(...(stress ? kinds.slice(0, 9) : kinds).map((k, i) => {
      const b = button(`${i + 1} ${TOWERS[k].name} (${levelCost(k)[0]})`, () => { building = building === k ? -1 : k; selected = -1; },
        building === k, gold < levelCost(k)[0] && !stress);
      b.prepend(...dots(TOWERS[k].elements));
      b.title = describe(k, 0);
      return b;
    })));
  }
  if (state.phase !== 'running') {
    rows.push(row(
      ...(Object.keys(DIFFICULTY) as Difficulty[]).map((d) => button(d, () => { difficulty = d; }, d === difficulty)),
      button(state.phase === 'waiting' ? 'Start game' : 'New game', () => send({ t: 'start', difficulty })),
    ));
  }
  $('bar').replaceChildren(...rows);
  $('bar').hidden = !rows.length;
}

let pickContent = '';
function updatePick(): void {
  if (!state) return;
  const { picks, elements } = state.players[me];
  const content = `${picks} ${elements}`;
  if (content === pickContent) return;
  pickContent = content;
  $('pick').hidden = picks <= 0;
  $('pick').replaceChildren(
    `Choose your ${['first', 'second', 'third'][elements.length]} element`,
    row(...ELEMENTS.map((e, i) => {
      const b = button(e.name, () => send({ t: 'pick', element: i }), false, elements.includes(i));
      b.prepend(...dots([i]));
      const small = document.createElement('small');
      small.textContent = `beats ${ELEMENTS[beats(i)].name}`;
      b.append(small);
      return b;
    })),
  );
}

const GIFT = 50;
function updateHud(): void {
  if (!state || !map) return;
  $('wave').textContent = `${state.wave}/${WAVES}`;
  $('lives').textContent = String(state.lives);
  $('gold').textContent = String(state.players[me].gold);
  $('next').textContent = `${state.nextWaveIn}s`;
  $('nextBox').hidden = state.nextWaveIn === 0;
  if (state.wave < WAVES) {
    const e = waveElements[state.wave], counter = ELEMENTS.findIndex((_, i) => beats(i) === e);
    $('nextWhat').replaceChildren(...dots([e]), `${CREEPS[waveKind(state.wave + 1)].name}, weak to `, ...dots([counter]), ELEMENTS[counter].name);
  }
  const total = state.players.reduce((sum, p) => sum + p.score, 0) || 1;
  const head = row(...['Player', '', 'Share', 'Gold'].map((text) => Object.assign(document.createElement('span'), { textContent: text })));
  head.className = 'head';
  $('players').replaceChildren(head, ...state.players.map((p, i) => {
    const cells = [p.name, '', `${Math.round((p.score / total) * 100)}%`, String(p.gold)].map((text) =>
      Object.assign(document.createElement('span'), { textContent: text }));
    cells[1].append(...dots(p.elements));
    const line = row(...cells);
    line.className = `${p.online ? '' : 'off'} ${i === me ? 'me' : ''}`;
    if (i !== me) {
      line.title = `Click to give ${GIFT} gold`;
      // The list is rebuilt several times per second, so a click might never complete.
      line.onpointerdown = () => send({ t: 'gift', to: i, amount: GIFT });
    }
    return line;
  }));
  showMessage(state.phase === 'won' ? 'You held the spiral!' : state.phase === 'lost' ? `Overrun in wave ${state.wave}.` : '');
  drawGround(map, state.players);
  updateBar();
  updatePick();
  drawMinimap(map);
}

const mini = $('mini').querySelector('canvas')!;
const mini2d = mini.getContext('2d')!;
function drawMinimap(m: GameMap): void {
  const k = mini.width / (2 * m.dim); // pixels per half tile
  mini2d.setTransform(1, 0, 0, 1, 0, 0);
  mini2d.clearRect(0, 0, mini.width, mini.height);
  // From here on in tile coordinates, seen from the same angle as the map.
  mini2d.setTransform(k, k / 2, -k, k / 2, mini.width / 2, 0);
  mini2d.drawImage(miniGround, 0, 0);
  const s = snapshots.at(-1);
  if (s) {
    for (let i = 0; i < s.count; i++) {
      positionAt(m, s.dist[i], pos);
      mini2d.fillStyle = s.kind[i] === GOLEM ? '#ffffff' : '#ff5a4d';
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
const creepSprites = new Map<number, Sprite>();
const shots: { x1: number; y1: number; x2: number; y2: number; color: number; at: number }[] = [];

function drawCreeps(m: GameMap, now: number): void {
  const at = (now - clockOffset) / TICK_MS - DELAY_TICKS;
  let b = snapshots.findIndex((s) => s.tick >= at);
  if (b === -1) b = snapshots.length - 1;
  const to = snapshots[b], from = snapshots[Math.max(0, b - 1)];
  const f = to === from ? 1 : Math.max(0, Math.min(1, (at - from.tick) / (to.tick - from.tick)));

  healthBars.clear();
  for (let i = 0; i < to.count; i++) {
    const id = to.id[i], j = from.index.get(id);
    const dist = j === undefined ? to.dist[i] : from.dist[j] + (to.dist[i] - from.dist[j]) * f;
    positionAt(m, dist, pos);
    let s = creepSprites.get(id);
    if (!s) {
      s = stand(creepTextures[to.kind[i]][to.element[i]][0]);
      creepSprites.set(id, s);
    }
    place(s, pos.x, pos.y);
    s.texture = creepTextures[to.kind[i]][to.element[i]][dist < m.centre ? 1 : 0];
    s.tint = to.weakened[i] ? 0xffb0b0 : to.slowed[i] ? 0xa8c8ff : 0xffffff;
    if (to.health[i] < 1) {
      const r = CREEPS[to.kind[i]].radius * UNIT, y = s.y - creepLift(to.kind[i]) - r - 8;
      healthBars.rect(s.x - r, y, 2 * r, 3).fill(0x401010);
      healthBars.rect(s.x - r, y, 2 * r * to.health[i], 3).fill(0x67d154);
    }
  }

  for (const s of snapshots) {
    if (s.tick <= playedShotsUntil || s.tick > at) continue;
    playedShotsUntil = s.tick;
    for (let i = 0; i < s.shots.length; i += 2) {
      const t = towers.get(s.shots[i]), c = creepSprites.get(s.shots[i + 1]);
      if (t && c) shots.push({ x1: screenX(t.x, t.y), y1: screenY(t.x, t.y) - crystalHeight(t.level), x2: c.x, y2: c.y - 12, color: beamColor[t.kind], at: now });
    }
  }
  // After the shots, so that a killing shot still finds its target.
  for (const [id, s] of creepSprites) {
    if (!to.index.has(id)) { s.destroy(); creepSprites.delete(id); }
  }
}

function drawBeams(now: number): void {
  beams.clear();
  let kept = 0;
  for (const s of shots) {
    const age = (now - s.at) / SHOT_MS;
    if (age >= 1) continue;
    shots[kept++] = s;
    beams.moveTo(s.x1, s.y1).lineTo(s.x2, s.y2).stroke({ width: 3 * (1 - age) + 1, color: s.color, alpha: 1 - age });
    beams.circle(s.x2, s.y2, 4 + age * 8).fill({ color: s.color, alpha: 0.5 * (1 - age) });
  }
  shots.length = kept;
}

function rangeRing(x: number, y: number, range: number, color: number): void {
  marks.ellipse(screenX(x, y), screenY(x, y), range * CIRCLE_W, range * CIRCLE_H).fill({ color, alpha: 0.06 }).stroke({ width: 2, color, alpha: 0.8 });
}

function drawCursor(m: GameMap): void {
  marks.clear();
  const t = towers.get(selected);
  if (t) rangeRing(t.x, t.y, TOWERS[t.kind].range, 0xffd479);
  if (building < 0 || !hover || !state) return;
  const { x, y } = hover, i = y * m.dim + x;
  const inside = x >= 0 && y >= 0 && x < m.dim && y < m.dim;
  if (!inside || m.tile[i] === TRACK) return;
  const owner = state.players.findIndex((p) => p.online && p.plot === m.plot[i]);
  const ok = m.tile[i] === BUILD && !towerAt(x, y) && (owner === -1 || owner === me);
  const color = ok ? 0x7dff8a : 0xff5050;
  diamond(marks, x, y).fill({ color, alpha: 0.4 });
  if (ok) rangeRing(x, y, TOWERS[building].range, color);
}

let frames = 0, work = 0, worst = 0, lastFrame = performance.now(), perfSince = lastFrame;
app.ticker.add(() => {
  const now = performance.now();
  if (map) {
    if (needsCentering) { showWholeMap(map); needsCentering = keepOwnPlot = false; }
    if (snapshots.length) drawCreeps(map, now);
    drawBeams(now);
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

const nameInput = $<HTMLInputElement>('name');
nameInput.value = localStorage.getItem('lan-td-name') ?? '';
$('join').addEventListener('submit', (e) => {
  e.preventDefault();
  localStorage.setItem('lan-td-name', nameInput.value);
  $('join').hidden = true;
  nameInput.blur();
  connect(nameInput.value);
});
