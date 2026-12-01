// The Homes (docs/specs/012-collaboration/virtual-office-template.md "Homes", immersive-templates-more.md "Homes"):
// houses to meet in, Downstairs and Upstairs (and the City Townhouse's Roof Terrace) one tab each, joined by Stairs
// standing in the same place on every floor, so a climb lands where you expect. Closed rooms off a hall
// (template-homes-parts.ts), with no Room Signs, no Directory and no Elevator, and windows in the outside walls. The
// hall is a room of its own, its walls shared with the rooms round it, drawn at its final size for the 3D view
// (virtual-office-template.md "Laid out for the 3D view").
//
// This file is the Family House; the City Townhouse and the Country Cottage have their own
// (template-builders-townhouse.ts, template-builders-cottage.ts). The first floor's Avatar Pad waits in the hall; an
// upper floor's on the landing beside the Stairs.
//
// Each builder is pure: it takes a centre (cx, cy) and returns a fresh Element[], floors first.

import type { OfficePiece } from './template-office-parts';
import { FENCE, run } from './template-campus-parts';
import { against, besideX, belowY, standAt, sofaOnRug } from './template-3d-place';
import {
  bathroom,
  beanBags,
  bedOn,
  deskLampOn,
  deskPair,
  floorLamp,
  houseFloor,
  kitchenRun,
  landingPad,
  lantern,
  poster,
  room,
  tree,
  type Box,
} from './template-homes-parts';
import { hangSized, padAt } from './template-place-parts';

export {
  buildCityTownhouse,
  buildTownhouseRoof,
  buildTownhouseUpstairs,
} from './template-builders-townhouse';
export { buildCottageUpstairs, buildCountryCottage } from './template-builders-cottage';

// Living Room and Kitchen either side of the hall, the Cloakroom and Playroom below them; the back garden below the
// house. Upstairs the Study and the Kids' Room over them, the Bathroom and the Reading Room below, and the Main
// Bedroom across the bottom, the landing running down between them.
const F_LEFT: Box = { x: 75, y: 75, w: 900, h: 760 };
const F_HALL: Box = { x: besideX(F_LEFT), y: 75, w: 360, h: 0 };
const F_RIGHT: Box = { x: besideX(F_HALL), y: 75, w: 900, h: 760 };
const F_LOW_LEFT: Box = { x: 465, y: belowY(F_LEFT), w: F_HALL.x + 10 - 465, h: 465 };
const F_LOW_RIGHT: Box = { x: F_RIGHT.x, y: belowY(F_RIGHT), w: 900, h: 465 };
F_HALL.h = F_LOW_LEFT.y + F_LOW_LEFT.h - F_HALL.y;
const FAMILY_W = F_RIGHT.x + F_RIGHT.w + 75;
const HOUSE_BOTTOM = F_HALL.y + F_HALL.h;
// The back garden, about 600 px down past the house (immersive-templates-more.md "Family House").
const GARDEN_H = 600;
const FAMILY_H = HOUSE_BOTTOM + GARDEN_H + 75;
// The Stairs at the top of the hall, the landing's pad below them.
const FAMILY_STAIRS: OfficePiece = { kind: 'stairs', x: F_HALL.x + 132, y: 130 };
const FAMILY_PAD = { x: F_HALL.x + F_HALL.w / 2, y: 450 };

// Upstairs: the Kids' Room grows for its beds, the Reading Room moves down under it, and the Main Bedroom runs along
// the bottom under the Bathroom.
const F_KIDS: Box = { ...F_RIGHT, h: 1000 };
const F_MAIN: Box = { x: 75, y: belowY(F_LOW_LEFT), w: 900, h: 520 };
const UP_BOTTOM = F_MAIN.y + F_MAIN.h;
const F_READING: Box = {
  x: F_RIGHT.x,
  y: belowY(F_KIDS),
  w: 900,
  h: UP_BOTTOM - belowY(F_KIDS),
};
const UP_H = UP_BOTTOM + 75;

// The garden's walk: from the hall's back door straight down to the gate in the bottom fence.
const PATH_W = 112;
const WALK_X = F_HALL.x + F_HALL.w / 2 - PATH_W / 2;
const GATE_Y = FAMILY_H - 75;

