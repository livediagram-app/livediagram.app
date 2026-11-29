// The Music Hall (docs/specs/012-collaboration/virtual-office-template.md "Venues"): a gig venue on one tab, closed rooms
// round a foyer that is a room of its own (campusPlan, IndoorRoom), every room sharing its walls with the next, drawn at
// its final size for the 3D view (virtual-office-template.md "Laid out for the 3D view").
//
// - Main Hall: a Stage with Stage Curtains between two Screens, a standing floor in front of the stage under
//   Festoon Lights where everyone arrives, and thirty theatre seats in three rows either side of a carpeted centre
//   aisle up from the door, gig Posters down both side walls and a Floor Lamp in each corner.
// - Green Room backstage, its door onto the hall by the stage; the Foyer Bar below it; the Cloakroom and the Foyer
//   along the front, with four Columns, the Merch Stand and the Directory.
//
// Pure: it takes a centre (cx, cy) and returns a fresh Element[], floors first.

import type { Element } from '@livehuddle/document';
import type { OfficePiece } from './template-office-parts';
import type { TemplateNote } from './template-notes';
import { campusPlan, type IndoorRoom } from './template-campus-parts';
import { hangSized, postersOn } from './template-place-parts';
import {
  against,
  besideX,
  belowY,
  standAt,
  withSigns,
  sofaOnRug,
  BAR_STOOL_Y,
} from './template-3d-place';

const HALL = { x: 75, y: 75, w: 1400, h: 1000 };
const GREEN = { x: besideX(HALL), y: 75, w: 650, h: 450 };
const BAR = { x: GREEN.x, y: belowY(GREEN), w: 650, h: HALL.y + HALL.h - belowY(GREEN) };
const CLOAK = { x: 75, y: belowY(HALL), w: 525, h: 560 };
const FOYER = { x: besideX(CLOAK), y: CLOAK.y, w: BAR.x + BAR.w - besideX(CLOAK), h: 560 };
const W = FOYER.x + FOYER.w + 75;
// The street along the front (immersive-templates-more.md "Music Hall"): the pavement outside the foyer's doors, where
// the Food Truck parks and the Bus Stop stands, then the Road.
const PAVEMENT = FOYER.y + FOYER.h;
const ROAD_Y = PAVEMENT + 200;
const ROAD_H = 136;
const H = ROAD_Y + ROAD_H + 40;
// The foyer's front doors, site px along: the street's pieces keep clear of the walk out of them.
const ENTRANCE = FOYER.x + 760;

// Five chairs a row either side of the centre aisle, three rows an aisle apart, facing the stage.
const seats = (xs: readonly number[], ys: readonly number[]): OfficePiece[] =>
  ys.flatMap((y) => xs.map((x) => standAt('chair', x, y, 's')));

const LINE_UP: readonly TemplateNote[] = [
  {
    title: 'Tonight’s line-up',
    text: 'Doors at 7. Support act on the Main Stage at 7:30, headliner at 8:30. Grab a drink at the Foyer Bar between sets.',
    color: 'pink',
  },
  {
    title: 'Front of the stage',
    text: 'The standing floor is in front of the stage, the seats behind it. Whoever plays from the Stage is heard by the whole hall.',
    color: 'yellow',
  },
  {
    title: 'Coats and bags',
    text: 'Leave them in the Cloakroom off the foyer. Performers, the Green Room is backstage: knock on its sign.',
    color: 'blue',
  },
];

