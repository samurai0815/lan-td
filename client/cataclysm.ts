// Six looks for the same spell, one for each element: meteor, flood, earthquake, tornado, sunbeam, black hole.
import { Container, Graphics, Mesh, MeshGeometry, Shader, Sprite } from 'pixi.js';
import { CATACLYSM, ELEMENTS, SPELLS } from '../shared/data.ts';
import type { Art } from './art.ts';
import type { Effects } from './effects.ts';
import { PRECISE, VERTEX } from './vortex-shader.ts';
import { CIRCLE_H, CIRCLE_W } from './view.ts';

/** Where spells are drawn: flat on the ground, among the creeps, and above everything. */
export interface Stage { ground: Container; things: Container; air: Container; art: Art; effects: Effects }
/** Pieces, and what they do while the spell comes down (`f` from 0 to 1), when it lands and afterwards. */
interface Look {
  parts: Container[];
  before(f: number, now: number): void;
  land(now: number): void;
  /** False when it is over. */
  after(age: number, now: number): boolean;
}
const R = SPELLS[CATACLYSM].radius, W = R * CIRCLE_W, H = R * CIRCLE_H, TURN = Math.PI * 2;
/** A random place in the circle. */
const inside = (share = 1): [number, number] => { const a = Math.random() * TURN, r = share * Math.sqrt(Math.random()); return [Math.cos(a) * r * W, Math.sin(a) * r * H]; };
const ease = (f: number): number => 1 - (1 - Math.max(0, Math.min(1, f))) ** 3;

// ---- pictures that are calculated: a rectangle with its own shader; uForm is 0 to 1, p runs from -1 to 1 (y downwards)

const HEAD = `
in vec2 vUV;
out vec4 finalColor;
uniform float uTime, uForm;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
void main() {
  vec2 p = vUV * 2.0 - 1.0;
  vec3 color = vec3(0.0);
  float alpha = 0.0;
`, TAIL = `
  finalColor = vec4(min(color, 1.0) * alpha, alpha);
}`;
const TORNADO = `${HEAD}
  float up = 1.0 - vUV.y, wide = mix(0.13, 0.82, pow(up, 1.25)) * (0.5 + 0.5 * uForm);
  float x = (p.x - 0.13 * sin(uTime * 3.2 + up * 4.5) * (0.3 + up)) / wide;
  if (abs(x) < 1.0) {
    float a = asin(x), streaks = noise(vec2(a * 1.6 + uTime * 10.0, up * 12.0 - a * 1.5 + uTime * 1.5));
    streaks = smoothstep(0.3, 0.8, 0.65 * streaks + 0.35 * noise(vec2(a * 4.0 + uTime * 16.0, up * 30.0)));
    color = mix(vec3(0.42, 0.55, 0.56), vec3(0.95, 1.0, 0.98), streaks) * (0.6 + 0.4 * cos(a + 0.7));
    alpha = (0.68 + 0.3 * streaks) * smoothstep(1.0, 0.7, abs(x)) * smoothstep(1.0, 0.72, up) * uForm;
  }${TAIL}`;
const HOLE = `${HEAD}
  float r = length(p);
  vec2 q = vec2(p.x, (p.y + p.x * 0.18) * 2.7);
  float d = length(q), a = atan(q.y, q.x) + 2.2 / (d + 0.15) - uTime * 5.0;
  float arms = 0.5 + 0.5 * cos(a * 2.0 + 3.0 * noise(q * 4.0 + uTime));
  float disc = smoothstep(0.3, 0.42, d) * smoothstep(1.0, 0.45, d) * (0.35 + 0.8 * arms);
  float core = smoothstep(0.31, 0.285, r), rim = exp(-abs(r - 0.31) * 26.0), haze = exp(-r * 4.2) * 0.8;
  color = mix(vec3(0.42, 0.1, 0.95), vec3(1.0, 0.8, 1.0), smoothstep(0.75, 0.35, d)) * 1.15;
  float front = step(0.0, q.y); // this half of the disc passes in front
  alpha = clamp(disc + haze, 0.0, 1.0);
  color *= mix(1.0, front * disc, core);
  alpha = max(alpha, core);
  color += vec3(0.85, 0.6, 1.0) * rim;
  alpha = clamp(alpha + rim, 0.0, 1.0) * uForm * smoothstep(1.0, 0.8, r);${TAIL}`;
