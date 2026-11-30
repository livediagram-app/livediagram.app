import { describe, expect, it } from 'vitest';
import { mountsOnWall, type Element, type ShapeElement } from '@livehuddle/document';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { buildTemplate } from './build-template';
import { templateCategories } from './template-categories';
import { template3dFit } from './template-3d-fit';
import { modelFloorBox } from './template-model-box';
import { DRAWN_TO_SIZE } from './template-roomy';
import { templateCanvasOverrides } from './template-canvas-overrides';
import type { TemplateKind } from './templates';

// docs/specs/012-collaboration/new-space-templates.md: the seven Spaces the immersive pass adds and the Hospital after
// them, each room with the pieces its section promises, lit indoors and out, filed in its categories on its floor, drawn to size and passing the
// 3D layout check.

const KINDS = [
  'sprint-studio',
  'onboarding-centre',
  'networking-mixer',
  'celebration-hall',
  'riverside-town',
  'mountain-lodge',
  'career-fair',
  'hospital',
] as const satisfies readonly TemplateKind[];
type NewKind = (typeof KINDS)[number];
const LAMPS = new Set(['floor-lamp', 'table-lamp', 'desk-lamp', 'focus-light']);
const OUTDOOR_LIGHTS = new Set([
  'street-lamp',
  'lamppost',
  'lantern',
  'bollard-light',
  'festoon-lights',
  'garden-torch',
]);

const shapes = (els: readonly Element[]) =>
  els.filter((e): e is ShapeElement => e.type === 'shape');

// The ground the open air is laid on: in no room, whatever it lies under.
const GROUND = new Set([
  'grass',
  'garden-path',
  'garden-fence',
  'river',
  'bridge',
  'road',
  'train-line',
]);

// The room a piece stands in, where the 3D view stands it, the smallest first: a hung piece by the lower part of its
// box (a back wall's piece hangs down its face into the room), anything else by its model's middle.
function roomOf(rooms: readonly ShapeElement[], p: ShapeElement): ShapeElement | undefined {
  if (GROUND.has(p.shape)) return undefined;
  const box = mountsOnWall(p.shape) ? p : modelFloorBox(p);
  const x = box.x + box.width / 2;
  const y = box.y + box.height * (mountsOnWall(p.shape) ? 0.75 : 0.5);
  return rooms
    .filter((r) => x >= r.x && x <= r.x + r.width && y >= r.y && y <= r.y + r.height)
    .sort((a, b) => a.width * a.height - b.width * b.height)[0];
}

// Each room's pieces, and the open air's under ''.
function byRoom(all: readonly ShapeElement[]): Map<string, ShapeElement[]> {
  const rooms = all.filter((e) => e.shape === 'room');
  const out = new Map<string, ShapeElement[]>([
    ['', []],
    ...rooms.map((r) => [String(r.label), []] as [string, ShapeElement[]]),
  ]);
  for (const p of all) {
    if (p.shape === 'room') continue;
    out.get(String(roomOf(rooms, p)?.label ?? ''))!.push(p);
  }
  return out;
}

const count = (pieces: readonly ShapeElement[], key: string) => {
  const [kind, variant] = key.split(':') as [string, string | undefined];
  return pieces.filter((p) => p.shape === kind && (variant === undefined || p.variant === variant))
    .length;
};

