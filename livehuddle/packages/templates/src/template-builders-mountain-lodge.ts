// The Mountain Lodge (docs/specs/012-collaboration/new-space-templates.md "Mountain Lodge"): a winter or forest team
// offsite, the counterpart of the Beach Offsite. A lodge by a river in a pine forest: working in the day, a fire at
// night, a cabin to sleep in. On grass, one tab:
//
// - The lodge across the top: the Boot Room by the front door, the Lodge Hall round its fire, the Workshop Room, and
//   the Dining Room below the hall.
// - The path south from the front door over the River on a Bridge, along the three Cabins (a Double Bed in each), to
//   the Campfire circle; a Pond by the workshop, two Hammocks between the pines.
//
// Lit by place (immersive-templates.md "Light outdoors"): Lanterns at every door and the Bridge's ends, Garden Torches
// round the Campfire, Bollard Lights along the cabin path; a lamp in every room someone sits in.
//
// Pure: it takes a centre (cx, cy) and returns a fresh Element[], floors first.

import type { Element } from '@livehuddle/document';
import type { OfficePiece } from './template-office-parts';
import { campusPlan, run, type CampusRoom, type IndoorRoom } from './template-campus-parts';
import { against, besideX, belowY, standAt } from './template-3d-place';
import { lineAlong, lineDown, padAt, treeOf } from './template-place-parts';
import { withBackSigns, withExtraDoors } from './template-new-parts';

const W = 3200;
const PATH = 112;
const BOOT = { x: 300, y: 300, w: 400, h: 420 };
const LODGE = { x: besideX(BOOT), y: 300, w: 1000, h: 820 };
const WORKSHOP = { x: besideX(LODGE), y: 300, w: 1000, h: 760 };
const DINING = { x: LODGE.x, y: belowY(LODGE), w: 1000, h: 700 };
// The River across the site below the lodge, the path carried over it on a Bridge.
const RIVER = { y: 1900, h: 160 };
const BRIDGE = { y: RIVER.y - 20, h: RIVER.h + 40 };
// The main path down from the Boot Room's door, and the cabin path along the front of the cabins.
const MAIN_X = BOOT.x + 200;
const CABIN_Y = 2160;
const CABIN = { w: 520, h: 480 };
const CABIN_XS = [700, 1400, 2100] as const;
const WALK_Y = CABIN_Y + CABIN.h + 60;
const WALK_END = 2960;
const H = WALK_Y + PATH + 200;
// The Lodge Hall's west door onto the main path.
const HALL_DOOR = 650;
const FIRE = { x: 2900, y: 2450 };

const cabin = (n: number, x: number): CampusRoom => {
  const box = { w: CABIN.w, h: CABIN.h };
  const bed = against('bed', 'n', 170, box, { variant: 'double' });
  return {
    name: `Cabin ${n}`,
    x,
    y: CABIN_Y,
    ...box,
    // Its door onto the cabin path, a short path out to it (campusPlan).
    door: { side: 's', at: 260, sign: 1, reach: WALK_Y - CABIN_Y - CABIN.h },
    windows: [{ side: 'w', at: 140 }],
    pieces: [
      // The Double Bed with its headboard on the back wall (docs/specs/009-elements/bed.md), a sofa facing the
      // Fireplace on the right wall, a Reading Nook and a Floor Lamp.
      bed,
      against('fireplace', 'e', 300, box),
      standAt('sofa', 330, 300, 'w'),
      against('reading-nook', 'w', 370, box),
      against('floor-lamp', 'n', 470, box),
      { kind: 'rug', x: 250, y: 230, variant: 'kilim', w: 160, h: 140 },
    ],
  };
};

