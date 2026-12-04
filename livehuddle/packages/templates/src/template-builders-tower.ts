// The Co-working Tower (docs/specs/012-collaboration/virtual-office-template.md "Spaces with floors"): a co-working
// building on three floors, one tab each. The North Lift and the South Lift stand in the same place on every floor, at
// the left, with the Stairs beside the North Lift, so riding one or climbing a flight steps out where you expect.
//
// - Ground Floor (the first tab, Wood): Hot Desks (three islands of four), a Meeting Room and a Cafe; the Avatar Pad at
//   the entrance with the Directory beside it.
// - Level 2 (Carpet Tiles), arrived at by lift or on the Avatar Pad between the lifts: Phone Booths (six Office Pods in two rows), a Quiet Room, two meeting rooms and a Restroom.
// - Level 3 (Parquet): the Event Floor (a Stage, two Screens and twenty chairs either side of a centre
//   aisle), a Green Room and a Roof Bar.
//
// Indoors, every room's Door opens onto the floor's open space (campusPlan, IndoorRoom). Each builder is pure: it
// takes a centre (cx, cy) and returns a fresh Element[], floors first.

import type { Element } from '@livehuddle/document';
import type { OfficePiece } from './template-office-parts';
import { campusPlan, type IndoorRoom } from './template-campus-parts';
import { against, outside, standAt } from './template-3d-place';
import { hangSized } from './template-place-parts';
import { withExtraDoors } from './template-new-parts';

const W = 2200;

// The lifts, the same on every floor, and a Directory beside them on the floors arrived at by lift.
const LIFTS: OfficePiece[] = [
  { kind: 'elevator', x: 60, y: 300, label: 'North Lift' },
  { kind: 'elevator', x: 60, y: 700, label: 'South Lift' },
];
// The Stairs (docs/specs/009-elements/stairs.md "In the templates"), beside the North Lift and in the same place on
// every floor, so a flight lands on the Stairs a floor away.
const STAIRS: OfficePiece = { kind: 'stairs', x: 184, y: 300 };
// The Directory stands below the Stairs' landing spot (stairsFootPoint, about 115 px under their foot), so a climb
// never ends with the character standing on it.
const LIFT_DIRECTORY: OfficePiece = { kind: 'directory', x: 190, y: 610 };
// The upper floors' Avatar Pad (docs/specs/009-elements/avatar-pad.md "Every Space and blank tab has one"): between the
// lifts, left of the Directory, so someone who changes floor from the tab bar arrives in the lift lobby. Clear of the
// North Lift by more than a standing character (its head 67 px above the pad's top).
const LIFT_PAD: OfficePiece = { kind: 'avatar-pad', x: 40, y: 560 };

const stools = (xs: readonly number[], y: number): OfficePiece[] =>
  xs.map((x) => ({ kind: 'bar-stool' as const, x, y }));

const seats = (xs: readonly number[], ys: readonly number[]): OfficePiece[] =>
  ys.flatMap((y) => xs.map((x) => ({ kind: 'chair' as const, x, y, facing: 's' as const })));

// A Focus Light on a desk whose top left is (x, y), on its far corner from the sitter
// (docs/specs/009-elements/team-pieces.md "Focus Light").
const focusOn = (x: number, y: number): OfficePiece => ({
  kind: 'focus-light',
  x: x + 84,
  y: y + 38,
});

// Four desks of a kind in an island, two rows back to back, each with its Focus Light.
const four = (kind: 'desk' | 'hot-desk', x: number, y: number): OfficePiece[] =>
  [
    [x, y, 'n'],
    [x + 136, y, 'n'],
    [x, y + 112, 's'],
    [x + 136, y + 112, 's'],
  ].flatMap(([dx, dy, facing]) => [
    { kind, x: dx as number, y: dy as number, facing: facing as 'n' | 's' },
    focusOn(dx as number, dy as number),
  ]);

