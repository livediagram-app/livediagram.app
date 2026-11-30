// The Onboarding Centre (docs/specs/012-collaboration/new-space-templates.md "Onboarding Centre"): a new hire's first
// day as a walk. They arrive in the Welcome Lobby, the long hall in the middle, and follow a trail of Signposts past
// four numbered stations (1 to 3 along the top, 4 at the bottom right), each a room with a Notice Board of pinned
// notes, to the Buddy Lounge and out into the garden to plant something in the Team Garden. Carpet tiles underfoot.
//
// Drawn at its final size for the 3D view (virtual-office-template.md "Laid out for the 3D view"): rooms side by side
// share a wall, wall pieces stand flush on a wall facing in, seats face what they are for, a lamp in every room
// someone sits in and the garden lit along its walks (immersive-templates.md "Light indoors", "Light outdoors").
//
// Pure: it takes a centre (cx, cy) and returns a fresh Element[], floors first.

import type { Element } from '@livehuddle/document';
import type { OfficePiece } from './template-office-parts';
import type { TemplateNote } from './template-notes';
import { campusPlan, run, type IndoorRoom } from './template-campus-parts';
import { against, besideX, belowY, sofaOnRug, standAt } from './template-3d-place';
import { hangSized, lineAlong, lineDown, padAt, postersOn, treeOf } from './template-place-parts';
import { tableWithChairs, withExtraDoors, withBackSigns } from './template-new-parts';

const TOP_H = 620;
const S1 = { x: 75, y: 75, w: 700, h: TOP_H };
const S2 = { x: besideX(S1), y: 75, w: 780, h: TOP_H };
const S3 = { x: besideX(S2), y: 75, w: 760, h: TOP_H };
const LOBBY = { x: 75, y: belowY(S1), w: S3.x + S3.w - 75, h: 520 };
const BUDDY = { x: 775, y: belowY(LOBBY), w: 760, h: 560 };
const S4 = { x: besideX(BUDDY), y: BUDDY.y, w: S3.x + S3.w - besideX(BUDDY), h: 560 };
// The garden below the bottom row, out of the Buddy Lounge.
const GARDEN_Y = BUDDY.y + BUDDY.h;
const W = S3.x + S3.w + 75;
const H = GARDEN_Y + 520;

// A garden walk two characters wide.
const PATH = 112;
// The Lobby's front door, onto the lawn at its bottom left, and the Buddy Lounge's garden door, site px along.
const LOBBY_DOOR = 350;
const FRONT_X = LOBBY.x + LOBBY_DOOR;
const BUDDY_DOOR = 380;
const GARDEN_DOOR_X = BUDDY.x + BUDDY_DOOR;
// The walk across the garden joining the two doors' paths.
const CROSS_Y = GARDEN_Y + 200;
const CROSS_END = 1900;

const MEET_NOTES: readonly TemplateNote[] = [
  {
    title: 'Who is who',
    text: 'The Photo Walls show everyone here now. Walk up to anyone to say hello: voices carry only as far as you would hear them in a room.',
    color: 'yellow',
  },
  {
    title: 'Your buddy',
    text: 'Your buddy shows you round this first week. Find them in the Buddy Lounge at the end of the trail, by the fish tank.',
    color: 'blue',
  },
];
const WORK_NOTES: readonly TemplateNote[] = [
  {
    title: 'How a week runs',
    text: 'Planning on Monday, stand-ups each morning, a demo on Friday. The Plan Board here shows the team’s board, live.',
    color: 'green',
  },
  {
    title: 'Where decisions live',
    text: 'Written down, never only said: in the board’s cards and in the docs they link to. If it is not written, ask.',
    color: 'yellow',
  },
];
const TOOLS_NOTES: readonly TemplateNote[] = [
  {
    title: 'The tools',
    text: 'Chat, the docs, the board and this Space. Each desk here has a screen to share yours on while someone walks you through it.',
    color: 'blue',
  },
  {
    title: 'Getting access',
    text: 'Ask your manager for the accounts on your first morning. Anything missing by lunchtime, ask at station 4.',
    color: 'pink',
  },
];
const ASK_NOTES: readonly TemplateNote[] = [
  {
    title: 'Who to ask',
    text: 'Your buddy first, your manager next, the People team for anything about pay, leave or your contract.',
    color: 'green',
  },
  {
    title: 'First-week questions',
    text: 'There are no silly ones. Drop one in the Suggestion Box if you would rather not ask aloud: it is read every Friday.',
    color: 'yellow',
  },
];

