// The Hospital (docs/specs/012-collaboration/new-space-templates.md "Hospital"): a small hospital ward a clinical team
// meets in. In at the gate past the Directory, up the front walk through the garden to the front door, into the
// Reception with its waiting area, front desk and coffee point, then straight on into the Main Corridor with the Nurses'
// Station in its middle. Four Patient Rooms and the Restrooms open off the corridor's top side, the Consultation Room
// and the Staff Room off its bottom side either side of the Reception. Tiles underfoot.
//
// Built as a Venue's site is (virtual-office-template.md "Venues"): every room closed, one Door each, a Room Sign by
// it, the Directory just inside the gate at the plan's bottom middle and the Avatar Pad up in the Reception. Drawn at its
// final size for the 3D view (virtual-office-template.md "Laid out for the 3D view"): rooms side by side share a wall,
// wall pieces stand flush on a wall facing in, seats face what they are for, a lamp in every room someone sits in and
// the garden lit along its walk (immersive-templates.md "Light indoors", "Light outdoors").
//
// Pure: it takes a centre (cx, cy) and returns a fresh Element[], floors first.

import type { Element } from '@livehuddle/document';
import type { OfficePiece } from './template-office-parts';
import type { TemplateNote } from './template-notes';
import { campusPlan, run, type IndoorRoom } from './template-campus-parts';
import { against, besideX, belowY, sofaOnRug, standAt } from './template-3d-place';
import { hangSized, lineDown, padAt, treeOf } from './template-place-parts';
import { withBackSigns } from './template-new-parts';

// The top row: four Patient Rooms and the Restrooms side by side, their doors onto the corridor below.
const PATIENT = { w: 560, h: 560 };
const TOP_Y = 75;
const PATIENT_XS = [0, 1, 2, 3].map((i) => 75 + i * (PATIENT.w - 10));
const RESTROOMS = { x: 75 + 4 * (PATIENT.w - 10), y: TOP_Y, w: 420, h: PATIENT.h };
const CORRIDOR_X = 75;
const CORRIDOR = {
  x: CORRIDOR_X,
  y: belowY({ y: TOP_Y, h: PATIENT.h }),
  w: RESTROOMS.x + RESTROOMS.w - CORRIDOR_X,
  h: 440,
};
// The bottom row: the Consultation Room, the Reception in the middle of the plan, the Staff Room.
const ROW_Y = belowY(CORRIDOR);
const CONSULT = { x: 75, y: ROW_Y, w: 820, h: 600 };
const RECEPTION = { x: besideX(CONSULT), y: ROW_Y, w: 1000, h: 600 };
const STAFF = {
  x: besideX(RECEPTION),
  y: ROW_Y,
  w: CORRIDOR.x + CORRIDOR.w - besideX(RECEPTION),
  h: 600,
};
// The front garden below the building, the gate at its bottom middle.
const GARDEN_Y = ROW_Y + RECEPTION.h;
const W = CORRIDOR.x + CORRIDOR.w + 75;
const H = GARDEN_Y + 520;

// Where each Door stands along its wall. The front door and the Reception's door onto the corridor line up on the
// plan's middle, so the way in runs straight from the gate to the Nurses' Station.
const PATIENT_DOOR = 430;
const MIDDLE = W / 2;
const FRONT_DOOR = MIDDLE - RECEPTION.x;
const CORRIDOR_DOOR = MIDDLE - CORRIDOR.x;
// The front walk, two characters wide, from the front door down to the gate.
const PATH = 112;

const WARD_NOTES: readonly TemplateNote[] = [
  {
    title: 'Ward round',
    text: 'Ward round at nine from the Nurses’ Station. Walk up to a bed to talk to whoever is resting there; the room keeps it between you.',
    color: 'blue',
  },
  {
    title: 'Visiting hours',
    text: 'Visitors are welcome from two until eight. Wait in Reception and the front desk will walk you through.',
    color: 'green',
  },
];
const STAFF_NOTES: readonly TemplateNote[] = [
  {
    title: 'Handover',
    text: 'Handover at seven, morning and evening, round the table here. Each patient: how they are, what changed, what is next.',
    color: 'yellow',
  },
  {
    title: 'Take your break',
    text: 'Coffee is in the kitchen corner and the sofa is yours. Nobody is paged in here.',
    color: 'pink',
  },
];

// Where a Patient Room's Hospital Bed stands along its back wall (its middle), and its width
// (docs/specs/009-elements/care-pieces.md): the Privacy Curtain runs down its left side with the Drip Stand at its head
// between them, the Bedside Cabinet stands at its right and the visitor's chair beyond.
const BED_W = 124;
const BED_AT = 210;
const BED_LEFT = BED_AT - BED_W / 2;
const BED_RIGHT = BED_AT + BED_W / 2;
// The curtain's run, down from the back wall's face (35 px into the room) the bed's length.
const CURTAIN_X = BED_LEFT - 56;
const CURTAIN_Y = 36 + 92;

