// Which colour belongs to which player. Everybody sees themselves in gold.
import type { ServerMessage } from '../shared/protocol.ts';

type Player = Extract<ServerMessage, { t: 'state' }>['players'][number];

export const MY_COLOUR = 0xffc23a;
/** Chosen by a search: the closest pair is still easy to tell apart, also with red-green blindness. No green, because the ground is. */
const COLOURS = [0xffffff, 0xff5f5a, 0x2440ff, 0x1fe0ee, 0x94501f, 0xd685ff, 0x3b86b4, 0xa010b8];

/** By plot, so that with more than 8 players the two of one colour are at least 8 tiles apart. */
export const colourOf = (players: Player[], player: number, me: number): number => (player === me ? MY_COLOUR : COLOURS[players[player].plot % COLOURS.length]);
