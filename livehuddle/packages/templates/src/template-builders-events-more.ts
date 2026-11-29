// Two Events Spaces for learning and making together (docs/specs/012-collaboration/virtual-office-template.md
// "Classroom and Hackathon Hall", Work Tracker 1076): a Classroom with three breakout rooms to split into, and a
// Hackathon Hall with team tables on the floor, a demo stage, a mentor room, a nap room and a snack bar. Each is a
// building of closed rooms round a lobby or a floor that is a room of its own, sharing their walls (`campusPlan` with
// indoor rooms): every room has a Door and a Room Sign inside it, and a Directory stands by the entrance. Drawn at
// their final size for the 3D view (virtual-office-template.md "Laid out for the 3D view").
//
// Each builder is pure apart from the Notice Board's pin time (template-notes.ts): it takes a centre (cx, cy) and
// returns a fresh Element[], floors first.

import type { Element } from '@livehuddle/document';
import { campusPlan, type IndoorRoom } from './template-campus-parts';
import type { TemplateNote } from './template-notes';
import type { OfficePiece } from './template-office-parts';
import {
  against,
  besideX,
  belowY,
  standAt,
  withSigns,
  sofaOnRug,
  BAR_STOOL_Y,
} from './template-3d-place';
import { floorLamp, lampOnTable } from './template-events-parts';
import { hangSized, padAt, postersOn } from './template-place-parts';

// A row of desks side by side, each sitter facing up the room, toward the front (models centred on `y`).
const deskRow = (xs: readonly number[], y: number): OfficePiece[] =>
  xs.map((x) => standAt('desk', x, y, 's'));
// A row of chairs facing up the room.
const chairRow = (xs: readonly number[], y: number): OfficePiece[] =>
  xs.map((x) => standAt('chair', x, y, 's'));

// Three Bean Bags along the bottom of a round rug, its top left at (x, y), facing up across it.
const beanBagsOnRug = (x: number, y: number): OfficePiece[] => [
  { kind: 'rug', x, y, variant: 'round' },
  ...[10, 80, 150].map((dx) => standAt('bean-bag', x + dx, y + 140, 's')),
];

// --- Classroom ---------------------------------------------------------------------

const CLASS_NOTES: readonly TemplateNote[] = [
  {
    title: 'Today’s lesson',
    text: 'We start together at the front, then split into the breakout rooms for the exercise. Your teacher says which room is yours.',
    color: 'yellow',
  },
  {
    title: 'In a breakout',
    text: 'Each breakout is a call of its own, with a Timer on the wall. When it rings, come back to the classroom.',
    color: 'green',
  },
  {
    title: 'Questions',
    text: 'Raise your hand from the Call dock, or pin a question here and we answer it at the end.',
    color: 'blue',
  },
];

// The classroom, the lobby down its right side, and the three breakouts down the lobby's other side.
// A hundred and fifty px deeper than before the immersive pass, for its bookshelves and its class pet along the back.
const CLASS = { x: 75, y: 75, w: 1250, h: 1100 };
const LOBBY = { x: besideX(CLASS), y: 75, w: 400, h: 0 };
const B1 = { x: besideX(LOBBY), y: 75, w: 800, h: 445 };
const B2 = { ...B1, y: belowY(B1) };
const B3 = { ...B1, y: belowY(B2) };
LOBBY.h = B3.y + B3.h - LOBBY.y;
const CLASS_W = B1.x + B1.w + 75;
const CLASS_H = LOBBY.y + LOBBY.h + 75;

// A breakout room: a table under a Screen, and a Timer for the exercise.
const breakout = (name: string, box: typeof B1): IndoorRoom => ({
  name,
  ...box,
  indoor: true,
  door: { side: 'w', at: 222, sign: 1 },
  windows: [{ side: 'e', at: 222 }],
  pieces: [
    against('screen', 'n', 400, box),
    { kind: 'meeting-table', x: 284, y: 170 },
    { kind: 'timer', x: 600, y: 60 },
    // An Easel Whiteboard by the table, to sketch on together (docs/specs/009-elements/whiteboard.md).
    { kind: 'whiteboard-easel', x: 600, y: 180 },
    against('plant', 's', 740, box),
    // A Clock to keep the exercise to time, and a lamp on the table (immersive-templates-more.md "Classroom").
    against('world-clock', 'w', 90, box),
    lampOnTable(284, 170),
  ],
});

