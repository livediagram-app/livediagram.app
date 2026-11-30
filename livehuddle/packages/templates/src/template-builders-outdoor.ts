// The Outdoor Spaces (docs/specs/012-collaboration/virtual-office-template.md "Spaces"): a Garden Retreat and a City
// Park, open-air floors of Grass and Garden Paths with Trees and Outdoor Plants, built with spacePlan's open pieces
// (template-office-parts.ts): the lawn and the paths lie under everything, a room (the Garden Retreat's summer house)
// over them. With no walls round them, a Garden Fence or the trees hold the edge, and the Avatar Pad waits under the
// gate or the path, so walking in is walking up it.
//
// Drawn at their final size for the 3D view (virtual-office-template.md "Laid out for the 3D view"): paths wide enough
// to walk two abreast, seats turned to the view, the fire or each other.
//
// Dressed by the immersive pass (docs/specs/012-collaboration/immersive-templates-more.md "Garden Retreat", "City
// Park"): a stream with a Bridge, a glass Greenhouse, a Fountain plaza, tree species, and lights by place
// (outdoor-lights.md): Lanterns at water and bridges, Bollard Lights down a garden path, Lampposts in a park, Festoon
// Lights behind seats, Street Lamps only by the Road.
//
// Each builder is pure: it takes a centre (cx, cy) and returns a fresh Element[], floors first.

import type { Element } from '@livehuddle/document';
import { arrival } from './template-arrival';
import {
  SPACE_BELOW,
  SPACE_HEAD,
  spacePlan,
  type OfficePiece,
  type OfficeRoom,
} from './template-office-parts';
import { against, standAt } from './template-3d-place';
import { hangSized, pairAcross, treeOf } from './template-place-parts';

// A garden fence or path of the given size: they are drawn to their own size, never aspect locked.
const run = (
  kind: 'garden-fence' | 'garden-path',
  x: number,
  y: number,
  w: number,
  h: number,
): OfficePiece => ({ kind, x, y, w, h });

// A path two characters wide, side by side with room to pass.
const PATH = 112;
const FENCE = 28;
// A Door's width: a path up to one is no wider than its doorway.
const DOOR_PATH = 96;

// How far from a round plaza's middle a path `w` wide running into it ends: where its straight sides meet the rim.
const plazaIn = (d: number, w: number) => Math.sqrt((d / 2) ** 2 - (w / 2) ** 2) - w / 2;

// --- Garden Retreat ----------------------------------------------------------------

// Grown about a quarter from 1600 x 1000 (immersive-templates-more.md "Garden Retreat").
const GARDEN_W = 2000;
const GARDEN_H = 1250;
const MID = GARDEN_W / 2;
const GATE_FROM = MID - 100;
const GATE_TO = MID + 100;
const HOUSE = { x: MID - 280, y: 60, w: 560, h: 480 };
// The glass Greenhouse on the lawn to the right of the Summer House.
const GREEN = { x: 1420, y: 40, w: 480, h: 340 };
// The round plaza where the paths cross, its Fountain in the middle; the cross path's two arms run out from it, to the
// Bench by the pond and to the Benches round the Campfire.
const PLAZA = { x: MID, y: 740, d: 280 };
const CROSS_Y = PLAZA.y - PATH / 2;
const LEFT_END = 300;
const RIGHT_END = 1500;
// The stream across the garden below the plaza, the path down to the gate carried over it on a Bridge.
const STREAM = { y: 1000, h: 120 };
const BRIDGE = { y: STREAM.y - 20, h: STREAM.h + 40 };
const FIRE = { x: RIGHT_END + 170, y: PLAZA.y };

const greenhouse = { w: GREEN.w, h: GREEN.h };

