// Placed pieces and what may be resized (docs/specs/010-palette/palette-drag-ghost.md "Placed pieces preview
// themselves"). Its own module so the kind lists it reads (selection-mode, office, the seating) never import each
// other.

import { isSeatingShape } from '@livehuddle/avatar/office-geometry';
import { isGridOfficeShape, isLongTable } from './office';
import { isFixedSizeShape } from './selection-mode';
import { takesTypedLabel } from './typed-label';
import { isAppBoardShape } from './team-utility-kinds';

/**
 * Pieces that are PLACED, not sized (docs/specs/010-palette/palette-drag-ghost.md "Placed pieces preview
 * themselves"): adding one previews the piece under the pointer and drops it at its own size, never a box to draw.
 * Every fixed-size kind, the seating, every grid-drawn office piece but the Rug, and the Space's placed controls.
 */
const PLACED_KINDS: ReadonlySet<string> = new Set([
  'avatar-pad',
  'portal',
  'door',
  // The Window (docs/specs/009-elements/room-builder.md "Window"): placed on a wall like a Door.
  'window',
  'focus-button',
  // The meeting pieces (docs/specs/009-elements/screen-and-room-sign.md).
  'screen',
  'room-sign',
  // The Timer and Stopwatch (docs/specs/009-elements/timer-and-stopwatch.md).
  'timer',
  'stopwatch',
]);
export function isPlacedShape(kind: string): boolean {
  // The Rug is grid-drawn but laid out to the room it dresses, so it keeps its box to draw.
  if (kind === 'rug') return false;
  return (
    isFixedSizeShape(kind) ||
    isSeatingShape(kind) ||
    isGridOfficeShape(kind) ||
    PLACED_KINDS.has(kind)
  );
}

/**
 * Whether a newly added element opens for typing (docs/specs/009-elements/office.md "Placing selects every piece"):
 * only one whose label is what it is for (a sticky, a text, a shape), never a placed piece. A chair, a desk, a plant
 * or a seat is placed, not written on, so a caret there turned the next stray key into its label (a Chair called "r").
 */
export function opensForTypingOnPlace(el: { type: string; shape?: string }): boolean {
  if (!takesTypedLabel(el)) return false;
  return el.type !== 'shape' || !isPlacedShape(el.shape ?? '');
}

// The element-level answer to "can this be resized?": no for a fixed-size shape kind, a placed piece (a chair, a
// bar stool, an Avatar Pad: it has its own size, so it shows no resize handles and keeps its size through a union
// resize), or any shape stamped `fixedSize`. Structural param so leaf callers don't need the full Element union.
export function isFixedSizeElement(el: {
  type: string;
  shape?: string;
  fixedSize?: boolean;
  variant?: unknown;
}): boolean {
  if (el.fixedSize === true) return true;
  if (el.type !== 'shape' || el.shape == null) return false;
  // A Long Table is drawn to its width, so it resizes and takes more chairs (office.md "Long Table").
  if (isLongTable({ shape: el.shape, variant: el.variant })) return false;
  // A Screen resizes up to a wall (screen-and-room-sign.md "Any size up to a wall", Work Tracker 1427).
  if (el.shape === 'screen') return false;
  // A Poster is any size of frame (docs/specs/009-elements/poster.md "The piece").
  if (el.shape === 'poster') return false;
  // An app board resizes between its bounds (docs/specs/009-elements/app-boards.md "Sizes").
  if (isAppBoardShape(el.shape)) return false;
  return isPlacedShape(el.shape);
}

/**
 * The pieces whose size is picked from their Type section's sizes (docs/specs/008-canvas/element-size.md "Scope"): a
 * Screen and its TV, a Poster, and every app board. Their resize handles stay (a hand resize within their bounds), but
 * the menu offers no Size section, since the Type section already answers "how big is this?".
 */
export function isSizedByType(kind: string): boolean {
  return kind === 'screen' || kind === 'poster' || isAppBoardShape(kind);
}

/**
 * Whether an element's width and height are the person's to type (docs/specs/008-canvas/element-size.md "Scope"), so
 * its settings show the Size section: a boxed element that is neither fixed in size (a placed piece, whose drawing
 * keeps its own footprint) nor sized from its Type section. The one rule the element dialog and the right-click menu
 * both read.
 */
export function hasFreeSize(el: {
  type: string;
  shape?: string;
  fixedSize?: boolean;
  variant?: unknown;
}): boolean {
  if (isFixedSizeElement(el)) return false;
  return el.type !== 'shape' || el.shape == null || !isSizedByType(el.shape);
}

// Whether adding a kind drops it at its own default size, a tap and a press-and-drag alike, with no draw-to-size box
// (docs/specs/010-palette/palette-drag-ghost.md "Placed pieces preview themselves"): every placed piece, and the Room
// (docs/specs/009-elements/office.md "Room": dropped, then resized), which unlike a placed piece keeps its resize
// handles once on the canvas.
export function dropsAtOwnSize(kind: string): boolean {
  return isPlacedShape(kind) || kind === 'room' || kind === 'corridor';
}
