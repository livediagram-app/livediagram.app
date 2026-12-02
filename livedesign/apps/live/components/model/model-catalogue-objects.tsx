'use client';

import type * as act from '@/lib/model-editor/model-actions';
import type { ModelTile } from './model-catalogue';
import { glyph, HOLE, piece, under } from './model-catalogue-tiles';

// Ready-made objects (docs/specs/032-model/model-pages.md "The 3D tools"): a few parts grouped into something to print
// as it is or to start from, sized for a print. Boxes are hollow by their Wall (2 mm, kept as they are sized).
const WALL = 2;
const pegHoles = (): act.Piece[] => {
  const holes: act.Piece[] = [];
  for (const x of [-30, -10, 10, 30])
    for (const y of [-30, -10, 10, 30])
      holes.push({ shape: 'cylinder', size: [5, 5, 6], offset: [x, y, -1], ...HOLE });
  return holes;
};
export const OBJECTS: ModelTile[] = [
  ...under('Storage', [
    piece(
      'open-box',
      'Open Box',
      'A 60 x 40 x 30 mm box, open at the top',
      glyph(<path d="M4 9 12 5l8 4v8l-8 4-8-4ZM4 9l8 4 8-4M12 13v8" />),
      [{ shape: 'box', size: [60, 40, 30], wall: WALL }],
    ),
    piece(
      'lidded-box',
      'Lidded Box',
      'A box and a lid that drops into it',
      glyph(
        <>
          <path d="M4 12 12 8l8 4v6l-8 4-8-4Z" />
          <path d="M4 7.5 12 3.5l8 4-8 4Z" />
        </>,
      ),
      [
        { shape: 'box', size: [60, 40, 30], wall: WALL },
        { shape: 'box', size: [60, 40, 2], offset: [0, 50, 0] },
        { shape: 'box', size: [55.6, 35.6, 3], offset: [0, 50, 2] },
      ],
    ),
    piece(
      'divided-tray',
      'Divided Tray',
      'An 80 x 60 mm tray in four compartments',
      glyph(
        <>
          <rect x="4" y="6" width="16" height="12" rx="1.5" />
          <path d="M12 6v12M4 12h16" />
        </>,
      ),
      [
        { shape: 'box', size: [80, 60, 20], wall: WALL },
        { shape: 'box', size: [2, 56, 18], offset: [0, 0, WALL] },
        { shape: 'box', size: [76, 2, 18], offset: [0, 0, WALL] },
      ],
    ),
    piece(
      'parts-bin',
      'Parts Bin',
      'A stacking bin with a low front to reach in',
      glyph(<path d="M5 6h14v13H5ZM5 11h4l2 2h8" />),
      [
        { shape: 'box', size: [40, 60, 35], wall: WALL },
        { shape: 'box', size: [36, 10, 16], offset: [0, -28, 20], ...HOLE },
      ],
    ),
    piece(
      'drawer',
      'Drawer',
      'An 80 x 100 mm drawer with a pull',
      glyph(
        <>
          <rect x="4" y="6" width="16" height="12" rx="1.5" />
          <path d="M9.5 12h5" />
        </>,
      ),
      [
        { shape: 'box', size: [80, 100, 40], wall: WALL },
        { shape: 'box', size: [30, 6, 8], radius: 2, offset: [0, -53, 16] },
      ],
    ),
  ]),
  ...under('Making', [
    piece(
      'project-box',
      'Project Box',
      'An enclosure with four M2.5 posts and a cable slot',
      glyph(
        <>
          <rect x="4" y="6" width="16" height="12" rx="1.5" />
          <circle cx="7.5" cy="9.5" r="1" />
          <circle cx="16.5" cy="9.5" r="1" />
          <circle cx="7.5" cy="14.5" r="1" />
          <circle cx="16.5" cy="14.5" r="1" />
        </>,
      ),
      [
        { shape: 'box', size: [80, 60, 30], wall: WALL },
        ...[-1, 1].flatMap((sx) =>
          [-1, 1].flatMap((sy): act.Piece[] => [
            { shape: 'cylinder', size: [6, 6, 6], offset: [sx * 32, sy * 22, WALL] },
            {
              shape: 'cylinder',
              size: [2.5, 2.5, 7],
              offset: [sx * 32, sy * 22, WALL + 0.5],
              ...HOLE,
            },
          ]),
        ),
        { shape: 'box', size: [10, 6, 8], offset: [0, -30, 12], ...HOLE },
      ],
    ),
    piece(
      'pegboard',
      'Pegboard Panel',
      'A 100 mm square panel with 5 mm holes 20 mm apart',
      glyph(
        <>
          <rect x="4" y="4" width="16" height="16" rx="1.5" />
          {[8, 12, 16].flatMap((x) =>
            [8, 12, 16].map((y) => <circle key={`${x}-${y}`} cx={x} cy={y} r="0.9" />),
          )}
        </>,
      ),
      [{ shape: 'box', size: [100, 100, 4] }, ...pegHoles()],
    ),
    piece(
      'cable-grommet',
      'Cable Grommet',
      'A 30 mm desk grommet with a flange',
      glyph(
        <>
          <ellipse cx="12" cy="9" rx="8" ry="3" />
          <ellipse cx="12" cy="9" rx="4" ry="1.5" />
          <path d="M6 10v6c0 1.4 2.7 2.5 6 2.5s6-1.1 6-2.5v-6" />
        </>,
      ),
      [
        { shape: 'tube', size: [38, 38, 2], wall: 6 },
        { shape: 'tube', size: [30, 30, 12], wall: WALL, offset: [0, 0, 2] },
      ],
    ),
  ]),
  ...under('Home', [
    piece(
      'plant-pot',
      'Plant Pot',
      'A 70 mm pot with a drain hole',
      glyph(<path d="M5 7h14l-2 12H7ZM4 7h16" />),
      [
        { shape: 'cylinder', size: [70, 70, 65] },
        { shape: 'cylinder', size: [64, 64, 65], offset: [0, 0, 3], ...HOLE },
        { shape: 'cylinder', size: [8, 8, 5], offset: [0, 0, -1], ...HOLE },
      ],
    ),
    piece(
      'soap-dish',
      'Soap Dish',
      'A 100 x 70 mm dish with slots to drain',
      glyph(
        <>
          <rect x="3.5" y="8" width="17" height="9" rx="3" />
          <path d="M8 11v3M12 11v3M16 11v3" />
        </>,
      ),
      [
        { shape: 'box', size: [100, 70, 12], radius: 4, wall: WALL },
        ...[-24, -12, 0, 12, 24].map((x): act.Piece => ({
          shape: 'box',
          size: [4, 44, 4],
          offset: [x, 0, -1],
          ...HOLE,
        })),
      ],
    ),
  ]),
];
