// The gathering pieces' seats (livehuddle's docs/specs/009-elements/gathering-pieces.md "How each one walks"): a
// player at each end of a Chess Table, facing the table, and the Karaoke Mic's singer, stood behind the mic facing
// down the canvas. Neither piece turns, so each grid serves all three drawings. Kept apart from seats.ts, which reads
// them into SEAT_VIEWS, so lectern.ts can use the mic's spot without a cycle. Pure: no React, no DOM.

import type { FixedSeatGrid } from './seats';

/** A Chess Table: the left seat (White, or Dark) facing right, the right seat facing left. */
export const CHESS_TABLE_SEATS: FixedSeatGrid = {
  width: 152,
  height: 104,
  seats: [
    { u: 16 / 152, v: 66 / 104, facing: 'right' },
    { u: 136 / 152, v: 66 / 104, facing: 'left' },
  ],
};

/**
 * The Karaoke Mic: its singer behind the mic, up the canvas from its base (OFFICE_FOOTPRINT `karaoke-mic`, y 80..86 /
 * 88), clear of it by more than a Tall character's reach, facing down at the room.
 */
export const KARAOKE_MIC_SEATS: FixedSeatGrid = {
  width: 40,
  height: 88,
  seats: [{ u: 0.5, v: 54 / 88, facing: 'down' }],
};
