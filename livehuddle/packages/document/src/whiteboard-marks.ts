// A Whiteboard's marks (docs/specs/009-elements/whiteboard.md "Strokes and their limits"; blueprint "Domain and
// naming"): the strokes and labels on a `whiteboard` or `whiteboard-easel`, in the board's own 640 x 400 grid, each
// stroke a compact path of whole units (the first point absolute, the rest as steps). Bounded and checked here, so
// the deltas (element-deltas.ts), the save's validation and the ledger hold one rule. Pure: no React, no DOM.
//
// A LEAF module apart from the shared polyline and stroke-fit helpers: element-deltas.ts imports it.

import { simplifyPolyline } from '@liveworkspace/model-core/polyline';
import { fitStrokeToLimit } from '@liveworkspace/element-model/stroke-fit';
import { isWhiteboardShape } from './whiteboard-kinds';

/** The writing area's grid: every mark is in these units, whatever the board's size on the canvas. */
export const BOARD_W = 640;
export const BOARD_H = 400;

/** The most points one stroke keeps; a longer one is simplified harder, never refused. */
export const MARK_POINTS_MAX = 240;
/** The most marks one board holds. */
export const BOARD_MARKS_MAX = 400;
/** The most stroke points one board holds, all its strokes together: about 50 KB stored. */
export const BOARD_POINTS_MAX = 8000;
/** A label's longest text. */
export const LABEL_TEXT_MAX = 60;
/** How far (board units) a simplified stroke may stray from what was drawn: under a fine pen's width. */
export const SIMPLIFY_TOLERANCE = 0.8;
/** The most marks one erase names. */
export const ERASE_BATCH_MAX = 50;

const ID_MAX = 40;
const SIGNER_MAX = 64;

export const WHITEBOARD_INKS = ['black', 'red', 'blue', 'green', 'orange', 'purple'] as const;
export type WhiteboardInk = (typeof WHITEBOARD_INKS)[number];
export const DEFAULT_INK: WhiteboardInk = 'black';
/** Each ink's colour (blueprint DEFAULTS D270). */
export const WHITEBOARD_INK_HEX: Readonly<Record<WhiteboardInk, string>> = {
  black: '#1f2937',
  red: '#dc2626',
  blue: '#2563eb',
  green: '#16a34a',
  orange: '#ea580c',
  purple: '#7c3aed',
};
export const WHITEBOARD_INK_LABELS: Readonly<Record<WhiteboardInk, string>> = {
  black: 'Black',
  red: 'Red',
  blue: 'Blue',
  green: 'Green',
  orange: 'Orange',
  purple: 'Purple',
};

/** Fine, Medium and Bold, in board units (D271). */
export const PEN_WIDTHS = [2, 4, 8] as const;
export type PenSize = 0 | 1 | 2;
export const DEFAULT_PEN_SIZE: PenSize = 1;
/** The highlighter's width and opacity (D271): broad and see-through, drawn under the pens. */
export const HIGHLIGHTER_WIDTH = 18;
export const HIGHLIGHTER_OPACITY = 0.35;
/** A label's type size, in board units. */
export const LABEL_SIZE = 22;

export type WhiteboardStroke = {
  id: string;
  /** The drawer's signing key: who may erase it besides an Editor. */
  by: string;
  tool: 'pen' | 'highlighter';
  ink: WhiteboardInk;
  size: PenSize;
  /** `[x0, y0, dx1, dy1, ...]`, whole board units. */
  p: number[];
};

export type WhiteboardLabel = {
  id: string;
  by: string;
  tool: 'text';
  ink: WhiteboardInk;
  /** Where the label's first line starts (its baseline's left end), whole board units. */
  x: number;
  y: number;
  text: string;
};

export type WhiteboardMark = WhiteboardStroke | WhiteboardLabel;

/** The two kinds that hold marks (whiteboard-kinds.ts). */
export const isWhiteboardKind = isWhiteboardShape;

type Point = { x: number; y: number };

const isId = (v: unknown, max: number): v is string =>
  typeof v === 'string' && v.length > 0 && v.length <= max;
const isWhole = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v);
const onBoard = (x: unknown, y: unknown) =>
  isWhole(x) && isWhole(y) && x >= 0 && x <= BOARD_W && y >= 0 && y <= BOARD_H;
const isInk = (v: unknown): v is WhiteboardInk =>
  typeof v === 'string' && (WHITEBOARD_INKS as readonly string[]).includes(v);

function isPath(p: unknown): p is number[] {
  if (!Array.isArray(p) || p.length < 2 || p.length % 2 !== 0 || p.length > MARK_POINTS_MAX * 2)
    return false;
  if (!onBoard(p[0], p[1])) return false;
  for (let i = 2; i < p.length; i++) {
    const v: unknown = p[i];
    if (!isWhole(v) || Math.abs(v) > BOARD_W) return false;
  }
  return true;
}

/** Whether a value is one mark as the board stores it. */
export function isWhiteboardMark(v: unknown): v is WhiteboardMark {
  if (!v || typeof v !== 'object') return false;
  const m = v as Record<string, unknown>;
  if (!isId(m.id, ID_MAX) || !isId(m.by, SIGNER_MAX) || !isInk(m.ink)) return false;
  if (m.tool === 'text') {
    return (
      typeof m.text === 'string' &&
      m.text.trim().length > 0 &&
      m.text.length <= LABEL_TEXT_MAX &&
      onBoard(m.x, m.y)
    );
  }
  if (m.tool !== 'pen' && m.tool !== 'highlighter') return false;
  return (m.size === 0 || m.size === 1 || m.size === 2) && isPath(m.p);
}

