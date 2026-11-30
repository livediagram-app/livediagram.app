// The Fish Tank (docs/specs/009-elements/fish-tank.md): a lit aquarium on a wooden stand, a drawing in the
// furniture's vocabulary (seating.ts), upright from the room's camera, which both renderers paint. It turns as the
// furniture does (furniture-facing.md "What turns"): its front shows the stand's doors and the strip light, its back
// the tank's dark backdrop, its side the tank end on. It joins OFFICE_ART (office.ts); its footprint is
// @livehuddle/avatar's. Its fish are drawn still here; they swim only in the 3D scene. Pure: no React, no DOM.

import type { FurnitureArt, FurnitureDrawing } from './seating';
import { ellipse, path, rect } from './furniture-parts';

// Fixed colours: the water, the light, the sand, the plants and the fish. The stand takes the piece's own colour.
export const AQUARIUM_TONES = {
  frame: '#2f3640',
  water: '#7fd3dc',
  deep: '#4fb3c4',
  light: '#fff7d6',
  sand: '#e8d6a8',
  pebble: '#a89f91',
  rock: '#7d7f86',
  plant: '#3fae68',
  plantDeep: '#2a8a52',
  backdrop: '#2f7f96',
  orange: '#f08a24',
  blue: '#3b82f6',
  yellow: '#facc15',
  red: '#e0443a',
  white: '#ffffff',
} as const;

const T = AQUARIUM_TONES;

/** A small fish facing left (`dir` -1) or right (1) at (x, y), in its colour, with a dark eye. */
function fish(x: number, y: number, dir: 1 | -1, colour: string) {
  const tail = x - dir * 6;
  return [
    path('mark', `M${tail} ${y}L${tail - dir * 4} ${y - 3}V${y + 3}Z`, colour),
    ellipse('mark', x, y, 5.5, 3, colour),
    ellipse('mark', x + dir * 3, y - 0.6, 0.9, 0.9, T.frame),
  ];
}

const FISH_TANK_VIEW: FurnitureDrawing = {
  width: 112,
  height: 104,
  parts: [
    ellipse('shadow', 56, 101, 52, 2.5),
    // The stand: a cabinet with two doors on short feet.
    rect('panel', 6, 62, 100, 36, 2),
    path('rail', 'M56 66V94M10 66H102'),
    rect('mark', 48, 78, 2, 6, 1, T.frame),
    rect('mark', 62, 78, 2, 6, 1, T.frame),
    path('line', 'M10 98v3M102 98v3'),
    // The tank: water in a thin dark frame, a lit lid along its top.
    rect('mark', 8, 10, 96, 52, 1.5, T.frame),
    rect('mark', 10, 14, 92, 46, 0, T.water),
    rect('mark', 10, 38, 92, 22, 0, T.deep),
    rect('mark', 6, 6, 100, 6, 2, T.frame),
    rect('mark', 14, 11, 84, 2, 1, T.light),
    // Sand, pebbles and a rock on its floor; three plants.
    path('mark', 'M10 54C30 51 70 51 102 54V60H10Z', T.sand),
    ellipse('mark', 30, 56, 3, 1.8, T.pebble),
    ellipse('mark', 76, 57, 2.5, 1.5, T.pebble),
    path('mark', 'M60 56C60 48 70 46 74 52L76 57H60Z', T.rock),
    path('mark', 'M20 56C18 46 22 38 19 28C24 36 25 46 23 56Z', T.plant),
    path('mark', 'M24 56C26 48 30 42 32 34C33 42 29 50 27 56Z', T.plantDeep),
    path('mark', 'M88 56C86 44 92 36 90 24C96 34 95 46 92 56Z', T.plant),
    // The fish, still.
    ...fish(44, 26, 1, T.orange),
    ...fish(70, 34, -1, T.blue),
    ...fish(56, 44, 1, T.yellow),
    ...fish(84, 22, -1, T.red),
    // A few bubbles and the glass's sheen.
    ellipse('mark', 36, 36, 1.2, 1.2, T.white),
    ellipse('mark', 37, 28, 0.9, 0.9, T.white),
    ellipse('mark', 35, 21, 0.7, 0.7, T.white),
    path('glint', 'M16 20V34'),
  ],
  seats: [],
};

