// Building blocks of the interface. The pictures are rendered, see tools/render/icons.ts.
import { CREEPS, ELEMENTS, LEVEL_DAMAGE, TOWERS } from '../shared/data.ts';
import { ICON_COLUMNS, ICONS } from './sheets.ts';

export type Item = HTMLElement | string;

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, ...items: Item[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  e.className = className;
  e.append(...items);
  return e;
}
export const row = (...items: Item[]): HTMLElement => el('div', '', ...items);

/** One square of a picture with several; its size comes from the style sheet. */
function square(className: string, columns: number, rows: number, column: number, line: number, title: string): HTMLElement {
  const e = el('span', `icon ${className}`);
  e.style.backgroundSize = `${columns * 100}% ${rows * 100}%`;
  e.style.backgroundPosition = `${(column / (columns - 1)) * 100}% ${(line / (rows - 1)) * 100}%`;
  if (title) e.title = title;
  return e;
}
export const icon = (name: (typeof ICONS)[number], title = ''): HTMLElement => {
  const i = ICONS.indexOf(name);
  return square('symbol', ICON_COLUMNS, Math.ceil(ICONS.length / ICON_COLUMNS), i % ICON_COLUMNS, Math.floor(i / ICON_COLUMNS), title);
};
export const elementIcon = (e: number): HTMLElement => icon(ICONS[e], ELEMENTS[e].name);
export const towerIcon = (kind: number, level: number): HTMLElement => square('tower', TOWERS.length, LEVEL_DAMAGE.length, kind, level, '');
/** The last boss has no element and sits in the first row. */
export const creepIcon = (kind: number, element: number): HTMLElement =>
  square('creep', CREEPS.length, ELEMENTS.length, kind, element % ELEMENTS.length, creepName(kind, element));
export const creepName = (kind: number, element: number): string => CREEPS[kind].names[element];

export const price = (gold: number): HTMLElement => el('span', 'price', icon('coin'), String(gold));
export const key = (k: string): HTMLElement => el('kbd', '', k);
