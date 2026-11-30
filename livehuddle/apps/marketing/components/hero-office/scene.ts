// The landing hero's office (docs/specs/019-marketing/marketing-site.md "Hero"): where everything stands on the
// stage, in the stage's own px. One file, so the drawing (lib/hero-office-art.test.tsx, which draws the furniture
// through the editor's own renderer) and the scene (HeroOffice.tsx, which stands the team in it) never disagree.
//
// The stage is a room seen from the front and above, as the 3D view's camera sees a Space: a back wall with its
// windows, a floor that widens toward you and a low front wall. Things further back are drawn a little smaller
// (depthScale), so the room reads as deep without a 3D engine.

export const STAGE = { width: 1200, height: 520 } as const;

// The floor: its back edge (where it meets the back wall) and its front edge, and how far in the back corners stand.
export const FLOOR = { backY: 126, frontY: 490, backInset: 92 } as const;

// How much smaller a thing at the back is than one at the front: 0.8 at the back wall, 1 at the front edge.
export function depthScale(y: number): number {
  const t = (y - FLOOR.backY) / (FLOOR.frontY - FLOOR.backY);
  return 0.8 + 0.2 * Math.min(1, Math.max(0, t));
}

// The furniture's size against the characters', as the editor draws them (a 56 px character, a 120 px desk), so a
// desk is the height it is in a Space.
export const FURNITURE_SCALE = 1;
// A standing character's height in the stage's px at the front of the room, and in the units it is drawn in
// (Figure.tsx).
export const FIGURE_HEIGHT = 84;
export const FIGURE_UNITS = 84;
// How much lower a sitter's body is than a stander's, in the figure's units.
export const SEAT_DROP = 14;

export type Pose = 'stand' | 'sit' | 'desk';

/** How far above the feet the top of the head is, in the stage's px at the front of the room. */
export const headTop = (pose: Pose) =>
  ((pose === 'stand' ? 86 : 86 - SEAT_DROP) * FIGURE_HEIGHT) / FIGURE_UNITS;

export type FurnitureKind =
  | 'desk'
  | 'chair'
  | 'sofa'
  | 'meeting-table'
  | 'plant'
  | 'bookshelf'
  | 'water-cooler'
  | 'coffee-machine'
  | 'rug'
  | 'whiteboard'
  | 'floor-lamp'
  | 'fish-tank'
  | 'notice-board'
  | 'avatar-pad';

export type Piece = {
  kind: FurnitureKind;
  // The middle of its foot (the bottom of its drawing), in the stage's px.
  x: number;
  y: number;
  facing?: 'n' | 's' | 'e' | 'w';
  // Its fill, where the piece takes one (a rug's colour, a sofa's fabric).
  fill?: string;
  // Drawn again over the characters, from this fraction of its height down: what stands in front of someone sitting
  // in it or standing behind it (a desk chair's back, a table's top and near chairs).
  frontFrom?: number;
  // Its own scale against FURNITURE_SCALE (a rug spread wider than its default).
  size?: number;
};

// Rugs first, so they lie under the rest; then by depth, so a piece further back is drawn first.
export const PIECES: readonly Piece[] = [
  { kind: 'rug', x: 640, y: 462, fill: '#e9d8a6', size: 1.45 },
  { kind: 'rug', x: 1000, y: 468, fill: '#c7dbe8', size: 1.05 },
  // Along the back wall.
  { kind: 'bookshelf', x: 196, y: 156 },
  { kind: 'plant', x: 292, y: 154 },
  { kind: 'whiteboard', x: 640, y: 146 },
  { kind: 'notice-board', x: 846, y: 138 },
  { kind: 'water-cooler', x: 966, y: 158 },
  { kind: 'coffee-machine', x: 1040, y: 158 },
  { kind: 'plant', x: 1116, y: 160 },
  // The desks on the left, their backs to you, the screens lit toward you.
  { kind: 'desk', x: 232, y: 330, facing: 's', frontFrom: 0.66 },
  { kind: 'desk', x: 352, y: 330, facing: 's', frontFrom: 0.66 },
  { kind: 'floor-lamp', x: 118, y: 336 },
  // The meeting table, the stand-up round it.
  { kind: 'meeting-table', x: 640, y: 418, frontFrom: 0.33 },
  // The sofa on the right, and the fish tank beside it.
  { kind: 'sofa', x: 1000, y: 446 },
  { kind: 'fish-tank', x: 1130, y: 372 },
  // The Avatar Pad, where whoever joins walks in.
  { kind: 'avatar-pad', x: 318, y: 492 },
  // The front corners.
  { kind: 'plant', x: 58, y: 500 },
  { kind: 'plant', x: 1144, y: 500 },
];

// --- The team --------------------------------------------------------------------------------------------------

export type Hair = 'short' | 'crop' | 'bob' | 'bun' | 'curly' | 'long';

