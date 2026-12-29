// The board: rendered ground, plots with names, and the places of the gates and the vortex.
import { Container, Graphics, Sprite, Text } from 'pixi.js';
import { BUILD, type GameMap } from '../shared/map.ts';
import { loadGround } from './art.ts';
import { isDark } from './style.ts';
import type { Cottage } from './cottage.ts';
import type { Gates } from './gates.ts';
import type { Forest } from './forest.ts';
import { GROUND } from './sheets.ts';
import type { Vortex } from './vortex.ts';
import { css, HALF_H, HALF_W, screenX, screenY, shade } from './view.ts';

/** Colours on the minimap. */
const FREE = 0x3f7a45, FREE_DARK = 0x4a4a3e, WAY_IN = 0xc09a74, WAY_OUT = 0x8294b4;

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
  private readonly labels = new Container();
  private shown = '';
  private map!: GameMap;

  constructor(private readonly gates: Gates, private readonly cottage: Cottage, private readonly vortex: Vortex, private readonly forest: Forest) {
    this.layer.addChild(this.ground, this.plots, vortex.pit, this.labels);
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
    const cx = map.cellX[map.centre], cy = map.cellY[map.centre];
    this.vortex.place(screenX(cx, cy), screenY(cx, cy), cx + cy);
    this.gates.place(map);
    this.cottage.place(map);
    this.forest.place(map);
  }

  /** Colours the plots by owner. Only redraws when something changed. */
  setPlayers(players: { name: string; plot: number; online: boolean; colour: number }[], me: number, lobby: boolean): void {
    const present = players.filter((p) => p.online), mine = players[me].plot, { map } = this;
    const content = JSON.stringify([present.map((p) => [p.plot, p.name, p.colour]), mine, lobby, isDark()]);
    if (content === this.shown) return;
    this.shown = content;
    const colours = new Map(present.map((p) => [p.plot, p.colour])), others = present.length > 1;

    const g = this.plots.clear(), borders: { line: number[]; color: number }[] = [];
    this.mini.width = this.mini.height = map.dim;
    const mini = this.mini.getContext('2d')!;
    for (let t = 0; t < map.tile.length; t++) {
      const x = t % map.dim, y = Math.floor(t / map.dim), p = map.plot[t];
      if (map.tile[t] !== BUILD) continue;
      const color = colours.get(p);
      if (color !== undefined) diamond(g, x, y).fill({ color, alpha: 0.2 });
      else if (lobby) diamond(g, x, y).fill({ color: 0xffffff, alpha: 0.12 });
      mini.fillStyle = css(color === undefined ? (isDark() ? FREE_DARK : FREE) : shade(color, -0.25));
      mini.fillRect(x, y, 1, 1);
      if (color === undefined || !others) continue;
      // A line around the plot, a little inside, so that neighbours do not share it.
      const cx = screenX(x, y), cy = screenY(x, y), w = HALF_W - 3, h = HALF_H - 1.5;
      const inside = (dx: number, dy: number) => x + dx >= 0 && x + dx < map.dim && map.tile[t + dx + dy * map.dim] === BUILD && map.plot[t + dx + dy * map.dim] === p;
      const top = [cx, cy - h], right = [cx + w, cy], bottom = [cx, cy + h], left = [cx - w, cy];
      for (const [dx, dy, from, to] of [[1, 0, right, bottom], [0, 1, bottom, left], [-1, 0, left, top], [0, -1, top, right]] as const) {
        if (!inside(dx, dy)) borders.push({ line: [...from, ...to], color });
      }
    }
    // Last, so that no neighbouring tile covers them.
    for (const { line: [x1, y1, x2, y2] } of borders) g.moveTo(x1, y1).lineTo(x2, y2).stroke({ width: 4, color: 0x0b0e13, alpha: 0.3, cap: 'round' });
    for (const { line: [x1, y1, x2, y2], color } of borders) g.moveTo(x1, y1).lineTo(x2, y2).stroke({ width: 2.3, color, cap: 'round' });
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
        style: { fontFamily: 'Cinzel', fontSize: 28, fontWeight: '700', fill: owner ? shade(owner.colour, 0.45) : 0x9fd6ae, stroke: { color: 0x0b0e13, width: 6 } },
      });
      label.anchor.set(0.5);
      label.position.set(screenX(at.x, at.y), screenY(at.x, at.y));
      label.alpha = lobby ? 1 : 0.8;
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
}
