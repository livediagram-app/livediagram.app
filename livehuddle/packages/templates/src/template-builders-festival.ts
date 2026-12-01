// The Festival Field (docs/specs/012-collaboration/virtual-office-template.md "Venues", Work Tracker #648): the open-air
// venue, a fenced field built with campusPlan (template-campus-parts.ts) as the Beach Offsite is. Across the top, the
// open-air Main Stage with its curtains for a backdrop, and a big Screen either side; in front of it the
// open crowd field, where everyone arrives. Down the left, three food stalls (small tents: closed rooms with a counter)
// on a lane with picnic tables; down the right, the Bar Tent and, below it, the campfire area. A cross path joins the two
// lanes at a small round junction, and the path up from the gate meets it there.
//
// No new piece: a stall is a Room furnished from the bar and kitchen pieces, and the stage stands on the grass, heard by
// the whole tab (docs/specs/009-elements/office.md "Stage").
//
// Drawn at its final size for the 3D view (virtual-office-template.md "Laid out for the 3D view"): lanes and paths
// wide enough to walk two abreast, each stall's counter on its back wall, the benches turned to the fire.
//
// Dressed by the immersive pass (docs/specs/012-collaboration/immersive-templates-more.md "Festival Field"): a food court
// of three Food Trucks on the cross path, Balloons along the stage and a Karaoke Mic before its Screen, an Info Tent and
// a Restroom block, a Road with a Bus Stop, a Car Park and a Bike Rack outside the gate, Signposts at the junction, and
// Festoon Lights, Lampposts, Street Lamps and Garden Torches for the night.
//
// Pure: it takes a centre (cx, cy) and returns a fresh Element[], floors first.

import type { Element } from '@livehuddle/document';
import type { OfficePiece } from './template-office-parts';
import {
  campusPlan,
  fencedLawn,
  ONTO,
  plaza,
  REACH_SIDE,
  run,
  type CampusRoom,
} from './template-campus-parts';
import { against, outside, standAt, sofaOnRug, BAR_STOOL_Y } from './template-3d-place';
import { lineAlong, lineDown, pairAcross, treeOf } from './template-place-parts';
import type { TemplateNote } from './template-notes';

// A path two characters wide, side by side with room to pass.
const PATH = 112;
const W = 3000;
const H = 1800;
const MID = W / 2;
const GATE = 100;

// The two columns of tents, and the lanes REACH_SIDE out from their doors.
const COLUMN_W = 525;
const LEFT_X = 75;
const RIGHT_X = W - 75 - COLUMN_W;
const LEFT_LANE = LEFT_X + COLUMN_W + REACH_SIDE;
const RIGHT_LANE = RIGHT_X - REACH_SIDE - PATH;
// The cross path between the lanes, meeting the path up from the gate at a round junction.
const CROSS_Y = 1450;
const JUNCTION = 240;
const JOIN_IN = Math.sqrt((JUNCTION / 2) ** 2 - (PATH / 2) ** 2) - PATH / 2;
// How far each lane runs past the cross path's middle, so the cross path's ends lie under it.
const LANE_PAST = PATH / 2 + 48;

// The open-air Main Stage across the top, its curtains the backdrop behind it.
export const FESTIVAL_STAGE = { x: MID - 320, y: 140, w: 640, h: 170 };

// A food stall: a small tent, its counter on the back wall with stools in front, its door on the lane.
const STALL = { w: COLUMN_W, h: 375 };
const STALL_DOOR = { side: 'e', at: 210, sign: 1 } as const;
const STALL_YS = [75, 590, 1105];
const counter = (extra: OfficePiece): OfficePiece[] => [
  against('bar', 'n', 160, STALL),
  extra,
  ...[70, 130, 190, 250].map((x) => standAt('bar-stool', x, BAR_STOOL_Y, 's')),
  // A Floor Lamp in the front corner, so the tent glows after dark.
  standAt('floor-lamp', 50, STALL.h - 50),
];

const TENT = { x: RIGHT_X, y: 75, w: COLUMN_W, h: 700 };
// The campfire area below the Bar Tent.
const FIRE = { x: RIGHT_X + COLUMN_W / 2, y: 1080 };

// The Info Tent on the crowd field above the cross path, its Door onto it; the Restroom block below the campfire, its
// Door onto the right lane.
const INFO = { x: 1610, y: 1020, w: 560, h: 330 };
const LOO = { x: RIGHT_X, y: 1360, w: 480, h: 300 };
// The Road outside the gate, along the bottom, and the verge between it and the fence.
const ROAD_Y = 1910;

