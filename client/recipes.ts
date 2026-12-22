// What the mixed sounds consist of.
import { AIR, DARK, EARTH, FIRE, LIGHT, TOWERS, WATER } from '../shared/data.ts';
import { Mix } from './mixer.ts';

/** A struck bell: partials that do not fit together exactly, the high ones fade first. */
function bell(m: Mix, pitch: number, at: number, gain: number, seconds = 1.3, pan = 0): void {
  for (const [ratio, share, length] of [[1, 1, 1], [2.01, 0.5, 0.7], [3.02, 0.22, 0.45], [4.23, 0.16, 0.3], [6.8, 0.07, 0.15]]) {
    m.tone(pitch * ratio, seconds * length, { at, gain: gain * share, pan, room: 0.5, attack: 0.002 });
  }
}
const boom = (m: Mix, at: number, from: number, to: number, seconds: number, gain: number) => m.tone([[0, from], [seconds * 0.6, to]], seconds, { at, gain, room: 0.15 });

/** The sound of each element, about a second long. */
const ELEMENT_SOUND: Record<number, (m: Mix) => void> = {
  [FIRE](m) {
    m.noise('lowpass', [[0, 250], [0.18, 2600], [0.7, 350]], [[0, 0], [0.14, 0.55], [0.4, 0.2], [0.8, 0]], { pan: [[0, -0.4], [0.5, 0.3]] });
    m.clip('fire-whoosh', { gain: 4.5, speed: 0.85 });
    m.clip('fire-burst', { at: 0.08, gain: 2.2 });
    m.clip('fire-long', { at: 0.2, gain: 3, seconds: 1.3, fadeOut: 0.8, highpass: 500 });
    boom(m, 0.03, 120, 48, 0.4, 0.5);
    for (let i = 0; i < 34; i++) { // crackling
      const t = 0.15 + 1.25 * m.random() ** 1.3, loud = 0.5 * (1.5 - t) * (0.3 + m.random());
      m.noise('bandpass', [[0, 1500 + 4500 * m.random()]], [[0, loud], [0.004 + 0.012 * m.random(), 0]], { at: t, pan: m.random() * 1.2 - 0.6, q: 1.5, room: 0.1 });
    }
  },
  [WATER](m) {
    m.clip('plunge', { from: 0.12, gain: 0.75, room: 0.3 });
    m.clip('splash', { at: 0.03, gain: 0.8, speed: 0.92, room: 0.3 });
    m.clip('bubbles', { at: 0.38, gain: 0.55, speed: 0.85, room: 0.35 });
    for (let i = 0; i < 7; i++) { // drops
      const p = 480 + 700 * m.random();
      m.tone([[0, p], [0.05, p * 1.9]], 0.09, { at: 0.45 + i * 0.1 + 0.06 * m.random(), gain: 0.16 * (1 - i / 9), pan: m.random() * 1.4 - 0.7, room: 0.6 });
    }
  },
  [EARTH](m) {
    boom(m, 0, 95, 36, 0.6, 0.9);
    m.clip('stone', { from: 0.18, gain: 1.2, speed: 0.72, room: 0.25 });
    m.clip('hit', { gain: 0.55, speed: 0.6, lowpass: 1400 });
    m.clip('pebbles', { at: 0.16, gain: 0.4, speed: 0.8, pan: -0.3 });
    m.clip('pebbles', { at: 0.42, from: 0.2, gain: 0.22, speed: 0.62, pan: 0.45 });
    m.noise('lowpass', [[0, 500], [0.8, 120]], [[0, 0.3], [0.2, 0.18], [0.9, 0]]);
  },
  [AIR](m) {
    m.noise('bandpass', [[0, 350], [0.45, 1500], [1.3, 420]], [[0, 0], [0.4, 0.9], [0.7, 0.45], [1.35, 0]], { q: 2.2, pan: [[0, -0.85], [1.2, 0.85]], room: 0.3 });
    m.noise('bandpass', [[0, 700], [0.5, 1750], [1.2, 850]], [[0, 0], [0.45, 1.3], [1.2, 0]], { q: 22, pan: [[0, -0.6], [1.2, 0.7]], room: 0.5 });
    m.noise('bandpass', [[0, 1000], [0.35, 2500], [0.9, 1300]], [[0, 0], [0.35, 0.7], [0.9, 0]], { at: 0.2, q: 26, pan: [[0, 0.5], [0.9, -0.5]], room: 0.5 });
    m.clip('air', { at: 0.12, gain: 0.3, speed: 0.8, fadeIn: 0.2, lowpass: 6000 });
  },
  [LIGHT](m) {
    [659, 831, 988, 1319, 1661].forEach((p, i) => bell(m, p, i * 0.055, 0.2 - i * 0.02, 1.5, (i % 2 ? 1 : -1) * 0.12 * i));
    m.tone(329.6, 1.2, { gain: 0.12, attack: 0.08, room: 0.5, type: 'triangle' });
    m.noise('highpass', [[0, 5500], [0.8, 9000]], [[0, 0], [0.12, 0.07], [0.9, 0]], { room: 0.6 });
    m.clip('glass', { at: 0.2, gain: 0.12, speed: 1.2, room: 0.6 });
  },
  [DARK](m) {
    // Swells backwards, then hits
    m.clip('breath', { gain: 2.6, speed: 1.15, reverse: true, fadeIn: 0.3, room: 0.5, pan: -0.5 });
    m.noise('lowpass', [[0, 150], [0.5, 1500]], [[0, 0], [0.35, 0.12], [0.52, 0.5], [0.55, 0]], { room: 0.6 });
    boom(m, 0.52, 85, 32, 0.9, 0.9);
    for (const [p, pan] of [[55, -0.5], [58.3, 0.5], [110.8, 0]]) m.tone([[0, p], [1.1, p * 0.84]], 1.2, { at: 0.5, type: 'sawtooth', gain: 0.34, pan, lowpass: [[0, 1100], [0.9, 160]], room: 0.5 });
    for (let i = 0; i < 9; i++) { // whispering
      const t = 0.5 + i * 0.09, loud = 0.35 * (1 - i / 10) * (0.5 + m.random());
      m.noise('bandpass', [[0, 1700 + 1900 * m.random()]], [[0, 0], [0.03, loud], [0.1, 0]], { at: t, q: 5, pan: i % 2 ? 0.7 : -0.7, room: 0.7 });
    }
  },
};

