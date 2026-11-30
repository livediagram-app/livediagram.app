// The Hotel and Suites' Suites floor (docs/specs/012-collaboration/immersive-templates-more.md "Hotel and Suites"): six
// suites either side of a corridor, three kinds, two of each, every one with its window in the outside wall, its Room
// Sign and its door onto the corridor.
//
// | Kind    | What is in it                                                                                         |
// | ------- | ----------------------------------------------------------------------------------------------------- |
// | Classic | A Double Bed on the outside wall, a Floor Lamp either side; a sofa on a Persian Rug facing a          |
// |         | Fireplace; a Desk with a Table Lamp; a Bookshelf                                                      |
// | Work    | A Single Bed with a Floor Lamp; a Standing Desk with a Focus Light, a Desk with a Desk Lamp; a Clock   |
// |         | and a Diagram Board                                                                                    |
// | Family  | A Double and a Single Bed side by side, a Floor Lamp between; a Reading Nook, two Bean Bags and a     |
// |         | Small Screen                                                                                          |
//
// Each suite is laid out once, for the row above the corridor (its outside wall the back wall); the row below is the
// same suite turned half round about the corridor, its beds' headboards on its own outside wall. Drawn at the plan's size: the
// roomy pass opens the floor out (template-roomy.ts), so every bed keeps a 120 px walk beside it.
//
// Pure: buildHotelSuites takes a centre (cx, cy) and returns a fresh Element[], floors first.

import type { ChairFacing, Element, ShapeKind } from '@livehuddle/document';
import type { OfficePiece } from './template-office-parts';
import { campusPlan, type IndoorRoom } from './template-campus-parts';
import { against, standAt, type WallSide } from './template-3d-place';
import { hangSized } from './template-place-parts';

const SUITES_W = 2580;
const SUITES_H = 1280;
const TOP_Y = 60;
// A suite grows past the six alike ones (600 x 400) to hold its beds with a walk round each.
const SUITE_W = 720;
const SUITE_H = 460;
// The corridor between the two rows keeps its 240 px.
const BOTTOM_Y = TOP_Y + SUITE_H + 240;
// Side by side, each a wall's width over the last so neighbours share one wall (office.md "Rooms line up").
const SUITE_XS = [380, 380 + SUITE_W - 10, 380 + 2 * (SUITE_W - 10)] as const;
const BOX = { w: SUITE_W, h: SUITE_H };

type Kind = 'classic' | 'work' | 'family';

/** A suite's pieces laid out for its row: the row above the corridor as drawn, the row below turned about it. */
function suiteLayout(kind: Kind, top: boolean): OfficePiece[] {
  // The row below is the row above turned half round about the corridor: sides, facings and points all turned.
  const turn = (s: WallSide): WallSide =>
    top ? s : ({ n: 's', s: 'n', e: 'w', w: 'e' } as const)[s];
  const X = (x: number) => (top ? x : SUITE_W - x);
  const Y = (y: number) => (top ? y : SUITE_H - y);
  // `at` runs along a wall from its left or top end, and turns with it.
  const wall = (k: ShapeKind, side: WallSide, at: number, extra: Partial<OfficePiece> = {}) =>
    against(k, turn(side), side === 'e' || side === 'w' ? Y(at) : X(at), BOX, extra);
  // A sized wall piece (a Small Diagram Board), its middle kept where the default one's would be.
  const hang = (k: ShapeKind, side: WallSide, at: number, variant: string) =>
    hangSized(k, turn(side), side === 'e' || side === 'w' ? Y(at) : X(at), BOX, variant);
  const at = (k: ShapeKind, x: number, y: number, f: ChairFacing = 'n', extra = {}) =>
    standAt(k, X(x), Y(y), turn(f), extra);
  const rug = (x: number, y: number, w: number, h: number, variant: string): OfficePiece => ({
    kind: 'rug',
    x: top ? x : SUITE_W - x - w,
    y: top ? y : SUITE_H - y - h,
    w,
    h,
    variant,
  });
  // The helpers size a Double by its own box (template-3d-place.ts boxAt), so it centres on `along`.
  const double = (along: number): OfficePiece => wall('bed', 'n', along, { variant: 'double' });
  const lamp = (x: number) => at('floor-lamp', x, 70);
  switch (kind) {
    case 'classic':
      return [
        // The Double Bed on the outside wall, a Floor Lamp either side of its head.
        double(230),
        lamp(100),
        lamp(360),
        // A sofa on a Persian Rug facing the fire on the side wall.
        rug(480, 125, 125, 220, 'persian'),
        at('sofa', 478, 228, 'w'),
        wall('fireplace', 'e', 228),
        // A Desk with its Table Lamp by the corridor wall, the Bookshelf beside the door.
        at('desk', 150, 360, 'n'),
        at('table-lamp', 180, 350),
        wall('bookshelf', 's', 580),
      ];
    case 'work':
      return [
        // The Single Bed on the outside wall with a Floor Lamp at its head.
        wall('bed', 'n', 110),
        lamp(210),
        // Two desks under the window wall: a Desk with a Desk Lamp, a Standing Desk with a Focus Light.
        at('desk', 420, 110, 's'),
        at('desk-lamp', 446, 104),
        at('standing-desk', 544, 110, 's'),
        at('focus-light', 564, 104),
        // The Diagram Board on the side wall to think at, the Clock on the other.
        hang('diagram-board', 'e', 300, 'small'),
        wall('world-clock', 'w', 330),
        rug(40, 250, 240, 150, 'kilim'),
        at('plant', 650, 410),
      ];
    case 'family':
      return [
        // A Double and a Single side by side on the outside wall, a Floor Lamp between them.
        double(200),
        lamp(330),
        wall('bed', 'n', 460),
        // A Reading Nook on a round rug with two Bean Bags drawn up to it, and a Small Screen on the outside wall.
        wall('reading-nook', 'w', 330),
        rug(130, 290, 160, 160, 'round'),
        at('floor-lamp', 40, 215),
        wall('screen', 'n', 620, { variant: 'small' }),
        at('bean-bag', 460, 340, 'e'),
        at('bean-bag', 530, 340, 'e'),
      ];
  }
}

