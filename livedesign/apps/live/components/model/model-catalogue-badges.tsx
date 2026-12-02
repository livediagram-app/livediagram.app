'use client';

import type * as act from '@/lib/model-editor/model-actions';
import type { ModelTile } from './model-catalogue';
import { glyph, HOLE, piece, wordsTile } from './model-catalogue-tiles';

// Badges and tags (docs/specs/032-model/model-pages.md "The 3D tools"): flat things with words on, sized as they are
// sold. The words are a text part like any other: double-click them to type your own. A badge has a slot under it for
// a pin back (glued in).
const PIN_SLOT: act.Piece = { shape: 'box', size: [26, 4, 2], offset: [0, 4, -1], ...HOLE };

export const BADGES: ModelTile[] = [
  wordsTile(
    'key-fob',
    'Key Fob',
    'A 50 x 28 mm tag with a ring hole',
    glyph(
      <>
        <rect x="3" y="8" width="16" height="9" rx="3" />
        <circle cx="16" cy="12.5" r="1.3" />
        <path d="M19 12.5h2" />
      </>,
    ),
    [
      { shape: 'box', size: [50, 28, 3], radius: 6 },
      { shape: 'cylinder', size: [6, 6, 5], offset: [18, 0, -1], ...HOLE },
    ],
    { text: 'KEYS', width: 30, depth: 14, z: 3, x: -5 },
  ),
  wordsTile(
    'pin-badge',
    'Pin Badge',
    'A 38 mm round badge, a rim, and a slot for a pin back',
    glyph(
      <>
        <circle cx="12" cy="12" r="8" />
        <circle cx="12" cy="12" r="6" />
      </>,
    ),
    [
      { shape: 'cylinder', size: [38, 38, 3] },
      { shape: 'tube', size: [38, 38, 1.2], wall: 2, offset: [0, 0, 3] },
      PIN_SLOT,
    ],
    { text: 'HI!', width: 24, depth: 14, z: 3 },
  ),
  wordsTile(
    'name-badge',
    'Name Badge',
    'A 75 x 30 mm badge with a slot for a pin back',
    glyph(
      <>
        <rect x="3" y="7" width="18" height="10" rx="2" />
        <path d="M6 12h12" />
      </>,
    ),
    [{ shape: 'box', size: [75, 30, 3], radius: 4 }, PIN_SLOT],
    { text: 'Name', width: 60, depth: 18, z: 3 },
  ),
  piece(
    'coaster-round',
    'Round Coaster',
    'A 95 mm beer mat with a rim',
    glyph(
      <>
        <circle cx="12" cy="12" r="8.5" />
        <circle cx="12" cy="12" r="6.5" />
      </>,
    ),
    [
      { shape: 'cylinder', size: [95, 95, 3] },
      { shape: 'tube', size: [95, 95, 2], wall: 3, offset: [0, 0, 3] },
    ],
  ),
  piece(
    'coaster-square',
    'Square Coaster',
    'A 95 mm square mat with a rim',
    glyph(
      <>
        <rect x="3.5" y="3.5" width="17" height="17" rx="3" />
        <rect x="6" y="6" width="12" height="12" rx="1.5" />
      </>,
    ),
    [
      { shape: 'box', size: [95, 95, 3], radius: 8 },
      { shape: 'box', size: [95, 95, 2], radius: 8, wall: 3, offset: [0, 0, 3] },
    ],
  ),
  wordsTile(
    'dog-tag',
    'Dog Tag',
    'A 50 x 29 mm tag with a hole for a chain',
    glyph(
      <>
        <rect x="6" y="3" width="12" height="18" rx="5" />
        <circle cx="12" cy="6.5" r="1.2" />
      </>,
    ),
    [
      { shape: 'box', size: [29, 50, 2.5], radius: 9 },
      { shape: 'cylinder', size: [4, 4, 4.5], offset: [0, 19, -1], ...HOLE },
    ],
    { text: 'REX', width: 22, depth: 12, z: 2.5, y: -4 },
  ),
  wordsTile(
    'luggage-tag',
    'Luggage Tag',
    'A 90 x 55 mm tag with a strap slot',
    glyph(
      <>
        <path d="M5 6h14v12H5Z" />
        <path d="M8 8.5v7" />
      </>,
    ),
    [
      { shape: 'box', size: [90, 55, 3], radius: 6 },
      { shape: 'box', size: [5, 22, 5], radius: 2, offset: [-36, 0, -1], ...HOLE },
    ],
    { text: 'My Bag', width: 60, depth: 20, z: 3, x: 6 },
  ),
  wordsTile(
    'bookmark',
    'Bookmark',
    'A thin 150 x 40 mm bookmark with a tassel hole',
    glyph(<path d="M8 3h8v18l-4-3-4 3Z" />),
    [
      { shape: 'box', size: [40, 150, 1.6], radius: 5 },
      { shape: 'cylinder', size: [5, 5, 3.6], offset: [0, 66, -1], ...HOLE },
    ],
    { text: 'READ', width: 30, depth: 12, z: 1.6, y: 40 },
  ),
  wordsTile(
    'medal',
    'Medal',
    'A 60 mm medal with a ribbon loop',
    glyph(
      <>
        <circle cx="12" cy="14" r="6" />
        <path d="M9 3h6l-1.5 5h-3Z" />
      </>,
    ),
    [
      { shape: 'cylinder', size: [60, 60, 4] },
      { shape: 'tube', size: [60, 60, 1.5], wall: 3, offset: [0, 0, 4] },
      { shape: 'box', size: [24, 14, 4], radius: 3, offset: [0, 33, 0] },
      { shape: 'box', size: [14, 4, 6], offset: [0, 35, -1], ...HOLE },
    ],
    { text: '1st', width: 30, depth: 22, z: 4 },
  ),
];
