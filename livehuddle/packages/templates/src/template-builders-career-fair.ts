// The Career Fair (docs/specs/012-collaboration/new-space-templates.md "Career Fair"): a careers day, employers at
// booths, students walking the hall, short interviews in small rooms. Carpet tiles underfoot.
//
// - Booth Hall, the big room: ten Office Pods as employer booths, five along the back wall either side of the Large
//   Screen and five along the front between the interview rooms' doors, a Poster and Balloons beside each, and two
//   Signposts where the aisles meet.
// - Interview Row along the front: four small rooms, each with a Meeting Table, a Timer and a Diagram Board, and a Room
//   Sign so a passer-by knocks.
// - The Info Desk (the entrance) and the Waiting Lounge down the right.
//
// Drawn at its final size for the 3D view (virtual-office-template.md "Laid out for the 3D view").
//
// Pure: it takes a centre (cx, cy) and returns a fresh Element[], floors first.

import type { Element } from '@livehuddle/document';
import type { OfficePiece } from './template-office-parts';
import type { TemplateNote } from './template-notes';
import { campusPlan, type IndoorRoom } from './template-campus-parts';
import { against, besideX, belowY, sofaOnRug, standAt } from './template-3d-place';
import { hangSized, padAt, postersOn } from './template-place-parts';
import { tableWithChairs, withBackSigns, withExtraDoors } from './template-new-parts';

const HALL = { x: 75, y: 75, w: 2210, h: 1000 };
const INFO = { x: besideX(HALL), y: 75, w: 640, h: 520 };
const WAIT = { x: INFO.x, y: belowY(INFO), w: 640, h: HALL.y + HALL.h - belowY(INFO) };
const ROW_Y = belowY(HALL);
const INTERVIEW = { w: 560, h: 520 };
const INTERVIEW_XS = [75, 625, 1175, 1725] as const;
const W = INFO.x + INFO.w + 75;
const H = ROW_Y + INTERVIEW.h + 75;
// Each interview room's door onto the hall, px along its back wall.
const INTERVIEW_DOOR = 280;

// The booths: five along the back wall, either side of the Screen, and five along the front, between the interview
// rooms' doors (hall px along).
const BACK_BOOTHS = [150, 480, 810, 1400, 1730] as const;
const FRONT_BOOTHS = [120, 555, 1105, 1655, 2100] as const;

const EMPLOYERS: readonly TemplateNote[] = [
  {
    title: 'Today’s employers',
    text: 'Ten booths in the Booth Hall, each with its poster. Walk up to a booth to talk to whoever is in it.',
    color: 'yellow',
  },
  {
    title: 'Interviews',
    text: 'Short interviews in the Interview Row along the front of the hall: knock on a room’s sign, and the Timer keeps each to time.',
    color: 'blue',
  },
  {
    title: 'Waiting your turn',
    text: 'The Waiting Lounge is through the door behind you: coffee, water and a clock so you are never late.',
    color: 'green',
  },
];

const booths = (): OfficePiece[] => [
  ...BACK_BOOTHS.flatMap((x, i) => [
    against('office-pod', 'n', x, HALL),
    standAt('balloons', x + 120, 230),
    ...postersOn('n', [i === 2 ? x - 130 : x + 130], HALL, 'portrait'),
  ]),
  ...FRONT_BOOTHS.flatMap((x, i) => [
    against('office-pod', 's', x, HALL),
    standAt('balloons', i === 0 ? x + 120 : x - 120, HALL.h - 120),
    // Beside it on the front wall, or on the side wall by the corner booths.
    ...(i === 0
      ? postersOn('w', [HALL.h - 300], HALL, 'portrait')
      : i === 4
        ? postersOn('e', [HALL.h - 300], HALL, 'portrait')
        : postersOn('s', [x + 130], HALL, 'portrait')),
  ]),
];

const interviewRoom = (n: number, x: number): IndoorRoom => {
  const box = { ...INTERVIEW };
  return {
    name: `Interview ${n}`,
    x,
    y: ROW_Y,
    ...box,
    indoor: true,
    door: { side: 'n', at: INTERVIEW_DOOR, sign: n % 2 === 0 ? -1 : 1 },
    pieces: [
      // A Meeting Table with a Table Lamp, the Diagram Board on the side wall, the Timer by the table.
      ...tableWithChairs(n % 2 === 0 ? 98 : 230, 200, { top: false, lamp: true }),
      hangSized('diagram-board', n % 2 === 0 ? 'e' : 'w', 300, box, 'small'),
      { kind: 'timer', x: n % 2 === 0 ? 400 : 30, y: 400 },
    ],
  };
};

const rooms = (): IndoorRoom[] => [
  {
    name: 'Booth Hall',
    ...HALL,
    indoor: true,
    door: { side: 'w', at: 500, sign: 1 },
    pieces: [
      ...booths(),
      // The Large Screen on the back wall, Signposts where the aisles meet, Floor Lamps in the back corners.
      hangSized('screen', 'n', 1105, HALL, 'large'),
      standAt('signpost', 700, 520),
      standAt('signpost', 1500, 520),
      against('floor-lamp', 'w', 120, HALL),
      against('floor-lamp', 'e', 120, HALL),
      against('plant', 'e', 360, HALL),
    ],
  },
  {
    name: 'Info Desk',
    ...INFO,
    indoor: true,
    // The entrance's Double Door; its door into the hall is the second (withExtraDoors).
    door: { side: 'e', at: 260, sign: 1, variant: 'double' },
    pieces: [
      standAt('reception-desk', 320, 200, 'n'),
      standAt('directory', 470, 420),
      against('notice-board', 'n', 320, INFO, { notes: EMPLOYERS }),
      against('floor-lamp', 'n', 560, INFO),
      against('plant', 's', 90, INFO),
    ],
  },
  {
    name: 'Waiting Lounge',
    ...WAIT,
    indoor: true,
    door: { side: 'w', at: 300, sign: 1 },
    pieces: [
      // Two sofas on rugs, a Floor Lamp by each, the Coffee Machine, the Water Cooler and the Clock.
      ...sofaOnRug('s', 220, WAIT),
      ...sofaOnRug('s', 470, WAIT),
      against('floor-lamp', 's', 80, WAIT),
      against('floor-lamp', 's', 600, WAIT),
      against('coffee-machine', 'e', 150, WAIT),
      against('water-cooler', 'e', 250, WAIT),
      against('world-clock', 'e', 380, WAIT),
    ],
  },
  ...INTERVIEW_XS.map((x, i) => interviewRoom(i + 1, x)),
];

export function buildCareerFair(cx: number, cy: number): Element[] {
  const plan = campusPlan(cx, cy, {
    width: W,
    height: H,
    // Each sign on its room's back wall, clear of the booths and boards.
    rooms: withBackSigns(rooms(), {
      'Booth Hall': 1960,
      'Info Desk': 130,
      'Waiting Lounge': 120,
      'Interview 1': 400,
      'Interview 2': 400,
      'Interview 3': 400,
      'Interview 4': 160,
    }),
    signs: false,
    open: [],
    // In the Booth Hall's first aisle, the Info Desk behind.
    arrival: padAt(W, H, HALL.x + 1950, HALL.y + 520),
  });
  return withExtraDoors(plan, [{ room: 'Info Desk', side: 'w', at: 260 }]);
}