// An island of four hot desks, two rows back to back that face the same way, like a classroom's
// (docs/specs/009-elements/workday-pieces.md).
const hotDesks = (x: number, y: number): OfficePiece[] => four('hot-desk', x, y);

// An island of four desks, two facing two.
const island = (x: number, y: number): OfficePiece[] => four('desk', x, y);

// A poster's frame on a room's back wall, `at` along it, empty for an Editor to fill (poster.md).
const poster = (at: number, box: { w: number; h: number }): OfficePiece =>
  against('poster', 'n', at, box, { variant: 'small-portrait' });

// A meeting room: a table with a Table Lamp, a Screen, a Diagram Board and a Clock on the back wall and a plant, its
// door in the bottom wall.
function meetingRoom(name: string, x: number, y: number, w: number): IndoorRoom {
  const box = { w, h: 360 };
  const wide = w > 600;
  // A wide room has the window beside its boards and the table right of them; a narrow one puts the Diagram Board
  // first, the table beside it and a small Screen and the Clock over the table.
  const tableX = wide ? w - 272 : 176;
  return {
    name,
    x,
    y,
    w,
    h: 360,
    indoor: true,
    door: { side: 's', at: w / 2, sign: 1 },
    // A window in its back wall, the building's outside wall (docs/specs/009-elements/room-builder.md "Window"), or,
    // where the boards fill that wall, in its right one.
    windows: wide ? [{ side: 'n', at: w - 140 }] : [{ side: 'e', at: 200 }],
    pieces: [
      ...(wide
        ? [
            { kind: 'screen' as const, x: 24, y: 44, w: 110 },
            hangSized('diagram-board', 'n', 240, box, 'small'),
            against('world-clock', 'n', 376, box),
          ]
        : [
            { ...hangSized('diagram-board', 'n', 95, box, 'small'), w: 150 },
            hangSized('screen', 'n', 280, box, 'monitor'),
            against('world-clock', 'n', 370, box),
          ]),
      { kind: 'meeting-table', x: tableX, y: 70 },
      standAt('table-lamp', tableX + 180, 130),
      { kind: 'plant', x: 30, y: 250 },
    ],
  };
}

// --- Ground Floor ------------------------------------------------------------------------

// The ground floor's lobby, then the Front Entrance below it (Batch 6 note 19): a porch whose Revolving Door is the
// tower's way in, its inner door onto the lobby.
const GROUND_FLOOR_H = 1260;
const PORCH = { w: 400, h: 260 };
const GROUND_H = GROUND_FLOOR_H + PORCH.h;
const GROUND_MID = W / 2;

