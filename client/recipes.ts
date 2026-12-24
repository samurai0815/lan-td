// What the sounds consist of. Tones that glide quickly sound like bubbles, so only deep drums do.
import { AIR, ARMOURED, BOSS, DARK, EARTH, ELEMENTS, FINAL_BOSS, FIRE, HEALER, LIGHT, NEUTRAL, TOWERS, WATER } from '../shared/data.ts';
import { Mix } from './mixer.ts';

/** A struck bell: partials that do not fit together exactly, the high ones fade first. */
function bell(m: Mix, pitch: number, at: number, gain: number, seconds = 1.3, pan = 0): void {
  for (const [ratio, share, length] of [[1, 1, 1], [2.01, 0.5, 0.7], [3.02, 0.22, 0.45], [4.23, 0.16, 0.3], [6.8, 0.07, 0.15]]) {
    if (pitch * ratio < 18000) m.tone(pitch * ratio, seconds * length, { at, gain: gain * share, pan, room: 0.5, attack: 0.002 });
  }
}
const boom = (m: Mix, at: number, from: number, to: number, seconds: number, gain: number) => m.tone([[0, from], [seconds * 0.6, to]], seconds, { at, gain, room: 0.15 });
/** Short dry cracks: fire, ice, sparks and bones. */
function crackle(m: Mix, count: number, at: number, seconds: number, low: number, high: number, gain: number, q = 1.5, room = 0.1): void {
  for (let i = 0; i < count; i++) {
    const t = seconds * m.random() ** 1.3, loud = gain * (1.1 - t / seconds) * (0.3 + m.random());
    m.noise('bandpass', [[0, low + (high - low) * m.random()]], [[0, loud], [0.004 + 0.012 * m.random(), 0]], { at: at + t, pan: m.random() * 1.2 - 0.6, q, room });
  }
}
function horn(m: Mix, pitch: number, at: number, seconds: number, gain: number, bright = 1300): void {
  for (const [ratio, pan] of [[1, -0.4], [1.006, 0.4], [2, 0]]) {
    m.tone([[0, pitch * ratio * 0.97], [0.12, pitch * ratio]], seconds, {
      at, type: 'sawtooth', gain: gain * (ratio === 2 ? 0.4 : 1), pan, attack: 0.07, lowpass: [[0, 250], [0.25, bright], [seconds, 250]], room: 0.5,
    });
  }
}

