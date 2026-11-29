// The Sprint Studio (docs/specs/012-collaboration/new-space-templates.md "Sprint Studio"): a product or engineering
// team's home, built round its rituals. The Team Floor is the open middle, a room of its own, with the Retro Room,
// the glass Planning Room and the Focus Pods along its back wall and the Kitchen and the Games Corner along its front,
// every room's Door opening onto it. Concrete underfoot.
//
// Drawn at its final size for the 3D view (virtual-office-template.md "Laid out for the 3D view"): rooms side by side
// share a wall, wall pieces stand flush on a wall facing in, seats face what they are for, a lamp in every room
// someone sits in (immersive-templates.md "Light indoors").
//
// Pure: it takes a centre (cx, cy) and returns a fresh Element[], floors first.

import type { Element } from '@livehuddle/document';
import type { OfficePiece } from './template-office-parts';
import type { TemplateNote } from './template-notes';
import { campusPlan, type IndoorRoom } from './template-campus-parts';
import { against, besideX, belowY, standAt } from './template-3d-place';
import { hangSized, padAt, postersOn } from './template-place-parts';
import { deskLit, tableWithChairs, withBackSigns } from './template-new-parts';

const TOP_H = 640;
const RETRO = { x: 75, y: 75, w: 720, h: TOP_H };
const PLAN = { x: besideX(RETRO), y: 75, w: 1000, h: TOP_H };
const PODS = { x: besideX(PLAN), y: 75, w: 640, h: TOP_H };
const TEAM = { x: 75, y: belowY(RETRO), w: PODS.x + PODS.w - 75, h: 800 };
const KITCHEN = { x: 75, y: belowY(TEAM), w: 780, h: 480 };
const GAMES = { x: besideX(KITCHEN), y: KITCHEN.y, w: 700, h: 480 };
const W = TEAM.x + TEAM.w + 75;
const H = KITCHEN.y + KITCHEN.h + 75;

// Each room's Door, px along its own wall: every room above and below opens onto the Team Floor.
const RETRO_DOOR = 600;
const PLAN_DOOR = 120;
const PODS_DOOR = 120;
const KITCHEN_DOOR = 660;
const GAMES_DOOR = 110;
// The front entrance, in the Team Floor's front wall beyond the Games Corner.
const ENTRANCE = GAMES.x + GAMES.w + 200 - TEAM.x;

// Two desk islands of four, each a pair of desks facing a pair across their screens: the far pair's sitters above
// them, the near pair's below.
const island = (x: number, y: number): OfficePiece[] => [
  ...deskLit(x, y, 'n'),
  ...deskLit(x + 120, y, 'n'),
  ...deskLit(x, y + 112, 's'),
  ...deskLit(x + 120, y + 112, 's'),
];

const STUDIO_NOTES: readonly TemplateNote[] = [
  {
    title: 'Stand-up at 9:30',
    text: 'Fifteen minutes on the round rug by the Plan Board: what you did, what is next, what is in the way. Start the Timer and keep it short.',
    color: 'yellow',
  },
  {
    title: 'The sprint board',
    text: 'The Plan Board on the Team Floor is our liveplanner board, live. Walk up to it to open a card; the Planning Room has the sprint dates.',
    color: 'blue',
  },
  {
    title: 'Retro on Fridays',
    text: 'Friday afternoon in the Retro Room: what went well, what to change. Anything you would rather not say aloud goes in the Suggestion Box.',
    color: 'green',
  },
];

