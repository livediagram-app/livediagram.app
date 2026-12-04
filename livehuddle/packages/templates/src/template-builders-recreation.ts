// The Recreation Spaces (docs/specs/012-collaboration/virtual-office-template.md "Spaces"): a Rooftop Bar and a Cafe,
// somewhere to unwind together, furnished from the bar pieces (a Bar, Bar Stools, a Drinks Cabinet and a Drinks
// Fridge), sofas and chairs. Built with spacePlan (template-office-parts.ts).
//
// Each builder is pure: it takes a centre (cx, cy) and returns a fresh Element[], floors first.
//
// Drawn at their final size for the 3D view (virtual-office-template.md "Laid out for the 3D view"), and dressed by the
// immersive pass (docs/specs/012-collaboration/immersive-templates-more.md "Rooftop Bar", "Cafe"): a fire pit, a Karaoke
// Mic before a Screen and festoons on the roof; a kitchen, a Chess Table, menus and a pavement terrace at the Cafe; a
// lamp wherever someone sits.

import type { Element } from '@livehuddle/document';
import { arrival } from './template-arrival';
import {
  SPACE_BELOW,
  SPACE_HEAD,
  spacePlan,
  type OfficePiece,
  type OfficeRoom,
} from './template-office-parts';
import { against, standAt, sofaOnRug, BAR_STOOL_Y } from './template-3d-place';
import { hangSized, postersOn, treeOf } from './template-place-parts';
import type { TemplateNote } from './template-notes';

// A row of Bar Stools, their sitters facing up at the counter, models centred on `y`.
function stools(xs: readonly number[], y: number): OfficePiece[] {
  return xs.map((x) => standAt('bar-stool', x, y, 's'));
}

// A lounge by the front wall: a sofa against it facing up over its rug, a chair beside the rug turned to the sofa
// (`side` the side of the sofa the chair stands on). `at` is the sofa's middle along the wall.
function lounge(at: number, room: { w: number; h: number }, side: 'left' | 'right'): OfficePiece[] {
  return [
    ...sofaOnRug('s', at, room),
    side === 'right'
      ? standAt('chair', at + 170, room.h - 180, 'e')
      : standAt('chair', at - 170, room.h - 180, 'w'),
  ];
}

// --- Rooftop Bar -------------------------------------------------------------------

const ROOF = { w: 1375, h: 775 };
// The fire pit in the middle of the terrace, ringed by three Benches facing it.
const PIT = { x: ROOF.w / 2, y: 490 };
// The match-night Screen on the back wall past the fridge, its Karaoke Mic before it.
const SCREEN_AT = 1080;

export function buildRooftopBar(cx: number, cy: number): Element[] {
  const width = ROOF.w;
  const height = SPACE_HEAD + ROOF.h + SPACE_BELOW;
  const x0 = cx - width / 2;
  const y0 = cy - height / 2;
  const rooms: OfficeRoom[] = [
    {
      name: 'Rooftop Bar',
      x: 0,
      y: 0,
      ...ROOF,
      door: 's',
      pieces: [
        // Along the back: a palm and a cherry in the corners, the Drinks Cabinet, the long Bar of two counters and
        // the fridge, then the Small Screen for match nights with Balloons either side.
        treeOf('palm', 80, 130),
        against('drinks-cabinet', 'n', 220, ROOF),
        against('bar', 'n', 440, ROOF),
        against('bar', 'n', 680, ROOF),
        against('drinks-fridge', 'n', 880, ROOF),
        hangSized('screen', 'n', SCREEN_AT, ROOF, 'small'),
        standAt('balloons', SCREEN_AT - 110, 80),
        standAt('balloons', SCREEN_AT + 110, 80),
        treeOf('cherry', ROOF.w - 80, 130),
        ...stools([350, 410, 470, 530, 590, 650, 710, 770], BAR_STOOL_Y),
        // The Karaoke Mic before the Screen, whose words it shows (gathering-pieces.md "Karaoke Mic"), the Jukebox
        // on the side wall beside it.
        standAt('karaoke-mic', SCREEN_AT, 230),
        against('jukebox', 'e', 230, ROOF),
        // The fire pit, a Bench on three sides facing it, the fourth open to the doorway.
        standAt('campfire', PIT.x, PIT.y),
        standAt('bench', PIT.x, PIT.y - 110, 'n'),
        standAt('bench', PIT.x - 150, PIT.y + 30, 'w'),
        standAt('bench', PIT.x + 150, PIT.y + 30, 'e'),
        // Two Team Gardens as planters either side of the fire.
        standAt('garden-bed', 330, 430),
        standAt('garden-bed', ROOF.w - 330, 430),
        // Two lounges either side of the doorway, a Floor Lamp at each sofa's outer end.
        ...lounge(300, ROOF, 'right'),
        ...lounge(ROOF.w - 300, ROOF, 'left'),
        standAt('floor-lamp', 190, ROOF.h - 60),
        standAt('floor-lamp', ROOF.w - 190, ROOF.h - 60),
        // A Hammock on each side wall, Outdoor Plants by the way in.
        against('hammock', 'w', 380, ROOF),
        against('hammock', 'e', 380, ROOF),
        against('outdoor-plant', 'w', 640, ROOF),
        against('outdoor-plant', 'e', 640, ROOF),
        // Festoon Lights strung down the terrace either side, behind the planters (outdoor-lights.md), and a Lantern
        // either side of the doorway.
        standAt('festoon-lights', 175, 430, 'e'),
        standAt('festoon-lights', ROOF.w - 175, 430, 'e'),
        standAt('lantern', ROOF.w / 2 - 95, ROOF.h - 40),
        standAt('lantern', ROOF.w / 2 + 95, ROOF.h - 40),
      ],
    },
  ];
  return spacePlan(
    x0,
    y0,
    rooms,
    // On the terrace between the fire pit and the doorway.
    arrival({ x: cx, y: y0 + SPACE_HEAD + 650 }),
  );
}