const patientRoom = (n: number, x: number): IndoorRoom => {
  const box = PATIENT;
  return {
    name: `Patient Room ${n}`,
    x,
    y: TOP_Y,
    ...box,
    indoor: true,
    door: { side: 's', at: PATIENT_DOOR, sign: -1 },
    windows: [{ side: 'n', at: 370 }],
    pieces: [
      // The Hospital Bed with its head on the back wall, the Privacy Curtain drawn along its left side, the Drip Stand
      // at its head between them, the Bedside Cabinet at its right, a visitor's chair an aisle beyond it, a Floor Lamp
      // on the side wall past the curtain's end for the evening and a Clock on the wall.
      against('bed', 'n', BED_AT, box, { variant: 'hospital' }),
      standAt('privacy-curtain', CURTAIN_X, CURTAIN_Y, 'w'),
      standAt('drip-stand', BED_LEFT - 24, 64),
      against('bedside-cabinet', 'n', BED_RIGHT + 30, box),
      { kind: 'chair', x: BED_RIGHT + 120, y: 150, facing: 'n' },
      against('floor-lamp', 'w', 300, box),
      against('world-clock', 'w', 380, box),
      // The washbasin on the side wall, a plant by the door.
      against('washbasin', 'e', 200, box),
      against('plant', 'e', 330, box),
    ],
  };
};

const rooms = (): IndoorRoom[] => [
  {
    name: 'Consultation Room',
    ...CONSULT,
    indoor: true,
    door: { side: 'n', at: 600, sign: -1 },
    windows: [
      { side: 's', at: 300 },
      { side: 'w', at: 480 },
    ],
    pieces: [
      // The doctor's desk with its Desk Lamp and a monitor on the wall behind, two chairs drawn up to its front for the
      // patient and whoever came with them.
      { kind: 'desk', x: 400, y: 240, facing: 'n' },
      { kind: 'desk-lamp', x: 486, y: 244 },
      hangSized('screen', 'n', 460, CONSULT, 'monitor'),
      { kind: 'chair', x: 384, y: 352, facing: 's' },
      { kind: 'chair', x: 464, y: 352, facing: 's' },
      // The examination couch along the side wall, the washbasin and a Bookshelf across from it.
      against('bed', 'w', 260, CONSULT),
      against('washbasin', 'e', 180, CONSULT),
      against('bookshelf', 'e', 400, CONSULT),
      against('floor-lamp', 'w', 380, CONSULT),
      against('plant', 's', 700, CONSULT),
    ],
  },
  {
    name: 'Reception',
    ...RECEPTION,
    indoor: true,
    door: { side: 's', at: FRONT_DOOR, sign: 1 },
    windows: [{ side: 's', at: 150 }],
    pieces: [
      // The waiting area on the left: two rows of chairs facing the Screen on the wall, an aisle between them, a
      // Floor Lamp and the Fish Tank behind.
      hangSized('screen', 'n', 196, RECEPTION),
      ...[230, 434].flatMap((y) => [120, 196, 272].map((x) => standAt('chair', x, y, 's'))),
      against('floor-lamp', 'n', 340, RECEPTION),
      against('fish-tank', 's', 330, RECEPTION),
      // The front desk on the right, facing the way in, and the coffee point behind it: two Kitchen Counters along
      // the back wall with the Coffee Machine on one (a hospital's coffee point, not a bar of bottles).
      standAt('reception-desk', 760, 420, 'n'),
      against('kitchen-counter', 'n', 784, RECEPTION),
      against('kitchen-counter', 'n', 896, RECEPTION),
      standAt('coffee-machine', 896, 62, 'n'),
      // A Wheelchair waiting by the way in, clear of the walk to the front desk.
      standAt('wheelchair', 400, 470, 'n'),
      against('water-cooler', 'e', 300, RECEPTION),
      against('vending-machine', 'e', 520, RECEPTION),
      against('floor-lamp', 's', 640, RECEPTION),
      against('plant', 's', 900, RECEPTION),
    ],
  },
  {
    name: 'Staff Room',
    ...STAFF,
    indoor: true,
    door: { side: 'n', at: 300, sign: 1 },
    windows: [
      { side: 'e', at: 200 },
      { side: 's', at: 400 },
    ],
    pieces: [
      // The kitchen along the back wall: a Fridge, two Kitchen Counters with the Coffee Machine and a Microwave on
      // them, and a Kitchen Sink.
      against('fridge', 'n', 420, STAFF),
      against('kitchen-counter', 'n', 512, STAFF),
      standAt('coffee-machine', 512, 62, 'n'),
      against('kitchen-counter', 'n', 624, STAFF),
      standAt('microwave', 624, 62, 'n'),
      against('kitchen-sink', 'n', 736, STAFF),
      // A Sofa on a rug to put your feet up, the handover table (its seats its own) with its lamp, Lockers and the staff
      // Notice Board.
      ...sofaOnRug('w', 300, STAFF),
      against('floor-lamp', 'w', 130, STAFF),
      { kind: 'meeting-table', x: 380, y: 300 },
      { kind: 'table-lamp', x: 552, y: 330 },
      against('notice-board', 'e', 420, STAFF, { notes: STAFF_NOTES }),
      against('lockers', 's', 650, STAFF),
    ],
  },
  {
    name: 'Main Corridor',
    ...CORRIDOR,
    indoor: true,
    // Its door from the Reception, below; every other room opens onto it.
    door: { side: 's', at: CORRIDOR_DOOR, sign: 1 },
    pieces: [
      // The Nurses' Station in the middle of the ward: its desk facing the way in, a monitor and the ward's Notice
      // Board on the wall behind it.
      standAt('reception-desk', 1180, 200, 'n'),
      hangSized('screen', 'n', 1180, CORRIDOR, 'monitor'),
      against('notice-board', 'n', 1350, CORRIDOR, { notes: WARD_NOTES }),
      // Along the corridor, clear of every door: a Water Cooler, the Clock, Floor Lamps so it glows at night, plants
      // at both ends.
      against('water-cooler', 'n', 220, CORRIDOR),
      against('floor-lamp', 'n', 650, CORRIDOR),
      against('world-clock', 'n', 1700, CORRIDOR),
      // A Wheelchair parked against the wall between the Floor Lamp and Patient Room 4's door.
      against('wheelchair', 'n', 1940, CORRIDOR),
      against('floor-lamp', 'n', 1800, CORRIDOR),
      against('floor-lamp', 'n', 2250, CORRIDOR),
      against('plant', 'w', 220, CORRIDOR),
      against('plant', 'e', 220, CORRIDOR),
    ],
  },
  ...PATIENT_XS.map((x, i) => patientRoom(i + 1, x)),
  {
    name: 'Restrooms',
    ...RESTROOMS,
    indoor: true,
    door: { side: 's', at: 210, sign: 1 },
    windows: [{ side: 'e', at: 160 }],
    pieces: [
      against('toilet-cubicle', 'n', 80, RESTROOMS),
      against('toilet-cubicle', 'n', 190, RESTROOMS),
      against('washbasin', 'e', 300, RESTROOMS),
      against('washbasin', 'e', 400, RESTROOMS),
      against('hand-dryer', 'e', 480, RESTROOMS),
    ],
  },
];