const classRooms = (): IndoorRoom[] => [
  {
    name: 'Classroom',
    ...CLASS,
    indoor: true,
    door: { side: 'e', at: 940, sign: -1 },
    windows: [
      { side: 'w', at: 425 },
      { side: 'w', at: 790 },
    ],
    pieces: [
      // The front wall: the class board, a Whiteboard to sketch on together (docs/specs/009-elements/whiteboard.md),
      // the Screen, and the lesson's Plan Board (docs/specs/009-elements/team-pieces.md "Plan Board").
      against('notice-board', 'n', 130, CLASS, { notes: CLASS_NOTES }),
      against('whiteboard', 'n', 360, CLASS),
      against('screen', 'n', 590, CLASS),
      against('plan-board', 'n', 900, CLASS),
      // The teacher's desk in front of the Screen, its sitter facing the class, a Desk Lamp on it.
      standAt('desk', 625, 250, 'n'),
      standAt('desk-lamp', 665, 232),
      { kind: 'timer', x: 176, y: 216 },
      // The class's dates on a Calendar Wall, a Clock and a Poster on the right wall, three Posters on the left.
      against('calendar-wall', 'e', 300, CLASS),
      against('world-clock', 'e', 440, CLASS),
      ...postersOn('e', [600], CLASS),
      ...postersOn('w', [250, 610, 960], CLASS, 'large-portrait'),
      // Two rows of six either side of a centre aisle, every sitter facing the front.
      ...deskRow([170, 300, 430, 820, 950, 1080], 450),
      ...deskRow([170, 300, 430, 820, 950, 1080], 740),
      // Along the back: two Bookshelves and the class pet's Fish Tank (docs/specs/009-elements/fish-tank.md).
      against('bookshelf', 's', 250, CLASS),
      against('bookshelf', 's', 400, CLASS),
      against('fish-tank', 's', 625, CLASS),
    ],
  },
  {
    name: 'Lobby',
    ...LOBBY,
    indoor: true,
    door: { side: 's', at: 200, sign: 1 },
    pieces: [
      against('water-cooler', 'w', 300, LOBBY),
      // Two Benches facing each other to wait on, a Floor Lamp by one, a Vending Machine past them.
      standAt('bench', 70, 450, 'w'),
      standAt('bench', LOBBY.w - 70, 450, 'e'),
      floorLamp('w', 560, LOBBY),
      against('vending-machine', 'w', 660, LOBBY),
      against('coat-rack', 's', 80, LOBBY),
      // A Signpost to the breakouts beside the Directory, and two Posters.
      standAt('signpost', 320, 900),
      ...postersOn('w', [140], LOBBY, 'large-portrait'),
      ...postersOn('n', [345], LOBBY, 'large-portrait'),
      standAt('directory', 220, 920),
      // The Lockers on the back wall, the Lobby's own (their backs reach into a wall the rooms share).
      against('lockers', 'n', 220, LOBBY),
      against('plant', 'n', 50, LOBBY),
    ],
  },
  breakout('Breakout 1', B1),
  breakout('Breakout 2', B2),
  breakout('Breakout 3', B3),
];

export function buildClassroom(cx: number, cy: number): Element[] {
  return campusPlan(cx, cy, {
    width: CLASS_W,
    height: CLASS_H,
    rooms: withSigns(classRooms()),
    // Each room's sign hangs inside it by its Door, as every Door opens onto the Lobby.
    signs: false,
    open: [],
    arrival: padAt(CLASS_W, CLASS_H, LOBBY.x + LOBBY.w / 2, 600),
  });
}

// --- Hackathon Hall ----------------------------------------------------------------

