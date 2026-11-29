import { describe, expect, it } from 'vitest';
import {
  mountedFace,
  mountsOnWall,
  seatsACharacter,
  type Element,
  type ShapeElement,
} from '@livehuddle/document';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { buildTemplate } from './build-template';
import { templateFloors } from './template-floors';
import { template3dFit } from './template-3d-fit';
import { modelFloorBox } from './template-model-box';
import type { TemplateKind } from './templates';

// docs/specs/012-collaboration/immersive-templates-more.md "Events" and "Wellness Studio": the Events Spaces and the
// Wellness Studio rebuilt by the immersive pass hold what the spec gives each room, a lamp in every room someone sits
// in, outdoor lights on every lit site, and pass the 3D layout check on every tab.

type Shape = ShapeElement;
const KINDS: readonly TemplateKind[] = [
  'training-room',
  'classroom',
  'hackathon-hall',
  'expo-hall',
  'art-gallery',
  'wellness-studio',
];
const LAMPS = new Set(['floor-lamp', 'table-lamp', 'desk-lamp']);

const shapes = (els: readonly Element[]) => els.filter((e): e is Shape => e.type === 'shape');
// A piece's middle where it stands: its model's footprint, or its drawn box for one hung on a wall (as
// template-builders-spaces-more.test.ts floorOf).
const mid = (e: Shape) => {
  const b = mountsOnWall(e.shape) || e.shape === 'rug' ? e : modelFloorBox(e);
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
};
// Inside a room's walls: its back wall's line 31 px down its box, the others 5 px in (template-3d-place.ts), so a
// room below another shares the line of that one's front wall and the top of its box is the other room's floor.
const within = (p: { x: number; y: number }, r: Shape) =>
  p.x > r.x + 5 && p.x < r.x + r.width - 5 && p.y > r.y + 31 && p.y < r.y + r.height - 5;
const rooms = (els: readonly Shape[]) => els.filter((e) => e.shape === 'room');
// The room a piece stands in, by its middle, or undefined out of doors.
const roomOf = (e: Shape, els: readonly Shape[]) => rooms(els).find((r) => within(mid(e), r));

function site(kind: TemplateKind) {
  const all = shapes(buildTemplate(kind, 0, 0));
  const room = (name: string) => {
    const r = all.find((e) => e.shape === 'room' && e.label === name);
    if (!r) throw new Error(`${kind} has no ${name}`);
    return r;
  };
  const inRoom = (name: string, shape: string, variant?: string) =>
    all.filter(
      (e) =>
        e.shape === shape &&
        (variant === undefined || e.variant === variant) &&
        roomOf(e, all) === room(name),
    ).length;
  const outdoors = (shape: string, variant?: string) =>
    all.filter(
      (e) =>
        e.shape === shape &&
        (variant === undefined || e.variant === variant) &&
        roomOf(e, all) === undefined,
    ).length;
  return { all, inRoom, outdoors };
}

describe.each(KINDS)('the %s, made for 3D', (kind) => {
  const tabs: [string, () => Element[]][] = [
    [kind, () => buildTemplate(kind, 0, 0)],
    ...templateFloors(kind).map((f): [string, () => Element[]] => [f.name, () => f.build(0, 0)]),
  ];
  it.each(tabs)('passes the layout check on its %s tab', (_name, build) => {
    expect(template3dFit(build()).map((i) => `[${i.rule}] ${i.message}`)).toEqual([]);
  });

  it('hangs every Screen on a back wall, a big one never caught by a side wall', () => {
    const els = buildTemplate(kind, 0, 0);
    for (const screen of shapes(els).filter((e) => e.shape === 'screen'))
      expect(mountedFace(screen, els)?.vertical, `screen at ${screen.x},${screen.y}`).toBe(false);
  });

  it('lights every room someone sits in with a lamp', () => {
    const { all } = site(kind);
    for (const r of rooms(all)) {
      const here = all.filter((e) => roomOf(e, all) === r);
      if (!here.some((e) => seatsACharacter(e.shape))) continue;
      expect(
        here.some((e) => LAMPS.has(e.shape)),
        String(r.label),
      ).toBe(true);
    }
  });
});

it('checks all six well inside a frame budget', () => {
  const builds = KINDS.map((k) => buildTemplate(k, 0, 0));
  const ms = cpuMsOf(() => {
    for (const els of builds) template3dFit(els);
  });
  expect(ms).toBeLessThan(cpuBudgetMs(400));
});