// What each room promises (new-space-templates.md), at least this many of each; '' is the open air.
const PROMISED: Record<NewKind, Record<string, Record<string, number>>> = {
  'sprint-studio': {
    'Team Floor': {
      desk: 8,
      'focus-light': 10,
      'standing-desk': 2,
      'plan-board': 1,
      'rug:round': 1,
      timer: 1,
      'world-clock': 1,
      'pet-bed': 1,
      bookshelf: 1,
      'notice-board': 1,
      poster: 4,
    },
    'Retro Room': {
      whiteboard: 1,
      'whiteboard-easel': 2,
      'meeting-table': 1,
      'suggestion-box': 1,
      'floor-lamp': 1,
    },
    'Planning Room': {
      'meeting-table:long': 1,
      'table-lamp': 1,
      'screen:large': 1,
      'calendar-wall': 1,
      'world-clock': 1,
    },
    'Focus Pods': { 'office-pod': 3, desk: 1, 'desk-lamp': 1 },
    Kitchen: { fridge: 1, 'kitchen-counter': 1, 'coffee-machine': 1, 'fish-tank': 1, chair: 2 },
    'Games Corner': { 'ping-pong-table': 1, 'chess-table': 1 },
  },
  'onboarding-centre': {
    'Welcome Lobby': {
      'reception-desk': 1,
      directory: 1,
      'photo-wall': 1,
      balloons: 2,
      'rug:persian': 1,
      'floor-lamp': 1,
      'coat-rack': 1,
      signpost: 3,
    },
    '1. Meet the Team': { 'photo-wall': 2, sofa: 1, chair: 2, 'floor-lamp': 1, 'notice-board': 1 },
    '2. How We Work': {
      'plan-board': 1,
      whiteboard: 1,
      'meeting-table': 1,
      'table-lamp': 1,
      'notice-board': 1,
    },
    '3. Your Tools': { desk: 4, 'screen:monitor': 4, 'desk-lamp': 4, 'notice-board': 1 },
    '4. Ask Anything': {
      'suggestion-box': 1,
      'meeting-table': 1,
      'world-clock': 1,
      'notice-board': 1,
    },
    'Buddy Lounge': {
      sofa: 2,
      'rug:kilim': 1,
      'coffee-machine': 1,
      'chess-table': 1,
      'floor-lamp': 1,
      'fish-tank': 1,
    },
    '': {
      grass: 1,
      'garden-path': 1,
      bench: 1,
      'garden-bed': 1,
      'tree:cherry': 2,
      lantern: 2,
      'bollard-light': 4,
    },
  },
  'networking-mixer': {
    'Name-tag Desk': { 'reception-desk': 1, directory: 1, 'notice-board': 1 },
    'Main Floor': {
      'meeting-table': 8,
      'rug:round': 8,
      'table-lamp': 4,
      stage: 1,
      'karaoke-mic': 1,
      screen: 1,
      balloons: 2,
      poster: 6,
      'festoon-lights': 1,
    },
    'Speed Networking': { 'chess-table': 6, timer: 1, 'world-clock': 1 },
    Bar: { bar: 1, 'bar-stool': 4, 'drinks-fridge': 1, 'drinks-cabinet': 1, jukebox: 1 },
    'Quiet Corner': { 'reading-nook': 1, sofa: 1, 'floor-lamp': 2 },
    'Coat Room': { 'coat-rack': 2, 'umbrella-stand': 1, lockers: 1 },
  },
  'celebration-hall': {
    'Party Hall': {
      'rug:striped': 4,
      stage: 1,
      jukebox: 1,
      balloons: 8,
      'karaoke-mic': 1,
      'screen:large': 1,
      'festoon-lights': 1,
      directory: 1,
    },
    'Buffet Room': {
      'meeting-table:long': 2,
      'kitchen-counter': 1,
      microwave: 1,
      'drinks-fridge': 1,
      'coffee-machine': 1,
    },
    'Photo Booth': { 'photo-wall': 3, sofa: 1, 'floor-lamp': 2 },
    'Games Corner': { 'chess-table': 1, 'foosball-table': 1, 'arcade-machine': 2 },
    'Gift Room': { 'suggestion-box': 1, 'notice-board': 1, 'floor-lamp': 1 },
    '': {
      grass: 1,
      campfire: 1,
      bench: 3,
      'tree:cherry': 1,
      'tree:maple': 1,
      'garden-torch': 4,
      lamppost: 2,
    },
  },
  'riverside-town': {
    'Town Hall': {
      stage: 1,
      podium: 1,
      'stage-curtains': 1,
      'screen:large': 1,
      chair: 16,
      'notice-board': 1,
    },
    Library: { bookshelf: 3, desk: 2, 'desk-lamp': 2, 'reading-nook': 1, 'floor-lamp': 1 },
    Cafe: {
      bar: 1,
      'bar-stool': 2,
      'coffee-machine': 1,
      'meeting-table': 2,
      'table-lamp': 2,
      'rug:striped': 1,
    },
    Pub: { bar: 1, 'drinks-cabinet': 1, dartboard: 2, jukebox: 1, fireplace: 1, 'floor-lamp': 1 },
    '': {
      river: 1,
      bridge: 2,
      'train-line:platform': 1,
      road: 4,
      'bus-stop': 2,
      'car-park': 1,
      fountain: 1,
      'food-truck': 2,
      'chess-table': 2,
      bench: 4,
      balloons: 2,
      'garden-bed': 4,
      'garden-fence': 1,
      pond: 1,
      'picnic-table': 1,
      hammock: 1,
      'tree:oak': 1,
      'tree:pine': 1,
      'tree:birch': 1,
      'tree:cherry': 1,
      'tree:maple': 1,
      'tree:willow': 1,
      'tree:palm': 1,
      'street-lamp': 10,
      lamppost: 4,
      lantern: 8,
      'festoon-lights': 2,
      'bollard-light': 4,
      directory: 1,
      signpost: 3,
    },
  },
  'mountain-lodge': {
    'Lodge Hall': {
      fireplace: 1,
      sofa: 2,
      'rug:kilim': 2,
      'floor-lamp': 2,
      bookshelf: 3,
      'chess-table': 1,
      'pet-bed': 1,
      directory: 1,
    },
    'Workshop Room': {
      'plan-board': 1,
      whiteboard: 1,
      'whiteboard-easel': 2,
      'meeting-table:long': 1,
      'table-lamp': 1,
      timer: 1,
    },
    'Dining Room': {
      'meeting-table:long': 2,
      fridge: 1,
      'kitchen-counter': 1,
      'coffee-machine': 1,
    },
    'Boot Room': { lockers: 1, 'coat-rack': 2, 'umbrella-stand': 1 },
    ...Object.fromEntries(
      [1, 2, 3].map((n) => [
        `Cabin ${n}`,
        { 'bed:double': 1, sofa: 1, fireplace: 1, 'reading-nook': 1, 'floor-lamp': 1 },
      ]),
    ),
    '': {
      'tree:pine': 12,
      'tree:birch': 3,
      river: 1,
      bridge: 1,
      pond: 1,
      campfire: 1,
      bench: 3,
      hammock: 2,
      signpost: 1,
      lantern: 8,
      'garden-torch': 4,
      'bollard-light': 4,
    },
  },
  'career-fair': {
    'Info Desk': { 'reception-desk': 1, directory: 1, 'notice-board': 1 },
    'Booth Hall': { 'office-pod': 10, poster: 6, balloons: 10, signpost: 2, 'screen:large': 1 },
    ...Object.fromEntries(
      [1, 2, 3, 4].map((n) => [
        `Interview ${n}`,
        { 'meeting-table': 1, timer: 1, whiteboard: 1, 'room-sign': 1 },
      ]),
    ),
    'Waiting Lounge': {
      sofa: 2,
      'floor-lamp': 2,
      'coffee-machine': 1,
      'water-cooler': 1,
      'world-clock': 1,
    },
  },
  hospital: {
    Reception: {
      'reception-desk': 1,
      chair: 6,
      screen: 1,
      'fish-tank': 1,
      'kitchen-counter': 2,
      'coffee-machine': 1,
      'water-cooler': 1,
      'vending-machine': 1,
      'floor-lamp': 2,
      wheelchair: 1,
    },
    'Main Corridor': {
      'reception-desk': 1,
      'screen:monitor': 1,
      'notice-board': 1,
      'world-clock': 1,
      'water-cooler': 1,
      'floor-lamp': 3,
      wheelchair: 1,
    },
    ...Object.fromEntries(
      [1, 2, 3, 4].map((n) => [
        `Patient Room ${n}`,
        {
          'bed:hospital': 1,
          'bedside-cabinet': 1,
          'privacy-curtain': 1,
          'drip-stand': 1,
          'floor-lamp': 1,
          chair: 1,
          washbasin: 1,
          'world-clock': 1,
          window: 1,
        },
      ]),
    ),
    Restrooms: { 'toilet-cubicle': 2, washbasin: 2, 'hand-dryer': 1 },
    'Consultation Room': {
      desk: 1,
      'desk-lamp': 1,
      'screen:monitor': 1,
      chair: 2,
      bed: 1,
      washbasin: 1,
      bookshelf: 1,
      'floor-lamp': 1,
    },
    'Staff Room': {
      fridge: 1,
      'kitchen-counter': 2,
      'coffee-machine': 1,
      microwave: 1,
      'kitchen-sink': 1,
      sofa: 1,
      'meeting-table': 1,
      'table-lamp': 1,
      lockers: 1,
      'notice-board': 1,
      'floor-lamp': 1,
    },
    '': {
      grass: 1,
      'garden-path': 1,
      directory: 1,
      fountain: 1,
      bench: 3,
      'garden-bed': 1,
      'tree:cherry': 1,
      'tree:maple': 1,
      'tree:oak': 1,
      'tree:birch': 1,
      lantern: 2,
      'bollard-light': 3,
    },
  },
};

