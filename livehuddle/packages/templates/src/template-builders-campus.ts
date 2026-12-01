// The Company Campus (docs/specs/012-collaboration/virtual-office-template.md "Campus Spaces"): a whole company on one
// site. Offices down the left (desks, a meeting room, a focus room), an auditorium with a Stage across the top, a bar
// and a games room down the right, and a garden between them: a walk along each column of doors, a cross path between
// them meeting the main path at a round fountain plaza, and the main path from the gate up through the plaza to the
// auditorium. Built with campusPlan (template-campus-parts.ts), which runs a path out from every door to its walk.
//
// Spacious by rule (the spec's "Room to walk"): seats side by side are one row or an aisle (two Regular characters,
// 120 px) apart, and the hall's centre aisle is 160 px, so walking past a chair never sits you in it.
//
// The immersive pass (docs/specs/012-collaboration/immersive-templates.md "Company Campus"): the site runs on past the
// gate side, a River across the bottom of the garden with a Bridge carrying the main path, and beyond it a Reception
// and Cafe by the Car Parks where people arrive. A Train Platform runs along the back of the site behind the
// Auditorium, the left walk running up to it through a gate in the back fence. Every desk has its Focus Light, the
// walks are lit after dark, and the trees are maples, cherries, birches and a willow among the oaks.
//
// Drawn at the plan's size and opened out by `roomier` (template-roomy.ts), so a gap between two pieces grows by a
// quarter of the distance between their middles: a path ending at the Bridge stops BRIDGE_H / (2 * TEMPLATE_ROOMY)
// from its middle, so the two meet once opened out.
//
// Pure: takes a centre (cx, cy) and returns a fresh Element[], floors first.

import type { Element } from '@livehuddle/document';
import type { OfficePiece } from './template-office-parts';
import { TEMPLATE_ROOMY } from './template-roomy';
import {
  campusPlan,
  FENCE,
  fencedLawn,
  ONTO,
  PATH,
  plaza,
  plazaReach,
  REACH_SIDE,
  run,
  type CampusRoom,
} from './template-campus-parts';

const W = 2560;
// The garden down to the river, then the arrivals beyond it (the Reception and Cafe, the Car Parks) to the gate.
const H = 2000;
const MID = W / 2;
const GATE = 72;
// The street outside the gate: a Road's default width, a step clear of the fence.
const STREET_GAP = 16;
const STREET_H = 136;

// The River across the bottom of the garden, below every room of the two columns, and the Bridge carrying the main
// path over it, its ends on the banks (water-and-transport.md "Bridge").
const RIVER_Y = 1350;
const RIVER_H = 160;
const RIVER_MID = RIVER_Y + RIVER_H / 2;
const BRIDGE_W = 96;
const BRIDGE_H = 240;
// Where the main path stops either side of the Bridge, drawn so they meet once the plan opens out.
const BRIDGE_REACH = BRIDGE_H / (2 * TEMPLATE_ROOMY) + 2;
// The Train Platform behind the back fence: its platform along the far side, its track by the fence
// (water-and-transport.md "Train Line"), a platform deep enough for the Station's Signpost.
const TRAIN_H = 240;
const TRAIN_Y = -16 - TRAIN_H;
// The back gate the left walk runs up through to the platform.
const BACK_GATE = 60;

// The two columns of rooms, and the walks REACH_SIDE out from their doors.
const LEFT_X = 60;
const COLUMN_W = 500;
const RIGHT_X = 2000;
const LEFT_WALK = LEFT_X + COLUMN_W + REACH_SIDE;
const RIGHT_WALK = RIGHT_X - REACH_SIDE - PATH;
// The auditorium across the top between the walks, its door down the main path.
const HALL = { x: MID - 480, y: 60, w: 960, h: 600 };
// The fountain plaza on the main path, where the cross path meets it.
const CROSS_Y = 960;
const PLAZA_D = 300;
const PLAZA_IN = plazaReach(PLAZA_D);

// The hall's seats: two rows of four either side of a 160 px aisle up from the door, 120 px between the rows.
const LEFT_SEATS = [90, 168, 246, 324];
const RIGHT_SEATS = LEFT_SEATS.map((x) => x + 470);
const ROWS = [290, 494];

