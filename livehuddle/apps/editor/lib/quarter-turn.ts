import {
  isTvScreen,
  type Element,
  type ShapeElement,
  turnPieceBy,
  turnsWithFacing,
} from '@livehuddle/document';

// The selection toolbar's Rotate Left and Rotate Right, R and Shift+R (docs/specs/009-elements/furniture-facing.md
// "A turn"): a quarter turn of a piece that turns. Furniture turns by its facing; a Corridor by its rotation, about
// its centre (docs/specs/009-elements/corridor.md "It turns"), the one way a Corner or a T-Junction faces another
// way since free rotation left livehuddle (QA 2026-11-29); a Fence, a Garden Fence or a Garden Path, a run along its longer side, by
// swapping its sides about its middle (fence.md "One straight run per element"), so it runs the other way. A TV, the
// Screen that stands free, turns by its facing as a Rug does (screen-and-room-sign.md "TV").

/** Pieces that run along their longer side: a quarter turn swaps their width and height. */
// A Cubicle Divider (cubicle-divider.md "It turns") runs along its longer side as a Fence does.
const RUNS: ReadonlySet<string> = new Set([
  'fence',
  'garden-fence',
  'garden-path',
  'cubicle-divider',
]);

/** Whether a piece turns a quarter at a time from the toolbar and the keys. */
export function turnsAQuarter(el: Element): el is ShapeElement {
  return (
    el.type === 'shape' &&
    (turnsWithFacing(el.shape) || isTvScreen(el) || el.shape === 'corridor' || RUNS.has(el.shape))
  );
}

/** A piece turned `quarters` quarter turns clockwise (negative anticlockwise); any other element as it is. */
export function quarterTurn(el: ShapeElement, quarters: number): ShapeElement {
  if (turnsWithFacing(el.shape) || isTvScreen(el)) return turnPieceBy(el, quarters);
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

/**
 * Several pieces turned together (furniture-facing.md "A turn"): each turns a quarter as quarterTurn does, and its
 * middle swings the same quarter about the middle of theirs, so a set keeps its shape: a table keeps
 * its chairs round it, a row of desks becomes a column (QA 2026-11-29: three Pool Tables in a row, turned each where
 * it stood, overlapped one another and the wall). One piece turns where it stands. By id; pieces that do not turn are
 * left out.
 */
export function turnGroup(
  pieces: readonly ShapeElement[],
  quarters: number,
): Map<string, ShapeElement> {
  const out = new Map<string, ShapeElement>();
  const turning = pieces.filter(turnsAQuarter);
  if (turning.length === 0) return out;
  const q = ((quarters % 4) + 4) % 4;
  if (turning.length === 1 || q === 0) {
    for (const el of turning) out.set(el.id, quarterTurn(el, quarters));
    return out;
  }
  // The middle of the pieces' middles: a quarter turn keeps it where it is, so turning back lands every piece exactly
  // where it was (a box round the pieces themselves would move, as a turned piece takes other proportions).
  const mx = turning.map((el) => el.x + el.width / 2);
  const my = turning.map((el) => el.y + el.height / 2);
  const cx = (Math.min(...mx) + Math.max(...mx)) / 2;
  const cy = (Math.min(...my) + Math.max(...my)) / 2;
  for (const el of turning) {
    let dx = el.x + el.width / 2 - cx;
    let dy = el.y + el.height / 2 - cy;
    // Clockwise on the plan (y runs down): (dx, dy) to (-dy, dx), once per quarter.
    for (let i = 0; i < q; i++) [dx, dy] = [-dy, dx];
    const turned = quarterTurn(el, quarters);
    out.set(el.id, {
      ...turned,
      x: cx + dx - turned.width / 2,
      y: cy + dy - turned.height / 2,
    });
  }
  return out;
}
