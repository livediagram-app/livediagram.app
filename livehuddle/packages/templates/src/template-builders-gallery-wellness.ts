// Two Spaces unlike the rest of the set (docs/specs/012-collaboration/virtual-office-template.md "Art Gallery and
// Wellness Studio", the owner 2026-11-18: "add any missing templates that would be valuable"): an Art Gallery for a
// show, a launch or a portfolio review, and a Wellness Studio for a team's yoga, meditation and quiet time. Each is a
// building of closed rooms off a foyer or lobby, a room of its own sharing their walls (`campusPlan` with indoor
// rooms): every room has a Door and a Room Sign inside it, and a Directory stands by the entrance. Drawn at their
// final size for the 3D view (virtual-office-template.md "Laid out for the 3D view").
//
// Each builder is pure apart from the Notice Board's pin time (template-notes.ts): it takes a centre (cx, cy) and
// returns a fresh Element[], floors first.

import type { Element } from '@livehuddle/document';
import { campusPlan, type IndoorRoom } from './template-campus-parts';
import type { TemplateNote } from './template-notes';
import type { OfficePiece } from './template-office-parts';
import { against, besideX, belowY, standAt, withSigns, BAR_STOOL_Y } from './template-3d-place';
import { floorLamp } from './template-events-parts';
import { padAt, postersOn } from './template-place-parts';

// A row of chairs facing up the room, models centred on `y`.
const chairRow = (xs: readonly number[], y: number): OfficePiece[] =>
  xs.map((x) => standAt('chair', x, y, 's'));

// Three Bean Bags side by side along the bottom of a round rug, its top left at (x, y), facing up across it.
const beanBags = (x: number, y: number): OfficePiece[] => [
  { kind: 'rug', x, y, variant: 'round' },
  ...[10, 80, 150].map((dx) => standAt('bean-bag', x + dx, y + 140, 's')),
];

// --- Art Gallery -------------------------------------------------------------------

const GALLERY_NOTES: readonly TemplateNote[] = [
  {
    title: 'Welcome to the show',
    text: 'Walk the Main Gallery and the Sculpture Hall. Every Photo Wall holds pictures: open one to see them large.',
    color: 'yellow',
  },
  {
    title: 'The artist talk',
    text: 'Find a seat in the Talk Room. The speaker presents from the Podium, and everyone in the room hears them.',
    color: 'blue',
  },
  {
    title: 'Hang your own',
    text: 'In Edit, open a Photo Wall’s menu to add your pictures, or drag a new one from the palette onto a wall.',
    color: 'green',
  },
];

const MAIN = { x: 75, y: 75, w: 1075, h: 800 };
const SCULPTURE = { x: besideX(MAIN), y: 75, w: 875, h: 800 };
// The Talk Room 160 px wider than before the immersive pass, for its twelve chairs and their aisle.
const TALK = { x: besideX(SCULPTURE), y: 75, w: 660, h: 800 };
const FOYER = { x: 75, y: belowY(MAIN), w: TALK.x + TALK.w - 75, h: 640 };
const GALLERY_W = FOYER.x + FOYER.w + 75;
// The Sculpture Garden off the Foyer's front Door (docs/specs/012-collaboration/immersive-templates-more.md "Art
// Gallery"): its lawn from the building's front to the site's foot, the walk down to a plaza round a Fountain.
const GARDEN_Y = FOYER.y + FOYER.h;
const GARDEN_H = 620;
const GALLERY_H = GARDEN_Y + GARDEN_H + 75;

