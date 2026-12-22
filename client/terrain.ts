// The board: ground, tracks, plots with names, decoration, portal and gates.
import { Container, Graphics, Sprite, Text } from 'pixi.js';
import { BUILD, NONE, TRACK, type GameMap } from '../shared/map.ts';
import { ANCHOR_Y, type Art } from './art.ts';
import { GATE, GROUND, SCALE } from './sheets.ts';
import { CIRCLE_H, CIRCLE_W, css, HALF_H, HALF_W, screenX, screenY, shade } from './view.ts';

const GRASS = 0x243a2f, SOIL = 0x262d38, OWN = 0x5a4d24, WAY_IN = 0x75584a, WAY_OUT = 0x4c5b78;

/** Always the same "random" number for a tile, 0..1. */
function noise(x: number, y: number, n = 0): number {
  const v = Math.sin(x * 127.1 + y * 311.7 + n * 74.7) * 43758.5453;
  return v - Math.floor(v);
}
/** Draws one tile as a diamond; `inset` leaves a gap to the neighbours. */
export function diamond(g: Graphics, x: number, y: number, inset = 0): Graphics {
  const cx = screenX(x, y), cy = screenY(x, y), w = HALF_W - 2 * inset, h = HALF_H - inset;
  return g.poly([cx - w, cy, cx, cy - h, cx + w, cy, cx, cy + h]);
}

export class Terrain {
  /** Everything that lies flat. */
  readonly layer = new Container();
  /** Small picture for the minimap, one pixel per tile. */
  readonly mini = document.createElement('canvas');
  private readonly ground = new Graphics();
  private readonly plots = new Graphics();
  private readonly tracks = new Graphics();
  private readonly portal = new Graphics();
  private readonly labels = new Container();
  private decoration: Sprite[] = [];
  private shown = '';
  private map!: GameMap;
  /** The ground rendered in 3D, if there is one for this map size. */
  private readonly picture = new Sprite();

  constructor(private readonly things: Container, private readonly art: Art) {
    this.layer.addChild(this.picture, this.ground, this.plots, this.tracks, this.portal, this.labels);
  }

  setMap(map: GameMap): void {
    this.map = map;
    this.shown = '';
    const picture = this.art.rendered.ground[map.size];
    this.picture.visible = !!picture;
    this.ground.visible = this.tracks.visible = !picture;
    if (picture) {
      this.picture.texture = picture;
      this.picture.scale.set(1 / SCALE);
      this.picture.position.set(-map.dim * HALF_W - GROUND.side, -GROUND.top - HALF_H);
    }
    this.drawGround();
    this.drawTracks();
    this.decorate();
  }

  /** Colours the plots by owner. Only redraws when something changed. */
  setPlayers(players: { name: string; plot: number; online: boolean }[], me: number, lobby: boolean): void {
    const present = players.filter((p) => p.online), mine = players[me].plot, { map } = this;
    const content = JSON.stringify([present.map((p) => [p.plot, p.name]), mine, lobby]);
    if (content === this.shown) return;
    this.shown = content;
    const taken = new Set(present.map((p) => p.plot));
    const colour = (p: number) => (p === mine ? OWN : taken.has(p) ? shade(SOIL, p % 2 ? 0.05 : -0.12) : GRASS);

    const g = this.plots.clear(), borders: number[][] = [];
    this.mini.width = this.mini.height = map.dim;
    const mini = this.mini.getContext('2d')!;
    for (let t = 0; t < map.tile.length; t++) {
      const x = t % map.dim, y = Math.floor(t / map.dim), p = map.plot[t];
      if (map.tile[t] !== BUILD) continue;
      if (this.picture.visible) {
        if (p === mine) diamond(g, x, y).fill({ color: 0xffc23a, alpha: 0.2 });
        else if (lobby && !taken.has(p)) diamond(g, x, y).fill({ color: 0xffffff, alpha: 0.12 });
      } else diamond(g, x, y, 0.6).fill(shade(colour(p), (noise(x, y) - 0.5) * 0.16));
      if (!this.picture.visible && noise(x, y, 1) > 0.8) { // tufts and pebbles
        const u = screenX(x, y) + (noise(x, y, 2) - 0.5) * 26, v = screenY(x, y) + (noise(x, y, 3) - 0.5) * 11;
        g.ellipse(u, v, 2.6, 1.3).fill({ color: shade(colour(p), 0.22), alpha: 0.7 });
      }
      mini.fillStyle = css(colour(p));
      mini.fillRect(x, y, 1, 1);
      // Border towards other plots
      const cx = screenX(x, y), cy = screenY(x, y);
      const border = (dx: number, x1: number, y1: number, x2: number, y2: number) => {
        if (map.tile[t + dx] === BUILD && map.plot[t + dx] !== p) borders.push([x1, y1, x2, y2]);
      };
      border(1, cx, cy + HALF_H, cx + HALF_W, cy);
      border(map.dim, cx - HALF_W, cy, cx, cy + HALF_H);
    }
    // Last, so that no neighbouring tile covers them.
    for (const [x1, y1, x2, y2] of borders) g.moveTo(x1, y1).lineTo(x2, y2).stroke({ width: 4, color: 0xe3bd5f, cap: 'round' });
    for (let i = 0; i < map.cellX.length; i++) {
      mini.fillStyle = css(i <= map.centre ? WAY_IN : WAY_OUT);
      mini.fillRect(map.cellX[i], map.cellY[i], 1, 1);
    }

    for (const l of this.labels.removeChildren()) l.destroy();
    for (let p = 0; p < map.size; p++) {
      const owner = present.find((o) => o.plot === p);
      if (!owner && !lobby) continue;
      const at = this.plotCentre(p);
      const label = new Text({
        text: owner?.name ?? 'free',
        style: { fontFamily: 'system-ui, sans-serif', fontSize: 30, fontWeight: '700', fill: owner ? (p === mine ? 0xffdf8a : 0xffffff) : 0x9fd6ae, stroke: { color: 0x0b0e13, width: 6 } },
      });
      label.anchor.set(0.5);
      label.position.set(screenX(at.x, at.y), screenY(at.x, at.y));
      label.alpha = lobby ? 1 : 0.45;
      this.labels.addChild(label);
    }
  }

