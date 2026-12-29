// Entrance and exit: stone arches with a moving veil that lights up when a creep goes through.
import { Container, Mesh, MeshGeometry, Shader, Sprite, type Text } from 'pixi.js';
import type { GameMap } from '../shared/map.ts';
import type { Art } from './art.ts';
import { isDark } from './style.ts';
import { PRECISE, VERTEX } from './vortex-shader.ts';
import { HALF_H, HALF_W, screenX, screenY } from './view.ts';

/** The veil: half its width in tiles, its height in pixels. */
const HALF = 0.88, HIGH = 104;
/** Losses within the first time are added up; then the number floats away. */
const LOSS_STAYS = 1100, LOSS_FLOATS = 1300;

/** vUV runs from the far to the near pillar and from the top to the ground. */
const FRAGMENT = `
in vec2 vUV;
out vec4 finalColor;
uniform float uTime, uFlash, uDark, uFlames;
uniform vec3 uTint, uHot;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
/** Dark style: a black hole with a burning edge, and flames that climb from the ground. */
vec4 abyss(vec2 p, float rim) {
  vec2 c = p - vec2(0.0, 0.45);
  c += 0.05 * vec2(noise(p * 4.0 + uTime * 0.7), noise(p * 4.0 - uTime * 0.6)) - 0.025;
  float r = length(c * vec2(1.0, 0.72)), a = atan(c.y, c.x);
  float cloud = noise(p * 2.6 + vec2(0.0, uTime * 0.5)) * 0.6 + noise(p * 6.0 + vec2(uTime * 0.2, uTime * 1.1)) * 0.4;
  float arms = pow(0.5 + 0.5 * cos(a * 2.0 + 4.6 * log(r + 0.08) + uTime * 1.9 + cloud * 3.4), 2.0);
  float hole = smoothstep(0.17, 0.36, r + 0.05 * cloud), edge = exp(-pow((r - 0.37 - 0.05 * cloud) * 11.0, 2.0));
  float heat = hole * (0.10 + 0.22 * cloud + 0.55 * arms * (0.35 + 0.8 * cloud)) + edge * (0.62 + 0.2 * sin(uTime * 2.6 + a * 2.0));
  float up = 1.76 - p.y; // above the ground
  float tongues = noise(vec2(p.x * 5.5 + cloud, p.y * 2.2 + uTime * 2.6)) * 0.65 + noise(vec2(p.x * 11.0, p.y * 4.0 + uTime * 4.2)) * 0.35;
  heat += uFlames * 1.5 * smoothstep(0.0, 0.5, tongues - up * 0.62 + 0.02) * (0.6 + 0.4 * tongues);
  heat += 0.55 * exp(-rim * 13.0) * (0.8 + 0.2 * sin(uTime * 3.0 + p.y * 5.0));
  heat += uFlash * (0.8 * exp(-r * r * 2.2) + 0.4 * pow(0.5 + 0.5 * cos(r * 13.0 - uTime * 14.0), 3.0));
  vec3 color = uTint * smoothstep(0.02, 0.6, heat) + uHot * smoothstep(0.5, 1.15, heat) + vec3(1.0, 0.9, 0.7) * smoothstep(1.1, 1.9, heat) * 0.5;
  float alpha = smoothstep(0.0, 0.03, rim);
  return vec4(min(color, 1.0) * alpha, alpha);
}
void main() {
  // Tiles from the middle of the round top; below it the sides are straight.
  vec2 p = vec2((vUV.x - 0.5) * 1.76, vUV.y * 2.64 - 0.88);
  float rim = 0.88 - length(vec2(p.x, min(p.y, 0.0)));
  if (rim < 0.0) discard;
  if (uDark > 0.5) { finalColor = abyss(p, rim); return; }
  vec2 c = p - vec2(0.0, 0.6);
  float r = length(c * vec2(1.0, 0.7)), a = atan(c.y, c.x);
  // Bright arms that turn around the middle, clouds between them and light that rises
  float cloud = noise(p * 2.2 + vec2(0.0, uTime * 0.4));
  float arms = pow(0.5 + 0.5 * cos(a * 3.0 + 3.2 * log(r + 0.12) + uTime * 1.5 + cloud * 2.6), 2.5);
  float rise = noise(vec2(p.x * 6.0 + cloud * 1.5, p.y * 1.4 + uTime * 1.1));
  float light = 0.34 + 0.3 * cloud + 0.62 * arms * (0.45 + 0.75 * cloud) + 0.3 * rise * rise;
  light += 0.7 * exp(-rim * 10.0) * (0.85 + 0.15 * sin(uTime * 2.3 + p.y * 4.0));
  light += (0.55 + 0.12 * sin(uTime * 2.0)) * exp(-r * r * 9.0);
  // Waves run outwards when something goes through
  light += uFlash * (0.6 * exp(-r * r * 1.6) + 0.45 * pow(0.5 + 0.5 * cos(r * 13.0 - uTime * 14.0), 3.0));
  vec3 color = uTint * min(light, 1.0) + vec3(1.0, 0.92, 0.85) * max(0.0, light - 0.8) * 0.8;
  float alpha = smoothstep(0.0, 0.03, rim) * min(1.0, 0.85 + 0.15 * light);
  finalColor = vec4(min(color, 1.0) * alpha, alpha);
}`;

