'use client';

// The 3D palette's categories (docs/specs/032-model/model-pages.md "The 3D tools"): what a model is built from, in the
// bands livediagram's palette shows its own (Basic, Text, Symbols, Holes, Fixings, Objects), each tile a part or a few parts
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
import { MAKE_SHAPES, makeShapeOutline, type MakeShape } from '@/lib/model-editor/outlines';
import { DEFAULT_TEXT_FONT, textPartOutline } from '@/lib/model-editor/text-outline';
import { ModelGlyphs, SHAPE_GLYPHS, Svg } from './model-icons';

type At = [number, number] | undefined;

export interface ModelTile extends FlyoutTile<ModelTile> {
  // Adds it: at the view's middle, or at a drop point on the plate (mm).
  add: (view: ModelEditorView, at?: At) => void | Promise<void>;
  // A tile that only opens something (Icon…) never drags.
  drags: boolean;
  // The subheading it sits under in its category's flyout (Shapes, Signs…); none, one group.
  section?: string;
}

export type ModelCategory = FlyoutCategory<ModelTile> & { group?: number };

const glyph = (d: ReactNode) => <Svg size={22}>{d}</Svg>;
// A symbol's glyph: its own outline, drawn small with the palette's stroke.
const outlineGlyph = (s: MakeShape) =>
  glyph(
    <path
      d={MAKE_SHAPES[s]}
      transform="translate(2.5 2.5) scale(0.19)"
      vectorEffect="non-scaling-stroke"
    />,
  );
// Tiles under one subheading.
const under = (section: string, tiles: ModelTile[]): ModelTile[] =>
  tiles.map((t) => ({ ...t, section }));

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
    if (made)
      act.addOutline(view, made, `Model${label.replace(/\W/g, '')}`, { name: label }, 40, 5, at);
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

const sym = (s: MakeShape, label: string, description: string) =>
  symbol(s, label, description, outlineGlyph(s));
const SYMBOLS: ModelTile[] = [
  ...under('Shapes', [
    sym('circle', 'Circle', 'A disc'),
    sym('triangle', 'Triangle', 'Three sides'),
    sym('diamond', 'Diamond', 'A square on its point'),
    sym('pentagon', 'Pentagon', 'Five sides'),
    sym('hexagon', 'Hexagon', 'Six sides'),
    sym('octagon', 'Octagon', 'Eight sides'),
    symbol('star', 'Star', 'Five points', ModelGlyphs.star()),
    symbol('heart', 'Heart', 'A rounded heart', ModelGlyphs.heart()),
  ]),
  ...under('Signs', [
    symbol('arrow', 'Arrow', 'Points to the right', ModelGlyphs.arrow()),
    sym('arrow-up', 'Arrow Up', 'Points up'),
    sym('double-arrow', 'Both Ways', 'Points left and right'),
    sym('chevron', 'Chevron', 'An arrowhead'),
    symbol('plus', 'Plus', 'A cross', glyph(<path d="M12 4v16M4 12h16" />)),
    sym('minus', 'Minus', 'A bar'),
    sym('cross', 'Cross', 'An X'),
    symbol('check', 'Check', 'A tick', glyph(<path d="m4 12 5 5L20 6" />)),
    sym('exclamation', 'Exclamation', 'An exclamation mark'),
  ]),
  ...under('Nature', [
    sym('sun', 'Sun', 'A disc with rays'),
    symbol('moon', 'Moon', 'A crescent', glyph(<path d="M15 3a9 9 0 1 0 6 13A7 7 0 0 1 15 3Z" />)),
    sym('cloud', 'Cloud', 'A puffy cloud'),
    symbol('bolt', 'Bolt', 'A lightning bolt', glyph(<path d="M13 2 4 14h7l-1 8 9-12h-7Z" />)),
    sym('drop', 'Drop', 'A raindrop'),
    sym('leaf', 'Leaf', 'A single leaf'),
    sym('flower', 'Flower', 'Five petals'),
    sym('paw', 'Paw', 'A paw print'),
  ]),
  ...under('Things', [
    sym('house', 'House', 'A house with a door'),
    sym('crown', 'Crown', 'Three points'),
    sym('shield', 'Shield', 'A badge shape'),
    sym('note', 'Note', 'A music note'),
    sym('gear', 'Gear', 'A cog with a hole'),
    tile(
      'icon',
      'Icon…',
      'Any icon from the library, in 3D',
      ModelGlyphs.icon(),
      () => modelUi.openDialog('icon'),
      false,
    ),
  ]),
];

