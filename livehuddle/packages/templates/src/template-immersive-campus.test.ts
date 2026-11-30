import { describe, expect, it } from 'vitest';
import { seatsACharacter, type Element } from '@livehuddle/document';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { buildTemplate } from './build-template';
import { template3dFit } from './template-3d-fit';
import { templateFloors } from './template-floors';
import { modelFloorBox } from './template-model-box';

// docs/specs/012-collaboration/immersive-templates.md "Campus": the Company Campus, the Conference Venue, the Startup
// HQ and the School Quad each hold what the immersive pass gives them, room by room and outdoors, every room someone
// sits in has its lamp, the moving pieces stay within a tab's caps, and every tab passes the 3D layout check.

type Shape = Extract<Element, { type: 'shape' }>;

const KINDS = ['company-campus', 'conference-venue', 'startup-hq', 'school-quad'] as const;
const LAMPS = new Set(['focus-light', 'desk-lamp', 'table-lamp', 'floor-lamp']);

const shapes = (els: Element[]) => els.filter((e): e is Shape => e.type === 'shape');
const built = new Map<string, Shape[]>(KINDS.map((k) => [k, shapes(buildTemplate(k, 0, 0))]));
const site = (kind: (typeof KINDS)[number]) => built.get(kind)!;
const count = (els: Shape[], kind: string, variant?: string) =>
  els.filter((e) => e.shape === kind && (variant === undefined || e.variant === variant)).length;
// The pieces whose model stands in the named room, where the 3D view stands it (a fridge's tall drawing reaches up
// past its back wall, its model on the floor in front of it).
function inRoom(els: Shape[], name: string): Shape[] {
  const room = els.find((e) => e.shape === 'room' && e.label === name);
  expect(room, name).toBeDefined();
  const r = room!;
  return els.filter((e) => {
    if (e === r || e.shape === 'room') return false;
    const m = modelFloorBox(e);
    const cx = m.x + m.width / 2;
    const cy = m.y + m.height / 2;
    return cx > r.x && cx < r.x + r.width && cy > r.y && cy < r.y + r.height;
  });
}
const species = (els: Shape[]) =>
  new Set(els.filter((e) => e.shape === 'tree').map((e) => e.variant ?? 'oak'));

// What each room promises: kind, and how many at least.
type Wants = Record<string, Record<string, number>>;
const ROOMS: Record<(typeof KINDS)[number], Wants> = {
  'company-campus': {
    Desks: { 'focus-light': 8, desk: 8, 'plan-board': 1, 'diagram-board:small': 1 },
    'Meeting Room': { 'diagram-board:small': 1, screen: 1, 'table-lamp': 1 },
    'Focus Room': { 'desk-lamp': 1 },
    Auditorium: { podium: 1, stage: 1, 'floor-lamp': 2 },
    Bar: { 'floor-lamp': 1 },
    'Games Room': { 'floor-lamp': 1 },
    Reception: {
      'reception-desk': 1,
      directory: 1,
      'kitchen-counter': 1,
      'coffee-machine': 1,
      'meeting-table': 2,
      'fish-tank': 1,
      'table-lamp': 2,
    },
  },
  'conference-venue': {
    'Foyer Bar': { 'reception-desk': 1, poster: 6, 'floor-lamp': 1 },
    'Main Hall': { balloons: 2, podium: 1, 'stage-curtains': 1, 'floor-lamp': 2 },
    'Breakout 1': { 'diagram-board:small': 1, 'table-lamp': 1 },
    'Breakout 2': { 'diagram-board:small': 1, 'table-lamp': 1 },
    'Breakout 3': { 'diagram-board:small': 1, 'table-lamp': 1 },
    'Quiet Room': { 'reading-nook': 1, 'floor-lamp': 2 },
    'Green Room': { 'floor-lamp': 1, bookshelf: 1 },
  },
  'startup-hq': {
    Studio: {
      'focus-light': 6,
      'standing-desk': 2,
      'plan-board': 1,
      'diagram-board:small': 1,
      poster: 2,
    },
    'Town Hall': { podium: 1, balloons: 2, 'floor-lamp': 2 },
    'Kitchen Bar': { 'kitchen-counter': 1, fridge: 1, microwave: 1, 'floor-lamp': 1 },
    'Games Room': { 'foosball-table': 1, 'chess-table': 1, 'floor-lamp': 1 },
  },
  'school-quad': {
    'Classroom A': {
      'diagram-board:small': 1,
      'desk-lamp': 1,
      'calendar-wall': 1,
      poster: 3,
      'world-clock': 1,
      bookshelf: 1,
      'fish-tank': 1,
      desk: 7,
    },
    'Classroom B': {
      'diagram-board:small': 1,
      'desk-lamp': 1,
      'calendar-wall': 1,
      poster: 3,
      'world-clock': 1,
      bookshelf: 1,
      desk: 7,
    },
    'Lecture Hall': { podium: 1, 'stage-curtains': 1, 'floor-lamp': 2 },
    Library: { bookshelf: 5, 'reading-nook': 1, 'desk-lamp': 2, 'floor-lamp': 1 },
    Canteen: { 'kitchen-counter': 1, fridge: 1, 'vending-machine': 1, 'table-lamp': 2 },
  },
};