const rooms = (): IndoorRoom[] => [
  {
    name: 'Team Floor',
    ...TEAM,
    indoor: true,
    // The front entrance's Double Door (immersive-templates.md "Trees, rugs and doors").
    door: { side: 's', at: ENTRANCE, sign: -1, variant: 'double' },
    windows: [
      { side: 'w', at: 300 },
      { side: 'w', at: 560 },
    ],
    pieces: [
      // Two islands of four desks, a Focus Light on each (team-pieces.md "Focus Light").
      ...island(330, 230),
      ...island(830, 230),
      // Two Standing Desks by the left wall, their sitters on the wall side.
      { kind: 'standing-desk', x: 60, y: 200, facing: 'e' },
      { kind: 'focus-light', x: 76, y: 210 },
      { kind: 'standing-desk', x: 60, y: 420, facing: 'e' },
      { kind: 'focus-light', x: 76, y: 430 },
      against('bookshelf', 'w', 640, TEAM),
      // The Stand-up Corner: a Round Rug to stand on before the Plan Board, the Timer for the fifteen minutes, the
      // Clock of the team's time zones and the dog's bed.
      against('plan-board', 'n', 1400, TEAM),
      { kind: 'rug', x: 1320, y: 280, variant: 'round' },
      { kind: 'timer', x: 1520, y: 300 },
      against('world-clock', 'e', 220, TEAM),
      standAt('pet-bed', 1620, 560),
      // The values on the back wall either side of the Notice Board, between the doors.
      against('notice-board', 'n', 1050, TEAM, { notes: STUDIO_NOTES }),
      ...postersOn('n', [380, 470, 1640, 1720], TEAM, 'portrait'),
      // Lit at its edges as well as at every desk, and plants by the walls.
      against('floor-lamp', 'w', 120, TEAM),
      against('floor-lamp', 'e', 640, TEAM),
      against('plant', 'e', 420, TEAM),
      against('plant', 's', 2200, TEAM),
      // The Directory by the entrance.
      standAt('directory', ENTRANCE - 170, 690),
    ],
  },
  {
    name: 'Retro Room',
    ...RETRO,
    indoor: true,
    door: { side: 's', at: RETRO_DOOR, sign: -1 },
    pieces: [
      // The Whiteboard on the back wall over the table, two Easel Whiteboards beside it.
      against('whiteboard', 'n', 260, RETRO),
      ...tableWithChairs(144, 240, { ends: true }),
      standAt('whiteboard-easel', 590, 220),
      standAt('whiteboard-easel', 590, 420),
      // The Suggestion Box for what nobody says aloud, a Floor Lamp in the corner.
      against('suggestion-box', 'e', 140, RETRO),
      against('floor-lamp', 'w', 80, RETRO),
      against('plant', 's', 60, RETRO),
    ],
  },
  {
    name: 'Planning Room',
    ...PLAN,
    indoor: true,
    glass: true,
    door: { side: 's', at: PLAN_DOOR, sign: 1, variant: 'sliding' },
    pieces: [
      // The Long Table, a Table Lamp on it, the Large Screen and the sprint's Calendar Wall over it, the Clock.
      ...tableWithChairs(220, 300, { long: true, across: 3, lamp: true }),
      hangSized('screen', 'n', 420, PLAN, 'large'),
      against('calendar-wall', 'n', 780, PLAN),
      against('world-clock', 'e', 200, PLAN),
      against('plant', 'e', 420, PLAN),
    ],
  },
  {
    name: 'Focus Pods',
    ...PODS,
    indoor: true,
    door: { side: 's', at: PODS_DOOR, sign: 1 },
    pieces: [
      // Three Office Pods, the quiet end, two along the back wall and one on the right, and a desk with a Desk Lamp.
      against('office-pod', 'n', 100, PODS),
      against('office-pod', 'n', 290, PODS),
      against('office-pod', 'e', 330, PODS),
      ...deskLit(150, 330, 'n', 'desk-lamp'),
      against('bookshelf', 'w', 420, PODS),
      against('plant', 'w', 560, PODS),
    ],
  },
  {
    name: 'Kitchen',
    ...KITCHEN,
    indoor: true,
    door: { side: 'n', at: KITCHEN_DOOR, sign: -1 },
    pieces: [
      // The kitchen set along the front wall, a Coffee Machine at its end.
      against('fridge', 's', 60, KITCHEN),
      { ...against('kitchen-counter', 's', 156, KITCHEN) },
      against('kitchen-sink', 's', 268, KITCHEN),
      against('coffee-machine', 's', 360, KITCHEN),
      // The microwave on the counter.
      standAt('microwave', 156, 450, 's'),
      // The Fish Tank on the back wall, two chairs watching it, a Floor Lamp by them.
      against('fish-tank', 'n', 160, KITCHEN),
      standAt('chair', 110, 260, 's'),
      standAt('chair', 210, 260, 's'),
      against('floor-lamp', 'w', 330, KITCHEN),
      against('water-cooler', 'e', 300, KITCHEN),
      against('plant', 'e', 420, KITCHEN),
    ],
  },
  {
    name: 'Games Corner',
    ...GAMES,
    indoor: true,
    door: { side: 'n', at: GAMES_DOOR, sign: 1 },
    pieces: [
      // A Ping-Pong Table and a Chess Table, a Floor Lamp by the chess.
      standAt('ping-pong-table', 380, 220),
      standAt('chess-table', 200, 380),
      against('floor-lamp', 'w', 400, GAMES),
      ...postersOn('e', [200, 320], GAMES, 'portrait'),
      against('plant', 's', 620, GAMES),
    ],
  },
];

export function buildSprintStudio(cx: number, cy: number): Element[] {
  return campusPlan(cx, cy, {
    width: W,
    height: H,
    rooms: withBackSigns(rooms(), {}),
    signs: false,
    open: [],
    // On the Team Floor between the two desk islands, the Stand-up Corner in view.
    arrival: padAt(W, H, TEAM.x + 700, TEAM.y + 600),
  });
}
