// The graphics style that a player chose. Only pictures and colours differ; everyone may play with another one.
export type Style = 'light' | 'dark';
/** Names on the start screen. */
export const STYLES: Record<Style, string> = { light: 'Everglow', dark: 'Gravemoor' };
const KEY = 'lan-td-style';

let current: Style = localStorage.getItem(KEY) === 'dark' ? 'dark' : 'light';
const listeners: (() => void)[] = [];
export const isDark = (): boolean => current === 'dark';
export const getStyle = (): Style => current;
export const picturePath = (name: string): string => `/assets/${isDark() ? 'dark/' : ''}${name}.webp`;
export const onStyle = (f: () => void): void => { listeners.push(f); };
export function setStyle(style: Style): void {
  if (style === current) return;
  current = style;
  localStorage.setItem(KEY, style);
  for (const f of listeners) f();
}
