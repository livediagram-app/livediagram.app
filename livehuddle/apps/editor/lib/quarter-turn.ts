import {
  type Element,
  type ShapeElement,
  turnPieceBy,
  turnsWithFacing,
} from '@livehuddle/document';

// The selection toolbar's Rotate Left and Rotate Right, R and Shift+R (docs/specs/009-elements/furniture-facing.md
// "A turn"): a quarter turn of a piece that turns. Furniture turns by its facing; a Corridor by its rotation, about
// its centre (docs/specs/009-elements/corridor.md "It turns"), the one way a Corner or a T-Junction faces another
// way since free rotation left livehuddle (QA 2026-11-29).

/** Whether a piece turns a quarter at a time from the toolbar and the keys. */
export function turnsAQuarter(el: Element): el is ShapeElement {
  return el.type === 'shape' && (turnsWithFacing(el.shape) || el.shape === 'corridor');
}

/** A piece turned `quarters` quarter turns clockwise (negative anticlockwise); any other element as it is. */
export function quarterTurn(el: ShapeElement, quarters: number): ShapeElement {
  if (turnsWithFacing(el.shape)) return turnPieceBy(el, quarters);
  if (el.shape !== 'corridor') return el;
  const next = ((((el.rotation ?? 0) + quarters * 90) % 360) + 360) % 360;
  return { ...el, rotation: next === 0 ? undefined : next };
}
