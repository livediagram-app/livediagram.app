// The Hotel and Suites (docs/specs/012-collaboration/virtual-office-template.md "Spaces with floors"): a hotel on three
// floors, one tab each, joined by named Elevators.
//
// - Lobby (the first tab, Marble): a Lobby Bar, a Ballroom with a Stage, a Business Centre and a Library Lounge round
//   an open lobby with a reception, sofas on rugs, four Columns and the Lobby Lift; the Avatar Pad at the front door.
// - Suites (Carpet): six suites of three kinds either side of a corridor (template-builders-hotel-suites.ts), the
//   Suites Lift, a Directory and an Avatar Pad at its end.
// - Rooftop (Decking): a Rooftop Bar, a Spa Room of two Office Pods, a terrace of umbrellas, hammocks and a garden
//   round a Swimming Pool, the Rooftop Lift, a Directory and an Avatar Pad.
//
// Indoors, every room's Door opens onto the floor's open lobby or corridor (campusPlan, IndoorRoom). Each builder is
// pure: it takes a centre (cx, cy) and returns a fresh Element[], floors first.

import type { Element } from '@livehuddle/document';
import type { OfficePiece } from './template-office-parts';
import { campusPlan, type IndoorRoom } from './template-campus-parts';
import { against, outside, standAt } from './template-3d-place';
import { hangSized } from './template-place-parts';
import { withExtraDoors } from './template-new-parts';

export { buildHotelSuites } from './template-builders-hotel-suites';

const lift = (x: number, y: number, label: string): OfficePiece => ({
  kind: 'elevator',
  x,
  y,
  label,
});

const stools = (xs: readonly number[], y: number): OfficePiece[] =>
  xs.map((x) => ({ kind: 'bar-stool' as const, x, y }));

const seats = (xs: readonly number[], ys: readonly number[]): OfficePiece[] =>
  ys.flatMap((y) => xs.map((x) => ({ kind: 'chair' as const, x, y, facing: 's' as const })));

// --- Lobby -------------------------------------------------------------------------------

const LOBBY_W = 2300;
// The lobby's floor, then the Front Entrance below it (Batch 6 note 19): a porch whose Revolving Door is the hotel's way
// in, its inner door onto the lobby.
const LOBBY_FLOOR_H = 1560;
const PORCH = { w: 400, h: 260 };
const LOBBY_H = LOBBY_FLOOR_H + PORCH.h;
// The Ballroom grows for twenty-four chairs (immersive-templates-more.md "Hotel and Suites"); the lobby below it moves
// down with it.
const BALLROOM = { x: 700, y: 60, w: 860, h: 860 };
const DY = 260;
const BAR = { x: 60, y: 60, w: 650, h: 860 };
const BUSINESS = { x: 1550, y: 60, w: 690, h: 480 };
const LIBRARY = { x: 1640, y: 640 + DY, w: 600, h: 440 };

// A Meeting Table as a lounge table, its seats its own, with a Table Lamp on it.
const loungeTable = (x: number, y: number): OfficePiece[] => [
  { kind: 'meeting-table', x, y, w: 200 },
  standAt('table-lamp', x + 150, y + 50),
];

