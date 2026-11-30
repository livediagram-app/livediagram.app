// The Virtual Office template (docs/specs/012-collaboration/virtual-office-template.md): a whole office to walk
// round in Avatar mode, built from the office pieces (docs/specs/009-elements/office.md) and the furniture
// (docs/specs/009-elements/chair.md). A reception, a room of desks and a meeting room along the top of a corridor;
// a kitchen, a lounge and a quiet focus room along the bottom; every doorway onto the corridor, and an Avatar Pad
// in the middle of it. Every room has a reason to walk to it (Work Tracker 1076): the front desk's Welcome and bell,
// the desks, the meeting room's Screen, the kitchen's coffee and Suggestion Box, the lounge's Notice Board, jukebox and
// dog, and the focus room's Nap Pod and Phone Booth.
//
// Pure: takes a centre (cx, cy) and returns a fresh Element[], rooms first so they lie behind the furniture.

import { counterTopY, doorOnRoom, type Element, type ShapeElement } from '@livehuddle/document';
import { against, standAt } from './template-3d-place';
import { arrival } from './template-arrival';
import type { TemplateNote } from './template-notes';
import { officePlan, type OfficePiece, type OfficeRoom } from './template-office-parts';

// The office's footprint: two rows of rooms either side of a corridor. The top row is 15% deeper than the bottom, so
// the Desks (at 0.31 fill before the immersive pass) take their Plan Board and lamps with room to spare
// (docs/specs/012-collaboration/immersive-templates.md "Virtual Office").
const ROW_H = 370;
const TOP_H = 390;
// Deep enough for the Avatar Pad and the figure standing on it (see the test), without reaching a room.
const CORRIDOR = 270;
// Rooms side by side share one wall (docs/specs/009-elements/office.md "Rooms line up"): each stands a wall's width
// over the last.
const GAP = -10;
const HEAD = 96;
// The rooms' widths: the top row's three and the bottom row's three each come to WIDTH, a wall shared between each.
const RECEPTION_W = 460;
const DESKS_W = 770;
const MEETING_W = 450;
const KITCHEN_W = 560;
const LOUNGE_W = 640;
const FOCUS_W = 480;
// The Desks' size before the plan opens out, for the pieces stood against its walls.
const DESKS = { w: DESKS_W, h: TOP_H };
const WIDTH = RECEPTION_W + DESKS_W + MEETING_W + 2 * GAP;
const HEIGHT = HEAD + TOP_H + ROW_H + CORRIDOR;
// Where the bottom row's rooms start, under the corridor.
const BOTTOM_Y = TOP_H + CORRIDOR;

type RoomSpec = Omit<OfficeRoom, 'h'> & { h?: number };

// The Kitchen's units stand with their feet level with the fridge's (36 + 136 = 84 + 88), the fridge's top clear of the
// room's name band like every tall piece at y 36.
const KITCHEN_UNIT_Y = 84;

// A desk with its Focus Light on it, red while its sitter is Focusing and green while free
// (docs/specs/009-elements/team-pieces.md "Focus Light"), on the desk's far corner from its chair.
function deskWithLight(x: number, y: number, facing: 'n' | 's'): OfficePiece[] {
  return [
    { kind: 'desk', x, y, facing },
    { kind: 'focus-light', x: x + 86, y: facing === 'n' ? y + 4 : y + 70 },
  ];
}

// The Lounge's Notice Board, pinned when the office is made: how the office works, in four notes.
const OFFICE_NOTES: readonly TemplateNote[] = [
  {
    title: 'Welcome to the office',
    text: 'Walk up to someone to talk: voices fade as you walk away, and a room with walls keeps its call to itself.',
    color: 'yellow',
  },
  {
    title: 'Knock before you go in',
    text: 'The signs by the Meeting Room and the Focus Room show who is in. Press Knock on the sign, and they can let you in.',
    color: 'blue',
  },
  {
    title: 'Ideas welcome',
    text: 'The Suggestion Box in the Kitchen takes anonymous notes. Only Editors read them, and never who wrote them.',
    color: 'green',
  },
  {
    title: 'Make it yours',
    text: 'Rename the rooms, unpin these notes and pin your own. Everyone taking part can pin a note here.',
    color: 'purple',
  },
];

