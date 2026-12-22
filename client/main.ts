import { Application, Container, Graphics, Sprite, type Texture } from 'pixi.js';
import { CREEPS, TICKS_PER_SECOND, TICKS_PER_SNAPSHOT, TOWERS, WAVES } from '../shared/data.ts';
import { BUILD, createMap, positionAt, TRACK, type GameMap } from '../shared/map.ts';
import {
  decodeSnapshot, type ClientMessage, type ServerMessage, type Snapshot, type TowerView,
} from '../shared/protocol.ts';

const TILE = 32; // pixels per tile at zoom 1
const TICK_MS = 1000 / TICKS_PER_SECOND;
/** Draw this far in the past, so there is always a newer snapshot to move towards. */
const DELAY_TICKS = TICKS_PER_SNAPSHOT + 1.5;
const SHOT_MS = 140;

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const app = new Application();
await app.init({ resizeTo: window, background: 0x0d1014, antialias: true, autoDensity: true, resolution: devicePixelRatio });
document.body.prepend(app.canvas);

const world = new Container();
const ground = new Graphics(), towerLayer = new Container(), creepLayer = new Container();
const healthBars = new Graphics(), beams = new Graphics(), cursor = new Graphics();
world.addChild(ground, towerLayer, creepLayer, healthBars, beams, cursor);
app.stage.addChild(world);

function bake(draw: (g: Graphics) => void): Texture {
  const g = new Graphics();
  draw(g);
  return app.renderer.generateTexture({ target: g, resolution: 3, antialias: true });
}
const creepTextures = CREEPS.map((c) => bake((g) => {
  const r = c.radius * TILE;
  g.circle(0, 0, r).fill(c.color).stroke({ width: 2, color: 0x101010 });
  g.circle(-r * 0.35, -r * 0.2, r * 0.17).circle(r * 0.35, -r * 0.2, r * 0.17).fill(0x1a0505);
}));
const towerTextures = TOWERS.map((t) => t.levels.map((_, level) => bake((g) => {
  const r = TILE * 0.44;
  g.circle(0, 0, r * 1.05).fill({ color: t.color, alpha: 0.16 + level * 0.12 });
  g.regularPoly(0, 0, r, 6).fill(0x3a3f4b).stroke({ width: 2, color: 0x12151b });
  g.star(0, 0, 4 + level * 2, r * 0.62, r * 0.28).fill(t.color);
})));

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
  map = createMap(m.size);
  snapshots = [];
  clockOffset = Infinity;
  playedShotsUntil = -1;
  building = selected = -1;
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
    s = new Sprite();
    s.anchor.set(0.5);
    s.position.set(t.x * TILE, t.y * TILE);
    towerLayer.addChild(s);
    towerSprites.set(t.id, s);
  }
  s.texture = towerTextures[t.kind][t.level];
}

/** Who may build where, as text; the ground is only redrawn when it changes. */
let groundPlots = '';
const miniGround = document.createElement('canvas');
function drawGround(m: GameMap, players: { plot: number }[]): void {
  const plots = players.map((p) => p.plot).join();
  if (plots === groundPlots) return;
  groundPlots = plots;
  const taken = new Set(players.map((p) => p.plot)), mine = players[me].plot;
  miniGround.width = miniGround.height = m.dim;
  const mini = miniGround.getContext('2d')!;
  ground.clear();
  for (let y = 0; y < m.dim; y++) {
    for (let x = 0; x < m.dim; x++) {
      const t = y * m.dim + x;
      if (m.tile[t] !== BUILD) continue;
      const p = m.plot[t];
      const color = p === mine ? 0x4d4526 : taken.has(p) ? (p % 2 ? 0x1d2430 : 0x232b39) : 0x1f3327;
      ground.rect((x - 0.5) * TILE + 0.5, (y - 0.5) * TILE + 0.5, TILE - 1, TILE - 1).fill(color);
      mini.fillStyle = `#${color.toString(16).padStart(6, '0')}`;
      mini.fillRect(x, y, 1, 1);
    }
  }
  const last = m.cellX.length - 1;
  for (let i = 0; i <= last; i++) {
    const color = i <= m.centre ? 0x6e5140 : 0x46536e; // warm on the way in, cold on the way out
    ground.rect((m.cellX[i] - 0.5) * TILE, (m.cellY[i] - 0.5) * TILE, TILE, TILE).fill(color);
    mini.fillStyle = `#${color.toString(16)}`;
    mini.fillRect(m.cellX[i], m.cellY[i], 1, 1);
    if (i % 6 === 3 && i < last) { // direction arrows
      const dx = m.cellX[i + 1] - m.cellX[i], dy = m.cellY[i + 1] - m.cellY[i];
      const x = m.cellX[i] * TILE, y = m.cellY[i] * TILE;
      ground.poly([x + dx * 6, y + dy * 6, x - dx * 4 - dy * 5, y - dy * 4 + dx * 5, x - dx * 4 + dy * 5, y - dy * 4 - dx * 5])
        .fill({ color: 0xffffff, alpha: 0.18 });
    }
  }
  const c = m.centre;
  ground.circle(m.cellX[c] * TILE, m.cellY[c] * TILE, TILE * 0.9).fill({ color: 0x9d5cff, alpha: 0.35 })
    .stroke({ width: 3, color: 0xc79bff });
}

