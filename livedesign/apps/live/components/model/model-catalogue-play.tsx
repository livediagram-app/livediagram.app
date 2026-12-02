'use client';

import type * as act from '@/lib/model-editor/model-actions';
import type { ModelTile } from './model-catalogue';
import { glyph, HOLE, piece } from './model-catalogue-tiles';

// Desk things and games (docs/specs/032-model/model-pages.md "The 3D tools").
const WALL = 2;

// A die's pips, each a dimple 3.2 mm across in one face, the faces opposite adding to seven.
const PIPS: Record<number, [number, number][]> = {
  1: [[0, 0]],
  2: [
    [-4, -4],
    [4, 4],
  ],
  3: [
    [-4, -4],
    [0, 0],
    [4, 4],
  ],
  4: [
    [-4, -4],
    [4, -4],
    [-4, 4],
    [4, 4],
  ],
  5: [
    [-4, -4],
    [4, -4],
    [0, 0],
    [-4, 4],
    [4, 4],
  ],
  6: [
    [-4, -4],
    [4, -4],
    [-4, 0],
    [4, 0],
    [-4, 4],
    [4, 4],
  ],
};
const pip = (x: number, y: number, z: number): act.Piece => ({
  shape: 'sphere',
  size: [3.2, 3.2, 3.2],
  offset: [x, y, z - 1.6],
  ...HOLE,
});
const dice = (): act.Piece[] => [
  { shape: 'box', size: [16, 16, 16], radius: 2.5 },
  ...PIPS[1]!.map(([u, v]) => pip(u, v, 16)),
  ...PIPS[6]!.map(([u, v]) => pip(u, v, 0)),
  ...PIPS[2]!.map(([u, v]) => pip(u, -8, 8 + v)),
  ...PIPS[5]!.map(([u, v]) => pip(u, 8, 8 + v)),
  ...PIPS[3]!.map(([u, v]) => pip(-8, u, 8 + v)),
  ...PIPS[4]!.map(([u, v]) => pip(8, u, 8 + v)),
];

export const DESK: ModelTile[] = [
  piece(
    'pen-cup',
    'Pen Cup',
    'A 70 mm round cup, 90 mm tall',
    glyph(<path d="M6 7h12l-1 13H7ZM9 7l1-4M14 7l2-3" />),
    [
      { shape: 'cylinder', size: [70, 70, 90] },
      { shape: 'cylinder', size: [66, 66, 90], offset: [0, 0, 3], ...HOLE },
    ],
  ),
  piece(
    'hex-pen-cup',
    'Hex Pen Cup',
    'A six-sided cup, 80 mm tall',
    glyph(<path d="M8 4h8l4 8-4 8H8l-4-8Z" />),
    [
      { shape: 'cylinder', sides: 6, size: [70, 70, 80] },
      { shape: 'cylinder', sides: 6, size: [66, 66, 80], offset: [0, 0, 3], ...HOLE },
    ],
  ),
  piece(
    'phone-stand',
    'Phone Stand',
    'Leans a phone back, a lip to hold it',
    glyph(<path d="M5 20h14M7 20 9 5h3l-2 15M17 20v-3" />),
    [
      { shape: 'box', size: [60, 70, 4], offset: [-15, 0, 0] },
      { shape: 'wedge', size: [45, 70, 80], offset: [-22.5, 0, 4] },
      { shape: 'box', size: [5, 70, 14], offset: [12.5, 0, 4] },
    ],
  ),
  piece(
    'card-holder',
    'Card Holder',
    'A block with a slot for business cards',
    glyph(
      <>
        <rect x="3" y="12" width="18" height="7" rx="1.5" />
        <path d="M6 12V6h12v6" />
      </>,
    ),
    [
      { shape: 'box', size: [96, 25, 20], radius: 3 },
      { shape: 'box', size: [92, 4, 18], offset: [0, 0, 5], ...HOLE },
    ],
  ),
  piece(
    'cable-organiser',
    'Cable Organiser',
    'Four channels that hold cables at a desk edge',
    glyph(
      <>
        <rect x="3" y="9" width="18" height="9" rx="2" />
        <path d="M6 9v3M10 9v3M14 9v3M18 9v3" />
      </>,
    ),
    [
      { shape: 'box', size: [64, 20, 14], radius: 3 },
      ...[-21, -7, 7, 21].flatMap((x): act.Piece[] => [
        { shape: 'cylinder', size: [7, 7, 22], turn: [90, 0, 0], offset: [x, 0, -3], ...HOLE },
        { shape: 'box', size: [4, 22, 8], offset: [x, 0, 8], ...HOLE },
      ]),
    ],
  ),
];

export const PLAY: ModelTile[] = [
  piece(
    'dice',
    'Dice',
    'A 16 mm die, its pips dimpled in',
    glyph(
      <>
        <rect x="4" y="4" width="16" height="16" rx="3" />
        <circle cx="9" cy="9" r="1" />
        <circle cx="12" cy="12" r="1" />
        <circle cx="15" cy="15" r="1" />
      </>,
    ),
    dice(),
  ),
  piece(
    'spinning-top',
    'Spinning Top',
    'Prints point up; spin it by the stem the other way',
    glyph(<path d="M12 21v-4M5 12h14l-7-9ZM12 17l-4-5M12 17l4-5" />),
    [
      { shape: 'cylinder', size: [8, 8, 15] },
      { shape: 'cylinder', size: [40, 40, 5], offset: [0, 0, 15] },
      { shape: 'cone', size: [40, 40, 18], top: 0, offset: [0, 0, 20] },
    ],
  ),
  piece(
    'pawn',
    'Pawn',
    'A 30 mm game piece',
    glyph(<path d="M7 20h10M8 20l1-3h6l1 3M10 17l1-6h2l1 6M12 4a3 3 0 1 0 0 7 3 3 0 0 0 0-7" />),
    [
      { shape: 'cylinder', size: [22, 22, 4] },
      { shape: 'cone', size: [16, 16, 18], top: 0.4, offset: [0, 0, 4] },
      { shape: 'sphere', size: [12, 12, 12], offset: [0, 0, 19] },
    ],
  ),
  piece(
    'noughts-crosses',
    'Noughts and Crosses',
    'A 90 mm board with an X and an O beside it',
    glyph(<path d="M9 3v18M15 3v18M3 9h18M3 15h18" />),
    [
      { shape: 'box', size: [90, 90, 3], radius: 4 },
      { shape: 'box', size: [2, 80, 2], offset: [-15, 0, 3] },
      { shape: 'box', size: [2, 80, 2], offset: [15, 0, 3] },
      { shape: 'box', size: [80, 2, 2], offset: [0, -15, 3] },
      { shape: 'box', size: [80, 2, 2], offset: [0, 15, 3] },
      { shape: 'tube', size: [22, 22, 5], wall: 4, offset: [62, 15, 0] },
      { shape: 'box', size: [24, 5, 5], turn: [0, 0, 45], offset: [62, -15, 0] },
      { shape: 'box', size: [24, 5, 5], turn: [0, 0, -45], offset: [62, -15, 0] },
    ],
  ),
  piece(
    'token',
    'Token',
    'A 30 mm coin for games, a rim round it',
    glyph(
      <>
        <circle cx="12" cy="12" r="8" />
        <path d="M12 8v8M9.5 10h5M9.5 14h5" />
      </>,
    ),
    [
      { shape: 'cylinder', size: [30, 30, 3] },
      { shape: 'tube', size: [30, 30, 1], wall: WALL, offset: [0, 0, 3] },
    ],
  ),
];