const HACK_NOTES: readonly TemplateNote[] = [
  {
    title: 'How it works',
    text: 'Form a team at a table, build until the Timer runs out, then demo from the Main Stage. Five minutes a team.',
    color: 'yellow',
  },
  {
    title: 'Stuck?',
    text: 'Mentors are in the Mentor Room. Knock on its sign, and they let you in when they are free.',
    color: 'blue',
  },
  {
    title: 'Prizes',
    text: 'Best demo, boldest idea and the crowd’s favourite. Cheer for your favourite with a reaction from the stage seats.',
    color: 'pink',
  },
  {
    title: 'Look after yourself',
    text: 'Snacks and coffee in the Snack Bar, and a Nap Pod in the Nap Room when you need ten minutes.',
    color: 'green',
  },
];

// Across the top the Main Stage, the Mentor Room and the Nap Room; below them the Snack Bar and the floor of team
// tables, sharing their walls.
// The top row 100 px wider and 125 px deeper than before the immersive pass, for the Main Stage's Cinema Screen.
const STAGE_ROOM = { x: 75, y: 75, w: 1400, h: 1000 };
const MENTOR = { x: besideX(STAGE_ROOM), y: 75, w: 600, h: 1000 };
const NAP = { x: besideX(MENTOR), y: 75, w: 525, h: 1000 };
// The Snack Bar and the Hack Floor 150 px deeper than before the immersive pass, for an easel between each pair of
// team tables.
const SNACK = { x: 75, y: belowY(STAGE_ROOM), w: 700, h: 900 };
const FLOOR = { x: besideX(SNACK), y: SNACK.y, w: NAP.x + NAP.w - besideX(SNACK), h: 900 };
// The team tables' columns and rows on the floor, and the easel between each column's pair.
const TEAM_XS = [250, 700, 1150];
const TEAM_YS = [230, 620];
const EASEL_Y = 432;
const HACK_W = FLOOR.x + FLOOR.w + 75;
const HACK_H = FLOOR.y + FLOOR.h + 75;

// Where the Main Stage's stage stands along its back wall: on the right, the Cinema Screen on the left, its box clear
// of the side wall so it hangs on the back one (docs/specs/012-collaboration/immersive-templates-more.md "Hackathon
// Hall").
const HACK_STAGE_X = 790;