const galleryRooms = (): IndoorRoom[] => [
  {
    // Photo Walls along the back wall with large Posters between them, benches to sit and look at them, pillars
    // framing the room, more Posters round its walls and a Floor Lamp in each corner.
    name: 'Main Gallery',
    ...MAIN,
    indoor: true,
    door: { side: 's', at: 537, sign: 1 },
    windows: [{ side: 'w', at: 400 }],
    pieces: [
      // A runner along the wall of pictures, the benches looking over it at them.
      { kind: 'rug', x: 150, y: 200, variant: 'runner', w: 775, h: 120 },
      against('photo-wall', 'n', 200, MAIN),
      against('photo-wall', 'n', 537, MAIN),
      against('photo-wall', 'n', 875, MAIN),
      ...postersOn('n', [368], MAIN, 'large-portrait'),
      ...postersOn('w', [230, 560], MAIN, 'large-landscape'),
      ...postersOn('e', [250, 400, 550], MAIN, 'large-landscape'),
      ...postersOn('s', [300, 775], MAIN, 'large-landscape'),
      standAt('bench', 330, 430, 's'),
      standAt('bench', 745, 430, 's'),
      standAt('pillar', 170, 330),
      standAt('pillar', 905, 330),
      floorLamp('n', 50, MAIN),
      floorLamp('n', MAIN.w - 50, MAIN),
      floorLamp('s', 140, MAIN),
      floorLamp('s', MAIN.w - 140, MAIN),
      against('plant', 's', 60, MAIN),
      against('plant', 's', 1015, MAIN),
    ],
  },
  {
    // Columns as plinths down the middle, a long runner to walk between them, Photo Walls and Posters on the walls.
    name: 'Sculpture Hall',
    ...SCULPTURE,
    indoor: true,
    door: { side: 's', at: 437, sign: 1 },
    windows: [{ side: 'n', at: 437 }],
    pieces: [
      against('photo-wall', 'n', 180, SCULPTURE),
      against('photo-wall', 'n', 695, SCULPTURE),
      ...postersOn('n', [328], SCULPTURE, 'large-portrait'),
      ...postersOn('w', [400], SCULPTURE, 'large-landscape'),
      ...postersOn('e', [250, 550], SCULPTURE, 'large-landscape'),
      { kind: 'rug', x: 377, y: 240, variant: 'runner', w: 120, h: 400 },
      standAt('column', 230, 320),
      standAt('column', 645, 320),
      standAt('column', 230, 560),
      standAt('column', 645, 560),
      // Benches by the front wall looking up the hall, a Floor Lamp beside each.
      against('bench', 's', 150, SCULPTURE),
      against('bench', 's', 725, SCULPTURE),
      floorLamp('s', 300, SCULPTURE),
      floorLamp('s', 575, SCULPTURE),
    ],
  },
  {
    // The artist talk: a Podium under a Screen, three rows of four seats facing it either side of an aisle.
    name: 'Talk Room',
    ...TALK,
    indoor: true,
    door: { side: 's', at: TALK.w / 2, sign: -1 },
    windows: [{ side: 'e', at: 400 }],
    pieces: [
      against('screen', 'n', TALK.w / 2, TALK),
      standAt('podium', TALK.w / 2, 190),
      ...[296, 500, 704].flatMap((y) => chairRow([150, 230, 430, 510], y)),
      floorLamp('n', 60, TALK),
      floorLamp('n', TALK.w - 60, TALK),
    ],
  },
  {
    // The foyer: the front desk, the visitors' board, a Fish Tank, and a café corner to talk the show over.
    name: 'Foyer',
    ...FOYER,
    indoor: true,
    door: { side: 's', at: FOYER.w / 2, sign: 1, variant: 'double' },
    pieces: [
      standAt('reception-desk', 350, 300),
      against('notice-board', 'w', 300, FOYER, { notes: GALLERY_NOTES }),
      floorLamp('w', 450, FOYER),
      against('fish-tank', 'n', 900, FOYER),
      ...postersOn('n', [1100, 1240], FOYER, 'large-portrait'),
      against('coat-rack', 's', 1000, FOYER),
      against('umbrella-stand', 's', 1070, FOYER),
      // The café: a bar along the right wall with its stools, coffee beside it, the drinks fridge on the front wall,
      // and Bean Bags to sit on by a Floor Lamp.
      against('bar', 'e', 300, FOYER),
      ...[204, 268, 332, 396].map((y) => standAt('bar-stool', FOYER.w - 146, y, 'w')),
      against('coffee-machine', 'e', 520, FOYER),
      against('drinks-fridge', 's', FOYER.w - 150, FOYER),
      ...beanBags(FOYER.w - 570, 300),
      standAt('floor-lamp', FOYER.w - 620, 400),
      standAt('directory', FOYER.w / 2 + 200, 540),
      against('plant', 'n', 60, FOYER),
      against('plant', 's', 60, FOYER),
    ],
  },
];

