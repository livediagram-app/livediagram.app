// A Whiteboard's live ink (docs/specs/009-elements/whiteboard.md "How a change travels"; blueprint "Interfaces and
// contracts"): where someone's pen is on a board and the points of the stroke they are drawing since their last one.
// A presence op: never stored, ordered or replayed; the finished stroke travels as a `board-mark` delta. The room
// relays it from an Editor or a Participant only, each receiver checks it again here.

const TAB_ID_MAX = 64;
const BOARD_ID_MAX = 64;
/** The board's own grid (the document's BOARD_W x BOARD_H, kept here as literals: this package reads no document). */
const BOARD_W = 640;
const BOARD_H = 400;
const INKS = ['black', 'red', 'blue', 'green', 'orange', 'purple'] as const;
const TOOLS = ['pen', 'highlighter', 'eraser', 'text'] as const;

/** A pen's ink goes at most this often (20 a second), as a game's input does. */
export const BOARD_INK_MS = 50;
/** The most numbers (x, y pairs) one op carries. */
export const BOARD_INK_POINTS_MAX = 48;

export type BoardInkOp = {
  kind: 'board-ink';
  tabId: string;
  boardId: string;
  /** The pen's place in board units; -1, -1 when it has left the board. */
  x: number;
  y: number;
  down: boolean;
  tool: (typeof TOOLS)[number];
  ink: (typeof INKS)[number];
  size: 0 | 1 | 2;
  /** The stroke's points since the last op, `[x, y, ...]` in board units, while `down`. */
  pts?: number[];
};

const isField = (v: unknown, max: number): v is string =>
  typeof v === 'string' && v.length > 0 && v.length <= max;
const inRange = (v: unknown, max: number): v is number =>
  typeof v === 'number' && Number.isFinite(v) && v >= -1 && v <= max;

/** A `board-ink` op as sent, or null; only its own fields come through. */
export function parseBoardInk(op: unknown): BoardInkOp | null {
  const o = op as Partial<Record<keyof BoardInkOp, unknown>> | null;
  if (!o || o.kind !== 'board-ink') return null;
  if (!isField(o.tabId, TAB_ID_MAX) || !isField(o.boardId, BOARD_ID_MAX)) return null;
  if (!inRange(o.x, BOARD_W) || !inRange(o.y, BOARD_H) || typeof o.down !== 'boolean') return null;
  if (
    !(TOOLS as readonly unknown[]).includes(o.tool) ||
    !(INKS as readonly unknown[]).includes(o.ink)
  )
    return null;
  if (o.size !== 0 && o.size !== 1 && o.size !== 2) return null;
  let pts: number[] | undefined;
  if (o.pts !== undefined) {
    const p = o.pts;
    if (!Array.isArray(p) || p.length % 2 !== 0 || p.length > BOARD_INK_POINTS_MAX) return null;
    for (let i = 0; i < p.length; i++)
      if (!inRange(p[i], i % 2 === 0 ? BOARD_W : BOARD_H)) return null;
    pts = p.slice() as number[];
  }
  return {
    kind: 'board-ink',
    tabId: o.tabId,
    boardId: o.boardId,
    x: o.x,
    y: o.y,
    down: o.down,
    tool: o.tool as BoardInkOp['tool'],
    ink: o.ink as BoardInkOp['ink'],
    size: o.size,
    ...(pts ? { pts } : {}),
  };
}
