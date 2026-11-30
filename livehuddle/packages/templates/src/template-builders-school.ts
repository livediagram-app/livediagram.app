// The School Quad (docs/specs/012-collaboration/virtual-office-template.md "Campus Spaces"): a lecture hall across the
// top, two classrooms down the left, a library and a canteen down the right, round a grassy quad. A walk runs down
// each side past the classroom and library doors, a walk across the top meets the lecture hall's door, and a walk
// across the bottom meets the main path from the gate at a round fountain plaza. Built with campusPlan
// (template-campus-parts.ts), spacious by the same rule as the other campuses.
//
// The immersive pass (docs/specs/012-collaboration/immersive-templates.md "School Quad"): the side rooms grow to take a
// teacher's desk, a Diagram Board, a timetable and posters, the Library its reading corner and the Canteen its kitchen;
// the quad gains a school garden, Chess Tables and Lampposts round its walk, and a Road with the school bus's stop
// runs past the gate. The lawn runs on below the side rooms to a pond, a hammock and the gate's arrivals.
//
// Pure: it takes a centre (cx, cy) and returns a fresh Element[], floors first.

import type { Element } from '@livehuddle/document';
import type { OfficePiece } from './template-office-parts';
import { against } from './template-3d-place';
import {
  campusPlan,
  fencedLawn,
  ONTO,
  PATH,
  plaza,
  plazaReach,
  REACH_END,
  REACH_SIDE,
  run,
  type CampusRoom,
} from './template-campus-parts';

const W = 2780;
const H = 1660;
const MID = W / 2;
const GATE = 72;
const SIDE_W = 700;
const SIDE_H = 640;
const LEFT_X = 60;
const RIGHT_X = W - 60 - SIDE_W;
// The second row of side rooms, a step below the first.
const LOWER_Y = 760;
// The walks down each side, REACH_SIDE out from the side rooms' walls.
const LEFT_WALK = LEFT_X + SIDE_W + REACH_SIDE;
const RIGHT_WALK = RIGHT_X - REACH_SIDE - PATH;
// The lecture hall, and the walk across the top just below its door.
const HALL = { x: MID - 380, y: 60, w: 760, h: 600 };
const TOP_WALK = HALL.y + HALL.h + REACH_END;
// The walk across the bottom, and the fountain plaza where the main path from the gate meets it.
const BOTTOM_WALK = 1100;
const PLAZA_D = 300;
const PLAZA_Y = BOTTOM_WALK + PATH / 2;
const PLAZA_IN = plazaReach(PLAZA_D);
// The side walks run on past the bottom walk to the lower rooms' doors.
const WALK_END = LOWER_Y + 600;
// A side room's door, low on its wall, clear of its desks and tables.
const SIDE_DOOR = 520;
// The street outside the gate (docs/specs/009-elements/road.md), a step clear of the fence.
const STREET_GAP = 16;
const STREET_H = 136;
// The quad's pieces were drawn for a site 480 px narrower: this moves them to the middle of this one.
const Q = 240;

const SIDE = { w: SIDE_W, h: SIDE_H };

// A row of chairs facing the stage up the hall.
const seats = (xs: readonly number[], ys: readonly number[]): OfficePiece[] =>
  ys.flatMap((y) => xs.map((x) => ({ kind: 'chair' as const, x, y, facing: 's' as const })));

// Desks in a row, their sitters facing the front of the room (its Screen and Diagram Board).
const deskRow = (xs: readonly number[], y: number): OfficePiece[] =>
  xs.map((x) => ({ kind: 'desk' as const, x, y, facing: 's' as const }));

// A desk with a Desk Lamp on its far corner (office-amenities.md "Lamps"), as the Focus Light stands on a team's.
const lampDesk = (x: number, y: number, facing: 'n' | 's'): OfficePiece[] => [
  { kind: 'desk', x, y, facing },
  { kind: 'desk-lamp', x: x + 80, y: facing === 'n' ? y + 4 : y + 64 },
];