/** The back garden: a fenced lawn, its walk to the gate, the vegetable patch, a pond, a picnic and a hammock. */
const backGarden = (): OfficePiece[] => {
  const top = HOUSE_BOTTOM - 20;
  const left = F_LEFT.x;
  const right = F_RIGHT.x + F_RIGHT.w;
  return [
    { kind: 'grass', x: left, y: top, w: right - left, h: GATE_Y - top },
    // The side fences stand clear of the house's walls.
    run('garden-fence', left, HOUSE_BOTTOM + 10, FENCE, GATE_Y - HOUSE_BOTTOM - 10 - FENCE),
    run(
      'garden-fence',
      right - FENCE,
      HOUSE_BOTTOM + 10,
      FENCE,
      GATE_Y - HOUSE_BOTTOM - 10 - FENCE,
    ),
    run('garden-fence', left, GATE_Y - FENCE, WALK_X - left, FENCE),
    run('garden-fence', WALK_X + PATH_W, GATE_Y - FENCE, right - WALK_X - PATH_W, FENCE),
    run('garden-path', WALK_X, HOUSE_BOTTOM, PATH_W, GATE_Y - HOUSE_BOTTOM),
    // A Lantern either side of the back door (outdoor-lights.md).
    lantern(WALK_X - 30, HOUSE_BOTTOM + 40),
    lantern(WALK_X + PATH_W + 30, HOUSE_BOTTOM + 40),
    // The vegetable patch: two Team Gardens, a cherry beside them (gathering-pieces.md "Team Garden").
    standAt('garden-bed', 330, HOUSE_BOTTOM + 140),
    standAt('garden-bed', 330, HOUSE_BOTTOM + 280),
    tree(140, HOUSE_BOTTOM + 420, 'cherry'),
    // The Pond, which the ducks come to (wildlife.md), and a Hammock beside it.
    { kind: 'pond', x: 640, y: HOUSE_BOTTOM + 120 },
    standAt('hammock', 760, HOUSE_BOTTOM + 430),
    // The picnic: a Picnic Table beside its Garden Umbrella, Festoon Lights strung behind it, a maple at the corner.
    standAt('festoon-lights', 1640, HOUSE_BOTTOM + 90),
    standAt('picnic-table', 1640, HOUSE_BOTTOM + 260),
    standAt('garden-umbrella', 1830, HOUSE_BOTTOM + 240),
    tree(2080, HOUSE_BOTTOM + 380, 'maple'),
    // The Bike Rack by the gate.
    standAt('bike-rack', WALK_X + PATH_W + 110, GATE_Y - 90),
    standAt('outdoor-plant', WALK_X - 70, GATE_Y - 90),
  ];
};

const familyDownstairs = houseFloor(FAMILY_W, FAMILY_H, () => ({
  rooms: [
    room(
      'Living Room',
      F_LEFT,
      { side: 'e', at: 600, sign: 1 },
      [
        { side: 'n', at: 300 },
        { side: 'w', at: 300 },
        { side: 'w', at: 560 },
      ],
      [
        against('bookshelf', 'n', 110, F_LEFT),
        // The fire with the dog's bed beside it, and the Screen at the end of the wall.
        against('fireplace', 'n', 540, F_LEFT),
        standAt('pet-bed', 640, 150),
        against('screen', 'n', 790, F_LEFT),
        // A sofa against the front wall facing the fire across a bordered rug, a Floor Lamp at each end, a chair beside
        // the rug turned in.
        ...sofaOnRug('s', 540, F_LEFT, { w: 240, h: 180, variant: 'bordered' }),
        floorLamp(430, 720),
        floorLamp(650, 720),
        standAt('chair', 380, 440, 'w'),
        // The Chess Table under the window, the Fish Tank by the door (fish-tank.md).
        standAt('chess-table', 200, 290),
        standAt('fish-tank', 820, 420),
        against('plant', 's', 60, F_LEFT),
      ],
    ),
    room(
      'Kitchen',
      F_RIGHT,
      { side: 'w', at: 600, sign: 1 },
      [
        { side: 'n', at: 640 },
        { side: 'e', at: 260 },
        { side: 'e', at: 480 },
      ],
      [
        ...kitchenRun(40, F_RIGHT),
        against('plant', 'n', 840, F_RIGHT),
        // The family's Long Table, a Table Lamp on it.
        { kind: 'meeting-table', x: 170, y: 380, variant: 'long' },
        standAt('table-lamp', 450, 450),
      ],
    ),
    room(
      'Cloakroom',
      F_LOW_LEFT,
      { side: 'e', at: 240, sign: 1 },
      [{ side: 's', at: 250 }],
      [
        against('toilet-cubicle', 'n', 100, F_LOW_LEFT),
        against('washbasin', 'n', 250, F_LOW_LEFT),
        against('plant', 's', 60, F_LOW_LEFT),
      ],
    ),
    room(
      'Playroom',
      F_LOW_RIGHT,
      { side: 'w', at: 240, sign: 1 },
      [
        { side: 'e', at: 240 },
        { side: 's', at: 450 },
      ],
      [
        ...beanBags(150, 180),
        // A Small Screen with the Karaoke Mic before it, three Posters and Balloons along the back wall.
        poster(130, F_LOW_RIGHT),
        poster(220, F_LOW_RIGHT),
        against('screen', 'n', 400, F_LOW_RIGHT, { variant: 'small' }),
        standAt('karaoke-mic', 400, 190),
        poster(560, F_LOW_RIGHT),
        against('arcade-machine', 'n', 700, F_LOW_RIGHT),
        standAt('balloons', 830, 130),
        standAt('foosball-table', 560, 300),
        // A Small Diagram Board on the front wall to draw on (docs/specs/009-elements/app-boards.md), a Floor Lamp
        // by the door.
        hangSized('diagram-board', 's', 760, F_LOW_RIGHT, 'small'),
        { kind: 'floor-lamp', x: 20, y: 300 },
        against('plant', 'e', 400, F_LOW_RIGHT),
      ],
    ),
    room(
      'Hall',
      F_HALL,
      { side: 's', at: F_HALL.w / 2, sign: 1 },
      [],
      [
        // Inside the back door: the coat rack, the umbrella stand and the mat.
        against('coat-rack', 's', F_HALL.w / 2 - 110, F_HALL),
        against('umbrella-stand', 's', F_HALL.w / 2 + 100, F_HALL),
        { kind: 'rug', x: 120, y: F_HALL.h - 90, variant: 'doormat' },
        against('plant', 'e', 1100, F_HALL),
      ],
    ),
  ],
  open: [...backGarden(), FAMILY_STAIRS],
  // In the hall, below the Stairs, between the Living Room's door and the Kitchen's.
  arrival: padAt(FAMILY_W, FAMILY_H, FAMILY_PAD.x, FAMILY_PAD.y),
}));

