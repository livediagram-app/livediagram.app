// The Celebration Hall (docs/specs/012-collaboration/new-space-templates.md "Celebration Hall"): the holiday party, a
// birthday, a launch party, a farewell, the one Space a whole team walks into at once. Parquet underfoot.
//
// - Party Hall, the big room top left: a dance floor of Striped Rugs, the DJ Stage with the Jukebox on it, eight
//   Balloons round the room, the Karaoke Mic before a Large Screen on the back wall, Festoon Lights strung along the
//   front, the Directory by the garden doors.
// - The Buffet Room and the Games Corner down the right, the Photo Booth and the Gift Room along the bottom left.
// - The Garden, out of the Party Hall and the Games Corner: a Campfire with Benches round it, Garden Torches, a cherry
//   and a maple, and a Lamppost by each door.
//
// Drawn at its final size for the 3D view (virtual-office-template.md "Laid out for the 3D view").
//
// Pure: it takes a centre (cx, cy) and returns a fresh Element[], floors first.

import type { Element } from '@livehuddle/document';
import type { OfficePiece } from './template-office-parts';
import type { TemplateNote } from './template-notes';
import { campusPlan, run, type IndoorRoom } from './template-campus-parts';
import { against, besideX, belowY, sofaOnRug, standAt } from './template-3d-place';
import { hangSized, padAt, postersOn, treeOf } from './template-place-parts';
import { withExtraDoors, withBackSigns } from './template-new-parts';

const PARTY = { x: 75, y: 75, w: 1500, h: 1200 };
const BUFFET = { x: besideX(PARTY), y: 75, w: 860, h: 700 };
const GAMES = { x: BUFFET.x, y: belowY(BUFFET), w: 860, h: PARTY.y + PARTY.h - belowY(BUFFET) };
const PHOTO = { x: 75, y: belowY(PARTY), w: 560, h: 460 };
const GIFT = { x: besideX(PHOTO), y: PHOTO.y, w: 520, h: 460 };
const W = BUFFET.x + BUFFET.w + 75;
const H = PARTY.y + PARTY.h + 620;

const PATH = 112;
// The Party Hall's garden doors and the Games Corner's, site px along; the walk joining them across the garden.
const PARTY_DOOR = 1250;
const PARTY_DOOR_X = PARTY.x + PARTY_DOOR;
const GAMES_DOOR = 380;
const GAMES_DOOR_X = GAMES.x + GAMES_DOOR;
const GARDEN_Y = PARTY.y + PARTY.h;
const CROSS_Y = GARDEN_Y + 220;
const FIRE = { x: 1640, y: CROSS_Y + PATH + 150 };

// The Buffet's counter, against its back wall.
const COUNTER = against('kitchen-counter', 'n', 300, BUFFET);

const WISHES: readonly TemplateNote[] = [
  {
    title: 'Write a wish',
    text: 'Pin a note here for whoever we are celebrating: a memory, a thank-you, a wish for what comes next.',
    color: 'pink',
  },
  {
    title: 'Sign the card',
    text: 'The Suggestion Box by the wall is tonight’s card box: drop your message in and it is read out at the end of the night.',
    color: 'yellow',
  },
];