// A classroom: a Diagram Board and a Screen on the front wall with the Clock, two rows of three desks facing them, the
// teacher's desk with its Desk Lamp facing the class, the timetable on a Calendar Wall, three Posters between the
// windows and a Bookshelf on the back wall. Classroom A keeps its class pet in a Fish Tank.
function classroom(name: string, y: number, pet: boolean): CampusRoom {
  return {
    name,
    x: LEFT_X,
    y,
    w: SIDE_W,
    h: SIDE_H,
    door: { side: 'e', at: SIDE_DOOR, sign: -1 },
    // Windows in its outside walls (docs/specs/009-elements/room-builder.md "Window").
    windows: [
      { side: 'w', at: 120 },
      { side: 'w', at: 560 },
    ],
    pieces: [
      { kind: 'diagram-board', x: 40, y: 4, w: 160, variant: 'small' },
      { kind: 'screen', x: 220, y: 44, w: 176 },
      { kind: 'world-clock', x: 480, y: 44 },
      ...deskRow([70, 190, 310], 200),
      ...deskRow([70, 190, 310], 432),
      ...lampDesk(550, 200, 'n'),
      // The timetable on the right wall (docs/specs/009-elements/team-pieces.md "Calendar Wall").
      { kind: 'calendar-wall', x: SIDE_W - 15 - 120, y: 60, w: 120 },
      ...[230, 300, 370].map((py) => ({
        kind: 'poster' as const,
        x: 15,
        y: py,
        variant: 'small-portrait',
      })),
      against('bookshelf', 's', 380, SIDE),
      ...(pet ? [{ kind: 'fish-tank' as const, x: 440, y: 316 }] : []),
    ],
  };
}

const ROOMS: CampusRoom[] = [
  classroom('Classroom A', 60, true),
  classroom('Classroom B', LOWER_Y, false),
  {
    name: 'Lecture Hall',
    ...HALL,
    door: { side: 's', at: 380, sign: 1 },
    windows: [
      { side: 'w', at: 300 },
      { side: 'e', at: 300 },
    ],
    pieces: [
      { kind: 'stage', x: 200, y: 48, stageCameras: true },
      // Its Stage Curtains and the lecturer's Podium (docs/specs/009-elements/venue-pieces.md).
      { kind: 'stage-curtains', x: 200, y: 14, w: 360 },
      { kind: 'podium', x: 470, y: 80 },
      { kind: 'screen', x: 40, y: 44, w: 140 },
      // Two rows of three either side of a 160 px aisle up from the door, 120 px between the rows.
      ...seats([68, 146, 224], [280, 484]),
      ...seats([460, 538, 616], [280, 484]),
      // A Floor Lamp in each back corner.
      { kind: 'floor-lamp', x: 12, y: 440 },
      { kind: 'floor-lamp', x: 700, y: 440 },
    ],
  },
  {
    name: 'Library',
    x: RIGHT_X,
    y: 60,
    w: SIDE_W,
    h: SIDE_H,
    door: { side: 'w', at: SIDE_DOOR, sign: -1 },
    windows: [
      { side: 'e', at: 150 },
      { side: 'e', at: 400 },
    ],
    pieces: [
      // Shelves along the back wall, two study desks with their Desk Lamps in front of them.
      ...[40, 170, 300, 430, 560].map((x) => ({ kind: 'bookshelf' as const, x, y: 40 })),
      ...lampDesk(200, 292, 's'),
      ...lampDesk(320, 292, 's'),
      // A reading corner: a Reading Nook with a Floor Lamp beside it, two Bean Bags facing the desks.
      { kind: 'reading-nook', x: 460, y: 460, facing: 's' },
      { kind: 'floor-lamp', x: 630, y: 440 },
      { kind: 'bean-bag', x: 200, y: 500, facing: 's' },
      { kind: 'bean-bag', x: 264, y: 500, facing: 's' },
      { kind: 'plant', x: 600, y: 290 },
    ],
  },
  {
    name: 'Canteen',
    x: RIGHT_X,
    y: LOWER_Y,
    w: SIDE_W,
    h: SIDE_H,
    door: { side: 'w', at: SIDE_DOOR, sign: -1 },
    windows: [
      { side: 'e', at: 150 },
      { side: 'e', at: 560 },
    ],
    pieces: [
      // The counter with its stools and the kitchen along the back wall, coffee and the Vending Machine on the right
      // wall away from the stools, and two Long Tables an aisle apart, a Table Lamp on each
      // (docs/specs/009-elements/office.md "Long Table").
      { kind: 'kitchen-counter', x: 40, y: 84 },
      { kind: 'fridge', x: 166, y: 36 },
      { kind: 'drinks-fridge', x: 250, y: 36 },
      { kind: 'bar', x: 340, y: 40 },
      ...[360, 420, 480, 540].map((x) => ({ kind: 'bar-stool' as const, x, y: 170 })),
      { kind: 'coffee-machine', x: 620, y: 250, facing: 'e' },
      { kind: 'vending-machine', x: 610, y: 380, facing: 'e' },
      { kind: 'meeting-table', x: 80, y: 340, w: 200, variant: 'long' },
      { kind: 'table-lamp', x: 162, y: 348 },
      { kind: 'meeting-table', x: 400, y: 340, w: 200, variant: 'long' },
      { kind: 'table-lamp', x: 482, y: 348 },
    ],
  },
];