const BEAM = `${HEAD}
  float wide = 0.12 + 0.62 * uForm, x = p.x / wide;
  float rays = noise(vec2(p.x * 9.0, uTime * 1.6)) * 0.6 + noise(vec2(p.x * 21.0, uTime * 2.6 + vUV.y)) * 0.4;
  float light = exp(-x * x * 3.2) * (0.35 + 0.8 * rays) + 0.9 * exp(-x * x * 26.0);
  color = mix(vec3(1.0, 0.78, 0.25), vec3(1.0, 1.0, 0.92), clamp(light, 0.0, 1.0));
  alpha = clamp(light, 0.0, 1.0) * (0.25 + 0.75 * uForm) * smoothstep(0.0, 0.12, vUV.y) * smoothstep(1.0, 0.93, vUV.y + 0.05 * x * x);${TAIL}`;
const GEYSER = `${HEAD}
  float up = 1.0 - vUV.y, top = uForm * (0.86 + 0.1 * noise(vec2(p.x * 6.0, uTime * 5.0)));
  float wide = 0.34 + 0.12 * up + 0.42 * smoothstep(top - 0.3, top, up), x = p.x / wide;
  float flow = noise(vec2(p.x * 7.0, up * 5.0 - uTime * 7.0)) * 0.6 + noise(vec2(p.x * 17.0, up * 11.0 - uTime * 10.0)) * 0.4;
  color = mix(vec3(0.08, 0.36, 0.85), vec3(0.45, 0.85, 1.0), flow) + smoothstep(0.55, 0.8, flow + 0.35 * abs(x) + 0.5 * smoothstep(top - 0.25, top, up)) * vec3(0.55, 0.5, 0.4);
  alpha = smoothstep(1.0, 0.8, abs(x) + 0.25 * flow) * smoothstep(top, top - 0.08, up) * smoothstep(0.0, 0.03, up - 0.1 * (1.0 - sqrt(max(0.0, 1.0 - x * x)))) * 0.93;${TAIL}`;

interface Picture { mesh: Mesh<MeshGeometry, Shader>; set(form: number, now: number): void }
/** `foot` is the share of the height that lies below the position. */
function picture(fragment: string, w: number, h: number, foot = 0): Picture {
  const shader = Shader.from({ gl: { vertex: VERTEX, fragment, ...PRECISE }, resources: { look: { uTime: { value: 0, type: 'f32' }, uForm: { value: 0, type: 'f32' } } } });
  const top = -h * (1 - foot), bottom = h * foot, mesh = new Mesh({
    geometry: new MeshGeometry({
      positions: new Float32Array([-w / 2, top, w / 2, top, w / 2, bottom, -w / 2, bottom]),
      uvs: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), indices: new Uint32Array([0, 1, 2, 0, 2, 3]),
    }), shader,
  });
  return { mesh, set(form, now) {
    const { uniforms } = shader.resources.look;
    uniforms.uForm = form;
    uniforms.uTime = (now / 1000) % 1000;
  } };
}

/** Clouds of dust or steam; they do not glow, unlike everything in effects.ts. */
export class Dust {
  readonly layer = new Container();
  private puffs: { s: Sprite; x: number; y: number; vx: number; vy: number; born: number; life: number; size: number }[] = [];
  constructor(private readonly art: Art) {}
  add(x: number, y: number, color: number, size: number, now: number, speed = 40): void {
    const s = new Sprite(this.art.cloud), a = Math.random() * TURN;
    s.anchor.set(0.5);
    s.tint = color;
    this.layer.addChild(s);
    this.puffs.push({ s, x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed * 0.5 - 18, born: now, life: 700 + Math.random() * 700, size });
  }
  update(now: number): void {
    this.puffs = this.puffs.filter((p) => {
      const f = (now - p.born) / p.life, t = (1 - Math.exp(-2.5 * f)) * p.life / 1000;
      if (f >= 1) { p.s.destroy(); return false; }
      p.s.position.set(p.x + p.vx * t, p.y + p.vy * t);
      p.s.scale.set(p.size * (0.5 + 0.8 * f));
      p.s.alpha = 0.75 * (1 - f) * Math.min(1, f * 8);
      return true;
    });
  }
}

