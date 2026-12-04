// The team utility pieces' drawings (docs/specs/009-elements/team-pieces.md "Focus Light", "Plan Board"), in the
// furniture's vocabulary (seating.ts), upright from the room's camera like the rest of the office, which both
// renderers paint (the editor's views and svg-render-faces). The live parts (the light's colour, the plan's frame) are
// the editor's, laid over these at the spots named here; an export draws the art alone: the light off, the board's
// still of blank columns. Pure: no React, no DOM.

import type { FurnitureDrawing, FurniturePart } from './seating';
import { allSides, ellipse, path, rect } from './furniture-parts';

// Fixed colours: the light's walnut and brass and its frosted dome, off; the board's aluminium frame, white face and
// the still's greys. Outlines stay the theme's stroke.
export const TEAM_UTILITY_TONES = {
  walnut: '#6b4423',
  brass: '#c9a35c',
  brassDeep: '#8c6a2e',
  frost: '#dfe5ec',
  frame: '#c3c9d2',
  frameDeep: '#9aa2ae',
  face: '#fbfcfd',
  header: '#eef2f7',
  column: '#f0f3f7',
  card: '#dde3ea',
  tray: '#b0b7c1',
  markerBlue: '#3b82f6',
  markerRed: '#ef4444',
} as const;

/** The light's colours, lit: a calm red and a calm green (team-pieces.md "Focus Light" "Its look"). */
export const FOCUS_LIGHT_TONES = { red: '#e5484d', green: '#30a46c', off: '#dfe5ec' } as const;

const T = TEAM_UTILITY_TONES;

// --- Focus Light --------------------------------------------------------------------------------------------------

/** The dome on the light's 28 × 36 design box, where the live face lays its colour and halo. */
export const FOCUS_LIGHT_DOME = { cx: 14, cy: 14, rx: 8, ry: 8, top: 6, bottom: 19.6 } as const;
/** The dome's outline, the art's and the live face's alike. */
export const FOCUS_LIGHT_DOME_PATH = 'M6 19.6C6 11 9.6 6 14 6C18.4 6 22 11 22 19.6Z';

// A small status light: a round walnut base, a brass collar and stem, and a frosted glass dome, off; the live face
// tints the dome red or green and throws a halo round it.
const FOCUS_LIGHT_VIEW: FurnitureDrawing = {
  width: 28,
  height: 36,
  parts: [
    ellipse('shadow', 14, 33.6, 10, 2),
    path('panel', 'M4.5 34C4.5 30.4 8.6 28.6 14 28.6C19.4 28.6 23.5 30.4 23.5 34Z', T.walnut),
    path('glint', 'M7.6 31.4C9 30.4 11 29.9 13 29.8'),
    rect('panel', 12.4, 20, 3.2, 9.4, 1, T.brass),
    rect('panel', 8.6, 18.6, 10.8, 3.2, 1.5, T.brassDeep),
    path('panel', FOCUS_LIGHT_DOME_PATH, T.frost),
    path('glint', 'M9.4 16C9.4 12.2 10.8 9.6 12.8 8.6'),
  ],
  seats: [],
};

// --- Plan Board ---------------------------------------------------------------------------------------------------

/** The board's header strip (the liveplanner mark and Plan Board) and the area the plan's frame fills. */
export const PLAN_BOARD_HEADER = { x: 8, y: 8, w: 304, h: 24 } as const;
export const PLAN_BOARD_AREA = { x: 8, y: 34, w: 304, h: 146 } as const;
/** The still's columns: three of them, each with a few blank cards, the same for every plan. */
const COLUMNS = 3;
const CARDS = [3, 2, 4] as const;

function stillParts(): FurniturePart[] {
  const { x, y, w, h } = PLAN_BOARD_AREA;
  const gap = 8;
  const colW = (w - gap * (COLUMNS + 1)) / COLUMNS;
  const out: FurniturePart[] = [];
  for (let c = 0; c < COLUMNS; c += 1) {
    const cx = x + gap + c * (colW + gap);
    out.push(rect('mark', cx, y + 6, colW, h - 12, 4, T.column));
    // The column's heading bar, then its cards.
    out.push(rect('mark', cx + 6, y + 12, colW * 0.45, 5, 2.5, T.card));
    for (let k = 0; k < CARDS[c]!; k += 1)
      out.push(rect('mark', cx + 5, y + 24 + k * 26, colW - 10, 20, 3, T.card));
  }
  return out;
}

// An aluminium-framed whiteboard: a white face with its header strip, and a marker tray with two markers along its
// foot. The Plan Board's still draws blank columns on the face (team-pieces.md "Plan Board"); every other app board's
// still is the plain face (app-boards.md "The face"). The live face lays the file's frame, or the app's logo, over it.
function boardView(columns: boolean): FurnitureDrawing {
  return {
    width: 320,
    height: 200,
    parts: [
      rect('panel', 0, 0, 320, 188, 6, T.frame),
      rect('panel', 6, 6, 308, 176, 3, T.face),
      rect(
        'mark',
        PLAN_BOARD_HEADER.x,
        PLAN_BOARD_HEADER.y,
        PLAN_BOARD_HEADER.w,
        PLAN_BOARD_HEADER.h,
        2,
        T.header,
      ),
      ...(columns ? stillParts() : []),
      rect('panel', 36, 186, 248, 9, 3, T.tray),
      rect('mark', 60, 183, 26, 5, 2, T.markerBlue),
      rect('mark', 92, 183, 26, 5, 2, T.markerRed),
      path('glint', 'M14 12L40 12'),
    ],
    seats: [],
  };
}

const PLAN_BOARD_VIEW = boardView(true);
const APP_BOARD_VIEW = boardView(false);

export const OFFICE_TEAM_UTILITY_ART = {
  'focus-light': allSides(FOCUS_LIGHT_VIEW),
  'diagram-board': allSides(APP_BOARD_VIEW),
  'plan-board': allSides(PLAN_BOARD_VIEW),
  'docs-board': allSides(APP_BOARD_VIEW),
  'design-board': allSides(APP_BOARD_VIEW),
  'knowledge-board': allSides(APP_BOARD_VIEW),
} as const;