const GROUNDS: OfficePiece[] = [
  ...fencedLawn(W, H, MID - GATE, MID + GATE),
  // The walks across the top and the bottom first (each ends under the side walks; the bottom one in two halves,
  // ending at the plaza's rim), then the side walks, the main path from the plaza to the gate, and the plaza.
  run('garden-path', LEFT_WALK + ONTO, TOP_WALK, RIGHT_WALK + PATH - ONTO - LEFT_WALK - ONTO, PATH),
  run('garden-path', LEFT_WALK + ONTO, BOTTOM_WALK, MID - PLAZA_IN - LEFT_WALK - ONTO, PATH),
  run('garden-path', MID + PLAZA_IN, BOTTOM_WALK, RIGHT_WALK + PATH - ONTO - MID - PLAZA_IN, PATH),
  run('garden-path', LEFT_WALK, 300, PATH, WALK_END - 300),
  run('garden-path', RIGHT_WALK, 300, PATH, WALK_END - 300),
  run('garden-path', MID - PATH / 2, PLAZA_Y + PLAZA_IN, PATH, H - PLAZA_Y - PLAZA_IN),
  plaza(MID, PLAZA_Y, PLAZA_D),
  { kind: 'fountain', x: MID - 68, y: PLAZA_Y - 60 },
  // The quad: trees in its corners, a picnic table in the middle and benches either side of the plaza, two of the
  // school garden's three Team Gardens (docs/specs/009-elements/gathering-pieces.md "Team Garden") and a Lamppost
  // in each top corner of the walk.
  { kind: 'tree', x: 1020, y: 820, w: 96, variant: 'maple' },
  { kind: 'tree', x: 1420 + Q, y: 820, variant: 'birch' },
  { kind: 'picnic-table', x: MID - 100, y: 810 },
  { kind: 'bench', x: 870 + Q, y: 950, facing: 'w' },
  { kind: 'bench', x: 1314 + Q, y: 950, facing: 'e' },
  { kind: 'lamppost', x: 936, y: 790 },
  { kind: 'lamppost', x: 1790, y: 790 },
  { kind: 'garden-bed', x: 920, y: 1010, w: 150 },
  { kind: 'garden-bed', x: 1650, y: 1010 },
  // Below the bottom walk: the third Team Garden, two Chess Tables and two more Lampposts by the walk.
  { kind: 'garden-bed', x: 960, y: 1200 },
  { kind: 'chess-table', x: 980, y: 1330 },
  { kind: 'chess-table', x: 1640, y: 1200 },
  { kind: 'lamppost', x: 1150, y: 1180 },
  { kind: 'lamppost', x: 1560, y: 1180 },
  // Outside the walks: trees in the top corners, and below the lower rooms a pond, a garden umbrella and a hammock.
  { kind: 'tree', x: 780, y: 70, w: 64, variant: 'cherry' },
  { kind: 'tree', x: W - 780 - 64, y: 70, w: 64, variant: 'cherry' },
  { kind: 'tree', x: 90, y: LOWER_Y + SIDE_H + 40, variant: 'birch' },
  { kind: 'pond', x: 300, y: LOWER_Y + SIDE_H + 70, w: 200, h: 100 },
  { kind: 'garden-umbrella', x: W - 680, y: LOWER_Y + SIDE_H + 40 },
  { kind: 'hammock', x: W - 480, y: LOWER_Y + SIDE_H + 100 },
  // By the gate: a Signpost walking you to the nearest rooms, a Street Lamp either side of the main path lighting the
  // Road beyond the gate, two Bike Racks and the Directory just inside it.
  { kind: 'signpost', x: 1200, y: 1460 },
  { kind: 'street-lamp', x: MID - PATH / 2 - 76, y: 1420 },
  { kind: 'street-lamp', x: MID + PATH / 2 + 100, y: 1420 },
  { kind: 'bike-rack', x: 1640, y: 1440 },
  { kind: 'bike-rack', x: 1640, y: 1540 },
  { kind: 'directory', x: MID + 50, y: H - 160 },
  // The Road past the gate, and across it the Bus Stop the school bus pulls in at
  // (docs/specs/009-elements/water-and-transport.md).
  { kind: 'road', x: 0, y: H + STREET_GAP, w: W, h: STREET_H },
  { kind: 'bus-stop', x: MID + 200, y: H + STREET_GAP + STREET_H + 10 },
];

export function buildSchoolQuad(cx: number, cy: number): Element[] {
  return campusPlan(cx, cy, {
    width: W,
    height: H,
    rooms: ROOMS,
    open: GROUNDS,
    // In the Lecture Hall, in the aisle between its first two rows, facing the stage.
    arrival: {
      dx: 0,
      dy: -318 - (H - 1460) / 2,
    },
  });
}
