// Life in the wizard's cottage: smoke, flickering windows, and a glow when there is something to buy.
// The house itself is part of the ground picture, see tools/render/cottage.ts.
import { Container, Sprite } from 'pixi.js';
import type { GameMap } from '../shared/map.ts';
import type { Art } from './art.ts';
import type { Effects } from './effects.ts';
import { COTTAGE } from './sheets.ts';
import { HALF_H, HALF_W, screenX, screenY } from './view.ts';

/** Screen pixels per tile of height, for things in the rendered pictures. */
const HEIGHT = 32 * Math.SQRT2 * Math.cos(Math.PI / 6);
const PUFFS = 9, PUFF_MS = 4200;

export class Cottage {
  /** Smoke; drawn normally, not as light. */
  readonly smoke = new Container();
  private readonly puffs: Sprite[];
  private readonly windows: Sprite[];
  private readonly halo: Sprite;
  private x = 0;
  private y = 0;

  constructor(lights: Container, art: Art, private readonly effects: Effects) {
    const dot = (tint: number, parent: Container, texture = art.glow) => {
      const s = new Sprite(texture);
      s.anchor.set(0.5);
      s.tint = tint;
      parent.addChild(s);
      return s;
    };
    this.puffs = Array.from({ length: PUFFS }, () => dot(0xc9c3d8, this.smoke, art.cloud));
    this.halo = dot(0xffc95a, lights, art.cloud);
    this.windows = COTTAGE.windows.map(() => dot(0xffb04a, lights, art.cloud));
  }

  private at([dx, high, dy]: readonly number[]): [number, number] {
    return [this.x + screenX(dx, dy), this.y + screenY(dx, dy) - high * HEIGHT];
  }

  place({ cottage }: GameMap): void {
    this.x = screenX(cottage.x, cottage.y);
    this.y = screenY(cottage.x, cottage.y);
    this.halo.position.set(this.x, this.y - 28);
    this.windows.forEach((s, i) => s.position.set(...this.at(COTTAGE.windows[i])));
  }

  /** Whether a point of the world is on the house or in its front yard. */
  contains(x: number, y: number): boolean {
    const right = x - this.x, down = y - this.y, dx = right / HALF_W / 2 + down / HALF_H / 2, dy = down / HALF_H / 2 - right / HALF_W / 2;
    return (Math.abs(right) < 64 && down < 36 && down > -125) || (Math.abs(right - 26) < 26 && down <= -125 && down > -215) || (dx > 0 && dx < 2.5 && Math.abs(dy) < 1.7);
  }

  /** `news`: there is something the player can buy now. `pointed`: the mouse is on it. */
  animate(now: number, open: boolean, news: boolean, pointed: boolean): void {
    const [cx, cy] = this.at(COTTAGE.chimney);
    this.puffs.forEach((s, i) => {
      const f = (now / PUFF_MS + i / PUFFS) % 1;
      s.position.set(cx + 26 * f * f + 5 * Math.sin(f * 7 + i), cy - 4 - 78 * f);
      s.scale.set(0.5 + 1.7 * f);
      s.alpha = (open ? 0.6 : 0.3) * Math.min(1, f * 7) * (1 - f);
    });
    this.windows.forEach((s, i) => {
      s.scale.set(1.5);
      s.alpha = (open ? 0.5 : 0.22) + 0.1 * Math.sin(now / 170 + i * 2) + 0.06 * Math.sin(now / 61 + i * 5);
    });
    const pulse = 0.5 + 0.5 * Math.sin(now / 420);
    this.halo.scale.set(9 + pulse);
    this.halo.alpha = pointed ? 0.34 : news ? 0.22 + 0.2 * pulse : 0;
    if (open && Math.random() < 0.05) { // the brew bubbles
      const [kx, ky] = this.at([COTTAGE.kettle[0], 0.31, COTTAGE.kettle[2]]);
      this.effects.ember(kx + (Math.random() - 0.5) * 7, ky, 0x7dff6a, now);
    }
    if (news && Math.random() < 0.12) this.effects.ember(this.x + (Math.random() - 0.5) * 80, this.y + 16 - Math.random() * 90, 0xffe08a, now);
  }
}
