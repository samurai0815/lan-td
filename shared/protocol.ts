import type { Book, Difficulty, TargetMode } from './data.ts';
import type { MapSize } from './map.ts';

export type Phase = 'waiting' | 'running' | 'won' | 'lost';

export type ClientMessage =
  | { t: 'hello'; name: string; key: string; password?: string }
  /** Lobby: move to a free plot. */
  | { t: 'plot'; plot: number }
  // Only the host may send these.
  | { t: 'size'; size: MapSize }
  | { t: 'difficulty'; difficulty: Difficulty }
  /** Whether this game has the wizard's cottage. */
  | { t: 'cottage'; on: boolean }
  | { t: 'start' }
  /** Only with --test: shows all towers and creeps. */
  | { t: 'showcase' }
  /** Only with --test: free towers, creeps on request. */
  | { t: 'sandbox' }
  | { t: 'pause' }
  | { t: 'kick'; player: number }
  /** End the game and return to the lobby. */
  | { t: 'lobby' }
  | { t: 'pick'; element: number }
  /** Call the next wave early, or take that back. */
  | { t: 'hurry' }
  | { t: 'build'; kind: number; x: number; y: number }
  | { t: 'upgrade'; id: number }
  | { t: 'sell'; id: number }
  | { t: 'mode'; id: number; mode: TargetMode }
  | { t: 'gift'; to: number; amount: number }
  /** How much health a creep has when it is unhurt; the snapshots only tell the share that is left. */
  | { t: 'inspect'; id: number }
  | { t: 'learn'; spell: number }
  /** The next level of a book. */
  | { t: 'study'; book: Book }
  /** Tile coordinates, not rounded. The level (1 to 3) counts only in the sandbox; elsewhere it is the one that was bought. */
  | { t: 'cast'; spell: number; x: number; y: number; level: number }
  // Only in the sandbox, for everyone.
  | { t: 'spawn'; kind: number; element: number; wave: number; count: number; portal: boolean }
  | { t: 'wave'; wave: number }
  | { t: 'clear' };

export interface TowerView { id: number; kind: number; level: number; x: number; y: number; owner: number; mode: TargetMode }
export interface PlayerView {
  name: string; gold: number; plot: number; online: boolean; elements: number[];
  /** Elements this player may still choose now. */
  picks: number;
  /** The first element can still be swapped. */
  canChange: boolean;
  /** Damage dealt and enabled so far. */
  score: number;
  /** Gold from waves and kills so far, and damage that the own towers and spells did. */
  income: number; damage: number;
  /** Level of every spell, Cataclysm last; 0 = not learned. */
  spells: number[];
  /** Seconds until each can be cast again. */
  waits: number[];
  book: { kind: Book; level: number } | null;
  /** Does not want to wait for the next wave. */
  eager: boolean;
}

export type ServerMessage =
  /** Sent on join and after a restart; replaces everything the client knows. */
  | { t: 'welcome'; you: number; size: MapSize; stress: boolean; test: boolean; showcase: boolean; sandbox: boolean; waveElements: number[]; towers: TowerView[]; addresses: string[] }
  | { t: 'full' }
  | { t: 'kicked' }
  /** The password was wrong, or there were too many wrong ones and nobody new can join for `wait` seconds. */
  | { t: 'locked'; wait: number }
  | { t: 'tower'; tower: TowerView }
  | { t: 'sold'; id: number }
  /** The answer to `inspect`. */
  | { t: 'creep'; id: number; maxHp: number }
  /** Sandbox: this wave was sent. */
  | { t: 'wave'; wave: number }
  /** Happens at this server tick. The element decides what a cataclysm does. `level` counts from 0. */
  | { t: 'cast'; spell: number; element: number; player: number; x: number; y: number; level: number; tick: number }
  /** Two spells became one, named after a tower. */
  | { t: 'combine'; tower: number; players: [number, number]; x: number; y: number; radius: number; tick: number }
  | {
      t: 'state'; phase: Phase; wave: number; lives: number; nextWaveIn: number; canHurry: boolean; players: PlayerView[];
      host: number; paused: boolean; difficulty: Difficulty; cottage: boolean;
      /** Milliseconds the server spent per tick during the last second. */
      tickAvg: number; tickMax: number;
    };

