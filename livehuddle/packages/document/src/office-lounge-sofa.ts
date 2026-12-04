// The Lounge Sofa (docs/specs/009-elements/chair.md "Lounge Sofa"): Home's comfier three-seater, plush beside the
// office's Sofa. A tall soft back of three plump cushions, thick rounded arms, three deep seat cushions, a mustard and
// a cream scatter cushion in its corners, on short tapered wooden legs. Drawn in the furniture's vocabulary
// (seating.ts), upright from the room's camera, which both renderers paint (FurnitureView and svg-render-faces). The
// fabric has no fill of its own, so it takes the piece's colour (a terracotta unstyled, piece-material.ts); the scatter
// cushions and legs keep theirs. Its seats are @livehuddle/avatar's (piece-seats.ts), so a seat and its cushion share
// one grid. Pure: no React, no DOM.

import type { FurnitureDrawing } from './seating';
import { ellipse, path, rect } from './furniture-parts';
import {
  LOUNGE_SOFA_SEATS,
  LOUNGE_SOFA_SEATS_BACK,
  LOUNGE_SOFA_SEATS_SIDE,
} from '@livehuddle/avatar/seats';

/** The Lounge Sofa's own colours: what keeps its colour whatever the fabric's. */
export const LOUNGE_SOFA_TONES = {
  leg: '#7c4f2c',
  mustard: '#e0a943',
  cream: '#f1e6d2',
} as const;

const T = LOUNGE_SOFA_TONES;

// A short tapered leg, its top `w` wide at (x, y), narrowing over `h`.
const leg = (x: number, y: number, w: number, h: number) =>
  path('panel', `M${x} ${y}h${w}l-1.5 ${h}h${-(w - 3)}Z`, T.leg);

// Facing you: the soft back and its three cushions, the scatter cushions in its corners, the thick arms, the three
// deep seat cushions and their front, on its legs.
const LOUNGE_SOFA_VIEW: FurnitureDrawing = {
  width: LOUNGE_SOFA_SEATS.width,
  height: LOUNGE_SOFA_SEATS.height,
  parts: [
    ellipse('shadow', 92, 84, 88, 4),
    leg(10, 74, 7, 9),
    leg(167, 74, 7, 9),
    rect('panel', 12, 3, 160, 42, 18),
    rect('panel', 24, 9, 44, 36, 13),
    rect('panel', 70, 9, 44, 36, 13),
    rect('panel', 116, 9, 44, 36, 13),
    path('panel', 'M27 30C26 23 31 19 38 21L48 24C54 26 55 33 52 40L50 46L29 46Z', T.mustard),
    path(
      'panel',
      'M157 30C158 23 153 19 146 21L136 24C130 26 129 33 132 40L134 46L155 46Z',
      T.cream,
    ),
    rect('panel', 0, 24, 27, 52, 13),
    rect('panel', 157, 24, 27, 52, 13),
    rect('panel', 23, 42, 46, 22, 9),
    rect('panel', 69, 42, 46, 22, 9),
    rect('panel', 115, 42, 46, 22, 9),
    rect('face', 22, 60, 140, 15, 7),
    rect('face', 0, 66, 27, 10, 5),
    rect('face', 157, 66, 27, 10, 5),
    path(
      'glint',
      'M30 45.5h32M76 45.5h32M122 45.5h32M30 12h30M76 12h32M122 12h30M5 28h16M163 28h16',
    ),
  ],
  seats: LOUNGE_SOFA_SEATS.seats.map(({ u, v }) => ({ u, v })),
};

// Its back to you: the seat cushions beyond, the arms either end, and the broad padded back nearest you, its three
// cushions' seams showing through.
const LOUNGE_SOFA_BACK: FurnitureDrawing = {
  ...LOUNGE_SOFA_SEATS_BACK,
  parts: [
    ellipse('shadow', 92, 84, 88, 4),
    leg(10, 74, 7, 9),
    leg(167, 74, 7, 9),
    rect('panel', 23, 16, 46, 22, 9),
    rect('panel', 69, 16, 46, 22, 9),
    rect('panel', 115, 16, 46, 22, 9),
    rect('panel', 0, 10, 27, 54, 13),
    rect('panel', 157, 10, 27, 54, 13),
    rect('face', 12, 32, 160, 44, 18),
    path('rail', 'M68 38v32M116 38v32M22 40h140'),
    path('glint', 'M26 35.5h132M5 14h16M163 14h16'),
  ],
};

// Facing left: tall, its three seat cushions one above another, the back a thick bar down its right with the scatter
// cushions against it, an arm across each end, and its legs under the near end.
const LOUNGE_SOFA_SIDE: FurnitureDrawing = {
  ...LOUNGE_SOFA_SEATS_SIDE,
  parts: [
    ellipse('shadow', 44, 180, 40, 3.5),
    leg(8, 174, 7, 7),
    leg(64, 174, 7, 7),
    rect('panel', 54, 8, 30, 160, 15),
    rect('panel', 12, 23, 46, 46, 10),
    rect('panel', 12, 69, 46, 46, 10),
    rect('panel', 12, 115, 46, 46, 10),
    rect('panel', 42, 30, 15, 28, 7, T.mustard),
    rect('panel', 42, 126, 15, 28, 7, T.cream),
    rect('panel', 4, 2, 80, 26, 13),
    rect('panel', 4, 150, 80, 24, 12),
    rect('face', 4, 166, 80, 9, 4.5),
    path('glint', 'M16 27h36M16 73h36M16 119h36M8 6h72'),
  ],
};

/** The grid pieces this module draws, for OFFICE_ART. */
export const OFFICE_LOUNGE_SOFA_ART = {
  'lounge-sofa': { front: LOUNGE_SOFA_VIEW, back: LOUNGE_SOFA_BACK, side: LOUNGE_SOFA_SIDE },
} as const;
