// The picture behind the title screen: the portal of a very small island at dusk, so that the forest is close.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { FRAGMENT } from '../../client/vortex-shader.ts';
import { AIR, ARMOURED, BOSS, DARK, FIRE, HEALER, LIGHT, RUNNER, SWARM, WALKER } from '../../shared/data.ts';
import { createMap } from '../../shared/map.ts';
import { animal } from './animals.ts';
import { creature } from './figures.ts';
import { island } from './ground.ts';
import { towards } from './parts.ts';
import { runeStone } from './objects.ts';
import { style } from './style.ts';
import { tower } from './towers/index.ts';

const W = 2560, H = 1440;

/** Where the moon stands: behind the forest, to the right of the portal. */
const MOON = '-0.60, 0.10, -1.0';

/** Dark style: storm clouds lit by a blood-red moon, and a dull green glow behind the forest. */
const STORM = `
        vec3 toMoon = normalize(vec3(${MOON}));
        float off = acos(clamp(dot(d, toMoon), -1.0, 1.0)), heavy = noise(d * vec3(3.0, 8.0, 3.0) + 4.0) * 0.55 + noise(d * vec3(7.0, 18.0, 7.0)) * 0.3 + noise(d * vec3(17.0, 40.0, 17.0)) * 0.15;
        c = mix(vec3(0.075, 0.105, 0.085), vec3(0.018, 0.024, 0.036), smoothstep(0.0, 0.35, up));
        float disc = 1.0 - smoothstep(0.079, 0.082, off), spots = noise(d * 38.0) * 0.6 + noise(d * 80.0) * 0.4;
        c = mix(c, mix(vec3(0.80, 0.13, 0.06), vec3(0.34, 0.035, 0.025), smoothstep(0.35, 0.65, spots)), disc);
        c += vec3(0.55, 0.06, 0.03) * exp(-off * 7.0) * (0.5 + 0.8 * heavy);
        float veil = smoothstep(0.46, 0.68, heavy);
        c = mix(c, mix(vec3(0.030, 0.034, 0.044), vec3(0.20, 0.045, 0.035), exp(-off * 4.5)), veil * 0.88);`;

