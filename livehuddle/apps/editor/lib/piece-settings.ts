// Whether a piece has settings of its own beyond the way it faces (docs/specs/008-canvas/canvas-and-palette.md
// "Selection popover"): the selection toolbar's settings button opens them, laid open in their dialog, in one press.
// A piece whose one setting is its facing gets the Turn buttons instead. The kinds match the element menu's own
// section (ElementDataSections' hasOwnSection), less the facing.

import {
  changesType,
  hasBuiltInDoorway,
  isWhiteboardShape,
  type Element,
} from '@livehuddle/document';
import { receptionistPad } from '@/lib/receptionist/receptionist-day';

const OWN_SETTINGS: ReadonlySet<string> = new Set([
  'portal',
  'room',
  'stage',
  'screen',
  'plan-board',
  'jukebox',
  'arcade-machine',
  // Its View (docs/specs/009-elements/room-builder.md "Its View").
  'window',
]);

export function hasPieceSettings(el: Element, elements: readonly Element[]): boolean {
  if (el.type !== 'shape') return false;
  if (OWN_SETTINGS.has(el.shape) || changesType(el.shape) || isWhiteboardShape(el.shape))
    return true;
  if (hasBuiltInDoorway(el)) return true;
  // The Receptionist's pad, the tab's first (docs/specs/008-canvas/receptionist.md "Asking him to leave").
  return el.shape === 'avatar-pad' && receptionistPad(elements)?.id === el.id;
}
