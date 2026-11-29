'use client';

// A Whiteboard's live ink (docs/specs/009-elements/whiteboard.md "How a change travels"; blueprint "Behaviour and
// state"): the room connection hands every `board-ink` here, parsed, and an open drawing view listens for its board;
// the view's own pen goes out through `createInkSender`, at most every BOARD_INK_MS. Nothing is written to the
// document: the finished stroke travels as a `board-mark` delta.

import {
  BOARD_INK_MS,
  BOARD_INK_POINTS_MAX,
  parseBoardInk,
  type BoardInkOp,
} from '@livehuddle/api-schema';

type InkListener = (from: string, op: BoardInkOp) => void;

const listeners = new Set<InkListener>();

/** A peer's ink off the room: parsed, then handed to every open view; a malformed one reaches none. */
export function receiveBoardInk(from: string, raw: unknown): void {
  if (listeners.size === 0) return;
  const op = parseBoardInk(raw);
  if (!op) return;
  for (const listener of listeners) listener(from, op);
}

/** Listen for peers' ink; returns the way to stop. */
export function onBoardInk(listener: InkListener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** What the view's pen is now: its place, whether it is down, the tool and the ink. */
export type PenState = Omit<BoardInkOp, 'kind' | 'tabId' | 'boardId' | 'pts'>;

type Send = (op: Omit<BoardInkOp, 'tabId'>) => void;

/**
 * The view's ink sender: `move` records where the pen is and the stroke's new point, `flush` sends what is waiting.
 * Sends at most every BOARD_INK_MS while things change, the points since the last send (at most
 * BOARD_INK_POINTS_MAX numbers: a backlog past that sends the newest, the stroke itself lands whole as its mark). A
 * pen going up or leaving the board is sent at once.
 */
export function createInkSender(
  boardId: string,
  send: Send,
  now: () => number = () => performance.now(),
  schedule: (fn: () => void, ms: number) => unknown = (fn, ms) => setTimeout(fn, ms),
) {
  let pending: number[] = [];
  let pen: PenState | null = null;
  let lastSent = -Infinity;
  let timer: unknown = null;
  let dirty = false;

  const flush = () => {
    timer = null;
    if (!pen || !dirty) return;
    dirty = false;
    lastSent = now();
    const pts =
      pending.length > BOARD_INK_POINTS_MAX ? pending.slice(-BOARD_INK_POINTS_MAX) : pending;
    pending = [];
    send({ kind: 'board-ink', boardId, ...pen, ...(pen.down && pts.length > 0 ? { pts } : {}) });
  };

  return {
    move(next: PenState, point?: { x: number; y: number }) {
      const ended = pen?.down === true && !next.down;
      const left = next.x < 0 && (pen?.x ?? -1) >= 0;
      pen = next;
      dirty = true;
      if (point && next.down) pending.push(Math.round(point.x), Math.round(point.y));
      if (ended || left) {
        flush();
        return;
      }
      const wait = BOARD_INK_MS - (now() - lastSent);
      if (wait <= 0) flush();
      else if (timer === null) timer = schedule(flush, wait);
    },
    flush,
  };
}