/** Dusk with stars, brighter towards the horizon. */
function sky(): THREE.Mesh {
  return new THREE.Mesh(new THREE.SphereGeometry(180, 48, 32), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 dir; void main() { dir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 dir;
      float hash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      float noise(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); float s = 0.0;
        for (int k = 0; k < 8; k++) { vec3 o = vec3(k & 1, (k >> 1) & 1, (k >> 2) & 1); vec3 w = mix(1.0 - f, f, o); s += hash(i + o) * w.x * w.y * w.z; } return s; }
      void main() {
        vec3 d = normalize(dir);
        float up = max(d.y, 0.0), clouds = noise(d * 4.0) * 0.5 + noise(d * 9.0) * 0.3 + noise(d * 21.0) * 0.2;
        vec3 c = mix(vec3(0.62, 0.20, 0.30), vec3(0.17, 0.06, 0.34), smoothstep(0.0, 0.2, up));
        c = mix(c, vec3(0.018, 0.015, 0.075), smoothstep(0.12, 0.55, up));
        c += vec3(0.30, 0.10, 0.45) * smoothstep(0.45, 0.8, clouds) * smoothstep(0.7, 0.05, up);
        vec3 cell = floor(d * 190.0);
        float s = hash(cell);
        c += vec3(0.8, 0.85, 1.0) * step(0.9975, s) * smoothstep(0.6, 0.0, length(fract(d * 190.0) - 0.5)) * smoothstep(0.05, 0.3, up) * 1.6;
        ${style.dark ? STORM : ''}
        gl_FragColor = vec4(c, 1.0);
      }`,
  }));
}

export async function titlePicture(renderer: THREE.WebGLRenderer): Promise<string> {
  const map = createMap(4, { turns: 1, width: 12 }), scene = island(map), cx = map.cellX[map.centre], cz = map.cellY[map.centre];
  /** Places as seen by the camera: to the right, and towards it. */
  const at = (right: number, near: number, y = 0) => new THREE.Vector3(cx + (right + near) / Math.SQRT2, y, cz + (near - right) / Math.SQRT2);
  // No crystals in front of the monsters
  for (const o of [...scene.children]) {
    const x = o.position.x - cx, z = o.position.z - cz;
    if (o instanceof THREE.Group && x + z > 0.4 && Math.hypot(x, z) > 0.1) scene.remove(o);
  }
  scene.add(sky());
  const { dark } = style;
  scene.fog = dark ? new THREE.FogExp2(0x1c2824, 0.036) : new THREE.FogExp2(0x4a2058, 0.022);
  scene.add(dark ? new THREE.HemisphereLight(0x7088a0, 0x2a1c1a, 0.95) : new THREE.HemisphereLight(0x8f86ff, 0x4a3050, 1.5));
  const sun = dark ? new THREE.DirectionalLight(0xbccbe6, 2.1) : new THREE.DirectionalLight(0xffa868, 3.4);
  sun.position.copy(at(-16, 5, 11));
  sun.target.position.copy(at(0, 0));
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(8192);
  Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 0.1, far: 60 });
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.02;
  const back = dark ? new THREE.DirectionalLight(0xff5038, 2.6) : new THREE.DirectionalLight(0x7a7cff, 1.8);
  back.position.copy(at(10, -14, 9));
  back.target.position.copy(at(0, 0));
  scene.add(sun, sun.target, back, back.target);

  for (const [kind, level, right, near] of [
    [0, 2, -4.6, 3.6], [1, 2, 4.7, 3.7], [5, 2, -4.9, 0.7], [4, 2, 3.2, 0.5], [7, 2, -6.9, 0.4], [12, 2, 6.6, 0.3], [20, 2, -1.9, -3.2], [18, 2, 2.2, -3.2],
  ]) {
    towards.camera = 0.25;
    const t = tower(kind, level, 0.1);
    towards.camera = 1;
    t.position.copy(at(right, near));
    scene.add(t);
  }
  const horde: [number, number, number, number, number, number][] = [ // kind, element, right, near, turn, step
    [BOSS, DARK, 2.7, 1.5, -0.3, 0.1],
    [ARMOURED, DARK, -1.5, 4.4, 0.15, 0.2], [ARMOURED, FIRE, 1.35, 4.5, -0.2, 0.1], [HEALER, DARK, -2.5, 2.7, 0.3, 0.6], [RUNNER, FIRE, -0.1, 4.6, 0.35, 0.3],
    [WALKER, DARK, -3.5, 1.7, 0.35, 0.7], [ARMOURED, LIGHT, 2.95, 3.6, -0.35, 0.3], [SWARM, AIR, -1.7, 1.9, 0.3, 0.2], [SWARM, AIR, 1.5, 2.3, -0.3, 0.6],
  ];
  for (const [kind, element, right, near, turn, step] of horde) {
    const c = await creature(kind, element);
    c.walk(step);
    c.object.position.copy(at(right, near));
    c.object.rotation.y = Math.PI / 4 + turn;
    scene.add(c.object);
  }

  const animals = dark ? [['fawn', 5.6, -2.6, -0.5, 0], ['fox', 5.0, 0.4, -0.7, 0.3], ['hare', -3.7, -1.0, 0.5, 0.2]] as const : [['fawn', 5.9, -4.4, 0.6, 0], ['fox', 4.4, -3.3, -0.5, 0.3], ['hare', -2.6, -3.6, 0.3, 0]] as const;
  for (const [kind, right, near, turn, step] of animals) {
    const a = animal(kind, step);
    a.position.copy(at(right, near));
    a.rotation.y = Math.PI / 4 + turn;
    a.scale.multiplyScalar(1.25);
    scene.add(a);
  }
  if (dark) for (const [right, high, size, turn, step] of [[4.0, 3.55, 0.95, 0.7, 0.2], [4.7, 4.3, 0.7, 0.9, 0.5], [2.9, 3.9, 0.6, 0.5, 0.05], [5.9, 5.0, 0.55, 1.1, 0.3], [-3.4, 4.6, 0.8, -0.6, 0.25], [-6.6, 4.4, 0.6, -0.9, 0.6]]) { // bats, most of them in front of the moon
    const bat = animal('bird', step);
    bat.position.copy(at(right, -5, high));
    bat.rotation.y = Math.PI / 4 + turn;
    bat.scale.multiplyScalar(size);
    scene.add(bat);
  }
  // Lamps in front of the cottage and in the forest
  for (const [right, near, high, color, power] of [[-5.0, -5.0, 1.8, 0xffb060, 8], [-9.5, -3.2, 1.2, 0x6fe0d0, 4], [3.6, -6, 1.6, 0x5fe8d8, 8], [7.2, -4.6, 1.4, 0xff7fd0, 9], [10, -4.5, 1.8, 0x7fb8ff, 9], [-2.6, -6.6, 1.8, 0x8fe08a, 7]]) {
    const lamp = new THREE.PointLight(color, power, 6.5, 1.4);
    lamp.position.copy(at(right, near, high));
    scene.add(lamp);
  }

  const front = new THREE.PointLight(0xffc890, 14, 9, 1.5);
  front.position.copy(at(0.6, 5.2, 3));
  scene.add(front);

  // The vortex and its light
  const vortex = new THREE.Mesh(new THREE.PlaneGeometry(2.04, 2.04).rotateX(-Math.PI / 2).rotateY(Math.PI / 4), new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, transparent: true, uniforms: { uTime: { value: 3 }, uFlash: { value: 0.3 } },
    vertexShader: 'out vec2 vUV; void main() { vUV = vec2(uv.x, 1.0 - uv.y); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: FRAGMENT,
  }));
  vortex.position.copy(at(0, 0, 0.13));
  scene.add(vortex);
  const beam = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 9).translate(0, 4.5, 0), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec2 at; void main() { float x = min(abs(at.x * 2.0 - 1.0), 1.0); gl_FragColor = vec4(vec3(0.42, 0.16, 1.0) * pow(1.0 - x, 1.6) * pow(max(1.0 - at.y, 0.0), 1.5) * smoothstep(0.0, 0.05, at.y) * 1.3, 1.0); }',
  }));
  beam.position.copy(at(0, 0));
  beam.rotation.y = Math.PI / 4;
  scene.add(beam);
  // Ribbons of light that wind upwards and fade
  const ribbon = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec2 at; void main() { gl_FragColor = vec4(mix(vec3(1.0, 0.75, 1.0), vec3(0.45, 0.2, 1.0), at.x) * pow(max(1.0 - at.x, 0.0), 1.4) * smoothstep(0.0, 0.06, at.x) * 0.9, 1.0); }',
  });
  for (let i = 0; i < 4; i++) {
    const path = new THREE.CatmullRomCurve3(Array.from({ length: 40 }, (_, k) => {
      const f = k / 39, a = (i / 4) * Math.PI * 2 + f * 7.5, r = 0.95 * (1 - f * 0.72);
      return at(Math.cos(a) * r, Math.sin(a) * r, 0.15 + f * (3.2 + (i % 2) * 0.7));
    }));
    scene.add(new THREE.Mesh(new THREE.TubeGeometry(path, 160, 0.024, 6), ribbon));
  }
  for (let i = 0; i < 70; i++) { // sparks
    const f = (i * 0.618) % 1, a = i * 2.4, r = 1.25 * (1 - f * 0.6) * Math.sqrt((i * 0.377) % 1), spark = new THREE.Mesh(new THREE.OctahedronGeometry(0.018 + 0.022 * ((i * 0.71) % 1)), new THREE.MeshBasicMaterial({ color: i % 3 ? 0xd9b0ff : 0xffffff }));
    spark.position.copy(at(Math.cos(a) * r, Math.sin(a) * r, 0.2 + f * 3.6));
    scene.add(spark);
  }
  const shine = new THREE.PointLight(0xb070ff, 26, 7, 1.4);
  shine.position.copy(at(0, 0, 1.1));
  scene.add(shine);
  for (let i = 0; i < 6; i++) {
    const s = runeStone(), a = (i / 6) * Math.PI * 2 + 0.4;
    s.position.copy(at(Math.cos(a) * 1.75, Math.sin(a) * 1.5, 1.35 + 0.35 * Math.sin(i * 2.1)));
    s.rotation.y = i;
    scene.add(s);
  }

  const cam = new THREE.PerspectiveCamera(36, W / H, 0.1, 400);
  cam.position.copy(at(0, 13.2, 2.9));
  cam.lookAt(at(0, 0, 2.6));
  renderer.setPixelRatio(1);
  renderer.setSize(W, H);
  const target = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 8 }), composer = new EffectComposer(renderer, target);
  composer.addPass(new RenderPass(scene, cam));
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(W, H), 0.38, 0.6, 0.82));
  composer.addPass(new OutputPass());
  composer.render();
  return renderer.domElement.toDataURL('image/webp', 0.9);
}