describe('the Training Room', () => {
  const { inRoom } = site('training-room');
  it('hangs a Large Screen behind the stage and dresses its walls', () => {
    expect(inRoom('Training Room', 'screen', 'large')).toBe(1);
    expect(inRoom('Training Room', 'whiteboard')).toBe(1);
    expect(inRoom('Training Room', 'plan-board')).toBe(1);
    expect(inRoom('Training Room', 'poster')).toBe(2);
    expect(inRoom('Training Room', 'world-clock')).toBe(1);
  });
  it('stands an Easel Whiteboard by each table, a Coat Rack and a Floor Lamp in each back corner', () => {
    expect(inRoom('Training Room', 'whiteboard-easel')).toBe(4);
    expect(inRoom('Training Room', 'coat-rack')).toBe(1);
    expect(inRoom('Training Room', 'floor-lamp')).toBe(2);
  });
});

describe('the Classroom', () => {
  const { inRoom } = site('classroom');
  it('gives the classroom its teacher’s lamp, its boards, posters, shelves and class pet', () => {
    expect(inRoom('Classroom', 'desk-lamp')).toBe(1);
    expect(inRoom('Classroom', 'whiteboard')).toBe(1);
    expect(inRoom('Classroom', 'plan-board')).toBe(1);
    expect(inRoom('Classroom', 'calendar-wall')).toBe(1);
    expect(inRoom('Classroom', 'poster')).toBe(4);
    expect(inRoom('Classroom', 'world-clock')).toBe(1);
    expect(inRoom('Classroom', 'bookshelf')).toBe(2);
    expect(inRoom('Classroom', 'fish-tank')).toBe(1);
  });
  it('gives the Lobby two Benches, a Vending Machine, two Posters and a Signpost, and each breakout a Clock', () => {
    expect(inRoom('Lobby', 'bench')).toBe(2);
    expect(inRoom('Lobby', 'vending-machine')).toBe(1);
    expect(inRoom('Lobby', 'poster')).toBe(2);
    expect(inRoom('Lobby', 'signpost')).toBe(1);
    for (const b of ['Breakout 1', 'Breakout 2', 'Breakout 3'])
      expect(inRoom(b, 'world-clock'), b).toBe(1);
  });
});

describe('the Hackathon Hall', () => {
  const { inRoom } = site('hackathon-hall');
  it('puts an easel between each pair of team tables, the Plan Board, a Clock and Posters on the floor', () => {
    expect(inRoom('Hack Floor', 'meeting-table')).toBe(6);
    expect(inRoom('Hack Floor', 'whiteboard-easel')).toBe(3);
    expect(inRoom('Hack Floor', 'plan-board')).toBe(1);
    expect(inRoom('Hack Floor', 'world-clock')).toBe(1);
    expect(inRoom('Hack Floor', 'poster')).toBe(4);
  });
  it('dresses the Main Stage with curtains, Balloons and a Cinema Screen in place of one of its two', () => {
    expect(inRoom('Main Stage', 'stage-curtains')).toBe(1);
    expect(inRoom('Main Stage', 'balloons')).toBe(2);
    expect(inRoom('Main Stage', 'screen')).toBe(2);
    expect(inRoom('Main Stage', 'screen', 'cinema')).toBe(1);
  });
  it('gives the Mentor Room a Whiteboard, the Nap Room a nook, and the Snack Bar a kitchen', () => {
    expect(inRoom('Mentor Room', 'whiteboard')).toBe(1);
    expect(inRoom('Nap Room', 'reading-nook')).toBe(1);
    expect(inRoom('Nap Room', 'bean-bag')).toBe(3);
    expect(inRoom('Nap Room', 'floor-lamp')).toBe(1);
    expect(inRoom('Snack Bar', 'kitchen-counter')).toBe(1);
    expect(inRoom('Snack Bar', 'microwave')).toBe(1);
    expect(inRoom('Snack Bar', 'vending-machine')).toBe(1);
  });
});

describe('the Expo Hall', () => {
  const { inRoom, outdoors } = site('expo-hall');
  it('dresses the Expo Floor with Balloons, Signposts, two Large Screens and eight Posters', () => {
    expect(inRoom('Expo Floor', 'balloons')).toBe(4);
    expect(inRoom('Expo Floor', 'signpost')).toBe(3);
    expect(inRoom('Expo Floor', 'screen', 'large')).toBe(2);
    expect(inRoom('Expo Floor', 'poster')).toBe(8);
    expect(inRoom('Expo Floor', 'karaoke-mic')).toBe(0);
  });
  it('gives the Food Court, the Speaker Lounge and the Meeting Room what they gained', () => {
    expect(inRoom('Food Court', 'kitchen-counter')).toBe(1);
    expect(inRoom('Food Court', 'vending-machine')).toBe(1);
    expect(inRoom('Food Court', 'floor-lamp')).toBe(1);
    expect(inRoom('Speaker Lounge', 'bookshelf')).toBe(1);
    expect(inRoom('Speaker Lounge', 'floor-lamp')).toBe(2);
    expect(inRoom('Speaker Lounge', 'rug', 'persian')).toBe(1);
    expect(inRoom('Speaker Lounge', 'whiteboard')).toBe(1);
    expect(inRoom('Meeting Room', 'whiteboard')).toBe(1);
  });
  it('opens onto a forecourt with a Road, two Food Trucks, a Bus Stop and four Street Lamps', () => {
    expect(outdoors('road')).toBe(1);
    expect(outdoors('food-truck')).toBe(2);
    expect(outdoors('bus-stop')).toBe(1);
    expect(outdoors('street-lamp')).toBe(4);
  });
});

