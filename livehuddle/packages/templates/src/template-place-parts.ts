// The placing helpers the Space builders share (docs/specs/012-collaboration/immersive-templates.md "The rules of the
// pass"), kept once here rather than in each builder: a wall piece of a sized type hung as `against` hangs its default
// one, Posters along a wall, the lights that line a walk (docs/specs/009-elements/outdoor-lights.md), each standing on
// the lawn or the sand beside a path and never on its stones (template-paths.test.ts), a tree of a species, and where
// a site's Avatar Pad lands.
//
// Pure: each call returns fresh OfficePieces.

import { PIECE_VARIANT_SIZES, SHAPE_DEFAULT_SIZE, type ShapeKind } from '@livehuddle/document';
import type { OfficePiece } from './template-office-parts';
import { against, standAt, type WallSide } from './template-3d-place';

type Room = { w: number; h: number };

/**
 * A wall piece of a sized type (a Poster's, a Screen's: docs/specs/009-elements/poster.md "Sizes") hung as `against`
 * hangs its default one: its middle `at` along the `side` wall, its back on the wall's face, its top where a back
 * wall's pieces hang. Without a `variant`, the default one. Only for pieces that do not turn (a Screen, a Poster, a
 * board): their box is their drawing, whichever wall they hang on.
 */
export function hangSized(
  kind: ShapeKind,
  side: WallSide,
  at: number,
  room: Room,
  variant?: string,
): OfficePiece {
  const p = against(kind, side, at, room, variant ? { variant } : {});
  if (!variant) return p;
  const d = SHAPE_DEFAULT_SIZE[kind];
  const v = PIECE_VARIANT_SIZES[kind]?.[variant] ?? d;
  // Along a level wall the box keeps its middle; on the far side of the room it keeps its back on the wall.
  const dx = side === 'e' ? d.width - v.width : side === 'w' ? 0 : (d.width - v.width) / 2;
  const dy = side === 's' ? d.height - v.height : side === 'n' ? 0 : (d.height - v.height) / 2;
  return { ...p, x: Math.round(p.x + dx), y: Math.round(p.y + dy) };
}

/** Posters of one type along a wall, each its middle at one of `ats`, empty frames for an Editor to fill (poster.md). */
export const postersOn = (
  side: WallSide,
  ats: readonly number[],
  room: Room,
  variant?: string,
): OfficePiece[] => ats.map((at) => hangSized('poster', side, at, room, variant));

/** One light either side of a point on a walk running down the canvas: at `x - gap` and `x + gap`, at `y`. */
export const pairAcross = (kind: ShapeKind, x: number, y: number, gap: number): OfficePiece[] => [
  standAt(kind, x - gap, y),
  standAt(kind, x + gap, y),
];

/** Lights at each of `xs` along a line `y` (a walk's edge across the canvas). */
export const lineAlong = (kind: ShapeKind, xs: readonly number[], y: number): OfficePiece[] =>
  xs.map((x) => standAt(kind, x, y));

/** Lights at each of `ys` down a line `x` (a walk's edge down the canvas). */
export const lineDown = (kind: ShapeKind, x: number, ys: readonly number[]): OfficePiece[] =>
  ys.map((y) => standAt(kind, x, y));

/** A tree of a species (docs/specs/009-elements/office.md "Tree species"), its model's middle on (x, y). */
export const treeOf = (variant: string, x: number, y: number): OfficePiece =>
  standAt('tree', x, y, 'n', { variant });

/**
 * The arrival's offset from the plan's centre for a point (x, y) on a site `width` x `height` (campusPlan centres the
 * site under the band where its heading stood, and leaves the margin below it).
 */
export const padAt = (width: number, height: number, x: number, y: number) => ({
  dx: x - width / 2,
  dy: 96 + y - (96 + height + 120) / 2,
});