/** The tower's foot meets the ground, then its element answers. A second element follows more quietly. */
export function placing(kind: number): Mix {
  const m = new Mix(2.4), [first, second] = TOWERS[kind].elements;
  m.clip('thud', { gain: 0.45, speed: 0.75, room: 0.1 });
  ELEMENT_SOUND[first](m);
  if (second !== undefined) {
    m.shift = 0.22;
    m.scale = 0.6;
    ELEMENT_SOUND[second](m);
  }
  return m;
}
export function element(e: number): Mix {
  const m = new Mix(2.2);
  ELEMENT_SOUND[e](m);
  return m;
}

/** Lowest note of the upgrade fanfare. */
const ROOT: Record<number, number> = { [FIRE]: 220, [WATER]: 293.7, [EARTH]: 196, [AIR]: 329.6, [LIGHT]: 392, [DARK]: 146.8 };
/** `level` 1 is the second level, 2 the third. */
export function upgrading(e: number, level: number): Mix {
  const m = new Mix(2.6), third = e === DARK ? 1.189 : 1.26, notes = level > 1 ? [1, third, 1.498, 2, third * 2] : [1, third, 1.498];
  m.scale = 0.5;
  ELEMENT_SOUND[e](m);
  m.scale = 1;
  notes.forEach((n, i) => {
    const at = i * 0.085, p = ROOT[e] * n, long = i === notes.length - 1 ? 1.4 : 0.6;
    m.tone(p, long, { at, type: 'triangle', gain: 0.32, room: 0.4, pan: (i - 1) * 0.15 });
    m.tone(p * 2, long * 0.7, { at, gain: 0.12, room: 0.5 });
  });
  if (level > 1) { // flourish
    const end = notes.length * 0.085;
    boom(m, end - 0.08, 110, 45, 0.7, 0.6);
    for (let i = 0; i < 10; i++) bell(m, ROOT[e] * [4, 6, 8, 5, 10][i % 5] * (i > 4 ? 1.5 : 1) * (e === DARK ? 0.5 : 1), end + i * 0.05, 0.05, 0.7, m.random() * 1.6 - 0.8);
  }
  return m;
}

