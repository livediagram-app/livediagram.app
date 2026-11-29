// Where the touch walk stick stands (docs/specs/008-canvas/avatar-mode.md "Walking", blueprints/walk-stick.md): at
// the canvas's bottom left, or just above the bottom row (the Call dock and the bottom-right buttons) when the row
// reaches under it, as on a phone. Pure: the hook measures, this decides.

/** The stick's gap over the bottom row, and from the canvas's bottom edge when the row leaves its corner free. */
export const STICK_ROW_GAP_PX = 12;
export const STICK_EDGE_PX = 16;
/**
 * How far the stick reaches past its pad at most: the run rim (`ring-4`, drawn outside the box) and the knob at the rim
 * (its 28 px radius 40 px out passes the pad's 64 by 4). The gap over the row is kept from that outer edge.
 */
export const STICK_OUTSET_PX = 4;

type Rect = { left: number; right: number; top: number; bottom: number };

/**
 * The stick's bottom offset in px from the canvas's bottom edge: STICK_EDGE_PX, or STICK_ROW_GAP_PX over the highest of
 * the row's items that reach under the stick's columns (from `stickLeft` to `stickRight`, with the gap either side),
 * kept from the stick's outer edge (STICK_OUTSET_PX past its pad).
 * Every rect is in the same screen px; `canvasBottom` is the canvas's bottom edge.
 */
export function stickBottom(m: {
  canvasBottom: number;
  stickLeft: number;
  stickRight: number;
  items: readonly Rect[];
}): number {
  let top = Infinity;
  for (const r of m.items) {
    if (r.right - r.left <= 0 || r.bottom - r.top <= 0) continue;
    const reach = STICK_ROW_GAP_PX + STICK_OUTSET_PX;
    if (r.left >= m.stickRight + reach || r.right <= m.stickLeft - reach) continue;
    top = Math.min(top, r.top);
  }
  if (top === Infinity) return STICK_EDGE_PX;
  return Math.max(
    STICK_EDGE_PX,
    Math.round(m.canvasBottom - top + STICK_ROW_GAP_PX + STICK_OUTSET_PX),
  );
}

/**
 * Whether the stick shows: on a coarse pointer (a phone or a tablet, whatever its width) while the avatar palette is
 * up, so never with a mouse, in an embed, over Start a Space or while editing.
 */
export function walkStickShown(m: { coarse: boolean; avatarStripShown: boolean }): boolean {
  return m.coarse && m.avatarStripShown;
}
