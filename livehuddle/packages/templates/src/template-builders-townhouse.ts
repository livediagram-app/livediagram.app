// The City Townhouse (docs/specs/012-collaboration/virtual-office-template.md "Homes", immersive-templates-more.md "City
// Townhouse"): a tall, narrow house on three floors. Downstairs the Kitchen-Diner across the back, the Front Room and
// the hall below it, and the street in front: a pavement, a verge with its Street Lamps, Bus Stop and Bike Rack, and
// the Road. Upstairs the glass Home Office and the Bathroom over them, the Music Room and the landing below, and the
// Bedroom across the bottom. The Roof Terrace on top, open to the sky.
//
// Every floor keeps the first floor's top left (template-homes-parts.ts houseFloor), so the Stairs stand at the same
// canvas point on every tab. Each builder is pure: it takes a centre (cx, cy) and returns a fresh Element[], floors
// first.

import type { OfficePiece } from './template-office-parts';
import { FENCE, run } from './template-campus-parts';
import { against, besideX, belowY, standAt, sofaOnRug } from './template-3d-place';
import {
  bathroom,
  bedOn,
  deskLampOn,
  deskPair,
  floorLamp,
  focusOn,
  houseFloor,
  kitchenRun,
  landingPad,
  lantern,
  room,
  tree,
  type Box,
} from './template-homes-parts';
import { hangSized, padAt } from './template-place-parts';

const T_BACK: Box = { x: 75, y: 75, w: 1600, h: 650 };
const T_LOW_LEFT: Box = { x: 75, y: belowY(T_BACK), w: 875, h: 500 };
const T_HALL: Box = {
  x: besideX(T_LOW_LEFT),
  y: T_LOW_LEFT.y,
  w: T_BACK.x + T_BACK.w - besideX(T_LOW_LEFT),
  h: 500,
};
const T_OFFICE: Box = { x: 75, y: 75, w: 1000, h: 650 };
const T_BATH: Box = {
  x: besideX(T_OFFICE),
  y: 75,
  w: T_BACK.x + T_BACK.w - besideX(T_OFFICE),
  h: 650,
};
// Upstairs, the Bedroom across the bottom under the Music Room and part of the landing; its door opens onto the landing.
const T_BED: Box = { x: 75, y: belowY(T_LOW_LEFT), w: 1225, h: 520 };
const TOWN_W = T_BACK.x + T_BACK.w + 75;
const HOUSE_BOTTOM = T_HALL.y + T_HALL.h;
// The house's own height: the Roof Terrace's, and the floor every other floor keeps its top left with.
const HOUSE_H = HOUSE_BOTTOM + 75;
const UP_H = T_BED.y + T_BED.h + 75;
const TOWN_STAIRS: OfficePiece = {
  kind: 'stairs',
  x: T_HALL.x + T_HALL.w - 200,
  y: T_HALL.y + 110,
};
const TOWN_PAD = { x: T_HALL.x + 340, y: T_HALL.y + 250 };

// The street in front of the house, about 400 px down (immersive-templates-more.md "City Townhouse").
const PAVEMENT_Y = HOUSE_BOTTOM + 12;
const PAVEMENT_H = 112;
const VERGE_Y = PAVEMENT_Y + PAVEMENT_H;
const VERGE_H = 190;
const ROAD_Y = VERGE_Y + VERGE_H;
const ROAD_H = 136;
const STREET_H = ROAD_Y + ROAD_H + 64;
// Every floor keeps the first floor's top left.
const ANCHOR = { w: TOWN_W, h: STREET_H };

/** The street: the pavement along the house, a verge with the street's furniture, and the Road (road.md). */
const street = (): OfficePiece[] => [
  { kind: 'grass', x: 0, y: VERGE_Y, w: TOWN_W, h: VERGE_H },
  run('garden-path', 0, PAVEMENT_Y, TOWN_W, PAVEMENT_H),
  { kind: 'road', x: 0, y: ROAD_Y, w: TOWN_W, h: ROAD_H },
  // A Street Lamp every 600 px or so along the road, the Bus Stop between them, a Bike Rack by the front door and a
  // cherry on the verge (outdoor-lights.md, water-and-transport.md).
  { kind: 'street-lamp', x: 200, y: VERGE_Y + 6 },
  { kind: 'street-lamp', x: TOWN_W - 244, y: VERGE_Y + 6 },
  { kind: 'bus-stop', x: 560, y: ROAD_Y - 106 },
  { kind: 'bike-rack', x: T_HALL.x + 380, y: ROAD_Y - 90 },
  { kind: 'tree', x: 1000, y: VERGE_Y + 16, variant: 'cherry' },
];