export type Look = {
  skin: string;
  hair: Hair;
  hairColour: string;
  shirt: string;
  trousers: string;
};

// The presence colours the editor gives peers (@liveworkspace/settings presence.ts), for the name chips.
export type Person = {
  name: string;
  colour: string;
  status?: string;
  look: Look;
};

// A stop on a walk: where they stand, how long, which way they face, and what they say there.
export type Stop = { x: number; y: number; hold: number; face?: 1 | -1; say?: string };

export type Walker = Person & { kind: 'walk'; stops: readonly Stop[] };

// Someone who stays put: standing, sitting facing you, or sitting with their back to you (at a desk).
export type Stayer = Person & {
  kind: 'stay';
  pose: 'stand' | 'sit' | 'desk';
  x: number;
  y: number;
  face?: 1 | -1;
  // What they say, and when in the loop (seconds from its start, for how long).
  says?: readonly { text: string; at: number; for: number }[];
};

export type Character = Walker | Stayer;

// One loop of the scene, in seconds: everyone's walk comes back to where it began in this time.
export const LOOP = 24;
// Walking pace, in the stage's px per second.
export const PACE = 70;

const SKIN = {
  light: '#f2d3b8',
  warm: '#e0b28c',
  tan: '#c98e62',
  brown: '#9a6440',
  deep: '#6e4429',
} as const;

export const CAST: readonly Character[] = [
  {
    kind: 'stay',
    name: 'Kit',
    status: 'Focusing',
    colour: '#6366f1',
    pose: 'desk',
    x: 232,
    y: 312,
    look: {
      skin: SKIN.warm,
      hair: 'crop',
      hairColour: '#2b2118',
      shirt: '#ef4444',
      trousers: '#334155',
    },
  },
  {
    kind: 'stay',
    name: 'Noor',
    colour: '#14b8a6',
    pose: 'sit',
    x: 612,
    y: 314,
    look: {
      skin: SKIN.brown,
      hair: 'long',
      hairColour: '#1c1410',
      shirt: '#0f766e',
      trousers: '#1e293b',
    },
    says: [{ text: 'Shipped it last night', at: 15.5, for: 3.6 }],
  },
  {
    kind: 'stay',
    name: 'Priya',
    colour: '#8b5cf6',
    pose: 'sit',
    x: 669,
    y: 314,
    look: {
      skin: SKIN.tan,
      hair: 'bun',
      hairColour: '#20150f',
      shirt: '#a855f7',
      trousers: '#312e81',
    },
  },
  {
    kind: 'stay',
    name: 'Sam',
    colour: '#10b981',
    pose: 'stand',
    x: 782,
    y: 384,
    face: -1,
    look: {
      skin: SKIN.deep,
      hair: 'curly',
      hairColour: '#111111',
      shirt: '#22c55e',
      trousers: '#7c5a3a',
    },
    says: [{ text: 'Morning all! Stand-up?', at: 0.6, for: 4.2 }],
  },
  {
    kind: 'stay',
    name: 'Maya',
    colour: '#f59e0b',
    pose: 'sit',
    x: 977,
    y: 429,
    look: {
      skin: SKIN.light,
      hair: 'bob',
      hairColour: '#c2410c',
      shirt: '#f59e0b',
      trousers: '#475569',
    },
    says: [{ text: 'Joining from the sofa', at: 19.6, for: 3.4 }],
  },
  {
    kind: 'walk',
    name: 'Theo',
    colour: '#0ea5e9',
    look: {
      skin: SKIN.light,
      hair: 'short',
      hairColour: '#5b3a1e',
      shirt: '#2563eb',
      trousers: '#1f2937',
    },
    stops: [
      { x: 318, y: 474, hold: 1.2, face: 1 },
      { x: 492, y: 380, hold: 6.5, face: 1, say: 'Coffee first' },
      { x: 318, y: 474, hold: 0.8, face: -1 },
    ],
  },
  {
    kind: 'walk',
    name: 'Leo',
    colour: '#ec4899',
    look: {
      skin: SKIN.warm,
      hair: 'short',
      hairColour: '#111827',
      shirt: '#0ea5e9',
      trousers: '#334155',
    },
    stops: [
      { x: 476, y: 226, hold: 3, face: -1 },
      { x: 1002, y: 214, hold: 6, face: 1, say: 'Anyone for coffee?' },
    ],
  },
  {
    kind: 'walk',
    name: 'Ana',
    colour: '#ef4444',
    look: {
      skin: SKIN.tan,
      hair: 'long',
      hairColour: '#3b2416',
      shirt: '#f97316',
      trousers: '#1e3a8a',
    },
    stops: [
      { x: 1092, y: 484, hold: 2, face: -1 },
      { x: 862, y: 472, hold: 4.5, face: -1, say: 'Got a minute?' },
      { x: 1092, y: 484, hold: 1, face: 1 },
    ],
  },
];
