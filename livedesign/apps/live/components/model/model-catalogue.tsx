'use client';

// The 3D palette's categories (docs/specs/032-model/model-pages.md "The 3D tools"): what a model is built from, in the
// bands livediagram's palette shows its own (Basic, Text, Symbols, Holes, Fixings), each tile a part or a few parts
// grouped, sized for a print. A tile adds at the middle of the view, or where it is dropped on the plate.
import type { ReactNode } from 'react';
import type {
  FlyoutCategory,
  FlyoutTile,
} from '@liveworkspace/workbench/components/palette/category-flyout-kit';
import { SHAPE_NAMES, type PartShape } from '@livedesign/model-engine';
import type { ModelEditorView } from '@/hooks/editor/useModelEditor';
import * as act from '@/lib/model-editor/model-actions';
import { modelUi } from '@/lib/model-editor/model-ui';
import { makeShapeOutline, type MakeShape } from '@/lib/model-editor/outlines';
import { DEFAULT_TEXT_FONT, textPartOutline } from '@/lib/model-editor/text-outline';
import { ModelGlyphs, SHAPE_GLYPHS, Svg } from './model-icons';

type At = [number, number] | undefined;

export interface ModelTile extends FlyoutTile<ModelTile> {
  // Adds it: at the view's middle, or at a drop point on the plate (mm).
  add: (view: ModelEditorView, at?: At) => void | Promise<void>;
  // A tile that only opens something (Icon…) never drags.
  drags: boolean;
}

export type ModelCategory = FlyoutCategory<ModelTile> & { group?: number };

const glyph = (d: ReactNode) => <Svg size={22}>{d}</Svg>;

const tile = (
  id: string,
  label: string,
  description: string,
  icon: ReactNode,
  add: ModelTile['add'],
  drags = true,
): ModelTile => ({ id, label, description, icon, add, drags });

const shape = (s: PartShape, description: string): ModelTile =>
  tile(`shape-${s}`, SHAPE_NAMES[s], description, SHAPE_GLYPHS[s]!(), (view, at) =>
    act.addShape(view, s, {}, undefined, at),
  );

const piece = (
  id: string,
  label: string,
  description: string,
  icon: ReactNode,
  pieces: act.Piece[],
  opts: { land?: boolean } = {},
): ModelTile =>
  tile(id, label, description, icon, (view, at) =>
    act.addPieces(view, pieces, `Model${label.replace(/\W/g, '')}`, {
      at,
      name: pieces.length === 1 ? label : undefined,
      ...opts,
    }),
  );

const symbol = (s: MakeShape, label: string, description: string, icon: ReactNode): ModelTile =>
  tile(`symbol-${s}`, label, description, icon, (view, at) => {
    const made = makeShapeOutline(s);
    if (made) act.addOutline(view, made, `Model${label}`, { name: label }, 40, 5, at);
  });

const words = (id: string, label: string, text: string, description: string, icon: ReactNode) =>
  tile(id, label, description, icon, async (view, at) => {
    const made = await textPartOutline(text, DEFAULT_TEXT_FONT);
    if (!made) return view.toast('The text could not be drawn. Try again in a moment.');
    act.addOutline(
      view,
      made,
      'ModelText',
      { shape: 'text', text, font: DEFAULT_TEXT_FONT },
      Math.min(60, 14 * text.length),
      5,
      at,
    );
  });

// A hole tall enough to cut through most things it is dropped into, standing on the plate.
const HOLE = { hole: true as const, colour: '#9ca3af' };

const BASIC: ModelTile[] = [
  shape('box', 'A 20 mm cube'),
  shape('cylinder', 'Round, 20 mm across'),
  shape('sphere', 'A ball'),
  shape('cone', 'Round to a point'),
  shape('pyramid', 'Four sides to a point'),
  shape('wedge', 'A ramp'),
  shape('torus', 'A ring'),
  shape('tube', 'A hollow cylinder'),
  piece(
    'rounded-box',
    'Rounded',
    'A box with soft corners',
    glyph(<rect x="4" y="6" width="16" height="12" rx="4" />),
    [{ shape: 'box', size: [30, 20, 10], radius: 3 }],
  ),
  piece('triangle-prism', 'Triangle', 'A three-sided prism', glyph(<path d="M12 4 21 19H3Z" />), [
    { shape: 'cylinder', size: [20, 20, 20], sides: 3 },
  ]),
  piece(
    'hex-prism',
    'Hexagon',
    'A six-sided prism',
    glyph(<path d="M12 3 20 7.5v9L12 21l-8-4.5v-9Z" />),
    [{ shape: 'cylinder', size: [20, 20, 10], sides: 6 }],
  ),
  piece(
    'dome',
    'Dome',
    'Half a ball, flat side down',
    glyph(<path d="M3 17h18M4 17a8 8 0 0 1 16 0" />),
    [
      { shape: 'sphere', size: [20, 20, 20], offset: [0, 0, -10] },
      { shape: 'box', size: [22, 22, 11], offset: [0, 0, -11], ...HOLE },
    ],
  ),
  piece(
    'plate',
    'Base Plate',
    'A flat 60 x 60 mm base, 2 mm thick',
    glyph(<path d="M3 15l9-4 9 4-9 4Z" />),
    [{ shape: 'box', size: [60, 60, 2], radius: 2 }],
  ),
];