const rooms = (): (CampusRoom | IndoorRoom)[] => [
  {
    name: 'Lodge Hall',
    ...LODGE,
    indoor: true,
    door: { side: 'w', at: HALL_DOOR, sign: -1 },
    windows: [
      { side: 'n', at: 780 },
      { side: 'n', at: 910 },
    ],
    pieces: [
      // The Fireplace on the back wall, two sofas on Kilim Rugs facing it, Floor Lamps at their ends.
      against('fireplace', 'n', 500, LODGE),
      { kind: 'rug', x: 270, y: 310, variant: 'kilim' },
      { kind: 'rug', x: 490, y: 310, variant: 'kilim' },
      standAt('sofa', 400, 400, 's'),
      standAt('sofa', 600, 400, 's'),
      standAt('floor-lamp', 290, 420),
      standAt('floor-lamp', 710, 420),
      // Three Bookshelves, a Chess Table, the dog's bed, the Directory inside the door.
      against('bookshelf', 'n', 120, LODGE),
      against('bookshelf', 'n', 290, LODGE),
      against('bookshelf', 'e', 600, LODGE),
      standAt('chess-table', 760, 640),
      standAt('pet-bed', 470, 560),
      standAt('directory', 110, 520),
      against('plant', 'e', 140, LODGE),
    ],
  },
  {
    name: 'Boot Room',
    ...BOOT,
    indoor: true,
    // The front door; its door into the Lodge Hall is the second (withExtraDoors).
    door: { side: 's', at: 200, sign: -1 },
    pieces: [
      against('coat-rack', 'n', 80, BOOT),
      against('coat-rack', 'n', 150, BOOT),
      against('lockers', 'w', 180, BOOT),
      against('umbrella-stand', 'w', 330, BOOT),
    ],
  },
  {
    name: 'Workshop Room',
    ...WORKSHOP,
    indoor: true,
    door: { side: 'w', at: 300, sign: 1 },
    windows: [{ side: 'e', at: 400 }],
    pieces: [
      // The offsite's goals on the Plan Board, a Whiteboard, two Easel Whiteboards, the Long Table with Table Lamps
      // and the Timer.
      against('plan-board', 'n', 250, WORKSHOP),
      against('whiteboard', 'n', 640, WORKSHOP),
      { kind: 'meeting-table', x: 160, y: 330, variant: 'long' },
      ...[253, 440, 627].flatMap((x) => [
        standAt('chair', x, 280, 'n'),
        standAt('chair', x, 548, 's'),
      ]),
      { kind: 'table-lamp', x: 230, y: 360 },
      { kind: 'table-lamp', x: 620, y: 360 },
      standAt('whiteboard-easel', 880, 260),
      standAt('whiteboard-easel', 880, 470),
      { kind: 'timer', x: 60, y: 620 },
      against('plant', 'e', 650, WORKSHOP),
    ],
  },
  {
    name: 'Dining Room',
    ...DINING,
    indoor: true,
    door: { side: 'n', at: 500, sign: 1 },
    pieces: [
      // Two Long Tables, a Table Lamp on each, a chair at each end.
      { kind: 'meeting-table', x: 260, y: 200, variant: 'long' },
      { kind: 'table-lamp', x: 520, y: 230 },
      standAt('chair', 210, 284, 'w'),
      standAt('chair', 870, 284, 'e'),
      { kind: 'meeting-table', x: 260, y: 420, variant: 'long' },
      { kind: 'table-lamp', x: 520, y: 450 },
      standAt('chair', 210, 504, 'w'),
      standAt('chair', 870, 504, 'e'),
      // The kitchen set along the front wall and the Coffee Machine.
      against('fridge', 's', 70, DINING),
      against('kitchen-counter', 's', 166, DINING),
      standAt('microwave', 166, 670, 's'),
      against('kitchen-sink', 's', 278, DINING),
      against('coffee-machine', 'w', 120, DINING),
      against('plant', 'e', 120, DINING),
    ],
  },
  ...CABIN_XS.map((x, i) => cabin(i + 1, x)),
];

const grounds = (): OfficePiece[] => [
  { kind: 'grass', x: 0, y: 0, w: W, h: H },
  // The main path down from the Boot Room to the Bridge and on to the cabin path, the short path in from the Lodge
  // Hall's west door, and the cabin path east to the Campfire.
  run('garden-path', MAIN_X - PATH / 2, BOOT.y + BOOT.h, PATH, BRIDGE.y - BOOT.y - BOOT.h),
  run(
    'garden-path',
    MAIN_X + PATH / 2,
    LODGE.y + HALL_DOOR - 56,
    LODGE.x - MAIN_X - PATH / 2,
    PATH,
  ),
  run(
    'garden-path',
    MAIN_X - PATH / 2,
    BRIDGE.y + BRIDGE.h,
    PATH,
    WALK_Y + PATH - BRIDGE.y - BRIDGE.h,
  ),
  run('garden-path', MAIN_X + PATH / 2, WALK_Y, WALK_END - MAIN_X - PATH / 2, PATH),
  { kind: 'river', x: 0, y: RIVER.y, w: W, h: RIVER.h },
  { kind: 'bridge', x: MAIN_X - PATH / 2, y: BRIDGE.y, w: PATH, h: BRIDGE.h },
  { kind: 'pond', x: 2720, y: 1300, w: 240, h: 152 },
];