const townDownstairs = houseFloor(TOWN_W, STREET_H, () => ({
  rooms: [
    room(
      'Kitchen-Diner',
      T_BACK,
      { side: 's', at: 1250, sign: 1 },
      [
        { side: 'n', at: 900 },
        { side: 'n', at: 1300 },
        { side: 'w', at: 300 },
      ],
      [
        ...kitchenRun(40, T_BACK),
        against('kitchen-counter', 'n', 532, T_BACK),
        // The Calendar Wall between the windows, where the family keeps its dates.
        against('calendar-wall', 'n', 1100, T_BACK),
        // The Long Table with a Table Lamp at either end.
        { kind: 'meeting-table', x: 200, y: 330, variant: 'long' },
        standAt('table-lamp', 330, 400),
        standAt('table-lamp', 630, 400),
        // A sofa against the garden end's wall, looking over its rug.
        ...sofaOnRug('e', 390, T_BACK, { w: 140, h: 200 }),
        against('plant', 'n', 1530, T_BACK),
      ],
    ),
    room(
      'Front Room',
      T_LOW_LEFT,
      { side: 'e', at: 250, sign: 1 },
      [
        { side: 'w', at: 250 },
        { side: 's', at: 700 },
      ],
      [
        against('bookshelf', 'n', 110, T_LOW_LEFT),
        against('screen', 'n', 450, T_LOW_LEFT),
        standAt('pet-bed', 700, 130),
        // The sofa against the front wall facing the Screen across its rug, a Floor Lamp at its end.
        ...sofaOnRug('s', 450, T_LOW_LEFT),
        floorLamp(600, 440),
        // The Fish Tank under the side window (fish-tank.md).
        standAt('fish-tank', 120, 330),
        against('plant', 's', 800, T_LOW_LEFT),
      ],
    ),
    room(
      'Hall',
      T_HALL,
      { side: 's', at: 300, sign: 1 },
      [{ side: 'e', at: 280 }],
      [
        against('coat-rack', 's', 150, T_HALL),
        against('umbrella-stand', 's', 90, T_HALL),
        { kind: 'rug', x: 240, y: T_HALL.h - 90, variant: 'doormat' },
        against('plant', 's', T_HALL.w - 60, T_HALL),
      ],
    ),
  ],
  open: [...street(), TOWN_STAIRS],
  arrival: padAt(TOWN_W, STREET_H, TOWN_PAD.x, TOWN_PAD.y),
}));

// The Home Office's three desks: two facing across a shared edge and a Standing Desk.
const OFFICE_DESKS = { pairX: 380, pairY: 250 };