/** The characters of the towers, each about a second long. */
const VOICES = {
  fire(m: Mix) {
    m.noise('lowpass', [[0, 250], [0.18, 2600], [0.7, 350]], [[0, 0], [0.14, 0.55], [0.4, 0.2], [0.8, 0]], { pan: [[0, -0.4], [0.5, 0.3]] });
    m.clip('fire-whoosh', { gain: 4.5, speed: 0.85 });
    m.clip('fire-burst', { at: 0.08, gain: 2.2 });
    m.clip('fire-long', { at: 0.2, gain: 3, seconds: 1.3, fadeOut: 0.8, highpass: 500 });
    boom(m, 0.03, 80, 48, 0.4, 0.4);
    crackle(m, 34, 0.15, 1.25, 1500, 6000, 0.7);
  },
  water(m: Mix) {
    m.clip('plunge', { from: 0.12, gain: 0.5, room: 0.3 });
    m.clip('splash', { at: 0.03, gain: 0.9, speed: 0.92, room: 0.3 });
    m.clip('splash', { at: 0.3, gain: 0.35, speed: 0.7, pan: 0.5, room: 0.4 });
    m.noise('bandpass', [[0, 900], [0.35, 1700], [1.4, 500]], [[0, 0], [0.25, 0.4], [0.6, 0.22], [1.4, 0]], { q: 0.7, pan: [[0, -0.6], [1.3, 0.6]], room: 0.3 }); // a wave rolls over it
  },
  earth(m: Mix) {
    boom(m, 0, 95, 36, 0.6, 0.9);
    m.clip('stone', { from: 0.18, gain: 1.2, speed: 0.72, room: 0.25 });
    m.clip('hit', { gain: 0.55, speed: 0.6, lowpass: 1400 });
    m.clip('pebbles', { at: 0.16, gain: 0.4, speed: 0.8, pan: -0.3 });
    m.clip('pebbles', { at: 0.42, from: 0.2, gain: 0.22, speed: 0.62, pan: 0.45 });
    m.noise('lowpass', [[0, 500], [0.8, 120]], [[0, 0.3], [0.2, 0.18], [0.9, 0]]);
  },
  air(m: Mix) {
    m.noise('bandpass', [[0, 350], [0.45, 1500], [1.3, 420]], [[0, 0], [0.4, 0.9], [0.7, 0.45], [1.35, 0]], { q: 2.2, pan: [[0, -0.85], [1.2, 0.85]], room: 0.3 });
    m.noise('bandpass', [[0, 700], [0.5, 1750], [1.2, 850]], [[0, 0], [0.45, 1.3], [1.2, 0]], { q: 22, pan: [[0, -0.6], [1.2, 0.7]], room: 0.5 });
    m.noise('bandpass', [[0, 1000], [0.35, 2500], [0.9, 1300]], [[0, 0], [0.35, 0.7], [0.9, 0]], { at: 0.2, q: 26, pan: [[0, 0.5], [0.9, -0.5]], room: 0.5 });
    m.clip('air', { at: 0.12, gain: 0.3, speed: 0.8, fadeIn: 0.2, lowpass: 6000 });
  },
  light(m: Mix) {
    [659, 831, 988, 1319, 1661].forEach((p, i) => bell(m, p, i * 0.055, 0.2 - i * 0.02, 1.5, (i % 2 ? 1 : -1) * 0.12 * i));
    m.tone(329.6, 1.2, { gain: 0.12, attack: 0.08, room: 0.5, type: 'triangle' });
    m.noise('highpass', [[0, 5500], [0.8, 9000]], [[0, 0], [0.12, 0.07], [0.9, 0]], { room: 0.6 });
    m.clip('glass', { at: 0.2, gain: 0.12, speed: 1.2, room: 0.6 });
  },
  dark(m: Mix) { // swells backwards, hits, and whispers after it
    m.clip('breath', { gain: 2.6, speed: 1.15, reverse: true, fadeIn: 0.3, room: 0.5, pan: -0.5 });
    m.noise('lowpass', [[0, 150], [0.5, 1500]], [[0, 0], [0.35, 0.12], [0.52, 0.5], [0.55, 0]], { room: 0.6 });
    boom(m, 0.52, 48, 34, 0.9, 0.9);
    for (const [p, pan] of [[55, -0.5], [58.3, 0.5], [82.4, 0], [87.3, 0]]) m.tone(p, 1.3, { at: 0.5, type: 'sawtooth', gain: 0.3, pan, lowpass: [[0, 1100], [0.9, 160]], room: 0.5 });
    m.clip('breath', { at: 0.6, gain: 1.6, speed: 0.6, pan: 0.6, fadeIn: 0.1, fadeOut: 0.6, room: 0.7 });
    m.clip('breath', { at: 0.85, gain: 1.1, speed: 0.5, pan: -0.6, fadeIn: 0.2, fadeOut: 0.7, room: 0.7 });
  },
  ice(m: Mix) { // freezes over with a growing crackle, then rings
    crackle(m, 40, 0, 0.5, 3000, 9000, 0.8, 3, 0.3);
    m.clip('ice', { gain: 0.5, speed: 0.8, room: 0.4 });
    m.clip('glass', { at: 0.12, gain: 0.35, speed: 0.75, pan: 0.35, room: 0.5 });
    [2093, 2489, 3136].forEach((p, i) => bell(m, p, 0.16 + i * 0.07, 0.07, 0.9, i * 0.4 - 0.4));
    m.noise('highpass', [[0, 4000], [1.2, 7000]], [[0, 0], [0.2, 0.1], [1.3, 0]], { room: 0.5 });
  },
  mud(m: Mix) {
    boom(m, 0, 70, 42, 0.4, 0.6);
    m.clip('mud', { gain: 1.1, speed: 0.6, seconds: 0.28, fadeOut: 0.12, lowpass: 2200, room: 0.15 });
    m.clip('squelch', { at: 0.12, gain: 1.8, speed: 0.55, lowpass: 2600, pan: -0.3, room: 0.15 });
    m.clip('mud', { at: 0.4, gain: 0.6, speed: 0.48, seconds: 0.28, fadeOut: 0.12, lowpass: 1500, pan: 0.4, room: 0.2 });
  },
  steam(m: Mix) {
    m.noise('highpass', [[0, 2500], [1.3, 5000]], [[0, 0], [0.04, 0.5], [0.3, 0.35], [1.4, 0]], { pan: [[0, -0.3], [1.3, 0.3]], room: 0.25 });
    m.noise('bandpass', [[0, 1800], [1.2, 900]], [[0, 0], [0.06, 0.5], [0.5, 0.2], [1.2, 0]], { q: 1.2, room: 0.25 });
    m.clip('air', { gain: 0.5, room: 0.3 });
  },
  spring(m: Mix) { // soft water below the bells of the light
    m.clip('splash', { gain: 0.5, speed: 0.75, highpass: 700, fadeIn: 0.06, room: 0.6 });
    m.noise('bandpass', [[0, 2200], [1.4, 1300]], [[0, 0], [0.3, 0.16], [1.5, 0]], { q: 0.8, room: 0.6 });
  },
  deep(m: Mix) { // pressure far below the surface
    for (const [p, pan] of [[41.2, -0.4], [43.7, 0.4], [61.7, 0]]) m.tone(p, 1.8, { type: 'triangle', gain: 0.6, pan, attack: 0.25, room: 0.4 });
    m.noise('lowpass', [[0, 120], [0.5, 650], [1.7, 110]], [[0, 0], [0.45, 0.6], [1.7, 0]], { pan: [[0, -0.5], [1.6, 0.5]], room: 0.5 });
    m.clip('roar', { at: 0.15, from: 0.3, seconds: 1.1, gain: 0.35, speed: 0.7, fadeIn: 0.3, fadeOut: 0.8, lowpass: 500, room: 0.7 });
  },
  zap(m: Mix) {
    crackle(m, 60, 0, 0.45, 2000, 9000, 1.2, 1);
    for (const at of [0, 0.09, 0.15, 0.27]) m.tone(100, 0.07, { at, type: 'sawtooth', gain: 0.4, lowpass: [[0, 6000], [0.07, 1500]], pan: at * 3 - 0.4 });
    m.clip('thunder', { at: 0.1, from: 0.7, seconds: 1.4, gain: 1.6, fadeIn: 0.02, fadeOut: 1.1, room: 0.3 });
  },
};
type Voice = keyof typeof VOICES;

const ELEMENT_VOICE: Record<number, Voice> = { [FIRE]: 'fire', [WATER]: 'water', [EARTH]: 'earth', [AIR]: 'air', [LIGHT]: 'light', [DARK]: 'dark' };
/** Towers that sound like more than the sum of their elements. */
const SPECIAL: Record<string, Voice[]> = {
  Steam: ['steam', 'fire'], Swamp: ['mud'], Blizzard: ['ice', 'air'], Wellspring: ['light', 'spring'], Abyss: ['deep', 'dark'], Lightning: ['zap'],
};
const voices = (kind: number): Voice[] => SPECIAL[TOWERS[kind].name] ?? TOWERS[kind].elements.map((e) => ELEMENT_VOICE[e]);
export const mainVoice = (kind: number): Voice => voices(kind)[0];

/** The tower's foot meets the ground, then it finds its voice. A second one follows more quietly. */
function placing(kind: number): Mix {
  const m = new Mix(2.4), [first, second] = voices(kind);
  m.clip('thud', { gain: 0.45, speed: 0.75, room: 0.1 });
  VOICES[first](m);
  if (second) {
    m.shift = 0.22;
    m.scale = 0.6;
    VOICES[second](m);
  }
  return m;
}