// The Sculpture Garden (site-relative): the walk from the Foyer's Door to a plaza round a Fountain, Benches facing
// it, columns as plinths, birches, a Signpost, Lampposts round the plaza and Bollard Lights along the walk, a Lantern
// either side of the Door (immersive-templates.md "Light outdoors").
const GATE_X = FOYER.x + FOYER.w / 2;
const WALK = 112;
const PLAZA_D = 320;
const PLAZA_Y = GARDEN_Y + 330;
const sculptureGarden = (): OfficePiece[] => [
  { kind: 'grass', x: 0, y: GARDEN_Y - 20, w: GALLERY_W, h: GARDEN_H + 95 },
  {
    kind: 'garden-path',
    x: GATE_X - WALK / 2,
    y: GARDEN_Y,
    w: WALK,
    h: PLAZA_Y - PLAZA_D / 2 - GARDEN_Y + 28,
  },
  {
    kind: 'garden-path',
    x: GATE_X - PLAZA_D / 2,
    y: PLAZA_Y - PLAZA_D / 2,
    w: PLAZA_D,
    h: PLAZA_D,
  },
  standAt('fountain', GATE_X, PLAZA_Y),
  standAt('bench', GATE_X - 280, PLAZA_Y, 'w'),
  standAt('bench', GATE_X + 280, PLAZA_Y, 'e'),
  standAt('bench', GATE_X, PLAZA_Y + 250, 's'),
  standAt('lamppost', GATE_X - 210, PLAZA_Y + 170),
  standAt('lamppost', GATE_X + 210, PLAZA_Y + 170),
  // Columns as plinths for the sculptures out on the lawn, either side of the plaza.
  ...[-560, 560].flatMap((dx) => [
    standAt('column', GATE_X + dx, PLAZA_Y - 90),
    standAt('column', GATE_X + dx, PLAZA_Y + 150),
  ]),
  ...[GARDEN_Y + 50, GARDEN_Y + 130].flatMap((y) => [
    standAt('bollard-light', GATE_X - WALK / 2 - 24, y),
    standAt('bollard-light', GATE_X + WALK / 2 + 24, y),
  ]),
  standAt('lantern', GATE_X - 130, GARDEN_Y + 40),
  standAt('lantern', GATE_X + 130, GARDEN_Y + 40),
  standAt('signpost', GATE_X + 180, GARDEN_Y + 110, 'n', { label: 'Sculpture Garden' }),
  { kind: 'tree', x: 300, y: GARDEN_Y + 120, variant: 'birch' },
  { kind: 'tree', x: GALLERY_W - 420, y: GARDEN_Y + 120, variant: 'birch' },
  { kind: 'tree', x: GATE_X - 700, y: GARDEN_Y + 360, variant: 'birch' },
  standAt('outdoor-plant', GATE_X - 330, GARDEN_Y + 60),
  standAt('outdoor-plant', GATE_X + 330, GARDEN_Y + 60),
];

export function buildArtGallery(cx: number, cy: number): Element[] {
  return campusPlan(cx, cy, {
    width: GALLERY_W,
    height: GALLERY_H,
    rooms: withSigns(galleryRooms()),
    // Each room's sign hangs inside it by its Door, as every Door opens onto the Foyer.
    signs: false,
    open: sculptureGarden(),
    arrival: padAt(GALLERY_W, GALLERY_H, FOYER.x + FOYER.w / 2 - 120, FOYER.y + 320),
  });
}

// --- Wellness Studio ---------------------------------------------------------------

const WELL_NOTES: readonly TemplateNote[] = [
  {
    title: 'Class times',
    text: 'Yoga at the top of every hour in the Yoga Studio. The teacher starts the Timer.',
    color: 'green',
  },
  {
    title: 'Quiet, please',
    text: 'The Meditation Room and the Nap Room are calls of their own: nobody outside hears you, and you hear nobody.',
    color: 'blue',
  },
  {
    title: 'Look after yourself',
    text: 'Water and juice at the bar, the treadmills in the Gym, and a Nap Pod sets you to Focusing while you rest.',
    color: 'yellow',
  },
];

// A yoga mat: a runner rug, laid lengthways.
const mat = (x: number, y: number): OfficePiece => ({
  kind: 'rug',
  x,
  y,
  variant: 'runner',
  w: 88,
  h: 200,
});

const YOGA = { x: 75, y: 75, w: 1125, h: 800 };
const MEDITATION = { x: besideX(YOGA), y: 75, w: 700, h: 800 };
const GYM = { x: besideX(MEDITATION), y: 75, w: 500, h: 800 };
const NAP = { x: 75, y: belowY(YOGA), w: 515, h: 600 };
const LOBBY = { x: besideX(NAP), y: NAP.y, w: GYM.x + GYM.w - besideX(NAP), h: 600 };
const WELL_W = LOBBY.x + LOBBY.w + 75;
// The garden terrace off the Lobby's front Door (docs/specs/012-collaboration/immersive-templates-more.md "Wellness
// Studio"), the site growing about 560 px for it.
const TERRACE_Y = LOBBY.y + LOBBY.h;
const TERRACE_H = 560;
const WELL_H = TERRACE_Y + TERRACE_H + 75;