export function buildGardenRetreat(cx: number, cy: number): Element[] {
  const width = GARDEN_W;
  const height = SPACE_HEAD + GARDEN_H + SPACE_BELOW;
  const x0 = cx - width / 2;
  const y0 = cy - height / 2;
  const down = MID - PATH / 2;
  const open: OfficePiece[] = [
    { kind: 'grass', x: 0, y: 0, w: GARDEN_W, h: GARDEN_H },
    // The path from the Summer House's door down into the plaza (as wide as the doorway it leads from), the cross
    // path's two arms, the path on down to the Bridge and from it to the gate, then the plaza over their ends.
    run(
      'garden-path',
      MID - DOOR_PATH / 2,
      HOUSE.y + HOUSE.h,
      DOOR_PATH,
      PLAZA.y - plazaIn(PLAZA.d, DOOR_PATH) - HOUSE.y - HOUSE.h,
    ),
    run('garden-path', LEFT_END, CROSS_Y, MID - plazaIn(PLAZA.d, PATH) - LEFT_END, PATH),
    run(
      'garden-path',
      MID + plazaIn(PLAZA.d, PATH),
      CROSS_Y,
      RIGHT_END - MID - plazaIn(PLAZA.d, PATH),
      PATH,
    ),
    run(
      'garden-path',
      down,
      PLAZA.y + plazaIn(PLAZA.d, PATH),
      PATH,
      BRIDGE.y - PLAZA.y - plazaIn(PLAZA.d, PATH),
    ),
    run('garden-path', down, BRIDGE.y + BRIDGE.h, PATH, GARDEN_H - BRIDGE.y - BRIDGE.h),
    {
      kind: 'garden-path',
      x: PLAZA.x - PLAZA.d / 2,
      y: PLAZA.y - PLAZA.d / 2,
      w: PLAZA.d,
      h: PLAZA.d,
    },
    // The stream from fence to fence, and the Bridge over it (water-and-transport.md).
    { kind: 'river', x: 0, y: STREAM.y, w: GARDEN_W, h: STREAM.h },
    { kind: 'bridge', x: down, y: BRIDGE.y, w: PATH, h: BRIDGE.h },
    run('garden-fence', 0, 0, GARDEN_W, FENCE),
    run('garden-fence', 0, FENCE, FENCE, GARDEN_H - 2 * FENCE),
    run('garden-fence', GARDEN_W - FENCE, FENCE, FENCE, GARDEN_H - 2 * FENCE),
    run('garden-fence', 0, GARDEN_H - FENCE, GATE_FROM, FENCE),
    run('garden-fence', GATE_TO, GARDEN_H - FENCE, GARDEN_W - GATE_TO, FENCE),
    standAt('fountain', PLAZA.x, PLAZA.y),
    // Trees round the lawn, a Hammock slung between the first two, a birch beside them.
    treeOf('oak', 110, 150),
    standAt('hammock', 250, 170),
    treeOf('birch', 400, 200),
    standAt('outdoor-plant', HOUSE.x - 80, 300),
    standAt('outdoor-plant', HOUSE.x + HOUSE.w + 80, 300),
    // The Team Garden on the lawn above the left arm (gathering-pieces.md "Team Garden").
    standAt('garden-bed', 540, 540),
    // The pond under the trees, the Bench at the end of the left arm looking over it, the dog's bed beside it, a
    // Lantern either side of the pond's edge (outdoor-lights.md).
    { kind: 'pond', x: 60, y: 320, w: 280, h: 140 },
    standAt('bench', 200, 600, 's'),
    standAt('pet-bed', 360, 560),
    standAt('lantern', 370, 340),
    standAt('lantern', 370, 450),
    // Two Benches facing each other across the Campfire at the end of the right arm, Festoon Lights strung behind.
    standAt('bench', FIRE.x - 110, FIRE.y, 'w'),
    standAt('campfire', FIRE.x, FIRE.y),
    standAt('bench', FIRE.x + 110, FIRE.y, 'e'),
    standAt('festoon-lights', FIRE.x, FIRE.y - 140),
    // On the lawn below the left arm: a Picnic Table under a Garden Umbrella and a Chess Table.
    standAt('picnic-table', 400, 900),
    standAt('garden-umbrella', 580, 955),
    standAt('chess-table', 760, 900),
    // Below the right arm: the Signpost, two cherries and a willow at the water.
    standAt('signpost', 1180, 940, 'n', { label: 'Summer House' }),
    treeOf('cherry', 1320, 970),
    treeOf('willow', 1620, 960),
    treeOf('cherry', 1860, 920),
    // Bollard Lights down the path from the plaza to the Bridge and on to the gate, a Lantern at each corner of the
    // Bridge.
    ...pairAcross('bollard-light', MID, 900, PATH / 2 + 24),
    ...pairAcross('bollard-light', MID, 1200, PATH / 2 + 24),
    ...pairAcross('lantern', MID, BRIDGE.y - 12, PATH / 2 + 26),
    ...pairAcross('lantern', MID, BRIDGE.y + BRIDGE.h + 16, PATH / 2 + 26),
    // Below the stream: a willow by the water, planters by the gate.
    treeOf('willow', 300, 1190),
    standAt('outdoor-plant', GATE_FROM - 70, GARDEN_H - 70),
    standAt('outdoor-plant', GATE_TO + 70, GARDEN_H - 70),
  ];
  const house = { w: HOUSE.w, h: HOUSE.h };
  const rooms: OfficeRoom[] = [
    {
      name: 'Summer House',
      ...HOUSE,
      door: 's',
      windows: [
        { side: 'w', at: 240 },
        { side: 'e', at: 240 },
      ],
      pieces: [
        { kind: 'meeting-table', x: 164, y: 150 },
        standAt('table-lamp', 280, 234),
        // A Small Diagram Board on the back wall right of the table (docs/specs/009-elements/app-boards.md), a
        // Bookshelf on the back wall and a Floor Lamp in the corner.
        hangSized('diagram-board', 'n', 430, house, 'small'),
        against('bookshelf', 'n', 100, house),
        standAt('floor-lamp', 50, HOUSE.h - 60),
        against('plant', 's', 60, house),
        against('plant', 's', HOUSE.w - 60, house),
      ],
    },
    {
      // The glass Greenhouse: two Team Gardens growing inside, plants along its walls, a Bench to sit among them and a
      // Floor Lamp in the corner.
      name: 'Greenhouse',
      ...GREEN,
      door: 's',
      glass: true,
      pieces: [
        standAt('garden-bed', 140, 110),
        standAt('garden-bed', GREEN.w - 140, 110),
        against('plant', 'w', 230, greenhouse),
        against('plant', 'e', 230, greenhouse),
        against('plant', 's', 60, greenhouse),
        against('plant', 's', GREEN.w - 60, greenhouse),
        standAt('bench', GREEN.w / 2, 205, 's'),
        standAt('floor-lamp', 40, GREEN.h - 50),
      ],
    },
  ];
  return spacePlan(
    x0,
    y0,
    rooms,
    // On the lawn beside the Summer House, off the paths.
    arrival({ x: x0 + HOUSE.x + HOUSE.w + 70, y: y0 + SPACE_HEAD + 540 }),
    open,
  );
}

