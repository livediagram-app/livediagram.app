// The Whiteboards' drawings (docs/specs/009-elements/whiteboard.md "The face"; blueprint DEFAULTS D273): the wall
// board, a white panel in a slim aluminium frame over a marker tray, and the easel, the same board on an oak A-frame.
// Each marks its writing area on its grid (WHITEBOARD_AREA), where the live face (the editor) and the SVG export lay
// the marks, mapped from the board's own 640 x 400 units. Pure: no React, no DOM.

import type { FurnitureDrawing } from './seating';
import { allSides, ellipse, path, rect } from './furniture-parts';
import type { WhiteboardKind } from './whiteboard-kinds';
import {
  BOARD_H,
  BOARD_W,
  decodeStroke,
  HIGHLIGHTER_OPACITY,
  LABEL_SIZE,
  strokeWidth,
  WHITEBOARD_INK_HEX,
  type WhiteboardMark,
  type WhiteboardStroke,
} from './whiteboard-marks';
import { catmullRomToBezierPath } from '@liveworkspace/model-core/polyline';

export const WHITEBOARD_TONES = {
  surface: '#fbfdff',
  frame: '#cbd5e1',
  frameDeep: '#94a3b8',
  tray: '#94a3b8',
  oak: '#a1703f',
  oakDeep: '#7c5230',
  marker: ['#1f2937', '#dc2626', '#2563eb'],
} as const;
const T = WHITEBOARD_TONES;

/** Where each kind's writing area lies on its grid: 16:10, the board's own units scaled into it. */
export const WHITEBOARD_AREA: Readonly<
  Record<WhiteboardKind, { x: number; y: number; w: number; h: number }>
> = {
  whiteboard: { x: 8, y: 6, w: 184, h: 115 },
  'whiteboard-easel': { x: 10, y: 8, w: 108, h: 67.5 },
};

const markerTray = (x: number, y: number, w: number) => [
  rect('panel', x, y, w, 6, 2, T.tray),
  rect('mark', x + 12, y - 1.5, 16, 3, 1.5, T.marker[0]),
  rect('mark', x + 32, y - 1.5, 16, 3, 1.5, T.marker[1]),
  rect('mark', x + 52, y - 1.5, 16, 3, 1.5, T.marker[2]),
];

const WALL_AREA = WHITEBOARD_AREA.whiteboard;
const WHITEBOARD_VIEW: FurnitureDrawing = {
  width: 200,
  height: 132,
  parts: [
    rect('panel', 0, 0, 200, 127, 4, T.frame),
    rect('face', WALL_AREA.x, WALL_AREA.y, WALL_AREA.w, WALL_AREA.h, 1.5, T.surface),
    path('glint', 'M14 12h36'),
    ...markerTray(20, 125, 160),
  ],
  seats: [],
};

const EASEL_AREA = WHITEBOARD_AREA['whiteboard-easel'];
const EASEL_VIEW: FurnitureDrawing = {
  width: 128,
  height: 156,
  parts: [
    ellipse('shadow', 64, 152, 54, 3.5),
    // The A-frame's two front legs and its back leg behind the board.
    path('panel', 'M60 70L64 70L66 150L58 150Z', T.oakDeep),
    path('panel', 'M24 70L32 70L14 152L6 152Z', T.oak),
    path('panel', 'M96 70L104 70L122 152L114 152Z', T.oak),
    rect('panel', 4, 2, 120, 79, 3, T.frame),
    rect('face', EASEL_AREA.x, EASEL_AREA.y, EASEL_AREA.w, EASEL_AREA.h, 1.5, T.surface),
    path('glint', 'M16 14h22'),
    ...markerTray(14, 82, 100),
  ],
  seats: [],
};

/** The grid pieces this module draws, for OFFICE_ART. Neither turns (whiteboard.md). */
export const OFFICE_WHITEBOARD_ART = {
  whiteboard: allSides(WHITEBOARD_VIEW),
  'whiteboard-easel': allSides(EASEL_VIEW),
} as const;

const r1 = (n: number) => Math.round(n * 10) / 10;

/** A turn whose cosine is under this (past 60 degrees) is a corner the curve breaks at, not a bend it rounds. */
export const STROKE_CORNER_COS = 0.5;

/** The indices of a stroke's corners, its first and last points among them, in order. */
export function strokeCorners(pts: readonly { x: number; y: number }[]): number[] {
  const out = [0];
  for (let i = 1; i < pts.length - 1; i++) {
    const a = pts[i - 1]!;
    const b = pts[i]!;
    const c = pts[i + 1]!;
    const ux = b.x - a.x;
    const uy = b.y - a.y;
    const vx = c.x - b.x;
    const vy = c.y - b.y;
    const len = Math.hypot(ux, uy) * Math.hypot(vx, vy);
    if (len > 0 && (ux * vx + uy * vy) / len < STROKE_CORNER_COS) out.push(i);
  }
  if (pts.length > 1) out.push(pts.length - 1);
  return out;
}

/**
 * A stroke's SVG path in board units: a smooth curve through each run of its points between corners, so a drawn box
 * keeps its corners (whiteboard.md "Strokes and their limits"); a dot is a zero-length line. One path, one subpath.
 */
export function strokePathD(m: WhiteboardStroke): string {
  const pts = decodeStroke(m.p);
  if (pts.length === 1) return `M ${pts[0]!.x} ${pts[0]!.y} l 0.01 0`;
  const corners = strokeCorners(pts);
  let d = '';
  for (let k = 0; k + 1 < corners.length; k++) {
    const run = catmullRomToBezierPath(pts.slice(corners[k], corners[k + 1]! + 1), false, r1);
    // Each run after the first carries on from the corner, without its own move.
    d += k === 0 ? run : ` ${run.slice(run.indexOf('C'))}`;
  }
  return d;
}

const xmlEscape = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * The marks as SVG in board units (0..BOARD_W, 0..BOARD_H): highlighters first, under the pens and labels, as the
 * editor and the 3D texture draw them.
 */
export function whiteboardMarksSvg(marks: readonly WhiteboardMark[] | undefined): string {
  if (!marks || marks.length === 0) return '';
  const under: string[] = [];
  const over: string[] = [];
  for (const m of marks) {
    const ink = WHITEBOARD_INK_HEX[m.ink];
    if (m.tool === 'text') {
      over.push(
        `<text x="${m.x}" y="${m.y}" font-size="${LABEL_SIZE}" font-weight="600" font-family="system-ui, sans-serif" fill="${ink}">${xmlEscape(m.text)}</text>`,
      );
      continue;
    }
    const line = `<path d="${strokePathD(m)}" fill="none" stroke="${ink}" stroke-width="${strokeWidth(m)}" stroke-linecap="round" stroke-linejoin="round"${m.tool === 'highlighter' ? ` stroke-opacity="${HIGHLIGHTER_OPACITY}"` : ''}/>`;
    (m.tool === 'highlighter' ? under : over).push(line);
  }
  return under.join('') + over.join('');
}

/** The marks laid into a kind's writing area on its grid, as one `<svg>` the export nests in the piece's art. */
export function whiteboardAreaSvg(
  kind: WhiteboardKind,
  marks: readonly WhiteboardMark[] | undefined,
): string {
  const inner = whiteboardMarksSvg(marks);
  if (!inner) return '';
  const a = WHITEBOARD_AREA[kind];
  return `<svg x="${a.x}" y="${a.y}" width="${a.w}" height="${a.h}" viewBox="0 0 ${BOARD_W} ${BOARD_H}" overflow="hidden">${inner}</svg>`;
}
