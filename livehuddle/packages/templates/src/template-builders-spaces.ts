// The space templates (docs/specs/012-collaboration/virtual-office-template.md "Spaces"): a Coworking Space, a Team
// Pod and an All-Hands Hall, the Virtual Office's siblings, each a floor plan to walk round together in Avatar mode.
// Built from the office pieces with furnishRooms (template-office-parts.ts).
//
// Each builder is pure: it takes a centre (cx, cy) and returns a fresh Element[], floors first.

import {
  counterTopY,
  doorOnRoom,
  PIECE_VARIANT_SIZES,
  type Element,
  type ShapeElement,
} from '@livehuddle/document';
import { against, standAt } from './template-3d-place';
import { hangSized } from './template-place-parts';
import { arrival } from './template-arrival';
import type { TemplateNote } from './template-notes';
import { officePlan, type OfficePiece, type OfficeRoom } from './template-office-parts';

const HEAD = 96;
const BELOW = 120;

// A space's floor plan under its band (officePlan: floors first, then the rest).
function plan(x0: number, y0: number, rooms: OfficeRoom[], extra: Element[]): Element[] {
  return officePlan(rooms, x0, y0, HEAD, extra);
}

// Two desks facing two across a shared bench: the far pair's sitters face you, the near pair's face away.
function deskCluster(x: number, y: number): OfficePiece[] {
  return [
    { kind: 'desk', x, y, facing: 'n' },
    { kind: 'desk', x: x + 130, y, facing: 'n' },
    { kind: 'desk', x, y: y + 112, facing: 's' },
    { kind: 'desk', x: x + 130, y: y + 112, facing: 's' },
  ];
}

// --- Coworking Space -----------------------------------------------------------

const COWORK_W = 1900;

// The members' board, pinned when the Space is made (template-notes.ts): how the floor works.
const COWORK_NOTES: readonly TemplateNote[] = [
  {
    title: 'Welcome, members',
    text: 'Any desk is yours for the day. Walk up to someone to say hello, and their voice fades as you walk away.',
    color: 'yellow',
  },
  {
    title: 'Calls and meetings',
    text: 'Take a call in a booth: it is a call of its own and shows you as Busy. Meet in the Meeting Room, and knock on its sign if it is in use.',
    color: 'blue',
  },
  {
    title: 'Coffee bar',
    text: 'Walk up to the coffee machine for a coffee, and stay for a chat on the sofa.',
    color: 'green',
  },
];
const COWORK_H = 680;
// The open floor left of the booths, wide enough for the desks, the standing desks and the Members' Kitchen in its top
// right corner (docs/specs/012-collaboration/immersive-templates.md "Coworking Space"); the booths and the Meeting Room
// stand right of it.
const FLOOR_W = 1260;
const BOOTH_X = FLOOR_W;
const MEETING_X = BOOTH_X + 240;
// The kitchen's units stand with their feet level with the fridge's, as the Virtual Office's do.
const UNIT_Y = 84;

// A desk with its Focus Light (docs/specs/009-elements/team-pieces.md "Focus Light"), on the desk's far corner.
function lit(p: OfficePiece): OfficePiece[] {
  return [p, { kind: 'focus-light', x: p.x + 86, y: p.facing === 's' ? p.y + 70 : p.y + 4 }];
}

