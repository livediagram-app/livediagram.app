import { describe, expect, it } from 'vitest';
import { isFloorShape, mountsOnWall, pieceFacing, type Element } from '@livehuddle/document';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { buildTemplate } from './build-template';
import { templateFloors } from './template-floors';
import { template3dFit } from './template-3d-fit';
import { modelFloorBox } from './template-model-box';
import type { TemplateKind } from './templates';

// docs/specs/012-collaboration/immersive-templates-more.md "Buildings with floors" and "Homes": what the immersive
// pass gives the Hotel and Suites, the Co-working Tower and the three Homes, tab by tab, with the 3D layout check on
// every floor and the Beds' walks (bed.md).

type Shape = Extract<Element, { type: 'shape' }>;
type Box = { x: number; y: number; width: number; height: number };

const KINDS: readonly TemplateKind[] = [
  'hotel-and-suites',
  'coworking-tower',
  'family-house',
  'city-townhouse',
  'country-cottage',
];

const shapes = (els: readonly Element[]) => els.filter((e): e is Shape => e.type === 'shape');
/** Every tab of a template, the first buildTemplate's, by name. */
const tabsOf = (kind: TemplateKind): Record<string, Shape[]> => ({
  first: shapes(buildTemplate(kind, 0, 0)),
  ...Object.fromEntries(templateFloors(kind).map((f) => [f.name, shapes(f.build(0, 0))])),
});
// Where a piece stands: its model's footprint in 3D (template-model-box.ts), or its box for a piece hung on a wall.
const middle = (e: Box & { shape?: string }) => {
  const b = e.shape && !mountsOnWall(e.shape) ? modelFloorBox(e as Shape) : e;
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
};
const within = (p: { x: number; y: number }, b: Box) =>
  p.x >= b.x && p.x <= b.x + b.width && p.y >= b.y && p.y <= b.y + b.height;
const meets = (a: Box, b: Box) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
const roomNamed = (els: readonly Shape[], name: string) => {
  const room = els.find((e) => e.shape === 'room' && e.label === name);
  expect(room, name).toBeDefined();
  return room!;
};
/** The pieces of a kind (and type) standing in a room. */
const inRoom = (els: readonly Shape[], name: string, kind: string, variant?: string) => {
  const room = roomNamed(els, name);
  return els.filter(
    (e) =>
      e.shape === kind &&
      (variant === undefined || e.variant === variant) &&
      within(middle(e), room),
  );
};
const count = (els: readonly Shape[], kind: string, variant?: string) =>
  els.filter((e) => e.shape === kind && (variant === undefined || e.variant === variant)).length;
/** A room's pieces, by kind: `{ kind: minimum }`. */
function expectRoom(els: readonly Shape[], name: string, want: Record<string, number>) {
  for (const [key, n] of Object.entries(want)) {
    const [kind, variant] = key.split(':') as [string, string | undefined];
    expect(inRoom(els, name, kind, variant).length, `${name}: ${key}`).toBeGreaterThanOrEqual(n);
  }
}
function expectTab(els: readonly Shape[], want: Record<string, number>) {
  for (const [key, n] of Object.entries(want)) {
    const [kind, variant] = key.split(':') as [string, string | undefined];
    expect(count(els, kind, variant), key).toBeGreaterThanOrEqual(n);
  }
}

describe.each(KINDS)('the %s, every tab', (kind) => {
  const tabs = Object.entries(tabsOf(kind));

  it('passes the 3D layout check on every floor, well inside its budget', () => {
    for (const [name, els] of tabs)
      expect(
        template3dFit(els).map((i) => `${name} [${i.rule}] ${i.message}`),
        name,
      ).toEqual([]);
    const biggest = tabs.map(([, els]) => els).sort((a, b) => b.length - a.length)[0]!;
    const ms = cpuMsOf(() => {
      for (let i = 0; i < 3; i++) template3dFit(biggest);
    });
    expect(ms / 3).toBeLessThan(cpuBudgetMs(400));
  });

  // immersive-templates.md "Light indoors": every room people sit or work in has a lamp.
  it('lights every room someone sits or works in', () => {
    const SEATS = new Set([
      'chair',
      'sofa',
      'desk',
      'hot-desk',
      'standing-desk',
      'bed',
      'bean-bag',
      'reading-nook',
      'bar-stool',
      'meeting-table',
      'office-pod',
      'nap-pod',
    ]);
    const LAMPS = new Set(['floor-lamp', 'table-lamp', 'desk-lamp', 'focus-light']);
    for (const [name, els] of tabs)
      for (const room of els.filter((e) => e.shape === 'room')) {
        const holds = (set: Set<string>) =>
          els.some((e) => set.has(e.shape) && within(middle(e), room));
        if (holds(SEATS)) expect(holds(LAMPS), `${name} ${room.label}`).toBe(true);
      }
  });

  // immersive-templates.md "Trees, rugs and doors": no site of four or more trees is all one species.
  it('mixes its tree species', () => {
    for (const [name, els] of tabs) {
      const trees = els.filter((e) => e.shape === 'tree');
      if (trees.length >= 4)
        expect(new Set(trees.map((t) => t.variant ?? 'oak')).size, name).toBeGreaterThan(1);
    }
  });
});