// The front garden: the lawn, the front walk from the gate to the front door, the Directory at the gate, a Fountain
// with Benches either side of it on one side of the walk and the Team Garden on the other, trees, Lanterns at the front
// door and Bollard Lights down the walk.
const garden = (): OfficePiece[] => [
  { kind: 'grass', x: 0, y: GARDEN_Y, w: W, h: H - GARDEN_Y },
  run('garden-path', MIDDLE - PATH / 2, GARDEN_Y, PATH, H - GARDEN_Y),
  standAt('directory', MIDDLE + 130, H - 110),
  standAt('lantern', MIDDLE - 80, GARDEN_Y + 40),
  standAt('lantern', MIDDLE + 80, GARDEN_Y + 40),
  ...lineDown('bollard-light', MIDDLE - PATH / 2 - 24, [GARDEN_Y + 200, GARDEN_Y + 380]),
  ...lineDown('bollard-light', MIDDLE + PATH / 2 + 24, [GARDEN_Y + 200]),
  standAt('fountain', MIDDLE - 520, GARDEN_Y + 240),
  standAt('bench', MIDDLE - 700, GARDEN_Y + 240, 'w'),
  standAt('bench', MIDDLE - 340, GARDEN_Y + 240, 'e'),
  standAt('garden-bed', MIDDLE + 480, GARDEN_Y + 220),
  standAt('bench', MIDDLE + 480, GARDEN_Y + 370, 's'),
  treeOf('cherry', MIDDLE - 1000, GARDEN_Y + 200),
  treeOf('maple', MIDDLE + 900, GARDEN_Y + 200),
  treeOf('oak', MIDDLE + 1250, GARDEN_Y + 300),
  treeOf('birch', MIDDLE - 1250, GARDEN_Y + 300),
  standAt('outdoor-plant', MIDDLE - 200, GARDEN_Y + 420),
  standAt('outdoor-plant', MIDDLE + 250, GARDEN_Y + 420),
];

export function buildHospital(cx: number, cy: number): Element[] {
  return campusPlan(cx, cy, {
    width: W,
    height: H,
    rooms: withBackSigns(rooms(), {
      Reception: 600,
      'Main Corridor': 1950,
      'Patient Room 1': 490,
      'Patient Room 2': 490,
      'Patient Room 3': 490,
      'Patient Room 4': 490,
      Restrooms: 330,
      'Consultation Room': 120,
      'Staff Room': 150,
    }),
    signs: false,
    open: garden(),
    // In the Reception between the waiting area and the front desk, the way on to the Nurses' Station ahead.
    arrival: padAt(W, H, RECEPTION.x + 500, RECEPTION.y + 300),
  });
}