/** Lowest note of the upgrade fanfare. */
const ROOT: Record<Voice, number> = {
  fire: 220, water: 293.7, earth: 196, air: 329.6, light: 392, dark: 146.8, ice: 440, mud: 174.6, steam: 246.9, spring: 392, deep: 130.8, zap: 370,
};
/** `level` 1 is the second level, 2 the third. */
function upgrading(voice: Voice, level: number): Mix {
  const gloomy = voice === 'dark' || voice === 'deep', third = gloomy ? 1.189 : 1.26, root = ROOT[voice];
  const m = new Mix(2.6), notes = level > 1 ? [1, third, 1.498, 2, third * 2] : [1, third, 1.498];
  m.scale = 0.5;
  VOICES[voice](m);
  m.scale = 1;
  notes.forEach((n, i) => {
    const at = i * 0.085, long = i === notes.length - 1 ? 1.4 : 0.6;
    m.tone(root * n, long, { at, type: 'triangle', gain: 0.32, room: 0.4, pan: (i - 1) * 0.15 });
    m.tone(root * n * 2, long * 0.7, { at, gain: 0.12, room: 0.5 });
  });
  if (level > 1) { // flourish
    const end = notes.length * 0.085;
    boom(m, end - 0.08, 110, 45, 0.7, 0.6);
    for (let i = 0; i < 10; i++) bell(m, root * [4, 6, 8, 5, 10][i % 5] * (i > 4 ? 1.5 : 1) * (gloomy ? 0.5 : 1), end + i * 0.05, 0.05, 0.7, m.random() * 1.6 - 0.8);
  }
  return m;
}

