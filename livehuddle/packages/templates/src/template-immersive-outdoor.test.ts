import { describe, expect, it } from 'vitest';
import type { Element, ShapeElement } from '@livehuddle/document';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { buildTemplate } from './build-template';
import { template3dFit } from './template-3d-fit';
import { templateFloors } from './template-floors';
import { modelFloorBox } from './template-model-box';
import type { TemplateKind } from './templates';

// docs/specs/012-collaboration/immersive-templates-more.md "Outdoor and Recreation": what the immersive pass gives the
// Garden Retreat, the City Park, the Beach Offsite, the Festival Field, the Rooftop Bar and the Cafe, and that every
// tab of each still passes the 3D layout check (immersive-templates.md "The check on every tab").

type Box = { x: number; y: number; width: number; height: number };
const KINDS: readonly TemplateKind[] = [
  'garden-retreat',
  'city-park',
  'beach-offsite',
  'festival-field',
  'rooftop-bar',
  'cafe',
];
const tabs = (kind: TemplateKind): Element[][] => [
  buildTemplate(kind, 0, 0),
  ...templateFloors(kind).map((f) => f.build(0, 0)),
];
const shapes = (els: readonly Element[]) =>
  els.filter((e): e is ShapeElement => e.type === 'shape');
const built = new Map(KINDS.map((k) => [k, shapes(buildTemplate(k, 0, 0))]));
const all = (kind: TemplateKind) => built.get(kind)!;
const count = (kind: TemplateKind, shape: string) =>
  all(kind).filter((e) => e.shape === shape).length;
const trees = (kind: TemplateKind, variant: string) =>
  all(kind).filter((e) => e.shape === 'tree' && (e.variant ?? 'oak') === variant).length;
const room = (kind: TemplateKind, name: string) =>
  all(kind).find((e) => e.shape === 'room' && e.label === name)!;
// What stands in a room: where its model stands (template-model-box.ts), wholly inside the room's box.
const inside = (e: ShapeElement, r: Box) => {
  const p = modelFloorBox(e);
  return (
    p.x >= r.x && p.y >= r.y && p.x + p.width <= r.x + r.width && p.y + p.height <= r.y + r.height
  );
};
const within = (kind: TemplateKind, name: string, shape: string) => {
  const r = room(kind, name);
  return all(kind).filter((e) => e.shape === shape && inside(e, r)).length;
};
const LAMPS = new Set(['floor-lamp', 'table-lamp', 'desk-lamp', 'focus-light']);
const OUTDOOR_LIGHTS = ['lamppost', 'festoon-lights', 'bollard-light', 'lantern', 'garden-torch'];

describe.each(KINDS)('the %s Space, made immersive', (kind) => {
  it('passes the 3D layout check on every tab', () => {
    for (const els of tabs(kind))
      expect(template3dFit(els).map((i) => `[${i.rule}] ${i.message}`)).toEqual([]);
  });

  it('lights every room someone sits in, and its walks outdoors', () => {
    const els = all(kind);
    // The Restroom is the one room nobody sits in.
    for (const r of els.filter((e) => e.shape === 'room' && e.label !== 'Restroom'))
      expect(
        els.some((e) => LAMPS.has(e.shape) && inside(e, r)),
        `${String(r.label)} has a lamp`,
      ).toBe(true);
    expect(els.some((e) => OUTDOOR_LIGHTS.includes(e.shape))).toBe(true);
  });

  it('plants no Oak where a species suits the place better, and no site all one species', () => {
    const species = new Set(
      all(kind)
        .filter((e) => e.shape === 'tree')
        .map((e) => e.variant ?? 'oak'),
    );
    if (count(kind, 'tree') > 1 && kind !== 'beach-offsite')
      expect(species.size).toBeGreaterThan(1);
  });
});