// Creeps are sent as binary snapshots, because there are hundreds of them:
//   u32 tick, u16 creepCount, u16 shotCount
//   per creep: u16 id, u8 look (bits 0-2 kind, 3-5 element, 6 weakened, 7 slowed), u16 distance * DIST_SCALE (highest bit: warded), u8 health (1..255)
//   per shot:  u16 tower id, u16 creep id
const HEADER = 8, CREEP = 6, SHOT = 4;
/** The longest track must stay below 0x8000, because the highest bit is taken. */
export const DIST_SCALE = 30;

export interface SnapshotSource {
  tick: number;
  warded(c: SnapshotSource['creeps'][number]): boolean;
  creeps: {
    id: number; kind: number; element: number; dist: number; hp: number; maxHp: number;
    slowUntil: number; weakenUntil: number;
  }[];
}

export function encodeSnapshot(src: SnapshotSource, shots: number[]): ArrayBuffer {
  const { creeps, tick } = src;
  const buf = new ArrayBuffer(HEADER + creeps.length * CREEP + (shots.length / 2) * SHOT);
  const v = new DataView(buf);
  v.setUint32(0, tick);
  v.setUint16(4, creeps.length);
  v.setUint16(6, shots.length / 2);
  let o = HEADER;
  for (const c of creeps) {
    v.setUint16(o, c.id);
    v.setUint8(o + 2, c.kind | (c.element << 3) | (c.weakenUntil > tick ? 0x40 : 0) | (c.slowUntil > tick ? 0x80 : 0));
    v.setUint16(o + 3, Math.round(c.dist * DIST_SCALE) | (src.warded(c) ? 0x8000 : 0));
    v.setUint8(o + 5, Math.max(1, Math.round((c.hp / c.maxHp) * 255)));
    o += CREEP;
  }
  for (const s of shots) { v.setUint16(o, s); o += 2; }
  return buf;
}

export interface Snapshot {
  tick: number;
  count: number;
  id: Uint16Array;
  kind: Uint8Array;
  element: Uint8Array;
  weakened: Uint8Array;
  slowed: Uint8Array;
  warded: Uint8Array;
  dist: Float32Array;
  health: Float32Array; // 0..1
  /** Creep id -> index into the arrays above. */
  index: Map<number, number>;
  /** Pairs of tower id, creep id. */
  shots: Uint16Array;
}

export function decodeSnapshot(buf: ArrayBuffer): Snapshot {
  const v = new DataView(buf);
  const count = v.getUint16(4), shotCount = v.getUint16(6);
  const s: Snapshot = {
    tick: v.getUint32(0), count,
    id: new Uint16Array(count), kind: new Uint8Array(count), element: new Uint8Array(count),
    weakened: new Uint8Array(count), slowed: new Uint8Array(count), warded: new Uint8Array(count),
    dist: new Float32Array(count), health: new Float32Array(count),
    index: new Map(), shots: new Uint16Array(shotCount * 2),
  };
  let o = HEADER;
  for (let i = 0; i < count; i++, o += CREEP) {
    s.id[i] = v.getUint16(o);
    const k = v.getUint8(o + 2);
    s.kind[i] = k & 7;
    s.element[i] = (k >> 3) & 7;
    s.weakened[i] = (k >> 6) & 1;
    s.slowed[i] = k >> 7;
    s.dist[i] = (v.getUint16(o + 3) & 0x7fff) / DIST_SCALE;
    s.warded[i] = v.getUint16(o + 3) >> 15;
    s.health[i] = v.getUint8(o + 5) / 255;
    s.index.set(s.id[i], i);
  }
  for (let i = 0; i < s.shots.length; i++, o += 2) s.shots[i] = v.getUint16(o);
  return s;
}