describe('the Art Gallery', () => {
  const { inRoom, outdoors } = site('art-gallery');
  it('hangs eight large Posters in the Main Gallery and four in the Sculpture Hall', () => {
    expect(inRoom('Main Gallery', 'poster')).toBe(8);
    expect(inRoom('Main Gallery', 'poster', 'large-portrait')).toBeGreaterThan(0);
    expect(inRoom('Main Gallery', 'poster', 'large-landscape')).toBeGreaterThan(0);
    expect(inRoom('Sculpture Hall', 'poster')).toBe(4);
    expect(inRoom('Main Gallery', 'floor-lamp')).toBe(4);
  });
  it('seats twelve in the Talk Room, and gives the Foyer a Fish Tank and two Floor Lamps', () => {
    expect(inRoom('Talk Room', 'chair')).toBe(12);
    expect(inRoom('Foyer', 'fish-tank')).toBe(1);
    expect(inRoom('Foyer', 'floor-lamp')).toBe(2);
  });
  it('lays a lit Sculpture Garden off the Foyer', () => {
    expect(outdoors('grass')).toBe(1);
    expect(outdoors('garden-path')).toBeGreaterThan(0);
    expect(outdoors('fountain')).toBe(1);
    expect(outdoors('tree', 'birch')).toBe(3);
    expect(outdoors('bench')).toBe(3);
    expect(outdoors('signpost')).toBe(1);
    expect(outdoors('lamppost')).toBeGreaterThanOrEqual(2);
    expect(outdoors('bollard-light')).toBeGreaterThanOrEqual(2);
  });
});

describe('the Wellness Studio', () => {
  const { inRoom, outdoors } = site('wellness-studio');
  it('fills the Yoga Studio: eight mats, a Jukebox, four plants, two Floor Lamps and a Stopwatch', () => {
    expect(inRoom('Yoga Studio', 'rug', 'runner')).toBe(8);
    expect(inRoom('Yoga Studio', 'jukebox')).toBe(1);
    expect(inRoom('Yoga Studio', 'plant')).toBe(4);
    expect(inRoom('Yoga Studio', 'floor-lamp')).toBe(2);
    expect(inRoom('Yoga Studio', 'stopwatch')).toBe(1);
  });
  it('gives the Meditation Room zen beds, a Fish Tank, lamps and a nook', () => {
    expect(inRoom('Meditation Room', 'garden-bed')).toBe(2);
    expect(inRoom('Meditation Room', 'fish-tank')).toBe(1);
    expect(inRoom('Meditation Room', 'floor-lamp')).toBe(2);
    expect(inRoom('Meditation Room', 'reading-nook')).toBe(1);
  });
  it('equips the Gym and lights the Nap Room and the Lobby', () => {
    expect(inRoom('Gym', 'weight-bench')).toBe(2);
    expect(inRoom('Gym', 'screen')).toBe(1);
    expect(inRoom('Gym', 'world-clock')).toBe(1);
    expect(inRoom('Gym', 'poster')).toBe(2);
    expect(inRoom('Gym', 'vending-machine')).toBe(1);
    expect(inRoom('Nap Room', 'floor-lamp')).toBe(1);
    expect(inRoom('Lobby', 'fish-tank')).toBe(1);
    expect(inRoom('Lobby', 'floor-lamp')).toBe(1);
  });
  it('lays a garden terrace off the Lobby, lit by Lanterns and Bollard Lights', () => {
    expect(outdoors('grass')).toBe(1);
    expect(outdoors('pond')).toBe(1);
    expect(outdoors('tree', 'willow')).toBe(1);
    expect(outdoors('tree', 'cherry')).toBe(2);
    expect(outdoors('hammock')).toBe(2);
    expect(outdoors('bench')).toBe(2);
    expect(outdoors('garden-bed')).toBe(2);
    expect(outdoors('lantern')).toBeGreaterThanOrEqual(2);
    expect(outdoors('bollard-light')).toBeGreaterThanOrEqual(2);
  });
});