it('checks the busiest of them well inside a frame budget', () => {
  const els = buildTemplate('festival-field', 0, 0);
  const ms = cpuMsOf(() => {
    for (let i = 0; i < 3; i++) template3dFit(els);
  });
  expect(ms / 3).toBeLessThan(cpuBudgetMs(400));
});

describe('the Garden Retreat', () => {
  const kind = 'garden-retreat';
  it('grows the Summer House and dresses it, and adds a glass Greenhouse of Team Gardens', () => {
    const house = room(kind, 'Summer House');
    expect(house.width).toBeGreaterThanOrEqual(560);
    expect(house.height).toBeGreaterThanOrEqual(480);
    for (const shape of ['whiteboard-easel', 'floor-lamp', 'bookshelf', 'meeting-table'])
      expect(within(kind, 'Summer House', shape), shape).toBe(1);
    const green = room(kind, 'Greenhouse');
    expect(green.variant).toBe('glass');
    expect(within(kind, 'Greenhouse', 'garden-bed')).toBe(2);
    expect(within(kind, 'Greenhouse', 'plant')).toBe(4);
    expect(within(kind, 'Greenhouse', 'bench')).toBe(1);
  });

  it('runs a stream under a Bridge, a Fountain where the paths cross, and lights them by place', () => {
    expect(count(kind, 'river')).toBe(1);
    expect(count(kind, 'bridge')).toBe(1);
    expect(count(kind, 'fountain')).toBe(1);
    for (const shape of ['picnic-table', 'garden-umbrella', 'signpost', 'chess-table'])
      expect(count(kind, shape), shape).toBe(1);
    expect(trees(kind, 'willow')).toBeGreaterThanOrEqual(1);
    expect(trees(kind, 'cherry')).toBe(2);
    expect(trees(kind, 'birch')).toBe(1);
    // Lanterns at the pond and the Bridge's ends, Festoon Lights by the fire, Bollard Lights down the path.
    expect(count(kind, 'lantern')).toBeGreaterThanOrEqual(6);
    expect(count(kind, 'festoon-lights')).toBe(1);
    expect(count(kind, 'bollard-light')).toBeGreaterThanOrEqual(4);
    expect(count(kind, 'street-lamp')).toBe(0);
  });
});

describe('the City Park', () => {
  const kind = 'city-park';
  it('grows to about 2200 x 1500, a Road along its edge with a Bus Stop and a Food Truck', () => {
    const [grass] = all(kind).filter((e) => e.shape === 'grass');
    expect(grass!.width).toBe(2200);
    expect(grass!.height).toBeGreaterThanOrEqual(1300);
    expect(count(kind, 'road')).toBe(1);
    expect(count(kind, 'bus-stop')).toBe(1);
    expect(count(kind, 'food-truck')).toBe(1);
  });

  it('gives the lawn chess, balloons, a pond, picnic tables, a community garden and signposts', () => {
    expect(count(kind, 'chess-table')).toBe(2);
    expect(count(kind, 'balloons')).toBe(2);
    expect(count(kind, 'pond')).toBe(1);
    expect(count(kind, 'picnic-table')).toBe(3);
    expect(count(kind, 'garden-umbrella')).toBeGreaterThanOrEqual(2);
    expect(count(kind, 'garden-bed')).toBe(2);
    expect(count(kind, 'bike-rack')).toBe(1);
    expect(count(kind, 'signpost')).toBe(2);
    // No Karaoke Mic: the bandstand has no wall for a Screen.
    expect(count(kind, 'karaoke-mic')).toBe(0);
    expect(trees(kind, 'cherry')).toBeGreaterThanOrEqual(3);
    expect(trees(kind, 'maple')).toBeGreaterThanOrEqual(2);
    expect(trees(kind, 'willow')).toBeGreaterThanOrEqual(2);
  });

  it('lights the plaza with Lampposts, the picnic tables with Festoons, and the Road alone with Street Lamps', () => {
    expect(count(kind, 'lamppost')).toBeGreaterThanOrEqual(3);
    expect(count(kind, 'festoon-lights')).toBeGreaterThanOrEqual(1);
    const [road] = all(kind).filter((e) => e.shape === 'road');
    const lamps = all(kind).filter((e) => e.shape === 'street-lamp');
    expect(lamps).toHaveLength(2);
    for (const lamp of lamps)
      expect(modelFloorBox(lamp).y - (road!.y + road!.height)).toBeLessThan(96);
  });
});

