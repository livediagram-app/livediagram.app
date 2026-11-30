// The Country Cottage (docs/specs/012-collaboration/virtual-office-template.md "Homes", immersive-templates-more.md
// "Country Cottage"): the Farmhouse Kitchen and the Snug across the back, the hall below; the cottage garden beside the
// house, and in front of it a lawn running down to a stream with a Bridge over it. Upstairs the Attic Studio and the
// Reading Room, the landing, the Bedroom under the eaves and the Bathroom below.
//
// Every floor keeps the first floor's top left (template-homes-parts.ts houseFloor), so the Stairs stand at the same
// canvas point on every tab. Each builder is pure: it takes a centre (cx, cy) and returns a fresh Element[], floors
// first.

import type { OfficePiece } from './template-office-parts';
import { FENCE, run } from './template-campus-parts';
import { against, besideX, belowY, standAt, sofaOnRug } from './template-3d-place';
import {
  bedOn,
  deskLampOn,
  floorLamp,
  houseFloor,
  landingPad,
  lantern,
  poster,
  room,
  tree,
  type Box,
} from './template-homes-parts';
import { hangSized, padAt } from './template-place-parts';

const C_LEFT: Box = { x: 75, y: 75, w: 900, h: 725 };
const C_RIGHT: Box = { x: besideX(C_LEFT), y: 75, w: 650, h: 725 };
const C_HALL: Box = { x: 75, y: belowY(C_LEFT), w: C_RIGHT.x + C_RIGHT.w - 75, h: 400 };
// Upstairs, the Bedroom under the eaves at the end of the landing, and its en suite Bathroom below it: the floor grows
// down for it (immersive-templates-more.md "Homes").
const C_BED: Box = { x: 1180, y: C_HALL.y, w: C_RIGHT.x + C_RIGHT.w - 1180, h: 400 };
const C_BATH: Box = { x: C_BED.x, y: belowY(C_BED), w: C_BED.w, h: 380 };
const GARDEN = { x: C_HALL.x + C_HALL.w + 80, y: 75, w: 560, h: C_HALL.y + C_HALL.h - 75 };
const COTTAGE_W = GARDEN.x + GARDEN.w + 75;
const HOUSE_BOTTOM = C_HALL.y + C_HALL.h;
const UP_H = C_BATH.y + C_BATH.h + 75;
const COTTAGE_STAIRS: OfficePiece = { kind: 'stairs', x: C_HALL.x + 300, y: C_HALL.y + 90 };
const COTTAGE_PAD = { x: C_HALL.x + 575, y: C_HALL.y + 220 };
// The hall's side door, and the garden's gate in its fence across from it.
const SIDE_DOOR = 200;
const GATE = 140;

// In front of the house: a lawn down to the stream, the Bridge over it from the front door's path, the far bank.
const FRONT_DOOR = 900;
const PATH_W = 112;
const WALK_X = C_HALL.x + FRONT_DOOR - PATH_W / 2;
const STREAM_Y = HOUSE_BOTTOM + 300;
const STREAM_H = 160;
const BRIDGE = { w: 96, h: 240 };
const BRIDGE_Y = STREAM_Y + STREAM_H / 2 - BRIDGE.h / 2;
const COTTAGE_H = STREAM_Y + STREAM_H + 170;
const BRIDGE_X = C_HALL.x + FRONT_DOOR - BRIDGE.w / 2;

// The cottage garden: a lawn fenced round, its gate in the side facing the hall.
const cottageGarden = (): OfficePiece[] => {
  const gateY = C_HALL.y + SIDE_DOOR - GATE / 2;
  return [
    { kind: 'grass', ...GARDEN },
    run('garden-fence', GARDEN.x, GARDEN.y, GARDEN.w, FENCE),
    run('garden-fence', GARDEN.x + GARDEN.w - FENCE, GARDEN.y + FENCE, FENCE, GARDEN.h - 2 * FENCE),
    run('garden-fence', GARDEN.x, GARDEN.y + GARDEN.h - FENCE, GARDEN.w, FENCE),
    run('garden-fence', GARDEN.x, GARDEN.y + FENCE, FENCE, gateY - GARDEN.y - FENCE),
    run('garden-fence', GARDEN.x, gateY + GATE, FENCE, GARDEN.y + GARDEN.h - FENCE - gateY - GATE),
    // A willow over the pond, a bench below it looking over the water.
    tree(GARDEN.x + 420, 220, 'willow'),
    standAt('outdoor-plant', GARDEN.x + 100, 180),
    { kind: 'pond', x: GARDEN.x + 160, y: 330 },
    standAt('bench', GARDEN.x + 280, 600, 's'),
    standAt('hammock', GARDEN.x + 300, 830),
    tree(GARDEN.x + 460, 1040, 'birch'),
    standAt('outdoor-plant', GARDEN.x + 120, 1080),
  ];
};