const rooms = (): IndoorRoom[] => [
  {
    name: 'Welcome Lobby',
    ...LOBBY,
    indoor: true,
    door: { side: 's', at: LOBBY_DOOR, sign: 1 },
    windows: [{ side: 'w', at: 200 }],
    pieces: [
      // The Reception Desk (its Welcome and its bell), Balloons either side, the whole company on the Photo Wall.
      standAt('reception-desk', 200, 190, 'n'),
      standAt('balloons', 60, 210),
      standAt('balloons', 350, 210),
      against('photo-wall', 'w', 300, LOBBY),
      against('coat-rack', 'w', 450, LOBBY),
      standAt('directory', 540, 420),
      // A sofa on a Persian Rug to wait on, a Floor Lamp at its end.
      // A hair off the back wall, which is the station's front wall: its band reaches a pixel further in.
      ...sofaOnRug('n', 560, LOBBY, { variant: 'persian' }).map((p) => ({ ...p, y: p.y + 3 })),
      against('floor-lamp', 'n', 780, LOBBY),
      // The trail: Runner Rugs down the hall and a Signpost at every turn, each naming the stations nearest it.
      { kind: 'rug', x: 1100, y: 250, variant: 'runner' },
      { kind: 'rug', x: 1480, y: 250, variant: 'runner' },
      standAt('signpost', 900, 330),
      standAt('signpost', 1440, 230),
      standAt('signpost', 1990, 330),
      ...postersOn('n', [1200, 1300, 1520, 1620], LOBBY, 'portrait'),
      against('floor-lamp', 'e', 160, LOBBY),
      against('plant', 'e', 420, LOBBY),
      against('plant', 's', 1300, LOBBY),
    ],
  },
  {
    name: '1. Meet the Team',
    ...S1,
    indoor: true,
    door: { side: 's', at: 350, sign: 1 },
    pieces: [
      against('photo-wall', 'n', 170, S1),
      against('photo-wall', 'n', 530, S1),
      // A sofa and two chairs on a rug, a Floor Lamp at the sofa's end.
      { kind: 'rug', x: 80, y: 190, w: 260, h: 220 },
      against('sofa', 'w', 300, S1),
      standAt('chair', 330, 240, 'e'),
      standAt('chair', 330, 360, 'e'),
      against('floor-lamp', 'w', 120, S1),
      against('notice-board', 'e', 280, S1, { notes: MEET_NOTES }),
      against('plant', 'e', 110, S1),
    ],
  },
  {
    name: '2. How We Work',
    ...S2,
    indoor: true,
    door: { side: 's', at: 350, sign: 1 },
    windows: [{ side: 'n', at: 560 }],
    pieces: [
      against('plan-board', 'n', 300, S2),
      hangSized('diagram-board', 'e', 250, S2, 'small'),
      ...tableWithChairs(274, 300, { lamp: true, bottom: false, ends: true }),
      against('notice-board', 'w', 540, S2, { notes: WORK_NOTES }),
      against('plant', 'n', 640, S2),
    ],
  },
  {
    name: '3. Your Tools',
    ...S3,
    indoor: true,
    door: { side: 's', at: 380, sign: 1 },
    pieces: [
      // Four desks against the back wall, each with a Monitor on the wall before it and a Desk Lamp.
      ...[60, 230, 440, 610].flatMap((x) => [
        { kind: 'desk' as const, x, y: 72, facing: 's' as const },
        { kind: 'desk-lamp' as const, x: x + 8, y: 80 },
        hangSized('screen', 'n', x + 60, S3, 'monitor'),
      ]),
      against('notice-board', 'w', 330, S3, { notes: TOOLS_NOTES }),
      against('bookshelf', 'e', 360, S3),
      against('plant', 'e', 480, S3),
    ],
  },
  {
    name: '4. Ask Anything',
    ...S4,
    indoor: true,
    door: { side: 'n', at: 345, sign: 1 },
    windows: [{ side: 'e', at: 300 }],
    pieces: [
      ...tableWithChairs(229, 240, { ends: true }),
      against('suggestion-box', 'w', 300, S4),
      against('floor-lamp', 'w', 140, S4),
      against('world-clock', 'e', 420, S4),
      against('notice-board', 'e', 160, S4, { notes: ASK_NOTES }),
      against('plant', 'w', 460, S4),
    ],
  },
  {
    name: 'Buddy Lounge',
    ...BUDDY,
    indoor: true,
    // Its garden door; its door from the Lobby is the second (withExtraDoors).
    door: { side: 's', at: BUDDY_DOOR, sign: 1 },
    pieces: [
      // Two sofas facing each other across a Kilim Rug, a Chess Table, the Coffee Machine and the Fish Tank.
      { kind: 'rug', x: 200, y: 200, w: 360, h: 200, variant: 'kilim' },
      standAt('sofa', 190, 300, 'w'),
      standAt('sofa', 570, 300, 'e'),
      standAt('chess-table', 380, 440),
      against('coffee-machine', 'n', 620, BUDDY),
      against('fish-tank', 'n', 170, BUDDY),
      against('floor-lamp', 'w', 450, BUDDY),
      against('plant', 'e', 150, BUDDY),
    ],
  },
];