/** Short and dry, there are many of them. Named after a voice, or after a tower that shoots with a sound of its own. */
const SHOTS: Record<string, (m: Mix) => void> = {
  fire(m) { m.clip('fire-whoosh', { gain: 3, speed: 1.7 }); crackle(m, 6, 0.05, 0.25, 1500, 5000, 0.5); },
  water(m) { m.clip('splash', { from: 0.1, seconds: 0.35, speed: 1.3, fadeOut: 0.2, highpass: 500 }); },
  earth(m) { m.clip('stone', { from: 0.2, seconds: 0.3, fadeOut: 0.2 }); m.clip('thud', { gain: 0.6, speed: 0.8, seconds: 0.25 }); },
  air(m) { m.noise('bandpass', [[0, 1400], [0.16, 3200]], [[0, 0], [0.05, 0.7], [0.2, 0]], { q: 2.5 }); },
  light(m) { bell(m, 1319, 0, 0.3, 0.35); m.noise('highpass', [[0, 7000]], [[0, 0.1], [0.08, 0]]); },
  dark(m) { m.noise('lowpass', [[0, 1300], [0.3, 200]], [[0, 0], [0.03, 0.6], [0.32, 0]]); m.tone(62, 0.3, { type: 'sawtooth', gain: 0.3, lowpass: [[0, 700], [0.3, 150]] }); },
  ice(m) { m.clip('ice', { gain: 0.5, speed: 1.3, seconds: 0.35, fadeOut: 0.2 }); crackle(m, 7, 0, 0.18, 4000, 9000, 0.6, 3); },
  mud(m) { m.clip('mud', { speed: 0.9, seconds: 0.25, lowpass: 2500, fadeOut: 0.12 }); },
  steam(m) { m.noise('highpass', [[0, 3000]], [[0, 0], [0.02, 0.5], [0.3, 0]]); },
  deep(m) { m.tone(55, 0.4, { type: 'triangle', gain: 0.6, attack: 0.04 }); m.noise('lowpass', [[0, 250], [0.1, 600], [0.4, 120]], [[0, 0], [0.08, 0.6], [0.4, 0]]); },
  zap(m) { crackle(m, 14, 0, 0.13, 2500, 9000, 1.2, 1); m.tone(120, 0.06, { type: 'sawtooth', gain: 0.25, lowpass: [[0, 6000], [0.06, 1500]] }); },
  Magma(m) { boom(m, 0, 120, 60, 0.2, 0.5); m.clip('mud', { gain: 0.7, speed: 0.75, seconds: 0.25, lowpass: 1800, fadeOut: 0.12 }); m.clip('fire-whoosh', { at: 0.03, gain: 1.6, speed: 1.2 }); },
  Wildfire(m) { m.noise('bandpass', [[0, 700], [0.18, 1900], [0.32, 900]], [[0, 0], [0.07, 0.55], [0.32, 0]], { q: 1.4, pan: [[0, -0.3], [0.3, 0.3]] }); m.clip('fire-whoosh', { gain: 2.4, speed: 2 }); crackle(m, 9, 0.04, 0.25, 2000, 6000, 0.45); },
  Sunlance(m) { bell(m, 880, 0, 0.26, 0.4); m.tone(220, 0.35, { type: 'sawtooth', gain: 0.16, lowpass: [[0, 2600], [0.3, 300]] }); m.noise('bandpass', [[0, 3000], [0.2, 900]], [[0, 0.4], [0.24, 0]], { q: 1.5 }); },
  Hellfire(m) { boom(m, 0, 95, 40, 0.4, 0.7); m.clip('fire-burst', { gain: 1.6, speed: 0.85 }); m.noise('lowpass', [[0, 900], [0.4, 150]], [[0, 0], [0.04, 0.5], [0.45, 0]]); },
  Sandstorm(m) { m.noise('bandpass', [[0, 1100], [0.15, 2300], [0.35, 1300]], [[0, 0], [0.09, 0.55], [0.38, 0]], { q: 0.9, pan: [[0, -0.4], [0.35, 0.4]] }); crackle(m, 26, 0, 0.32, 1800, 4500, 0.35, 2); },
  Tomb(m) { boom(m, 0, 100, 45, 0.3, 0.6); m.clip('stone', { from: 0.18, gain: 1, speed: 0.7, seconds: 0.35, fadeOut: 0.2 }); m.clip('breath', { gain: 0.8, speed: 1.3, seconds: 0.5, fadeOut: 0.3 }); },
  Plague(m) { m.clip('squelch', { gain: 0.9, speed: 0.85, seconds: 0.25, lowpass: 2400, fadeOut: 0.12 }); m.noise('bandpass', [[0, 1600], [0.4, 700]], [[0, 0], [0.05, 0.35], [0.42, 0]], { q: 1.1 }); },
  Eclipse(m) { m.noise('lowpass', [[0, 300], [0.12, 1600], [0.3, 200]], [[0, 0], [0.11, 0.5], [0.32, 0]]); bell(m, 587, 0.08, 0.16, 0.4); bell(m, 622, 0.08, 0.12, 0.4); m.tone(73.4, 0.35, { type: 'triangle', gain: 0.4 }); },
};
export const shotVoice = (kind: number): string => (TOWERS[kind].name in SHOTS ? TOWERS[kind].name : mainVoice(kind));
/** What comes on top on level 3. All of it is lower or longer than the shot itself; `render` makes them equally loud. */
const GREAT: Record<string, (m: Mix) => void> = {
  earth(m) { m.clip('rubble', { at: 0.08, gain: 0.5, speed: 0.6, seconds: 0.55, fadeOut: 0.4, lowpass: 2600, room: 0.3 }); m.clip('hit', { gain: 0.5, speed: 0.5, lowpass: 1100 }); },
  air(m) { m.noise('bandpass', [[0, 420], [0.25, 1100], [0.7, 480]], [[0, 0], [0.14, 0.8], [0.75, 0]], { q: 2, pan: [[0, -0.5], [0.7, 0.5]], room: 0.4 }); },
  dark(m) { for (const [p, pan] of [[55, -0.4], [58.3, 0.4]]) m.tone(p, 0.9, { type: 'sawtooth', gain: 0.15, pan, lowpass: [[0, 900], [0.7, 140]], room: 0.5 }); m.clip('breath', { at: 0.06, gain: 1.1, speed: 0.6, seconds: 0.5, fadeIn: 0.05, fadeOut: 0.4, room: 0.6 }); },
  ice(m) { m.clip('glass', { at: 0.04, gain: 0.2, speed: 0.6, seconds: 0.5, fadeOut: 0.4, room: 0.5 }); m.noise('bandpass', [[0, 600], [0.2, 1500], [0.7, 600]], [[0, 0], [0.12, 0.5], [0.75, 0]], { q: 1.6, room: 0.4 }); },
  mud(m) { m.clip('squelch', { at: 0.05, gain: 1.1, speed: 0.5, seconds: 0.35, fadeOut: 0.2, lowpass: 1500, room: 0.2 }); },
  steam(m) { m.noise('bandpass', [[0, 1500], [0.8, 500]], [[0, 0], [0.04, 0.6], [0.3, 0.3], [0.85, 0]], { q: 0.8, room: 0.3 }); },
  deep(m) { for (const [p, pan] of [[41.2, -0.4], [61.7, 0.4]]) m.tone(p, 1, { type: 'triangle', gain: 0.5, pan, attack: 0.05, room: 0.4 }); m.clip('roar', { from: 0.3, seconds: 0.5, gain: 0.25, speed: 0.6, fadeIn: 0.1, fadeOut: 0.3, lowpass: 450, room: 0.5 }); },
  zap(m) { m.clip('thunder', { at: 0.03, from: 0.7, seconds: 0.9, gain: 1, fadeIn: 0.02, fadeOut: 0.7, lowpass: 1800, room: 0.3 }); },
  Magma(m) { m.clip('fire-burst', { at: 0.04, gain: 1.3, speed: 0.7, room: 0.2 }); crackle(m, 14, 0.15, 0.6, 900, 3000, 0.4); },
  Wildfire(m) { m.clip('fire-long', { at: 0.05, gain: 1.6, seconds: 0.7, fadeOut: 0.5, lowpass: 2500 }); m.noise('bandpass', [[0, 400], [0.2, 1000], [0.7, 400]], [[0, 0], [0.12, 0.6], [0.75, 0]], { q: 1.8, room: 0.3 }); },
  Sunlance(m) { bell(m, 440, 0.01, 0.2, 0.9); m.tone(110, 0.8, { type: 'sawtooth', gain: 0.22, lowpass: [[0, 1800], [0.7, 160]], room: 0.3 }); },
  Hellfire(m) { m.clip('thunder', { at: 0.02, from: 0.7, seconds: 1, gain: 1, speed: 0.8, fadeOut: 0.8, lowpass: 900, room: 0.3 }); m.clip('fire-long', { at: 0.1, gain: 1.2, seconds: 0.8, speed: 0.7, fadeOut: 0.6, lowpass: 1800 }); },
  Sandstorm(m) { m.noise('bandpass', [[0, 350], [0.25, 900], [0.8, 380]], [[0, 0], [0.16, 0.8], [0.85, 0]], { q: 1.2, pan: [[0, 0.4], [0.8, -0.4]], room: 0.3 }); },
  Tomb(m) { bell(m, 98, 0.01, 0.35, 1); m.clip('hit', { gain: 0.6, speed: 0.45, lowpass: 900, room: 0.3 }); },
  Plague(m) { m.clip('mud', { at: 0.1, gain: 0.7, speed: 0.5, seconds: 0.28, fadeOut: 0.12, lowpass: 1300 }); m.clip('breath', { at: 0.05, gain: 1, speed: 0.55, seconds: 0.5, fadeIn: 0.1, fadeOut: 0.4, room: 0.5 }); },
  Eclipse(m) { bell(m, 146.8, 0.05, 0.3, 1); m.tone(55, 0.9, { type: 'sawtooth', gain: 0.25, lowpass: [[0, 700], [0.8, 140]], room: 0.4 }); },
};

