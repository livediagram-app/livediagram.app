// The Riverside Town (docs/specs/012-collaboration/new-space-templates.md "Riverside Town"): a community's hometown, a
// place rather than an office, and the showcase of the outdoor set. On grass, one tab:
//
// - The Train Line along the top with its Train Platform, the town's one train, the Directory and a Signpost at the
//   station.
// - North of the river: the Town Hall and the Library on the high street, the Park (a Pond, trees of every species, a
//   Picnic Table, a Hammock) to the east.
// - The River through the middle, the two main streets carried over it on Bridges, willows on its bank.
// - South of it, inside the Road loop (two Bus Stops, a Car Park, Street Lamps along it): the Town Square with its
//   Fountain, two Food Trucks, Chess Tables and Balloons for market day, the Cafe and the Pub either side, and the
//   Community Garden of four Team Gardens.
//
// Lit by place (immersive-templates.md "Light outdoors"): Street Lamps along the Road, Lampposts round the square,
// Lanterns at the Bridges' ends, Festoon Lights behind the food trucks, Bollard Lights in the park.
//
// Pure: it takes a centre (cx, cy) and returns a fresh Element[], floors first.

import type { Element } from '@livehuddle/document';
import type { OfficePiece } from './template-office-parts';
import type { TemplateNote } from './template-notes';
import { campusPlan, run, type IndoorRoom } from './template-campus-parts';
import { against, standAt, withSigns, BAR_STOOL_Y } from './template-3d-place';
import { hangSized, lineAlong, lineDown, padAt, treeOf } from './template-place-parts';

const W = 3400;
const PATH = 112;
// The station along the top.
const TRAIN_H = 160;
// The high street north of the river, the river and its bridges, the Road loop south of it.
const HIGH_Y = 960;
const RIVER = { y: 1260, h: 160 };
const BRIDGE = { y: RIVER.y - 20, h: RIVER.h + 40 };
const ROAD_H = 136;
const LOOP = { x0: 200, x1: 3200, y0: 1500, y1: 2560 };
const H = LOOP.y1 + ROAD_H + 210;
// The two main streets, their middles site px across.
const MAIN_1 = 1120;
const MAIN_2 = 2300;
// The Town Square where they meet, a round plaza with the Fountain in its middle.
const SQUARE = { x: 1700, y: 2160, d: 400 };
const SOUTH_Y = SQUARE.y - PATH / 2;
const plazaIn = (d: number, w: number) => Math.sqrt((d / 2) ** 2 - (w / 2) ** 2) - w / 2;

const HALL = { x: 100, y: TRAIN_H, w: 960, h: HIGH_Y - TRAIN_H };
const LIBRARY = { x: 1300, y: 360, w: 560, h: HIGH_Y - 360 };
const CAFE = { x: 400, y: 1650, w: 640, h: SOUTH_Y - 1650 };
const PUB = { x: 2420, y: 1650, w: 600, h: SOUTH_Y - 1650 };
const GARDEN = { x: 400, y: 2260, w: 750, h: 290 };

const TOWN_NEWS: readonly TemplateNote[] = [
  {
    title: 'Town meeting',
    text: 'First Monday of the month in the Town Hall. Anyone may speak from the podium: put your name on this board.',
    color: 'yellow',
  },
  {
    title: 'Market day',
    text: 'Saturdays in the Town Square: the food trucks, the chess tables and whoever brings something to show.',
    color: 'green',
  },
  {
    title: 'Getting about',
    text: 'The train calls at the station up the high street; buses go round the loop road, stopping by the square.',
    color: 'blue',
  },
];

// Sixteen chairs, eight either side of the centre aisle, facing the stage.
const hallSeats = (): OfficePiece[] =>
  [380, 584].flatMap((y) =>
    [130, 210, 290, 370, 610, 690, 770, 850].map((x) => standAt('chair', x, y, 's')),
  );