const holeGlyph = (d: ReactNode) => glyph(<g strokeDasharray="2.5 2">{d}</g>);
const HOLES: ModelTile[] = [
  ...under('Shapes', [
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
      'hole-hex',
      'Hexagon Hole',
      '10 mm across the flats, 20 mm deep',
      holeGlyph(<path d="M12 4 19 8v8l-7 4-7-4V8Z" />),
      [{ shape: 'cylinder', size: [11.5, 11.5, 20], sides: 6, ...HOLE }],
      { land: false },
    ),
    piece(
      'hole-triangle',
      'Triangle Hole',
      '12 mm a side, 20 mm deep',
      holeGlyph(<path d="M12 5 20 19H4Z" />),
      [{ shape: 'cylinder', size: [14, 14, 20], sides: 3, ...HOLE }],
      { land: false },
    ),
    piece(
      'hole-cone',
      'Cone Hole',
      'Narrows from 12 to 4 mm',
      holeGlyph(<path d="M5 6h14l-5 13h-4Z" />),
      [{ shape: 'cone', size: [12, 12, 20], top: 0.33, turn: [180, 0, 0], ...HOLE }],
      { land: false },
    ),
  ]),
  ...under('Screws and Nuts', [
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
      'screw-hole-m4',
      'M4 Screw Hole',
      'M4, countersunk from the top',
      holeGlyph(<path d="M9.5 20V10L5 5h14l-4.5 5v10" />),
      [
        { shape: 'cylinder', size: [4.5, 4.5, 20], ...HOLE },
        {
          shape: 'cone',
          size: [8.6, 8.6, 2.5],
          top: 0.52,
          turn: [180, 0, 0],
          offset: [0, 0, 17.5],
          ...HOLE,
        },
      ],
      { land: false },
    ),
    piece(
      'counterbore',
      'Counterbore',
      'M3, its head sunk 3 mm',
      holeGlyph(<path d="M10 20V11H6V5h12v6h-4v9" />),
      [
        { shape: 'cylinder', size: [3.4, 3.4, 20], ...HOLE },
        { shape: 'cylinder', size: [6.5, 6.5, 3.2], offset: [0, 0, 16.8], ...HOLE },
      ],
      { land: false },
    ),
    piece(
      'pilot-hole',
      'Pilot Hole',
      'For an M3 screw to cut its own thread',
      holeGlyph(<path d="M11 4v16M13 4v16" />),
      [{ shape: 'cylinder', size: [2.6, 2.6, 20], ...HOLE }],
      { land: false },
    ),
    piece(
      'insert-hole',
      'Insert Hole',
      'Fits an M3 heat-set insert',
      holeGlyph(
        <>
          <rect x="8" y="5" width="8" height="10" />
          <path d="M12 15v5" />
        </>,
      ),
      [{ shape: 'cylinder', size: [4.2, 4.2, 5.7], ...HOLE }],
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
  ]),
  ...under('Pockets', [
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
      'magnet-pocket-10',
      'Big Magnet Pocket',
      'Fits a 10 x 3 mm disc magnet',
      holeGlyph(<ellipse cx="12" cy="12" rx="8" ry="4" />),
      [{ shape: 'cylinder', size: [10.3, 10.3, 3.2], ...HOLE }],
      { land: false },
    ),
    piece(
      'keyhole',
      'Keyhole',
      'Hangs it on a screw head in the wall',
      holeGlyph(
        <>
          <circle cx="12" cy="8" r="4" />
          <path d="M10 11v8h4v-8" />
        </>,
      ),
      [
        { shape: 'cylinder', size: [9, 9, 20], offset: [0, 5, 0], ...HOLE },
        { shape: 'box', size: [4.5, 10, 20], radius: 2.2, ...HOLE },
      ],
      { land: false },
    ),
    piece(
      'cable-channel',
      'Cable Channel',
      'A 6 mm groove for a cable',
      holeGlyph(<path d="M3 10h18M3 14h18" />),
      [{ shape: 'box', size: [60, 6, 6], radius: 3, ...HOLE }],
      { land: false },
    ),
  ]),
];

