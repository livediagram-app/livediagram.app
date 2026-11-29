import { describe, expect, it } from 'vitest';
import { mountsOnWall, type Element, type ShapeElement } from '@livehuddle/document';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { buildTemplate } from './build-template';
import { templateFloors } from './template-floors';
import { template3dFit } from './template-3d-fit';
import { modelFloorBox } from './template-model-box';
import type { TemplateKind } from './templates';

// docs/specs/012-collaboration/immersive-templates-more.md "Games Rooms and the Music Hall": what the immersive pass
// gives the Arcade Lounge, the Games Night Den, the Sports Bar and the Music Hall, room by room, lit indoors and out,
// and every tab passing the 3D layout check.

const KINDS: readonly TemplateKind[] = [
  'arcade-lounge',
  'games-night-den',
  'sports-bar',
  'music-hall',
];
const LAMPS = new Set(['floor-lamp', 'table-lamp', 'desk-lamp']);
const STREET_LIGHTS = new Set([
  'street-lamp',
  'lamppost',
  'lantern',
  'bollard-light',
  'festoon-lights',
]);

const shapes = (els: readonly Element[]) =>
  els.filter((e): e is ShapeElement => e.type === 'shape');

// The room a piece's middle stands in, where the 3D view stands it (a tall piece's box reaches up over its back wall),
// the smallest first (rooms sharing a wall overlap by its band).
function roomOf(rooms: readonly ShapeElement[], p: ShapeElement): ShapeElement | undefined {
  const box = mountsOnWall(p.shape) ? p : modelFloorBox(p);
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  return rooms
    .filter((r) => x >= r.x && x <= r.x + r.width && y >= r.y && y <= r.y + r.height)
    .sort((a, b) => a.width * a.height - b.width * b.height)[0];
}

// Each room's pieces by kind, `variant` kept apart where it names a size (`screen:small`).
function byRoom(kind: TemplateKind): Map<string, ShapeElement[]> {
  const all = shapes(buildTemplate(kind, 0, 0));
  const rooms = all.filter((e) => e.shape === 'room');
  const out = new Map<string, ShapeElement[]>(rooms.map((r) => [String(r.label), []]));
  for (const p of all) {
    if (p.shape === 'room') continue;
    const r = roomOf(rooms, p);
    if (r) out.get(String(r.label))!.push(p);
  }
  return out;
}

const count = (pieces: readonly ShapeElement[], kind: string, variant?: string) =>
  pieces.filter((p) => p.shape === kind && (variant === undefined || p.variant === variant)).length;

// What each room promises: at least this many of each piece.
const PROMISED: Record<string, Record<string, Record<string, number>>> = {
  'arcade-lounge': {
    'Party Room': { screen: 1, 'karaoke-mic': 1, balloons: 3 },
    'Arcade Floor': { 'arcade-machine': 20, poster: 6, 'foosball-table': 2, 'pool-table': 1 },
    'Chill Lounge': { 'floor-lamp': 2 },
    'Snack Bar': { 'world-clock': 1 },
  },
  'games-night-den': {
    Den: { 'chess-table': 2, 'floor-lamp': 2, fireplace: 1, balloons: 1 },
    'Games Room': { 'arcade-machine': 2, 'karaoke-mic': 1, 'screen:small': 1, balloons: 1 },
    Kitchen: { fridge: 1 },
    Hall: { 'photo-wall': 1, poster: 4, bench: 2, 'floor-lamp': 2 },
  },
  'sports-bar': {
    'Games Floor': {
      dartboard: 2,
      'arcade-machine': 4,
      'meeting-table': 2,
      'world-clock': 1,
      'photo-wall': 1,
      poster: 6,
    },
    Bar: { 'screen:large': 1, bar: 2 },
    'Screen Lounge': { 'floor-lamp': 2, 'karaoke-mic': 1 },
  },
  'music-hall': {
    Cloakroom: { 'coat-rack': 2, lockers: 1, 'umbrella-stand': 1 },
    Foyer: { 'poster:large-portrait': 6, 'photo-wall': 1, 'floor-lamp': 2 },
    'Green Room': { 'floor-lamp': 1, bookshelf: 1, 'karaoke-mic': 1, 'screen:small': 1 },
    'Main Hall': { stage: 1, chair: 20 },
  },
};

describe.each(KINDS)('the %s, made immersive', (kind) => {
  const rooms = byRoom(kind);

  it('gives each room the pieces its spec promises', () => {
    for (const [room, wants] of Object.entries(PROMISED[kind]!)) {
      const pieces = rooms.get(room);
      expect(pieces, room).toBeDefined();
      for (const [key, n] of Object.entries(wants)) {
        const [piece, variant] = key.split(':') as [string, string | undefined];
        expect(count(pieces!, piece, variant), `${room}: ${key}`).toBeGreaterThanOrEqual(n);
      }
    }
  });

  it('lights every room (immersive-templates.md "Light indoors")', () => {
    for (const [room, pieces] of rooms)
      expect(
        pieces.some((p) => LAMPS.has(p.shape)),
        room,
      ).toBe(true);
  });

  it('passes the 3D layout check on every tab and floor', () => {
    const tabs = [
      () => buildTemplate(kind, 0, 0),
      ...templateFloors(kind).map((f) => () => f.build(0, 0)),
    ];
    for (const build of tabs)
      expect(template3dFit(build()).map((i) => `[${i.rule}] ${i.message}`)).toEqual([]);
  });
});

describe('the Music Hall street frontage', () => {
  const all = shapes(buildTemplate('music-hall', 0, 0));
  const doors = all.filter((e) => e.shape === 'door' && e.variant === 'double');

  it('runs a Road past the doors, with a Bus Stop, a Food Truck and Street Lamps', () => {
    expect(count(all, 'road')).toBe(1);
    expect(count(all, 'bus-stop')).toBe(1);
    expect(count(all, 'food-truck')).toBe(1);
    expect(count(all, 'street-lamp')).toBe(2);
    expect(all.filter((e) => STREET_LIGHTS.has(e.shape)).length).toBeGreaterThanOrEqual(4);
    // The Street Lamps stand by the Road, between the building and it.
    const road = all.find((e) => e.shape === 'road')!;
    for (const lamp of all.filter((e) => e.shape === 'street-lamp'))
      expect(road.y - (lamp.y + lamp.height)).toBeLessThan(40);
  });

  it('opens the Foyer and the Main Hall with Double Doors', () => {
    expect(doors).toHaveLength(2);
  });
});

it('checks the four tabs well inside a frame budget', () => {
  const tabs = KINDS.map((k) => buildTemplate(k, 0, 0));
  const ms = cpuMsOf(() => {
    for (const els of tabs) template3dFit(els);
  });
  // Each tab measured at under 10 ms; 400 ms for all four leaves room for a slow CI runner.
  expect(ms).toBeLessThan(cpuBudgetMs(400));
});
