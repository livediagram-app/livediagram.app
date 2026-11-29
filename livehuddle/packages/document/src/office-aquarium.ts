// The Fish Tank (docs/specs/009-elements/fish-tank.md): a lit aquarium on a wooden stand, a drawing in the
// furniture's vocabulary (seating.ts), upright from the room's camera, which both renderers paint. It reads the same
// from every side. It joins OFFICE_ART (office.ts); its footprint is @livehuddle/avatar's. Its fish are drawn still
// here; they swim only in the 3D scene. Pure: no React, no DOM.

import type { FurnitureArt, FurnitureDrawing } from './seating';
import { allSides, ellipse, path, rect } from './furniture-parts';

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

/** The pieces this module draws, for OFFICE_ART: the Fish Tank reads the same from every side. */
export const OFFICE_AQUARIUM_ART = {
  'fish-tank': allSides(FISH_TANK_VIEW),
} satisfies Record<string, FurnitureArt>;