const rooms = (): IndoorRoom[] => [
  {
    name: 'Town Hall',
    ...HALL,
    indoor: true,
    door: { side: 's', at: 480, sign: 1, variant: 'double' },
    windows: [
      { side: 'w', at: 300 },
      { side: 'w', at: 520 },
    ],
    pieces: [
      // The Stage with its Curtains and the Podium, the Large Screen beside them, sixteen chairs either side of the aisle.
      { kind: 'stage', x: 140, y: 48, w: 360, h: 140, stageCameras: true },
      { kind: 'stage-curtains', x: 140, y: 14, w: 360 },
      { kind: 'podium', x: 400, y: 80 },
      hangSized('screen', 'n', 720, HALL, 'large'),
      ...hallSeats(),
      against('notice-board', 'w', 720, HALL, { notes: TOWN_NEWS }),
      against('floor-lamp', 'w', 280, HALL),
      against('floor-lamp', 'e', 300, HALL),
    ],
  },
  {
    name: 'Library',
    ...LIBRARY,
    indoor: true,
    door: { side: 's', at: 320, sign: 1 },
    windows: [{ side: 'e', at: 280 }],
    pieces: [
      against('bookshelf', 'n', 110, LIBRARY),
      against('bookshelf', 'n', 250, LIBRARY),
      against('bookshelf', 'n', 470, LIBRARY),
      // Two desks with Desk Lamps, a Reading Nook and a Floor Lamp by it.
      { kind: 'desk', x: 70, y: 250, facing: 's' },
      { kind: 'desk-lamp', x: 78, y: 316 },
      { kind: 'desk', x: 194, y: 250, facing: 's' },
      { kind: 'desk-lamp', x: 202, y: 316 },
      against('reading-nook', 'e', 300, LIBRARY),
      against('floor-lamp', 'e', 450, LIBRARY),
    ],
  },
  {
    name: 'Cafe',
    ...CAFE,
    indoor: true,
    door: { side: 's', at: 320, sign: 1 },
    windows: [{ side: 'w', at: 220 }],
    pieces: [
      against('bar', 'n', 260, CAFE),
      ...[200, 260, 320].map((x) => standAt('bar-stool', x, BAR_STOOL_Y, 's')),
      against('coffee-machine', 'n', 460, CAFE),
      // Two tables on a Striped Rug, a Table Lamp on each.
      { kind: 'rug', x: 70, y: 330, w: 500, h: 120, variant: 'striped' },
      { kind: 'meeting-table', x: 116, y: 342, w: 140 },
      standAt('chair', 70, 392, 'w'),
      { kind: 'table-lamp', x: 206, y: 348 },
      { kind: 'meeting-table', x: 380, y: 342, w: 140 },
      standAt('chair', 566, 392, 'e'),
      { kind: 'table-lamp', x: 470, y: 348 },
      against('plant', 'w', 130, CAFE),
    ],
  },
  {
    name: 'Pub',
    ...PUB,
    indoor: true,
    door: { side: 's', at: 300, sign: 1 },
    windows: [{ side: 'n', at: 470 }],
    pieces: [
      against('drinks-cabinet', 'n', 110, PUB),
      against('bar', 'n', 300, PUB),
      ...[240, 300, 360].map((x) => standAt('bar-stool', x, BAR_STOOL_Y, 's')),
      // Two Dartboards on the right wall, the Jukebox and the Fireplace on the left, a Floor Lamp by the fire.
      against('dartboard', 'e', 150, PUB),
      against('dartboard', 'e', 260, PUB),
      against('fireplace', 'w', 300, PUB),
      against('jukebox', 'w', 140, PUB),
      against('floor-lamp', 'w', 400, PUB),
      against('plant', 'e', 370, PUB),
    ],
  },
];

const fenceRun = (x: number, y: number, w: number, h: number): OfficePiece =>
  run('garden-fence', x, y, w, h);

