// Two Office Spaces for meeting people from outside the team (docs/specs/012-collaboration/virtual-office-template.md
// "Interview Suite and Client Lounge", Work Tracker 1076): an Interview Suite with a waiting area, two closed interview
// rooms and a debrief room, and a Client Lounge with a boardroom round a Long Table, a glass pitch room, a quiet room
// for calls and a coffee bar. Each is a building of closed rooms off an open floor, as the Games Rooms are
// (`campusPlan` with indoor rooms): every room has a Door, a Room Sign to knock at and 160 px of open floor in front of
// its Door, a Reception Desk greets whoever walks in, and a Directory stands by the entrance.
//
// Each builder is pure apart from the Notice Board's pin time (template-notes.ts): it takes a centre (cx, cy) and
// returns a fresh Element[], floors first.

import type { Element } from '@livehuddle/document';
import { against, outside, standAt } from './template-3d-place';
import { campusPlan, type IndoorRoom } from './template-campus-parts';
import type { TemplateNote } from './template-notes';
import type { OfficePiece } from './template-office-parts';

// --- Interview Suite ---------------------------------------------------------------

const SUITE_W = 1920;
const SUITE_H = 1000;
const SUITE_ROOM_H = 400;
// Three rooms side by side, each a wall's width over the last so they share one wall (office.md "Rooms line up"); the
// Debrief Room 20% wider than the interview rooms, as it was at the fill limit
// (docs/specs/012-collaboration/immersive-templates.md "Interview Suite").
const SUITE_ROOM_W = 570;
const DEBRIEF_W = 684;
const suiteRoomX = (i: number) => 60 + i * (SUITE_ROOM_W - 10);
const DEBRIEF_X = suiteRoomX(2);

// An interview room: a table for the candidate and the panel, a Screen on the back wall for a portfolio or a coding
// exercise (docs/specs/009-elements/screen-and-room-sign.md), a Whiteboard on its right wall for a system design
// question (whiteboard.md), a Timer to keep the question to time, and its walls keeping the call to the room
// (docs/specs/012-collaboration/meeting-rooms-and-stage.md "Rooms are calls").
const interviewRoom = (
  name: string,
  x: number,
  windows: IndoorRoom['windows'],
  more: OfficePiece[] = [],
): IndoorRoom => ({
  name,
  x,
  y: 60,
  w: SUITE_ROOM_W,
  h: SUITE_ROOM_H,
  indoor: true,
  door: { side: 's', at: SUITE_ROOM_W / 2, sign: 1 },
  windows,
  pieces: [
    { kind: 'screen', x: SUITE_ROOM_W / 2 - 60, y: 4, w: 120 },
    { kind: 'meeting-table', x: SUITE_ROOM_W / 2 - 116, y: 110 },
    { kind: 'whiteboard', x: SUITE_ROOM_W - 15 - 120, y: 200, w: 120 },
    { kind: 'timer', x: 420, y: 300 },
    { kind: 'plant', x: 24, y: 52 },
    { kind: 'plant', x: SUITE_ROOM_W - 80, y: 52 },
    ...more,
  ],
});

const SUITE_ROOMS: IndoorRoom[] = [
  interviewRoom(
    'Interview 1',
    suiteRoomX(0),
    [{ side: 'w', at: 200 }],
    [
      // A Water Cooler for the candidate, on the left wall under the window.
      { kind: 'water-cooler', x: 12, y: 290, facing: 'w' },
    ],
  ),
  interviewRoom('Interview 2', suiteRoomX(1), [{ side: 'n', at: 400 }]),
  {
    // Where the panel meets after an interview, out of the candidates' way.
    name: 'Debrief Room',
    x: DEBRIEF_X,
    y: 60,
    w: DEBRIEF_W,
    h: SUITE_ROOM_H,
    indoor: true,
    door: { side: 's', at: DEBRIEF_W / 2, sign: 1 },
    windows: [{ side: 'e', at: 110 }],
    pieces: [
      { kind: 'screen', x: DEBRIEF_W - 170, y: 4, w: 120 },
      // The hiring plan live on the back wall, for the panel to move the candidate on together
      // (docs/specs/009-elements/team-pieces.md "Plan Board"); an Editor picks the plan.
      { kind: 'plan-board', x: 40, y: 4 },
      { kind: 'meeting-table', x: DEBRIEF_W / 2 - 116, y: 120 },
      // A Timer to keep the debrief short (docs/specs/009-elements/timer-and-stopwatch.md).
      { kind: 'timer', x: DEBRIEF_W - 150, y: 96 },
      // The water cooler on the left wall, clear of the table's chairs, a Whiteboard on the right.
      { kind: 'water-cooler', x: 12, y: 150, facing: 'w' },
      { kind: 'whiteboard', x: DEBRIEF_W - 15 - 140, y: 240, w: 140 },
    ],
  },
];

