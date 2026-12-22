// Mixes a sound from recordings and generated layers, once, before it is played.
const RATE = 44100;
export const CLIPS = [
  'fire-long', 'fire-burst', 'fire-whoosh', 'plunge', 'splash', 'mud', 'squelch', 'stone', 'pebbles', 'rubble', 'hit', 'thud', 'air', 'glass', 'ice',
  'breath', 'puff', 'thunder', 'coins', 'armour', 'clank', 'ghoul', 'yelp', 'squeal', 'groan', 'growl', 'troll', 'roar',
] as const;
export type Clip = (typeof CLIPS)[number];

const clips = new Map<string, AudioBuffer>();
export async function loadClips(): Promise<void> {
  const decoder = new OfflineAudioContext(1, 1, RATE);
  await Promise.all(CLIPS.map(async (name) => {
    const data = await (await fetch(`/assets/sound-${name}.ogg`)).arrayBuffer();
    clips.set(name, await decoder.decodeAudioData(data));
  }));
}

/** Repeatable random numbers, so that a sound is the same for everyone. */
function dice(seed: number): () => number {
  let s = seed;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
}
const fill = (b: AudioBuffer, value: (i: number) => number) => {
  for (let c = 0; c < b.numberOfChannels; c++) { const d = b.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = value(i); }
  return b;
};

/** [seconds after the start, value] */
type Curve = [number, number][];
interface Layer {
  at?: number; gain?: number; pan?: number | Curve;
  /** Share that goes into the echo of the room. */
  room?: number;
}

export class Mix {
  readonly random = dice(7);
  private readonly ctx: OfflineAudioContext;
  private readonly dry: GainNode;
  private readonly wet: ConvolverNode;
  private readonly noises: AudioBuffer;
  /** Moves and scales everything that follows, to build one sound into another. */
  shift = 0;
  scale = 1;

  /** `room` is the length of the echo in seconds. */
  constructor(readonly seconds: number, room = 1.4) {
    this.ctx = new OfflineAudioContext(2, Math.ceil(seconds * RATE), RATE);
    this.dry = this.ctx.createGain();
    this.dry.connect(this.ctx.destination);
    let low = 0;
    this.wet = this.ctx.createConvolver();
    this.wet.buffer = fill(this.ctx.createBuffer(2, room * RATE, RATE), (i) => {
      const f = i / (room * RATE);
      low += (this.random() * 2 - 1 - low) * (0.5 - 0.42 * f); // gets duller while it fades
      return low * (1 - f) ** 3;
    });
    this.wet.connect(this.ctx.destination);
    this.noises = fill(this.ctx.createBuffer(1, 3 * RATE, RATE), () => this.random() * 2 - 1);
  }

  private follow(p: AudioParam, start: number, curve: Curve, exponential = false): void {
    curve.forEach(([t, v], i) => {
      if (i === 0) p.setValueAtTime(v, start + t);
      else if (exponential) p.exponentialRampToValueAtTime(v, start + t);
      else p.linearRampToValueAtTime(v, start + t);
    });
  }
  /** Volume curve, position and echo; every layer ends here. */
  private output(from: AudioNode, start: number, volume: Curve, { gain = 1, pan = 0, room = 0.2 }: Layer): void {
    const g = this.ctx.createGain(), p = this.ctx.createStereoPanner(), send = this.ctx.createGain();
    this.follow(g.gain, start, volume.map(([t, v]) => [t, v * gain * this.scale]));
    if (typeof pan === 'number') p.pan.value = pan; else this.follow(p.pan, start, pan);
    send.gain.value = room;
    from.connect(g).connect(p);
    p.connect(this.dry);
    p.connect(send).connect(this.wet);
  }

