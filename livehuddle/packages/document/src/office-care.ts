// The care pieces' drawings (docs/specs/009-elements/care-pieces.md "The pieces"): the Bedside Cabinet, the Privacy
// Curtain, the Drip Stand and the Wheelchair, in the furniture's vocabulary (seating.ts), upright from the room's camera
// like the rest of the office, which both renderers paint (the editor's views and svg-render-faces). They join
// OFFICE_ART (office.ts); their footprints are @livehuddle/avatar's. Parts with no fill of their own take the piece's
// colour (piece-material.ts): the cabinet's body, the curtain, the pump and the wheelchair's fabric. The Hospital Bed is
// the Bed's `hospital` type (office-bed-hospital.ts). Pure: no React, no DOM.

import type { FurnitureArt, FurnitureDrawing, FurniturePart } from './seating';
import { allSides, ellipse, path, rect } from './furniture-parts';

/** The care pieces' fixed colours: steel, the tyres and castors, the drip's bag, the pump's screen, a jug and a cup. */
export const CARE_TONES = {
  steel: '#cbd5e1',
  steelDeep: '#8a96a8',
  tyre: '#334155',
  bag: '#e0f2fe',
  fluid: '#bae6fd',
  label: '#ffffff',
  screen: '#0f172a',
  lit: '#4ade80',
  button: '#38bdf8',
  jug: '#dbeafe',
  cup: '#ffffff',
  spokes: '#e2e8f0',
} as const;

const T = CARE_TONES;

// --- Bedside Cabinet ------------------------------------------------------------------------------------------------

// A small cabinet on a plinth: its top, a drawer with a bar handle, a cupboard door below with its own, and a jug of
// water and a cup standing on it.
const CABINET_FRONT: FurnitureDrawing = {
  width: 48,
  height: 64,
  parts: [
    ellipse('shadow', 24, 61, 22, 3),
    rect('face', 5, 55, 38, 6, 1.5),
    rect('panel', 3, 14, 42, 43, 3),
    rect('panel', 1, 10, 46, 6, 2),
    rect('panel', 7, 19, 34, 10, 2),
    rect('mark', 19, 23, 10, 2.5, 1.2, T.steelDeep),
    rect('panel', 7, 32, 34, 20, 2),
    rect('mark', 34, 37, 2.5, 9, 1.2, T.steelDeep),
    path('panel', 'M10 10V3H18L20.5 5.5V10Z', T.jug),
    path('line', 'M18 4.5C21.5 4.5 21.5 8.5 18.5 8.5'),
    rect('panel', 29, 4, 7, 6, 1.5, T.cup),
    path('glint', 'M5 12.5H43'),
  ],
  seats: [],
};

// Its back to you: a plain back panel on its plinth under the top, the jug and the cup beyond it.
const CABINET_BACK: FurnitureDrawing = {
  width: 48,
  height: 64,
  parts: [
    ellipse('shadow', 24, 61, 22, 3),
    rect('face', 5, 55, 38, 6, 1.5),
    path('panel', 'M30 10V3H38L40.5 5.5V10Z', T.jug),
    rect('panel', 12, 4, 7, 6, 1.5, T.cup),
    rect('face', 3, 14, 42, 43, 3),
    rect('panel', 1, 10, 46, 6, 2),
    path('rail', 'M8 20V52M40 20V52'),
  ],
  seats: [],
};

// Facing left: its side panel, deeper than it is wide, the drawer's and door's front edges at the left, the jug and
// cup on its top.
const CABINET_SIDE: FurnitureDrawing = {
  width: 64,
  height: 48,
  parts: [
    ellipse('shadow', 32, 45, 30, 3),
    rect('face', 8, 39, 50, 6, 1.5),
    rect('panel', 6, 12, 52, 29, 3),
    rect('panel', 4, 8, 56, 6, 2),
    rect('face', 6, 14, 4, 26, 1),
    path('rail', 'M6 24H10'),
    path('panel', 'M24 8V1H32L34.5 3.5V8Z', T.jug),
    rect('panel', 42, 2, 7, 6, 1.5, T.cup),
    path('glint', 'M10 10.5H56'),
  ],
  seats: [],
};