// new-space-templates.md's table: each Space's categories, primary first, and its floor.
const FILED: Record<NewKind, [readonly string[], string]> = {
  'sprint-studio': [['office'], 'concrete'],
  'onboarding-centre': [['office'], 'carpet-tiles'],
  'networking-mixer': [['events'], 'terrazzo'],
  'celebration-hall': [['recreation', 'events'], 'parquet'],
  'riverside-town': [['campus', 'outdoor'], 'grass'],
  'mountain-lodge': [['outdoor', 'venues'], 'grass'],
  'career-fair': [['events', 'venues'], 'carpet-tiles'],
  hospital: [['venues'], 'tiles'],
};

describe.each(KINDS)('the %s, a new Space', (kind) => {
  const all = shapes(buildTemplate(kind, 0, 0));
  const rooms = byRoom(all);

  it('gives each room the pieces its spec promises', () => {
    for (const [room, wants] of Object.entries(PROMISED[kind])) {
      const pieces = rooms.get(room);
      expect(pieces, room || 'the open air').toBeDefined();
      for (const [key, n] of Object.entries(wants))
        expect(count(pieces!, key), `${room || 'open air'}: ${key}`).toBeGreaterThanOrEqual(n);
    }
  });

  it('lights every room (immersive-templates.md "Light indoors") and the walks outside', () => {
    for (const [room, pieces] of rooms) {
      if (room === '') continue;
      // A cloakroom or a restroom, with no seat, needs no lamp of its own.
      if (!pieces.some((p) => LAMPS.has(p.shape)) && !['Boot Room', 'Restrooms'].includes(room))
        expect.fail(`${room} has no lamp`);
    }
    if (all.some((e) => e.shape === 'grass'))
      expect(rooms.get('')!.filter((p) => OUTDOOR_LIGHTS.has(p.shape)).length).toBeGreaterThan(4);
  });

  it('is filed where the spec says, on its floor, and drawn to size', () => {
    const [categories, floor] = FILED[kind];
    expect(templateCategories(kind)).toEqual(categories);
    expect(templateCanvasOverrides(kind).backgroundPattern).toBe(floor);
    expect(DRAWN_TO_SIZE.has(kind)).toBe(true);
  });

  it('passes the 3D layout check', () => {
    expect(template3dFit(all).map((i) => `[${i.rule}] ${i.message}`)).toEqual([]);
  });
});