const LOBBY_ROOMS: IndoorRoom[] = [
  {
    name: 'Front Entrance',
    x: LOBBY_W / 2 - PORCH.w / 2,
    y: LOBBY_FLOOR_H,
    ...PORCH,
    indoor: true,
    door: { side: 's', at: PORCH.w / 2, sign: 1, variant: 'revolving' },
    // The Directory just inside the front door (avatar-pad.md "Where a Space's pad stands"), a plant across from it.
    pieces: [
      { kind: 'plant', x: 40, y: 100 },
      { kind: 'directory', x: PORCH.w - 110, y: 80 },
    ],
  },
  {
    name: 'Lobby Bar',
    ...BAR,
    indoor: true,
    door: { side: 's', at: 325, sign: 1 },
    // Windows in the building's outside walls (docs/specs/009-elements/room-builder.md "Window").
    windows: [
      { side: 'w', at: 220 },
      { side: 'w', at: 440 },
      { side: 'w', at: 680 },
    ],
    pieces: [
      { kind: 'bar', x: 40, y: 40 },
      { kind: 'drinks-cabinet', x: 300, y: 36 },
      { kind: 'drinks-fridge', x: 410, y: 36 },
      ...stools([60, 120, 180, 240], 170),
      // The Jukebox at the end of the bar, a sofa on its rug with a Floor Lamp at its end.
      against('jukebox', 'n', 570, BAR),
      { kind: 'rug', x: 280, y: 330 },
      { kind: 'sofa', x: 304, y: 350, facing: 'n' },
      standAt('floor-lamp', 500, 380),
      // Two lounge tables, each with its lamp.
      ...loungeTable(30, 600),
      ...loungeTable(350, 600),
    ],
  },
  {
    name: 'Ballroom',
    ...BALLROOM,
    indoor: true,
    door: { side: 's', at: 430, sign: 1, variant: 'double' },
    windows: [{ side: 'n', at: 760 }],

    pieces: [
      { kind: 'stage', x: 250, y: 48, stageCameras: true },
      // The Stage Curtains at the back of the stage, the Podium before them, Balloons either side.
      { kind: 'stage-curtains', x: 250, y: 40 },
      { kind: 'podium', x: 520, y: 92 },
      standAt('balloons', 210, 140),
      standAt('balloons', 650, 140),
      { kind: 'screen', x: 40, y: 44, w: 140 },
      // Three rows of four either side of a 160 px aisle up from the door.
      ...seats([40, 118, 196, 274], [280, 484, 688]),
      ...seats([510, 588, 666, 744], [280, 484, 688]),
      // A Floor Lamp in each back corner.
      standAt('floor-lamp', 40, 830),
      standAt('floor-lamp', 820, 830),
    ],
  },
  {
    name: 'Business Centre',
    ...BUSINESS,
    indoor: true,
    door: { side: 's', at: 560, sign: 1 },
    windows: [
      { side: 'n', at: 400 },
      { side: 'e', at: 400 },
    ],
    pieces: [
      // The print corner on the back wall, two desks below it with a Desk Lamp each, the Diagram Board on the
      // Ballroom's wall, and the meeting table under the Screen.
      { kind: 'copier', x: 40, y: 40 },
      { kind: 'printer', x: 170, y: 44 },
      hangSized('diagram-board', 'w', 220, BUSINESS, 'small'),
      { kind: 'desk', x: 120, y: 300, facing: 'n' },
      { kind: 'desk', x: 256, y: 300, facing: 'n' },
      standAt('desk-lamp', 210, 340),
      standAt('desk-lamp', 346, 340),
      { kind: 'meeting-table', x: 420, y: 150 },
      hangSized('screen', 'n', 580, BUSINESS, 'small'),
      { kind: 'plant', x: 610, y: 380 },
    ],
  },
  {
    name: 'Library Lounge',
    ...LIBRARY,
    indoor: true,
    door: { side: 'w', at: 180, sign: 1 },
    windows: [{ side: 'e', at: 120 }],
    pieces: [
      ...[110, 240, 370].map((x) => ({ kind: 'bookshelf' as const, x, y: 40 })),
      // A sofa on its rug facing the fire on the right wall, a Floor Lamp at its end.
      { kind: 'rug', x: 190, y: 150 },
      { kind: 'sofa', x: 240, y: 150, facing: 'w' },
      { kind: 'fireplace', x: 450, y: 160 },
      standAt('floor-lamp', 200, 130),
      // A Reading Nook in the corner and a Chess Table between it and the door.
      against('reading-nook', 's', 120, LIBRARY),
      standAt('chess-table', 520, 370),
    ],
  },
];

const LOBBY_FLOOR: OfficePiece[] = [
  // The reception: a Reception Desk facing the front door, its bell for arrivals, a plant either side, and the lobby's
  // Fish Tank beside it (docs/specs/009-elements/workday-pieces.md, fish-tank.md).
  { kind: 'reception-desk', x: 1000, y: 880 + DY },
  { kind: 'plant', x: 910, y: 890 + DY },
  { kind: 'plant', x: 1234, y: 890 + DY },
  { kind: 'fish-tank', x: 1330, y: 880 + DY },
  // Sofas on Persian rugs to wait on, a Floor Lamp at each end of each.
  { kind: 'rug', x: 310, y: 840 + DY, variant: 'persian' },
  { kind: 'sofa', x: 364, y: 880 + DY, facing: 'n' },
  { kind: 'rug', x: 310, y: 1080 + DY, variant: 'persian' },
  { kind: 'sofa', x: 364, y: 1100 + DY, facing: 's' },
  ...[880, 1100].flatMap((y) => [
    standAt('floor-lamp', 330, y + DY + 30),
    standAt('floor-lamp', 550, y + DY + 30),
  ]),
  // Two pairs of columns either side of the way in from the front door, past the reception
  // (docs/specs/009-elements/venue-pieces.md "In the templates").
  ...[700, 860, 1276, 1436].map((x) => ({ kind: 'column' as const, x, y: 1010 + DY })),
  // The hotel's photos and two large Posters on the Ballroom's lobby wall.
  outside('photo-wall', BALLROOM, 's', 150),
  outside('poster', BALLROOM, 's', 640, { variant: 'large-portrait' }),
  outside('poster', BALLROOM, 's', 760, { variant: 'large-portrait' }),
  // The Lobby Lift, by the bar.
  lift(80, 1000 + DY, 'Lobby Lift'),
  // The Stairs beside the lift (docs/specs/009-elements/stairs.md "In the templates"), open floor below them to step
  // off onto.
  { kind: 'stairs', x: 210, y: 1000 + DY },
  { kind: 'plant', x: 2160, y: 1140 + DY },
];

export function buildHotelLobby(cx: number, cy: number): Element[] {
  const plan = campusPlan(cx, cy, {
    width: LOBBY_W,
    height: LOBBY_H,
    rooms: LOBBY_ROOMS,
    open: LOBBY_FLOOR,
    // In the lobby, before the reception desk, between the columns and the Directory.
    arrival: {
      dx: -68,
      dy: 476 + DY / 2 - PORCH.h / 2,
    },
  });
  return withExtraDoors(plan, [{ room: 'Front Entrance', side: 'n', at: PORCH.w / 2 }]);
}

