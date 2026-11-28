// A Whiteboard's entry in the room's collaboration ledger (collab-ledger.ts; docs/specs/009-elements/whiteboard.md "How
// a change travels"; blueprint "Behaviour and state"): every mark drawn and every erase by id, and the latest clear,
// so a save snapshotted before somebody's stroke arrived never loses it, and the room writes a Participant's strokes
// into the stored board. Replayed in the room's order through applyElementDelta, so a mark that did not fit, or an
// erase naming another signer, lands as it did live: not at all.
//
// Pure. Kept apart from collab-ledger.ts, which calls in here for the `board` entry.

import type { Element } from './index';
import { applyElementDelta, type ElementDelta } from './element-deltas';
import {
  BOARD_MARKS_MAX,
  isWhiteboardMark,
  markFields,
  type WhiteboardMark,
} from './whiteboard-marks';

export type BoardLedger = {
  marks: Record<string, { mark: WhiteboardMark; seq: number }>;
  erases: Record<string, { by: string; seq: number }>;
  cleared?: number;
};

/** Room for a board's marks to turn over once before the oldest events give way (one stored value per board). */
export const BOARD_EVENTS_MAX = BOARD_MARKS_MAX * 2;
const ID_MAX = 200;

const isStr = (v: unknown): v is string =>
  typeof v === 'string' && v.length > 0 && v.length <= ID_MAX;

// The entry with room for `adding` more events: the oldest (lowest seq) go first.
function withRoom(board: BoardLedger, adding: number): BoardLedger {
  const events = Object.keys(board.marks).length + Object.keys(board.erases).length;
  if (events + adding <= BOARD_EVENTS_MAX) return board;
  const bySeq = [
    ...Object.entries(board.marks).map(([id, e]) => ({ id, mark: true, seq: e.seq })),
    ...Object.entries(board.erases).map(([id, e]) => ({ id, mark: false, seq: e.seq })),
  ].sort((a, b) => a.seq - b.seq);
  const marks = { ...board.marks };
  const erases = { ...board.erases };
  for (const e of bySeq.slice(0, events + adding - BOARD_EVENTS_MAX)) {
    if (e.mark) delete marks[e.id];
    else delete erases[e.id];
  }
  return { ...board, marks, erases };
}

/** One `board-*` delta into the board entry; null when it is malformed (the caller leaves storage alone). */
export function recordBoard(
  prev: BoardLedger | undefined,
  d: Record<string, unknown>,
  seq: number,
): BoardLedger | null {
  // A clear drops every event before it and keeps its seq.
  if (d.kind === 'board-clear') return { marks: {}, erases: {}, cleared: seq };
  const board: BoardLedger = prev ?? { marks: {}, erases: {} };
  if (d.kind === 'board-mark') {
    if (!isWhiteboardMark(d.mark)) return null;
    const id = d.mark.id;
    if (id in board.marks || id in board.erases) return null;
    const room = withRoom(board, 1);
    return { ...room, marks: { ...room.marks, [id]: { mark: markFields(d.mark), seq } } };
  }
  if (d.kind !== 'board-erase' || !Array.isArray(d.marks)) return null;
  const named = (d.marks as unknown[]).filter(
    (m): m is { id: string; by: string } =>
      !!m &&
      typeof m === 'object' &&
      isStr((m as { id?: unknown }).id) &&
      isStr((m as { by?: unknown }).by),
  );
  if (named.length === 0) return null;
  // An erase of a mark the entry holds, by its signer, takes its place: replaying the mark then the erase lands the
  // same as the erase alone, and the erase still stops a replayed mark of that id.
  const marks = { ...board.marks };
  for (const m of named) if (marks[m.id]?.mark.by === m.by) delete marks[m.id];
  const room = withRoom({ ...board, marks }, named.length);
  const erases = { ...room.erases };
  for (const m of named) erases[m.id] = { by: m.by, seq };
  return { ...room, erases };
}

/** The board events a saver had not seen (seq past `since`), replayed in the room's order. */
export function applyBoardEvents<E extends Element>(
  el: E,
  board: BoardLedger | undefined,
  since: number,
): E {
  if (!board) return el;
  const events: { seq: number; delta: ElementDelta }[] = [];
  if (board.cleared !== undefined && board.cleared > since)
    events.push({ seq: board.cleared, delta: { kind: 'board-clear' } });
  for (const { mark, seq } of Object.values(board.marks)) {
    if (seq > since) events.push({ seq, delta: { kind: 'board-mark', mark } });
  }
  for (const [id, { by, seq }] of Object.entries(board.erases)) {
    if (seq > since) events.push({ seq, delta: { kind: 'board-erase', marks: [{ id, by }] } });
  }
  events.sort((a, b) => a.seq - b.seq);
  return events.reduce<E>((acc, e) => applyElementDelta(acc, e.delta) as E, el);
}