  /** A plot can bend around a corner, so this is its tile closest to the average position. */
  plotCentre(plot: number): { x: number; y: number } {
    const { map } = this, tiles: { x: number; y: number }[] = [];
    map.plot.forEach((p, t) => { if (p === plot) tiles.push({ x: t % map.dim, y: Math.floor(t / map.dim) }); });
    const ax = tiles.reduce((sum, t) => sum + t.x, 0) / tiles.length, ay = tiles.reduce((sum, t) => sum + t.y, 0) / tiles.length;
    const away = (t: { x: number; y: number }) => Math.hypot(t.x - ax, t.y - ay);
    return tiles.reduce((a, b) => (away(b) < away(a) ? b : a));
  }

  /** The turning portal in the centre. */
  animate(now: number): void {
    const { map } = this, x = screenX(map.cellX[map.centre], map.cellY[map.centre]), y = screenY(map.cellX[map.centre], map.cellY[map.centre]);
    const g = this.portal.clear();
    g.ellipse(x, y, CIRCLE_W * 1.05, CIRCLE_H * 1.05).fill({ color: 0x1a0d33, alpha: 0.85 }).stroke({ width: 4, color: 0x8d7fb0 });
    for (let arm = 0; arm < 3; arm++) {
      for (let i = 0; i <= 14; i++) {
        const a = now / 700 + (arm * Math.PI * 2) / 3 + i * 0.28, r = i / 14;
        const px = x + Math.cos(a) * r * CIRCLE_W, py = y + Math.sin(a) * r * CIRCLE_H;
        if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
      }
      g.stroke({ width: 3, color: 0xb98cff, alpha: 0.85 });
    }
    g.ellipse(x, y, 10, 5).fill({ color: 0xffffff, alpha: 0.6 + 0.3 * Math.sin(now / 200) });
  }

  private drawGround(): void {
    const { map, ground: g } = this, from = 0.5, to = map.dim - 1.5, depth = 46;
    g.clear();
    const corner = (x: number, y: number) => [screenX(x, y), screenY(x, y)];
    const [lx, ly] = corner(from, to), [bx, by] = corner(to, to), [rx, ry] = corner(to, from), [tx, ty] = corner(from, from);
    // The board is a floating slab of earth.
    g.poly([lx, ly, bx, by, bx, by + depth, lx, ly + depth]).fill(0x2b211d);
    g.poly([rx, ry, bx, by, bx, by + depth, rx, ry + depth]).fill(0x1c1614);
    for (let i = 1; i < 4; i++) {
      const d = (depth * i) / 4;
      g.moveTo(lx, ly + d).lineTo(bx, by + d).lineTo(rx, ry + d).stroke({ width: 2, color: 0x0f0c0b, alpha: 0.5 });
    }
    g.poly([lx, ly, bx, by, rx, ry, tx, ty]).fill(0x1d2f26);
    for (let y = 1; y < map.dim - 1; y++) {
      for (let x = 1; x < map.dim - 1; x++) {
        if (map.tile[y * map.dim + x] !== NONE) continue;
        diamond(g, x, y).fill(shade(0x1f3329, (noise(x, y) - 0.5) * 0.18));
      }
    }
  }

