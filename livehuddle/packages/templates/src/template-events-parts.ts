// Pieces the Events builders share for the immersive pass (docs/specs/012-collaboration/immersive-templates-more.md
// "Events" and "Wellness Studio"): the lamps that light a room someone sits in ("Light indoors"). Sized wall pieces
// and Posters are template-place-parts.ts's.
//
// Pure: each call returns fresh OfficePieces.

import { SHAPE_DEFAULT_SIZE } from '@livehuddle/document';
import { against, standAt, type WallSide } from './template-3d-place';
import type { OfficePiece } from './template-office-parts';

type Room = { w: number; h: number };

// A Meeting Table's default size: its lamp stands in from its corner, on its top (template-3d-fit.ts ON_TOP).
const TABLE = SHAPE_DEFAULT_SIZE['meeting-table'];
const LAMP_IN = 40;

/** A Table Lamp on a Meeting Table whose top left is (x, y), by its top right corner. */
export const lampOnTable = (x: number, y: number): OfficePiece =>
  standAt('table-lamp', x + TABLE.width - LAMP_IN, y + LAMP_IN);

/** A Floor Lamp with its back to a room's wall, beside a sofa, a bench or a reading seat. */
export const floorLamp = (side: WallSide, at: number, room: Room): OfficePiece =>
  against('floor-lamp', side, at, room);