export function buildCoworkingSpace(cx: number, cy: number): Element[] {
  const width = COWORK_W;
  const height = HEAD + COWORK_H + BELOW;
  const x0 = cx - width / 2;
  const y0 = cy - height / 2;
  const door = COWORK_W / 2;
  const rooms: OfficeRoom[] = [
    {
      name: 'Coworking',
      x: 0,
      y: 0,
      w: COWORK_W,
      h: COWORK_H,
      door: 's',
      // Windows along its outside walls, the back and the left (docs/specs/009-elements/room-builder.md "Window").
      windows: [
        { side: 'n', at: 300 },
        { side: 'n', at: 640 },
        { side: 'w', at: 200 },
      ],
      pieces: [
        // Two clusters an aisle apart, the lounge an aisle below them: the members' own desks, each with its Focus
        // Light, and the Hot Desks, which show who sits at them today (workday-pieces.md "Hot Desk").
        // Far enough off the back wall for a walk behind the far row's chairs (templates-by-mode.md "Made for 3D").
        ...deskCluster(50, 100).flatMap(lit),
        ...deskCluster(440, 100)
          .map((d, i) =>
            i < 2 ? lit({ ...d, kind: 'hot-desk' }) : [{ ...d, kind: 'hot-desk' as const }],
          )
          .flat(),
        // Two Standing Desks for a change of posture, beside the hot desks.
        { kind: 'standing-desk', x: 780, y: 110 },
        { kind: 'standing-desk', x: 780, y: 300 },
        // Four Posters along the back wall, empty frames for the members' pictures (poster.md).
        ...[140, 470, 800, 900].map((x) => ({ kind: 'poster' as const, x: x - 28, y: 4 })),
        // The Members' Kitchen in the floor's top right corner (office-amenities.md "Kitchenette"): a counter with the
        // microwave on it, the coffee machine beside it and the fridge.
        { kind: 'kitchen-counter', x: 960, y: UNIT_Y },
        { kind: 'microwave', x: 986, y: counterTopY('microwave', UNIT_Y) },
        { kind: 'coffee-machine', x: 1086, y: 78 },
        { kind: 'fridge', x: 1176, y: 36 },
        // The members' board and their events calendar along it
        // (team-pieces.md "Calendar Wall"); the board's notes are pinned already (template-notes.ts).
        { kind: 'notice-board', x: 15, y: 380, notes: COWORK_NOTES },
        { kind: 'calendar-wall', x: 15, y: 530, w: 150 },
        // The lounge: the sofa on a Kilim Rug, a chair either side of it, a Floor Lamp at each back corner, and a
        // Reading Nook facing it.
        { kind: 'rug', x: 440, y: 462, variant: 'kilim' },
        { kind: 'sofa', x: 484, y: 490, facing: 'n' },
        { kind: 'chair', x: 396, y: 490, facing: 'w' },
        { kind: 'chair', x: 648, y: 490, facing: 'e' },
        standAt('floor-lamp', 476, 640),
        standAt('floor-lamp', 644, 640),
        { kind: 'reading-nook', x: 220, y: 470, facing: 'w' },
        { kind: 'water-cooler', x: 110, y: COWORK_H - 124, facing: 's' },
        // By the entrance: the Directory left of the door, a coat rack and an umbrella stand right of it.
        { kind: 'directory', x: door - 160, y: COWORK_H - 136 },
        { kind: 'coat-rack', x: door + 80, y: COWORK_H - 142 },
        { kind: 'umbrella-stand', x: door + 150, y: COWORK_H - 78 },
        // The members' lockers and the print corner against the front wall, the Vending Machine beside them
        // (docs/specs/009-elements/office-amenities.md).
        { kind: 'lockers', x: door + 220, y: 540, facing: 's' },
        { kind: 'copier', x: door + 380, y: 540, facing: 's' },
        { kind: 'printer', x: door + 500, y: 590, facing: 's' },
        { kind: 'vending-machine', x: door + 590, y: 540, facing: 's' },
        { kind: 'plant', x: 1840, y: 580 },
      ],
    },
    // Two phone booths along the right, for a call without the room, each a Phone Booth piece in a booth room
    // (docs/specs/009-elements/workday-pieces.md). Their doors face the open floor: a door in a booth's front wall
    // opened onto a 40 px strip by the room's own wall, too narrow to walk. Glass, so a free booth shows from the floor.
    {
      name: 'Booth 1',
      x: BOOTH_X,
      y: 40,
      // A wall's width over the Meeting Room's, so the two share one wall (office.md "Rooms line up").
      w: 250,
      h: 220,
      door: 'w',
      glass: true,
      pieces: [{ kind: 'phone-booth', x: 90, y: 44 }],
    },
    {
      name: 'Booth 2',
      x: BOOTH_X,
      // Under Booth 1, its back wall on Booth 1's front one.
      y: 40 + 220 - 36,
      w: 250,
      h: 256,
      door: 'w',
      glass: true,
      pieces: [{ kind: 'phone-booth', x: 90, y: 44 }],
    },
    // A glass Meeting Room on the right, a call of its own behind its walls and a Screen to share on, its door onto the
    // floor below it and a Room Sign beside the door to knock at (docs/specs/012-collaboration/knock.md).
    {
      name: 'Meeting Room',
      x: MEETING_X,
      y: 40,
      w: 360,
      h: 360,
      door: 's',
      glass: true,
      pieces: [
        { kind: 'screen', x: 120, y: 4, w: 120 },
        { kind: 'meeting-table', x: 64, y: 96 },
        // A Small Diagram Board on the right wall beside the table (docs/specs/009-elements/app-boards.md).
        hangSized('diagram-board', 'e', 240, { w: 360, h: 360 }, 'small'),
        // The plant in the far corner, clear of the table, the front wall right of the door kept for the sign.
        { kind: 'plant', x: 296, y: 52 },
        // The Meeting Room's sign, right of its door on the face of its front wall: inside the room's box, so it
        // reads the Meeting Room and not the Coworking floor around it (meetingPieceRoom takes the innermost room).
        { kind: 'room-sign', x: 228 + 18, y: 360 - 50, w: 88 },
      ],
    },
  ];
  return plan(
    x0,
    y0,
    rooms,
    // On the open floor between the desks and the lounge, the coffee bar and the booths in view.
    arrival({
      x: cx - COWORK_W / 2 + 366,
      y: cy - 4,
    }),
  );
}