// Above the corridor: Classic, Work, Family; below it the other way round, so each kind is twice on the floor and
// never twice in a column.
const ROWS: readonly (readonly Kind[])[] = [
  ['classic', 'work', 'family'],
  ['family', 'classic', 'work'],
];

function suite(name: string, x: number, top: boolean, kind: Kind): IndoorRoom {
  return {
    name,
    x,
    y: top ? TOP_Y : BOTTOM_Y,
    w: SUITE_W,
    h: SUITE_H,
    indoor: true,
    door: { side: top ? 's' : 'n', at: SUITE_W / 2, sign: 1 },
    // A window in every suite, in its outside wall clear of the beds (docs/specs/009-elements/room-builder.md "Window").
    windows: [{ side: top ? 'n' : 's', at: top ? WINDOW_AT[kind] : SUITE_W - WINDOW_AT[kind] }],
    pieces: suiteLayout(kind, top),
  };
}

// Where each kind's window stands along its outside wall: clear of its beds and of what hangs there.
const WINDOW_AT: Record<Kind, number> = { classic: 590, work: 290, family: 330 };

const SUITE_ROOMS: IndoorRoom[] = ROWS.flatMap((row, r) =>
  row.map((kind, i) => suite(`Suite ${101 + r * 3 + i}`, SUITE_XS[i]!, r === 0, kind)),
);

// The corridor's middle, where the lift lobby stands.
const CORRIDOR_Y = TOP_Y + SUITE_H;

const SUITES_FLOOR: OfficePiece[] = [
  // The lift at the corridor's end, the Directory beside it, and plants along the corridor.
  { kind: 'elevator', x: 60, y: CORRIDOR_Y + 50, label: 'Suites Lift' },
  { kind: 'directory', x: 200, y: CORRIDOR_Y + 60 },
  // The floor's Avatar Pad (docs/specs/009-elements/avatar-pad.md "Every Space and blank tab has one"): in the corridor
  // past the Directory, so someone who changes floor from the tab bar arrives by the lift.
  { kind: 'avatar-pad', x: 290, y: CORRIDOR_Y + 100 },
  // The Stairs below the lift lobby, clear of the Directory, open floor below them to step off onto.
  { kind: 'stairs', x: 200, y: CORRIDOR_Y + 260 },
  { kind: 'plant', x: SUITES_W - 140, y: CORRIDOR_Y + 60 },
  // A Floor Lamp at each end of the corridor, so it glows at night.
  standAt('floor-lamp', SUITES_W - 200, CORRIDOR_Y + 110),
  standAt('floor-lamp', 330, CORRIDOR_Y + 20),
];

export function buildHotelSuites(cx: number, cy: number): Element[] {
  return campusPlan(cx, cy, {
    width: SUITES_W,
    height: SUITES_H,
    rooms: SUITE_ROOMS,
    open: SUITES_FLOOR,
  });
}