// The garden: the lawn, the walks from the two doors joined by one across, the Team Garden and the trees, lit by
// Lanterns at the doors and Bollard Lights down the walks (outdoor-lights.md).
const garden = (): OfficePiece[] => [
  { kind: 'grass', x: 0, y: BUDDY.y, w: W, h: H - BUDDY.y },
  run(
    'garden-path',
    FRONT_X - PATH / 2,
    LOBBY.y + LOBBY.h,
    PATH,
    CROSS_Y + PATH - LOBBY.y - LOBBY.h,
  ),
  run('garden-path', GARDEN_DOOR_X - PATH / 2, GARDEN_Y, PATH, CROSS_Y - GARDEN_Y),
  run('garden-path', FRONT_X + PATH / 2, CROSS_Y, CROSS_END - FRONT_X - PATH / 2, PATH),
  standAt('lantern', FRONT_X - 80, LOBBY.y + LOBBY.h + 40),
  standAt('lantern', FRONT_X + 80, LOBBY.y + LOBBY.h + 40),
  standAt('lantern', GARDEN_DOOR_X - 80, GARDEN_Y + 40),
  standAt('lantern', GARDEN_DOOR_X + 80, GARDEN_Y + 40),
  ...lineDown('bollard-light', FRONT_X - PATH / 2 - 24, [1320, 1560, 1800]),
  ...lineDown('bollard-light', FRONT_X + PATH / 2 + 24, [1320, 1560, 1760]),
  ...lineAlong('bollard-light', [700, 960, 1400, 1700], CROSS_Y - 14),
  ...lineAlong('bollard-light', [700, 960, 1400, 1700], CROSS_Y + PATH + 44),
  // The Team Garden: plant yours (gathering-pieces.md "Team Garden"), a Bench across the walk from it.
  standAt('garden-bed', 1560, CROSS_Y - 60),
  standAt('bench', 1560, CROSS_Y + PATH + 110, 's'),
  treeOf('cherry', 2000, CROSS_Y - 40),
  treeOf('cherry', 250, CROSS_Y - 160),
  treeOf('birch', 2150, CROSS_Y + 200),
  standAt('outdoor-plant', 1300, CROSS_Y + PATH + 100),
];

export function buildOnboardingCentre(cx: number, cy: number): Element[] {
  const plan = campusPlan(cx, cy, {
    width: W,
    height: H,
    rooms: withBackSigns(rooms(), {}),
    signs: false,
    open: garden(),
    // In the Welcome Lobby before the Reception Desk, the first Signpost in view.
    arrival: padAt(W, H, LOBBY.x + 420, LOBBY.y + 350),
  });
  return withExtraDoors(plan, [{ room: 'Buddy Lounge', side: 'n', at: BUDDY_DOOR }]);
}