// The Info Tent's board: what is on.
const INFO_NOTES: readonly TemplateNote[] = [
  {
    title: 'Main Stage',
    text: 'Headliners from 8. The Karaoke Mic by the right Screen is open to everyone between sets.',
    color: 'pink',
  },
  {
    title: 'Food court',
    text: 'Three Food Trucks on the cross path, open at lunchtime, and the stalls down the left all day.',
    color: 'yellow',
  },
  {
    title: 'Getting home',
    text: 'The bus stops on the road outside the gate. Bikes go in the rack by the Car Park.',
    color: 'blue',
  },
];

const rooms = (): CampusRoom[] => [
  {
    name: 'Pizza Stall',
    x: LEFT_X,
    y: STALL_YS[0]!,
    ...STALL,
    door: STALL_DOOR,
    pieces: counter(against('kitchen-counter', 'n', 400, STALL)),
  },
  {
    name: 'Taco Stall',
    x: LEFT_X,
    y: STALL_YS[1]!,
    ...STALL,
    door: STALL_DOOR,
    pieces: counter(against('drinks-fridge', 'n', 400, STALL)),
  },
  {
    name: 'Coffee Stall',
    x: LEFT_X,
    y: STALL_YS[2]!,
    ...STALL,
    door: STALL_DOOR,
    pieces: counter(against('coffee-machine', 'n', 400, STALL)),
  },
  {
    name: 'Bar Tent',
    ...TENT,
    door: { side: 'w', at: 380, sign: -1 },
    pieces: [
      // The bar on the back wall, its stools clear of the way in from the door.
      against('drinks-fridge', 'n', 80, TENT),
      against('bar', 'n', 300, TENT),
      ...[210, 270, 330, 390].map((x) => standAt('bar-stool', x, BAR_STOOL_Y, 's')),
      against('jukebox', 'e', 330, TENT),
      // A sofa on the front wall over its rug, a chair beside the rug turned to it.
      ...sofaOnRug('s', 300, TENT),
      standAt('chair', 130, TENT.h - 180, 'w'),
      against('plant', 'e', TENT.h - 60, TENT),
      standAt('floor-lamp', TENT.w - 50, TENT.h - 50),
    ],
  },
  {
    // The Info Tent: a Reception Desk to ask at, the Directory and the board of what is on.
    name: 'Info Tent',
    ...INFO,
    door: { side: 's', at: 280, sign: 1 },
    pieces: [
      against('notice-board', 'n', 280, INFO, { notes: INFO_NOTES }),
      standAt('reception-desk', 440, 180),
      standAt('directory', 60, 150),
      standAt('floor-lamp', 150, INFO.h - 50),
    ],
  },
  {
    // The Restroom block (office-amenities.md "Restroom"): two cubicles, a basin and a hand dryer.
    name: 'Restroom',
    ...LOO,
    door: { side: 'w', at: 150, sign: -1 },
    pieces: [
      { kind: 'toilet-cubicle', x: 200, y: 40 },
      { kind: 'toilet-cubicle', x: 296, y: 40 },
      { kind: 'hand-dryer', x: 120, y: 40 },
      { kind: 'washbasin', x: 392, y: 44 },
    ],
  },
];

