'use client';

import type * as act from '@/lib/model-editor/model-actions';
import type { ModelTile } from './model-catalogue';
import { glyph, HOLE, piece, under, wordsTile } from './model-catalogue-tiles';

// Ready-made objects (docs/specs/032-model/model-pages.md "The 3D tools"): a few parts grouped into something to print
// as it is or to start from, sized for a print. Boxes are hollow by their Wall (2 mm, kept as they are sized).
const WALL = 2;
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
    piece(
      'small-box',
      'Small Box',
      'A 40 mm cube box, open at the top',
      glyph(<path d="M6 8h12v11H6ZM6 8l2-3h8l2 3" />),
      [{ shape: 'box', size: [40, 40, 25], radius: 2, wall: WALL }],
    ),
    piece(
      'battery-holder',
      'Battery Holder',
      'Twelve AA batteries standing up',
      glyph(
        <>
          <rect x="3" y="6" width="18" height="12" rx="1.5" />
          {[7, 12, 17].flatMap((x) =>
            [10, 14].map((y) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.4" />),
          )}
        </>,
      ),
      [
        { shape: 'box', size: [70, 54, 22], radius: 3 },
        ...[-24, -8, 8, 24].flatMap((x) =>
          [-16, 0, 16].map((y): act.Piece => ({
            shape: 'cylinder',
            size: [15, 15, 20],
            offset: [x, y, 4],
            ...HOLE,
          })),
        ),
      ],
    ),
    piece(
      'sd-holder',
      'SD Card Holder',
      'Six slots for SD cards',
      glyph(
        <>
          <rect x="3" y="9" width="18" height="9" rx="1.5" />
          <path d="M6 9v4M9 9v4M12 9v4M15 9v4M18 9v4" />
        </>,
      ),
      [
        { shape: 'box', size: [62, 36, 20], radius: 3 },
        ...[-25, -15, -5, 5, 15, 25].map((x): act.Piece => ({
          shape: 'box',
          size: [3, 26, 16],
          offset: [x, 0, 6],
          ...HOLE,
        })),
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
    piece(
      'knob',
      'Knob',
      'A 30 mm grip knob with a 6 mm bore',
      glyph(
        <>
          <path d="M12 4 14 6h3v3l2 3-2 3v3h-3l-2 2-2-2H7v-3l-2-3 2-3V6h3Z" />
          <circle cx="12" cy="12" r="2" />
        </>,
      ),
      [
        { shape: 'cylinder', sides: 12, size: [30, 30, 12], radius: 1 },
        { shape: 'cylinder', size: [6.2, 6.2, 14], offset: [0, 0, -1], ...HOLE },
      ],
    ),
    piece(
      'spacer',
      'Spacer',
      'A 10 mm spacer for an M3 screw',
      glyph(
        <>
          <ellipse cx="12" cy="7" rx="5" ry="2" />
          <path d="M7 7v10c0 1.1 2.2 2 5 2s5-.9 5-2V7" />
        </>,
      ),
      [{ shape: 'tube', size: [8, 8, 10], wall: 2.3 }],
    ),
    piece(
      'washer',
      'Washer',
      'A 16 mm washer for an M6 bolt',
      glyph(
        <>
          <circle cx="12" cy="12" r="8" />
          <circle cx="12" cy="12" r="3" />
        </>,
      ),
      [{ shape: 'tube', size: [16, 16, 1.6], wall: 4.9 }],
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
    piece(
      'door-stop',
      'Door Stop',
      'A 120 mm wedge to hold a door',
      glyph(<path d="M3 18h18L3 9Z" />),
      [{ shape: 'wedge', size: [120, 40, 25] }],
    ),
    piece(
      'napkin-ring',
      'Napkin Ring',
      'A 45 mm ring, 30 mm deep',
      glyph(
        <>
          <ellipse cx="12" cy="8" rx="7" ry="3" />
          <path d="M5 8v8c0 1.7 3.1 3 7 3s7-1.3 7-3V8" />
        </>,
      ),
      [{ shape: 'tube', size: [45, 45, 30], wall: 3 }],
    ),
    piece(
      'tea-light',
      'Tea Light Holder',
      'A 60 mm holder for a 40 mm tea light',
      glyph(<path d="M5 13h14v6H5ZM12 13V9M12 4c-1.5 2-1.5 3 0 4 1.5-1 1.5-2 0-4" />),
      [
        { shape: 'cylinder', size: [60, 60, 25], radius: 2 },
        { shape: 'cylinder', size: [40.5, 40.5, 20], offset: [0, 0, 8], ...HOLE },
      ],
    ),
    wordsTile(
      'plant-label',
      'Plant Label',
      'A stake for a pot, its name on top',
      glyph(<path d="M6 4h12v7H6ZM11 11h2v9l-1 1-1-1Z" />),
      [
        { shape: 'box', size: [50, 24, 2.5], radius: 3, offset: [0, 50, 0] },
        { shape: 'box', size: [10, 80, 2.5], radius: 1, offset: [0, 0, 0] },
      ],
      { text: 'Basil', width: 40, depth: 14, z: 2.5, y: 50 },
    ),
  ]),
];