// --- Team Pod --------------------------------------------------------------------

// 20% wider than it was drawn, and a little deeper, for the stand-up and the sofa nook
// (docs/specs/012-collaboration/immersive-templates.md "Team Pod").
const POD_W = 912;
const POD_H = 540;
// The strip beside the pod's right wall where the stand-up's Timer stood, until it moved inside the pod (QA,
// 2026-11-27: outside, the pod's wall hid half of it in 3D). It held the Team Board of four stickies too, until sticky
// notes left livehuddle (docs/specs/002-project-scope/not-in-livehuddle.md "The Write category"); it keeps its width
// so the pod and its Avatar Pad sit where they did.
const BOARD_W = 300;
const BOARD_GAP = 40;

export function buildTeamPod(cx: number, cy: number): Element[] {
  const width = POD_W + BOARD_GAP + BOARD_W;
  const height = HEAD + POD_H + BELOW;
  const x0 = cx - width / 2;
  const y0 = cy - height / 2;
  const rooms: OfficeRoom[] = [
    {
      name: 'Team Pod',
      x: 0,
      y: 0,
      w: POD_W,
      h: POD_H,
      door: 's',
      // Windows over the desks and the table, the back wall between them left for the Clock.
      windows: [
        { side: 'n', at: 150 },
        { side: 'w', at: 200 },
      ],
      pieces: [
        // The team's four desks, each with its Focus Light (docs/specs/009-elements/team-pieces.md "Focus Light").
        ...deskCluster(50, 100).flatMap(lit),
        // The Clock on the back wall between the desks and the table, where everyone on the team sees it
        // (docs/specs/009-elements/social-pieces.md "Clock"), a small Poster either side of it.
        { kind: 'poster', x: 300, y: 4, variant: 'small-portrait' },
        { kind: 'world-clock', x: 338, y: 40 },
        { kind: 'poster', x: 418, y: 4, variant: 'small-portrait' },
        // The stand-up: the team's Plan Board on the back wall, the pod's signature, and the table under it
        // (docs/specs/012-collaboration/immersive-templates.md "Team Pod").
        { kind: 'plan-board', x: 488, y: 4, w: 256 },
        { kind: 'meeting-table', x: 500, y: 190 },
        // A Phone Booth in the corner by the table, for a call away from the team: a call of its own, Busy while you
        // sit in it (docs/specs/009-elements/workday-pieces.md "Phone Booth").
        { kind: 'phone-booth', x: POD_W - 94, y: 40 },
        // Down the right wall a Diagram Board to sketch on and the bookshelf, a Fish Tank in front of it
        // (docs/specs/009-elements/app-boards.md, fish-tank.md).
        { kind: 'diagram-board', x: POD_W - 15 - 140, y: 200, w: 140, variant: 'small' },
        against('bookshelf', 'e', 420, { w: POD_W, h: POD_H }),
        { kind: 'fish-tank', x: 700, y: 410 },
        { kind: 'coffee-machine', x: 12, y: 330, facing: 'w' },
        // A sofa nook on a Round Rug against the front wall, a Floor Lamp at its end.
        { kind: 'rug', x: 130, y: 346, variant: 'round' },
        { kind: 'sofa', x: 134, y: 446, facing: 's' },
        standAt('floor-lamp', 112, POD_H - 30),
        // The team's dog (docs/specs/009-elements/workday-pieces.md "Pet Bed and its dog"), right of the doorway's
        // column.
        { kind: 'pet-bed', x: 620, y: 470 },
        // The stand-up's Timer inside the pod, on the floor under the table, where the team gathers: press it to
        // timebox the round (docs/specs/009-elements/timer-and-stopwatch.md). It stood outside the right wall, which
        // hid half of it in 3D (QA, 2026-11-27).
        { kind: 'timer', x: 552, y: 380 },
      ],
    },
  ];
  return plan(x0, y0, rooms, [
    // In the middle of the pod, between the desks and the table.
    ...arrival({
      x: cx - 260,
      y: cy + 90,
    }),
  ]);
}