// --- Rooftop -----------------------------------------------------------------------------

const ROOF_W = 2120;
const ROOF_H = 1100;
const ROOF_BAR = { x: 60, y: 60, w: 560, h: 520 };
// The Spa Room grows 120 px wider for its Weight Bench (immersive-templates-more.md "Hotel and Suites").
const SPA = { x: 1380, y: 60, w: 680, h: 400 };
const POOL = { x: 700, y: 120, w: 600, h: 200 };

const ROOF_ROOMS: IndoorRoom[] = [
  {
    name: 'Rooftop Bar',
    ...ROOF_BAR,
    indoor: true,
    door: { side: 's', at: 140, sign: 1 },
    windows: [{ side: 'w', at: 260 }],
    pieces: [
      { kind: 'bar', x: 40, y: 40 },
      { kind: 'drinks-fridge', x: 300, y: 36 },
      ...stools([60, 120, 180, 240], 170),
      // A Small Screen on the back wall with the Karaoke Mic before it (gathering-pieces.md "Karaoke Mic").
      against('screen', 'n', 470, ROOF_BAR, { variant: 'small' }),
      standAt('karaoke-mic', 500, 230),
      against('jukebox', 'e', 330, ROOF_BAR),
      { kind: 'rug', x: 200, y: 320 },
      { kind: 'sofa', x: 224, y: 340, facing: 'n' },
      standAt('floor-lamp', 410, 400),
    ],
  },
  {
    name: 'Spa Room',
    ...SPA,
    indoor: true,
    door: { side: 's', at: 280, sign: 1 },
    windows: [
      { side: 'n', at: 140 },
      { side: 'e', at: 220 },
    ],
    pieces: [
      { kind: 'office-pod', x: 40, y: 150 },
      { kind: 'office-pod', x: 224, y: 150 },
      // A treadmill in the corner, which shows you as On a Break while you walk it, the Weight Bench beside it.
      { kind: 'treadmill', x: 416, y: 160 },
      standAt('weight-bench', 590, 230, 'w'),
      // A Fish Tank to watch and a Floor Lamp.
      standAt('fish-tank', 480, 100),
      standAt('floor-lamp', 620, 100),
      { kind: 'plant', x: 300, y: 44 },
    ],
  },
];

// A Lantern at each corner of the pool (outdoor-lights.md).
const poolLanterns = (): OfficePiece[] =>
  [
    [POOL.x - 30, POOL.y - 10],
    [POOL.x + POOL.w + 30, POOL.y - 10],
    [POOL.x - 30, POOL.y + POOL.h + 10],
    [POOL.x + POOL.w + 30, POOL.y + POOL.h + 10],
  ].map(([x, y]) => standAt('lantern', x!, y!));

const TERRACE: OfficePiece[] = [
  // The rooftop pool between the two rooms, planters at its ends (docs/specs/009-elements/venue-pieces.md).
  { kind: 'swimming-pool', ...POOL },
  { kind: 'outdoor-plant', x: 700, y: 360 },
  { kind: 'outdoor-plant', x: 1228, y: 360 },
  ...poolLanterns(),
  // Two palms in planters.
  standAt('tree', 1440, 600, 'n', { variant: 'palm' }),
  standAt('tree', 1990, 820, 'n', { variant: 'palm' }),
  // Umbrellas and hammocks across the terrace, Festoon Lights strung behind the umbrellas.
  standAt('festoon-lights', 860, 560),
  { kind: 'garden-umbrella', x: 700, y: 640 },
  { kind: 'garden-umbrella', x: 900, y: 640 },
  { kind: 'hammock', x: 1150, y: 860 },
  { kind: 'hammock', x: 1450, y: 860 },
  { kind: 'outdoor-plant', x: 1960, y: 980 },
  // A fire pit ringed by three Benches facing it, Festoon Lights behind the top one.
  standAt('festoon-lights', 1200, 540),
  standAt('bench', 1200, 640, 'n'),
  standAt('bench', 1060, 750, 'w'),
  standAt('bench', 1340, 750, 'e'),
  standAt('campfire', 1200, 750),
  // A Ping-Pong Table on the terrace, past the Spa Room's way out (docs/specs/009-elements/social-pieces.md).
  { kind: 'ping-pong-table', x: 1790, y: 580 },
  // The Stairs right of the Rooftop Bar's way out and its sign, the lift lobby below them.
  { kind: 'stairs', x: 370, y: 600 },
  // The lift and the Directory beside it.
  lift(60, 880, 'Rooftop Lift'),
  { kind: 'directory', x: 200, y: 890 },
  // The floor's Avatar Pad, past the Directory, under the Rooftop Bar.
  { kind: 'avatar-pad', x: 300, y: 920 },
];

export function buildHotelRooftop(cx: number, cy: number): Element[] {
  return campusPlan(cx, cy, {
    width: ROOF_W,
    height: ROOF_H,
    rooms: ROOF_ROOMS,
    open: TERRACE,
  });
}