const rooms = (): IndoorRoom[] => [
  {
    name: 'Party Hall',
    ...PARTY,
    indoor: true,
    // The garden doors, a Double Door (immersive-templates.md "Trees, rugs and doors").
    door: { side: 's', at: PARTY_DOOR, sign: -1, variant: 'double' },
    windows: [
      { side: 'w', at: 400 },
      { side: 'w', at: 800 },
    ],
    pieces: [
      // The DJ Stage against the back wall, the Jukebox on it.
      { kind: 'stage', x: 240, y: 48, w: 420, h: 150 },
      against('jukebox', 'n', 450, PARTY),
      // The Karaoke Mic before the Large Screen on the back wall, which carries the words (gathering-pieces.md
      // "Karaoke Mic").
      hangSized('screen', 'n', 1060, PARTY, 'large'),
      standAt('karaoke-mic', 1060, 470),
      // The dance floor: four Striped Rugs.
      { kind: 'rug', x: 400, y: 420, variant: 'striped' },
      { kind: 'rug', x: 620, y: 420, variant: 'striped' },
      { kind: 'rug', x: 400, y: 570, variant: 'striped' },
      { kind: 'rug', x: 620, y: 570, variant: 'striped' },
      // Eight Balloons round the room.
      standAt('balloons', 60, 220),
      standAt('balloons', 60, 1000),
      standAt('balloons', 690, 240),
      standAt('balloons', 1440, 220),
      standAt('balloons', 1440, 620),
      standAt('balloons', 1300, 1120),
      standAt('balloons', 360, 820),
      standAt('balloons', 900, 820),
      // Festoon Lights strung along the front of the hall, and a Floor Lamp in each back corner.
      standAt('festoon-lights', 300, 1080),
      standAt('festoon-lights', 700, 1080),
      against('floor-lamp', 'w', 120, PARTY),
      against('floor-lamp', 'e', 120, PARTY),
      standAt('directory', 1060, 1080),
      against('plant', 'e', 1100, PARTY),
      against('plant', 'w', 600, PARTY),
    ],
  },
  {
    name: 'Buffet Room',
    ...BUFFET,
    indoor: true,
    door: { side: 'w', at: 300, sign: 1 },
    pieces: [
      // The Kitchen Counter with its Microwave, the Drinks Fridge and the Coffee Machine along the back wall.
      COUNTER,
      // On the worktop: its model's back a hair off the wall's face, as the counter's is.
      standAt('microwave', 300, 58, 'n'),
      against('fridge', 'n', 180, BUFFET),
      against('drinks-fridge', 'n', 480, BUFFET),
      against('coffee-machine', 'n', 600, BUFFET),
      // Two Long Tables of food, a Table Lamp on each.
      { kind: 'meeting-table', x: 150, y: 240, variant: 'long' },
      { kind: 'table-lamp', x: 640, y: 270 },
      { kind: 'meeting-table', x: 150, y: 470, variant: 'long' },
      { kind: 'table-lamp', x: 640, y: 500 },
      against('plant', 'e', 150, BUFFET),
    ],
  },
  {
    name: 'Games Corner',
    ...GAMES,
    indoor: true,
    door: { side: 'w', at: 250, sign: 1 },
    pieces: [
      standAt('chess-table', 250, 340),
      standAt('foosball-table', 580, 300),
      against('arcade-machine', 'e', 150, GAMES),
      against('arcade-machine', 'e', 330, GAMES),
      ...postersOn('n', [380, 480], GAMES, 'portrait'),
      against('floor-lamp', 'n', 80, GAMES),
      against('plant', 'e', 450, GAMES),
    ],
  },
  {
    name: 'Photo Booth',
    ...PHOTO,
    indoor: true,
    door: { side: 'n', at: 280, sign: 1 },
    pieces: [
      // Three Team Photo Walls for the party's photos, a sofa to pose on, a Floor Lamp either side.
      against('photo-wall', 'n', 110, PHOTO),
      against('photo-wall', 'e', 220, PHOTO),
      against('photo-wall', 'w', 260, PHOTO),
      ...sofaOnRug('s', 330, PHOTO),
      against('floor-lamp', 's', 200, PHOTO),
      against('floor-lamp', 's', 460, PHOTO),
    ],
  },
  {
    name: 'Gift Room',
    ...GIFT,
    indoor: true,
    door: { side: 'n', at: 260, sign: 1 },
    pieces: [
      // The Suggestion Box as the card box, the Notice Board of wishes.
      against('suggestion-box', 'e', 260, GIFT),
      against('notice-board', 'w', 260, GIFT, { notes: WISHES }),
      against('floor-lamp', 's', 120, GIFT),
      standAt('balloons', 400, 380),
      against('plant', 's', 260, GIFT),
    ],
  },
];

// The garden: the lawn, a walk from each door joined by one across, the Campfire circle below it.
const garden = (): OfficePiece[] => [
  { kind: 'grass', x: 0, y: PHOTO.y, w: W, h: H - PHOTO.y },
  run('garden-path', PARTY_DOOR_X - PATH / 2, GARDEN_Y, PATH, CROSS_Y + PATH - GARDEN_Y),
  run('garden-path', GAMES_DOOR_X - PATH / 2, GARDEN_Y, PATH, CROSS_Y - GARDEN_Y),
  run(
    'garden-path',
    PARTY_DOOR_X + PATH / 2,
    CROSS_Y,
    GAMES_DOOR_X + PATH / 2 - PARTY_DOOR_X - PATH / 2,
    PATH,
  ),
  // A Lamppost by each door (outdoor-lights.md).
  standAt('lamppost', PARTY_DOOR_X - 120, GARDEN_Y + 100),
  standAt('lamppost', GAMES_DOOR_X + 120, GARDEN_Y + 100),
  // The Campfire with Benches round it and Garden Torches round the circle.
  standAt('campfire', FIRE.x, FIRE.y),
  standAt('bench', FIRE.x - 130, FIRE.y, 'w'),
  standAt('bench', FIRE.x + 130, FIRE.y, 'e'),
  standAt('bench', FIRE.x, FIRE.y + 110, 's'),
  standAt('garden-torch', FIRE.x - 220, FIRE.y - 30),
  standAt('garden-torch', FIRE.x + 220, FIRE.y - 30),
  standAt('garden-torch', FIRE.x - 200, FIRE.y + 120),
  standAt('garden-torch', FIRE.x + 200, FIRE.y + 120),
  treeOf('cherry', 2280, CROSS_Y + 260),
  treeOf('maple', 1180, H - 110),
  standAt('outdoor-plant', 2250, GARDEN_Y + 80),
];

export function buildCelebrationHall(cx: number, cy: number): Element[] {
  const plan = campusPlan(cx, cy, {
    width: W,
    height: H,
    rooms: withBackSigns(rooms(), {}),
    signs: false,
    open: garden(),
    // On the edge of the dance floor, the DJ Stage ahead.
    arrival: padAt(W, H, PARTY.x + 720, PARTY.y + 830),
  });
  return withExtraDoors(plan, [{ room: 'Games Corner', side: 's', at: GAMES_DOOR }]);
}