// Every room, its doorway onto the corridor, and what is in it, in room-relative px.
const ROOMS: RoomSpec[] = [
  {
    name: 'Reception',
    x: 0,
    y: 0,
    w: RECEPTION_W,
    h: TOP_H,
    door: 's',
    // Windows in its outside walls, the back and the left (docs/specs/009-elements/room-builder.md "Window").
    windows: [
      { side: 'n', at: 300 },
      { side: 'w', at: 140 },
    ],
    pieces: [
      // The front desk, facing whoever walks in: its Welcome and its bell are the first thing you reach
      // (docs/specs/009-elements/workday-pieces.md "Reception Desk"). Far enough off the back wall for him to stand
      // behind it on the floor, so the 3D view never shows him on the wall's far side (receptionist.md "Answering the
      // bell").
      { kind: 'reception-desk', x: 200, y: 84 },
      // The Clock beside it, on the back wall (docs/specs/009-elements/social-pieces.md "Clock").
      { kind: 'world-clock', x: 68, y: 44 },
      { kind: 'plant', x: 396, y: 40 },
      // A sofa to wait on, on a Persian Rug, against the left wall facing the desk, a Floor Lamp at its end
      // (docs/specs/012-collaboration/immersive-templates.md "Virtual Office").
      { kind: 'rug', x: 16, y: 92, w: 160, h: 210, variant: 'persian' },
      { kind: 'sofa', x: 18, y: 104, facing: 'w' },
      standAt('floor-lamp', 42, 280),
      // The team on the right wall, the first thing a visitor sees of who works here (social-pieces.md "Photo Wall").
      { kind: 'photo-wall', x: RECEPTION_W - 15 - 140, y: 214, w: 140 },
      // A coat rack and an umbrella stand by the door (docs/specs/009-elements/office-amenities.md), clear of its way in.
      { kind: 'coat-rack', x: 104, y: 250 },
      { kind: 'umbrella-stand', x: 404, y: 318 },
    ],
  },
  {
    name: 'Desks',
    x: RECEPTION_W + GAP,
    y: 0,
    w: DESKS_W,
    h: TOP_H,
    door: 's',
    windows: [{ side: 'n', at: 140 }],
    pieces: [
      // One bench of desks, the far row's sitters facing the near row's across their screens, a walk behind each row
      // so every chair is reached (docs/specs/007-editor/templates-by-mode.md "Every Space is roomy", "Made for 3D").
      ...deskWithLight(20, 96, 'n'),
      ...deskWithLight(140, 96, 'n'),
      ...deskWithLight(260, 96, 'n'),
      // The near row leaves the doorway's column clear, so walking in never lands at a desk: two desks on the left,
      // and one on the right an aisle away.
      ...deskWithLight(20, 208, 's'),
      ...deskWithLight(140, 208, 's'),
      ...deskWithLight(540, 200, 's'),
      // The team's work on the back wall, over the walk behind the far row, a small Poster either side of it
      // (docs/specs/009-elements/team-pieces.md "Plan Board", poster.md).
      { kind: 'poster', x: 404, y: 4, variant: 'small-portrait' },
      { kind: 'plan-board', x: 456, y: 4, w: 224 },
      { kind: 'poster', x: 692, y: 4, variant: 'small-portrait' },
      // The printer against the front wall right of the door, the bookshelf on the right wall.
      against('printer', 's', 480, DESKS),
      against('bookshelf', 'e', 280, DESKS),
      { kind: 'plant', x: 300, y: 4 + TOP_H - 100 },
    ],
  },
  {
    name: 'Meeting Room',
    x: RECEPTION_W + GAP + DESKS_W + GAP,
    y: 0,
    w: MEETING_W,
    h: TOP_H,
    door: 's',
    // Glass, so you see from the corridor who is meeting (docs/specs/009-elements/office.md "Glass walls"), and a call
    // of its own behind them (docs/specs/012-collaboration/meeting-rooms-and-stage.md "Rooms are calls").
    glass: true,
    pieces: [
      // A Screen on the back wall over the table: a share in the room shows on it
      // (docs/specs/009-elements/screen-and-room-sign.md "Screen").
      { kind: 'screen', x: 165, y: 4, w: 120 },
      // The Clock right of it, on the back wall.
      { kind: 'world-clock', x: 330, y: 4 },
      { kind: 'meeting-table', x: 109, y: 80 },
      // A Diagram Board on the side wall to think on together (docs/specs/009-elements/app-boards.md).
      { kind: 'diagram-board', x: MEETING_W - 15 - 140, y: 270, w: 140, variant: 'small' },
      { kind: 'plant', x: 22, y: 52 },
      { kind: 'plant', x: 22, y: 290 },
    ],
  },
  {
    name: 'Kitchen',
    x: 0,
    y: BOTTOM_Y,
    w: KITCHEN_W,
    door: 'n',
    windows: [
      { side: 's', at: 130 },
      { side: 's', at: 390 },
    ],
    pieces: [
      // A kitchenette along the back wall, either side of the door (docs/specs/009-elements/office-amenities.md
      // "Kitchenette"): a fridge and a counter with the microwave and the kettle on it, then the sink and the coffee
      // machine, their backs on the wall in 3D (template-flush.ts); the water cooler on the right wall.
      { kind: 'fridge', x: 16, y: 36 },
      { kind: 'kitchen-counter', x: 92, y: KITCHEN_UNIT_Y },
      { kind: 'microwave', x: 100, y: counterTopY('microwave', KITCHEN_UNIT_Y) },
      { kind: 'kettle', x: 166, y: counterTopY('kettle', KITCHEN_UNIT_Y) },
      // The sink's run right of the door is its own (a hair off the counter's line), so opening the plan out never
      // slides it into the doorway; both stand on the back wall in the end (template-flush.ts).
      { kind: 'kitchen-sink', x: 340, y: KITCHEN_UNIT_Y + 2 },
      { kind: 'coffee-machine', x: 466, y: 78 },
      { kind: 'water-cooler', x: 470, y: 190, facing: 'e' },
      // The team's events on the left wall, under the fridge's corner (team-pieces.md "Calendar Wall").
      { kind: 'calendar-wall', x: 15, y: 150, w: 120 },
      // The Suggestion Box by the cooler: a note dropped in it is anonymous, and only Editors read it
      // (docs/specs/009-elements/team-pieces.md "Suggestion Box").
      { kind: 'suggestion-box', x: 470, y: 300 },
      // Two chairs facing each other an aisle apart.
      { kind: 'chair', x: 150, y: 220, facing: 'w' },
      { kind: 'chair', x: 346, y: 220, facing: 'e' },
      // A Fish Tank against the front wall between the chairs, its fish to watch over a coffee
      // (docs/specs/009-elements/fish-tank.md).
      { kind: 'fish-tank', x: 232, y: 262 },
    ],
  },
  {
    name: 'Lounge',
    x: KITCHEN_W + GAP,
    y: BOTTOM_Y,
    w: LOUNGE_W,
    door: 'n',
    windows: [
      { side: 's', at: 120 },
      { side: 's', at: 480 },
    ],
    pieces: [
      // The sofa on its rug, well inside: just behind the doorway it sat whoever walked in.
      { kind: 'rug', x: 276, y: 230 },
      { kind: 'bookshelf', x: 22, y: 40 },
      // A Chess Table for two by the bookshelf (gathering-pieces.md "Chess Table").
      { kind: 'chess-table', x: 30, y: 184 },
      // The office's Notice Board on the back wall, right of the door, its notes pinned already (template-notes.ts).
      { kind: 'notice-board', x: 400, y: 40, notes: OFFICE_NOTES },
      // The sofa against the front wall, facing into the room and the board, a Floor Lamp at its end and a chair at
      // the other.
      { kind: 'sofa', x: 300, y: 266, facing: 's' },
      standAt('floor-lamp', 270, 330),
      { kind: 'chair', x: 466, y: 226, facing: 'e' },
      // The Jukebox on the right wall: its music plays in the Lounge, for whoever is in it
      // (docs/specs/009-elements/social-pieces.md).
      { kind: 'jukebox', x: LOUNGE_W - 70, y: 110, facing: 'e' },
      // The office dog's bed (docs/specs/009-elements/workday-pieces.md "Pet Bed and its dog"), off the doorway's
      // column, its dog wandering the Lounge.
      { kind: 'pet-bed', x: 20, y: 290 },
    ],
  },
  {
    name: 'Focus Room',
    x: KITCHEN_W + GAP + LOUNGE_W + GAP,
    y: BOTTOM_Y,
    w: FOCUS_W,
    door: 'n',
    windows: [
      { side: 's', at: 110 },
      { side: 'e', at: 200 },
    ],
    pieces: [
      // Against the left wall, its sitter facing the wall's window side of the room, walked up to from the floor, a
      // Desk Lamp and a Focus Light on it.
      { kind: 'desk', x: 28, y: 130, facing: 'e' },
      { kind: 'desk-lamp', x: 40, y: 138 },
      { kind: 'focus-light', x: 40, y: 206 },
      // A nap pod for a rest, which shows you as Focusing (docs/specs/009-elements/workday-pieces.md).
      { kind: 'nap-pod', x: 250, y: 220 },
      // A Phone Booth for a call away from everyone: a call of its own, and Busy while you sit in it. Its back on the
      // back wall in the far corner, the shelf on the back wall left of the door.
      { kind: 'phone-booth', x: 390, y: 40 },
      { kind: 'plant', x: 20, y: 280 },
      { kind: 'bookshelf', x: 30, y: 40 },
    ],
  },
];