const outdoors = (): OfficePiece[] => [
  // Lanterns either side of the Boot Room's and the Lodge Hall's doors and at the Bridge's ends.
  standAt('lantern', MAIN_X - 90, BOOT.y + BOOT.h + 40),
  standAt('lantern', MAIN_X + 90, BOOT.y + BOOT.h + 40),
  standAt('lantern', LODGE.x - 50, LODGE.y + HALL_DOOR - 80),
  standAt('lantern', LODGE.x - 50, LODGE.y + HALL_DOOR + 106),
  standAt('lantern', MAIN_X - 86, BRIDGE.y - 8),
  standAt('lantern', MAIN_X + 86, BRIDGE.y - 8),
  standAt('lantern', MAIN_X - 86, BRIDGE.y + BRIDGE.h + 34),
  standAt('lantern', MAIN_X + 86, BRIDGE.y + BRIDGE.h + 34),
  // A Lantern either side of each cabin's door.
  ...CABIN_XS.flatMap((x) => [
    standAt('lantern', x + 260 - 70, CABIN_Y + CABIN.h + 40),
    standAt('lantern', x + 260 + 70, CABIN_Y + CABIN.h + 40),
  ]),
  // Bollard Lights along the cabin path and down the main path.
  ...lineAlong('bollard-light', [800, 1300, 1800, 2300, 2800], WALK_Y + PATH + 44),
  ...lineDown('bollard-light', MAIN_X - PATH / 2 - 24, [1100, 1400, 1700, 2300, 2500]),
  ...lineDown('bollard-light', MAIN_X + PATH / 2 + 24, [1250, 1550]),
  standAt('signpost', MAIN_X + 120, 1830),
  // The Campfire circle: Benches round the fire, Garden Torches round the circle.
  standAt('campfire', FIRE.x, FIRE.y),
  standAt('bench', FIRE.x - 130, FIRE.y, 'w'),
  standAt('bench', FIRE.x + 130, FIRE.y, 'e'),
  standAt('bench', FIRE.x, FIRE.y - 110, 'n'),
  standAt('garden-torch', FIRE.x - 200, FIRE.y - 110),
  standAt('garden-torch', FIRE.x + 200, FIRE.y - 110),
  standAt('garden-torch', FIRE.x - 200, FIRE.y + 130),
  standAt('garden-torch', FIRE.x + 200, FIRE.y + 130),
  // A Bench by the Pond.
  standAt('bench', 2840, 1530, 's'),
  // The pine forest round the site, birches among the pines, two Hammocks slung between them.
  treeOf('pine', 100, 200),
  treeOf('birch', 1500, 200),
  treeOf('pine', 2850, 200),
  treeOf('pine', 3100, 400),
  treeOf('pine', 100, 700),
  standAt('hammock', 100, 950, 'w'),
  treeOf('pine', 100, 1200),
  treeOf('birch', 200, 1550),
  treeOf('pine', 100, 1780),
  treeOf('pine', 3100, 900),
  standAt('hammock', 3100, 1120, 'w'),
  treeOf('birch', 3100, 1300),
  treeOf('pine', 3100, 1760),
  treeOf('pine', 300, H - 40),
  treeOf('birch', 1100, H - 40),
  treeOf('pine', 1800, H - 40),
  treeOf('pine', 2500, H - 40),
  treeOf('pine', 2400, 1600),
];

export function buildMountainLodge(cx: number, cy: number): Element[] {
  const plan = campusPlan(cx, cy, {
    width: W,
    height: H,
    rooms: withBackSigns(rooms(), {
      'Lodge Hall': 640,
      'Dining Room': 700,
      'Boot Room': 290,
      'Workshop Room': 880,
      'Cabin 1': 320,
      'Cabin 2': 320,
      'Cabin 3': 320,
    }),
    signs: false,
    open: [...grounds(), ...outdoors()],
    // In the Lodge Hall by the chess table, the fire and its sofas in view.
    arrival: padAt(W, H, LODGE.x + 820, LODGE.y + 440),
  });
  return withExtraDoors(plan, [{ room: 'Boot Room', side: 'e', at: 250 }]);
}