// --- All-Hands Hall ----------------------------------------------------------------

const HALL_W = 1000;
const HALL_H = 1160;
const SEAT_XS = [90, 175, 260, 345, 580, 665, 750, 835];
// A row's chairs side by side, an aisle (docs/specs/007-editor/templates-by-mode.md "Every Space is roomy") between
// rows: a chair's 84 px and 120 px of floor, so walking along a row to a seat never brushes the row in front.
const ROW_YS = [350, 554, 758, 962];
// The stage (docs/specs/012-collaboration/meeting-rooms-and-stage.md "The stage's way in"): a real Stage, centred
// across the hall, its front edge well clear of the first row.
const STAGE_W = 400;
const STAGE_H = 160;
const STAGE_X = (HALL_W - STAGE_W) / 2;
// Its top far enough off the back wall for the Cinema Screen to hang over the curtains.
const STAGE_Y = 118;

// The Foyer along the hall's front wall, sharing it (docs/specs/012-collaboration/immersive-templates.md "All-Hands
// Hall"): a Double Door into the hall and the front door out.
const FOYER_H = 270;
const FOYER_Y = HALL_H - 36;

// The hall's Door into the Foyer made a Double Door (room-builder.md "Door types"), as wide as the type draws, about
// the same middle.
function doubleDoorInto(els: Element[], label: string): Element[] {
  const hall = els.find(
    (e): e is ShapeElement => e.type === 'shape' && e.shape === 'room' && e.label === label,
  );
  if (!hall) return els;
  const { width } = PIECE_VARIANT_SIZES.door!.double!;
  return els.map((e) =>
    e.type === 'shape' && e.shape === 'door' && doorOnRoom(e, hall)
      ? { ...e, variant: 'double', x: e.x + (e.width - width) / 2, width }
      : e,
  );
}