// --- Privacy Curtain ------------------------------------------------------------------------------------------------

// A gentle wave of hem from x0 to x1 at y, its folds `step` apart, as a path's run back to x0 (right to left).
function hem(x0: number, x1: number, y: number, step: number): string {
  let d = '';
  for (let x = x1; x > x0 + 0.5; x -= step) {
    const to = Math.max(x0, x - step);
    d += `Q${(x + to) / 2} ${y + 4} ${to} ${y}`;
  }
  return d;
}

// The folds' shadows down the curtain, `step` apart.
function folds(x0: number, x1: number, y0: number, y1: number, step: number): string {
  let d = '';
  for (let x = x0 + step; x < x1 - 2; x += step) d += `M${x} ${y0}V${y1}`;
  return d;
}

// The rail's rings along its length, `step` apart.
function rings(x0: number, x1: number, y: number, step: number): FurniturePart[] {
  const out: FurniturePart[] = [];
  for (let x = x0 + step / 2; x < x1; x += step)
    out.push(ellipse('mark', x, y, 1.6, 1.6, T.steelDeep));
  return out;
}

// A curtain hung in folds from a rail on two posts with wheeled feet, its hem a hand's width off the floor.
const CURTAIN_FRONT: FurnitureDrawing = {
  width: 176,
  height: 128,
  parts: [
    ellipse('shadow', 88, 125, 86, 3),
    rect('panel', 2, 116, 22, 4, 2, T.steel),
    rect('panel', 152, 116, 22, 4, 2, T.steel),
    ...[4, 22, 154, 172].map((x) => ellipse('mark', x, 122.5, 2.6, 2.6, T.tyre)),
    rect('panel', 11, 6, 4, 112, 2, T.steel),
    rect('panel', 161, 6, 4, 112, 2, T.steel),
    path('panel', `M15 11H161V104${hem(15, 161, 104, 12)}Z`),
    path('rail', folds(15, 161, 14, 104, 12)),
    rect('panel', 7, 4, 162, 5, 2.5, T.steel),
    ...rings(15, 161, 10, 12),
    path('glint', 'M19 16H157'),
  ],
  seats: [],
};

// Its back to you: the same cloth, the rail and its rings hidden behind its top, the posts' feet nearer.
const CURTAIN_BACK: FurnitureDrawing = {
  width: 176,
  height: 128,
  parts: [
    ellipse('shadow', 88, 125, 86, 3),
    rect('panel', 7, 4, 162, 5, 2.5, T.steel),
    rect('panel', 11, 6, 4, 112, 2, T.steel),
    rect('panel', 161, 6, 4, 112, 2, T.steel),
    path('panel', `M15 8H161V104${hem(15, 161, 104, 12)}Z`),
    path('rail', folds(21, 167, 12, 104, 12)),
    rect('panel', 2, 116, 22, 4, 2, T.steel),
    rect('panel', 152, 116, 22, 4, 2, T.steel),
    ...[4, 22, 154, 172].map((x) => ellipse('mark', x, 122.5, 2.6, 2.6, T.tyre)),
  ],
  seats: [],
};

// Facing left: the curtain's run down the canvas, seen from the side, its folds a narrow band between the rail's two
// posts, the nearer at the foot.
const CURTAIN_SIDE: FurnitureDrawing = {
  width: 128,
  height: 176,
  parts: [
    ellipse('shadow', 64, 171, 16, 3),
    ellipse('shadow', 64, 12, 12, 2.5),
    rect('panel', 54, 10, 20, 150, 7),
    path('rail', 'M59 14V156M64 12V158M69 14V156'),
    rect('panel', 61, 2, 6, 160, 3, T.steel),
    rect('panel', 60, 0, 8, 10, 2, T.steel),
    rect('panel', 54, 162, 20, 5, 2, T.steel),
    ellipse('mark', 56, 169, 2.6, 2.6, T.tyre),
    ellipse('mark', 72, 169, 2.6, 2.6, T.tyre),
    path('glint', 'M57 18V150'),
  ],
  seats: [],
};