const wellRooms = (): IndoorRoom[] => [
  {
    // Seven mats facing the teacher's, a Screen to follow, a Jukebox for calm music, and a Timer and a Stopwatch
    // for the class.
    name: 'Yoga Studio',
    ...YOGA,
    indoor: true,
    door: { side: 's', at: 680, sign: 1 },
    windows: [
      { side: 'w', at: 400 },
      { side: 'n', at: 250 },
    ],
    pieces: [
      against('screen', 'n', 562, YOGA),
      mat(518, 130),
      ...[230, 430, 650, 850].map((x) => mat(x, 360)),
      ...[330, 540, 750].map((x) => mat(x, 570)),
      { kind: 'timer', x: 880, y: 60 },
      standAt('stopwatch', 740, 200),
      against('jukebox', 'w', 640, YOGA),
      against('plant', 'n', 60, YOGA),
      against('plant', 'n', 1065, YOGA),
      against('plant', 's', 60, YOGA),
      against('plant', 's', 1065, YOGA),
      floorLamp('s', 140, YOGA),
      floorLamp('s', 985, YOGA),
    ],
  },
  {
    // A fountain to listen to, bean bags round it facing in, two zen beds, a Fish Tank, a Reading Nook and plants in
    // the corners.
    name: 'Meditation Room',
    ...MEDITATION,
    indoor: true,
    door: { side: 's', at: 350, sign: 1 },
    windows: [{ side: 'n', at: 350 }],
    pieces: [
      { kind: 'rug', x: 190, y: 260, variant: 'round', w: 320, h: 320 },
      standAt('fountain', 350, 420),
      standAt('bean-bag', 230, 330, 'w'),
      standAt('bean-bag', 470, 330, 'e'),
      standAt('bean-bag', 230, 510, 'w'),
      standAt('bean-bag', 470, 510, 'e'),
      // Two Team Gardens as zen beds under the window (docs/specs/009-elements/gathering-pieces.md).
      standAt('garden-bed', 170, 190),
      standAt('garden-bed', 530, 190),
      against('fish-tank', 's', 545, MEDITATION),
      against('reading-nook', 's', 190, MEDITATION),
      floorLamp('w', 620, MEDITATION),
      floorLamp('e', 600, MEDITATION),
      against('plant', 'n', 60, MEDITATION),
      against('plant', 'n', 640, MEDITATION),
      against('plant', 's', 60, MEDITATION),
      against('plant', 's', 640, MEDITATION),
    ],
  },
  {
    // Treadmills facing a Screen of workout videos, two Weight Benches, lockers on the side wall, water by the door.
    name: 'Gym',
    ...GYM,
    indoor: true,
    door: { side: 's', at: 250, sign: -1 },
    windows: [{ side: 'e', at: 400 }],
    pieces: [
      against('screen', 'n', 250, GYM),
      // Three treadmills side by side below it.
      ...[170, 250, 330].map((x) => standAt('treadmill', x, 190, 's')),
      // Two Weight Benches end on to the room, an aisle between them.
      standAt('weight-bench', 140, 440, 'e'),
      standAt('weight-bench', 360, 440, 'e'),
      against('world-clock', 'w', 300, GYM),
      ...postersOn('w', [430], GYM),
      ...postersOn('n', [420], GYM),
      against('vending-machine', 'e', 250, GYM),
      against('lockers', 'e', 640, GYM),
      against('water-cooler', 'w', 560, GYM),
      floorLamp('s', 440, GYM),
    ],
  },
  {
    // Two Nap Pods and a reading nook by a Floor Lamp, each a quiet place of its own.
    name: 'Nap Room',
    ...NAP,
    indoor: true,
    door: { side: 'e', at: 300, sign: 1 },
    windows: [{ side: 'w', at: 300 }],
    pieces: [
      standAt('nap-pod', 130, 140),
      standAt('nap-pod', 380, 140),
      { kind: 'rug', x: 120, y: 380, variant: 'kilim' },
      against('reading-nook', 's', 220, NAP),
      floorLamp('s', 360, NAP),
      against('plant', 's', 440, NAP),
    ],
  },
  {
    // The lobby: the front desk, the class board, a juice bar, a Fish Tank and a hammock by a Floor Lamp.
    name: 'Lobby',
    ...LOBBY,
    indoor: true,
    door: { side: 's', at: 900, sign: 1, variant: 'double' },
    pieces: [
      standAt('reception-desk', 400, 320),
      against('notice-board', 'w', 470, LOBBY, { notes: WELL_NOTES }),
      // Clear of the corner where the Yoga Studio's and the Meditation Room's walls meet the lobby's.
      against('bar', 'n', 460, LOBBY),
      ...[380, 440, 500, 560].map((x) => standAt('bar-stool', x, BAR_STOOL_Y, 's')),
      against('drinks-fridge', 'n', 780, LOBBY),
      against('fish-tank', 'n', 1250, LOBBY),
      against('water-cooler', 'e', 200, LOBBY),
      standAt('hammock', 1300, 420),
      standAt('floor-lamp', 1420, 420),
      standAt('directory', 760, 520),
      against('plant', 's', 60, LOBBY),
      against('plant', 's', LOBBY.w - 60, LOBBY),
    ],
  },
];

