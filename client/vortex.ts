// The vortex in the centre, where the way in becomes the way out.
import { Container, Mesh, MeshGeometry, Shader, Sprite, Texture } from 'pixi.js';
import type { Art } from './art.ts';
import { FRAGMENT } from './vortex-shader.ts';
import { CIRCLE_H, CIRCLE_W } from './view.ts';

/** Radius of the pit in tiles; matches the ring of stones in the ground picture. */
const RADIUS = 1.02;
const STONES = 6, ORBIT = 1.42;

const VERTEX = `
in vec2 aPosition;
in vec2 aUV;
out vec2 vUV;
uniform mat3 uProjectionMatrix, uWorldTransformMatrix, uTransformMatrix;
void main() {
  vUV = aUV;
  gl_Position = vec4((uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix * vec3(aPosition, 1.0)).xy, 0.0, 1.0);
}`;

/** Soft light that rises from the pit. */
function beamTexture(): Texture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const c = canvas.getContext('2d')!, image = c.createImageData(128, 128);
  for (let y = 0; y < 128; y++) {
    for (let x = 0; x < 128; x++) {
      const up = 1 - y / 127, across = (x - 63.5) / 63.5 / (0.62 + 0.38 * up);
      const light = Math.max(0, 1 - across * across) ** 1.5 * (1 - up) ** 1.6 * Math.min(1, up * 7);
      image.data.set([255, 255, 255, light * 255], (y * 128 + x) * 4);
    }
  }
  c.putImageData(image, 0, 0);
  return Texture.from(canvas);
}

export class Vortex {
  /** Lies flat on the ground. */
  readonly pit: Mesh<MeshGeometry, Shader>;
  private readonly shader: Shader;
  private readonly halo: Sprite;
  private readonly beams: Sprite[];
  private readonly stones: Sprite[];
  private x = 0;
  private y = 0;
  private depth = 0;
  private flash = 0;
  private last = 0;

  constructor(things: Container, lights: Container, private readonly art: Art) {
    const w = RADIUS * CIRCLE_W, h = RADIUS * CIRCLE_H;
    this.shader = Shader.from({
      gl: { vertex: VERTEX, fragment: FRAGMENT },
      resources: { vortex: { uTime: { value: 0, type: 'f32' }, uFlash: { value: 0, type: 'f32' } } },
    });
    this.pit = new Mesh({
      geometry: new MeshGeometry({
        positions: new Float32Array([-w, -h, w, -h, w, h, -w, h]),
        uvs: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]),
        indices: new Uint32Array([0, 1, 2, 0, 2, 3]),
      }),
      shader: this.shader,
    });
    const light = (texture: Texture, tint: number, anchorY: number) => {
      const s = new Sprite(texture);
      s.anchor.set(0.5, anchorY);
      s.tint = tint;
      lights.addChild(s);
      return s;
    };
    this.halo = light(art.glow, 0x6a24ff, 0.5);
    const beam = beamTexture();
    this.beams = [light(beam, 0x6a1fff, 1), light(beam, 0xa04dff, 1)];
    this.stones = Array.from({ length: STONES }, () => {
      const s = new Sprite(art.runeStone[0]);
      things.addChild(s);
      return s;
    });
  }

  /** Screen position, and the place in the order from back to front. */
  place(x: number, y: number, depth: number): void {
    this.x = x; this.y = y; this.depth = depth;
    this.pit.position.set(x, y);
    this.halo.position.set(x, y);
    for (const b of this.beams) b.position.set(x, y + 9);
  }

  /** Lights up when a creep goes through. */
  pulse(): void { this.flash = Math.min(1, this.flash + 0.5); }

  animate(now: number): void {
    const t = now / 1000, uniforms = this.shader.resources.vortex.uniforms;
    this.flash *= Math.exp((this.last - now) / 220);
    this.last = now;
    uniforms.uTime = t;
    uniforms.uFlash = this.flash;
    const breath = 0.5 + 0.5 * Math.sin(t * 1.7);
    this.halo.scale.set(5.6 + breath * 0.4, 3 + breath * 0.2);
    this.halo.alpha = 0.3 + 0.08 * breath + 0.3 * this.flash;
    this.beams.forEach((b, i) => {
      b.width = (i ? 40 : 78) + 6 * Math.sin(t * (1.3 + i) + i);
      b.height = (i ? 120 : 92) + 10 * Math.sin(t * (0.9 + i * 0.6)) + 40 * this.flash;
      b.alpha = (i ? 0.55 : 0.6) + 0.12 * breath + 0.3 * this.flash;
    });
    this.stones.forEach((s, i) => {
      const a = (i / STONES) * Math.PI * 2 - t * 0.35, dx = Math.cos(a) * ORBIT, dy = Math.sin(a) * ORBIT;
      s.position.set(this.x + dx * CIRCLE_W, this.y + dy * CIRCLE_H - 30 - 5 * Math.sin(t * 1.4 + i * 2.1));
      // On screen, further down is closer; dy = 1 is CIRCLE_H / HALF_H = √2 in map coordinates.
      s.zIndex = this.depth + dy * Math.SQRT2;
      s.texture = this.art.runeStone[Math.floor(t * 5 + i * 3) % this.art.runeStone.length];
    });
  }
}