  private drawTracks(): void {
    const { map, tracks: g } = this, last = map.cellX.length - 1;
    g.clear();
    for (let i = 0; i <= last; i++) {
      const x = map.cellX[i], y = map.cellY[i], base = i <= map.centre ? WAY_IN : WAY_OUT;
      const cx = screenX(x, y), cy = screenY(x, y);
      diamond(g, x, y).fill(shade(base, (noise(x, y) - 0.5) * 0.12));
      for (let n = 0; n < 4; n++) { // paving stones
        const u = x + (n % 2 ? 0.23 : -0.23), v = y + (n < 2 ? -0.23 : 0.23), s = 0.17 + noise(x, y, n) * 0.05;
        const points = [[u - s, v - s], [u + s, v - s], [u + s, v + s], [u - s, v + s]].flatMap(([a, b]) => [screenX(a, b), screenY(a, b)]);
        g.poly(points).fill(shade(base, (noise(x, y, n + 5) - 0.35) * 0.24));
      }
      // Kerb: dark on the far side, light on the near side
      const free = (dx: number, dy: number) => map.tile[(y + dy) * map.dim + x + dx] !== TRACK;
      if (free(-1, 0)) g.moveTo(cx - HALF_W, cy).lineTo(cx, cy - HALF_H).stroke({ width: 3, color: shade(base, -0.55) });
      if (free(0, -1)) g.moveTo(cx, cy - HALF_H).lineTo(cx + HALF_W, cy).stroke({ width: 3, color: shade(base, -0.55) });
      if (free(1, 0)) g.moveTo(cx + HALF_W, cy).lineTo(cx, cy + HALF_H).stroke({ width: 2, color: shade(base, 0.25) });
      if (free(0, 1)) g.moveTo(cx - HALF_W, cy).lineTo(cx, cy + HALF_H).stroke({ width: 2, color: shade(base, 0.25) });
      if (i % 6 === 3 && i < last) { // direction arrows
        const dx = map.cellX[i + 1] - x, dy = map.cellY[i + 1] - y;
        const corners = [[x + dx * 0.24, y + dy * 0.24], [x - dx * 0.14 - dy * 0.2, y - dy * 0.14 + dx * 0.2], [x - dx * 0.14 + dy * 0.2, y - dy * 0.14 - dx * 0.2]];
        g.poly(corners.flatMap(([u, v]) => [screenX(u, v), screenY(u, v)])).fill({ color: 0xffffff, alpha: 0.28 });
      }
    }
  }

  private decorate(): void {
    const { map, art } = this, last = map.cellX.length - 1, edge = map.dim - 2;
    for (const s of this.decoration) s.destroy();
    this.decoration = [];
    if (this.picture.visible) { // everything else is part of the picture
      for (const [gate, i] of [[art.rendered.gates.entrance, 0], [art.rendered.gates.exit, last]] as const) {
        const s = new Sprite(gate), x = map.cellX[i], y = map.cellY[i];
        s.anchor.set(GATE.anchorX / GATE.width, GATE.anchorY / GATE.height);
        s.position.set(screenX(x, y), screenY(x, y));
        s.zIndex = x + y;
        this.things.addChild(s);
        this.decoration.push(s);
      }
      return;
    }
    const put = (texture: Sprite['texture'], x: number, y: number) => {
      const s = new Sprite(texture);
      s.anchor.set(0.5, ANCHOR_Y);
      s.position.set(screenX(x, y), screenY(x, y));
      s.zIndex = x + y;
      this.things.addChild(s);
      this.decoration.push(s);
    };
    for (let y = 1; y <= edge; y++) {
      for (let x = 1; x <= edge; x++) {
        if (map.tile[y * map.dim + x] !== NONE) continue;
        const n = noise(x, y, 9), kind = Math.floor(noise(x, y, 10) * 3);
        if (x < 4 && y > map.cellY[last] - 4) continue; // keep the gates in view
        const outside = x === 1 || y === 1 || x === edge || y === edge;
        // Tall trees only behind the map, where they hide nothing.
        if (!outside) { if (n > 0.55) put(art.crystals[kind % 2], x, y); }
        else if (x === 1 || y === 1) { if (n > 0.3) put(art.trees[kind], x, y); }
        else if (n > 0.6) put(art.rocks[kind], x, y);
      }
    }
    put(art.gates.entrance, map.cellX[0], map.cellY[0]);
    put(art.gates.exit, map.cellX[last], map.cellY[last]);
  }
}
