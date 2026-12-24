// Crystal: a broken geode, a rock with crystals growing out of it, and a huge crystal that has burst the rock.
import * as THREE from 'three';
import { glow, matte, part, ring, shiny, TURN } from '../parts.ts';
import { rough } from '../studio.ts';
import { around, facing, gem, GOLD, lean, plinth, SILVER, wave, type Model } from './kit.ts';

const ROCK = matte(0x4a4a62), DARK = matte(0x343448), EDGE = matte(0x676582);
const TEAL = shiny(0x22e0d0, { flatShading: true, emissiveIntensity: 0.42 }), PINK = shiny(0xff5cc0, { flatShading: true, emissiveIntensity: 0.42 }), PALE = shiny(0xffe9a8, { flatShading: true, emissiveIntensity: 0.6 }); // the light in it
const SHINE = glow(0x8ffff0), ROSE = glow(0xffa8e0);
const STONES = (trim: THREE.Material) => ({ stone: ROCK, dark: DARK, trim, glow: SHINE });

const grow = (g: THREE.Object3D, m: THREE.Material, x: number, y: number, z: number, h: number, w: number, a: number, by: number): THREE.Mesh => {
  const c = part(g, gem(h, w).rotateY(a * 3), m, x, y, z);
  lean(c, a, by);
  return c;
};
/** A piece of rock that ends in a jagged edge. */
const slab = (g: THREE.Object3D, x: number, y: number, z: number, h: number, w: number, a: number, by: number, seed: number): void => {
  lean(part(g, rough(new THREE.CylinderGeometry(w * 0.35, w, h, 5, 2).translate(0, h / 2, 0), w * 0.35, seed), seed % 2 ? ROCK : EDGE, x, y, z), a, by);
};

export const crystal: Model = [
  (g, t) => {
    const top = plinth(g, 0, STONES(SILVER));
    around(7, 0.26, 0.3, (x, z, a, i) => { if (i !== 0) slab(g, x, top - 0.05, z, 0.2 + (i % 3) * 0.05 + (x + z < 0 ? 0.13 : -0.05), 0.12, a, 0.25, i); });
    grow(g, TEAL, 0, top - 0.02, 0, 0.62, 0.1, 0.3, 0.08);
    grow(g, PINK, 0.14, top - 0.02, -0.06, 0.4, 0.07, -0.5, 0.35);
    grow(g, TEAL, -0.08, top - 0.02, 0.15, 0.36, 0.065, 2.2, 0.42);
    grow(g, PINK, 0.1, top - 0.02, 0.14, 0.26, 0.055, 0.9, 0.5);
    grow(g, PALE, -0.12, top - 0.02, -0.1, 0.42, 0.06, 3.9, 0.3);
    around(3, 0.3, (t * TURN) / 3, (x, z, _, i) => part(g, new THREE.OctahedronGeometry(0.032).scale(0.8, 1.6, 0.8), i ? SHINE : ROSE, x, top + 0.5 + 0.05 * wave(t, i / 3), z));
  },
  (g, t) => {
    const top = plinth(g, 1, STONES(SILVER));
    part(g, rough(new THREE.CylinderGeometry(0.19, 0.34, 0.62, 7, 4), 0.1, 3), ROCK, 0, top + 0.3);
    around(5, 0.24, 0.4, (x, z, a, i) => slab(g, x, top - 0.03, z, 0.3 + (i % 3) * 0.14, 0.13, a, 0.12, i + 2));
    grow(g, TEAL, 0, top + 0.45, 0, 1.0, 0.145, 0.3, 0.04);
    grow(g, PINK, 0.1, top + 0.42, 0.02, 0.62, 0.095, 0.1, 0.42);
    grow(g, PINK, -0.1, top + 0.45, -0.04, 0.66, 0.09, 3.4, 0.4);
    grow(g, TEAL, 0, top + 0.42, 0.12, 0.5, 0.085, 1.6, 0.55);
    grow(g, PALE, 0.03, top + 0.45, -0.12, 0.7, 0.08, 4.9, 0.3);
    grow(g, PINK, 0.24, top + 0.08, 0.16, 0.3, 0.06, 0.6, 0.75); // out of the side
    grow(g, TEAL, -0.12, top + 0.12, 0.26, 0.34, 0.06, 2, 0.7);
    around(4, 0.42, (t * TURN) / 4, (x, z, _, i) => part(g, new THREE.OctahedronGeometry(0.045).scale(0.8, 1.7, 0.8), i % 2 ? SHINE : ROSE, x, top + 0.85 + 0.06 * wave(t, i / 4), z));
  },
  (g, t) => {
    const top = plinth(g, 2, STONES(GOLD));
    part(g, rough(new THREE.CylinderGeometry(0.3, 0.42, 0.34, 8, 3), 0.1, 5), ROCK, 0, top + 0.12);
    // The rock has burst: high at the back, so that the crystal shows
    around(7, 0.31, 0.26, (x, z, a, i) => slab(g, x, top + 0.05, z, x + z < -0.1 ? 1.0 + (i % 2) * 0.25 : x + z < 0.2 ? 0.7 : 0.34, 0.17, a, 0.24, i + 1));
    const y = top + 0.42 + 0.04 * wave(t);
    const big = part(g, gem(1.75, 0.235), TEAL, 0, y, 0);
    big.rotation.y = (t * TURN) / 6;
    part(g, gem(0.32, 0.235).rotateX(Math.PI), TEAL, 0, y + 0.04, 0).rotation.y = (-t * TURN) / 6 + Math.PI; // its lower point
    part(facing(g, y + 0.35), gem(0.95, 0.07), glow(0xfff0b8), 0, 0, 0.27); // light inside
    grow(g, PINK, 0.22, top + 0.22, -0.13, 1.0, 0.115, -0.5, 0.3);
    grow(g, PINK, -0.15, top + 0.22, 0.2, 0.86, 0.11, 2.3, 0.34);
    grow(g, PALE, 0.18, top + 0.2, 0.18, 0.46, 0.085, 0.8, 0.5);
    grow(g, TEAL, 0.32, top + 0.1, 0.06, 0.4, 0.07, 0.2, 0.8);
    grow(g, TEAL, 0.05, top + 0.1, 0.33, 0.38, 0.07, 1.4, 0.8);
    // Pieces of rock with crystals that circle it
    around(3, 0.46, (-t * TURN) / 3, (x, z, a, i) => {
      const o = new THREE.Group();
      o.position.set(x, top + 1.12 + 0.05 * wave(t, i / 3), z);
      o.rotation.y = a;
      part(o, rough(new THREE.ConeGeometry(0.105, 0.2, 6).rotateX(Math.PI), 0.04, i), ROCK, 0, -0.08);
      part(o, gem(0.24, 0.05), i % 2 ? TEAL : PINK, 0, 0);
      part(o, gem(0.15, 0.035), i % 2 ? PINK : TEAL, 0.05, 0).rotation.z = -0.5;
      g.add(o);
    });
    for (const [r, h, m] of [[0.36, 1.55, SHINE], [0.29, 1.78, glow(0xffe08a)]] as const) part(g, ring(r, 0.011), m, 0, top + h + 0.04 * wave(t, 0.3)).rotation.set(0.2 * wave(t), 0, 0.2 * wave(t, 0.25));
  },
];