/** Drums before a boss: like a heart that beats faster. */
export const DRUM_SECONDS = 8;
export function bossDrums(): Mix {
  const m = new Mix(DRUM_SECONDS + 1, 2.2), beats = [0, 0.42, 2, 2.42, 4, 4.42, 5.4, 5.8, 6.4, 6.75, 7.1, 7.4, 7.7];
  for (const at of beats) {
    const loud = 0.45 + 0.55 * (at / 7.7);
    boom(m, at, 105, 40, 0.55, loud);
    m.tone([[0, 210], [0.1, 85]], 0.2, { at, gain: 0.4 * loud, room: 0.4 });
    m.clip('thud', { at, gain: 0.8 * loud, speed: 0.5, room: 0.5 });
    m.noise('lowpass', [[0, 900], [0.1, 200]], [[0, 0.3 * loud], [0.12, 0]], { at, room: 0.5 });
  }
  m.noise('lowpass', [[0, 90], [8, 420]], [[0, 0], [5, 0.12], [7.9, 0.4], [8.1, 0]], { room: 0.4 }); // rises underneath
  return m;
}
/** Seconds until the roar starts, after the horn. */
export const ROAR_AT = 1.05;
export function bossArrives(): Mix {
  const m = new Mix(7, 3);
  // Horn: low, slightly out of tune, opens and closes
  for (const [p, pan, gain] of [[49, 0, 0.5], [73.4, -0.5, 0.42], [74.1, 0.5, 0.42], [98, 0.2, 0.3], [103.8, -0.2, 0.2]]) {
    m.tone([[0, p * 0.94], [0.18, p], [1.6, p * 0.97]], 2.6, { type: 'sawtooth', gain, pan, attack: 0.14, lowpass: [[0, 180], [0.5, 1300], [2.2, 160]], wobble: [5, 9], room: 0.5 });
  }
  boom(m, ROAR_AT, 90, 26, 1.8, 1);
  m.clip('roar', { at: ROAR_AT, gain: 1.5, speed: 0.95, seconds: 4.6, fadeOut: 2.6, grit: 2.2, room: 0.35 });
  m.clip('troll', { at: ROAR_AT + 0.05, from: 7.05, seconds: 1.8, gain: 0.55, speed: 0.55, fadeIn: 0.15, fadeOut: 1.2, grit: 1.6, pan: -0.35, room: 0.5 });
  m.clip('troll', { at: ROAR_AT + 0.12, from: 7.05, seconds: 1.8, gain: 0.45, speed: 0.47, fadeIn: 0.2, fadeOut: 1.4, grit: 1.6, pan: 0.4, room: 0.5 });
  m.clip('breath', { at: ROAR_AT + 0.02, gain: 1.4, speed: 0.4, fadeOut: 0.9, room: 0.5 });
  for (const [at, pan] of [[0.25, -0.6], [0.7, 0.5], [1.3, -0.2]]) m.clip('pebbles', { at: ROAR_AT + at, gain: 0.25, speed: 0.6, pan, room: 0.5 });
  return m;
}
