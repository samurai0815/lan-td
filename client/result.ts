// The end of a game: victory or defeat, and what every player earned and did.
import { waveKind } from '../shared/data.ts';
import { creepIcon, el, icon, type Item } from './ui.ts';

export interface Tally { name: string; income: number; damage: number; score: number; me: boolean }
export interface Ending { won: boolean; wave: number; element: number; players: Tally[] }

const panel = document.getElementById('result')!;
let content = '', folded = false;

const share = (part: number, all: number): string => `${Math.round((part / (all || 1)) * 100)}%`;

/** One bar with its number behind it; all bars of a column have the same scale. */
function bar(className: string, value: number, most: number, all: number, what: string): HTMLElement {
  const track = el('div', `track ${className}`, el('i', ''), el('span', '', value.toLocaleString('en-US')));
  track.style.setProperty('--part', String(most ? value / most : 0));
  track.title = `${share(value, all)} of the team's ${what}`;
  return track;
}

function chart(players: Tally[]): HTMLElement {
  const sorted = [...players].sort((a, b) => b.damage - a.damage);
  const incomes = players.map((p) => p.income), damages = players.map((p) => p.damage), sum = (list: number[]) => list.reduce((a, b) => a + b, 0);
  const cells: HTMLElement[] = [el('span', ''), el('h3', '', icon('coin'), ' Gold earned'), el('h3', '', icon('swords'), ' Damage')];
  for (const p of sorted) {
    cells.push(el('span', p.me ? 'name me' : 'name', p.name), bar('gold', p.income, Math.max(...incomes), sum(incomes), 'gold'), bar('damage', p.damage, Math.max(...damages), sum(damages), 'damage'));
  }
  return el('div', 'chart', ...cells);
}

/** `actions` are the buttons below. Without an ending the window disappears. */
export function showResult(ending: Ending | null, actions: () => Item[] = () => []): void {
  const now = JSON.stringify([ending, actions().map((a) => (typeof a === 'string' ? a : a.textContent))]);
  if (now === content) return;
  content = now;
  panel.hidden = !ending;
  if (!ending) { folded = false; return; }
  const { won, wave, element, players } = ending, total = players.reduce((sum, p) => sum + p.score, 0);
  const best = players.reduce((a, b) => (b.score > a.score ? b : a));
  const draw = (): void => {
    const fold = el('button', '', folded ? 'Statistics' : 'Look at the map');
    fold.onclick = () => { folded = !folded; draw(); };
    panel.className = `panel ${won ? 'won' : 'lost'}${folded ? ' folded' : ''}`;
    panel.replaceChildren(...(folded ? [fold] : [
      won ? icon('crown') : creepIcon(waveKind(wave), element),
      el('h2', 'golden', won ? 'Victory!' : 'Defeat'),
      el('p', '', won ? 'You held the spiral.' : `The spiral was overrun in wave ${wave}.`),
      chart(players),
      ...(players.length > 1 && total ? [el('p', 'dim', `Best defender: ${best.name}, with ${share(best.score, total)} of the defence. Slowing and supporting count there, too.`)] : []),
      el('div', 'actions', ...actions(), fold),
    ]));
  };
  draw();
}