const TEXT: ModelTile[] = [
  words('text', 'Text', 'Text', 'A word in 3D; type your own', ModelGlyphs.text()),
  words('number', 'Number', '1', 'A digit to change', glyph(<path d="M9 7l3-2v14M8 19h8" />)),
  words(
    'initials',
    'Initials',
    'AB',
    'Two letters',
    glyph(<path d="M3 19 7 5l4 14M4.5 14h5M14 5h4a3 3 0 0 1 0 6h-4Zm0 6h4.5a4 4 0 0 1 0 8H14Z" />),
  ),
  tile(
    'name-tag',
    'Name Tag',
    'Text standing on a rounded plate',
    glyph(
      <>
        <rect x="3" y="7" width="18" height="10" rx="3" />
        <path d="M7 12h10" />
      </>,
    ),
    async (view, at) => {
      const made = await textPartOutline('Name', DEFAULT_TEXT_FONT);
      if (!made) return view.toast('The text could not be drawn. Try again in a moment.');
      const a = Math.max(0.05, Math.min(20, made.aspect));
      act.addPieces(
        view,
        [
          { shape: 'box', size: [70, 24, 3], radius: 4 },
          {
            shape: 'text',
            text: 'Name',
            font: DEFAULT_TEXT_FONT,
            outline: made.outline,
            size: [50, 50 / a, 2],
            offset: [0, 0, 3],
          },
        ],
        'ModelNameTag',
        { at },
      );
    },
  ),
];

const SYMBOLS: ModelTile[] = [
  symbol('star', 'Star', 'Five points', ModelGlyphs.star()),
  symbol('heart', 'Heart', 'A rounded heart', ModelGlyphs.heart()),
  symbol('arrow', 'Arrow', 'Points to the right', ModelGlyphs.arrow()),
  symbol('plus', 'Plus', 'A cross', glyph(<path d="M12 4v16M4 12h16" />)),
  symbol('moon', 'Moon', 'A crescent', glyph(<path d="M15 3a9 9 0 1 0 6 13A7 7 0 0 1 15 3Z" />)),
  symbol('bolt', 'Bolt', 'A lightning bolt', glyph(<path d="M13 2 4 14h7l-1 8 9-12h-7Z" />)),
  symbol('check', 'Check', 'A tick', glyph(<path d="m4 12 5 5L20 6" />)),
  tile(
    'icon',
    'Icon…',
    'Any icon from the library, in 3D',
    ModelGlyphs.icon(),
    () => modelUi.openDialog('icon'),
    false,
  ),
];

const holeGlyph = (d: ReactNode) => glyph(<g strokeDasharray="2.5 2">{d}</g>);
const HOLES: ModelTile[] = [
  piece(
    'hole-round',
    'Round Hole',
    '10 mm across, 20 mm deep',
    holeGlyph(<circle cx="12" cy="12" r="7" />),
    [{ shape: 'cylinder', size: [10, 10, 20], ...HOLE }],
    { land: false },
  ),
  piece(
    'hole-square',
    'Square Hole',
    '10 mm square, 20 mm deep',
    holeGlyph(<rect x="5" y="5" width="14" height="14" />),
    [{ shape: 'box', size: [10, 10, 20], ...HOLE }],
    { land: false },
  ),
  piece(
    'hole-slot',
    'Slot',
    'A 20 x 4 mm slot',
    holeGlyph(<rect x="3" y="9" width="18" height="6" rx="3" />),
    [{ shape: 'box', size: [20, 4, 20], radius: 2, ...HOLE }],
    { land: false },
  ),
  piece(
    'screw-hole',
    'Screw Hole',
    'M3, countersunk from the top',
    holeGlyph(<path d="M10 20V10L6 5h12l-4 5v10" />),
    [
      { shape: 'cylinder', size: [3.4, 3.4, 20], ...HOLE },
      {
        shape: 'cone',
        size: [6.5, 6.5, 2],
        top: 0.52,
        turn: [180, 0, 0],
        offset: [0, 0, 18],
        ...HOLE,
      },
    ],
    { land: false },
  ),
  piece(
    'magnet-pocket',
    'Magnet Pocket',
    'Fits a 6 x 3 mm disc magnet',
    holeGlyph(
      <>
        <ellipse cx="12" cy="9" rx="7" ry="3" />
        <path d="M5 9v5c0 1.7 3.1 3 7 3s7-1.3 7-3V9" />
      </>,
    ),
    [{ shape: 'cylinder', size: [6.2, 6.2, 3.2], ...HOLE }],
    { land: false },
  ),
  piece(
    'nut-trap',
    'Nut Trap',
    'Holds an M3 nut, with its bolt hole',
    holeGlyph(<path d="M12 4 19 8v8l-7 4-7-4V8Z" />),
    [
      { shape: 'cylinder', size: [6.6, 6.6, 2.6], sides: 6, ...HOLE },
      { shape: 'cylinder', size: [3.4, 3.4, 20], ...HOLE },
    ],
    { land: false },
  ),
];