const flat = (x: number, y: number): Graphics => { const g = new Graphics(); g.position.set(x, y); return g; };
/** Soft dark or coloured spot on the ground. */
function stain(x: number, y: number, color: number, alpha: number, size = 0.8): Graphics {
  const g = flat(x, y);
  for (let i = 14; i > 0; i--) g.ellipse(0, 0, (i / 14) * W * size, (i / 14) * H * size).fill({ color, alpha: alpha / 7 });
  g.visible = false;
  return g;
}

function meteor({ ground, air, art, effects }: Stage, x: number, y: number): Look {
  const scorch = stain(x, y, 0x1a0d08, 0.9), rock = new Sprite(art.meteor[0]);
  ground.addChild(scorch);
  air.addChild(rock);
  return {
    parts: [scorch, rock],
    before(f, now) {
      const fall = f * f, rx = x - 330 * (1 - fall), ry = y - 24 - 620 * (1 - fall);
      rock.position.set(rx, ry);
      rock.scale.set(1.25);
      rock.texture = art.meteor[Math.floor(now / 55) % art.meteor.length];
      effects.flame(rx - 14, ry - 26, 3.4, now);
      effects.flame(rx - 22, ry - 42, 2.4, now);
    },
    land(now) {
      rock.visible = false;
      scorch.visible = true;
      effects.glow(x, y - 24, 0xffffff, 7, now, 220);
      effects.glow(x, y - 20, 0xff8a2a, 13, now, 520);
      for (const [size, life] of [[1.15, 380], [0.8, 520], [0.45, 700]]) effects.ring(x, y, R * size, 0xff7a2a, now, life);
      effects.spark(x, y - 10, 0xffc060, 50, now, 230);
      effects.spark(x, y - 10, 0xff5a1a, 40, now, 130);
      for (let i = 0; i < 26; i++) { const [dx, dy] = inside(); effects.flame(x + dx, y + dy - 8, 1.8 + Math.random(), now); }
    },
    after(age, now) {
      if (age < 1800 && Math.random() < 0.8 - age / 2400) { const [dx, dy] = inside(0.7); effects.flame(x + dx, y + dy - 5, 0.9 * (1.2 - age / 1800), now); }
      scorch.alpha = Math.min(1, (4500 - age) / 2000);
      return age < 4500;
    },
  };
}

function flood({ ground, things, air, effects }: Stage, x: number, y: number, depth: number): Look {
  const puddle = stain(x, y, 0x1c5fc0, 0.75, 1), geyser = picture(GEYSER, 150, 250, 0.03), waves = flat(x, y);
  ground.addChild(puddle);
  things.addChild(geyser.mesh);
  geyser.mesh.position.set(x, y + 6);
  geyser.mesh.zIndex = depth;
  air.addChild(waves);
  puddle.visible = true;
  /** A wall of water that runs outwards. */
  const wall = (r: number, high: number, alpha: number) => {
    const steps = 48, point = (i: number, up: number): [number, number] => {
      const a = (i / steps) * TURN, wobble = 1 + 0.05 * Math.sin(a * 7 + r * 9);
      return [Math.cos(a) * r * W * wobble, Math.sin(a) * r * H * wobble - up * (0.8 + 0.2 * Math.sin(a * 11 + r * 6))];
    };
    // From the back to the front, so that the near side covers the far one
    for (const [from, color] of [[steps / 2, 0x1d62c4], [0, 0x2f8ff0]]) {
      const low: number[] = [], crest: number[] = [], back: number[] = [];
      for (let i = from; i <= from + steps / 2; i++) {
        const top = point(i, high);
        low.push(...point(i, 0));
        crest.push(...top);
        back.unshift(...top);
      }
      waves.poly([...low, ...back]).fill({ color, alpha: 0.72 * alpha });
      waves.poly(crest, false).stroke({ width: 6, color: 0xe8f8ff, alpha: 0.9 * alpha, join: 'round' });
      waves.poly(crest.map((v, i) => (i % 2 ? v + high * 0.35 : v)), false).stroke({ width: 3, color: 0x8fd8ff, alpha: 0.6 * alpha, join: 'round' });
    }
  };
  return {
    parts: [puddle, geyser.mesh, waves],
    before(f, now) {
      puddle.alpha = f;
      geyser.set(0.25 * f * f, now);
      waves.clear().ellipse(0, 0, W * (1 - f), H * (1 - f)).stroke({ width: 3, color: 0x9fe4ff, alpha: 0.8 });
      if (Math.random() < 0.6) { const [dx, dy] = inside(0.5); effects.spark(x + dx, y + dy, 0x9fe0ff, 2, now, 60); }
    },
    land(now) {
      effects.glow(x, y - 60, 0x4fb4ff, 9, now, 420);
      effects.spark(x, y - 130, 0xd8f4ff, 60, now, 190);
      effects.ring(x, y, R * 1.15, 0x8fd8ff, now, 700);
    },
    after(age, now) {
      const g = Math.min(1, 0.25 + age / 130) * Math.max(0, 1 - Math.max(0, age - 450) / 450);
      geyser.mesh.visible = g > 0;
      geyser.set(g, now);
      waves.clear();
      for (const delay of [0, 280]) {
        const f = (age - delay) / 850;
        if (f > 0 && f < 1) wall(0.12 + 1.0 * ease(f), 46 * (1 - f) ** 0.8, Math.min(1, 3 * (1 - f)));
      }
      if (age < 900) { const a = Math.random() * TURN, r = ease(age / 850); effects.spark(x + Math.cos(a) * r * W, y + Math.sin(a) * r * H - 20, 0xe8f8ff, 3, now, 70); }
      puddle.alpha = Math.min(1, (3400 - age) / 1600);
      return age < 3400;
    },
  };
}

