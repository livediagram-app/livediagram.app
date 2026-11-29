// The Networking Mixer (docs/specs/012-collaboration/new-space-templates.md "Networking Mixer"): a meetup or community
// evening for about thirty people. Arrive at the Name-tag Desk, mingle at the high tables on the Main Floor, try a few
// rounds in the Speed Networking Room, get a drink at the Bar, step away to the Quiet Corner, hear the host on the
// stage. Terrazzo underfoot.
//
// - Main Floor, the big room top left: eight high tables on Round Rugs, a small Stage with the host's Karaoke Mic and
//   a Medium Screen behind it, Balloons at its corners, Festoon Lights along the back wall and the Sponsor Wall of six
//   Posters down the left.
// - The Bar and the Quiet Corner down the right, the Name-tag Desk (the entrance), the Coat Room and the Speed
//   Networking Room along the bottom.
//
// Drawn at its final size for the 3D view (virtual-office-template.md "Laid out for the 3D view").
//
// Pure: it takes a centre (cx, cy) and returns a fresh Element[], floors first.

import type { Element } from '@livehuddle/document';
import type { OfficePiece } from './template-office-parts';
import type { TemplateNote } from './template-notes';
import { campusPlan, type IndoorRoom } from './template-campus-parts';
import { against, besideX, belowY, standAt, BAR_STOOL_Y } from './template-3d-place';
import { padAt, postersOn } from './template-place-parts';
import { withExtraDoors, withBackSigns } from './template-new-parts';

const MAIN = { x: 75, y: 75, w: 1500, h: 1000 };
const BAR = { x: besideX(MAIN), y: 75, w: 700, h: 520 };
const QUIET = { x: BAR.x, y: belowY(BAR), w: 700, h: MAIN.y + MAIN.h - belowY(BAR) };
const NAMETAG = { x: 75, y: belowY(MAIN), w: 600, h: 480 };
const COAT = { x: besideX(NAMETAG), y: NAMETAG.y, w: 420, h: 480 };
const SPEED = {
  x: besideX(COAT),
  y: NAMETAG.y,
  w: BAR.x + BAR.w - besideX(COAT),
  h: 480,
};
const W = BAR.x + BAR.w + 75;
const H = NAMETAG.y + NAMETAG.h + 75;

// The Name-tag Desk's door onto the Main Floor, and the Speed Networking Room's, px along their back walls.
const NAMETAG_DOOR = 300;
const SPEED_DOOR = 250;

// A high table for a group of six on a Round Rug, its model's middle on (x, y), a Table Lamp on it when `lamp`.
const highTable = (x: number, y: number, lamp: boolean): OfficePiece[] => [
  { kind: 'rug', x: x - 170, y: y - 130, w: 340, h: 260, variant: 'round' },
  standAt('meeting-table', x, y),
  ...(lamp ? [standAt('table-lamp', x + 70, y - 40)] : []),
];

const SCHEDULE: readonly TemplateNote[] = [
  {
    title: 'Tonight',
    text: 'Doors at 6. Mingle at the high tables, then speed networking at 7 (five-minute rounds), the host’s welcome at 7:45 and drinks till late.',
    color: 'yellow',
  },
  {
    title: 'Name tags',
    text: 'Your name in the Space is your name tag: set it before you walk in, with what you do, so people know who to find.',
    color: 'blue',
  },
  {
    title: 'Speed networking',
    text: 'Take a seat at a chess table in the Speed Networking Room. When the Timer rings, the right-hand seats move one table along.',
    color: 'green',
  },
];