const FIXINGS: ModelTile[] = [
  piece(
    'keyring-loop',
    'Keyring Loop',
    'A ring to thread a keyring through',
    glyph(
      <>
        <circle cx="12" cy="12" r="7" />
        <circle cx="12" cy="12" r="3.5" />
      </>,
    ),
    [{ shape: 'tube', size: [12, 12, 3], wall: 3 }],
  ),
  piece(
    'hanging-loop',
    'Hanging Loop',
    'An upright ring to hang it by',
    glyph(<path d="M6 20V11a6 6 0 0 1 12 0v9M9.5 20v-9a2.5 2.5 0 0 1 5 0v9" />),
    [{ shape: 'tube', size: [14, 14, 3], wall: 3, turn: [90, 0, 0], offset: [0, 0, 0] }],
  ),
  piece(
    'standoff',
    'Standoff',
    'A post with an M3 hole, 8 mm high',
    glyph(
      <>
        <ellipse cx="12" cy="6" rx="4" ry="2" />
        <path d="M8 6v12c0 1.1 1.8 2 4 2s4-.9 4-2V6" />
      </>,
    ),
    [{ shape: 'tube', size: [7, 7, 8], wall: 1.8 }],
  ),
  piece(
    'peg',
    'Peg',
    'A 5 mm pin, 10 mm long',
    glyph(
      <>
        <ellipse cx="12" cy="5" rx="3" ry="1.5" />
        <path d="M9 5v14M15 5v14M9 19c0 .8 1.3 1.5 3 1.5s3-.7 3-1.5" />
      </>,
    ),
    [{ shape: 'cylinder', size: [5, 5, 10] }],
  ),
  piece(
    'wall-hook',
    'Wall Hook',
    'A back plate with a hook',
    glyph(<path d="M6 3v18M6 14h8a3 3 0 0 0 3-3V8" />),
    [
      { shape: 'box', size: [20, 4, 40], radius: 1, offset: [0, 0, 0] },
      { shape: 'box', size: [8, 20, 4], offset: [0, 10, 4] },
      { shape: 'box', size: [8, 4, 10], offset: [0, 18, 4] },
    ],
  ),
];

export const MODEL_CATEGORIES: ModelCategory[] = [
  {
    id: 'model-basic',
    label: 'Basic',
    description: 'The shapes most models start from',
    icon: SHAPE_GLYPHS.box!(),
    tiles: BASIC,
    content: null,
    group: 0,
  },
  {
    id: 'model-text',
    label: 'Text',
    description: 'Words, numbers and name tags',
    icon: ModelGlyphs.text(),
    tiles: TEXT,
    content: null,
    group: 0,
  },
  {
    id: 'model-symbols',
    label: 'Symbols',
    description: 'Flat shapes stood up 5 mm',
    icon: ModelGlyphs.star(),
    tiles: SYMBOLS,
    content: null,
    group: 0,
  },
  {
    id: 'model-holes',
    label: 'Holes',
    description: 'Group one with a part to cut it away',
    icon: holeGlyph(<circle cx="12" cy="12" r="7" />),
    tiles: HOLES,
    content: null,
    group: 0,
  },
  {
    id: 'model-fixings',
    label: 'Fixings',
    description: 'Loops, posts and hooks to hang, join or fix it',
    icon: glyph(
      <>
        <circle cx="12" cy="12" r="7" />
        <circle cx="12" cy="12" r="3.5" />
      </>,
    ),
    tiles: FIXINGS,
    content: null,
    group: 0,
  },
];

/** Every tile by id, for a drop on the plate. */
export const MODEL_TILES = new Map(MODEL_CATEGORIES.flatMap((c) => c.tiles!).map((t) => [t.id, t]));