const field = (): OfficePiece[] => [
  ...fencedLawn(W, H, MID - GATE, MID + GATE),
  // The cross path in two halves, each ending on a lane and at the junction's rim, then the lanes over their ends, the
  // path up from the gate, and the junction over them all.
  run('garden-path', LEFT_LANE + ONTO, CROSS_Y - PATH / 2, MID - JOIN_IN - LEFT_LANE - ONTO, PATH),
  run(
    'garden-path',
    MID + JOIN_IN,
    CROSS_Y - PATH / 2,
    RIGHT_LANE + PATH - ONTO - MID - JOIN_IN,
    PATH,
  ),
  run('garden-path', LEFT_LANE, 260, PATH, CROSS_Y + LANE_PAST - 260),
  run('garden-path', RIGHT_LANE, 360, PATH, CROSS_Y + LANE_PAST - 360),
  run('garden-path', MID - PATH / 2, CROSS_Y + JOIN_IN, PATH, H - CROSS_Y - JOIN_IN),
  plaza(MID, CROSS_Y, JUNCTION),
  // The Main Stage: its curtains behind it, a big Screen either side. A Screen hangs on a wall (wall-mounted.ts), so
  // each hangs on the outside of the nearest tent, facing across the field: the Pizza Stall's and the Bar Tent's.
  { kind: 'stage', ...FESTIVAL_STAGE, stageCameras: true, label: 'Main Stage' },
  { kind: 'stage-curtains', x: FESTIVAL_STAGE.x, y: FESTIVAL_STAGE.y - 70, w: FESTIVAL_STAGE.w },
  outside('screen', { x: LEFT_X, y: STALL_YS[0]!, ...STALL }, 'e', 75),
  outside('screen', TENT, 'w', 140),
  // Balloons along the stage's front edge, and the Karaoke Mic before the right Screen, whose words it shows
  // (gathering-pieces.md "Karaoke Mic").
  ...lineAlong('balloons', [1230, 1390, 1610, 1770], FESTIVAL_STAGE.y + FESTIVAL_STAGE.h + 40),
  standAt('karaoke-mic', 2150, 170),
  // Picnic tables on the food lane's side of the crowd field, an umbrella beside each, Festoon Lights strung down
  // behind them along the lane (outdoor-lights.md).
  standAt('picnic-table', 1030, 560),
  standAt('garden-umbrella', 1210, 560),
  standAt('picnic-table', 1030, 960),
  standAt('garden-umbrella', 1210, 960),
  standAt('festoon-lights', 875, 560, 'e'),
  standAt('festoon-lights', 875, 960, 'e'),
  // The food court: three Food Trucks in a row facing the cross path, Festoon Lights strung behind them.
  ...lineAlong('food-truck', [930, 1130, 1330], CROSS_Y - PATH / 2 - 60),
  { kind: 'festoon-lights', x: 840, y: 1160, w: 580, h: 96 },
  // Lampposts down the lanes between the tents.
  ...lineDown('lamppost', 650, [540, 1050]),
  ...lineDown('lamppost', 2340, [860, 1300]),
  // The campfire area below the Bar Tent: a bench on each side of the fire, facing it, Garden Torches round it, trees.
  standAt('campfire', FIRE.x, FIRE.y),
  standAt('bench', FIRE.x, FIRE.y - 150, 'n'),
  standAt('bench', FIRE.x - 170, FIRE.y, 'w'),
  standAt('bench', FIRE.x + 170, FIRE.y, 'e'),
  standAt('bench', FIRE.x, FIRE.y + 150, 's'),
  ...[FIRE.y - 110, FIRE.y + 110].flatMap((y) => pairAcross('garden-torch', FIRE.x, y, 130)),
  treeOf('maple', RIGHT_X + 40, 900),
  treeOf('birch', W - 110, 900),
  // Under the trees in the bottom corners: a hammock on each side, a picnic table by the cross path.
  treeOf('oak', 150, 1600),
  standAt('hammock', 320, 1620),
  treeOf('maple', 500, 1600),
  standAt('picnic-table', 900, 1640),
  treeOf('birch', 2450, 1710),
  standAt('hammock', 2650, 1720),
  treeOf('oak', 2850, 1710),
  treeOf('birch', 2330, 1735),
  // A planter and the Directory just inside the gate.
  standAt('outdoor-plant', MID + 180, H - 90),
  standAt('directory', MID + 100, H - 120),
  // Signposts by the path up from the gate for the stage, the food and the bar, a Lamppost at the path's side.
  standAt('lamppost', MID - 110, H - 40),
  standAt('signpost', MID - 230, H - 100, 'n', { label: 'Main Stage' }),
  standAt('signpost', MID - 370, H - 100, 'n', { label: 'Food' }),
  standAt('signpost', 2200, H - 100, 'n', { label: 'Bar' }),
  // Just inside the gate on the right: the Car Park and a Bike Rack beside it.
  standAt('car-park', 1990, H - 100),
  standAt('bike-rack', 1770, H - 80),
  // Outside the gate: the path down to the Road, the Bus Stop beside it and a Street Lamp either side
  // (outdoor-lights.md: a Street Lamp by a road).
  run('garden-path', MID - PATH / 2, H, PATH, ROAD_Y - H),
  { kind: 'road', x: 0, y: ROAD_Y, w: W, h: 136 },
  standAt('bus-stop', MID + 220, ROAD_Y - 56),
  standAt('street-lamp', MID - 260, ROAD_Y - 20),
  // Clear of the Car Park's bays above it (venue-pieces.md "In the templates").
  standAt('street-lamp', MID + 700, ROAD_Y - 20),
];

export function buildFestivalField(cx: number, cy: number): Element[] {
  return campusPlan(cx, cy, {
    width: W,
    height: H,
    rooms: rooms(),
    open: field(),
    // On the crowd field, in front of the Main Stage.
    arrival: { dx: 0, dy: 96 + 640 - (96 + H + 120) / 2 },
  });
}