function quake({ ground, things, air, art, effects }: Stage, x: number, y: number, depth: number): Look {
  const cracks = flat(x, y), dust = new Dust(art);
  const lines = Array.from({ length: 11 }, (_, i) => {
    const a = (i / 11) * TURN + Math.random() * 0.3, points = [0, 0], reach = 0.75 + Math.random() * 0.35;
    for (let r = 0.14; r <= reach; r += 0.13) { const b = a + (Math.random() - 0.5) * 0.5; points.push(Math.cos(b) * r * W, Math.sin(b) * r * H); }
    return points;
  });
  const spikes = Array.from({ length: 15 }, (_, i) => {
    const a = i * 2.4, r = Math.sqrt((i + 0.4) / 15) * 0.9, dx = Math.cos(a) * r, dy = Math.sin(a) * r, s = new Sprite(art.spikes[i % art.spikes.length]);
    s.position.set(x + dx * W, y + dy * H + 3);
    s.zIndex = depth + dy * R * Math.SQRT2; // see vortex.ts
    s.visible = false;
    things.addChild(s);
    return { s, wait: r * 160, size: 1.15 - 0.45 * r + Math.random() * 0.2 };
  });
  ground.addChild(cracks);
  air.addChild(dust.layer);
  const open = (f: number, alpha: number) => {
    cracks.clear();
    for (const [width, color] of [[15, 0x4a3018], [8, 0x0d0705]]) {
      for (const l of lines) { // thinner and thinner
        const end = Math.max(1, Math.ceil((f * l.length) / 2) - 1);
        for (let i = 0; i < end; i++) cracks.moveTo(l[i * 2], l[i * 2 + 1]).lineTo(l[i * 2 + 2], l[i * 2 + 3]).stroke({ width: width * f * (1.05 - i / end), color, alpha, cap: 'round' });
      }
    }
  };
  return {
    parts: [cracks, dust.layer, ...spikes.map((p) => p.s)],
    before(f, now) {
      open(f, 1);
      if (Math.random() < 0.7) { const [dx, dy] = inside(f); dust.add(x + dx, y + dy, 0x9a7c55, 1.6, now, 20); }
      dust.update(now);
    },
    land(now) {
      effects.ring(x, y, R * 1.15, 0xc89a5a, now, 500);
      effects.ring(x, y, R * 0.7, 0xe8c08a, now, 400);
      for (let i = 0; i < 34; i++) { const [dx, dy] = inside(); dust.add(x + dx, y + dy - 6, i % 3 ? 0x9a7c55 : 0x6f5840, 3 + Math.random() * 2, now, 70); }
      effects.spark(x, y - 14, 0xd8b078, 46, now, 200);
    },
    after(age, now) {
      open(1, Math.min(1, (4200 - age) / 1500));
      for (const { s, wait, size } of spikes) {
        const up = Math.min(1, (age - wait) / 90), down = Math.max(0, (age - 1900 - wait) / 500), f = up * (1 - down);
        s.visible = f > 0;
        s.scale.set(size, Math.max(0.01, size * f * (up < 1 ? 1 : 1 + 0.12 * Math.exp(-(age - wait) / 90))));
      }
      if (age > 1850 && age < 2500 && Math.random() < 0.5) { const [dx, dy] = inside(); dust.add(x + dx, y + dy, 0x8a6f4c, 2, now, 25); }
      dust.update(now);
      return age < 4200;
    },
  };
}