// A desk with its Focus Light on its far corner (docs/specs/009-elements/team-pieces.md "Focus Light").
const lit = (x: number, y: number, facing: 'n' | 's'): OfficePiece[] => [
  { kind: 'desk', x, y, facing },
  { kind: 'focus-light', x: x + 86, y: facing === 'n' ? y + 4 : y + 70 },
];

// The Reception and Cafe past the river, by the Car Parks: its Door on the main path.
const RECEPTION = { x: 360, y: 1580, w: 760, h: 380 };

const ROOMS: CampusRoom[] = [
  {
    name: 'Desks',
    x: LEFT_X,
    y: 60,
    w: COLUMN_W,
    h: 640,
    door: { side: 'e', at: 320, sign: -1 },
    // Windows in its outside walls (docs/specs/009-elements/room-builder.md "Window").
    windows: [
      { side: 'w', at: 160 },
      { side: 'w', at: 480 },
    ],
    pieces: [
      // Two islands of four desks, 120 px apart, and the way in from the door clear to both; the far island stands
      // off the back wall for a walk behind its chairs. Each desk has its Focus Light.
      ...lit(40, 96, 'n'),
      ...lit(176, 96, 'n'),
      ...lit(40, 208, 's'),
      ...lit(176, 208, 's'),
      ...lit(40, 400, 'n'),
      ...lit(176, 400, 'n'),
      ...lit(40, 512, 's'),
      ...lit(176, 512, 's'),
      // The team's work on the back wall over the far island and a Diagram Board beside it; the bookshelf and the water
      // cooler on the side wall either side of the door.
      { kind: 'plan-board', x: 40, y: 4, w: 224 },
      { kind: 'diagram-board', x: 320, y: 4, w: 150, variant: 'small' },
      { kind: 'water-cooler', x: 440, y: 124, facing: 'e' },
      { kind: 'bookshelf', x: 368, y: 390, facing: 'w' },
      { kind: 'plant', x: 430, y: 540 },
    ],
  },
  {
    name: 'Meeting Room',
    x: LEFT_X,
    y: 760,
    w: COLUMN_W,
    h: 280,
    door: { side: 'e', at: 140, sign: -1 },
    windows: [{ side: 'w', at: 140 }],
    pieces: [
      { kind: 'screen', x: 140, y: 4, w: 106 },
      // A Diagram Board beside the Screen to think on together (docs/specs/009-elements/app-boards.md).
      { kind: 'diagram-board', x: 360, y: 4, w: 120, variant: 'small' },
      { kind: 'meeting-table', x: 120, y: 74 },
      { kind: 'table-lamp', x: 218, y: 134 },
      { kind: 'plant', x: 20, y: 186 },
    ],
  },
  {
    name: 'Focus Room',
    x: LEFT_X,
    y: 1100,
    w: COLUMN_W,
    h: 220,
    door: { side: 'e', at: 110, sign: -1 },
    windows: [{ side: 'w', at: 110 }],
    pieces: [
      { kind: 'bookshelf', x: 40, y: 40 },
      { kind: 'desk', x: 200, y: 60, facing: 's' },
      // Its Desk Lamp on the desk's far corner (docs/specs/009-elements/office-amenities.md "Lamps").
      { kind: 'desk-lamp', x: 282, y: 124 },
      { kind: 'plant', x: 340, y: 44 },
    ],
  },
  {
    name: 'Auditorium',
    ...HALL,
    // Its Double Door's path runs straight down onto the fountain plaza (room-builder.md "Door types").
    door: {
      side: 's',
      at: HALL.w / 2,
      sign: 1,
      reach: CROSS_Y - PLAZA_IN - HALL.y - HALL.h - PATH / 2,
      variant: 'double',
    },
    windows: [
      { side: 'w', at: 300 },
      { side: 'w', at: 480 },
      { side: 'e', at: 300 },
      { side: 'e', at: 480 },
    ],
    pieces: [
      { kind: 'stage', x: 260, y: 48, w: 440, h: 150, stageCameras: true },
      // The speaker's Podium on the stage (docs/specs/009-elements/venue-pieces.md "Podium").
      { kind: 'podium', x: 600, y: 84 },
      { kind: 'screen', x: 40, y: 44, w: 176 },
      ...ROWS.flatMap((y) =>
        [...LEFT_SEATS, ...RIGHT_SEATS].map((x) => ({
          kind: 'chair' as const,
          x,
          y,
          facing: 's' as const,
        })),
      ),
      { kind: 'plant', x: 890, y: 60 },
      // A Floor Lamp in each back corner, lighting the big room at its edges.
      { kind: 'floor-lamp', x: 16, y: 440 },
      { kind: 'floor-lamp', x: HALL.w - 64, y: 440 },
    ],
  },
  {
    name: 'Bar',
    x: RIGHT_X,
    y: 60,
    w: COLUMN_W,
    h: 620,
    door: { side: 'w', at: 310, sign: -1 },
    windows: [
      { side: 'e', at: 160 },
      { side: 'e', at: 460 },
    ],
    pieces: [
      // The bar along the back with its stools, a clear band in front of them, and a lounge at the front.
      { kind: 'drinks-cabinet', x: 40, y: 40 },
      { kind: 'bar', x: 140, y: 40 },
      { kind: 'drinks-fridge', x: 400, y: 36 },
      ...[160, 220, 280, 340].map((x) => ({ kind: 'bar-stool' as const, x, y: 170 })),
      { kind: 'jukebox', x: 430, y: 290, facing: 'e' },
      { kind: 'rug', x: 200, y: 420, variant: 'persian' },
      { kind: 'sofa', x: 224, y: 440, facing: 'n' },
      { kind: 'chair', x: 142, y: 448, facing: 'w' },
      // A Floor Lamp at the sofa's end.
      { kind: 'floor-lamp', x: 384, y: 420 },
      { kind: 'plant', x: 30, y: 530 },
      { kind: 'plant', x: 440, y: 540 },
    ],
  },
  {
    name: 'Games Room',
    x: RIGHT_X,
    y: 740,
    w: COLUMN_W,
    h: 540,
    door: { side: 'w', at: 270, sign: -1 },
    windows: [
      { side: 'e', at: 140 },
      { side: 'e', at: 400 },
    ],
    pieces: [
      { kind: 'fireplace', x: 20, y: 40 },
      // The dog's bed by the fire (docs/specs/009-elements/workday-pieces.md "Pet Bed and its dog"), above the way in.
      { kind: 'pet-bed', x: 30, y: 166 },
      // The table out in the floor, room to play round it; the two arcade machines side by side against the back
      // wall in the far corner, facing the room, their full depth on the floor (3d-engine.md "Block models").
      { kind: 'ping-pong-table', x: 150, y: 170 },
      { kind: 'arcade-machine', x: 340, y: 40 },
      { kind: 'arcade-machine', x: 420, y: 40 },
      { kind: 'rug', x: 160, y: 360, variant: 'kilim' },
      { kind: 'sofa', x: 184, y: 380, facing: 'n' },
      { kind: 'chair', x: 342, y: 380, facing: 'e' },
      { kind: 'floor-lamp', x: 124, y: 370 },
      { kind: 'plant', x: 20, y: 440 },
    ],
  },
  {
    name: 'Reception',
    ...RECEPTION,
    // Its Door on the main path, a step up from the bridge (docs/specs/009-elements/workday-pieces.md
    // "Reception Desk").
    door: { side: 'e', at: 190, sign: -1, reach: MID - PATH / 2 - RECEPTION.x - RECEPTION.w },
    windows: [
      { side: 'w', at: 190 },
      { side: 's', at: 200 },
      { side: 's', at: 520 },
    ],
    pieces: [
      // The front desk facing whoever walks in, a Fish Tank to watch while you wait, and the cafe's counter with its
      // Coffee Machine along the back wall.
      { kind: 'kitchen-counter', x: 40, y: 84 },
      { kind: 'coffee-machine', x: 168, y: 50 },
      { kind: 'fridge', x: 256, y: 36 },
      { kind: 'fish-tank', x: 344, y: 44 },
      { kind: 'reception-desk', x: 470, y: 80 },
      // Two cafe tables, a Table Lamp on each, for a coffee with a visitor.
      { kind: 'meeting-table', x: 40, y: 186 },
      { kind: 'table-lamp', x: 138, y: 246 },
      { kind: 'meeting-table', x: 330, y: 186 },
      { kind: 'table-lamp', x: 428, y: 246 },
      // The Directory inside, by the door: every room on the site, and a Walk There to each.
      { kind: 'directory', x: 640, y: 260 },
      { kind: 'plant', x: 690, y: 40 },
    ],
  },
];

