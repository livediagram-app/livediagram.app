'use client';

import type * as act from '@/lib/model-editor/model-actions';
import type { ModelTile } from './model-catalogue';
import { glyph, HOLE, piece } from './model-catalogue-tiles';

// Pegboard (docs/specs/032-model/model-pages.md "The 3D tools"): panels with 5 mm holes 20 mm apart, and the things
// that hang on them. Every accessory's pegs are 4.6 mm across (a 5 mm hole's fit), 6 mm long (a 4 mm panel and a
// lip), the top ones with a lip that hooks behind the panel so it stays put. Each is drawn the way it prints best:
// the hooks lying on their side, the shelves and bins standing with their back to the board.
const PEG = 4.6;
const PITCH = 20;
const holes = (w: number, d: number): act.Piece[] => {
  const out: act.Piece[] = [];
  for (let x = -w / 2 + 10; x < w / 2; x += PITCH)
    for (let y = -d / 2 + 10; y < d / 2; y += PITCH)
      out.push({ shape: 'cylinder', size: [5, 5, 6], offset: [x, y, -1], ...HOLE });
  return out;
};
const panel = (w: number, d: number): act.Piece[] => [
  { shape: 'box', size: [w, d, 4] },
  ...holes(w, d),
];

/** Pegs out of a back that stands at y = `back` (its face toward +Y), at `xs` across and `zs` up (their middles). */
const backPegs = (back: number, xs: number[], zs: number[]): act.Piece[] => {
  const top = Math.max(...zs);
  return xs.flatMap((x) =>
    zs.flatMap((z): act.Piece[] => [
      { shape: 'cylinder', size: [PEG, PEG, 6], turn: [90, 0, 0], offset: [x, back + 3, z - 3] },
      ...(z === top
        ? [{ shape: 'box', size: [PEG, 2.5, 6], offset: [x, back + 4.75, z] } as act.Piece]
        : []),
    ]),
  );
};

/** A hook lying on its side, `w` mm thick: a 40 mm back with two pegs out of its left, `arms` reaching right along
 *  the foot, each turned up at its tip. */
const sideHook = (reach: number, arms: [number, number][], w: number): act.Piece[] => [
  { shape: 'box', size: [4, 40, w] },
  ...[10, -10].flatMap((y): act.Piece[] => [
    { shape: 'cylinder', size: [PEG, PEG, 6], turn: [0, 90, 0], offset: [-5, y, w / 2 - 3] },
    ...(y > 0
      ? [{ shape: 'box', size: [2.5, 6, PEG], offset: [-7, y + 2.5, w / 2 - PEG / 2] } as act.Piece]
      : []),
  ]),
  ...arms.flatMap(([z, t]): act.Piece[] => [
    { shape: 'box', size: [reach, 4, t], radius: 1, offset: [2 + reach / 2, -18, z] },
    { shape: 'box', size: [4, 12, t], radius: 1, offset: [reach, -14, z] },
  ]),
];

const hookGlyph = glyph(<path d="M8 3v10a4 4 0 0 0 8 0v-2M5 5h6" />);