const rooms = (): IndoorRoom[] => [
  {
    name: 'Main Floor',
    ...MAIN,
    indoor: true,
    door: { side: 'e', at: 300, sign: 1 },
    pieces: [
      // The host's small Stage with the Karaoke Mic, the Medium Screen behind it carrying the words, Balloons at its
      // corners (gathering-pieces.md "Karaoke Mic", "Balloons").
      against('screen', 'n', 750, MAIN),
      { kind: 'stage', x: 570, y: 140, w: 360, h: 140, stageCameras: true },
      standAt('karaoke-mic', 750, 250),
      standAt('balloons', 530, 260),
      standAt('balloons', 970, 260),
      // Festoon Lights strung along the back wall either side of the stage.
      standAt('festoon-lights', 270, 110),
      standAt('festoon-lights', 1230, 110),
      // Eight high tables on Round Rugs, four of them lit.
      ...highTable(260, 450, true),
      ...highTable(590, 450, false),
      ...highTable(920, 450, true),
      ...highTable(1250, 450, false),
      ...highTable(260, 760, false),
      ...highTable(590, 760, true),
      ...highTable(920, 760, false),
      ...highTable(1250, 760, true),
      // The Sponsor Wall: six Posters down the left wall.
      ...postersOn('w', [300, 400, 500, 600, 700, 800], MAIN, 'portrait'),
      against('plant', 'e', 140, MAIN),
      against('plant', 'e', 880, MAIN),
      against('plant', 'w', 150, MAIN),
    ],
  },
  {
    name: 'Bar',
    ...BAR,
    indoor: true,
    door: { side: 'w', at: 300, sign: 1 },
    pieces: [
      against('drinks-fridge', 'n', 140, BAR),
      against('drinks-cabinet', 'n', 240, BAR),
      against('bar', 'n', 420, BAR),
      ...[330, 390, 450, 510].map((x) => standAt('bar-stool', x, BAR_STOOL_Y, 's')),
      against('jukebox', 'e', 300, BAR),
      against('floor-lamp', 'e', 440, BAR),
      against('plant', 'n', 620, BAR),
      ...postersOn('w', [450], BAR, 'portrait'),
    ],
  },
  {
    name: 'Quiet Corner',
    ...QUIET,
    indoor: true,
    door: { side: 'w', at: 250, sign: 1 },
    pieces: [
      // A Reading Nook and a sofa on a rug, a Floor Lamp by each.
      against('reading-nook', 'e', 300, QUIET),
      { kind: 'rug', x: 230, y: 230, w: 240, h: 200 },
      standAt('sofa', 350, 440, 's'),
      against('floor-lamp', 'e', 150, QUIET),
      against('floor-lamp', 's', 160, QUIET),
      against('bookshelf', 'n', 300, QUIET, {}),
      against('plant', 'n', 560, QUIET),
    ],
  },
  {
    name: 'Name-tag Desk',
    ...NAMETAG,
    indoor: true,
    // The entrance's Double Door; its door onto the Main Floor is the second (withExtraDoors).
    door: { side: 's', at: 300, sign: 1, variant: 'double' },
    pieces: [
      standAt('reception-desk', 300, 200, 'n'),
      standAt('directory', 490, 330),
      against('notice-board', 'w', 250, NAMETAG, { notes: SCHEDULE }),
      against('floor-lamp', 'e', 130, NAMETAG),
      against('plant', 'w', 400, NAMETAG),
    ],
  },
  {
    name: 'Coat Room',
    ...COAT,
    indoor: true,
    door: { side: 'w', at: 240, sign: 1 },
    pieces: [
      against('coat-rack', 'n', 70, COAT),
      against('coat-rack', 'n', 140, COAT),
      against('lockers', 'e', 220, COAT),
      against('umbrella-stand', 'e', 380, COAT),
      against('floor-lamp', 'w', 400, COAT),
    ],
  },
  {
    name: 'Speed Networking',
    ...SPEED,
    indoor: true,
    door: { side: 'n', at: SPEED_DOOR, sign: 1 },
    pieces: [
      // Six Chess Tables in a row, each a two-seat table, the Timer for the rounds and the Clock.
      ...[270, 435, 600, 765, 930, 1095].map((x) => standAt('chess-table', x, 280)),
      { kind: 'timer', x: 40, y: 330 },
      against('world-clock', 'e', 410, SPEED),
      against('floor-lamp', 'w', 150, SPEED),
      against('floor-lamp', 'e', 150, SPEED),
      ...postersOn('n', [500, 640], SPEED, 'portrait'),
      against('plant', 'w', 420, SPEED),
    ],
  },
];

export function buildNetworkingMixer(cx: number, cy: number): Element[] {
  const plan = campusPlan(cx, cy, {
    width: W,
    height: H,
    rooms: withBackSigns(rooms(), {}),
    signs: false,
    open: [],
    // On the Main Floor between the high tables, the stage ahead.
    arrival: padAt(W, H, MAIN.x + 760, MAIN.y + 610),
  });
  return withExtraDoors(plan, [{ room: 'Name-tag Desk', side: 'n', at: NAMETAG_DOOR }]);
}