describe('the Beach Offsite', () => {
  const kind = 'beach-offsite';
  it('plants palms only, eight or more', () => {
    expect(trees(kind, 'palm')).toBeGreaterThanOrEqual(8);
    expect(trees(kind, 'palm')).toBe(count(kind, 'tree'));
  });

  it('serves from a Food Truck, and lines the shore with umbrellas, benches, picnic tables and hammocks', () => {
    expect(count(kind, 'food-truck')).toBe(1);
    expect(count(kind, 'garden-umbrella')).toBeGreaterThanOrEqual(5);
    expect(count(kind, 'bench')).toBeGreaterThanOrEqual(9);
    expect(count(kind, 'picnic-table')).toBe(2);
    expect(count(kind, 'hammock')).toBeGreaterThanOrEqual(4);
    expect(count(kind, 'chess-table')).toBe(1);
  });

  it('plans in the Beach Hut and sings in the Tiki Bar', () => {
    for (const shape of ['plan-board', 'whiteboard-easel', 'sofa'])
      expect(within(kind, 'Beach Hut', shape), shape).toBe(1);
    expect(within(kind, 'Tiki Bar', 'karaoke-mic')).toBe(1);
    expect(within(kind, 'Tiki Bar', 'balloons')).toBe(2);
    const tiki = room(kind, 'Tiki Bar');
    expect(
      all(kind).some(
        (e) =>
          e.shape === 'screen' && e.variant === 'small' && modelFloorBox(e).x < tiki.x + tiki.width,
      ),
    ).toBe(true);
  });

  it('lights the fire and the boardwalk with Garden Torches, and the Tiki Bar terrace with Festoons', () => {
    expect(count(kind, 'garden-torch')).toBeGreaterThanOrEqual(8);
    expect(count(kind, 'festoon-lights')).toBe(1);
    expect(count(kind, 'street-lamp')).toBe(0);
  });

  it('stands no torch in front of a bench, where its pole rose across the bench in 3D', () => {
    const benches = all(kind).filter((e) => e.shape === 'bench');
    for (const t of all(kind).filter((e) => e.shape === 'garden-torch')) {
      const tx = t.x + t.width / 2;
      const ty = t.y + t.height / 2;
      for (const b of benches) {
        const across = tx > b.x - 10 && tx < b.x + b.width + 10;
        const justInFront = ty > b.y && ty < b.y + b.height + 160;
        expect(across && justInFront, `torch ${t.id} before bench ${b.id}`).toBe(false);
      }
    }
  });
});

describe('the Festival Field', () => {
  const kind = 'festival-field';
  it('serves a food court of three Food Trucks, and puts Balloons and a Karaoke Mic at the stage', () => {
    expect(count(kind, 'food-truck')).toBe(3);
    const trucks = all(kind).filter((e) => e.shape === 'food-truck');
    expect(new Set(trucks.map((t) => t.y)).size).toBe(1);
    expect(count(kind, 'balloons')).toBe(4);
    expect(count(kind, 'karaoke-mic')).toBe(1);
  });

  it('adds a Restroom block and an Info Tent with a desk, the Directory and a board', () => {
    expect(within(kind, 'Restroom', 'toilet-cubicle')).toBe(2);
    expect(within(kind, 'Restroom', 'washbasin')).toBe(1);
    expect(count(kind, 'hand-dryer')).toBe(1);
    for (const shape of ['reception-desk', 'directory'])
      expect(within(kind, 'Info Tent', shape), shape).toBe(1);
    const board = all(kind).find((e) => e.shape === 'notice-board')!;
    expect(board.noticeNotes?.length).toBeGreaterThan(0);
  });

  it('arrives by a Road with a Bus Stop at the gate, a Car Park and a Bike Rack', () => {
    for (const shape of ['road', 'bus-stop', 'car-park', 'bike-rack'])
      expect(count(kind, shape), shape).toBe(1);
    const labels = all(kind)
      .filter((e) => e.shape === 'signpost')
      .map((e) => e.label);
    expect(labels.sort()).toEqual(['Bar', 'Food', 'Main Stage']);
    for (const species of ['oak', 'maple', 'birch'])
      expect(trees(kind, species), species).toBeGreaterThan(0);
  });

  it('lights the field by place', () => {
    expect(count(kind, 'festoon-lights')).toBeGreaterThanOrEqual(3);
    expect(count(kind, 'lamppost')).toBeGreaterThanOrEqual(4);
    expect(count(kind, 'street-lamp')).toBe(2);
    expect(count(kind, 'garden-torch')).toBe(4);
  });
});