// --- Drip Stand -----------------------------------------------------------------------------------------------------

// A steel pole on a five-spoke base with castors, a hook at its top with a bag of fluid and its line looping down,
// and a pump clamped half way up with a lit screen. Round, so the same from every side.
const DRIP_STAND_VIEW: FurnitureDrawing = {
  width: 40,
  height: 136,
  parts: [
    ellipse('shadow', 20, 132, 18, 3),
    path(
      'line',
      'M20 126L5 130M20 126L35 130M20 126L10 122.5M20 126L30 122.5M20 126V131',
      T.steelDeep,
    ),
    ...(
      [
        [5, 131, 2.6],
        [35, 131, 2.6],
        [10, 123.5, 2],
        [30, 123.5, 2],
        [20, 132, 2.4],
      ] as const
    ).map(([x, y, r]) => ellipse('mark', x, y, r, r, T.tyre)),
    ellipse('panel', 20, 125.5, 4, 2.5, T.steel),
    rect('panel', 18.5, 9, 3, 117, 1.5, T.steel),
    path('line', 'M20 10C20 5.5 12.5 5.5 12.5 10M20 10C20 5.5 27.5 5.5 27.5 10', T.steelDeep),
    path('panel', 'M7.5 11H17.5V37C17.5 41 7.5 41 7.5 37Z', T.bag),
    rect('mark', 8.5, 23, 8, 15, 3, T.fluid),
    rect('mark', 9.5, 14, 6, 5, 1, T.label),
    path('rail', 'M12.5 41C12.5 58 31 52 27 66'),
    rect('mark', 18, 70, 4, 6, 1, T.steelDeep),
    rect('panel', 21, 63, 14, 19, 2.5),
    rect('mark', 23.5, 66, 9, 5.5, 1, T.screen),
    rect('mark', 25, 67.75, 6, 2, 0.5, T.lit),
    ellipse('mark', 25.5, 77, 1.6, 1.6, T.button),
    ellipse('mark', 30.5, 77, 1.6, 1.6, T.steelDeep),
    path('rail', 'M28 82C28 96 16 98 18 110'),
    path('glint', 'M20 14V60'),
  ],
  seats: [],
};

// --- Wheelchair -----------------------------------------------------------------------------------------------------

// From the front: the big wheels edge on either side with their hand rims, the fabric back between its push handles,
// the seat, the arm rests, the leg rests down to their footplates and the castors in front.
const WHEELCHAIR_FRONT: FurnitureDrawing = {
  width: 64,
  height: 72,
  parts: [
    ellipse('shadow', 32, 69, 30, 3),
    ellipse('panel', 6.5, 44, 5, 24, T.tyre),
    ellipse('panel', 57.5, 44, 5, 24, T.tyre),
    ellipse('mark', 6.5, 44, 2, 19, T.steel),
    ellipse('mark', 57.5, 44, 2, 19, T.steel),
    path('line', 'M15 8V2M49 8V2', T.steelDeep),
    rect('mark', 13, 0, 4, 5, 1.5, T.tyre),
    rect('mark', 47, 0, 4, 5, 1.5, T.tyre),
    rect('panel', 13, 6, 3, 40, 1.5, T.steel),
    rect('panel', 48, 6, 3, 40, 1.5, T.steel),
    rect('panel', 16, 7, 32, 25, 3),
    rect('panel', 14, 31, 36, 9, 3),
    rect('panel', 9, 25, 9, 4, 2, T.tyre),
    rect('panel', 46, 25, 9, 4, 2, T.tyre),
    path('line', 'M22 40L19 58M42 40L45 58', T.steel),
    rect('panel', 12, 57, 15, 4, 1.5, T.tyre),
    rect('panel', 37, 57, 15, 4, 1.5, T.tyre),
    ellipse('mark', 19, 66, 3, 3.5, T.tyre),
    ellipse('mark', 45, 66, 3, 3.5, T.tyre),
    path('glint', 'M19 11H45'),
  ],
  seats: [],
};