// bed.md "In the templates" and immersive-templates-more.md "Testing": a Double keeps a 120 px walk along both sides,
// a Single along one, beside the foot of its length (its lamps stand by the rest, a Floor Lamp's foot about halfway
// down a bed against the back wall), inside its room and clear of every piece.
describe('the Beds', () => {
  const WALK = 120;
  // The foot 40% of the bed's length.
  const FOOT = 0.4;
  const walks = (bed: Shape): Box[] => {
    const along = pieceFacing(bed) === 'n' || pieceFacing(bed) === 's';
    const foot = pieceFacing(bed) === 'n' || pieceFacing(bed) === 'w' ? 1 : 0;
    if (along) {
      const y = bed.y + (foot ? bed.height * (1 - FOOT) : 0);
      return [
        { x: bed.x - WALK, y, width: WALK, height: bed.height * FOOT },
        { x: bed.x + bed.width, y, width: WALK, height: bed.height * FOOT },
      ];
    }
    const x = bed.x + (foot ? bed.width * (1 - FOOT) : 0);
    return [
      { x, y: bed.y - WALK, width: bed.width * FOOT, height: WALK },
      { x, y: bed.y + bed.height, width: bed.width * FOOT, height: WALK },
    ];
  };
  const clear = (strip: Box, room: Shape, els: readonly Shape[]) =>
    strip.x >= room.x &&
    strip.y >= room.y &&
    strip.x + strip.width <= room.x + room.width &&
    strip.y + strip.height <= room.y + room.height &&
    !els.some(
      (e) =>
        !isFloorShape(e.shape) &&
        !mountsOnWall(e.shape) &&
        !['room', 'door', 'window', 'bed'].includes(e.shape) &&
        meets(modelFloorBox(e), strip),
    );

  it.each(KINDS.filter((k) => k !== 'coworking-tower'))('keep their walks in the %s', (kind) => {
    for (const [name, els] of Object.entries(tabsOf(kind)))
      for (const bed of els.filter((e) => e.shape === 'bed')) {
        const room = els.find((r) => r.shape === 'room' && within(middle(bed), r))!;
        const open = walks(bed).filter((s) => clear(s, room, els)).length;
        expect(open, `${name} ${room.label} ${bed.variant ?? 'single'}`).toBeGreaterThanOrEqual(
          bed.variant === 'double' ? 2 : 1,
        );
      }
  });
});