  tone(pitch: number | Curve, seconds: number, o: Layer & { type?: OscillatorType; attack?: number; lowpass?: Curve; wobble?: [number, number] } = {}): void {
    const start = this.shift + (o.at ?? 0), osc = this.ctx.createOscillator();
    osc.type = o.type ?? 'sine';
    this.follow(osc.frequency, start, typeof pitch === 'number' ? [[0, pitch]] : pitch, true);
    if (o.wobble) {
      const slow = this.ctx.createOscillator(), depth = this.ctx.createGain();
      [slow.frequency.value, depth.gain.value] = o.wobble;
      slow.connect(depth).connect(osc.detune);
      slow.start(start);
    }
    let end: AudioNode = osc;
    if (o.lowpass) {
      const f = this.ctx.createBiquadFilter();
      this.follow(f.frequency, start, o.lowpass, true);
      end = osc.connect(f);
    }
    const attack = o.attack ?? 0.005, rest = seconds - attack;
    this.output(end, start, [[0, 0], [attack, 1], [attack + rest * 0.2, 0.5], [attack + rest * 0.5, 0.16], [seconds, 0]], o);
    osc.start(start);
    osc.stop(start + seconds);
  }

  noise(type: BiquadFilterType, frequency: Curve, volume: Curve, o: Layer & { q?: number } = {}): void {
    const start = this.shift + (o.at ?? 0), s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), seconds = volume.at(-1)![0];
    s.buffer = this.noises;
    s.loop = true;
    f.type = type;
    f.Q.value = o.q ?? 0.8;
    this.follow(f.frequency, start, frequency, true);
    this.output(s.connect(f), start, volume, o);
    s.start(start, this.random() * 2, seconds);
  }

  /** `from` and `seconds` select a part of the recording, before it is slowed down by `speed`. */
  clip(name: Clip, o: Layer & { speed?: number; from?: number; seconds?: number; reverse?: boolean; lowpass?: number; highpass?: number; fadeIn?: number; fadeOut?: number; grit?: number } = {}): void {
    const start = this.shift + (o.at ?? 0), whole = clips.get(name)!, speed = o.speed ?? 1, from = o.from ?? 0;
    const seconds = Math.min(o.seconds ?? Infinity, whole.duration - from), length = seconds / speed;
    const s = this.ctx.createBufferSource();
    let part = whole;
    if (o.reverse) {
      part = this.ctx.createBuffer(whole.numberOfChannels, whole.length, whole.sampleRate);
      for (let c = 0; c < whole.numberOfChannels; c++) part.copyToChannel(whole.getChannelData(c).slice().reverse(), c);
    }
    s.buffer = part;
    s.playbackRate.value = speed;
    let end: AudioNode = s;
    for (const type of ['lowpass', 'highpass'] as const) {
      if (!o[type]) continue;
      const f = this.ctx.createBiquadFilter();
      f.type = type;
      f.frequency.value = o[type];
      end = end.connect(f);
    }
    if (o.grit) { // rough edge, by bending the wave
      const shaper = this.ctx.createWaveShaper(), k = o.grit;
      shaper.curve = Float32Array.from({ length: 1025 }, (_, i) => Math.tanh((i / 512 - 1) * k) / Math.tanh(k));
      end = end.connect(shaper);
    }
    const fadeIn = o.fadeIn ?? 0.003, fadeOut = Math.min(o.fadeOut ?? 0.03, length / 2);
    this.output(end, start, [[0, 0], [fadeIn, 1], [Math.max(fadeIn, length - fadeOut), 1], [length, 0]], o);
    s.start(start, o.reverse ? whole.duration - from - seconds : from, seconds);
  }

  /** `loudness` is that of the loudest tenth of a second, without the lowest bass that ears hardly notice. */
  async render(loudness: number): Promise<AudioBuffer> {
    const b = await this.ctx.startRendering(), step = RATE / 10, sides = [b.getChannelData(0), b.getChannelData(1)];
    let peak = 0, loudest = 0, sum = 0;
    const slow = [0, 0];
    for (let i = 0; i < b.length; i++) {
      for (let c = 0; c < 2; c++) {
        const v = sides[c][i];
        slow[c] += (v - slow[c]) * 0.017; // everything below about 120 Hz
        sum += (v - slow[c]) ** 2 / 2;
        peak = Math.max(peak, Math.abs(v));
      }
      if (i % step === step - 1) { loudest = Math.max(loudest, Math.sqrt(sum / step)); sum = 0; }
    }
    const factor = Math.min(loudness / loudest, 0.95 / peak);
    for (const d of sides) for (let i = 0; i < d.length; i++) d[i] *= factor * Math.min(1, (d.length - i) / (0.15 * RATE));
    return b;
  }
}