/** What a creep of each kind sounds like when it dies; `p` is its pitch. */
const CRIES: ((m: Mix, p: number) => void)[] = [
  (m, p) => m.clip('ghoul', { from: 0.18, gain: 0.8, speed: 0.85 * p }),
  (m, p) => { m.clip('yelp', { gain: 0.8, speed: 1.15 * p }); m.clip('thud', { at: 0.22, gain: 0.35 }); },
  (m, p) => m.clip('squeal', { gain: 0.6, speed: 1.35 * p }),
  (m, p) => { m.clip('groan', { gain: 0.5, speed: 0.8 * p }); m.clip('thud', { at: 0.2, gain: 0.5, speed: 0.8 }); },
  (m, p) => m.clip('groan', { gain: 0.35, speed: 0.65 * p }),
];
/** Voice of an element's creeps, and what is left of them. */
const REMAINS: Record<number, [pitch: number, (m: Mix) => void]> = {
  [FIRE]: [0.95, (m) => { m.clip('fire-whoosh', { at: 0.12, gain: 2, speed: 1.4 }); crackle(m, 10, 0.1, 0.5, 1500, 5000, 0.5); }],
  [WATER]: [0.8, (m) => { m.clip('squelch', { at: 0.06, gain: 1.2, speed: 0.9 }); m.clip('splash', { at: 0.14, gain: 0.5, speed: 1.2, seconds: 0.6, fadeOut: 0.3 }); }],
  [EARTH]: [0.7, (m) => { m.clip('stone', { at: 0.1, from: 0.2, gain: 0.6, speed: 0.9, seconds: 0.5, fadeOut: 0.3 }); m.clip('pebbles', { at: 0.2, gain: 0.3 }); }],
  [AIR]: [1.2, (m) => m.noise('bandpass', [[0, 700], [0.25, 2400], [0.6, 900]], [[0, 0], [0.15, 0.7], [0.6, 0]], { at: 0.05, q: 2.5, pan: [[0, -0.4], [0.6, 0.4]] })],
  [LIGHT]: [1.1, (m) => [988, 1319, 1661].forEach((p, i) => bell(m, p, 0.1 + i * 0.06, 0.1, 0.8, i * 0.3 - 0.3))],
  [DARK]: [0.9, (m) => crackle(m, 12, 0.12, 0.4, 700, 2000, 1.6, 7)], // falls to bones
};
function dies(m: Mix, kind: number, element: number): void {
  const [pitch, remains] = REMAINS[element];
  CRIES[kind](m, pitch);
  remains(m);
  if (kind === ARMOURED && element !== WATER && element !== AIR) m.clip('armour', { at: 0.1, gain: 0.7, speed: 0.9 });
  if (kind === HEALER) m.clip('puff', { at: 0.05, gain: 0.7, speed: 0.8, room: 0.5 });
}