// The ground: lawn, station, streets, river and roads, laid first.
const ground = (): OfficePiece[] => {
  const v = (x: number, y0: number, y1: number) =>
    run('garden-path', x - PATH / 2, y0, PATH, y1 - y0);
  const inSq = plazaIn(SQUARE.d, PATH);
  return [
    { kind: 'grass', x: 0, y: 0, w: W, h: H },
    { kind: 'train-line', x: 0, y: 0, w: W, h: TRAIN_H, variant: 'platform' },
    // The two main streets from the station down to the high street, over the river and on to the square.
    v(MAIN_1, TRAIN_H, HIGH_Y),
    v(MAIN_2, TRAIN_H, HIGH_Y),
    run('garden-path', 200, HIGH_Y, W - 300, PATH),
    v(MAIN_1, HIGH_Y + PATH, BRIDGE.y),
    v(MAIN_2, HIGH_Y + PATH, BRIDGE.y),
    v(MAIN_1, BRIDGE.y + BRIDGE.h, LOOP.y0),
    v(MAIN_2, BRIDGE.y + BRIDGE.h, LOOP.y0),
    v(MAIN_1, LOOP.y0 + ROAD_H, SOUTH_Y),
    v(MAIN_2, LOOP.y0 + ROAD_H, SOUTH_Y),
    // The square's street east and west, from the Cafe's door to the Pub's, and south to the Road.
    run('garden-path', CAFE.x + 264, SOUTH_Y, SQUARE.x - inSq - CAFE.x - 264, PATH),
    run('garden-path', SQUARE.x + inSq, SOUTH_Y, PUB.x + 356 - SQUARE.x - inSq, PATH),
    v(SQUARE.x, SQUARE.y + inSq, LOOP.y1),
    // The park's walk up to the pond.
    v(2756, 640, HIGH_Y),
    {
      kind: 'garden-path',
      x: SQUARE.x - SQUARE.d / 2,
      y: SQUARE.y - SQUARE.d / 2,
      w: SQUARE.d,
      h: SQUARE.d,
    },
    // The River from edge to edge, the Bridges over it.
    { kind: 'river', x: 0, y: RIVER.y, w: W, h: RIVER.h },
    { kind: 'bridge', x: MAIN_1 - PATH / 2, y: BRIDGE.y, w: PATH, h: BRIDGE.h },
    { kind: 'bridge', x: MAIN_2 - PATH / 2, y: BRIDGE.y, w: PATH, h: BRIDGE.h },
    // The Road loop round the south of the town.
    { kind: 'road', x: LOOP.x0, y: LOOP.y0, w: LOOP.x1 - LOOP.x0, h: ROAD_H },
    { kind: 'road', x: LOOP.x0, y: LOOP.y1, w: LOOP.x1 - LOOP.x0, h: ROAD_H },
    { kind: 'road', x: LOOP.x0, y: LOOP.y0 + ROAD_H, w: ROAD_H, h: LOOP.y1 - LOOP.y0 - ROAD_H },
    {
      kind: 'road',
      x: LOOP.x1 - ROAD_H,
      y: LOOP.y0 + ROAD_H,
      w: ROAD_H,
      h: LOOP.y1 - LOOP.y0 - ROAD_H,
    },
  ];
};

