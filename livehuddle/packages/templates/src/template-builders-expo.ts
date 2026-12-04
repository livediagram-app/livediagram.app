// The Expo Hall (docs/specs/012-collaboration/virtual-office-template.md "More Spaces"): a trade show on one floor (the
// tab's Concrete), the Expo Floor, a room of its own. Along the top, a Food Court, a Speaker Lounge and a Meeting Room,
// each closed with a Door onto the floor, their front walls its back wall; in the middle of the floor, the keynote
// Stage and twelve chairs either side of a centre aisle; either side of it, sponsor booths, twelve Office Pods in rows
// of three, aisles of at least 160 px between the rows and the stage. The Avatar Pad waits in the aisle behind the
// seats, the Directory by the entrance. Built with campusPlan (template-campus-parts.ts), drawn at its final size for
// the 3D view (virtual-office-template.md "Laid out for the 3D view").
//
// Pure: it takes a centre (cx, cy) and returns a fresh Element[], floors first.

import type { Element } from '@livehuddle/document';
import type { OfficePiece } from './template-office-parts';
import type { TemplateNote } from './template-notes';
import { campusPlan, type IndoorRoom } from './template-campus-parts';
import {
  against,
  besideX,
  belowY,
  standAt,
  withSigns,
  sofaOnRug,
  BAR_STOOL_Y,
} from './template-3d-place';
import { floorLamp, lampOnTable } from './template-events-parts';
import { hangSized, postersOn } from './template-place-parts';

const FOOD = { x: 75, y: 75, w: 875, h: 675 };
const LOUNGE = { x: besideX(FOOD), y: 75, w: 500, h: 675 };
const MEETING = { x: besideX(LOUNGE), y: 75, w: 575, h: 675 };
const FLOOR = { x: 75, y: belowY(FOOD), w: 2675, h: 1100 };
const W = FLOOR.x + FLOOR.w + 75;
// The forecourt outside the entrance (docs/specs/012-collaboration/immersive-templates-more.md "Expo Hall"): a
// pavement down from the Door to the street, the Food Trucks parked either side of it, the Road along the bottom and
// the Bus Stop across it.
const FRONT = FLOOR.y + FLOOR.h;
// An outdoor walk's width (immersive-templates.md "What stays": outdoor paths 112 px wide).
const PAVE_W = 112;
const ROAD_Y = FRONT + 380;
const ROAD_H = 136;
const H = ROAD_Y + ROAD_H + 120;
// The floor's middle, and the keynote stage's top on it.
const MID = FLOOR.w / 2;
const STAGE_Y = 250;
// The seats' rows (models' middles) and how far either side of the middle the centre aisle reaches.
const CHAIR_ROWS = [500, 710];
const AISLE_HALF = 80;
// The booths: two rows of three either side of the stage, an aisle between the rows.
const BOOTH_ROWS = [220, 560];
const LEFT_BOOTHS = [100, 290, 480];
const RIGHT_BOOTHS = LEFT_BOOTHS.map((x) => FLOOR.w - x - 176);

const chairsAt = (xs: readonly number[]): OfficePiece[] =>
  CHAIR_ROWS.flatMap((y) => xs.map((x) => standAt('chair', x, y, 's')));

const booths = (xs: readonly number[]): OfficePiece[] =>
  BOOTH_ROWS.flatMap((y) => xs.map((x) => ({ kind: 'office-pod' as const, x, y })));

const PROGRAMME: readonly TemplateNote[] = [
  {
    title: 'Today’s talks',
    text: 'Keynote on the stage at 10. Product demos at 11:30 and 2. Closing panel at 4.',
    color: 'yellow',
  },
  {
    title: 'Floor plan',
    text: 'Sponsor booths line both sides of the hall, the stage in the middle. The Food Court, the Speaker Lounge and the Meeting Room are along the top.',
    color: 'blue',
  },
  {
    title: 'Meet a sponsor',
    text: 'Walk into a booth to talk: each one is a call of its own. Book the Meeting Room for longer chats and knock on its sign.',
    color: 'green',
  },
  {
    title: 'Speakers',
    text: 'The Speaker Lounge is yours before your slot. Leave your coat in the cloakroom corner by the entrance.',
    color: 'purple',
  },
];

