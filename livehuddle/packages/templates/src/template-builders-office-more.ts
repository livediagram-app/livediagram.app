// The Focus Library (docs/specs/012-collaboration/virtual-office-template.md "Spaces"): an Office Space for quiet work,
// one room of bookshelves and study desks, two Office Pods for a call for two and a reading corner. Built from the
// office pieces with spacePlan (template-office-parts.ts).
//
// Pure: takes a centre (cx, cy) and returns a fresh Element[], floors first.

import type { Element } from '@livehuddle/document';
import { arrival } from './template-arrival';
import { against, standAt } from './template-3d-place';
import {
  SPACE_BELOW,
  SPACE_HEAD,
  spacePlan,
  type OfficePiece,
  type OfficeRoom,
} from './template-office-parts';

const LIBRARY_W = 1100;
const LIBRARY_H = 660;
const LIBRARY = { w: LIBRARY_W, h: LIBRARY_H };

// A study desk with its Desk Lamp on it (docs/specs/009-elements/office-amenities.md "Lamps").
function litDesk(x: number, y: number): OfficePiece[] {
  return [
    { kind: 'desk', x, y, facing: 's' },
    { kind: 'desk-lamp', x: x + 76, y: y + 8 },
  ];
}

export function buildFocusLibrary(cx: number, cy: number): Element[] {
  const width = LIBRARY_W;
  const height = SPACE_HEAD + LIBRARY_H + SPACE_BELOW;
  const x0 = cx - width / 2;
  const y0 = cy - height / 2;
  const rooms: OfficeRoom[] = [
    {
      name: 'Library',
      x: 0,
      y: 0,
      w: LIBRARY_W,
      h: LIBRARY_H,
      door: 's',
      // Windows down both side walls (docs/specs/009-elements/room-builder.md "Window").
      windows: [
        { side: 'w', at: 200 },
        { side: 'w', at: 500 },
        { side: 'e', at: 200 },
      ],
      pieces: [
        // The shelves along the back wall, the study desks in front of them as one row, an aisle round it
        // (docs/specs/007-editor/templates-by-mode.md "Every Space is roomy"); each desk lit by its Desk Lamp, the
        // library's light (docs/specs/012-collaboration/immersive-templates.md "Focus Library").
        ...[40, 180, 320, 460, 590].map((x) => ({ kind: 'bookshelf' as const, x, y: 40 })),
        ...[40, 170, 300, 430].flatMap((x) => litDesk(x, 230)),
        // The Clock on the left wall between its windows, for whoever studies to the hour (social-pieces.md "Clock").
        { kind: 'world-clock', x: 15, y: 380 },
        // Two Office Pods at the back right, their doors onto the floor, for a call without leaving the quiet.
        { kind: 'office-pod', x: 724, y: 40 },
        { kind: 'office-pod', x: 906, y: 40 },
        ...litDesk(700, 304),
        ...litDesk(830, 304),
        // Two more shelves, six in all: one at the end of the back wall's run, one down the right wall under the cooler.
        { kind: 'water-cooler', x: 1030, y: 300, facing: 'e' },
        against('bookshelf', 'e', 480, LIBRARY),
        // A Timer by the desks for a Pomodoro (docs/specs/009-elements/timer-and-stopwatch.md).
        { kind: 'timer', x: 260, y: 380 },
        // The reading corner: a sofa on a Persian Rug, a Floor Lamp at its end and a chair facing it, away from the
        // doorway.
        { kind: 'rug', x: 36, y: 446, variant: 'persian' },
        { kind: 'sofa', x: 84, y: 482, facing: 'n' },
        standAt('floor-lamp', 60, 560),
        { kind: 'chair', x: 356, y: 482, facing: 'e' },
        { kind: 'plant', x: 300, y: 572 },
        // A Fish Tank for calm, right of the doorway (fish-tank.md).
        { kind: 'fish-tank', x: 680, y: 536 },
        // A Reading Nook: a second quiet seat, away from the desks, an aisle below them, its Floor Lamp beside it.
        { kind: 'reading-nook', x: 820, y: 520, facing: 's' },
        standAt('floor-lamp', 796, 620),
        // Two small Posters by the door: quiet, please (poster.md).
        { kind: 'poster', x: 460, y: LIBRARY_H - 69, variant: 'small-portrait' },
        { kind: 'poster', x: 610, y: LIBRARY_H - 69, variant: 'small-portrait' },
      ],
    },
  ];
  return spacePlan(
    x0,
    y0,
    rooms,
    // On the open floor between the two rows of desks, the shelves and the pods in view.
    arrival({
      x: cx + 52,
      y: cy + 60,
    }),
  );
}