function tornado({ ground, things, air, art, effects }: Stage, x: number, y: number, depth: number): Look {
  const shadow = stain(x, y, 0x20302e, 0.5, 0.6), funnel = picture(TORNADO, 230, 300, 0.02), dust = new Dust(art);
  ground.addChild(shadow);
  things.addChild(funnel.mesh);
  air.addChild(dust.layer);
  shadow.visible = true;
  /** It wanders in a growing circle; `t` in milliseconds from its start. */
  const move = (t: number, form: number, now: number) => {
    const a = t / 260, r = Math.min(0.5, t / 3000), dx = Math.cos(a) * r, dy = Math.sin(a) * r;
    funnel.mesh.position.set(x + dx * W, y + dy * H + 6);
    funnel.mesh.zIndex = depth + dy * R * Math.SQRT2 + 0.5;
    shadow.position.set(x + dx * W, y + dy * H);
    shadow.alpha = form;
    funnel.set(form, now);
    if (form > 0.3) {
      const b = Math.random() * TURN, q = 16 + Math.random() * 50;
      dust.add(x + dx * W + Math.cos(b) * q, y + dy * H + Math.sin(b) * q * 0.5, 0xb9cfc6, 1.4, now, 50);
      if (Math.random() < 0.6) effects.spark(x + dx * W + (Math.random() - 0.5) * 90, y + dy * H - Math.random() * 170, 0xd8fff2, 2, now, 110);
    }
    dust.update(now);
  };
  const start = performance.now();
  return {
    parts: [shadow, funnel.mesh, dust.layer],
    before(f, now) { move(now - start, 0.75 * f * f, now); },
    land(now) {
      effects.ring(x, y, R * 1.15, 0xc8fff0, now, 500);
      effects.ring(x, y, R * 0.75, 0xffffff, now, 350);
      effects.spark(x, y - 40, 0xe0fff6, 50, now, 220);
    },
    after(age, now) {
      move(now - start, Math.min(1, 0.75 + age / 200, Math.max(0, (2300 - age) / 700)), now);
      return age < 3000;
    },
  };
}

function sunbeam({ ground, air, effects }: Stage, x: number, y: number): Look {
  const burnt = stain(x, y, 0xffd860, 0.55, 0.95), circle = new Container(), rune = new Graphics(), beam = picture(BEAM, 300, 900, 0.03);
  rune.circle(0, 0, 100).stroke({ width: 5, color: 0xffe9a0 }).circle(0, 0, 84).stroke({ width: 2, color: 0xfff6d0 });
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TURN; rune.moveTo(Math.cos(a) * 86, Math.sin(a) * 86).lineTo(Math.cos(a) * 98, Math.sin(a) * 98).stroke({ width: 4, color: 0xffe9a0 }); }
  for (const turn of [0, TURN / 8]) rune.poly(Array.from({ length: 4 }, (_, i) => [Math.cos(turn + (i / 4) * TURN) * 84, Math.sin(turn + (i / 4) * TURN) * 84]).flat()).stroke({ width: 2.5, color: 0xffd860 });
  circle.addChild(rune);
  circle.position.set(x, y);
  ground.addChild(burnt, circle);
  beam.mesh.position.set(x, y + 8);
  beam.mesh.blendMode = 'add';
  air.addChild(beam.mesh);
  return {
    parts: [burnt, circle, beam.mesh],
    before(f, now) {
      circle.scale.set((W / 100) * (1.4 - 0.4 * ease(f)), (H / 100) * (1.4 - 0.4 * ease(f)));
      circle.alpha = f;
      rune.rotation = now / 700;
      beam.set(0.12 * f, now);
      beam.mesh.alpha = f;
      if (Math.random() < 0.6) { const [dx, dy] = inside(); effects.ember(x + dx, y + dy, 0xfff0a8, now); }
    },
    land(now) {
      burnt.visible = true;
      effects.glow(x, y - 10, 0xfff0c0, 6, now, 200);
      effects.glow(x, y - 10, 0xb08020, 14, now, 700);
      for (const [size, life] of [[1.2, 420], [0.85, 600]]) effects.ring(x, y, R * size, 0xfff0b0, now, life);
      effects.spark(x, y - 10, 0xfff6d0, 60, now, 210);
    },
    after(age, now) {
      const form = Math.min(1, 0.12 + age / 90) * Math.max(0, 1 - Math.max(0, age - 700) / 600);
      beam.set(form * (0.94 + 0.06 * Math.sin(now / 30)), now);
      beam.mesh.alpha = Math.min(1, form * 2);
      rune.rotation = now / 700;
      circle.alpha = Math.max(0, 1 - age / 1500);
      burnt.alpha = Math.max(0, 1 - age / 2600);
      if (age < 1300) for (let i = 0; i < 2; i++) { const [dx, dy] = inside(); effects.ember(x + dx, y + dy - 6, 0xffe88a, now); }
      return age < 2600;
    },
  };
}

