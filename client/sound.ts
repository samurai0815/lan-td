// Plays the sounds, which are mixed beforehand (recipes.ts).
import { loadClips } from './mixer.ts';
import { DRUM_SECONDS, mainVoice, shotVoice, SOUNDS } from './recipes.ts';

let audio: AudioContext | null = null;
let master: GainNode;
/** Everything but the boss, so that it can step back when one arrives. */
let effects: GainNode;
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
  effects = audio.createGain();
  effects.connect(master);
}
export const getVolume = (): number => volume;
export function setVolume(v: number): void {
  volume = v;
  localStorage.setItem('lan-td-volume', String(v));
  if (audio) master.gain.value = v;
}

const mixed = new Map<string, AudioBuffer>();
/** Takes a few seconds, so it runs while the player is still in the lobby. */
export async function mixSounds(): Promise<void> {
  await loadClips();
  const left = [...SOUNDS];
  const worker = async () => { for (let s; (s = left.shift());) mixed.set(s[0], await s[2]().render(s[1])); };
  await Promise.all([worker(), worker(), worker(), worker()]);
}

function start(name: string, to: () => GainNode, { pan = 0, gain = 1, vary = 0, rate = 1, delay = 0, from = 0 }): AudioBufferSourceNode | null {
  const buffer = mixed.get(name);
  if (!audio || !buffer || volume === 0) return null;
  const s = audio.createBufferSource(), p = audio.createStereoPanner(), g = audio.createGain();
  s.buffer = buffer;
  s.playbackRate.value = rate * (1 + (Math.random() - 0.5) * vary);
  p.pan.value = Math.max(-0.75, Math.min(0.75, pan));
  g.gain.value = gain;
  s.connect(p).connect(g).connect(to());
  s.start(audio.currentTime + delay, from);
  return s;
}

const lastPlayed = new Map<string, number>();
/** `pan` is the place from left (-1) to right (1). The same sound does not start again within `gap` milliseconds. */
export function play(name: string, { gap = 40, ...o }: { gap?: number; pan?: number; gain?: number; vary?: number; rate?: number } = {}): void {
  const now = performance.now();
  if (now - (lastPlayed.get(name) ?? -Infinity) < gap) return;
  lastPlayed.set(name, now);
  start(name, () => effects, o);
}
export const playPlacing = (kind: number, pan: number): void => play(`place${kind}`, { pan });
export const playUpgrade = (kind: number, level: number, pan: number): void => play(`upgrade-${mainVoice(kind)}-${level}`, { pan });
/** The higher the level, the deeper; level 3 has a fuller sound of its own. */
export const playShot = (kind: number, level: number, pan: number): void =>
  play(`shot-${shotVoice(kind)}${level === 2 ? '-3' : ''}`, { pan, gap: 100, vary: 0.2, rate: [1.06, 0.92, 0.84][level] });

let drums: AudioBufferSourceNode | null = null, boss: AudioBufferSourceNode | null = null;
/** Drums for the last `seconds` before a boss. */
export function playDrums(seconds: number): void {
  drums?.stop();
  drums = start('drums', () => master, { from: Math.max(0, DRUM_SECONDS - seconds) });
}
export function stopBoss(): void {
  drums?.stop();
  boss?.stop();
  drums = boss = null;
  effects?.gain.cancelScheduledValues(0);
  effects?.gain.setValueAtTime(1, audio!.currentTime);
}
export function playBoss(element: number, delay = 0): void {
  boss = start(`boss-${element}`, () => master, { delay });
  if (!boss) return;
  const t = audio!.currentTime + delay, g = effects.gain;
  g.cancelScheduledValues(t);
  g.setValueAtTime(1, t);
  g.linearRampToValueAtTime(0.25, t + 0.3);
  g.setValueAtTime(0.25, t + 3.5);
  g.linearRampToValueAtTime(1, t + 5);
}
