// The card about one creep that a player clicked on: what it is, its weakness and how much health is left.
import { BESTIARY } from '../shared/bestiary.ts';
import { ARMOUR, ARMOURED, beats, BOSS, BOSS_POWERS, ELEMENTS, FINAL_BOSS, HEALER, RUNNER } from '../shared/data.ts';
import { creepIcon, el, elementIcon } from './ui.ts';

const TRAITS: Record<number, string> = {
  [RUNNER]: 'Fast',
  [ARMOURED]: `Armour stops ${Math.round((1 - ARMOUR) * 100)}% of most damage`,
  [HEALER]: 'Heals the monsters around it',
  [FINAL_BOSS]: 'If it escapes, the game is lost',
};

const card = document.getElementById('creep')!;
const bar = el('i', ''), numbers = el('span', '');
/** The creep on the card. `maxHp` is 0 until the server has answered. */
let shown: { id: number; maxHp: number; share: number } | null = null;

/** The creep on the card, or -1. After its end the card stays, but belongs to nobody. */
export const inspected = (): number => shown?.id ?? -1;

function showHealth(end = ''): void {
  const { maxHp, share } = shown!, text = end || (maxHp ? `${Math.ceil(share * maxHp).toLocaleString('en-US')} / ${Math.ceil(maxHp).toLocaleString('en-US')}` : '');
  if (numbers.textContent !== text) numbers.textContent = text;
  bar.style.width = `${share * 100}%`;
  bar.className = share > 0.5 ? '' : share > 0.25 ? 'half' : 'low';
}

export function openCard(id: number, kind: number, element: number, cottage: boolean, share: number): void {
  const [name, text] = BESTIARY[kind][element], counter = ELEMENTS.findIndex((_, i) => beats(i) === element);
  const power = kind === BOSS ? BOSS_POWERS[element].text : '', trait = power ? power[0].toUpperCase() + power.slice(1) : TRAITS[kind];
  const ward = kind === FINAL_BOSS && cottage ? 'Its ward breaks only when two spells combine, or when towers with two elements wear it down.' : '';
  shown = { id, maxHp: 0, share };
  card.replaceChildren(
    creepIcon(kind, element),
    el('div', '', el('h3', '', name), el('div', 'weak', 'Weak to ', ...(counter < 0 ? ['nothing'] : [elementIcon(counter), ` ${ELEMENTS[counter].name}`]))),
    el('div', 'health', bar, numbers),
    el('p', '', text),
    ...(trait ? [el('p', 'dim', `${trait}.`)] : []),
    ...(ward ? [el('p', 'dim', ward)] : []),
  );
  card.hidden = false;
  showHealth();
}

export function closeCard(): void {
  shown = null;
  card.hidden = true;
}

/** The server's answer. */
export function setMaxHp(id: number, maxHp: number): void {
  if (shown?.id !== id) return;
  shown.maxHp = maxHp;
  showHealth();
}

export function setHealth(share: number): void {
  if (!shown || shown.share === share) return;
  shown.share = share;
  showHealth();
}

/** It died or got away. The card stays, so that there is time to read it. */
export function endCard(escaped: boolean): void {
  if (!shown) return;
  if (!escaped) shown.share = 0;
  showHealth(escaped ? 'Escaped' : 'Defeated');
  shown = null;
}