export function buildAllHandsHall(cx: number, cy: number): Element[] {
  const width = HALL_W;
  const height = HEAD + FOYER_Y + FOYER_H + BELOW;
  const x0 = cx - width / 2;
  const y0 = cy - height / 2;
  const rooms: OfficeRoom[] = [
    {
      name: 'All-Hands',
      x: 0,
      y: 0,
      w: HALL_W,
      h: HALL_H,
      door: 's',
      // Windows down both long walls, between the rows.
      windows: [
        { side: 'w', at: 400 },
        { side: 'w', at: 800 },
        { side: 'e', at: 400 },
        { side: 'e', at: 800 },
      ],
      pieces: [
        // The stage, and rows of chairs facing it either side of an aisle. Whoever speaks from it is heard by the
        // whole hall, and seen: the hall exists for a presenter everyone watches.
        { kind: 'stage', x: STAGE_X, y: STAGE_Y, w: STAGE_W, h: STAGE_H, stageCameras: true },
        // Its curtains framing it from the back wall, and the presenter's podium right of the middle
        // (docs/specs/009-elements/venue-pieces.md "In the templates").
        { kind: 'stage-curtains', x: STAGE_X - 10, y: STAGE_Y - 18, w: STAGE_W + 20 },
        { kind: 'podium', x: STAGE_X + 290, y: STAGE_Y + 34 },
        // A Cinema Screen on the wall behind the stage for the demos (screen-and-room-sign.md "Sizes").
        { kind: 'screen', x: HALL_W / 2 - 160, y: 4, w: 320, variant: 'cinema' },
        // Balloons at both front corners of the stage, for the celebrations (gathering-pieces.md "Balloons").
        { kind: 'balloons', x: STAGE_X - 70, y: STAGE_Y + 102 },
        { kind: 'balloons', x: STAGE_X + STAGE_W + 14, y: STAGE_Y + 102 },
        // The Clock on the back wall, set to the team's time zones (social-pieces.md "Clock").
        { kind: 'world-clock', x: 140, y: 4 },
        ...ROW_YS.flatMap((y) =>
          SEAT_XS.map((x) => ({ kind: 'chair' as const, x, y, facing: 's' as const })),
        ),
        { kind: 'plant', x: 24, y: 60 },
        { kind: 'plant', x: 920, y: 60 },
        { kind: 'plant', x: 220, y: 60 },
        { kind: 'plant', x: 724, y: 60 },
        // Four Posters down the side walls, between the windows (poster.md).
        ...[250, 600].flatMap((y) => [
          { kind: 'poster' as const, x: 15, y: y - 38 },
          { kind: 'poster' as const, x: HALL_W - 15 - 56, y: y - 38 },
        ]),
        // Floor Lamps in the hall's back corners, so the big room is lit at its edges.
        standAt('floor-lamp', 48, HALL_H - 70),
        standAt('floor-lamp', HALL_W - 48, HALL_H - 70),
        // The hall's Room Sign inside, by its Double Door (screen-and-room-sign.md "It hangs inside").
        { kind: 'room-sign', x: HALL_W / 2 + 90, y: HALL_H - 70, w: 88 },
      ],
    },
    {
      name: 'Foyer',
      x: 0,
      y: FOYER_Y,
      w: HALL_W,
      h: FOYER_H,
      door: 's',
      windows: [
        { side: 's', at: 200 },
        { side: 's', at: 800 },
      ],
      pieces: [
        // The team on the wall facing whoever walks in (social-pieces.md "Photo Wall"), a Floor Lamp either side.
        { kind: 'photo-wall', x: 150, y: 4 },
        standAt('floor-lamp', 110, 150),
        standAt('floor-lamp', 400, 150),
        // Coffee and water for before the talk, right of the hall's doors.
        { kind: 'coffee-machine', x: 700, y: 40 },
        { kind: 'water-cooler', x: 800, y: 40 },
        { kind: 'plant', x: 920, y: 40 },
        // The Directory, the coat rack and the umbrella stand by the front door.
        { kind: 'directory', x: 580, y: FOYER_H - 128 },
        // A Suggestion Box out the back for the Q&A, by the hall's doors: a question dropped in it is anonymous, and
        // only Editors read it (docs/specs/009-elements/team-pieces.md "Suggestion Box").
        { kind: 'suggestion-box', x: 700, y: FOYER_H - 124 },
        { kind: 'coat-rack', x: 220, y: FOYER_H - 140 },
        { kind: 'umbrella-stand', x: 290, y: FOYER_H - 76 },
      ],
    },
  ];
  return doubleDoorInto(
    plan(x0, y0, rooms, [
      // In the centre aisle, among the rows, facing the stage.
      ...arrival({
        x: cx,
        y: y0 + HEAD + 698,
      }),
    ]),
    'All-Hands',
  );
}