/** The front: the lawn and its path down to the Bridge over the stream, the vegetable patch, a picnic and a fire. */
const frontLawn = (): OfficePiece[] => [
  { kind: 'grass', x: 0, y: HOUSE_BOTTOM, w: COTTAGE_W, h: COTTAGE_H - HOUSE_BOTTOM },
  run('garden-path', WALK_X, HOUSE_BOTTOM, PATH_W, BRIDGE_Y - HOUSE_BOTTOM),
  { kind: 'river', x: 0, y: STREAM_Y, w: COTTAGE_W, h: STREAM_H },
  { kind: 'bridge', x: BRIDGE_X, y: BRIDGE_Y, ...BRIDGE },
  // A Lantern either side of the front door, and one at each end of the Bridge (outdoor-lights.md).
  lantern(WALK_X - 30, HOUSE_BOTTOM + 40),
  lantern(WALK_X + PATH_W + 30, HOUSE_BOTTOM + 40),
  lantern(BRIDGE_X - 30, BRIDGE_Y + 10),
  lantern(BRIDGE_X + BRIDGE.w + 30, BRIDGE_Y + BRIDGE.h - 10),
  // The Signpost on the far bank, where the walk goes on.
  standAt('signpost', BRIDGE_X + BRIDGE.w + 130, COTTAGE_H - 80),
  // Three Team Gardens as the vegetable patch, a maple at its end (gathering-pieces.md "Team Garden").
  ...[200, 420, 640].map((x) => standAt('garden-bed', x, HOUSE_BOTTOM + 130)),
  tree(780, HOUSE_BOTTOM + 210, 'maple'),
  // A Picnic Table, and the Campfire with a Bench either side of it and a Garden Torch beyond each bench.
  standAt('picnic-table', 1420, HOUSE_BOTTOM + 150),
  tree(1700, HOUSE_BOTTOM + 170, 'pine'),
  standAt('bench', 1880, HOUSE_BOTTOM + 150, 'w'),
  standAt('campfire', 2010, HOUSE_BOTTOM + 150),
  standAt('bench', 2140, HOUSE_BOTTOM + 150, 'e'),
  standAt('garden-torch', 2010, HOUSE_BOTTOM + 60),
  standAt('garden-torch', 2010, HOUSE_BOTTOM + 240),
];

const cottageDownstairs = houseFloor(COTTAGE_W, COTTAGE_H, () => ({
  rooms: [
    room(
      'Farmhouse Kitchen',
      C_LEFT,
      { side: 's', at: 700, sign: 1 },
      [
        { side: 'w', at: 250 },
        { side: 'w', at: 500 },
      ],
      [
        against('fridge', 'n', 80, C_LEFT),
        against('kitchen-sink', 'n', 200, C_LEFT),
        standAt('kettle', 214, 58),
        // The range: a fire in the middle of the back wall, a Floor Lamp beside it.
        against('fireplace', 'n', 450, C_LEFT),
        floorLamp(548, 110),
        against('kitchen-counter', 'n', 640, C_LEFT),
        against('plant', 'n', 840, C_LEFT),
        // The kitchen table with a Table Lamp on it.
        { kind: 'meeting-table', x: 334, y: 330 },
        standAt('table-lamp', 450, 400),
      ],
    ),
    room(
      'Snug',
      C_RIGHT,
      { side: 's', at: 325, sign: 1 },
      [{ side: 'n', at: 325 }],
      [
        // A Reading Nook on the left wall and a sofa on the right, looking at each other over a Kilim Rug, the dog's
        // bed between them, a Floor Lamp by the nook.
        against('reading-nook', 'w', 330, C_RIGHT),
        floorLamp(40, 200),
        ...sofaOnRug('e', 330, C_RIGHT, { w: 320, h: 200, variant: 'kilim' }),
        standAt('pet-bed', 325, 520),
        against('bookshelf', 'n', 540, C_RIGHT),
        // The Chess Table by the window wall's corner, clear of the door.
        standAt('chess-table', 480, 600),
        against('plant', 's', 60, C_RIGHT),
      ],
    ),
    room(
      'Hall',
      C_HALL,
      { side: 's', at: FRONT_DOOR, sign: 1 },
      [],
      [
        against('coat-rack', 's', 1080, C_HALL),
        against('umbrella-stand', 's', 1150, C_HALL),
        { kind: 'rug', x: 840, y: C_HALL.h - 90, variant: 'doormat' },
        against('plant', 'w', 300, C_HALL),
      ],
    ),
  ],
  open: [...frontLawn(), ...cottageGarden(), COTTAGE_STAIRS],
  arrival: padAt(COTTAGE_W, COTTAGE_H, COTTAGE_PAD.x, COTTAGE_PAD.y),
}));

