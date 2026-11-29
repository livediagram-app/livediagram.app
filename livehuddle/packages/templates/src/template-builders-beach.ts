// The Beach Offsite (docs/specs/012-collaboration/virtual-office-template.md "More Spaces"): a team's day away on the
// sand (the tab's Sand floor). Along the top, a lagoon (a Pond), a Tiki Bar and a Beach Hut to meet in, each closed
// with a Door; a stone path along the beach in front of them meets the path up from the Avatar Pad at a small round
// junction; below it, hammocks under the palms, a campfire circle of benches, garden umbrellas and a swimming pool. No fence: a beach
// is open, and the Avatar Pad waits where the path comes up off the road. Built with campusPlan
// (template-campus-parts.ts), drawn at its final size for the 3D view (virtual-office-template.md "Laid out for the 3D
// view"): its paths wide enough to walk two abreast, each Door's path widened over the one campusPlan runs.
//
// Dressed by the immersive pass (docs/specs/012-collaboration/immersive-templates-more.md "Beach Offsite"): palms
// everywhere, a Food Truck as the beach shack, a shore of umbrellas and benches along the bottom, the Beach Hut's
// Plan Board, the Tiki Bar's Karaoke Mic before its Screen, and Garden Torches and Festoon Lights for the night.
//
// Pure: it takes a centre (cx, cy) and returns a fresh Element[], floors first.

import type { Element } from '@livehuddle/document';
import type { OfficePiece } from './template-office-parts';
import { campusPlan, run, type CampusRoom } from './template-campus-parts';
import { against, besideX, sofaOnRug, standAt, BAR_STOOL_Y } from './template-3d-place';
import { hangSized, lineAlong, pairAcross, treeOf } from './template-place-parts';

// A path two characters wide, side by side with room to pass.
const PATH = 112;
// Grown 100 px across from 2500 for the Beach Hut's Plan Board.
const W = 2600;
// Grown 200 px down from 1500 for the shore along the bottom.
const H = 1700;
// The gate's path up from the road, and the walk along the beach in front of the huts.
const GATE = 750;
const WALK_Y = 700;
const ROOM_Y = 75;
const ROOM_H = 525;
// The shore's row of umbrellas and benches, along the bottom of the beach.
const SHORE_Y = 1580;
// The round junction where the gate's path meets the walk, and how far from its middle a path ends in it.
const JUNCTION = 240;
const JOIN_Y = WALK_Y + PATH / 2;
const JOIN_IN = Math.sqrt((JUNCTION / 2) ** 2 - (PATH / 2) ** 2) - PATH / 2;
// How far below a hut the walk runs, for its Door's path.
const DOWN = WALK_Y - ROOM_Y - ROOM_H;

const TIKI = { x: 950, y: ROOM_Y, w: 650, h: ROOM_H };
const HUT = { x: besideX(TIKI), y: ROOM_Y, w: 800, h: ROOM_H };

const rooms = (): CampusRoom[] => [
  {
    name: 'Tiki Bar',
    ...TIKI,
    door: { side: 's', at: 325, sign: 1, reach: DOWN },
    windows: [
      { side: 'n', at: 470 },
      { side: 'w', at: 260 },
    ],
    pieces: [
      against('bar', 'n', 180, TIKI),
      against('drinks-fridge', 'n', 360, TIKI),
      ...[90, 150, 210, 270].map((x) => standAt('bar-stool', x, BAR_STOOL_Y, 's')),
      against('jukebox', 'n', 590, TIKI),
      // A Small Screen on the side wall with the Karaoke Mic before it, whose words it shows
      // (gathering-pieces.md "Karaoke Mic").
      hangSized('screen', 'e', 300, TIKI, 'small'),
      standAt('karaoke-mic', 430, 330),
      // Balloons either side of the door, a Floor Lamp in the corner by the window.
      standAt('balloons', 325 - 120, TIKI.h - 60),
      standAt('balloons', 325 + 120, TIKI.h - 60),
      standAt('floor-lamp', 50, TIKI.h - 50),
      against('plant', 's', 590, TIKI),
    ],
  },
  {
    name: 'Beach Hut',
    ...HUT,
    door: { side: 's', at: 400, sign: 1, reach: DOWN },
    windows: [{ side: 'e', at: 260 }],
    pieces: [
      // The offsite's Plan Board on the back wall beside the Screen, the table before the Screen, a Table Lamp on
      // it, and an Easel Whiteboard by it to think on.
      { ...against('plan-board', 'n', 190, HUT), w: 240, h: 150 },
      against('screen', 'n', 500, HUT),
      { kind: 'meeting-table', x: 384, y: 190 },
      standAt('table-lamp', 500, 274),
      standAt('whiteboard-easel', 720, 420),
      // A sofa on the front wall over its rug, a Floor Lamp at its end.
      ...sofaOnRug('s', 150, HUT),
      standAt('floor-lamp', 40, HUT.h - 50),
      against('plant', 's', 740, HUT),
    ],
  },
];