// A Room Sign 88 px wide (aspect locked) beside the doors people knock on (docs/specs/012-collaboration/knock.md): the
// Meeting Room's under its door in the corridor, the Focus Room's on the face of its back wall, each right of the
// doorway: a sign reads the room whose floor is within 64 px of it, and a back wall is too deep for one outside it
// (template-campus-parts.ts doorSign).
const SIGN_W = 88;
const MEETING_X = RECEPTION_W + GAP + DESKS_W + GAP;
const FOCUS_X = KITCHEN_W + GAP + LOUNGE_W + GAP;
const SIGNS: OfficePiece[] = [
  { kind: 'room-sign', x: MEETING_X + MEETING_W / 2 + 66, y: TOP_H + 10, w: SIGN_W },
  { kind: 'room-sign', x: FOCUS_X + FOCUS_W / 2 + 66, y: BOTTOM_Y + 2, w: SIGN_W },
];

// The Reception's Door, the office's way in: a Revolving Door, as a tower's or a hotel's front entrance has
// (immersive-templates.md "Trees, rugs and doors").
function revolvingEntrance(els: Element[]): Element[] {
  const reception = els.find(
    (e): e is ShapeElement => e.type === 'shape' && e.shape === 'room' && e.label === 'Reception',
  );
  if (!reception) return els;
  return els.map((e) =>
    e.type === 'shape' && e.shape === 'door' && doorOnRoom(e, reception)
      ? { ...e, variant: 'revolving' }
      : e,
  );
}

export function buildVirtualOffice(cx: number, cy: number): Element[] {
  const x0 = cx - WIDTH / 2;
  const y0 = cy - HEIGHT / 2;
  return revolvingEntrance(
    officePlan(
      ROOMS.map((r) => ({ ...r, h: r.h ?? ROW_H })),
      x0,
      y0,
      HEAD,
      [
        // In the middle of the corridor every room opens onto, between the Desks' door and the Lounge's: the way in.
        ...arrival({
          x: cx,
          y: y0 + HEAD + TOP_H + CORRIDOR / 2,
        }),
      ],
      SIGNS,
    ),
  );
}