describe('the Rooftop Bar', () => {
  const kind = 'rooftop-bar';
  it('gathers round a fire pit, sings at a Mic before the Small Screen, and grows palms and planters', () => {
    expect(count(kind, 'campfire')).toBe(1);
    expect(count(kind, 'bench')).toBe(3);
    for (const shape of ['jukebox', 'karaoke-mic']) expect(count(kind, shape), shape).toBe(1);
    expect(all(kind).filter((e) => e.shape === 'screen' && e.variant === 'small')).toHaveLength(1);
    expect(count(kind, 'balloons')).toBe(2);
    expect(trees(kind, 'palm')).toBe(1);
    expect(trees(kind, 'cherry')).toBe(1);
    expect(count(kind, 'garden-bed')).toBe(2);
  });

  it('strings Festoons across the terrace, a Floor Lamp at each lounge and Lanterns at the doorway', () => {
    expect(count(kind, 'festoon-lights')).toBeGreaterThanOrEqual(1);
    expect(count(kind, 'floor-lamp')).toBe(2);
    expect(count(kind, 'lantern')).toBe(2);
  });
});

describe('the Cafe', () => {
  const kind = 'cafe';
  it('cooks at a Kitchen Counter, plays chess, lights its tables, and hangs the menu', () => {
    for (const shape of [
      'kitchen-counter',
      'kettle',
      'fridge',
      'notice-board',
      'bookshelf',
      'coat-rack',
    ])
      expect(within(kind, 'Cafe', shape), shape).toBe(1);
    expect(within(kind, 'Cafe', 'umbrella-stand')).toBe(1);
    expect(within(kind, 'Cafe', 'chess-table')).toBe(1);
    expect(within(kind, 'Cafe', 'table-lamp')).toBe(2);
    expect(within(kind, 'Cafe', 'floor-lamp')).toBe(1);
    const posters = all(kind).filter((e) => e.shape === 'poster');
    expect(posters.map((p) => p.variant)).toEqual([
      'small-landscape',
      'small-landscape',
      'small-landscape',
    ]);
    expect(all(kind).some((e) => e.shape === 'rug' && e.variant === 'striped')).toBe(true);
  });

  it('opens onto a pavement terrace, lit by Festoons and a Street Lamp at its kerb', () => {
    const cafe = room(kind, 'Cafe');
    const out = all(kind).filter((e) => modelFloorBox(e).y >= cafe.y + cafe.height);
    const has = (shape: string) => out.filter((e) => e.shape === shape).length;
    expect(has('garden-path')).toBeGreaterThanOrEqual(1);
    expect(has('bench')).toBe(2);
    expect(has('garden-umbrella')).toBe(1);
    expect(has('bike-rack')).toBe(1);
    expect(has('chess-table')).toBe(1);
    expect(has('festoon-lights')).toBeGreaterThanOrEqual(1);
    expect(has('street-lamp')).toBe(1);
  });
});