// What each site promises outdoors, at least.
const OUTDOORS: Record<(typeof KINDS)[number], Record<string, number>> = {
  'company-campus': {
    river: 1,
    bridge: 1,
    road: 1,
    'bus-stop': 1,
    'food-truck': 1,
    'car-park': 2,
    'bike-rack': 2,
    signpost: 3,
    'garden-bed': 2,
    'chess-table': 1,
    'street-lamp': 4,
    'bollard-light': 6,
    lamppost: 2,
    lantern: 4,
  },
  'conference-venue': {
    road: 1,
    'bus-stop': 1,
    'food-truck': 2,
    signpost: 3,
    'picnic-table': 2,
    'garden-umbrella': 2,
    'festoon-lights': 1,
    lamppost: 3,
    'street-lamp': 2,
  },
  'startup-hq': {
    road: 1,
    'food-truck': 1,
    'garden-bed': 2,
    'festoon-lights': 1,
    'bollard-light': 6,
    'street-lamp': 2,
    signpost: 1,
  },
  'school-quad': {
    road: 1,
    'bus-stop': 1,
    'bike-rack': 2,
    'garden-bed': 3,
    'chess-table': 2,
    signpost: 1,
    'street-lamp': 2,
    lamppost: 4,
  },
};

describe.each(KINDS)('the %s, immersive', (kind) => {
  const els = site(kind);

  it.each(Object.entries(ROOMS[kind]))('dresses its %s', (name, wants) => {
    const here = inRoom(els, name);
    for (const [piece, n] of Object.entries(wants))
      expect(
        count(here, ...(piece.split(':') as [string, string?])),
        `${name}: ${piece}`,
      ).toBeGreaterThanOrEqual(n);
  });

  it('lights every room someone sits in', () => {
    for (const room of els.filter((e) => e.shape === 'room')) {
      const here = inRoom(els, room.label!);
      if (!here.some((e) => seatsACharacter(e.shape))) continue;
      expect(
        here.some((e) => LAMPS.has(e.shape)),
        room.label,
      ).toBe(true);
    }
  });

  it('gives its grounds their pieces and lights its walks', () => {
    for (const [piece, n] of Object.entries(OUTDOORS[kind]))
      expect(count(els, ...(piece.split(':') as [string, string?])), piece).toBeGreaterThanOrEqual(
        n,
      );
  });

  it('mixes its tree species', () => {
    expect(species(els).size).toBeGreaterThanOrEqual(2);
  });

  it('keeps its moving pieces within a tab’s caps', () => {
    expect(count(els, 'train-line')).toBeLessThanOrEqual(1);
    expect(count(els, 'river')).toBeLessThanOrEqual(2);
    expect(count(els, 'bus-stop')).toBeLessThanOrEqual(2);
  });

  it('passes the 3D layout check on every tab', () => {
    const tabs = [buildTemplate(kind, 0, 0), ...templateFloors(kind).map((f) => f.build(0, 0))];
    for (const tab of tabs)
      expect(template3dFit(tab).map((i) => `[${i.rule}] ${i.message}`)).toEqual([]);
  });
});

describe('the Company Campus grounds', () => {
  const els = site('company-campus');

  it('runs one Train Platform behind the back fence, the only train line on the tab', () => {
    expect(count(els, 'train-line')).toBe(1);
    expect(count(els, 'train-line', 'platform')).toBe(1);
    const hall = els.find((e) => e.shape === 'room' && e.label === 'Auditorium')!;
    const line = els.find((e) => e.shape === 'train-line')!;
    expect(line.y + line.height).toBeLessThanOrEqual(hall.y);
  });

  it('carries the main path over the River on a Bridge from bank to bank', () => {
    const river = els.find((e) => e.shape === 'river')!;
    const bridge = els.find((e) => e.shape === 'bridge')!;
    expect(bridge.y).toBeLessThan(river.y);
    expect(bridge.y + bridge.height).toBeGreaterThan(river.y + river.height);
    expect(Math.abs(bridge.x + bridge.width / 2)).toBeLessThan(2);
  });

  it('plants maples, cherries, a birch and a willow among the trees', () => {
    const trees = els.filter((e) => e.shape === 'tree');
    expect(trees.filter((t) => t.variant === 'maple').length).toBeGreaterThanOrEqual(2);
    expect(trees.filter((t) => t.variant === 'cherry').length).toBeGreaterThanOrEqual(2);
    expect(trees.some((t) => t.variant === 'birch')).toBe(true);
    expect(trees.some((t) => t.variant === 'willow')).toBe(true);
  });

  it('opens the Auditorium with a Double Door', () => {
    const hall = els.find((e) => e.shape === 'room' && e.label === 'Auditorium')!;
    const door = inRoom(els, 'Auditorium').find((e) => e.shape === 'door');
    expect(door?.variant ?? hall.variant).toBe('double');
  });
});

it('opens the Conference Venue’s Main Hall with a Double Door', () => {
  const door = inRoom(site('conference-venue'), 'Main Hall').find((e) => e.shape === 'door');
  expect(door?.variant).toBe('double');
});

it('checks the biggest campus tab well inside a frame budget', () => {
  // CPU time on the Company Campus, the largest of these tabs (about 200 pieces).
  const els = buildTemplate('company-campus', 0, 0);
  const ms = cpuMsOf(() => {
    for (let i = 0; i < 3; i++) template3dFit(els);
  });
  expect(ms / 3).toBeLessThan(cpuBudgetMs(400));
});