// Its back to you: the back's fabric between the push handles, the big wheels either side, the castors beyond.
const WHEELCHAIR_BACK: FurnitureDrawing = {
  width: 64,
  height: 72,
  parts: [
    ellipse('shadow', 32, 69, 30, 3),
    ellipse('mark', 19, 63, 3, 3.5, T.tyre),
    ellipse('mark', 45, 63, 3, 3.5, T.tyre),
    path('line', 'M22 44L24 60M42 44L40 60', T.steel),
    ellipse('panel', 6.5, 44, 5, 24, T.tyre),
    ellipse('panel', 57.5, 44, 5, 24, T.tyre),
    ellipse('mark', 6.5, 44, 2, 19, T.steel),
    ellipse('mark', 57.5, 44, 2, 19, T.steel),
    path('line', 'M15 8V2M49 8V2', T.steelDeep),
    rect('mark', 13, 0, 4, 5, 1.5, T.tyre),
    rect('mark', 47, 0, 4, 5, 1.5, T.tyre),
    rect('panel', 13, 6, 3, 42, 1.5, T.steel),
    rect('panel', 48, 6, 3, 42, 1.5, T.steel),
    rect('face', 16, 7, 32, 28, 3),
    path('line', 'M16 44H48', T.steelDeep),
  ],
  seats: [],
};

// Facing left, the classic profile: the big wheel under the seat with its spokes and hand rim, the castor in front,
// the leg rest down to the footplate at the left, the back and its push handle at the right.
const WHEELCHAIR_SIDE: FurnitureDrawing = {
  width: 72,
  height: 64,
  parts: [
    ellipse('shadow', 36, 61, 34, 3),
    ellipse('panel', 12, 56, 5, 5, T.tyre),
    path('line', 'M12 51L18 33H56M18 33L8 52', T.steel),
    rect('panel', 2, 51, 12, 4, 1.5, T.tyre),
    rect('panel', 16, 28, 40, 7, 3),
    ellipse('panel', 44, 39, 21, 21, T.tyre),
    ellipse('mark', 44, 39, 17, 17, T.spokes),
    path('rail', 'M44 22V56M27 39H61M32 27L56 51M56 27L32 51'),
    path('line', 'M44 24A15 15 0 1 1 43.9 24', T.steelDeep),
    ellipse('mark', 44, 39, 3, 3, T.steelDeep),
    rect('panel', 54, 4, 7, 30, 3),
    path('line', 'M57 5H68', T.steelDeep),
    rect('mark', 63, 2.5, 7, 5, 2, T.tyre),
    rect('panel', 22, 18, 30, 4, 2, T.tyre),
    path('line', 'M26 22V28M48 22V28', T.steel),
    path('glint', 'M20 30H52'),
  ],
  seats: [],
};

const art = (
  front: FurnitureDrawing,
  back: FurnitureDrawing,
  side: FurnitureDrawing,
): FurnitureArt => ({
  front,
  back,
  side,
});

export const OFFICE_CARE_ART = {
  'bedside-cabinet': art(CABINET_FRONT, CABINET_BACK, CABINET_SIDE),
  'privacy-curtain': art(CURTAIN_FRONT, CURTAIN_BACK, CURTAIN_SIDE),
  'drip-stand': allSides(DRIP_STAND_VIEW),
  wheelchair: art(WHEELCHAIR_FRONT, WHEELCHAIR_BACK, WHEELCHAIR_SIDE),
} as const;