// --- City Park ---------------------------------------------------------------------

// Grown from 1600 x 1000 (immersive-templates-more.md "City Park"), a Road along the top.
const PARK_W = 2200;
const PARK_H = 1300;
const ROAD_H = 136;
// The park's lawn below the Road and the pavement strip of grass between them.
const PARK_TOP = ROAD_H + 140;
const PARK_MID_X = PARK_W / 2;
const PARK_MID_Y = 720;
const PARK_PLAZA = 380;
// How far from the plaza's middle a path running into it ends.
const PLAZA_IN = plazaIn(PARK_PLAZA, PATH);
// The bandstand on the lawn at the bottom right.
const BANDSTAND = { x: 1500, y: 930 };

export function buildCityPark(cx: number, cy: number): Element[] {
  const width = PARK_W;
  const height = SPACE_HEAD + PARK_H + SPACE_BELOW;
  const x0 = cx - width / 2;
  const y0 = cy - height / 2;
  const open: OfficePiece[] = [
    { kind: 'grass', x: 0, y: 0, w: PARK_W, h: PARK_H },
    // Two paths crossing the park, meeting at the round plaza, the one down from the Road starting at its kerb.
    run('garden-path', 0, PARK_MID_Y - PATH / 2, PARK_MID_X - PLAZA_IN, PATH),
    run(
      'garden-path',
      PARK_MID_X + PLAZA_IN,
      PARK_MID_Y - PATH / 2,
      PARK_W - PARK_MID_X - PLAZA_IN,
      PATH,
    ),
    run('garden-path', PARK_MID_X - PATH / 2, ROAD_H, PATH, PARK_MID_Y - PLAZA_IN - ROAD_H),
    run(
      'garden-path',
      PARK_MID_X - PATH / 2,
      PARK_MID_Y + PLAZA_IN,
      PATH,
      PARK_H - PARK_MID_Y - PLAZA_IN,
    ),
    run(
      'garden-path',
      PARK_MID_X - PARK_PLAZA / 2,
      PARK_MID_Y - PARK_PLAZA / 2,
      PARK_PLAZA,
      PARK_PLAZA,
    ),
    // The Road along the top edge (road.md), a Bus Stop and a Food Truck beside it for lunch, a Street Lamp either
    // side of the path in (outdoor-lights.md: a Street Lamp by a road), a Bike Rack by the stop.
    { kind: 'road', x: 0, y: 0, w: PARK_W, h: ROAD_H },
    standAt('bus-stop', PARK_MID_X + 300, ROAD_H + 56),
    standAt('food-truck', PARK_MID_X - 340, ROAD_H + 64),
    standAt('bike-rack', PARK_MID_X + 520, ROAD_H + 50),
    standAt('street-lamp', PARK_MID_X - 120, ROAD_H + 30),
    standAt('street-lamp', PARK_MID_X + 120, ROAD_H + 30),
    standAt('fountain', PARK_MID_X, PARK_MID_Y),
    // Two Benches on the plaza beside the fountain, facing each other across the path.
    standAt('bench', PARK_MID_X - 130, PARK_MID_Y - 120, 'n'),
    standAt('bench', PARK_MID_X - 130, PARK_MID_Y + 120, 's'),
    // The bandstand, two Benches side by side in front of it facing it, Balloons either side of it.
    { kind: 'stage', ...BANDSTAND, stageCameras: true },
    ...[BANDSTAND.x + 130, BANDSTAND.x + 280].map((x) =>
      standAt('bench', x, BANDSTAND.y + 235, 's'),
    ),
    standAt('balloons', BANDSTAND.x - 50, BANDSTAND.y + 90),
    standAt('balloons', BANDSTAND.x + 410, BANDSTAND.y + 90),
    // The top left: a Ping-Pong Table and two Chess Tables for park chess among the trees.
    treeOf('oak', 90, PARK_TOP + 40),
    standAt('ping-pong-table', 380, PARK_TOP + 80),
    standAt('chess-table', 760, PARK_TOP + 124),
    standAt('chess-table', 560, PARK_TOP + 264),
    treeOf('maple', 200, PARK_TOP + 280),
    // The top right: a Hammock under the corner trees, the community garden's two Team Gardens and a Signpost.
    treeOf('oak', PARK_W - 90, PARK_TOP + 40),
    standAt('hammock', PARK_W - 260, PARK_TOP + 110),
    treeOf('cherry', PARK_W - 420, PARK_TOP + 40),
    standAt('garden-bed', 1440, PARK_TOP + 120),
    standAt('garden-bed', 1440, PARK_TOP + 240),
    standAt('signpost', 1260, PARK_TOP + 240, 'n', { label: 'Bandstand' }),
    treeOf('maple', PARK_W - 160, 560),
    // The bottom left: three Picnic Tables in a row, a Garden Umbrella between each two, Festoon Lights strung
    // behind them.
    ...[160, 480, 800].map((x) => standAt('picnic-table', x, 1010)),
    ...[320, 640].map((x) => standAt('garden-umbrella', x, 1010)),
    standAt('festoon-lights', 320, 870),
    standAt('festoon-lights', 640, 870),
    // The pond with its ducks, on the lawn by the cross path, a cherry beside it.
    { kind: 'pond', x: 1640, y: 440, w: 260, h: 150 },
    treeOf('cherry', 1960, 480),
    treeOf('cherry', 1330, 960),
    // Lampposts either side of the plaza along the cross path and one by the path down to the bridge
    // (outdoor-lights.md), a Signpost by it to the River.
    standAt('lamppost', 500, PARK_MID_Y - PATH / 2 - 16),
    standAt('lamppost', PARK_W - 500, PARK_MID_Y - PATH / 2 - 16),
    standAt('lamppost', PARK_MID_X - PATH / 2 - 50, 1120),
    standAt('signpost', PARK_MID_X - 230, 1200, 'n', { label: 'River' }),
    standAt('outdoor-plant', 60, 870),
    standAt('outdoor-plant', 60, 1240),
    // The park runs down to a River, the main path carried over it on a Bridge, a willow either side of the bridge
    // on the bank (docs/specs/009-elements/water-and-transport.md).
    treeOf('willow', PARK_MID_X - 220, PARK_H - 40),
    treeOf('willow', PARK_MID_X + 400, PARK_H - 40),
    { kind: 'river', x: 0, y: PARK_H + 6, w: PARK_W, h: 150 },
    { kind: 'bridge', x: PARK_MID_X - PATH / 2, y: PARK_H, w: PATH, h: 180 },
  ];
  return spacePlan(
    x0,
    y0,
    [],
    // On the grass beside the path up into the park from the bottom.
    arrival({ x: cx + 190, y: y0 + SPACE_HEAD + PARK_H - 150 }),
    open,
  );
}
