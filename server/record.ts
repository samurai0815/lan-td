// Writes down how a game went, one small file per game in `games/`. Only for balancing: it stays on this computer and
// holds no names. The numbers can be compared with those of the computer players.
import { mkdir, writeFile } from 'node:fs/promises';
import { SPELLS, TICKS_PER_SECOND, TOWERS } from '../shared/data.ts';
import type { Game } from '../shared/game.ts';

interface Row {
  /** Seconds since the start. */
  wave: number; at: number; lives: number;
  /** How far the best creep came since the last row: 0.5 = centre, 1 = escaped. */
  reach: number;
  players: { online: boolean; elements: number[]; gold: number; income: number; damage: number; contribution: number; towers: Record<string, number[]>; spells: number[]; book: string | null }[];
}

export class Recorder {
  private readonly rows: Row[] = [];
  private started: Date | null = null;
  private reach = 0;
  private done = false;
  private saving: Promise<void> = Promise.resolve();

  constructor(private readonly game: Game, private readonly folder: URL, private readonly version: string) {}

  /** Call after every step. A row is added when a wave begins and at the end, so stopped games are kept as well. */
  step(): void {
    const { game, rows } = this;
    if (this.done || game.phase === 'waiting') return;
    this.started ??= new Date();
    for (const c of game.creeps) this.reach = Math.max(this.reach, c.dist);
    this.done = game.phase !== 'running';
    if (!this.done && game.wave === (rows.at(-1)?.wave ?? 0)) return;
    rows.push(this.row());
    this.reach = 0;
    this.save();
  }

  /** Resolves when everything is written. */
  saved(): Promise<void> { return this.saving; }

  private row(): Row {
    const { game } = this, all = [...game.towers.values()];
    return {
      wave: game.wave, at: Math.round(game.tick / TICKS_PER_SECOND), lives: game.livesLeft,
      reach: Math.min(1, Math.round((this.reach / (game.map.cellX.length - 1)) * 100) / 100),
      players: game.players.map((p, i) => {
        const towers: Record<string, number[]> = {};
        for (const t of all) if (t.owner === i) (towers[TOWERS[t.kind].name] ??= [0, 0, 0])[t.level]++;
        return {
          online: p.online, elements: p.elements, gold: Math.floor(p.gold), income: Math.round(p.income), damage: Math.round(p.damage), contribution: Math.round(p.score),
          towers, spells: SPELLS.map((_, s) => p.spells[s]), book: p.book ? `${p.book.kind} ${p.book.level}` : null,
        };
      }),
    };
  }

  private save(): void {
    const { game, folder } = this, started = this.started!;
    const text = JSON.stringify({
      version: this.version, started, size: game.map.size, difficulty: game.difficulty, cottage: game.cottage,
      result: game.phase, waveElements: game.waveElements, waves: this.rows,
    });
    const name = `${started.toISOString().slice(0, 19).replace(/[:T]/g, '-')}.json`;
    // One after the other, and a full disk must not stop the party.
    this.saving = this.saving.then(async () => {
      await mkdir(folder, { recursive: true });
      await writeFile(new URL(name, folder), text);
    }).catch((e) => console.error(`Could not write down the game: ${(e as Error).message}`));
  }
}