const GROUND_ROOMS: IndoorRoom[] = [
  {
    name: 'Front Entrance',
    x: GROUND_MID - PORCH.w / 2,
    y: GROUND_FLOOR_H,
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
    name: 'Hot Desks',
    x: 300,
    y: 60,
    // A wall's width over the Meeting Room's, so the two share one wall (office.md "Rooms line up").
    w: 1170,
    h: 540,
    indoor: true,
    door: { side: 's', at: 585, sign: 1 },
    // Windows in the building's outside walls (docs/specs/009-elements/room-builder.md "Window").
    windows: [
      { side: 'n', at: 140 },
      { side: 'n', at: 860 },
      { side: 'n', at: 1060 },
    ],
    pieces: [
      // The Plan Board between the windows and four Posters along the back wall (team-pieces.md "Plan Board").
      against('plan-board', 'n', 500, { w: 1170, h: 540 }),
      poster(260, { w: 1170, h: 540 }),
      poster(740, { w: 1170, h: 540 }),
      poster(960, { w: 1170, h: 540 }),
      poster(1120, { w: 1170, h: 540 }),
      // Three islands of four, 120 px apart and off the back wall for a walk behind them, a Focus Light on every desk,
      // and a notice board, coffee and water against the front wall.
      ...island(40, 100),
      ...island(416, 100),
      ...hotDesks(792, 100),
      { kind: 'notice-board', x: 40, y: 380 },
      // A print corner and a bank of lockers for the hot-deskers (docs/specs/009-elements/office-amenities.md), both
      // clear of the door's way in.
      { kind: 'copier', x: 232, y: 400, facing: 's' },
      { kind: 'printer', x: 352, y: 430, facing: 's' },
      { kind: 'lockers', x: 680, y: 400, facing: 's' },
      { kind: 'coffee-machine', x: 860, y: 420, facing: 's' },
      { kind: 'water-cooler', x: 960, y: 410, facing: 's' },
    ],
  },
  meetingRoom('Meeting Room', 1460, 60, 680),
  {
    name: 'Cafe',
    x: 1460,
    y: 600,
    w: 680,
    h: 460,
    indoor: true,
    door: { side: 's', at: 560, sign: -1 },
    windows: [
      { side: 'e', at: 200 },
      { side: 'e', at: 340 },
    ],
    pieces: [
      { kind: 'bar', x: 40, y: 40 },
      { kind: 'coffee-machine', x: 300, y: 50 },
      ...stools([60, 120, 180, 240], 170),
      { kind: 'chair', x: 40, y: 360, facing: 'w' },
      { kind: 'chair', x: 124, y: 360, facing: 'e' },
      // A Kitchen Counter on the front wall with a Kettle and a Microwave on it.
      against('kitchen-counter', 's', 330, { w: 680, h: 460 }),
      standAt('kettle', 300, 420),
      standAt('microwave', 350, 420),
      standAt('floor-lamp', 230, 400),
      { kind: 'water-cooler', x: 440, y: 40 },
      { kind: 'fridge', x: 516, y: 36 },
      { kind: 'plant', x: 600, y: 44 },
    ],
  },
];

const GROUND_FLOOR: OfficePiece[] = [
  ...LIFTS,
  STAIRS,
  // The entrance lounge: a sofa on its rug and plants; the Directory is in the Front Entrance.
  { kind: 'rug', x: 500, y: 820 },
  { kind: 'sofa', x: 524, y: 840, facing: 'n' },
  // A Floor Lamp at each end of the sofa, and the lobby's Fish Tank (fish-tank.md).
  standAt('floor-lamp', 490, 880),
  standAt('floor-lamp', 710, 880),
  standAt('fish-tank', 1250, 900),
  { kind: 'plant', x: 300, y: 1120 },
  { kind: 'plant', x: 1380, y: 1120 },
  // A coat rack and an umbrella stand inside the entrance.
  { kind: 'coat-rack', x: GROUND_MID + 160, y: 1110 },
  { kind: 'umbrella-stand', x: GROUND_MID + 220, y: 1172 },
];

export function buildTowerGround(cx: number, cy: number): Element[] {
  const plan = campusPlan(cx, cy, {
    width: W,
    height: GROUND_H,
    rooms: GROUND_ROOMS,
    open: GROUND_FLOOR,
    // In the lobby, between the Hot Desks' door and the Lifts.
    arrival: {
      dx: -254,
      dy: 350 - PORCH.h / 2,
    },
  });
  return withExtraDoors(plan, [{ room: 'Front Entrance', side: 'n', at: PORCH.w / 2 }]);
}

// --- Level 2 -----------------------------------------------------------------------------

const L2_H = 1020;

