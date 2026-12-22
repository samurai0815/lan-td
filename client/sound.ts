// All sounds are synthesised, so there are no files to load and no licences to check.
let audio: AudioContext | null = null;
let master: GainNode;
let noise: AudioBuffer;
let volume = Number(localStorage.getItem('lan-td-volume') ?? 0.4);

/** Browsers only allow sound after a click, so this runs when the player joins. */
export function startSound(): void {
  if (audio) return;
  audio = new AudioContext();
  // The compressor keeps hundreds of overlapping hits from clipping.
  const compressor = audio.createDynamicsCompressor();
  master = audio.createGain();
  master.gain.value = volume;
  master.connect(compressor).connect(audio.destination);
  noise = audio.createBuffer(1, audio.sampleRate, audio.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
}
export const getVolume = (): number => volume;
export function setVolume(v: number): void {
  volume = v;
  localStorage.setItem('lan-td-volume', String(v));
  if (audio) master.gain.value = v;
}

function tone(from: number, to: number, seconds: number, gain: number, type: OscillatorType = 'sine', delay = 0): void {
  const t = audio!.currentTime + delay, o = audio!.createOscillator(), g = audio!.createGain();
  o.type = type;
  o.frequency.setValueAtTime(from, t);
  o.frequency.exponentialRampToValueAtTime(to, t + seconds);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(gain, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + seconds);
}
function hiss(frequency: number, seconds: number, gain: number, type: BiquadFilterType = 'bandpass', delay = 0): void {
  const t = audio!.currentTime + delay, s = audio!.createBufferSource(), f = audio!.createBiquadFilter(), g = audio!.createGain();
  s.buffer = noise;
  f.type = type;
  f.frequency.value = frequency;
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
  s.connect(f).connect(g).connect(master);
  s.start(t, Math.random() * 0.5, seconds);
}

const SOUNDS = {
  // By element of the tower: fire, water, earth, air, light, dark
  shot0: () => hiss(500, 0.18, 0.12),
  shot1: () => tone(700, 280, 0.1, 0.05),
  shot2: () => { tone(110, 50, 0.16, 0.16, 'triangle'); hiss(250, 0.1, 0.08, 'lowpass'); },
  shot3: () => hiss(3500, 0.06, 0.05, 'highpass'),
  shot4: () => tone(1500, 1100, 0.12, 0.03, 'triangle'),
  shot5: () => tone(180, 90, 0.2, 0.05, 'sawtooth'),
  death: () => { hiss(900, 0.09, 0.09); tone(260, 90, 0.1, 0.06, 'triangle'); },
  bossDeath: () => { hiss(180, 0.9, 0.5, 'lowpass'); tone(90, 30, 0.9, 0.4, 'triangle'); },
  build: () => { hiss(400, 0.12, 0.2, 'lowpass'); tone(330, 440, 0.12, 0.12, 'triangle', 0.05); },
  upgrade: () => [440, 554, 660].forEach((f, i) => tone(f, f, 0.18, 0.1, 'triangle', i * 0.06)),
  sell: () => [990, 1320].forEach((f, i) => tone(f, f, 0.12, 0.07, 'square', i * 0.07)),
  pick: () => [392, 523, 659, 784].forEach((f, i) => tone(f, f, 0.4, 0.09, 'triangle', i * 0.08)),
  gift: () => [784, 1047].forEach((f, i) => tone(f, f, 0.2, 0.08, 'sine', i * 0.09)),
  wave: () => { tone(147, 147, 0.5, 0.12, 'sawtooth'); tone(220, 220, 0.8, 0.12, 'sawtooth', 0.35); },
  boss: () => { tone(73, 55, 1.4, 0.3, 'sawtooth'); hiss(120, 1.2, 0.4, 'lowpass'); },
  leak: () => { tone(330, 165, 0.35, 0.16, 'square'); },
  won: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, f, 0.7, 0.13, 'triangle', i * 0.14)),
  lost: () => [392, 330, 262, 165].forEach((f, i) => tone(f, f * 0.97, 0.8, 0.15, 'sawtooth', i * 0.28)),
};
export type Sound = keyof typeof SOUNDS;

const lastPlayed = new Map<Sound, number>();
/** Plays a sound, but not again within `gap` milliseconds. */
export function play(sound: Sound, gap = 40): void {
  if (!audio || volume === 0) return;
  const now = performance.now();
  if (now - (lastPlayed.get(sound) ?? -Infinity) < gap) return;
  lastPlayed.set(sound, now);
  SOUNDS[sound]();
}