// The garden terrace (site-relative): a lawn, a walk from the Lobby's Door to a round plaza, a Pond with a willow by it
// and Lanterns round it, two cherries, two Hammocks, two Benches, two Team Gardens, and Bollard Lights along the walk.
const DOOR_X = LOBBY.x + 900;
const TERRACE_WALK = 112;
const TERRACE_D = 260;
const TERRACE_MID = TERRACE_Y + 300;
const POND = { x: DOOR_X - 560, y: TERRACE_Y + 130, w: 300, h: 180 };
const terrace = (): OfficePiece[] => [
  { kind: 'grass', x: 0, y: TERRACE_Y - 20, w: WELL_W, h: TERRACE_H + 95 },
  {
    kind: 'garden-path',
    x: DOOR_X - TERRACE_WALK / 2,
    y: TERRACE_Y,
    w: TERRACE_WALK,
    h: TERRACE_MID - TERRACE_D / 2 - TERRACE_Y + 28,
  },
  {
    kind: 'garden-path',
    x: DOOR_X - TERRACE_D / 2,
    y: TERRACE_MID - TERRACE_D / 2,
    w: TERRACE_D,
    h: TERRACE_D,
  },
  ...[TERRACE_Y + 50, TERRACE_Y + 120].flatMap((y) => [
    standAt('bollard-light', DOOR_X - TERRACE_WALK / 2 - 24, y),
    standAt('bollard-light', DOOR_X + TERRACE_WALK / 2 + 24, y),
  ]),
  { kind: 'pond', ...POND },
  standAt('lantern', POND.x - 30, POND.y + 20),
  standAt('lantern', POND.x + POND.w + 30, POND.y + 20),
  standAt('lantern', POND.x - 30, POND.y + POND.h - 20),
  standAt('lantern', POND.x + POND.w + 30, POND.y + POND.h - 20),
  { kind: 'tree', x: POND.x - 240, y: POND.y - 10, variant: 'willow' },
  // A Bench below the Pond looking over it, another by the plaza facing it.
  standAt('bench', POND.x + POND.w / 2, POND.y + POND.h + 90, 's'),
  standAt('bench', DOOR_X + 260, TERRACE_MID, 'e'),
  // Two Team Gardens to tend, two Hammocks under the cherries.
  standAt('garden-bed', DOOR_X + 520, TERRACE_Y + 130),
  standAt('garden-bed', DOOR_X + 520, TERRACE_Y + 430),
  standAt('hammock', DOOR_X + 820, TERRACE_Y + 200),
  standAt('hammock', DOOR_X + 820, TERRACE_Y + 400),
  { kind: 'tree', x: DOOR_X + 980, y: TERRACE_Y + 90, variant: 'cherry' },
  { kind: 'tree', x: 200, y: TERRACE_Y + 300, variant: 'cherry' },
];

export function buildWellnessStudio(cx: number, cy: number): Element[] {
  return campusPlan(cx, cy, {
    width: WELL_W,
    height: WELL_H,
    rooms: withSigns(wellRooms()),
    // Each room's sign hangs inside it by its Door, as every Door opens onto the Lobby.
    signs: false,
    open: terrace(),
    arrival: padAt(WELL_W, WELL_H, LOBBY.x + 900, LOBBY.y + 300),
  });
}