const L2_ROOMS: IndoorRoom[] = [
  {
    name: 'Phone Booths',
    x: 300,
    y: 60,
    // The three rooms along the top share their walls (office.md "Rooms line up").
    w: 890,
    h: 580,
    indoor: true,
    door: { side: 's', at: 445, sign: 1 },
    windows: [{ side: 'n', at: 650 }],
    pieces: [
      // Two rows of three Office Pods, an aisle between the rows.
      ...[40, 220, 400].map((x) => ({ kind: 'office-pod' as const, x, y: 60 })),
      ...[40, 220, 400].map((x) => ({ kind: 'office-pod' as const, x, y: 324 })),
      { kind: 'water-cooler', x: 700, y: 60 },
      { kind: 'plant', x: 700, y: 300 },
      standAt('floor-lamp', 800, 230),
      poster(790, { w: 890, h: 580 }),
      poster(850, { w: 890, h: 580 }),
    ],
  },
  {
    name: 'Quiet Room',
    x: 1180,
    y: 60,
    w: 550,
    h: 400,
    indoor: true,
    door: { side: 's', at: 275, sign: 1 },
    windows: [{ side: 'n', at: 300 }],
    pieces: [
      ...[30, 160].map((x) => ({ kind: 'bookshelf' as const, x, y: 40 })),
      ...[20, 140].flatMap((x) => [
        { kind: 'desk' as const, x, y: 180, facing: 's' as const },
        // A Desk Lamp on each desk.
        { kind: 'desk-lamp' as const, x: x + 80, y: 210 },
      ]),
      standAt('floor-lamp', 480, 300),
      // A nap pod for a rest away from the desks.
      { kind: 'nap-pod', x: 268, y: 176 },
      { kind: 'plant', x: 380, y: 50 },
    ],
  },
  // A restroom off the open floor below the Quiet Room (docs/specs/009-elements/office-amenities.md "Restroom"), its
  // door low in its right wall and signed there, its basins and plant along the back wall, clear of the way in.
  {
    name: 'Restroom',
    x: 1000,
    y: 700,
    w: 480,
    h: 260,
    indoor: true,
    door: { side: 'e', at: 210, sign: -1 },
    pieces: [
      { kind: 'toilet-cubicle', x: 16, y: 40 },
      { kind: 'toilet-cubicle', x: 112, y: 40 },
      { kind: 'hand-dryer', x: 220, y: 40 },
      { kind: 'washbasin', x: 264, y: 44 },
      { kind: 'washbasin', x: 344, y: 44 },
      { kind: 'plant', x: 420, y: 40 },
    ],
  },
  meetingRoom('Meeting Room A', 1720, 60, 420),
  (() => {
    const b = meetingRoom('Meeting Room B', 1720, 600, 420);
    return {
      ...b,
      door: { side: 'w', at: 260, sign: 1 },
      // Below Meeting Room A, so its window is in its right wall, the building's outside wall.
      windows: [{ side: 'e', at: 200 }],
      // Its door in the left wall, so its plant stands on the right.
      pieces: [...b.pieces.filter((p) => p.kind !== 'plant'), { kind: 'plant', x: 340, y: 270 }],
    } satisfies IndoorRoom;
  })(),
];

export function buildTowerLevel2(cx: number, cy: number): Element[] {
  return campusPlan(cx, cy, {
    width: W,
    height: L2_H,
    rooms: L2_ROOMS,
    open: [
      ...LIFTS,
      STAIRS,
      LIFT_DIRECTORY,
      LIFT_PAD,
      { kind: 'plant', x: 900, y: 860 },
      // A Vending Machine on the open floor, past the Phone Booths' way out (docs/specs/009-elements/piece-moments.md).
      // Against the Restroom's left wall, facing the floor.
      { kind: 'vending-machine', x: 900, y: 740, facing: 'e' },
    ],
  });
}

// --- Level 3 -----------------------------------------------------------------------------

const L3_H = 1180;
// A wall's width over the Green Room's and the Roof Bar's, so it shares a wall with each (office.md "Rooms line up").
const EVENT = { x: 300, y: 60, w: 1210, h: 640 };