const hackRooms = (): IndoorRoom[] => [
  {
    name: 'Main Stage',
    ...STAGE_ROOM,
    indoor: true,
    door: { side: 's', at: 1100, sign: 1 },
    windows: [{ side: 'w', at: 600 }],
    pieces: [
      // A Cinema Screen for the demos on the left of the back wall, the stage under its curtains on the right with a
      // Screen beside it, and Balloons either side of the stage's front for the winners.
      hangSized('screen', 'n', 440, STAGE_ROOM, 'cinema'),
      { kind: 'stage', x: HACK_STAGE_X, y: 48, stageCameras: true },
      { kind: 'stage-curtains', x: HACK_STAGE_X, y: 14 },
      standAt('podium', HACK_STAGE_X + 180, 130),
      against('screen', 'n', 1270, STAGE_ROOM),
      standAt('balloons', HACK_STAGE_X + 30, 236),
      standAt('balloons', HACK_STAGE_X + 330, 236),
      // The demo seats: two rows of six facing the stage either side of an aisle.
      ...chairRow([480, 560, 640, 860, 940, 1020], 540),
      ...chairRow([480, 560, 640, 860, 940, 1020], 760),
      // A Floor Lamp in each back corner, so the hall is lit at its edges (the right one on the side wall, clear of
      // what hangs on the Hack Floor's side of the front wall).
      floorLamp('s', 60, STAGE_ROOM),
      floorLamp('e', 900, STAGE_ROOM),
    ],
  },
  {
    name: 'Mentor Room',
    ...MENTOR,
    indoor: true,
    door: { side: 's', at: 200, sign: 1 },
    pieces: [
      against('screen', 'n', 300, MENTOR),
      { kind: 'meeting-table', x: 184, y: 200 },
      lampOnTable(184, 200),
      against('plant', 'n', 60, MENTOR),
      against('plant', 'n', 540, MENTOR),
      // A Whiteboard on the left wall to work a problem through (docs/specs/009-elements/whiteboard.md).
      against('whiteboard', 'w', 520, MENTOR),
      // A sofa on the right wall to wait on, looking over its rug, a Floor Lamp at its end.
      ...sofaOnRug('e', 620, MENTOR, { w: 140, h: 200, variant: 'kilim' }),
      floorLamp('e', 490, MENTOR),
    ],
  },
  {
    name: 'Nap Room',
    ...NAP,
    indoor: true,
    door: { side: 's', at: 260, sign: 1 },
    windows: [{ side: 'e', at: 400 }],
    pieces: [
      standAt('nap-pod', 140, 170),
      standAt('nap-pod', 385, 170),
      // A Reading Nook on the left wall with a Floor Lamp beside it, and three Bean Bags round a rug.
      against('reading-nook', 'w', 450, NAP),
      floorLamp('w', 580, NAP),
      ...beanBagsOnRug(290, 400),
      against('plant', 'w', 720, NAP),
    ],
  },
  {
    name: 'Snack Bar',
    ...SNACK,
    indoor: true,
    door: { side: 'e', at: 375, sign: 1 },
    windows: [{ side: 'w', at: 700 }],
    pieces: [
      against('bar', 'n', 140, SNACK),
      against('bar', 'n', 380, SNACK),
      ...[70, 130, 190, 250, 310, 370, 430, 490].map((x) =>
        standAt('bar-stool', x, BAR_STOOL_Y, 's'),
      ),
      // A Kitchen Counter with a Microwave on it for the pizza, the Vending Machine beside it.
      against('kitchen-counter', 'w', 300, SNACK),
      standAt('microwave', 52, 300, 'e'),
      against('vending-machine', 'w', 450, SNACK),
      against('drinks-fridge', 'n', 580, SNACK),
      against('coffee-machine', 'n', 655, SNACK),
      floorLamp('s', 60, SNACK),
      against('plant', 's', 640, SNACK),
    ],
  },
  {
    // The floor of team tables with an Easel Whiteboard between each pair, the board of how it works, a Plan Board of
    // the judging and the schedule, a Clock and a Timer for the deadline, Posters, and Bean Bags to rest on.
    name: 'Hack Floor',
    ...FLOOR,
    indoor: true,
    door: { side: 's', at: 1000, sign: 1 },
    pieces: [
      ...TEAM_XS.flatMap((x): OfficePiece[] => [
        ...TEAM_YS.map((y): OfficePiece => ({ kind: 'meeting-table', x, y })),
        { kind: 'whiteboard-easel', x: x + 52, y: EASEL_Y },
        lampOnTable(x, TEAM_YS[0]!),
      ]),
      // On the back wall, clear of the three Doors onto it: the Plan Board and two Posters; the deadline's Clock on the
      // right wall.
      against('plan-board', 'n', 655, FLOOR),
      ...postersOn('n', [1030, 1230], FLOOR, 'large-portrait'),
      { kind: 'timer', x: 1640, y: 44 },
      ...postersOn('w', [150, 620], FLOOR, 'large-portrait'),
      against('notice-board', 'e', 200, FLOOR, { notes: HACK_NOTES }),
      { kind: 'rug', x: 1480, y: 330, variant: 'round' },
      ...[1490, 1560, 1630].map((x) => standAt('bean-bag', x, 470, 's')),
      against('world-clock', 'e', 420, FLOOR),
      floorLamp('e', 600, FLOOR),
      standAt('directory', 1500, 760),
      against('plant', 's', 60, FLOOR),
      against('plant', 's', FLOOR.w - 60, FLOOR),
    ],
  },
];

export function buildHackathonHall(cx: number, cy: number): Element[] {
  return campusPlan(cx, cy, {
    width: HACK_W,
    height: HACK_H,
    rooms: withSigns(hackRooms()),
    // Each room's sign hangs inside it by its Door, as every Door opens onto the Hack Floor.
    signs: false,
    open: [],
    arrival: padAt(HACK_W, HACK_H, FLOOR.x + 1040, FLOOR.y + 500),
  });
}