describe('the Hotel and Suites', () => {
  const { first: lobby, Suites: suites, Rooftop: roof } = tabsOf('hotel-and-suites');

  it('dresses the Lobby, the Lobby Bar, the Ballroom, the Business Centre and the Library Lounge', () => {
    expectTab(lobby!, { 'fish-tank': 1, 'rug:persian': 2, 'photo-wall': 1, poster: 2 });
    expectRoom(lobby!, 'Lobby Bar', {
      jukebox: 1,
      'floor-lamp': 1,
      'meeting-table': 2,
      'table-lamp': 2,
    });
    expectRoom(lobby!, 'Ballroom', { podium: 1, 'stage-curtains': 1, balloons: 2, chair: 24 });
    const ballroom = roomNamed(lobby!, 'Ballroom');
    expect(
      lobby!.some((d) => d.shape === 'door' && d.variant === 'double' && meets(d, ballroom)),
    ).toBe(true);
    expectRoom(lobby!, 'Business Centre', {
      printer: 1,
      copier: 1,
      desk: 2,
      'desk-lamp': 2,
      'diagram-board:small': 1,
    });
    expectRoom(lobby!, 'Library Lounge', { 'reading-nook': 1, 'floor-lamp': 1, 'chess-table': 1 });
    // A Floor Lamp at each end of the two waiting sofas.
    expect(count(lobby!, 'floor-lamp')).toBeGreaterThanOrEqual(4 + 1 + 2 + 1);
  });

  it('makes the six Suites three kinds, two of each, every one with its bed, lamps and window', () => {
    const rooms = suites!.filter((e) => e.shape === 'room');
    expect(rooms).toHaveLength(6);
    const kinds = rooms.map((r) => {
      const beds = suites!.filter((e) => e.shape === 'bed' && within(middle(e), r));
      const types = beds.map((b) => b.variant ?? 'single').sort();
      expect(
        suites!.some((e) => e.shape === 'window' && meets(e, r)),
        r.label,
      ).toBe(true);
      expect(inRoom(suites!, r.label!, 'floor-lamp').length, r.label).toBeGreaterThanOrEqual(1);
      return types.join('+');
    });
    expect(kinds.sort()).toEqual([
      'double',
      'double',
      'double+single',
      'double+single',
      'single',
      'single',
    ]);
    for (const r of rooms) {
      const name = r.label!;
      const beds = inRoom(suites!, name, 'bed').map((b) => b.variant ?? 'single');
      if (beds.join() === 'double')
        expectRoom(suites!, name, {
          'floor-lamp': 2,
          sofa: 1,
          'rug:persian': 1,
          fireplace: 1,
          desk: 1,
          'table-lamp': 1,
          bookshelf: 1,
        });
      else if (beds.join() === 'single')
        expectRoom(suites!, name, {
          'standing-desk': 1,
          'focus-light': 1,
          desk: 1,
          'desk-lamp': 1,
          'world-clock': 1,
          'diagram-board:small': 1,
        });
      else expectRoom(suites!, name, { 'reading-nook': 1, 'bean-bag': 2, 'screen:small': 1 });
    }
  });

  it('lights the Rooftop and gives its bar a Karaoke Mic and its Spa a Weight Bench', () => {
    expectTab(roof!, { 'festoon-lights': 1, lantern: 4, 'tree:palm': 2, campfire: 1, bench: 3 });
    expectRoom(roof!, 'Rooftop Bar', { 'screen:small': 1, 'karaoke-mic': 1 });
    expectRoom(roof!, 'Spa Room', {
      'weight-bench': 1,
      'fish-tank': 1,
      'floor-lamp': 1,
      treadmill: 1,
    });
  });
});

describe('the Co-working Tower', () => {
  const { first: ground, 'Level 2': two, 'Level 3': three } = tabsOf('coworking-tower');

  it('gives the Ground Floor its Focus Lights, boards, posters, lamps, Fish Tank and kitchen', () => {
    expectTab(ground!, { 'fish-tank': 1, 'floor-lamp': 2 });
    expectRoom(ground!, 'Hot Desks', { 'focus-light': 12, 'plan-board': 1, poster: 4 });
    expectRoom(ground!, 'Meeting Room', { 'diagram-board:small': 1 });
    expectRoom(ground!, 'Cafe', { 'kitchen-counter': 1, kettle: 1, microwave: 1 });
  });

  it('lights Level 2 and gives its meeting rooms a Diagram Board and a Clock', () => {
    expectRoom(two!, 'Quiet Room', { 'desk-lamp': 2, 'floor-lamp': 1 });
    for (const name of ['Meeting Room A', 'Meeting Room B'])
      expectRoom(two!, name, { 'diagram-board:small': 1, 'world-clock': 1 });
    expectRoom(two!, 'Phone Booths', { 'water-cooler': 1, poster: 2 });
  });

  it('dresses the Event Floor, the Roof Bar and the games corner on Level 3', () => {
    expectRoom(three!, 'Event Floor', {
      podium: 1,
      'stage-curtains': 1,
      balloons: 2,
      'karaoke-mic': 1,
      screen: 2,
    });
    expectRoom(three!, 'Roof Bar', { 'floor-lamp': 1, 'chess-table': 1 });
    expectTab(three!, { 'arcade-machine': 2, 'ping-pong-table': 1, 'foosball-table': 1 });
  });
});