const L3_ROOMS: IndoorRoom[] = [
  {
    name: 'Event Floor',
    ...EVENT,
    indoor: true,
    door: { side: 's', at: EVENT.w / 2, sign: 1 },
    pieces: [
      { kind: 'stage', x: EVENT.w / 2 - 240, y: 48, w: 480, h: 150, stageCameras: true },
      // The Stage Curtains at the back of the stage, the Podium before them, Balloons either side and the Karaoke Mic
      // at the front of the stage before the two Screens (gathering-pieces.md).
      { kind: 'stage-curtains', x: EVENT.w / 2 - 180, y: 40 },
      { kind: 'podium', x: EVENT.w / 2 + 110, y: 92 },
      standAt('balloons', EVENT.w / 2 - 280, 140),
      standAt('balloons', EVENT.w / 2 + 280, 140),
      standAt('karaoke-mic', EVENT.w / 2, 230),
      // A Floor Lamp in each back corner.
      standAt('floor-lamp', 40, EVENT.h - 40),
      standAt('floor-lamp', EVENT.w - 40, EVENT.h - 40),
      { kind: 'screen', x: 60, y: 44, w: 176 },
      { kind: 'screen', x: EVENT.w - 200, y: 44, w: 140 },
      // Two rows of five either side of a 160 px aisle up from the door, 120 px between the rows.
      ...seats([137, 215, 293, 371, 449], [290, 494]),
      ...seats([685, 763, 841, 919, 997], [290, 494]),
    ],
  },
  {
    name: 'Green Room',
    x: 1500,
    y: 60,
    w: 400,
    h: 360,
    indoor: true,
    door: { side: 's', at: 200, sign: -1 },
    windows: [
      { side: 'n', at: 260 },
      { side: 'e', at: 200 },
    ],
    pieces: [
      { kind: 'water-cooler', x: 20, y: 40 },
      { kind: 'coffee-machine', x: 90, y: 50 },
      { kind: 'rug', x: 180, y: 140 },
      { kind: 'sofa', x: 204, y: 160, facing: 'n' },
      { kind: 'chair', x: 122, y: 158, facing: 'w' },
      { kind: 'plant', x: 330, y: 44 },
      standAt('floor-lamp', 370, 200),
    ],
  },
  {
    name: 'Roof Bar',
    x: 1500,
    y: 600,
    w: 640,
    h: 480,
    indoor: true,
    door: { side: 'w', at: 320, sign: 1 },
    windows: [
      { side: 'e', at: 200 },
      { side: 'e', at: 360 },
      { side: 's', at: 200 },
    ],
    pieces: [
      // A Dartboard on the back wall, left of the bar (docs/specs/009-elements/social-pieces.md).
      { kind: 'dartboard', x: 60, y: 36 },
      // The counter along the back wall away from the door's side, the sofa an aisle in front of its stools.
      { kind: 'bar', x: 200, y: 40 },
      { kind: 'drinks-fridge', x: 460, y: 36 },
      ...stools([220, 280, 340, 400], 170),
      { kind: 'jukebox', x: 560, y: 60 },
      { kind: 'rug', x: 360, y: 350 },
      { kind: 'sofa', x: 384, y: 380, facing: 's' },
      standAt('floor-lamp', 570, 420),
      // A Chess Table between the door and the bar.
      standAt('chess-table', 180, 400),
    ],
  },
];

export function buildTowerLevel3(cx: number, cy: number): Element[] {
  return campusPlan(cx, cy, {
    width: W,
    height: L3_H,
    rooms: L3_ROOMS,
    open: [
      ...LIFTS,
      STAIRS,
      LIFT_DIRECTORY,
      LIFT_PAD,
      { kind: 'plant', x: 1100, y: 960 },
      // A games corner on the open floor below the Event Floor (docs/specs/009-elements/social-pieces.md).
      { kind: 'ping-pong-table', x: 420, y: 860 },
      { kind: 'foosball-table', x: 660, y: 1000 },
      // Two Arcade Machines against the Event Floor's wall, above the ping-pong and the foosball.
      outside('arcade-machine', EVENT, 's', 260),
      outside('arcade-machine', EVENT, 's', 340),
    ],
  });
}