const cottageUpstairs = houseFloor(
  COTTAGE_W,
  UP_H,
  () => ({
    rooms: [
      room(
        'Attic Studio',
        C_LEFT,
        { side: 's', at: 450, sign: 1 },
        [
          { side: 'n', at: 700 },
          { side: 'w', at: 300 },
        ],
        [
          against('bookshelf', 'n', 110, C_LEFT),
          // Four Posters round the Photo Wall, the studio's art (poster.md).
          poster(230, C_LEFT),
          poster(290, C_LEFT),
          against('photo-wall', 'n', 420, C_LEFT),
          poster(570, C_LEFT),
          poster(800, C_LEFT),
          standAt('standing-desk', 280, 400, 's'),
          standAt('desk', 600, 400, 's'),
          deskLampOn(540, 344),
          // A Small Diagram Board on the left wall to sketch on (docs/specs/009-elements/app-boards.md), a Floor Lamp
          // in the corner.
          hangSized('diagram-board', 'w', 540, C_LEFT, 'small'),
          floorLamp(820, 600),
          against('plant', 's', 60, C_LEFT),
        ],
      ),
      room(
        'Reading Room',
        C_RIGHT,
        { side: 's', at: 150, sign: 1 },
        [{ side: 'e', at: 560 }],
        [
          against('bookshelf', 'n', 150, C_RIGHT),
          against('bookshelf', 'n', 280, C_RIGHT),
          against('bookshelf', 'n', 500, C_RIGHT),
          // Two Reading Nooks looking at each other over a rug, a Bean Bag on it, a Floor Lamp by each.
          against('reading-nook', 'w', 380, C_RIGHT),
          against('reading-nook', 'e', 380, C_RIGHT),
          floorLamp(40, 250),
          floorLamp(C_RIGHT.w - 40, 250),
          { kind: 'rug', x: 225, y: 320 },
          standAt('bean-bag', 325, 380, 's'),
        ],
      ),
      room(
        'Bedroom',
        C_BED,
        { side: 'w', at: 330, sign: 1 },
        [{ side: 'e', at: 300 }],
        [
          // The Double Bed on the back wall, a Floor Lamp at its head and a Kilim Rug at its foot (bed.md), the way to
          // the Bathroom's door clear down its other side.
          bedOn('n', 210, C_BED, 'double'),
          floorLamp(70, 90),
          { kind: 'rug', x: 90, y: 240, variant: 'kilim' },
        ],
      ),
      // The Bathroom is the Bedroom's en suite, its door off the Bedroom.
      // Its door in the back wall, so the cubicle and the basin stand on the front one.
      room(
        'Bathroom',
        C_BATH,
        { side: 'n', at: 360, sign: 1 },
        [{ side: 'e', at: 150 }],
        [
          against('toilet-cubicle', 's', 90, C_BATH),
          against('washbasin', 's', 230, C_BATH),
          against('plant', 's', 360, C_BATH),
        ],
      ),
    ],
    // The landing is open, under the two rooms and up to the Bedroom's door.
    open: [
      COTTAGE_STAIRS,
      landingPad(COTTAGE_PAD.x, COTTAGE_PAD.y),
      standAt('plant', 140, HOUSE_BOTTOM - 60),
    ],
  }),
  { w: COTTAGE_W, h: COTTAGE_H },
);

export { cottageDownstairs as buildCountryCottage, cottageUpstairs as buildCottageUpstairs };