// A Door's path down to the walk, as wide as the walk.
const doorWalk = (box: typeof TIKI, at: number): OfficePiece =>
  run('garden-path', box.x + at - PATH / 2, box.y + box.h - 10, PATH, WALK_Y - box.y - box.h + 30);

const beach = (): OfficePiece[] => [
  // The walk along the beach either side of the junction, the gate's path up to it, each Door's path, then the
  // junction over them.
  run('garden-path', 150, WALK_Y, GATE - JOIN_IN - 150, PATH),
  run('garden-path', GATE + JOIN_IN, WALK_Y, W - 150 - GATE - JOIN_IN, PATH),
  run('garden-path', GATE - PATH / 2, JOIN_Y + JOIN_IN, PATH, H - JOIN_Y - JOIN_IN),
  doorWalk(TIKI, 325),
  doorWalk(HUT, 400),
  {
    kind: 'garden-path',
    x: GATE - JUNCTION / 2,
    y: JOIN_Y - JUNCTION / 2,
    w: JUNCTION,
    h: JUNCTION,
  },
  // The lagoon, a Ping-Pong Table on the sand in front of it, palms along it, a Hammock slung between two.
  { kind: 'pond', x: 100, y: 100, w: 700, h: 380 },
  standAt('ping-pong-table', 470, 580),
  treeOf('palm', 870, 300),
  standAt('hammock', 870, 430, 'e'),
  treeOf('palm', 870, 560),
  // Past the Beach Hut: two palms and a Hammock between them.
  treeOf('palm', 2510, 200),
  standAt('hammock', 2510, 340, 'e'),
  treeOf('palm', 2510, 480),
  // Festoon Lights over the Tiki Bar's terrace, between its front and the walk (outdoor-lights.md).
  { kind: 'festoon-lights', x: 970, y: 603, w: 240, h: 96 },
  // Garden Torches along the walk, on the sand above it, clear of the Doors' paths.
  ...lineAlong('garden-torch', [220, 480, 1500, 1700, 2200, 2500], WALK_Y - 16),
  // The beach shack: a Food Truck on the sand below the walk, its hatch facing down the beach.
  standAt('food-truck', 430, 880),
  // Hammocks under the palms.
  treeOf('palm', 100, 1010),
  standAt('hammock', 280, 1040),
  treeOf('palm', 460, 1010),
  standAt('hammock', 230, 1300),
  treeOf('palm', 400, 1280),
  // The campfire circle: three benches round the fire, facing it.
  standAt('bench', 1250, 980, 'n'),
  standAt('bench', 1090, 1110, 'w'),
  standAt('campfire', 1250, 1110),
  standAt('bench', 1410, 1110, 'e'),
  // Garden Torches round the campfire circle, flickering after dark (outdoor-lights.md): the front pair wider, out past
  // the side benches' ends, so in 3D neither pole rises across a bench.
  ...pairAcross('garden-torch', 1250, 975, 140),
  ...pairAcross('garden-torch', 1250, 1245, 220),
  // Picnic Tables on the sand by the walk, an outdoor Chess Table by the gate's path.
  standAt('picnic-table', 1600, 900),
  standAt('picnic-table', 2300, 900),
  standAt('chess-table', 960, 1320),
  // Garden umbrellas over the sand, and the pool.
  standAt('garden-umbrella', 1800, 960),
  standAt('garden-umbrella', 2100, 960),
  { kind: 'swimming-pool', x: 1700, y: 1130, w: 520, h: 260 },
  standAt('outdoor-plant', 1600, 1400),
  standAt('outdoor-plant', 2360, 1250),
  // The shore along the bottom: three Garden Umbrellas, a Bench either side of each facing the other.
  ...[1250, 1650, 2050].flatMap((x) => [
    standAt('bench', x - 110, SHORE_Y, 'w'),
    standAt('garden-umbrella', x, SHORE_Y - 10),
    standAt('bench', x + 110, SHORE_Y, 'e'),
  ]),
  treeOf('palm', 2400, 1560),
  treeOf('palm', 620, 1560),
  standAt('directory', GATE - 130, 1400),
];

export function buildBeachOffsite(cx: number, cy: number): Element[] {
  return campusPlan(cx, cy, {
    width: W,
    height: H,
    rooms: rooms(),
    open: beach(),
    // Beside the gate's path where it comes up off the road, below the junction.
    arrival: { dx: GATE + 140 - W / 2, dy: 96 + 1020 - (96 + H + 120) / 2 },
  });
}