function hole({ ground, air, effects }: Stage, x: number, y: number): Look {
  const shadow = stain(x, y, 0x0c0418, 0.9, 1), dark = picture(HOLE, 250, 250, 0.5), high = 62;
  let burst = false;
  ground.addChild(shadow);
  shadow.visible = true;
  air.addChild(dark.mesh);
  dark.mesh.position.set(x, y - high);
  /** Light that is pulled in. */
  const pull = (now: number) => { const a = Math.random() * TURN; effects.pull(x + Math.cos(a) * W, y + Math.sin(a) * H, x, y - high, Math.random() < 0.5 ? 0xb070ff : 0xe0c0ff, now); };
  return {
    parts: [shadow, dark.mesh],
    before(f, now) {
      shadow.alpha = f;
      dark.set(Math.min(1, f * 1.6), now);
      dark.mesh.scale.set(0.15 + 0.85 * ease(f));
      pull(now);
      pull(now);
    },
    land(now) {
      effects.ring(x, y, R * 1.15, 0xa060ff, now, 600);
      effects.ring(x, y, R * 0.6, 0xe0c0ff, now, 450);
      effects.glow(x, y - high, 0x9040ff, 12, now, 500);
    },
    after(age, now) {
      const end = Math.max(0, Math.min(1, (age - 900) / 260)); // it falls into itself
      dark.set(1, now);
      dark.mesh.visible = end < 1;
      dark.mesh.scale.set((1 + 0.06 * Math.sin(now / 60)) * (1 - end * end));
      if (age < 950) for (let i = 0; i < 4; i++) pull(now);
      if (end === 1 && !burst) {
        burst = true;
        effects.glow(x, y - high, 0xffffff, 6, now, 200);
        effects.glow(x, y - high, 0x9040ff, 13, now, 450);
        effects.spark(x, y - high, 0xc890ff, 60, now, 260);
        effects.ring(x, y, R, 0xc890ff, now, 400);
      }
      shadow.alpha = Math.min(1, (2600 - age) / 1300);
      return age < 2600;
    },
  };
}
const LOOKS = [meteor, flood, quake, tornado, sunbeam, hole];

/** Draws one frame; false when it is over. */
export function cataclysm(stage: Stage, element: number, x: number, y: number, depth: number, impact: number, landed: () => void): { parts: Container[]; show: (now: number) => boolean } {
  const look = LOOKS[element](stage, x, y, depth), mark = flat(x, y), from = performance.now(), { color } = ELEMENTS[element];
  stage.ground.addChild(mark);
  let down = false;
  return { parts: [mark, ...look.parts], show(now) {
    const f = Math.min(1, Math.max(0, (now - from) / (impact - from)));
    if (f < 1) {
      mark.clear().ellipse(0, 0, W, H).fill({ color, alpha: 0.1 + 0.15 * f }).stroke({ width: 3, color, alpha: 0.9 })
        .ellipse(0, 0, W * (1 - f), H * (1 - f)).stroke({ width: 2, color: 0xffffff, alpha: 0.6 });
      look.before(f, now);
      return true;
    }
    if (!down) {
      down = true;
      mark.visible = false;
      landed();
      look.land(now);
    }
    return look.after(now - impact, now);
  } };
}
