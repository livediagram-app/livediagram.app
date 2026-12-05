// A uniform grid over the canvas for "does anything here touch this rectangle?" questions the layout's last passes ask
// once per label spot. Scanning every line or box for every spot made those passes quadratic in the drawing's size;
// the grid hands back only the items whose bounds share a cell with the question's, so each question costs what is
// near it. It only filters: the caller still runs its own exact test on each item, so answers are unchanged.

/** Items keyed by the cells their bounds (inclusive) cover. */
export class RectGrid<T> {
  private readonly cells = new Map<number, number[]>();
  // Items too large (or not finite) to file by cell: every question looks at them.
  private readonly everywhere: number[] = [];
  private readonly items: T[] = [];
  private readonly seen: number[] = [];
  private stamp = 0;

  private readonly cell: number;

  constructor(cell = RECT_GRID_CELL) {
    this.cell = cell;
  }

  /** Adds an item covering the box from (x0, y0) to (x1, y1), in either order. */
  add(item: T, x0: number, y0: number, x1: number, y1: number): void {
    const index = this.items.length;
    this.items.push(item);
    this.seen.push(0);
    const span = this.span(x0, y0, x1, y1);
    if (!span) {
      this.everywhere.push(index);
      return;
    }
    for (let cx = span[0]; cx <= span[1]; cx += 1)
      for (let cy = span[2]; cy <= span[3]; cy += 1) {
        const key = cellKey(cx, cy);
        const list = this.cells.get(key);
        if (list) list.push(index);
        else this.cells.set(key, [index]);
      }
  }

  /** Whether `test` holds for any item whose bounds share a cell with the box (x0, y0)-(x1, y1); each item once. */
  some(x0: number, y0: number, x1: number, y1: number, test: (item: T) => boolean): boolean {
    this.stamp += 1;
    const stamp = this.stamp;
    const visit = (index: number) => {
      if (this.seen[index] === stamp) return false;
      this.seen[index] = stamp;
      return test(this.items[index]!);
    };
    for (const index of this.everywhere) if (visit(index)) return true;
    const span = this.span(x0, y0, x1, y1);
    // A question too large to ask by cell asks every item.
    if (!span) return this.items.some((_, index) => visit(index));
    for (let cx = span[0]; cx <= span[1]; cx += 1)
      for (let cy = span[2]; cy <= span[3]; cy += 1) {
        const list = this.cells.get(cellKey(cx, cy));
        if (list) for (const index of list) if (visit(index)) return true;
      }
    return false;
  }

  // The cells a box covers, or null when its bounds are not finite or cover more than MAX_CELLS.
  private span(x0: number, y0: number, x1: number, y1: number) {
    const cx0 = Math.floor(Math.min(x0, x1) / this.cell);
    const cx1 = Math.floor(Math.max(x0, x1) / this.cell);
    const cy0 = Math.floor(Math.min(y0, y1) / this.cell);
    const cy1 = Math.floor(Math.max(y0, y1) / this.cell);
    if (![cx0, cx1, cy0, cy1].every(Number.isFinite)) return null;
    if ((cx1 - cx0 + 1) * (cy1 - cy0 + 1) > MAX_CELLS) return null;
    return [cx0, cx1, cy0, cy1] as const;
  }
}

// 128 px: about a box's width, so a label plate's question reads a handful of cells.
export const RECT_GRID_CELL = 128;
// Past this many cells an item is looked at by every question instead (a line across a huge canvas).
const MAX_CELLS = 4096;

// A cell's key: its column and row packed into one number. MAX_CELLS keeps a filed box's cells near each other, and
// canvases stay well within ±2^20 cells.
const cellKey = (cx: number, cy: number) => (cx + 1_048_576) * 2_097_152 + (cy + 1_048_576);