const townUpstairs = houseFloor(
  TOWN_W,
  UP_H,
  () => ({
    rooms: [
      room(
        'Home Office',
        T_OFFICE,
        // Glass, so you see who is working before you knock.
        { side: 's', at: 930, sign: 1, variant: 'sliding' },
        [{ side: 'n', at: 920 }],
        [
          // A Diagram Board, the Plan Board and the Screen along the back wall, the Bookshelf on the side wall.
          hangSized('diagram-board', 'n', 130, T_OFFICE, 'small'),
          against('plan-board', 'n', 420, T_OFFICE),
          against('screen', 'n', 720, T_OFFICE),
          against('bookshelf', 'w', 300, T_OFFICE),
          // A Focus Light and a Desk Lamp on every desk.
          ...deskPair(OFFICE_DESKS.pairX, OFFICE_DESKS.pairY),
          ...[OFFICE_DESKS.pairY, OFFICE_DESKS.pairY + 112].flatMap((y) => [
            focusOn(OFFICE_DESKS.pairX, y),
            deskLampOn(OFFICE_DESKS.pairX, y),
          ]),
          standAt('standing-desk', 750, 330, 's'),
          { kind: 'focus-light', x: 770, y: 300 },
          { kind: 'desk-lamp', x: 718, y: 300 },
          against('plant', 'w', 560, T_OFFICE),
        ],
        true,
      ),
      bathroom('Bathroom', T_BATH, { side: 's', at: 200, sign: 1 }, [{ side: 'e', at: 300 }]),
      room(
        'Music Room',
        T_LOW_LEFT,
        { side: 'e', at: 380, sign: 1 },
        [{ side: 'w', at: 250 }],
        [
          against('jukebox', 'n', 90, T_LOW_LEFT),
          against('bookshelf', 'n', 220, T_LOW_LEFT),
          against('plant', 'n', 400, T_LOW_LEFT),
          // A Small Screen with the Karaoke Mic before it (gathering-pieces.md "Karaoke Mic").
          against('screen', 'n', 600, T_LOW_LEFT, { variant: 'small' }),
          standAt('karaoke-mic', 600, 210),
          // A sofa against the front wall facing the Jukebox across its rug, a Floor Lamp at its end, a Reading Nook
          // by the right wall.
          ...sofaOnRug('s', 300, T_LOW_LEFT),
          floorLamp(450, 440),
          { kind: 'rug', x: 560, y: 110, w: 120, h: 200 },
          against('reading-nook', 'e', 210, T_LOW_LEFT),
        ],
      ),
      room(
        'Bedroom',
        T_BED,
        { side: 'n', at: 1000, sign: 1 },
        [
          { side: 'w', at: 260 },
          { side: 's', at: 700 },
        ],
        [
          // The Double Bed on the back wall, a Floor Lamp either side of its head (bed.md).
          bedOn('n', 700, T_BED, 'double'),
          floorLamp(590, 90),
          floorLamp(810, 90),
          { kind: 'rug', x: 570, y: 260, variant: 'persian' },
          // A reading corner: a sofa on the side wall with its lamp, and a Bookshelf.
          ...sofaOnRug('w', 360, T_BED, { variant: 'kilim', w: 150, h: 240 }),
          floorLamp(60, 210),
          against('bookshelf', 's', 860, T_BED),
          against('plant', 's', 1160, T_BED),
        ],
      ),
    ],
    // The landing is open between the Music Room and the house's right wall, the Bedroom's door off its foot.
    open: [
      TOWN_STAIRS,
      landingPad(TOWN_PAD.x, TOWN_PAD.y),
      standAt('plant', TOWN_W - 140, UP_H - 140),
      floorLamp(TOWN_W - 140, T_HALL.y + 60),
    ],
  }),
  ANCHOR,
);

// The roof's railing: a fence round its edge (the Stairs come up inside it).
const railing = (w: number, h: number): OfficePiece[] => [
  run('garden-fence', 0, 0, w, FENCE),
  run('garden-fence', 0, FENCE, FENCE, h - 2 * FENCE),
  run('garden-fence', w - FENCE, FENCE, FENCE, h - 2 * FENCE),
  run('garden-fence', 0, h - FENCE, w, FENCE),
];

const townRoof = houseFloor(
  TOWN_W,
  HOUSE_H,
  () => ({
    rooms: [],
    open: [
      // The roof garden: a lawn with a picnic table beside an umbrella, Festoon Lights behind it, a hammock and a cherry.
      { kind: 'grass', x: 100, y: 100, w: 800, h: 600 },
      ...railing(TOWN_W, HOUSE_H),
      standAt('festoon-lights', 300, 150),
      standAt('picnic-table', 300, 290),
      standAt('garden-umbrella', 470, 240),
      tree(760, 220, 'cherry'),
      standAt('hammock', 640, 560),
      standAt('outdoor-plant', 180, 600),
      // The fire pit, a bench either side of it facing in.
      standAt('bench', 1300, 260, 'n'),
      standAt('campfire', 1300, 380),
      standAt('bench', 1300, 500, 's'),
      tree(1560, 220, 'cherry'),
      // A Chess Table by the fire, and the vegetable patch: two Team Gardens (gathering-pieces.md).
      standAt('chess-table', 1000, 380),
      standAt('garden-bed', 1100, 700),
      standAt('garden-bed', 1100, 820),
      // A plunge pool by the Stairs, planters along the rail.
      { kind: 'swimming-pool', x: 250, y: 860, w: 400, h: 250 },
      standAt('outdoor-plant', 120, HOUSE_H - 100),
      standAt('outdoor-plant', 800, HOUSE_H - 100),
      standAt('outdoor-plant', TOWN_W - 100, 700),
      TOWN_STAIRS,
      // A Lantern by the Stairs (outdoor-lights.md).
      lantern(TOWN_STAIRS.x - 50, TOWN_STAIRS.y + 20),
      landingPad(TOWN_PAD.x, TOWN_PAD.y),
    ],
  }),
  ANCHOR,
);

export {
  townDownstairs as buildCityTownhouse,
  townRoof as buildTownhouseRoof,
  townUpstairs as buildTownhouseUpstairs,
};