const rooms = (): IndoorRoom[] => [
  {
    name: 'Food Court',
    ...FOOD,
    indoor: true,
    door: { side: 's', at: 376, sign: 1 },
    pieces: [
      // Two counters along the back wall with coffee between them, their stools in front, and two tables.
      against('bar', 'n', 160, FOOD),
      against('coffee-machine', 'n', 360, FOOD),
      against('bar', 'n', 560, FOOD),
      ...[70, 130, 190, 250, 470, 530, 590, 650].map((x) =>
        standAt('bar-stool', x, BAR_STOOL_Y, 's'),
      ),
      // A Kitchen Counter past the second bar, a Vending Machine on the right wall.
      against('kitchen-counter', 'n', 780, FOOD),
      against('vending-machine', 'e', 250, FOOD),
      { kind: 'meeting-table', x: 80, y: 380 },
      { kind: 'meeting-table', x: 440, y: 380 },
      // A Table Lamp on each table and a Floor Lamp in the corner (immersive-templates.md "Light indoors").
      lampOnTable(80, 380),
      lampOnTable(440, 380),
      floorLamp('w', 600, FOOD),
    ],
  },
  {
    name: 'Speaker Lounge',
    ...LOUNGE,
    indoor: true,
    door: { side: 's', at: 250, sign: -1 },
    pieces: [
      against('water-cooler', 'n', 70, LOUNGE),
      against('coffee-machine', 'n', 160, LOUNGE),
      against('plant', 'n', 440, LOUNGE),
      // A sofa on the right wall over a Persian Rug, a Floor Lamp at each end, and a chair facing it.
      ...sofaOnRug('e', 380, LOUNGE, { w: 140, h: 200, variant: 'persian' }),
      floorLamp('e', 260, LOUNGE),
      floorLamp('e', 500, LOUNGE),
      standAt('chair', 230, 380, 'w'),
      // A Diagram Board on the left wall to run the talk through on, a Bookshelf to browse further up it.
      hangSized('diagram-board', 'w', 560, LOUNGE, 'small'),
      against('bookshelf', 'w', 180, LOUNGE),
    ],
  },
  {
    name: 'Meeting Room',
    ...MEETING,
    indoor: true,
    door: { side: 's', at: 287, sign: 1 },
    pieces: [
      against('screen', 'n', 287, MEETING),
      // A Diagram Board on the right wall below the table's end (docs/specs/009-elements/app-boards.md).
      hangSized('diagram-board', 'e', 500, MEETING, 'small'),
      { kind: 'meeting-table', x: 171, y: 220 },
      lampOnTable(171, 220),
      against('plant', 's', 520, MEETING),
    ],
  },
  {
    name: 'Expo Floor',
    ...FLOOR,
    indoor: true,
    door: { side: 's', at: MID, sign: 1, variant: 'double' },
    pieces: [
      // The keynote Stage, its curtains and the speaker's Podium on it.
      { kind: 'stage', x: MID - 240, y: STAGE_Y, w: 480, h: 150, stageCameras: true },
      { kind: 'stage-curtains', x: MID - 240, y: STAGE_Y - 36, w: 480 },
      { kind: 'podium', x: MID + 80, y: STAGE_Y + 30 },
      // Two Large Screens on the back wall behind the stage, clear of the rooms' Doors.
      hangSized('screen', 'n', 880, FLOOR, 'large'),
      hangSized('screen', 'n', 1380, FLOOR, 'large'),
      // Four Pillars between the booths and the seats.
      ...BOOTH_ROWS.flatMap((y) => [
        standAt('pillar', 790, y + 100),
        standAt('pillar', FLOOR.w - 790, y + 100),
      ]),
      ...chairsAt([MID - AISLE_HALF - 194, MID - AISLE_HALF - 116, MID - AISLE_HALF - 38]),
      ...chairsAt([MID + AISLE_HALF + 38, MID + AISLE_HALF + 116, MID + AISLE_HALF + 194]),
      ...booths(LEFT_BOOTHS),
      ...booths(RIGHT_BOOTHS),
      // Balloons at the four sponsor booths nearest the stage, and Signposts where the aisles meet.
      ...BOOTH_ROWS.flatMap((y) => [
        standAt('balloons', 700, y + 72),
        standAt('balloons', FLOOR.w - 700, y + 72),
      ]),
      standAt('signpost', 980, 462),
      standAt('signpost', FLOOR.w - 980, 462),
      standAt('signpost', MID - 300, 960),
      // Sponsor art on the outer walls: Posters down both side walls and one by the Food Court.
      ...postersOn('w', [150, 380, 620], FLOOR),
      ...postersOn('e', [150, 380, 620, 850], FLOOR),
      ...postersOn('n', [220], FLOOR, 'large-portrait'),
      // The programme, the Vending Machine and the Photo Wall on the back wall past the rooms.
      against('notice-board', 'n', 2100, FLOOR, { notes: PROGRAMME }),
      against('vending-machine', 'n', 2300, FLOOR),
      against('photo-wall', 'n', 2500, FLOOR),
      // The cloakroom corner by the entrance.
      against('lockers', 'w', 850, FLOOR),
      against('coat-rack', 's', 300, FLOOR),
      against('umbrella-stand', 's', 380, FLOOR),
      against('plant', 's', 60, FLOOR),
      against('plant', 's', FLOOR.w - 60, FLOOR),
      // A Floor Lamp in each back corner, so the hall is lit at its edges.
      floorLamp('s', 140, FLOOR),
      floorLamp('s', FLOOR.w - 140, FLOOR),
      standAt('directory', MID + 220, 980),
    ],
  },
];