describe('the Family House', () => {
  const { first: down, Upstairs: up } = tabsOf('family-house');

  it('dresses Downstairs and gives it a lit back garden', () => {
    expectRoom(down!, 'Living Room', { 'fish-tank': 1, 'floor-lamp': 2, 'chess-table': 1 });
    expectRoom(down!, 'Kitchen', { 'table-lamp': 1 });
    expectRoom(down!, 'Playroom', {
      balloons: 1,
      'screen:small': 1,
      'karaoke-mic': 1,
      poster: 3,
      'diagram-board:small': 1,
    });
    expectRoom(down!, 'Cloakroom', { washbasin: 1 });
    expectTab(down!, {
      grass: 1,
      'garden-fence': 4,
      'garden-path': 1,
      'garden-bed': 2,
      'tree:cherry': 1,
      'tree:maple': 1,
      hammock: 1,
      'picnic-table': 1,
      'garden-umbrella': 1,
      pond: 1,
      'bike-rack': 1,
      lantern: 2,
      'festoon-lights': 1,
    });
  });

  it('puts two Single Beds in the Kids’ Room and a Double in the new Main Bedroom, Upstairs', () => {
    expectRoom(up!, 'Study', { 'desk-lamp': 2, 'plan-board': 1 });
    expectRoom(up!, 'Kids’ Room', { 'floor-lamp': 1, poster: 3 });
    expect(inRoom(up!, 'Kids’ Room', 'bed').filter((b) => b.variant !== 'double')).toHaveLength(2);
    expectRoom(up!, 'Main Bedroom', { 'bed:double': 1, 'floor-lamp': 2, bookshelf: 1 });
    expectRoom(up!, 'Reading Room', { 'floor-lamp': 2 });
  });
});

describe('the City Townhouse', () => {
  const { first: down, Upstairs: up, 'Roof Terrace': roof } = tabsOf('city-townhouse');

  it('dresses Downstairs and gives it a street', () => {
    expectRoom(down!, 'Front Room', { 'fish-tank': 1, 'floor-lamp': 1 });
    expectRoom(down!, 'Kitchen-Diner', { 'table-lamp': 2, 'calendar-wall': 1 });
    expectTab(down!, {
      road: 1,
      'garden-path': 1,
      'street-lamp': 2,
      'bus-stop': 1,
      'bike-rack': 1,
      'tree:cherry': 1,
    });
  });

  it('lights the Home Office and the Music Room, and adds a Bedroom with a Double Bed', () => {
    expectRoom(up!, 'Home Office', {
      'focus-light': 3,
      'desk-lamp': 3,
      'plan-board': 1,
      'diagram-board:small': 1,
    });
    expectRoom(up!, 'Music Room', { 'screen:small': 1, 'karaoke-mic': 1, 'floor-lamp': 1 });
    expectRoom(up!, 'Bathroom', { washbasin: 1 });
    expectRoom(up!, 'Bedroom', { 'bed:double': 1, 'floor-lamp': 2 });
  });

  it('strings Festoon Lights on the Roof Terrace, with Team Gardens and cherries', () => {
    expectTab(roof!, { 'festoon-lights': 1, lantern: 1, 'garden-bed': 2, 'chess-table': 1 });
    const trees = roof!.filter((e) => e.shape === 'tree');
    expect(trees.length).toBeGreaterThan(0);
    expect(trees.every((t) => t.variant === 'cherry')).toBe(true);
  });
});

describe('the Country Cottage', () => {
  const { first: down, Upstairs: up } = tabsOf('country-cottage');

  it('lights the Kitchen and the Snug, and runs a stream with a Bridge past the garden', () => {
    expectRoom(down!, 'Farmhouse Kitchen', { 'floor-lamp': 1 });
    expectRoom(down!, 'Snug', { 'floor-lamp': 1, 'chess-table': 1, 'rug:kilim': 1 });
    expectTab(down!, {
      river: 1,
      bridge: 1,
      'tree:willow': 1,
      'tree:birch': 1,
      'tree:pine': 1,
      'tree:maple': 1,
      'garden-bed': 3,
      'picnic-table': 1,
      campfire: 1,
      bench: 3,
      signpost: 1,
      lantern: 4,
      'garden-torch': 2,
    });
  });

  it('dresses the Attic Studio and adds a Bedroom under the eaves', () => {
    expectRoom(up!, 'Attic Studio', {
      'diagram-board:small': 1,
      poster: 4,
      'desk-lamp': 1,
      'floor-lamp': 1,
    });
    expectRoom(up!, 'Reading Room', { 'floor-lamp': 2 });
    expectRoom(up!, 'Bedroom', { 'bed:double': 1, 'floor-lamp': 1, 'rug:kilim': 1 });
  });
});