/** A fish seen end on, from the tank's side: a round body and an eye, at (x, y) in its colour. */
function fishEndOn(x: number, y: number, colour: string) {
  return [
    ellipse('mark', x, y, 3, 2.6, colour),
    ellipse('mark', x - 1, y - 0.5, 0.8, 0.8, T.frame),
  ];
}

// Its back to you: the stand's plain back (no doors), the tank's dark backdrop filling its glass, the filter hung on
// its back wall and the lid.
const FISH_TANK_BACK: FurnitureDrawing = {
  width: 112,
  height: 104,
  parts: [
    ellipse('shadow', 56, 101, 52, 2.5),
    rect('panel', 6, 62, 100, 36, 2),
    path('rail', 'M10 66H102'),
    ellipse('mark', 22, 74, 2.5, 2.5, T.frame),
    path('line', 'M10 98v3M102 98v3'),
    rect('mark', 8, 10, 96, 52, 1.5, T.frame),
    rect('mark', 10, 14, 92, 46, 0, T.backdrop),
    rect('mark', 6, 6, 100, 6, 2, T.frame),
    rect('mark', 80, 16, 12, 22, 2, T.frame),
    path('glint', 'M16 20V34'),
  ],
  seats: [],
};

// Facing left: narrow and long, its lid running away from you down to its near end and its front cheated toward you
// down its left (the strip light and a door), the water and fish seen end on through the glass.
const FISH_TANK_SIDE: FurnitureDrawing = {
  width: 72,
  height: 116,
  parts: [
    ellipse('shadow', 37, 112, 32, 3),
    // The stand: its doors' edge down the left, its side panel.
    rect('panel', 8, 70, 14, 38, 2),
    rect('mark', 14, 84, 2, 6, 1, T.frame),
    rect('panel', 22, 70, 42, 38, 2),
    path('rail', 'M26 74H60'),
    path('line', 'M12 108v3M60 108v3'),
    // The tank's front glass, cheated down the left, and its end, deep at its back.
    rect('mark', 8, 10, 14, 60, 1.5, T.frame),
    rect('mark', 10, 14, 10, 54, 0, T.water),
    rect('mark', 10, 42, 10, 26, 0, T.deep),
    rect('mark', 22, 10, 42, 60, 1.5, T.frame),
    rect('mark', 24, 14, 38, 54, 0, T.water),
    rect('mark', 24, 42, 38, 26, 0, T.deep),
    rect('mark', 56, 14, 6, 54, 0, T.backdrop),
    rect('mark', 6, 5, 60, 7, 2, T.frame),
    rect('mark', 10, 10, 10, 2, 1, T.light),
    // Sand, a pebble, the rock and two plants.
    path('mark', 'M24 60C34 58 46 58 56 60V68H24Z', T.sand),
    path('mark', 'M10 62C14 60 18 60 20 62V68H10Z', T.sand),
    ellipse('mark', 30, 63, 2.5, 1.5, T.pebble),
    path('mark', 'M40 62C40 56 47 54 50 58L52 63H40Z', T.rock),
    path('mark', 'M28 62C26 52 30 44 27 34C32 42 33 52 31 62Z', T.plant),
    path('mark', 'M50 60C52 52 53 48 55 42C56 48 54 54 53 60Z', T.plantDeep),
    // The fish end on, swimming toward you and away.
    ...fishEndOn(36, 28, T.orange),
    ...fishEndOn(46, 36, T.blue),
    ...fishEndOn(38, 48, T.yellow),
    ...fishEndOn(15, 30, T.red),
    ellipse('mark', 44, 46, 1.2, 1.2, T.white),
    ellipse('mark', 45, 40, 0.9, 0.9, T.white),
    ellipse('mark', 44, 22, 0.7, 0.7, T.white),
    path('glint', 'M12 18V32'),
  ],
  seats: [],
};

/** The pieces this module draws, for OFFICE_ART: the Fish Tank's front, back and side. */
export const OFFICE_AQUARIUM_ART = {
  'fish-tank': { front: FISH_TANK_VIEW, back: FISH_TANK_BACK, side: FISH_TANK_SIDE },
} satisfies Record<string, FurnitureArt>;