// The entrance's middle along the site, and the forecourt's pieces (site-relative).
const GATE = FLOOR.x + MID;
const forecourt = (): OfficePiece[] => [
  // The pavement from the Door to the kerb, and the street.
  { kind: 'garden-path', x: GATE - PAVE_W / 2, y: FRONT, w: PAVE_W, h: ROAD_Y - FRONT },
  { kind: 'road', x: 0, y: ROAD_Y, w: W, h: ROAD_H },
  // A Food Truck either side of the pavement, its hatch onto the forecourt, picnic tables in front of each under
  // Festoon Lights strung behind them (immersive-templates.md "Light outdoors").
  { kind: 'food-truck', x: GATE - 620, y: FRONT + 70 },
  { kind: 'food-truck', x: GATE + 428, y: FRONT + 70 },
  { kind: 'picnic-table', x: GATE - 600, y: FRONT + 220 },
  { kind: 'picnic-table', x: GATE + 448, y: FRONT + 220 },
  standAt('festoon-lights', GATE - 900, FRONT + 150),
  standAt('festoon-lights', GATE + 900, FRONT + 150),
  // Trees in the forecourt's corners, two kinds.
  { kind: 'tree', x: 260, y: FRONT + 150, variant: 'maple' },
  { kind: 'tree', x: W - 380, y: FRONT + 150, variant: 'birch' },
  // Four Street Lamps along the kerb, two by the pavement and one at each end of the forecourt.
  ...[-1100, -300, 300, 1100].map((dx) => ({
    kind: 'street-lamp' as const,
    x: GATE + dx - 22,
    y: ROAD_Y - 180,
  })),
  // A Lantern either side of the Door.
  standAt('lantern', GATE - 170, FRONT + 40),
  standAt('lantern', GATE + 170, FRONT + 40),
  // Across the street, the Bus Stop the visitors' bus pulls in at.
  { kind: 'bus-stop', x: GATE + 900, y: ROAD_Y + ROAD_H + 10 },
];

export function buildExpoHall(cx: number, cy: number): Element[] {
  return campusPlan(cx, cy, {
    width: W,
    height: H,
    rooms: withSigns(rooms()),
    // Each room's sign hangs inside it by its Door, as every Door opens onto the Expo Floor.
    signs: false,
    open: forecourt(),
    // In the centre aisle behind the seats, facing the stage.
    arrival: { dx: FLOOR.x + MID - W / 2, dy: 96 + FLOOR.y + 870 - (96 + H + 120) / 2 },
  });
}