// ---- camera

let needsCentering = false;
let keepOwnPlot = false;
const clampZoom = (z: number) => Math.max(0.25, Math.min(3, z));

function lookAt(x: number, y: number): void {
  world.position.set(app.screen.width / 2 - x * TILE * world.scale.x, app.screen.height / 2 - y * TILE * world.scale.y);
}
function showWholeMap(m: GameMap): void {
  // Leave room for the bars at the top and bottom.
  world.scale.set(clampZoom(Math.min(app.screen.width, app.screen.height - 140) / (m.dim * TILE)));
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
  if (drag && !drag.moved) click(e.button, tileAt(e.clientX, e.clientY));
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

function tileAt(px: number, py: number): { x: number; y: number } {
  return { x: Math.round((px - world.x) / world.scale.x / TILE), y: Math.round((py - world.y) / world.scale.y / TILE) };
}
function towerAt(x: number, y: number): TowerView | undefined {
  return [...towers.values()].find((t) => t.x === x && t.y === y);
}

function click(button: number, at: { x: number; y: number }): void {
  if (button === 2) { building = selected = -1; updateBar(); return; }
  if (button !== 0) return;
  const tower = towerAt(at.x, at.y);
  if (tower) { selected = tower.id; building = -1; }
  else if (building >= 0) send({ t: 'build', kind: building, ...at });
  else selected = -1;
  updateBar();
}

addEventListener('keydown', (e) => {
  if (!map || e.target instanceof HTMLInputElement) return;
  const n = Number(e.key) - 1;
  if (TOWERS[n]) { building = building === n ? -1 : n; selected = -1; }
  else if (e.key === 'u' && selected >= 0) send({ t: 'upgrade', id: selected });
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

let barContent = '';
function updateBar(): void {
  if (!state) return;
  const { gold } = state.players[me];
  const t = towers.get(selected);
  const next = t && TOWERS[t.kind].levels[t.level + 1];
  // Rebuild only on real changes; replacing a button mid-click would swallow the click.
  const content = JSON.stringify([state.phase, building, t, next && gold >= next.cost, TOWERS.map((k) => gold >= k.levels[0].cost)]);
  if (content === barContent) return;
  barContent = content;
  const items: HTMLElement[] = TOWERS.map((k, i) =>
    button(`${i + 1} ${k.name} (${k.levels[0].cost})`, () => { building = building === i ? -1 : i; selected = -1; },
      building === i, gold < k.levels[0].cost));
  if (t) {
    const info = document.createElement('span');
    info.textContent = `${TOWERS[t.kind].name} level ${t.level + 1}, ${state.players[t.owner].name}`;
    items.push(info);
    if (next && t.owner === me) items.push(button(`U Upgrade (${next.cost})`, () => send({ t: 'upgrade', id: t.id }), false, gold < next.cost));
  }
  if (state.phase !== 'running') items.push(button(state.phase === 'waiting' ? 'Start game' : 'Play again', () => send({ t: 'start' })));
  $('bar').replaceChildren(...items);
}

function updateHud(): void {
  if (!state || !map) return;
  $('wave').textContent = `${state.wave}/${WAVES}`;
  $('lives').textContent = String(state.lives);
  $('gold').textContent = String(state.players[me].gold);
  $('next').textContent = `${state.nextWaveIn}s`;
  $('nextBox').hidden = state.nextWaveIn === 0;
  $('players').replaceChildren(...state.players.map((p, i) => {
    const row = document.createElement('div');
    row.className = `${p.online ? '' : 'off'} ${i === me ? 'me' : ''}`;
    const name = document.createElement('span'), gold = document.createElement('span');
    name.textContent = p.name;
    gold.textContent = String(p.gold);
    row.append(name, gold);
    return row;
  }));
  showMessage(state.phase === 'won' ? 'You held the spiral!' : state.phase === 'lost' ? `Overrun in wave ${state.wave}.` : '');
  drawGround(map, state.players);
  updateBar();
  drawMinimap(map);
}

const mini = $('mini').querySelector('canvas')!;
const mini2d = mini.getContext('2d')!;
function drawMinimap(m: GameMap): void {
  const k = mini.width / m.dim;
  mini2d.imageSmoothingEnabled = false;
  mini2d.clearRect(0, 0, mini.width, mini.height);
  mini2d.drawImage(miniGround, 0, 0, mini.width, mini.height);
  const s = snapshots.at(-1);
  if (s) {
    for (let i = 0; i < s.count; i++) {
      positionAt(m, s.dist[i], pos);
      mini2d.fillStyle = s.kind[i] === 2 ? '#e2b3ff' : '#ff5a4d';
      mini2d.fillRect((pos.x + 0.5) * k - 1, (pos.y + 0.5) * k - 1, 3, 3);
    }
  }
  const z = world.scale.x * TILE;
  mini2d.strokeStyle = '#ffffffaa';
  mini2d.strokeRect((-world.x / z + 0.5) * k, (-world.y / z + 0.5) * k, (app.screen.width / z) * k, (app.screen.height / z) * k);
}
function miniJump(e: PointerEvent): void {
  if (!map || !e.buttons) return;
  const r = mini.getBoundingClientRect();
  lookAt(((e.clientX - r.left) / r.width) * map.dim - 0.5, ((e.clientY - r.top) / r.height) * map.dim - 0.5);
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
      s = new Sprite(creepTextures[to.kind[i]]);
      s.anchor.set(0.5);
      creepLayer.addChild(s);
      creepSprites.set(id, s);
    }
    s.position.set(pos.x * TILE, pos.y * TILE);
    s.tint = to.slowed[i] ? 0x8fc8ff : 0xffffff;
    if (to.health[i] < 1) {
      const r = CREEPS[to.kind[i]].radius * TILE;
      healthBars.rect(s.x - r, s.y - r - 6, 2 * r, 3).fill(0x401010);
      healthBars.rect(s.x - r, s.y - r - 6, 2 * r * to.health[i], 3).fill(0x67d154);
    }
  }

  for (const s of snapshots) {
    if (s.tick <= playedShotsUntil || s.tick > at) continue;
    playedShotsUntil = s.tick;
    for (let i = 0; i < s.shots.length; i += 2) {
      const t = towers.get(s.shots[i]), c = creepSprites.get(s.shots[i + 1]);
      if (t && c) shots.push({ x1: t.x * TILE, y1: t.y * TILE, x2: c.x, y2: c.y, color: TOWERS[t.kind].color, at: now });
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

function drawCursor(m: GameMap): void {
  cursor.clear();
  const t = towers.get(selected);
  if (t) cursor.circle(t.x * TILE, t.y * TILE, TOWERS[t.kind].range * TILE).stroke({ width: 2, color: 0xffd479 });
  if (building < 0 || !hover || !state) return;
  const { x, y } = hover, i = y * m.dim + x;
  const inside = x >= 0 && y >= 0 && x < m.dim && y < m.dim;
  if (!inside || m.tile[i] === TRACK) return;
  const owner = state.players.findIndex((p) => p.plot === m.plot[i]);
  const ok = m.tile[i] === BUILD && !towerAt(x, y) && (owner === -1 || owner === me);
  const color = ok ? 0x7dff8a : 0xff5050;
  cursor.rect((x - 0.5) * TILE, (y - 0.5) * TILE, TILE, TILE).fill({ color, alpha: 0.35 });
  if (ok) cursor.circle(x * TILE, y * TILE, TOWERS[building].range * TILE).stroke({ width: 2, color, alpha: 0.7 });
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
