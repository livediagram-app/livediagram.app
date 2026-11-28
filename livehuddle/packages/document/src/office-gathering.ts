// The gathering pieces' drawings (docs/specs/009-elements/gathering-pieces.md): the Chess Table, the Balloons, the
// Karaoke Mic and the Team Garden in the furniture's vocabulary (seating.ts), upright from the room's camera, for the
// palette's tiles, an export and anywhere a flat face still shows. None of them turns, so one drawing serves every
// side. The seats are @livehuddle/avatar's (gathering-seats.ts); the 3D models are the editor's. Pure.

import type { FurnitureDrawing } from './seating';
import { allSides, ellipse, path, rect } from './furniture-parts';
import { CHESS_TABLE_SEATS, KARAOKE_MIC_SEATS } from '@livehuddle/avatar/seats';

// Fixed colours (DEFAULTS D250, D251): the table's woods and board, the balloons, the chrome, the soil and leaves.
export const GATHERING_TONES = {
  wood: '#b98352',
  woodDeep: '#7a4b2a',
  boardLight: '#e8d2a6',
  boardDark: '#8a5a33',
  stool: '#6a87ad',
  red: '#ef4444',
  yellow: '#facc15',
  blue: '#3b82f6',
  green: '#22c55e',
  pink: '#ec4899',
  ribbon: '#94a3b8',
  gift: '#a855f7',
  chrome: '#cbd5e1',
  chromeDeep: '#64748b',
  grille: '#334155',
  cable: '#dc2626',
  soil: '#5b3a24',
  leaf: '#4caf50',
  petal: '#f472b6',
} as const;

const T = GATHERING_TONES;

// The board's 8 by 8 inlay on the table top (64 x 40 px at its middle): alternate squares in the dark wood.
function boardSquares(): string {
  let d = '';
  for (let r = 0; r < 8; r++)
    for (let f = 0; f < 8; f++) if ((r + f) % 2 === 1) d += `M${44 + f * 8} ${34 + r * 5}h8v5h-8Z`;
  return d;
}

const CHESS_TABLE_VIEW: FurnitureDrawing = {
  width: CHESS_TABLE_SEATS.width,
  height: CHESS_TABLE_SEATS.height,
  parts: [
    ellipse('shadow', 76, 96, 60, 5),
    // A stool at each end.
    rect('panel', 4, 56, 24, 14, 5, T.stool),
    rect('line', 12, 70, 3, 22, 1),
    rect('panel', 124, 56, 24, 14, 5, T.stool),
    rect('line', 137, 70, 3, 22, 1),
    // The table: its top, its apron and its legs.
    rect('line', 42, 74, 4, 20, 1),
    rect('line', 106, 74, 4, 20, 1),
    rect('face', 36, 72, 80, 8, 2, T.woodDeep),
    rect('panel', 36, 28, 80, 46, 4, T.wood),
    rect('mark', 44, 34, 64, 40, 1, T.boardLight),
    path('mark', boardSquares(), T.boardDark),
  ],
  seats: CHESS_TABLE_SEATS.seats.map(({ u, v }) => ({ u, v })),
};

const BALLOONS_VIEW: FurnitureDrawing = {
  width: 56,
  height: 104,
  parts: [
    ellipse('shadow', 28, 101, 14, 3),
    path(
      'line',
      'M28 90C24 70 14 56 14 40M28 90C28 70 28 50 28 30M28 90C32 70 42 56 42 40M28 90C26 72 20 60 20 22M28 90C30 72 36 60 37 20',
    ),
    ellipse('panel', 14, 32, 9, 11, T.red),
    ellipse('panel', 42, 32, 9, 11, T.blue),
    ellipse('panel', 20, 14, 9, 11, T.yellow),
    ellipse('panel', 37, 13, 9, 11, T.green),
    ellipse('panel', 28, 24, 9, 11, T.pink),
    path('glint', 'M10 27C11 24 13 23 15 23M38 27C39 24 41 23 43 23M24 19C25 16 27 15 29 15'),
    rect('panel', 18, 88, 20, 14, 2, T.gift),
    path('rail', 'M28 88V102M18 94H38'),
  ],
  seats: [],
};

const KARAOKE_MIC_VIEW: FurnitureDrawing = {
  width: KARAOKE_MIC_SEATS.width,
  height: KARAOKE_MIC_SEATS.height,
  parts: [
    ellipse('shadow', 20, 85, 12, 3),
    ellipse('panel', 20, 83, 10, 3.5, T.chromeDeep),
    rect('panel', 18.5, 20, 3, 62, 1.5, T.chrome),
    path('rail', 'M20 20L26 12'),
    rect('panel', 23, 4, 8, 12, 4, T.grille),
    path('line', 'M22 80C30 80 34 74 30 66C26 58 32 50 26 40', T.cable),
  ],
  seats: KARAOKE_MIC_SEATS.seats.map(({ u, v }) => ({ u, v })),
};

const GARDEN_BED_VIEW: FurnitureDrawing = {
  width: 176,
  height: 80,
  parts: [
    ellipse('shadow', 88, 77, 84, 4),
    rect('face', 4, 50, 168, 26, 3, T.woodDeep),
    rect('panel', 4, 30, 168, 22, 3, T.wood),
    rect('mark', 12, 34, 152, 14, 2, T.soil),
    path('rail', 'M4 63H172'),
    // Six young plants along the bed.
    path(
      'panel',
      'M26 40C22 30 20 24 26 20C30 26 30 32 28 40ZM52 40C48 30 46 24 52 20C56 26 56 32 54 40ZM78 40C74 30 72 24 78 20C82 26 82 32 80 40ZM104 40C100 30 98 24 104 20C108 26 108 32 106 40ZM130 40C126 30 124 24 130 20C134 26 134 32 132 40ZM156 40C152 30 150 24 156 20C160 26 160 32 158 40Z',
      T.leaf,
    ),
    ellipse('mark', 26, 18, 3, 3, T.petal),
    ellipse('mark', 78, 18, 3, 3, T.petal),
    ellipse('mark', 130, 18, 3, 3, T.petal),
  ],
  seats: [],
};

/** The grid pieces this module draws, for OFFICE_ART. */
export const OFFICE_GATHERING_ART = {
  'chess-table': allSides(CHESS_TABLE_VIEW),
  balloons: allSides(BALLOONS_VIEW),
  'karaoke-mic': allSides(KARAOKE_MIC_VIEW),
  'garden-bed': allSides(GARDEN_BED_VIEW),
};
