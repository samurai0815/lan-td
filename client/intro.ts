// The window that explains the game before it starts. Six cards, few words: what there is to find out stays a secret.
import { AIR, BOSS, EARTH, ELEMENTS, FIRE, LIGHT, WALKER, WATER } from '../shared/data.ts';
import { creepIcon, el, elementIcon, icon, key, row, towerIcon, type Item } from './ui.ts';

const single = (element: number, level: number): HTMLElement => towerIcon(element, level);

const CARDS: { title: string; picture: () => Item[]; text: () => Item[]; cottage?: boolean }[] = [
  { title: 'Hold the spiral', picture: () => [creepIcon(WALKER, EARTH), creepIcon(BOSS, FIRE), creepIcon(WALKER, AIR)],
    text: () => ['Monsters walk to the centre and back out again. Stop them before they reach the ', el('b', 'blue', 'blue gate'), '.'] },
  { title: 'Break the ward', picture: () => [icon('wardbane'), el('span', 'sign', '→'), icon('swords')],
    text: () => ['On the way in, a ward protects them. The vortex in the centre takes it away.'] },
  { title: 'Three elements', picture: () => ELEMENTS.map((_, e) => elementIcon(e)),
    text: () => ['You collect three of six. Each brings a tower, and every pair brings a stronger one.'] },
  { title: 'Find the weak spot', picture: () => [single(WATER, 2), el('span', 'sign', '→'), creepIcon(WALKER, FIRE)],
    text: () => ['Every wave has an element. The top of the screen shows what hurts it most.'] },
  { title: 'Learn magic', cottage: true, picture: () => [icon('cottage'), icon('blaze'), icon('frost'), icon('quake')],
    text: () => ["The wizard's cottage ", key('B'), ' sells a spell for each of your elements. Cast with ', key('Q'), ' ', key('W'), ' ', key('E'), '.'] },
  { title: 'Combine!', cottage: true, picture: () => [elementIcon(FIRE), el('span', 'sign', '+'), elementIcon(LIGHT), el('span', 'sign', '= ?')],
    text: () => ['Cast two different elements on the same spot, best together with a friend. Find out what happens!'] },
];

const dialog = document.getElementById('intro') as HTMLDialogElement;
export function showIntro(cottage: boolean): void {
  const cards = CARDS.filter((c) => cottage || !c.cottage), close = el('button', 'main', "Let's go");
  close.onclick = () => dialog.close();
  const grid = row(...cards.map((c) => el('section', c.cottage ? 'magic' : '', el('div', 'picture', ...c.picture()), el('h3', '', c.title), el('p', '', ...c.text()))));
  grid.className = cards.length > 4 ? 'cards' : 'cards few';
  dialog.replaceChildren(el('h2', 'golden', 'Defend together'), grid, close);
  if (!dialog.open) dialog.showModal();
}