export const PEGBOARD: ModelTile[] = [
  piece(
    'pegboard',
    'Pegboard Panel',
    'A 100 mm square panel, 5 mm holes 20 mm apart',
    glyph(
      <>
        <rect x="4" y="4" width="16" height="16" rx="1.5" />
        {[8, 12, 16].flatMap((x) =>
          [8, 12, 16].map((y) => <circle key={`${x}-${y}`} cx={x} cy={y} r="0.9" />),
        )}
      </>,
    ),
    panel(100, 100),
  ),
  piece(
    'pegboard-large',
    'Large Pegboard',
    'A 160 x 160 mm panel, the same holes',
    glyph(
      <>
        <rect x="3" y="3" width="18" height="18" rx="1.5" />
        {[7, 10, 13, 16].flatMap((x) =>
          [7, 10, 13, 16].map((y) => <circle key={`${x}-${y}`} cx={x} cy={y} r="0.7" />),
        )}
      </>,
    ),
    panel(160, 160),
  ),
  piece(
    'peg-hook',
    'Peg Hook',
    'A 40 mm hook for a tool or a cable',
    hookGlyph,
    sideHook(40, [[0, 8]], 8),
  ),
  piece(
    'long-hook',
    'Long Hook',
    'An 80 mm hook for several things at once',
    glyph(<path d="M6 3v12a3 3 0 0 0 3 3h10v-3M4 5h5" />),
    sideHook(80, [[0, 8]], 8),
  ),
  piece(
    'double-hook',
    'Double Hook',
    'Two prongs, for pliers, scissors or a spool',
    glyph(<path d="M7 3v9a3 3 0 0 0 6 0M13 3v9a3 3 0 0 0 6 0" />),
    sideHook(
      45,
      [
        [0, 6],
        [18, 6],
      ],
      24,
    ),
  ),
  piece(
    'tool-ring',
    'Tool Ring',
    'A 20 mm ring for a screwdriver or a brush',
    glyph(
      <>
        <path d="M6 4v16" />
        <ellipse cx="14" cy="12" rx="6" ry="3" />
      </>,
    ),
    [
      ...sideHook(0, [], 26),
      { shape: 'box', size: [6, 6, 26], offset: [4, -17, 0] },
      { shape: 'tube', size: [26, 26, 6], wall: 3, turn: [90, 0, 0], offset: [18, -17, 10] },
    ],
  ),
  piece(
    'peg-shelf',
    'Shelf',
    'An 80 x 50 mm shelf with a lip',
    glyph(<path d="M4 8v8h16M4 16l2 0M20 13v3" />),
    [
      { shape: 'box', size: [80, 50, 4] },
      { shape: 'box', size: [80, 4, 40], offset: [0, 27, 0] },
      { shape: 'box', size: [80, 3, 8], offset: [0, -23.5, 0] },
      ...backPegs(29, [-20, 20], [14, 34]),
    ],
  ),
  piece(
    'screwdriver-rack',
    'Screwdriver Rack',
    'Five 9 mm holes in a row on a shelf',
    glyph(
      <>
        <path d="M3 10h18v3H3Z" />
        <path d="M6 11.5h0M10 11.5h0M14 11.5h0M18 11.5h0" strokeWidth="2.5" strokeLinecap="round" />
      </>,
    ),
    [
      { shape: 'box', size: [100, 30, 5] },
      ...[-40, -20, 0, 20, 40].map((x): act.Piece => ({
        shape: 'cylinder',
        size: [9, 9, 7],
        offset: [x, -2, -1],
        ...HOLE,
      })),
      { shape: 'box', size: [100, 4, 40], offset: [0, 17, 0] },
      ...backPegs(19, [-20, 20], [14, 34]),
    ],
  ),
  piece(
    'peg-bin',
    'Pegboard Bin',
    'A 60 x 40 mm open bin that hangs on the board',
    glyph(<path d="M5 6h14l-1 13H6ZM9 6V4h6v2" />),
    [{ shape: 'box', size: [60, 40, 40], wall: 2 }, ...backPegs(20, [-20, 20], [14, 34])],
  ),
  piece(
    'peg-mount',
    'Peg Mount',
    'A 40 mm plate with four pegs: build anything on its face',
    glyph(
      <>
        <rect x="5" y="5" width="14" height="14" rx="2" />
        <circle cx="9" cy="9" r="1.2" />
        <circle cx="15" cy="9" r="1.2" />
        <circle cx="9" cy="15" r="1.2" />
        <circle cx="15" cy="15" r="1.2" />
      </>,
    ),
    [
      { shape: 'box', size: [40, 40, 4], radius: 2 },
      ...[-10, 10].flatMap((x) =>
        [-10, 10].flatMap((y): act.Piece[] => [
          { shape: 'cylinder', size: [PEG, PEG, 6], offset: [x, y, 4] },
          ...(y > 0
            ? [{ shape: 'box', size: [PEG, 6, 2.5], offset: [x, y + 2.5, 7.5] } as act.Piece]
            : []),
        ]),
      ),
    ],
  ),
  piece(
    'peg-spacer',
    'Wall Spacer',
    'Holds a panel 10 mm off the wall, for an M4 screw',
    glyph(
      <>
        <circle cx="12" cy="12" r="6" />
        <circle cx="12" cy="12" r="2.5" />
      </>,
    ),
    [{ shape: 'tube', size: [12, 12, 10], wall: 3.5 }],
  ),
];