// --- Cafe --------------------------------------------------------------------------

const CAFE = { w: 1250, h: 725 };
// The pavement terrace in front (immersive-templates-more.md "Cafe"): its depth below the front wall, the pavement
// along its kerb, and the path out from the Door to it.
const TERRACE = 420;
const PAVE = 112;
const DOOR_W = 96;
// The two tables on the right, each lit by a Table Lamp.
const TABLES = [150, 450] as const;
const TABLE_X = 920;

// The community board by the tables.
const CAFE_NOTES: readonly TemplateNote[] = [
  {
    title: 'Chess club',
    text: 'Chess at the board by the window on Thursdays from 5. Beginners welcome, the regulars will teach you.',
    color: 'yellow',
  },
  {
    title: 'Lost and found',
    text: 'A blue umbrella and a pair of gloves are behind the counter. Ask at the till.',
    color: 'blue',
  },
  {
    title: 'Open mic',
    text: 'Poetry and acoustic sets on the last Friday of the month. Sign up at the counter.',
    color: 'pink',
  },
];

export function buildCafe(cx: number, cy: number): Element[] {
  const width = CAFE.w;
  const height = SPACE_HEAD + CAFE.h + TERRACE + SPACE_BELOW;
  const x0 = cx - width / 2;
  const y0 = cy - height / 2;
  const mid = CAFE.w / 2;
  const kerb = CAFE.h + TERRACE - PAVE;
  const rooms: OfficeRoom[] = [
    {
      name: 'Cafe',
      x: 0,
      y: 0,
      ...CAFE,
      door: 's',
      windows: [
        { side: 's', at: 275 },
        { side: 's', at: 990 },
        { side: 'w', at: 375 },
      ],
      pieces: [
        // The counter with its stools, coffee and the fridge along the back wall, then the kitchen: a Kitchen
        // Counter with a Kettle on it and a Fridge.
        against('bar', 'n', 160, CAFE),
        ...stools([70, 130, 190, 250], BAR_STOOL_Y),
        against('coffee-machine', 'n', 360, CAFE),
        against('drinks-fridge', 'n', 460, CAFE),
        against('kitchen-counter', 'n', 585, CAFE),
        standAt('kettle', 585, 62),
        against('fridge', 'n', 695, CAFE),
        // The menu: three small landscape Posters on the back wall over the tables.
        ...postersOn('n', [860, 980, 1100], CAFE, 'small-landscape'),
        // Two tables on the right, a Table Lamp on each, a pair of chairs facing each other in the middle.
        ...TABLES.map((y) => ({ kind: 'meeting-table' as const, x: TABLE_X, y })),
        ...TABLES.map((y) => standAt('table-lamp', TABLE_X + 116, y + 84)),
        standAt('chair', 465, 380, 'w'),
        standAt('chair', 545, 380, 'e'),
        // The community Notice Board on the side wall between the tables.
        against('notice-board', 'e', 384, CAFE, { notes: CAFE_NOTES }),
        // A Chess Table for two by the window.
        standAt('chess-table', 500, 600),
        // The sofa nook: a sofa against the front wall over a Striped Rug, a Floor Lamp at its end, a Bookshelf
        // beside it on the side wall, the dog's bed by it.
        ...sofaOnRug('s', 220, CAFE, { variant: 'striped' }),
        standAt('floor-lamp', 100, CAFE.h - 50),
        against('bookshelf', 'w', 540, CAFE),
        standAt('pet-bed', 350, 650),
        // A Coat Rack and an Umbrella Stand beside the door.
        against('coat-rack', 's', mid + 110, CAFE),
        against('umbrella-stand', 's', mid + 175, CAFE),
        against('plant', 'n', 1190, CAFE),
        against('plant', 's', 1190, CAFE),
      ],
    },
  ];
  // The terrace in front: a path from the Door out to the pavement along the kerb, Festoon Lights strung along the
  // cafe's front behind its seats, a Chess Table on the left, two Benches under a Garden Umbrella on the right, a
  // Bike Rack and a Street Lamp at the kerb (outdoor-lights.md: a Street Lamp by the road).
  const below = CAFE.h;
  const terrace: OfficePiece[] = [
    { kind: 'garden-path', x: mid - DOOR_W / 2, y: below, w: DOOR_W, h: kerb - below },
    { kind: 'garden-path', x: 0, y: kerb, w: CAFE.w, h: PAVE },
    standAt('festoon-lights', 330, below + 60),
    standAt('festoon-lights', 950, below + 60),
    standAt('chess-table', 330, below + 175),
    standAt('bench', 820, below + 190, 'w'),
    standAt('garden-umbrella', 950, below + 170),
    standAt('bench', 1080, below + 190, 'e'),
    standAt('bike-rack', 130, kerb - 50),
    standAt('street-lamp', mid - 150, kerb - 16),
  ];
  return spacePlan(
    x0,
    y0,
    rooms,
    // In the middle of the cafe, the counter on one side and the tables on the other.
    arrival({ x: x0 + 720, y: y0 + SPACE_HEAD + 300 }),
    terrace,
  );
}
