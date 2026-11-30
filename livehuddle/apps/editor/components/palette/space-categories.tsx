'use client';

// The Space categories (docs/specs/010-palette/palette-top-level-categories.md "The Space categories"): the pieces a
// Space is built from, one top-level palette category per question somebody building one asks. This list is the one
// place a Space category is defined: its id, the `tileGroup` its tiles carry, its names and its glyph. The category
// catalogue (PALETTE_CATEGORIES), the tile-to-category map (COLLABORATE_CATEGORY_GROUPS), the meeting layout
// (palette-layouts) and the flyout's taglines all read it, so a new category is one entry here.
//
// A new piece of furniture joins its category by carrying the group (`tileGroup: 'office'` on its tile in
// palette-tile-defs.tsx), and lands in catalogue order. A category with no tiles yet is left off the palette rather
// than opening onto nothing.
//
// No component imports beyond glyphs, so the identity list can import it without pulling in a category body.

import { Glyph, MoveGroupIcon, Prims } from '@livehuddle/ui';
import {
  lucideBriefcase,
  lucideBus,
  lucideGamepad2,
  lucideHouse,
  lucidePanelsTopLeft,
  lucideTicket,
  lucideTreePine,
  lucideWine,
} from '@liveworkspace/icons/lucide';
import { ScreenIcon } from './palette-icons-meeting';

export type SpaceTileGroup =
  | 'rooms'
  | 'office'
  | 'home'
  | 'bar'
  | 'garden'
  | 'street'
  | 'venues'
  | 'fun'
  | 'meeting'
  | 'travel';

export type SpaceCategory = {
  id: `collab-${SpaceTileGroup}`;
  tileGroup: SpaceTileGroup;
  // One word: the category bar names every category in one (docs/specs/007-editor/toolbar-layout.md).
  label: string;
  // The picker's blurb.
  description: string;
  // The line under the flyout's name, short enough for one line.
  tagline: string;
  icon: React.ReactNode;
  // The palette band it sits in, when not the Build band (BUILD_BAND): the bar draws a divider between bands.
  band?: number;
};

// The bands the Space categories sit in: the places a Space is built from (Rooms to Garden), then what happens in
// them (Fun, Meet, Travel), a divider between (palette-top-level-categories.md "The strip's order").
export const BUILD_BAND = 6;
export const ACTIVITY_BAND = 7;

const lucide = (prims: Parameters<typeof Prims>[0]['prims']) => (
  <Glyph size={18} units={24}>
    <Prims prims={prims} />
  </Glyph>
);

/** The Space categories, in palette order (docs/specs/010-palette/palette-top-level-categories.md "The strip's
 *  order"): building the floor first, then Travel apart. */
export const SPACE_CATEGORIES: readonly SpaceCategory[] = [
  {
    id: 'collab-rooms',
    tileGroup: 'rooms',
    label: 'Rooms',
    description:
      'What a floor is laid out with: rooms (solid or glass), the Room Builder, walls, corridors, doors, windows, a fence and rugs.',
    tagline: 'Lay out the floor: rooms, walls and doors.',
    icon: lucide(lucidePanelsTopLeft),
  },
  {
    id: 'collab-office',
    tileGroup: 'office',
    label: 'Office',
    description:
      'Where people work: a chair, desks (hot, standing and reception), meeting and long tables, an office pod, a phone booth, a nap pod, cubicle dividers, a printer, a copier, lockers, a coat rack, shelves, plants, lamps, a water cooler, a coffee machine and a vending machine.',
    tagline: 'Desks, pods and the kit an office runs on.',
    icon: lucide(lucideBriefcase),
  },
  {
    id: 'collab-home',
    tileGroup: 'home',
    label: 'Home',
    description:
      'The rooms of a home: a lounge with a Lounge Sofa, a bean bag, a reading nook, a bed, a fireplace, lamps, a fish tank and a pet bed; a kitchen; a bathroom; a gym corner with a treadmill and a weight bench; and care for a ward: a hospital bed, a bedside cabinet, a privacy curtain, a drip stand and a wheelchair.',
    tagline: 'A lounge, a kitchen, a bathroom, a gym and care.',
    icon: lucide(lucideHouse),
  },
  {
    // The bar and its music (docs/specs/009-elements/social-pieces.md). The wine glass is the glyph Start a Space's
    // Recreation templates wear.
    id: 'collab-bar',
    tileGroup: 'bar',
    label: 'Bar',
    description:
      'A bar with stools, a drinks cabinet and a drinks fridge, a jukebox and a karaoke mic.',
    tagline: 'A drink, a song, a stool at the bar.',
    icon: lucide(lucideWine),
  },
  {
    id: 'collab-garden',
    tileGroup: 'garden',
    label: 'Garden',
    description:
      'The outdoors: plants, trees, a team garden, paths, grass, low fences, street lamps, lampposts, festoon lights, bollard lights, lanterns, garden torches, benches, a picnic table, a hammock, a parasol, a fountain, a pond, a river, a bridge, a swimming pool and a campfire.',
    tagline: 'Take the meeting outside.',
    icon: lucide(lucideTreePine),
  },
  {
    // The owner (2026-11-30): "split Street from Garden into a parent category, give it a good short name".
    id: 'collab-street',
    tileGroup: 'street',
    label: 'Street',
    description:
      'Out on the street: a road, a train line and platform, a bus stop, a food truck, a car park and a bike rack.',
    tagline: 'Roads, rails and somewhere to park.',
    icon: lucide(lucideBus),
  },
  {
    // The owner (2026-11-30): "Stage, Pillar, Column should move to a new category called Venues"
    // (docs/specs/009-elements/venue-pieces.md).
    id: 'collab-venues',
    tileGroup: 'venues',
    label: 'Venues',
    description:
      'A hall, a theatre or a conference: a stage with curtains, a podium, pillars and columns.',
    tagline: 'A stage, a podium and the hall round them.',
    icon: lucide(lucideTicket),
  },
  {
    // Fun opens the second band: what people do in a Space, not what it is built from.
    id: 'collab-fun',
    tileGroup: 'fun',
    label: 'Fun',
    description:
      'Games to play together: ping-pong, pool and foosball tables, an arcade machine, a dartboard, a chess table and balloons.',
    tagline: 'A game between meetings.',
    icon: lucide(lucideGamepad2),
    band: ACTIVITY_BAND,
  },
  {
    // The meeting pieces (docs/specs/009-elements/screen-and-room-sign.md, timer-and-stopwatch.md).
    id: 'collab-meeting',
    tileGroup: 'meeting',
    label: 'Meet',
    description:
      'What a meeting room and a team need: a screen on the wall, a sign by its door, a notice board, boards showing files from the other apps, a clock, a calendar wall, a suggestion box, a team photo wall, a poster, a timer and a stopwatch.',
    tagline: 'Share on the wall, knock at the door.',
    icon: <ScreenIcon size={18} />,
    band: ACTIVITY_BAND,
  },
  {
    // Travel's pieces take people somewhere rather than furnish a place: last.
    id: 'collab-travel',
    tileGroup: 'travel',
    label: 'Travel',
    description:
      'What takes people somewhere: a portal, a bring-focus button, an avatar pad, a directory, a signpost, an elevator and stairs.',
    tagline: 'What takes people somewhere.',
    icon: <MoveGroupIcon />,
    band: ACTIVITY_BAND,
  },
];