const familyUpstairs = houseFloor(
  FAMILY_W,
  UP_H,
  () => ({
    rooms: [
      room(
        'Study',
        F_LEFT,
        { side: 'e', at: 600, sign: 1 },
        [
          { side: 'w', at: 300 },
          { side: 'w', at: 560 },
        ],
        [
          against('calendar-wall', 'n', 180, F_LEFT),
          // The family's chores on a Plan Board (team-pieces.md "Plan Board").
          against('plan-board', 'n', 480, F_LEFT),
          against('bookshelf', 'n', 760, F_LEFT),
          ...deskPair(390, 300),
          deskLampOn(390, 300),
          deskLampOn(390, 412),
          // The family's photos on the front wall.
          against('photo-wall', 's', 450, F_LEFT),
          against('plant', 's', 60, F_LEFT),
        ],
      ),
      room(
        'Kids’ Room',
        F_KIDS,
        { side: 'w', at: 600, sign: 1 },
        [
          { side: 'n', at: 160 },
          { side: 'e', at: 580 },
        ],
        [
          // Two Single Beds on the outside wall, a Floor Lamp between them, three Posters over the ping-pong.
          bedOn('e', 150, F_KIDS, 'single'),
          floorLamp(840, 275),
          bedOn('e', 400, F_KIDS, 'single'),
          poster(350, F_KIDS),
          poster(470, F_KIDS),
          poster(590, F_KIDS),
          standAt('ping-pong-table', 450, 260),
          ...beanBags(200, 560),
          // A Reading Nook on the right wall looking over its rug.
          { kind: 'rug', x: 560, y: 690 },
          against('reading-nook', 'e', 750, F_KIDS),
          against('plant', 'n', 840, F_KIDS),
        ],
      ),
      bathroom('Bathroom', F_LOW_LEFT, { side: 'e', at: 240, sign: 1 }, [{ side: 'w', at: 240 }]),
      room(
        'Reading Room',
        F_READING,
        { side: 'w', at: 240, sign: 1 },
        [
          { side: 'e', at: 520 },
          { side: 's', at: 300 },
        ],
        [
          against('bookshelf', 'n', 260, F_READING),
          against('bookshelf', 'n', 390, F_READING),
          against('bookshelf', 'n', 520, F_READING),
          { kind: 'rug', x: 560, y: 220 },
          against('reading-nook', 'e', 280, F_READING),
          // A Floor Lamp either side of the nook, and a sofa on a kilim by the front wall.
          floorLamp(840, 160),
          floorLamp(840, 400),
          ...sofaOnRug('s', 420, F_READING, { variant: 'kilim' }),
          against('plant', 'n', 840, F_READING),
          against('plant', 's', 620, F_READING),
        ],
      ),
      room(
        'Main Bedroom',
        F_MAIN,
        { side: 'e', at: 200, sign: 1 },
        [
          { side: 'w', at: 260 },
          { side: 's', at: 450 },
        ],
        [
          // The Double Bed on the back wall, a Floor Lamp either side of its head (bed.md).
          bedOn('n', 600, F_MAIN, 'double'),
          floorLamp(470, 90),
          floorLamp(730, 90),
          against('bookshelf', 'n', 120, F_MAIN),
          { kind: 'rug', x: 470, y: 260, variant: 'persian' },
          against('plant', 'n', 840, F_MAIN),
          against('plant', 's', 60, F_MAIN),
        ],
      ),
    ],
    open: [
      FAMILY_STAIRS,
      landingPad(FAMILY_PAD.x, FAMILY_PAD.y),
      // The landing runs down between the rooms either side, a plant and a Floor Lamp at its foot.
      standAt('plant', F_HALL.x + F_HALL.w - 70, UP_BOTTOM - 90),
      floorLamp(F_HALL.x + 70, UP_BOTTOM - 90),
    ],
  }),
  { w: FAMILY_W, h: FAMILY_H },
);

export { familyDownstairs as buildFamilyHouse, familyUpstairs as buildFamilyUpstairs };