const FIXINGS: ModelTile[] = [
  ...under('Hanging', [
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
    piece(
      'hanger-tab',
      'Hanger Tab',
      'A flat tab with a 5 mm hole',
      glyph(
        <>
          <rect x="5" y="6" width="14" height="12" rx="3" />
          <circle cx="12" cy="12" r="2.5" />
        </>,
      ),
      [
        { shape: 'box', size: [20, 14, 3], radius: 3 },
        { shape: 'cylinder', size: [5, 5, 5], offset: [0, 0, -1], ...HOLE },
      ],
    ),
  ]),
  ...under('Joining', [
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
      'socket',
      'Socket',
      'Takes a 5 mm peg',
      glyph(
        <>
          <ellipse cx="12" cy="6" rx="5" ry="2" />
          <ellipse cx="12" cy="6" rx="2.5" ry="1" />
          <path d="M7 6v12c0 1.1 2.2 2 5 2s5-.9 5-2V6" />
        </>,
      ),
      [{ shape: 'tube', size: [9, 9, 10], wall: 1.8 }],
    ),
    piece(
      'hinge-knuckle',
      'Hinge Knuckle',
      'A lying tube for a 3 mm hinge pin',
      glyph(
        <>
          <rect x="4" y="8" width="16" height="8" rx="4" />
          <circle cx="12" cy="12" r="1.5" />
        </>,
      ),
      [{ shape: 'tube', size: [8, 8, 10], wall: 2.3, turn: [0, 90, 0] }],
    ),
  ]),
  ...under('Mounting', [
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
      'standoff-tall',
      'Tall Standoff',
      'A post with an M3 hole, 15 mm high',
      glyph(
        <>
          <ellipse cx="12" cy="4" rx="4" ry="1.5" />
          <path d="M8 4v15c0 1 1.8 1.6 4 1.6s4-.6 4-1.6V4" />
        </>,
      ),
      [{ shape: 'tube', size: [7, 7, 15], wall: 1.8 }],
    ),
    piece(
      'screw-tab',
      'Screw Tab',
      'A tab to screw it down, M3',
      glyph(
        <>
          <rect x="5" y="5" width="14" height="14" rx="3" />
          <circle cx="12" cy="12" r="2" />
        </>,
      ),
      [
        { shape: 'box', size: [16, 16, 3], radius: 3 },
        { shape: 'cylinder', size: [3.4, 3.4, 5], offset: [0, 0, -1], ...HOLE },
      ],
    ),
    piece(
      'bracket',
      'L Bracket',
      'Two 20 mm plates at a right angle',
      glyph(<path d="M6 4v16h14" />),
      [
        { shape: 'box', size: [20, 20, 3] },
        { shape: 'box', size: [20, 3, 20], offset: [0, -8.5, 0] },
      ],
    ),
    piece('foot', 'Foot', 'A 12 mm foot to stand it on', glyph(<path d="M5 17h14l-2-6H7Z" />), [
      { shape: 'cone', size: [12, 12, 4], top: 0.7 },
    ]),
  ]),
];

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
const OBJECTS: ModelTile[] = [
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
    description: 'Shapes, signs, nature and things, stood up 5 mm',
    icon: ModelGlyphs.star(),
    tiles: SYMBOLS,
    content: null,
    group: 0,
  },
  {
    id: 'model-holes',
    label: 'Holes',
    description: 'Shapes, screw holes and pockets: group one with a part to cut it away',
    icon: holeGlyph(<circle cx="12" cy="12" r="7" />),
    tiles: HOLES,
    content: null,
    group: 0,
  },
  {
    id: 'model-fixings',
    label: 'Fixings',
    description: 'Loops, pegs, posts and brackets to hang, join or mount it',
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
  {
    id: 'model-objects',
    label: 'Objects',
    description: 'Boxes, trays, bins and more, ready to print or to start from',
    icon: glyph(<path d="M4 9 12 5l8 4v8l-8 4-8-4ZM4 9l8 4 8-4M12 13v8M8 7l8 4" />),
    tiles: OBJECTS,
    content: null,
    group: 0,
  },
];

/** Every tile by id, for a drop on the plate. */
export const MODEL_TILES = new Map(MODEL_CATEGORIES.flatMap((c) => c.tiles!).map((t) => [t.id, t]));
