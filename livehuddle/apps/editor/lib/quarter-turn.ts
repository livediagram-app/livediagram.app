import {
  type Element,
  type ShapeElement,
  turnPieceBy,
  turnsWithFacing,
} from '@livehuddle/document';

// The selection toolbar's Rotate Left and Rotate Right, R and Shift+R (docs/specs/009-elements/furniture-facing.md
// "A turn"): a quarter turn of a piece that turns. Furniture turns by its facing; a Corridor by its rotation, about
// its centre (docs/specs/009-elements/corridor.md "It turns"), the one way a Corner or a T-Junction faces another
// way since free rotation left livehuddle (QA 2026-11-29); a Fence, a Garden Fence or a Garden Path, a run along its longer side, by
// swapping its sides about its middle (fence.md "One straight run per element"), so it runs the other way.

/** Pieces that run along their longer side: a quarter turn swaps their width and height. */
const RUNS: ReadonlySet<string> = new Set(['fence', 'garden-fence', 'garden-path']);

/** Whether a piece turns a quarter at a time from the toolbar and the keys. */
export function turnsAQuarter(el: Element): el is ShapeElement {
  return (
    el.type === 'shape' &&
    (turnsWithFacing(el.shape) || el.shape === 'corridor' || RUNS.has(el.shape))
  );
}

/** A piece turned `quarters` quarter turns clockwise (negative anticlockwise); any other element as it is. */
export function quarterTurn(el: ShapeElement, quarters: number): ShapeElement {
  if (turnsWithFacing(el.shape)) return turnPieceBy(el, quarters);
  if (RUNS.has(el.shape)) {
    if (quarters % 2 === 0) return el;
    const cx = el.x + el.width / 2;
    const cy = el.y + el.height / 2;
    return {
      ...el,
      x: cx - el.height / 2,
      y: cy - el.width / 2,
      width: el.height,
      height: el.width,
    };
  }
  if (el.shape !== 'corridor') return el;
  const next = ((((el.rotation ?? 0) + quarters * 90) % 360) + 360) % 360;
  return { ...el, rotation: next === 0 ? undefined : next };
}