const rgb = (color: number): number[] => [color >> 16, (color >> 8) & 255, color & 255].map((v) => v / 255);
/** Colours of a gate in the dark style. Only the entrance leads to hell; the exit stays blue, so that nobody mixes them up. */
interface Abyss { tint: number; hot: number; flames: number }
const SPARKS = 14;

class Gate {
  private readonly sparks: { sprite: Sprite; seed: number }[] = [];
  private dark?: boolean;
  private readonly shader: Shader;
  private readonly veil: Mesh<MeshGeometry, Shader>;
  private readonly stones: Sprite[];
  private readonly halo: Sprite;
  private readonly floor: Sprite;
  private flash = 0;
  private last = 0;
  x = 0;
  y = 0;

  constructor(things: Container, lights: Container, art: Art, textures: Art['gates']['entrance'], private readonly bright: number, private readonly abyss: Abyss) {
    this.shader = Shader.from({
      gl: { vertex: VERTEX, fragment: FRAGMENT, ...PRECISE },
      resources: { gate: {
        uTime: { value: 0, type: 'f32' }, uFlash: { value: 0, type: 'f32' },
        uDark: { value: 0, type: 'f32' }, uFlames: { value: abyss.flames, type: 'f32' },
        uTint: { value: new Float32Array(rgb(bright)), type: 'vec3<f32>' }, uHot: { value: new Float32Array(rgb(abyss.hot)), type: 'vec3<f32>' },
      } },
    });
    const w = HALF * HALF_W, h = HALF * HALF_H;
    this.veil = new Mesh({
      geometry: new MeshGeometry({
        positions: new Float32Array([w, -h - HIGH, -w, h - HIGH, -w, h, w, -h]),
        uvs: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]),
        indices: new Uint32Array([0, 1, 2, 0, 2, 3]),
      }),
      shader: this.shader,
    });
    this.stones = textures.map((t) => new Sprite(t));
    things.addChild(this.veil, ...this.stones);
    [this.halo, this.floor] = [0, 1].map(() => {
      const s = new Sprite(art.glow);
      s.anchor.set(0.5);
      s.tint = bright;
      lights.addChild(s);
      return s;
    });
    if (abyss.flames) for (let i = 0; i < SPARKS; i++) {
      const sprite = new Sprite(art.glow);
      sprite.anchor.set(0.5);
      lights.addChild(sprite);
      this.sparks.push({ sprite, seed: i * 0.618 });
    }
  }

  place(tileX: number, tileY: number): void {
    const x = this.x = screenX(tileX, tileY), y = this.y = screenY(tileX, tileY), depth = tileX + tileY;
    for (const s of [this.veil, ...this.stones]) s.position.set(x, y);
    this.veil.zIndex = depth - 0.2;
    this.stones[0].zIndex = depth - 0.1;
    this.stones[1].zIndex = depth + 1; // stands one tile closer
    this.halo.position.set(x, y - HIGH / 2);
    this.floor.position.set(x + 26, y + 13);
  }

  /** Of the light on everything that goes through. */
  get color(): number { return this.dark ? this.abyss.hot : this.bright; }

  /** The player may change the style at any time. */
  private restyle(): void {
    if (this.dark === isDark()) return;
    this.dark = isDark();
    const { uniforms } = this.shader.resources.gate, tint = this.dark ? this.abyss.tint : this.bright;
    uniforms.uDark = this.dark ? 1 : 0;
    uniforms.uTint = new Float32Array(rgb(tint));
    this.halo.tint = this.floor.tint = tint;
    for (const { sprite } of this.sparks) sprite.visible = this.dark;
  }

  pulse(strength: number): void { this.flash = Math.max(this.flash, Math.min(strength, this.flash + 0.7 * strength)); }

  animate(now: number): void {
    this.restyle();
    const uniforms = this.shader.resources.gate.uniforms, breath = 0.5 + 0.5 * Math.sin(now / 700 + this.x);
    this.flash *= Math.exp((this.last - now) / 380);
    this.last = now;
    uniforms.uTime = now / 1000;
    uniforms.uFlash = this.flash;
    this.halo.scale.set(5.5 + this.flash * 2, 7 + this.flash * 2);
    this.halo.alpha = 0.1 + 0.04 * breath + 0.3 * this.flash;
    this.floor.scale.set(5 + this.flash * 2, 2.6 + this.flash);
    this.floor.alpha = 0.12 + 0.05 * breath + 0.4 * this.flash;
    if (!this.dark) return;
    this.halo.alpha += 0.08;
    this.floor.alpha += 0.16;
    for (const { sprite, seed } of this.sparks) { // they rise out of the fire and drift off
      const t = now / 2600 + seed, turn = Math.floor(t), f = t - turn, along = ((seed * 7 + turn * 0.618) % 1) - 0.5;
      sprite.position.set(this.x - along * 2 * HALF * HALF_W * 0.85 + 14 * f + 5 * Math.sin(now / 300 + seed * 20), this.y + along * 2 * HALF * HALF_H * 0.85 + 4 - f * (70 + 50 * ((seed * 3) % 1)));
      sprite.scale.set((0.2 + 0.12 * ((seed * 5) % 1)) * (1 - 0.6 * f));
      sprite.tint = f < 0.35 ? 0xffb050 : 0xff5020;
      sprite.alpha = Math.min(1, f * 6) * (1 - f);
    }
  }
}