const rooms = (): IndoorRoom[] => [
  {
    name: 'Main Hall',
    ...HALL,
    indoor: true,
    // A Double Door into the hall (immersive-templates.md "Trees, rugs and doors").
    door: { side: 's', at: 700, sign: 1, variant: 'double' },
    pieces: [
      { kind: 'stage', x: 460, y: 48, w: 480, h: 150, stageCameras: true },
      { kind: 'stage-curtains', x: 460, y: 12, w: 480 },
      // The Screens either side of the stage, for the close-ups.
      against('screen', 'n', 230, HALL),
      against('screen', 'n', 1170, HALL),
      // Festoon Lights strung over the standing floor.
      standAt('festoon-lights', 360, 330),
      standAt('festoon-lights', 1040, 330),
      // The carpeted aisle, and the theatre seats either side of it.
      { kind: 'rug', x: 640, y: 440, w: 120, h: 440, variant: 'runner' },
      ...seats([230, 310, 390, 470, 550], [490, 694, 898]),
      ...seats([850, 930, 1010, 1090, 1170], [490, 694, 898]),
      // Gig Posters down both side walls.
      ...postersOn('w', [420, 640], HALL, 'large-portrait'),
      ...postersOn('e', [440, 760], HALL, 'large-portrait'),
      // A Floor Lamp in each corner, lighting the hall at its edges (immersive-templates.md "Light indoors").
      against('floor-lamp', 'w', 240, HALL),
      against('floor-lamp', 'e', 180, HALL),
      against('floor-lamp', 'w', 900, HALL),
      against('floor-lamp', 'e', 900, HALL),
    ],
  },
  {
    name: 'Foyer Bar',
    ...BAR,
    indoor: true,
    door: { side: 's', at: 120, sign: 1 },
    pieces: [
      against('jukebox', 'w', 150, BAR),
      against('drinks-fridge', 'n', 140, BAR),
      against('drinks-cabinet', 'n', 240, BAR),
      against('bar', 'n', 400, BAR),
      ...[310, 370, 430, 490].map((x) => standAt('bar-stool', x, BAR_STOOL_Y, 's')),
      against('plant', 'n', 600, BAR),
      // A sofa on the right wall over its rug.
      ...sofaOnRug('e', 400, BAR, { w: 140, h: 200 }),
      against('floor-lamp', 'e', 530, BAR),
    ],
  },
  {
    name: 'Green Room',
    ...GREEN,
    indoor: true,
    // Backstage: its door onto the hall beside the stage.
    door: { side: 'w', at: 300, sign: 1 },
    pieces: [
      against('water-cooler', 'n', 70, GREEN),
      against('coffee-machine', 'n', 160, GREEN),
      against('drinks-fridge', 'n', 260, GREEN),
      against('plant', 'n', 590, GREEN),
      // A sofa on the right wall over its rug, a chair facing it.
      ...sofaOnRug('e', 280, GREEN, { w: 140, h: 200 }),
      standAt('chair', 330, 280, 'w'),
      // The warm-up: a Small Screen on the back wall with the Karaoke Mic before it (gathering-pieces.md "Karaoke
      // Mic"), a Bookshelf of set lists and a Floor Lamp at the sofa's end.
      hangSized('screen', 'n', 430, GREEN, 'small'),
      standAt('karaoke-mic', 430, 150),
      against('bookshelf', 's', 200, GREEN),
      against('floor-lamp', 'e', 400, GREEN),
    ],
  },
  {
    name: 'Cloakroom',
    ...CLOAK,
    indoor: true,
    door: { side: 'e', at: 280, sign: 1 },
    pieces: [
      // The coats on two racks and the bags in the Lockers behind the cloak counter, the Umbrella Stand by the wall.
      against('coat-rack', 'n', 80, CLOAK),
      against('coat-rack', 'n', 160, CLOAK),
      against('lockers', 'n', 330, CLOAK),
      against('umbrella-stand', 'w', 300, CLOAK),
      standAt('reception-desk', 240, 300),
      against('floor-lamp', 's', 60, CLOAK),
      ...postersOn('w', [430], CLOAK, 'large-portrait'),
      against('plant', 's', 460, CLOAK),
    ],
  },
  {
    name: 'Foyer',
    ...FOYER,
    indoor: true,
    // The entrance's Double Door, onto the street.
    door: { side: 's', at: 760, sign: 1, variant: 'double' },
    pieces: [
      standAt('column', 300, 180),
      standAt('column', 300, 400),
      standAt('column', 1250, 180),
      standAt('column', 1250, 400),
      // The Merch Stand: the line-up on the wall behind its counter.
      against('notice-board', 'n', 760, FOYER, { notes: LINE_UP }),
      standAt('reception-desk', 760, 260),
      standAt('directory', 560, 480),
      against('plant', 's', 60, FOYER),
      against('plant', 's', FOYER.w - 60, FOYER),
      // The gigs' Posters along the back wall, the Team Photo Wall of past nights, a Floor Lamp in each front corner.
      ...postersOn('n', [330, 450, 570, 1110, 1230], FOYER, 'large-portrait'),
      ...postersOn('e', [300], FOYER, 'large-portrait'),
      against('photo-wall', 'n', 1390, FOYER),
      against('floor-lamp', 's', 160, FOYER),
      against('floor-lamp', 's', FOYER.w - 160, FOYER),
    ],
  },
];

export function buildMusicHall(cx: number, cy: number): Element[] {
  return campusPlan(cx, cy, {
    width: W,
    height: H,
    rooms: withSigns(rooms()),
    // Each room's sign hangs inside it by its Door, as its Door opens onto another room.
    signs: false,
    open: [
      // The Road along the front, two Street Lamps on its pavement (immersive-templates.md "Light outdoors"), a Lantern
      // either side of the doors, and the Bus Stop and the Food Truck at the kerb either side of the walk out.
      { kind: 'road', x: 0, y: ROAD_Y, w: W, h: ROAD_H },
      { kind: 'street-lamp', x: ENTRANCE - 420, y: PAVEMENT + 4 },
      { kind: 'street-lamp', x: ENTRANCE + 380, y: PAVEMENT + 4 },
      { kind: 'lantern', x: ENTRANCE - 130, y: PAVEMENT + 6 },
      { kind: 'lantern', x: ENTRANCE + 98, y: PAVEMENT + 6 },
      { kind: 'bus-stop', x: ENTRANCE + 520, y: ROAD_Y - 104 },
      { kind: 'food-truck', x: ENTRANCE - 800, y: PAVEMENT + 16 },
    ],
    // On the standing floor in front of the stage.
    arrival: { dx: HALL.x + 700 - W / 2, dy: 96 + HALL.y + 380 - (96 + H + 120) / 2 },
  });
}