// The back fence, a gate in it where the left walk runs up to the Station.
const BACK_FENCE: OfficePiece[] = [
  run('garden-fence', 0, 0, LEFT_WALK - BACK_GATE / 2 + PATH / 2 - 30, FENCE),
  run('garden-fence', LEFT_WALK + PATH / 2 + 60, 0, W - LEFT_WALK - PATH / 2 - 60, FENCE),
];

// The lawn and its fence, the back run swapped for one with the Station's gate.
const LAWN = fencedLawn(W, H, MID - GATE, MID + GATE).filter((_, i) => i !== 1);

const BELOW = RIVER_MID + BRIDGE_REACH;
const ARRIVALS = RIVER_Y + RIVER_H;

const GARDEN: OfficePiece[] = [
  ...LAWN,
  ...BACK_FENCE,
  // The Train Platform behind the back fence, the only train line on the tab; the left walk runs up to it through the
  // back gate, and across the track you stand on the platform (water-and-transport.md "Train Line").
  { kind: 'train-line', x: 0, y: TRAIN_Y, w: W, h: TRAIN_H, variant: 'platform' },
  // The cross path in two halves, each ending on a walk and at the plaza's rim, then the walks over their ends, the
  // main path from the plaza to the Bridge and on from it to the gate, and the plaza over them all.
  run('garden-path', LEFT_WALK + ONTO, CROSS_Y - PATH / 2, MID - PLAZA_IN - LEFT_WALK - ONTO, PATH),
  run(
    'garden-path',
    MID + PLAZA_IN,
    CROSS_Y - PATH / 2,
    RIGHT_WALK + PATH - ONTO - MID - PLAZA_IN,
    PATH,
  ),
  run('garden-path', LEFT_WALK, TRAIN_Y + TRAIN_H, PATH, 1262 - TRAIN_Y - TRAIN_H),
  run('garden-path', RIGHT_WALK, 330, PATH, 730),
  run(
    'garden-path',
    MID - PATH / 2,
    CROSS_Y + PLAZA_IN,
    PATH,
    RIVER_MID - BRIDGE_REACH - CROSS_Y - PLAZA_IN,
  ),
  run('garden-path', MID - PATH / 2, BELOW, PATH, H - BELOW),
  plaza(MID, CROSS_Y, PLAZA_D),
  // The River across the bottom of the garden (ducks come to it: wildlife.md), and the Bridge over it on the main path.
  { kind: 'river', x: FENCE, y: RIVER_Y, w: W - 2 * FENCE, h: RIVER_H },
  { kind: 'bridge', x: MID - BRIDGE_W / 2, y: RIVER_MID - BRIDGE_H / 2, w: BRIDGE_W, h: BRIDGE_H },
  // The Station: its Signpost and two Lampposts on the platform.
  { kind: 'signpost', x: LEFT_WALK + 120, y: TRAIN_Y + 10 },
  { kind: 'lamppost', x: 360, y: TRAIN_Y + 4 },
  { kind: 'lamppost', x: 1700, y: TRAIN_Y + 4 },
  // The fountain in the middle of the plaza, a bench facing it from either side above the cross path, a Lamppost either
  // side of the main path below it, and a Chess Table on the lawn beside it.
  { kind: 'fountain', x: MID - 68, y: CROSS_Y - 60 },
  { kind: 'tree', x: 880, y: 690, w: 96, variant: 'cherry' },
  { kind: 'bench', x: 1000, y: 770, facing: 'w' },
  { kind: 'bench', x: MID + PLAZA_D / 2 + 14, y: 770, facing: 'e' },
  { kind: 'tree', x: 1600, y: 690, w: 96, variant: 'cherry' },
  { kind: 'lamppost', x: MID - PATH / 2 - 132, y: 1010 },
  { kind: 'lamppost', x: MID + PATH / 2 + 60, y: 1010 },
  { kind: 'chess-table', x: 1410, y: 1190 },
  // A Signpost at each walk's junction with the cross path, its arrows walking you to the nearest rooms
  // (docs/specs/009-elements/team-pieces.md "Signpost").
  { kind: 'signpost', x: LEFT_WALK + PATH + 14, y: 780 },
  { kind: 'signpost', x: RIGHT_WALK - 134, y: 780 },
  // Below it, left: a picnic table and a pond; right: a garden umbrella, a hammock and the two Team Gardens by the
  // Games Room (docs/specs/009-elements/gathering-pieces.md "Team Garden").
  { kind: 'picnic-table', x: 790, y: 1040 },
  { kind: 'pond', x: 800, y: 1230, w: 200, h: 100 },
  { kind: 'tree', x: 1040, y: 1110, w: 80, variant: 'maple' },
  { kind: 'garden-umbrella', x: 1460, y: 1020 },
  { kind: 'hammock', x: 1620, y: 1040 },
  { kind: 'garden-bed', x: 1620, y: 1180 },
  { kind: 'garden-bed', x: 1810, y: 1180 },
  // Bollard Lights lining the main path down to the bridge, a Lantern either side of each end of the Bridge
  // (outdoor-lights.md).
  ...[1140, 1250].flatMap((y) => [
    { kind: 'bollard-light' as const, x: MID - PATH / 2 - 44, y },
    { kind: 'bollard-light' as const, x: MID + PATH / 2 + 20, y },
  ]),
  ...[RIVER_Y - 56, ARRIVALS + 8].flatMap((y) => [
    { kind: 'lantern' as const, x: MID - BRIDGE_W / 2 - 44, y },
    { kind: 'lantern' as const, x: MID + BRIDGE_W / 2 + 12, y },
  ]),
  // Across the river: a willow on the left bank by the Reception, a birch on the right, and the arrivals.
  { kind: 'tree', x: 100, y: ARRIVALS + 20, w: 112, variant: 'willow' },
  { kind: 'tree', x: 2330, y: ARRIVALS + 30, w: 96, variant: 'birch' },
  { kind: 'outdoor-plant', x: 160, y: 1860 },
  // Bollards on down the main path to the gate.
  ...[1640, 1860].map((y) => ({ kind: 'bollard-light' as const, x: MID - PATH / 2 - 44, y })),
  ...[1640, 1740].map((y) => ({ kind: 'bollard-light' as const, x: MID + PATH / 2 + 20, y })),
  // By the gate: two Bike Racks and the two Car Parks to its right, Street Lamps behind their kerb, clear of every bay
  // and of the joint between the two (docs/specs/009-elements/venue-pieces.md "In the templates").
  { kind: 'bike-rack', x: 1420, y: 1560 },
  { kind: 'bike-rack', x: 1420, y: 1660 },
  { kind: 'car-park', x: 1640, y: 1780 },
  { kind: 'car-park', x: 1940, y: 1780 },
  { kind: 'street-lamp', x: 1594, y: 1572 },
  { kind: 'street-lamp', x: 1888, y: 1572 },
  { kind: 'street-lamp', x: 2178, y: 1572 },
  { kind: 'street-lamp', x: 2470, y: 1720 },
  { kind: 'tree', x: 1700, y: 1560, w: 96, variant: 'maple' },
  { kind: 'outdoor-plant', x: 2000, y: 1600 },
  // The street along the front, just outside the gate, the odd car driving by (docs/specs/009-elements/road.md), a
  // Street Lamp on its kerb either side of the gate.
  { kind: 'road', x: 0, y: H + STREET_GAP, w: W, h: STREET_H },
  // Across the street: a Bus Stop its bus pulls in at, and a Food Truck that opens for lunch
  // (docs/specs/009-elements/water-and-transport.md).
  { kind: 'bus-stop', x: 1700, y: H + STREET_GAP + STREET_H + 10 },
  { kind: 'food-truck', x: 860, y: H + STREET_GAP + STREET_H + 10 },
  // A tree in the top right corner between the auditorium and the bar.
  { kind: 'tree', x: 1850, y: 60, w: 96 },
  // The Directory just inside the gate: every room on the site, and a Walk There to each.
  { kind: 'directory', x: MID + 50, y: H - 172 },
];

export function buildCompanyCampus(cx: number, cy: number): Element[] {
  return campusPlan(cx, cy, {
    width: W,
    height: H,
    rooms: ROOMS,
    open: GARDEN,
    // In the Auditorium, the company's meeting place, in the aisle between its first two rows, facing the stage.
    arrival: {
      dx: 0,
      dy: -246 - (H - 1380) / 2,
    },
  });
}