/** A board's marks as stored: an array of at most BOARD_MARKS_MAX marks, within the point cap. */
export function isWhiteboardMarks(v: unknown): v is WhiteboardMark[] {
  if (!Array.isArray(v) || v.length > BOARD_MARKS_MAX) return false;
  let points = 0;
  for (const m of v) {
    if (!isWhiteboardMark(m)) return false;
    points += markPoints(m);
  }
  return points <= BOARD_POINTS_MAX;
}

/** A mark's own fields alone: a delta padded with anything else stores only these. */
export function markFields(m: WhiteboardMark): WhiteboardMark {
  if (m.tool === 'text') {
    const { id, by, tool, ink, x, y, text } = m;
    return { id, by, tool, ink, x, y, text };
  }
  const { id, by, tool, ink, size, p } = m;
  return { id, by, tool, ink, size, p: [...p] };
}

/** How many stroke points a mark holds (a label, none). */
export function markPoints(m: WhiteboardMark): number {
  return m.tool === 'text' ? 0 : m.p.length / 2;
}

/** Whether `mark` fits on a board holding `marks`: under both caps, its id not already there. */
export function boardTakes(marks: readonly WhiteboardMark[], mark: WhiteboardMark): boolean {
  if (marks.length >= BOARD_MARKS_MAX) return false;
  let points = markPoints(mark);
  for (const m of marks) {
    if (m.id === mark.id) return false;
    points += markPoints(m);
  }
  return points <= BOARD_POINTS_MAX;
}

/** Whether the board is full: no room for even one more short stroke. */
export function boardFull(marks: readonly WhiteboardMark[] | undefined): boolean {
  if (!marks) return false;
  if (marks.length >= BOARD_MARKS_MAX) return true;
  let points = 0;
  for (const m of marks) points += markPoints(m);
  return points >= BOARD_POINTS_MAX;
}

const clampX = (x: number) => Math.min(BOARD_W, Math.max(0, Math.round(x)));
const clampY = (y: number) => Math.min(BOARD_H, Math.max(0, Math.round(y)));

/** Points (board units) as a path: rounded to whole units inside the board, repeats dropped, steps after the first. */
export function encodeStroke(points: readonly Point[]): number[] {
  const out: number[] = [];
  let px = 0;
  let py = 0;
  for (const pt of points) {
    if (!Number.isFinite(pt.x) || !Number.isFinite(pt.y)) continue;
    const x = clampX(pt.x);
    const y = clampY(pt.y);
    if (out.length === 0) out.push(x, y);
    else if (x === px && y === py) continue;
    else out.push(x - px, y - py);
    px = x;
    py = y;
  }
  return out;
}

/** A path back as points, in board units. */
export function decodeStroke(p: readonly number[]): Point[] {
  const out: Point[] = [];
  let x = 0;
  let y = 0;
  for (let i = 0; i + 1 < p.length; i += 2) {
    x += p[i]!;
    y += p[i + 1]!;
    out.push({ x, y });
  }
  return out;
}

/**
 * What a drawn stroke stores: simplified (SIMPLIFY_TOLERANCE, then the shared fit down to MARK_POINTS_MAX, which
 * keeps the first and last points) and encoded. Empty for no points.
 */
export function fitBoardStroke(points: readonly Point[]): number[] {
  if (points.length === 0) return [];
  const simple = simplifyPolyline(points.slice(), SIMPLIFY_TOLERANCE);
  return encodeStroke(fitStrokeToLimit(simple, undefined, MARK_POINTS_MAX).points);
}

/** A stroke's drawn width in board units. */
export function strokeWidth(m: WhiteboardStroke): number {
  return m.tool === 'highlighter' ? HIGHLIGHTER_WIDTH : PEN_WIDTHS[m.size];
}

// The squared distance from p to the segment a..b.
function segmentDistance2(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2));
  const ex = a.x + t * dx - p.x;
  const ey = a.y + t * dy - p.y;
  return ex * ex + ey * ey;
}

/** A label's box, roughly: its line's width from its length at LABEL_SIZE. */
export function labelBox(m: WhiteboardLabel): {
  x: number;
  y: number;
  width: number;
  height: number;
} {
  const width = Math.max(LABEL_SIZE, m.text.length * LABEL_SIZE * 0.55);
  return { x: m.x, y: m.y - LABEL_SIZE * 0.85, width, height: LABEL_SIZE };
}

/** The ids of the marks within `r` of a point (the eraser's reach, plus each stroke's half width), oldest first. */
export function marksNear(
  marks: readonly WhiteboardMark[] | undefined,
  at: Point,
  r: number,
): string[] {
  const hit: string[] = [];
  for (const m of marks ?? []) {
    if (m.tool === 'text') {
      const b = labelBox(m);
      if (
        at.x >= b.x - r &&
        at.x <= b.x + b.width + r &&
        at.y >= b.y - r &&
        at.y <= b.y + b.height + r
      )
        hit.push(m.id);
      continue;
    }
    const reach = r + strokeWidth(m) / 2;
    const reach2 = reach * reach;
    let x = m.p[0]!;
    let y = m.p[1]!;
    let near = (x - at.x) ** 2 + (y - at.y) ** 2 <= reach2;
    for (let i = 2; !near && i + 1 < m.p.length; i += 2) {
      const a = { x, y };
      x += m.p[i]!;
      y += m.p[i + 1]!;
      near = segmentDistance2(at, a, { x, y }) <= reach2;
    }
    if (near) hit.push(m.id);
  }
  return hit;
}