// The waiting area's Notice Board: what a candidate wants to know while they wait.
const SUITE_NOTES: readonly TemplateNote[] = [
  {
    title: 'Welcome, and good luck',
    text: 'Take a seat. Your interviewer walks out to meet you here when it is time, so there is nothing to book.',
    color: 'yellow',
  },
  {
    title: 'Is the room free?',
    text: 'The sign by each door shows who is in. If yours is in use, press Knock on its sign and wait to be let in.',
    color: 'blue',
  },
  {
    title: 'Before you start',
    text: 'Check your camera and microphone in the Call dock, and grab a coffee or a glass of water.',
    color: 'green',
  },
];

// The rooms' front walls, which the waiting area's wall pieces stand and hang on, facing it.
const [I1, I2, DEBRIEF] = SUITE_ROOMS as [IndoorRoom, IndoorRoom, IndoorRoom];

const SUITE_FLOOR: OfficePiece[] = [
  // The waiting area: the board, two sofas on rugs an aisle apart with a Floor Lamp at each outer end and a Fish Tank
  // in front of them to calm the nerves (fish-tank.md), coffee and water, and a Phone Booth for a quiet call before it
  // starts (docs/specs/009-elements/workday-pieces.md "Phone Booth").
  { kind: 'rug', x: 260, y: 660 },
  { kind: 'sofa', x: 284, y: 680, facing: 'n' },
  { kind: 'rug', x: 540, y: 660 },
  { kind: 'sofa', x: 564, y: 680, facing: 'n' },
  standAt('floor-lamp', 262, 760),
  standAt('floor-lamp', 738, 760),
  { kind: 'fish-tank', x: 444, y: 540 },
  // On Interview 1's front wall: a coat rack and a bookshelf left of its door, a values Poster and the Clock right of it.
  outside('coat-rack', I1, 's', 50),
  outside('bookshelf', I1, 's', 150),
  { kind: 'poster', x: I1.x + 380, y: 470, variant: 'landscape' },
  { kind: 'world-clock', x: 532, y: 480 },
  // On Interview 2's front wall: the Notice Board left of its door, the team they would join right of it
  // (social-pieces.md "Photo Wall").
  { kind: 'notice-board', x: I2.x + 40, y: 470, notes: SUITE_NOTES },
  { kind: 'photo-wall', x: I2.x + 360, y: 470 },
  // On the Debrief Room's front wall: the Phone Booth and two more values Posters left of its door, coffee and water
  // right of it.
  { kind: 'phone-booth', x: DEBRIEF.x + 20, y: 470 },
  { kind: 'poster', x: DEBRIEF.x + 120, y: 470, variant: 'landscape' },
  { kind: 'poster', x: DEBRIEF.x + 210, y: 470, variant: 'landscape' },
  { kind: 'coffee-machine', x: DEBRIEF.x + 460, y: 470 },
  { kind: 'water-cooler', x: DEBRIEF.x + 550, y: 470 },
  // The front desk by the entrance: whoever walks in is welcomed, and its bell calls the interviewer.
  { kind: 'reception-desk', x: 560, y: 860 },
  { kind: 'directory', x: SUITE_W / 2 + 80, y: 860 },
  { kind: 'plant', x: 40, y: 900 },
  { kind: 'plant', x: SUITE_W - 100, y: 900 },
];

export function buildInterviewSuite(cx: number, cy: number): Element[] {
  return campusPlan(cx, cy, {
    width: SUITE_W,
    height: SUITE_H,
    rooms: SUITE_ROOMS,
    open: SUITE_FLOOR,
    // In the waiting area, the interview rooms' doors and signs ahead.
    arrival: {
      dx: 0,
      dy: 200,
    },
  });
}

// --- Client Lounge -----------------------------------------------------------------

const LOUNGE_W = 1960;
const LOUNGE_H = 1160;

const BOARDROOM = { w: 760, h: 480 };