export class Gates {
  readonly entrance: Gate;
  readonly exit: Gate;
  /** What escapes cost, floating up from the exit. */
  readonly air = new Container();
  private losses: { label: Text; amount: number; born: number; last: number }[] = [];

  constructor(things: Container, lights: Container, art: Art) {
    this.entrance = new Gate(things, lights, art, art.gates.entrance, 0xff7a3a, { tint: 0xd8140a, hot: 0xff8a20, flames: 1 });
    this.exit = new Gate(things, lights, art, art.gates.exit, 0x5f9cff, { tint: 0x1c4fd0, hot: 0x8fd4ff, flames: 0 });
  }

  place(map: GameMap): void {
    const last = map.cellX.length - 1;
    this.entrance.place(map.cellX[0], map.cellY[0]);
    this.exit.place(map.cellX[last], map.cellY[last]);
    for (const { label } of this.losses.splice(0)) label.destroy();
  }

  /** `make` creates the text for the first of several losses in a row. */
  lose(amount: number, now: number, make: () => Text): void {
    let loss = this.losses.at(-1);
    if (!loss || now - loss.last > LOSS_STAYS) {
      loss = { label: make(), amount: 0, born: now, last: now };
      loss.label.visible = false;
      this.air.addChild(loss.label);
      this.losses.push(loss);
    }
    loss.amount += amount;
    loss.last = now;
    loss.label.text = `\u2212${loss.amount}`;
  }

  animate(now: number, zoom: number): void {
    this.entrance.animate(now);
    this.exit.animate(now);
    this.losses = this.losses.filter(({ label, born, last }) => {
      const f = Math.max(0, (now - last - LOSS_STAYS) / LOSS_FLOATS), size = Math.max(1, 0.85 / zoom); // readable from far away, too
      if (f >= 1) { label.destroy(); return false; }
      label.visible = true;
      label.position.set(this.exit.x, this.exit.y - HIGH - 24 * size - 50 * size * f);
      label.scale.set(size * Math.min(1, 0.4 + (now - born) / 200) * (1 + 0.35 * Math.max(0, 1 - (now - last) / 220)));
      label.alpha = Math.min(1, 1.6 * (1 - f));
      return true;
    });
  }
}