// Everything standing in the open.
const outdoors = (): OfficePiece[] => [
  // A Directory where the road comes in at the south, across from the square's walk, and the station's below the
  // platform with a Signpost.
  standAt('directory', SQUARE.x, LOOP.y1 + ROAD_H + 110),
  standAt('directory', MAIN_1 + 108, 330),
  standAt('signpost', MAIN_2 + 120, 330),
  // Signposts at the junctions, naming the buildings.
  standAt('signpost', MAIN_1 + 140, 880),
  standAt('signpost', MAIN_2 - 140, 880),
  standAt('signpost', MAIN_1 + 130, 1800),
  standAt('signpost', MAIN_2 - 130, 1800),
  // Willows along the north bank, a Lantern either side of each Bridge's ends.
  treeOf('willow', 400, 1240),
  treeOf('willow', 1700, 1240),
  treeOf('willow', 2900, 1240),
  treeOf('willow', 90, 1580),
  ...[MAIN_1, MAIN_2].flatMap((x) => [
    standAt('lantern', x - 86, BRIDGE.y - 8),
    standAt('lantern', x + 86, BRIDGE.y - 8),
    standAt('lantern', x - 86, BRIDGE.y + BRIDGE.h + 34),
    standAt('lantern', x + 86, BRIDGE.y + BRIDGE.h + 34),
  ]),
  // The Park: a Pond with a Bench by it, a Picnic Table, a Hammock and trees of every species, Bollard Lights up its
  // walk.
  { kind: 'pond', x: 2480, y: 300, w: 240, h: 152 },
  standAt('bench', 2600, 520, 's'),
  standAt('picnic-table', 3000, 420),
  standAt('hammock', 3180, 660),
  treeOf('pine', 3260, 300),
  treeOf('birch', 2860, 260),
  treeOf('oak', 3280, 860),
  treeOf('maple', 2950, 850),
  treeOf('cherry', 2560, 850),
  ...lineDown('bollard-light', 2756 - PATH / 2 - 22, [740, 890]),
  ...lineDown('bollard-light', 2756 + PATH / 2 + 22, [740, 890]),
  // The Town Square: the Fountain, two Food Trucks with Festoon Lights strung behind them, Benches, Chess Tables and
  // Balloons for market day, a Lamppost at each corner and a palm by it.
  standAt('fountain', SQUARE.x, SQUARE.y),
  standAt('food-truck', 1450, 1820),
  standAt('food-truck', 1950, 1820),
  standAt('festoon-lights', 1450, 1720),
  standAt('festoon-lights', 1950, 1720),
  standAt('bench', 1560, 1970, 'n'),
  standAt('bench', 1840, 1970, 'n'),
  standAt('bench', 1560, 2360, 's'),
  standAt('bench', 1840, 2360, 's'),
  standAt('chess-table', 1296, 2360),
  standAt('chess-table', 2104, 2360),
  standAt('balloons', 1290, 2020),
  standAt('balloons', 2110, 2020),
  standAt('lamppost', 1390, 2050),
  standAt('lamppost', 2010, 2050),
  standAt('lamppost', 1520, 2530),
  standAt('lamppost', 1880, 2530),
  treeOf('palm', 2210, 2450),
  // The Community Garden: four Team Gardens in a fence, a Bench to sit by them.
  fenceRun(GARDEN.x, GARDEN.y, 500, 28),
  fenceRun(GARDEN.x + 620, GARDEN.y, GARDEN.w - 620, 28),
  fenceRun(GARDEN.x, GARDEN.y + 28, 28, GARDEN.h - 56),
  fenceRun(GARDEN.x + GARDEN.w - 28, GARDEN.y + 28, 28, GARDEN.h - 56),
  fenceRun(GARDEN.x, GARDEN.y + GARDEN.h - 28, GARDEN.w, 28),
  standAt('garden-bed', GARDEN.x + 150, GARDEN.y + 110),
  standAt('garden-bed', GARDEN.x + 440, GARDEN.y + 110),
  standAt('garden-bed', GARDEN.x + 150, GARDEN.y + 230),
  standAt('garden-bed', GARDEN.x + 440, GARDEN.y + 230),
  standAt('bench', GARDEN.x + 640, GARDEN.y + 120, 'e'),
  // The Bus Stops on the inside of the loop's south road, the Car Park beyond it.
  standAt('bus-stop', 1250, 2520),
  standAt('bus-stop', 2450, 2520),
  standAt('car-park', 2720, LOOP.y1 + ROAD_H + 100),
  standAt('street-lamp', 2540, LOOP.y1 + ROAD_H + 150),
  // Street Lamps along the Road loop, about every 300 px.
  ...lineAlong('street-lamp', [450, 750, 1350, 1650, 1950, 2550, 2850], LOOP.y0 + ROAD_H + 30),
  ...lineAlong('street-lamp', [300, 1350, 2050, 2700, 2990], LOOP.y1 - 6),
  ...lineDown('street-lamp', LOOP.x0 + ROAD_H + 24, [1760, 2060, 2360]),
  ...lineDown('street-lamp', LOOP.x1 - ROAD_H - 24, [1760, 2160, 2360]),
];

export function buildRiversideTown(cx: number, cy: number): Element[] {
  return campusPlan(cx, cy, {
    width: W,
    height: H,
    rooms: withSigns(rooms()),
    signs: false,
    open: [...ground(), ...outdoors()],
    // In the Town Square between the food trucks, the Fountain before you.
    arrival: padAt(W, H, SQUARE.x, 1890),
  });
}