const LOUNGE_ROOMS: IndoorRoom[] = [
  {
    // A Long Table for the big meeting (docs/specs/009-elements/office.md "Long Table"), the Screen over its middle and a
    // Clock.
    name: 'Boardroom',
    x: 60,
    y: 60,
    w: 760,
    h: 480,
    indoor: true,
    door: { side: 's', at: 380, sign: 1 },
    windows: [
      { side: 'n', at: 140 },
      { side: 'w', at: 240 },
    ],
    pieces: [
      { kind: 'screen', x: 284, y: 4 },
      { kind: 'world-clock', x: 572, y: 44 },
      { kind: 'meeting-table', x: 100, y: 160, variant: 'long' },
      { kind: 'plant', x: 24, y: 52 },
      { kind: 'plant', x: 700, y: 52 },
      // A Whiteboard on the right wall, a Drinks Cabinet on the left for the client, and a Floor Lamp in each front
      // corner (docs/specs/012-collaboration/immersive-templates.md "Client Lounge").
      { kind: 'whiteboard', x: 760 - 15 - 140, y: 380, w: 140 },
      against('drinks-cabinet', 'w', 380, BOARDROOM),
      standAt('floor-lamp', 150, 452),
      standAt('floor-lamp', 540, 452),
    ],
  },
  {
    // Glass, so a client waiting in the lounge sees the pitch is on.
    name: 'Pitch Room',
    // A wall's width over the Boardroom's, and the Quiet Room a wall's width over it: one wall between each.
    x: 810,
    y: 60,
    w: 560,
    h: 400,
    indoor: true,
    glass: true,
    door: { side: 's', at: 280, sign: 1, variant: 'sliding' },
    pieces: [
      // The client's project on a Plan Board beside the Screen (team-pieces.md "Plan Board"), an Easel Whiteboard by
      // the table to sketch on, and a Floor Lamp in each front corner.
      { kind: 'plan-board', x: 70, y: 4, w: 180 },
      { kind: 'screen', x: 300, y: 4, w: 160 },
      { kind: 'meeting-table', x: 164, y: 130 },
      standAt('whiteboard-easel', 476, 280),
      { kind: 'plant', x: 480, y: 52 },
      standAt('floor-lamp', 50, 372),
      standAt('floor-lamp', 510, 372),
    ],
  },
  {
    // Two Phone Booths and an Office Pod, each a call of its own, for a call the room should not hear.
    name: 'Quiet Room',
    x: 1360,
    y: 60,
    w: 540,
    h: 400,
    indoor: true,
    door: { side: 's', at: 240, sign: 1 },
    windows: [{ side: 'e', at: 200 }],
    pieces: [
      { kind: 'phone-booth', x: 160, y: 60 },
      { kind: 'phone-booth', x: 256, y: 60 },
      { kind: 'office-pod', x: 340, y: 60 },
      { kind: 'plant', x: 460, y: 300 },
      // A Reading Nook on the left wall facing a round rug, its Floor Lamp at its end.
      { kind: 'reading-nook', x: 20, y: 236, facing: 'w' },
      { kind: 'rug', x: 150, y: 226, variant: 'round' },
      standAt('floor-lamp', 64, 212),
    ],
  },
];

const stools = (xs: readonly number[], y: number): OfficePiece[] =>
  xs.map((x) => ({ kind: 'bar-stool' as const, x, y }));

const LOUNGE_FLOOR: OfficePiece[] = [
  // The lounge: two sofas on Persian Rugs an aisle apart, to wait or talk in, a Floor Lamp at each outer end and a
  // Fish Tank in front of them (fish-tank.md).
  { kind: 'rug', x: 70, y: 756, variant: 'persian' },
  { kind: 'sofa', x: 124, y: 780, facing: 'n' },
  { kind: 'rug', x: 366, y: 756, variant: 'persian' },
  { kind: 'sofa', x: 420, y: 780, facing: 'n' },
  standAt('floor-lamp', 100, 860),
  standAt('floor-lamp', 596, 860),
  { kind: 'fish-tank', x: 292, y: 620 },
  // The portfolio: a Team Photo Wall on the Pitch Room's front wall left of its door, and two large Posters, one
  // right of it and one on the Boardroom's front wall (poster.md).
  { kind: 'photo-wall', x: 860, y: 470 },
  { kind: 'poster', x: 1170, y: 470, variant: 'large-landscape' },
  { kind: 'poster', x: 580, y: 550, variant: 'large-landscape' },
  // The coffee bar: a bar with stools, and behind it a coffee machine and a drinks fridge against the Quiet Room's
  // front wall, right of its door.
  { kind: 'bar', x: 1500, y: 700 },
  ...stools([1520, 1580, 1640, 1700], 830),
  { kind: 'coffee-machine', x: 1720, y: 470 },
  { kind: 'drinks-fridge', x: 1810, y: 470 },
  // The front desk by the entrance, its Welcome and its bell for a client arriving.
  { kind: 'reception-desk', x: 800, y: 1000 },
  { kind: 'directory', x: LOUNGE_W / 2 + 80, y: 1020 },
  { kind: 'plant', x: 40, y: 1040 },
  { kind: 'plant', x: 1880, y: 1040 },
];

export function buildClientLounge(cx: number, cy: number): Element[] {
  return campusPlan(cx, cy, {
    width: LOUNGE_W,
    height: LOUNGE_H,
    rooms: LOUNGE_ROOMS,
    open: LOUNGE_FLOOR,
    // In the lounge, the front desk behind and every room's door ahead.
    arrival: {
      dx: 0,
      dy: 240,
    },
  });
}
