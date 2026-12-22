// The board: rendered ground, plots with names, portal and gates.
import { Container, Graphics, Sprite, Text } from 'pixi.js';
import { BUILD, type GameMap } from '../shared/map.ts';
import { loadGround, type Art } from './art.ts';
import { GROUND } from './sheets.ts';
import { CIRCLE_H, CIRCLE_W, css, HALF_H, HALF_W, screenX, screenY } from './view.ts';

/** Colours on the minimap. */
const FREE = 0x3f7a45, TAKEN = 0x2c5638, OWN = 0xb8963a, WAY_IN = 0xc09a74, WAY_OUT = 0x8294b4;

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
  /** Lies under everything; one picture per map size. */
  private readonly ground = new Sprite();
  private readonly plots = new Graphics();
  private readonly portal = new Graphics();
  private readonly labels = new Container();
  private gates: Sprite[] = [];
  private shown = '';
  private map!: GameMap;

  constructor(private readonly things: Container, private readonly art: Art) {
    this.layer.addChild(this.ground, this.plots, this.portal, this.labels);
  }

  setMap(map: GameMap): void {
    if (this.map?.size !== map.size) {
      this.ground.visible = false;
      void loadGround(map.size).then((texture) => {
        if (this.map.size !== map.size) return; // changed again in the meantime
        this.ground.texture = texture;
        this.ground.scale.set((map.dim * 2 * HALF_W + 2 * GROUND.side) / texture.width);
        this.ground.position.set(-map.dim * HALF_W - GROUND.side, -GROUND.top - HALF_H);
        this.ground.visible = true;
      });
    }
    this.map = map;
    this.shown = '';
    for (const s of this.gates) s.destroy();
    this.gates = [[this.art.gates.entrance, 0] as const, [this.art.gates.exit, map.cellX.length - 1] as const].map(([texture, i]) => {
      const s = new Sprite(texture), x = map.cellX[i], y = map.cellY[i];
      s.position.set(screenX(x, y), screenY(x, y));
      s.zIndex = x + y;
      this.things.addChild(s);
      return s;
    });
  }

  /** Colours the plots by owner. Only redraws when something changed. */
  setPlayers(players: { name: string; plot: number; online: boolean }[], me: number, lobby: boolean): void {
    const present = players.filter((p) => p.online), mine = players[me].plot, { map } = this;
    const content = JSON.stringify([present.map((p) => [p.plot, p.name]), mine, lobby]);
    if (content === this.shown) return;
    this.shown = content;
    const taken = new Set(present.map((p) => p.plot));

    const g = this.plots.clear(), borders: number[][] = [];
    this.mini.width = this.mini.height = map.dim;
    const mini = this.mini.getContext('2d')!;
    for (let t = 0; t < map.tile.length; t++) {
      const x = t % map.dim, y = Math.floor(t / map.dim), p = map.plot[t];
      if (map.tile[t] !== BUILD) continue;
      if (p === mine) diamond(g, x, y).fill({ color: 0xffc23a, alpha: 0.2 });
      else if (lobby && !taken.has(p)) diamond(g, x, y).fill({ color: 0xffffff, alpha: 0.12 });
      mini.fillStyle = css(p === mine ? OWN : taken.has(p) ? TAKEN : FREE);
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
}