it('keeps the moving pieces on the Riverside Town within a tab’s limits, and its check inside the budget', () => {
  // immersive-templates.md "Moving pieces on a tab": at most one Train Line, two Rivers and two Bus Stops.
  const els = buildTemplate('riverside-town', 0, 0);
  const n = (k: string) => shapes(els).filter((e) => e.shape === k).length;
  expect(n('train-line')).toBe(1);
  expect(n('river')).toBeLessThanOrEqual(2);
  expect(n('bus-stop')).toBeLessThanOrEqual(2);
  const ms = cpuMsOf(() => {
    for (let i = 0; i < 3; i++) template3dFit(els);
  });
  expect(ms / 3).toBeLessThan(cpuBudgetMs(400));
});

// immersive-templates-more.md "Hotel and Suites" and "Co-working Tower": each building's way in is a Revolving Door in
// the front wall of its Front Entrance porch, the Directory just inside it.
describe.each(['hotel-and-suites', 'coworking-tower'] as const)('the %s front entrance', (kind) => {
  const els = buildTemplate(kind, 0, 0).filter((e): e is ShapeElement => e.type === 'shape');
  const porch = els.find((e) => e.shape === 'room' && e.label === 'Front Entrance')!;
  const inside = (e: ShapeElement) =>
    e.x >= porch.x - 8 &&
    e.x + e.width <= porch.x + porch.width + 8 &&
    e.y >= porch.y - 40 &&
    e.y + e.height <= porch.y + porch.height + 8;

  it('has a Revolving Door in its front wall and the Directory inside it', () => {
    expect(porch).toBeDefined();
    const doors = els.filter((e) => e.shape === 'door' && inside(e));
    const revolving = doors.filter((d) => d.variant === 'revolving');
    expect(revolving).toHaveLength(1);
    expect(revolving[0]!.y).toBeGreaterThan(porch.y + porch.height / 2);
    expect(doors.length).toBe(2);
    expect(els.filter((e) => e.shape === 'directory' && inside(e))).toHaveLength(1);
  });
});