/** Pitch of a boss's roar. */
const ROARS: Record<number, number> = { [FIRE]: 0.95, [WATER]: 0.72, [EARTH]: 0.8, [AIR]: 1.45, [LIGHT]: 1.2, [DARK]: 0.6, [NEUTRAL]: 0.5 };
/** Heavy pieces that hit the ground one after the other: time and loudness. */
function rubble(m: Mix, pieces: [at: number, loud: number][]): void {
  pieces.forEach(([at, loud], i) => {
    boom(m, at, 85, 28, 1, loud);
    m.clip('stone', { at, from: 0.18, gain: 1.4 * loud, speed: 0.5 + 0.06 * (i % 4), pan: [-0.4, 0.5, -0.1, 0.3][i % 4], room: 0.35 });
    m.clip('hit', { at, gain: 0.7 * loud, speed: 0.45, lowpass: 1500, room: 0.3 });
    m.clip('rubble', { at: at + 0.1, gain: 0.5 * loud, speed: 0.6, pan: [0.5, -0.5, 0.4, -0.3][i % 4], room: 0.35 });
  });
}
/** A last roar, then it goes the way of its element. */
function bossFalls(e: number): Mix {
  const m = new Mix(e === NEUTRAL ? 7 : 4.6, 2.5);
  m.clip('growl', { gain: 1.1, speed: 0.75 * ROARS[e], grit: 2.5, room: 0.4 });
  m.clip('roar', { from: 0.2, seconds: 1.4, gain: 1.1, speed: ROARS[e], fadeOut: 1, grit: 2, room: 0.4 });
  if (e === EARTH) rubble(m, [[0.95, 1], [1.25, 0.7], [1.6, 0.9], [2.1, 0.5]]);
  else if (e === NEUTRAL) { // walls, towers, and then its bell
    rubble(m, [[0.8, 0.7], [1.2, 0.9], [1.5, 0.6], [1.95, 1], [2.3, 0.7], [2.7, 1.1], [3.3, 0.6], [3.9, 0.4]]);
    for (const at of [1.2, 2.7]) bell(m, 98, at, 0.5, 4, 0.2);
  } else {
    boom(m, 0.95, 85, 28, 1.2, 1);
    m.clip('hit', { at: 0.95, gain: 0.8, speed: 0.45, lowpass: 1500, room: 0.3 });
    m.shift = 0.85;
    VOICES[ELEMENT_VOICE[e]](m);
    m.shift = 1.5;
    m.scale = 0.6;
    VOICES[ELEMENT_VOICE[e]](m);
    m.shift = 0;
    m.scale = 1;
  }
  m.noise('lowpass', [[0, 700], [2.6, 100]], [[0, 0], [0.1, 0.6], [1, 0.3], [2.7, 0]], { at: 0.9, room: 0.3 });
  return m;
}
/** Drums before a boss: like a heart that beats faster. */
export const DRUM_SECONDS = 8;
function bossDrums(): Mix {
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
function bossArrives(e: number): Mix {
  const m = new Mix(e === NEUTRAL ? 8 : 7, 3), roar = ROARS[e] / ROARS[EARTH];
  // Horn: low, slightly out of tune, opens and closes
  for (const [p, pan, gain] of [[49, 0, 0.5], [73.4, -0.5, 0.42], [74.1, 0.5, 0.42], [98, 0.2, 0.3], [103.8, -0.2, 0.2]]) {
    m.tone([[0, p * 0.94], [0.18, p], [1.6, p * 0.97]], 2.6, { type: 'sawtooth', gain, pan, attack: 0.14, lowpass: [[0, 180], [0.5, 1300], [2.2, 160]], wobble: [5, 9], room: 0.5 });
  }
  boom(m, ROAR_AT, 90, 26, 1.8, 1);
  m.clip('roar', { at: ROAR_AT, gain: 1.5, speed: 0.95 * roar, seconds: 4.6 * Math.min(1, roar), fadeOut: 2.6, grit: 2.2, room: 0.35 });
  m.clip('troll', { at: ROAR_AT + 0.05, from: 7.05, seconds: 1.8, gain: 0.55, speed: 0.55, fadeIn: 0.15, fadeOut: 1.2, grit: 1.6, pan: -0.35, room: 0.5 });
  m.clip('troll', { at: ROAR_AT + 0.12, from: 7.05, seconds: 1.8, gain: 0.45, speed: 0.47, fadeIn: 0.2, fadeOut: 1.4, grit: 1.6, pan: 0.4, room: 0.5 });
  m.clip('breath', { at: ROAR_AT + 0.02, gain: 1.4, speed: 0.4, fadeOut: 0.9, room: 0.5 });
  if (e === EARTH || e === NEUTRAL) for (const [at, pan] of [[0.25, -0.6], [0.7, 0.5], [1.3, -0.2]]) m.clip('pebbles', { at: ROAR_AT + at, gain: 0.25, speed: 0.6, pan, room: 0.5 });
  if (e === NEUTRAL) { // its bell tolls, and its feet of stone come closer
    for (const at of [0, 1.9, 3.8]) bell(m, 98, at, 0.6, 4);
    [2.4, 3.2, 4, 4.8].forEach((at, i) => { boom(m, at, 70, 30, 0.7, 0.5 + i * 0.15); m.clip('stone', { at, from: 0.18, gain: 0.5 + i * 0.15, speed: 0.5, pan: i % 2 ? 0.4 : -0.4, room: 0.4 }); });
  } else {
    m.shift = ROAR_AT + 0.5;
    m.scale = 0.8;
    VOICES[ELEMENT_VOICE[e]](m);
  }
  return m;
}

const make = (seconds: number, room: number, build: (m: Mix) => void) => () => { const m = new Mix(seconds, room); build(m); return m; };
/** Everything there is to hear: name, loudness and how to make it. */
export const SOUNDS: [name: string, loudness: number, make: () => Mix][] = [
  ['sell', 0.1, make(0.8, 0.5, (m) => m.clip('coins', { gain: 0.8 }))],
  ['gift', 0.1, make(1.4, 1, (m) => { m.clip('coins', { gain: 0.6 }); bell(m, 1047, 0.12, 0.2, 0.8); bell(m, 1568, 0.22, 0.2, 0.9); })],
  // Two horns call each other, then all of them together
  ['start', 0.18, make(4.6, 2.4, (m) => {
    boom(m, 0, 95, 38, 0.9, 0.45);
    [[146.8, 0, 0.3], [146.8, 0.3, 0.18], [220, 0.48, 0.75]].forEach(([p, at, long]) => horn(m, p, at, long, 0.42, 1700));
    [[220, 1.15, 0.3], [220, 1.45, 0.18], [293.7, 1.63, 2.1]].forEach(([p, at, long]) => horn(m, p, at, long, 0.42, 2400));
    for (const p of [146.8, 220, 370]) horn(m, p, 1.63, 2.1, 0.22, 1800);
    boom(m, 1.63, 100, 40, 1.1, 0.65);
    m.clip('thud', { at: 1.63, gain: 0.7, speed: 0.55, room: 0.4 });
    for (let i = 0; i < 9; i++) bell(m, 1175 * [1, 1.26, 1.5][i % 3], 1.75 + i * 0.11, 0.05, 1.1, m.random() * 1.4 - 0.7);
  })],
  ['wave', 0.12, make(2.4, 2, (m) => { horn(m, 146.8, 0, 0.6, 0.3); horn(m, 220, 0.42, 1.5, 0.35); })],
  ['leak', 0.16, make(1.8, 1.4, (m) => { boom(m, 0, 80, 40, 0.6, 0.7); bell(m, 233, 0, 0.35, 1.5); bell(m, 247, 0, 0.3, 1.4); m.clip('glass', { gain: 0.3, speed: 0.7, room: 0.4 }); })],
  ['won', 0.2, make(5, 2.5, (m) => {
    [[262, 0, 0.35], [330, 0.2, 0.35], [392, 0.4, 0.35], [523, 0.6, 0.7], [392, 1.05, 0.35], [523, 1.25, 2.4]].forEach(([p, at, long]) => horn(m, p, at, long, 0.3, 2600));
    for (const p of [262, 330, 392]) horn(m, p, 1.25, 2.4, 0.18, 1800);
    for (const at of [0.6, 1.25]) { boom(m, at, 100, 45, 0.8, 0.7); m.clip('thud', { at, gain: 0.6, speed: 0.6, room: 0.4 }); }
    for (let i = 0; i < 16; i++) bell(m, 1047 * [1, 1.26, 1.5, 2, 2.52][i % 5], 1.3 + i * 0.09, 0.06, 1, m.random() * 1.6 - 0.8);
  })],
  ['lost', 0.2, make(5, 2.8, (m) => {
    [[196, 0, 0.8], [185, 0.65, 0.8], [155.6, 1.3, 0.8], [130.8, 1.95, 2.4]].forEach(([p, at, long]) => horn(m, p, at, long, 0.35, 900));
    horn(m, 65.4, 1.95, 2.5, 0.4, 600);
    boom(m, 1.95, 80, 28, 1.6, 0.9);
    m.clip('thunder', { at: 1.95, from: 0.6, seconds: 2.6, gain: 1.6, fadeOut: 1.5, room: 0.4 });
  })],
  ...ELEMENTS.map((_, e): [string, number, () => Mix] => [`element${e}`, 0.15, make(2.2, 1.4, VOICES[ELEMENT_VOICE[e]])]),
  ...Object.entries(SHOTS).map(([voice, build]): [string, number, () => Mix] => [`shot-${voice}`, 0.05, make(0.6, 0.3, build)]),
  // Level 3: a deep push below it, a second, slower layer and more room. It lasts longer, so it has to be quieter to seem as loud as level 1.
  ...Object.entries(SHOTS).map(([voice, build]): [string, number, () => Mix] => [`shot-${voice}-3`, 0.04, make(1.1, 0.7, (m) => {
    build(m);
    m.shift = 0.05;
    m.scale = 0.5;
    build(m);
    m.shift = 0;
    m.scale = 1;
    GREAT[voice]?.(m);
    boom(m, 0, 105, 44, 0.45, voice === 'light' || voice === 'air' ? 0.17 : 0.33); // light and air stay light
    m.noise('lowpass', [[0, 700], [0.6, 120]], [[0, 0], [0.03, 0.25], [0.7, 0]], { room: 0.5 });
  })]),
  ...CRIES.flatMap((_, kind) => ELEMENTS.map((_, e): [string, number, () => Mix] => [`death${kind}-${e}`, 0.08, make(1, 0.5, (m) => dies(m, kind, e))])),
  ...[...ELEMENTS.keys()].map((e): [string, number, () => Mix] => [`death${BOSS}-${e}`, 0.24, () => bossFalls(e)]),
  [`death${FINAL_BOSS}-${NEUTRAL}`, 0.27, () => bossFalls(NEUTRAL)],
  ['learn', 0.12, make(1.8, 1.2, (m) => { m.noise('bandpass', [[0, 900], [0.3, 2600]], [[0, 0], [0.06, 0.35], [0.3, 0]], { q: 1.2 }); [659, 784, 988, 1319].forEach((p, i) => bell(m, p, 0.14 + i * 0.09, 0.16, 1, i * 0.3 - 0.45)); })],
  ['spell1', 0.16, make(1.8, 1.2, (m) => { m.clip('ice', { gain: 0.9, speed: 0.75, room: 0.3 }); crackle(m, 40, 0, 0.7, 3000, 9000, 0.7, 3, 0.3); m.noise('highpass', [[0, 2500]], [[0, 0], [0.08, 0.35], [1.2, 0]], { room: 0.4 }); bell(m, 1760, 0.05, 0.12, 1); })],
  ['spell4', 0.15, make(2, 1.6, (m) => { m.clip('glass', { gain: 0.7, speed: 0.9, room: 0.4 }); [523, 784, 1047].forEach((p) => bell(m, p, 0.02, 0.16, 1.6)); m.noise('highpass', [[0, 3500]], [[0, 0.3], [0.8, 0]], { room: 0.4 }); })],
  ['ward-breaks', 0.09, make(0.9, 0.5, (m) => { m.clip('glass', { gain: 0.9, speed: 1.35, room: 0.25 }); crackle(m, 10, 0.02, 0.35, 4000, 9000, 0.6, 3, 0.2); })],
  ['ward-returns', 0.08, make(1.1, 0.7, (m) => { m.noise('bandpass', [[0, 700], [0.45, 4200]], [[0, 0], [0.42, 0.6], [0.5, 0]], { q: 2.5, room: 0.3 }); [784, 1175].forEach((p, i) => bell(m, p, 0.4 + i * 0.05, 0.14, 0.7)); })],
  ['armour-breaks', 0.2, make(1.8, 1.2, (m) => { m.clip('rubble', { gain: 1.2, speed: 0.9, room: 0.3 }); m.clip('stone', { gain: 1, speed: 0.75 }); boom(m, 0, 100, 40, 0.5, 0.7); })],
  ['dash', 0.1, make(1.1, 0.7, (m) => { m.noise('bandpass', [[0, 500], [0.35, 2600], [0.8, 600]], [[0, 0], [0.25, 0.8], [0.85, 0]], { q: 1.6, room: 0.3 }); })],
  ['ghosts', 0.15, make(2.4, 1.8, (m) => { [440, 466, 622].forEach((p, i) => bell(m, p, i * 0.16, 0.16, 1.7, i * 0.6 - 0.6)); m.noise('bandpass', [[0, 500], [0.8, 1800], [1.8, 700]], [[0, 0], [0.5, 0.6], [1.8, 0]], { q: 7, room: 0.5, pan: [[0, -0.7], [1.8, 0.7]] }); })],
  ['spell3', 0.16, make(1.6, 1, (m) => { m.noise('bandpass', [[0, 3200], [0.7, 350]], [[0, 0], [0.08, 0.9], [0.8, 0]], { q: 1.4, room: 0.3, pan: [[0, 0.7], [0.7, -0.7]] }); boom(m, 0.05, 130, 50, 0.6, 0.6); bell(m, 392, 0.1, 0.15, 1.1); })],
  ['spell0', 0.17, make(2.2, 1.4, (m) => { m.clip('fire-whoosh', { gain: 5, speed: 0.7, room: 0.2 }); m.clip('fire-burst', { at: 0.05, gain: 2.4, speed: 0.8 }); m.clip('fire-long', { at: 0.2, gain: 3, seconds: 1.7, fadeOut: 1, highpass: 400 }); boom(m, 0.02, 95, 45, 0.6, 0.6); crackle(m, 50, 0.1, 1.8, 1500, 6000, 0.7); })],
  ['spell2', 0.2, make(2.2, 1.2, (m) => { boom(m, 0, 90, 32, 0.9, 1); m.clip('stone', { from: 0.18, gain: 1.3, speed: 0.6, room: 0.3 }); m.clip('hit', { gain: 0.7, speed: 0.5, lowpass: 1200 }); m.clip('pebbles', { at: 0.25, gain: 0.5, speed: 0.7, pan: -0.4 }); m.clip('pebbles', { at: 0.6, from: 0.2, gain: 0.3, speed: 0.6, pan: 0.4 }); })],
  ['spell5', 0.16, make(2.4, 1.8, (m) => { m.noise('bandpass', [[0, 300], [0.5, 1500], [1.6, 250]], [[0, 0], [0.45, 0.6], [1.7, 0]], { q: 5, room: 0.5, pan: [[0, 0.7], [1.6, -0.7]] }); m.tone(73.4, 1.8, { type: 'sawtooth', gain: 0.25, attack: 0.3, lowpass: [[0, 120], [0.6, 700], [1.8, 100]] }); [220, 233, 311].forEach((p, i) => bell(m, p, 0.1 + i * 0.13, 0.16, 1.6, i * 0.5 - 0.5)); })],
  ['combine', 0.17, make(2, 1.6, (m) => { boom(m, 0, 130, 38, 0.9, 0.9); m.noise('highpass', [[0, 1200], [0.9, 4500]], [[0, 0], [0.02, 0.6], [1, 0]], { room: 0.4 }); [587, 880, 1175].forEach((p, i) => bell(m, p, 0.04 + i * 0.07, 0.17, 1.4, i * 0.4 - 0.4)); })],
  ['steam', 0.2, make(2.6, 1.8, (m) => { m.clip('splash', { gain: 0.8, speed: 0.8, room: 0.4 }); boom(m, 0, 120, 40, 0.9, 0.9); m.noise('highpass', [[0, 1800], [1.8, 4200]], [[0, 0], [0.03, 0.9], [0.4, 0.45], [1.9, 0]], { room: 0.4 }); m.noise('bandpass', [[0, 700], [0.6, 2400]], [[0, 0], [0.05, 0.6], [0.9, 0]], { q: 0.8, pan: [[0, -0.5], [0.9, 0.5]] }); bell(m, 587, 0.06, 0.16, 1.4); bell(m, 880, 0.12, 0.12, 1.4); })],
  ['meteor-falls', 0.14, make(1.2, 0.8, (m) => { m.noise('lowpass', [[0, 300], [0.85, 3200], [1, 500]], [[0, 0], [0.8, 0.8], [1, 0]]); m.clip('fire-whoosh', { at: 0.15, gain: 4, speed: 0.6 }); })],
  ['power-rises', 0.12, make(1.2, 0.8, (m) => { m.noise('lowpass', [[0, 150], [0.85, 1400], [1, 200]], [[0, 0], [0.8, 0.8], [1, 0]], { room: 0.3 }); m.tone(49, 1, { type: 'sawtooth', gain: 0.35, attack: 0.7, lowpass: [[0, 100], [0.9, 500]] }); })],
  ['cataclysm0', 0.28, make(3.4, 2.4, (m) => {
    boom(m, 0, 110, 28, 1.6, 1.2);
    m.clip('fire-burst', { gain: 3, speed: 0.6, room: 0.4 });
    m.clip('thunder', { from: 0.6, seconds: 2.4, gain: 1.4, fadeOut: 1.4, room: 0.4 });
    m.clip('rubble', { at: 0.2, gain: 0.9, speed: 0.75, room: 0.4 });
    m.clip('fire-long', { at: 0.3, gain: 3, seconds: 2, fadeOut: 1.2, highpass: 400 });
  })],
  ['cataclysm1', 0.26, make(3, 2, (m) => {
    boom(m, 0, 90, 34, 1, 0.8);
    m.noise('lowpass', [[0, 500], [0.3, 3500], [2.4, 300]], [[0, 0], [0.15, 0.9], [0.9, 0.5], [2.6, 0]], { room: 0.3, pan: [[0, -0.3], [2, 0.4]] });
    for (const [at, speed, pan] of [[0, 0.6, 0], [0.25, 0.75, -0.5], [0.5, 0.68, 0.5]]) m.clip('splash', { at, speed, pan, gain: 1.2, room: 0.4 });
  })],
  ['cataclysm2', 0.28, make(3.4, 2, (m) => {
    for (const at of [0, 0.35, 0.8]) boom(m, at, 85, 26, 1.3, 1 - at * 0.5);
    m.clip('rubble', { gain: 1.3, speed: 0.6, room: 0.4 });
    m.clip('stone', { from: 0.18, gain: 1.5, speed: 0.5, room: 0.3 });
    m.clip('rubble', { at: 1.7, gain: 0.7, speed: 0.8, pan: 0.4, room: 0.4 });
    m.noise('lowpass', [[0, 160], [2.6, 60]], [[0, 0.9], [1.6, 0.5], [2.8, 0]]);
  })],
  ['cataclysm3', 0.24, make(3.2, 1.8, (m) => {
    m.noise('bandpass', [[0, 500], [0.5, 1500], [1.1, 700], [1.7, 1400], [2.8, 350]], [[0, 0], [0.15, 1], [1.9, 0.7], [2.9, 0]], { q: 2.2, room: 0.3, pan: [[0, -0.7], [0.7, 0.7], [1.4, -0.7], [2.2, 0.6]] });
    m.noise('lowpass', [[0, 300]], [[0, 0], [0.2, 0.7], [2.8, 0]]);
    m.clip('air', { gain: 1, speed: 0.6, room: 0.3 });
  })],
  ['cataclysm4', 0.24, make(3.2, 2.6, (m) => {
    boom(m, 0, 120, 45, 0.9, 0.6);
    for (const [p, at] of [[262, 0], [392, 0], [523, 0.03], [659, 0.06], [1047, 0.1], [1319, 0.16]]) bell(m, p, at, 0.2, 2.6);
    horn(m, 131, 0, 1.8, 0.25, 2400);
    m.noise('highpass', [[0, 5000]], [[0, 0.4], [1.8, 0]], { room: 0.5 });
  })],
  ['cataclysm5', 0.28, make(3.2, 2.4, (m) => {
    m.tone([[0, 38], [1.1, 30]], 1.6, { type: 'sawtooth', gain: 0.6, attack: 0.1, lowpass: [[0, 200], [0.9, 700], [1.5, 100]], room: 0.4 });
    m.noise('lowpass', [[0, 200], [0.95, 2600], [1, 150]], [[0, 0], [0.95, 0.9], [1.05, 0]], { room: 0.3 });
    boom(m, 1.05, 95, 24, 1.8, 1.2);
    m.clip('thunder', { at: 1.05, from: 0.6, seconds: 2, gain: 1, speed: 0.7, fadeOut: 1.4, room: 0.5 });
  })],
  ['drums', 0.17, bossDrums],
  ...[...ELEMENTS.keys(), NEUTRAL].map((e): [string, number, () => Mix] => [`boss-${e}`, 0.3, () => bossArrives(e)]),
  ...TOWERS.map((_, k): [string, number, () => Mix] => [`place${k}`, 0.16, () => placing(k)]),
  ...[...new Set(TOWERS.map((_, k) => mainVoice(k)))].flatMap((v) => [1, 2].map((level): [string, number, () => Mix] => [`upgrade-${v}-${level}`, 0.15, () => upgrading(v, level)])),
];
