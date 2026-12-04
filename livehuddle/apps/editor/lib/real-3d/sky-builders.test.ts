// docs/specs/008-canvas/sky-and-weather.md: what is indoors, where rain falls, the night wash, the lamps' light and
// the windows' views, each built from the board alone and cheaply.
import { describe, expect, it } from 'vitest';
import { cpuBudgetMs, cpuLeastMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { createShape } from '@livehuddle/document';
import { indoorAt, indoorBoxes, type Box } from './indoor-boxes';
import { fieldCapacity, precipField } from './precip-field';
import { nightWash } from './night-wash';
import {
  CAMPFIRE_LIGHT_Z,
  FIREPLACE_LIGHT_Z,
  flickerPhase,
  LAMP_LIGHT_MAX,
  lampLights,
} from './lamp-lights';
import { RISE } from './models/kit';
import { festoonBulbs } from '@livehuddle/document';
import { PANE_CORNERS, WINDOW_VIEW_INDEX, windowPanes, writePaneFades } from './window-views';
import { spaceWalls } from '@/lib/space-3d/space-3d-walls';

const room = (id: string, x: number, y: number, w = 400, h = 300, rotation = 0) => ({
  id,
  type: 'shape',
  shape: 'room',
  x,
  y,
  width: w,
  height: h,
  rotation,
});

const grid = (n: number) =>
  Array.from({ length: n }, (_, i) => room(`r${i}`, (i % 8) * 600, Math.floor(i / 8) * 500));

describe('indoors', () => {
  it('boxes rooms, corridors and pods, a turned one round its corners', () => {
    const boxes = indoorBoxes([
      room('a', 0, 0),
      { ...room('b', 1000, 0, 200, 100, 90), shape: 'corridor' },
      { id: 'c', type: 'shape', shape: 'bench', x: 0, y: 0, width: 10, height: 10 },
    ]);
    expect(boxes).toHaveLength(2);
    expect(boxes[1]).toEqual({ x0: 1050, y0: -50, x1: 1150, y1: 150 });
    expect(indoorAt(boxes, 10, 10)).toBe(true);
    expect(indoorAt(boxes, 600, 10)).toBe(false);
  });
});

describe('the rain field', () => {
  it('never puts a drop or ring inside a room', () => {
    const boxes = indoorBoxes(grid(60));
    for (const kind of ['rain', 'ring', 'snow'] as const) {
      const out = new Float32Array(fieldCapacity(kind) * 3);
      const n = precipField({ x: 1000, y: 800 }, boxes, kind, out);
      expect(n).toBeGreaterThan(0);
      for (let i = 0; i < n; i++) expect(indoorAt(boxes, out[i * 3]!, out[i * 3 + 1]!)).toBe(false);
    }
  });

  it('is the same drops for everyone, and fills the whole field out of doors', () => {
    const a = new Float32Array(fieldCapacity('rain') * 3);
    const b = new Float32Array(fieldCapacity('rain') * 3);
    expect(precipField({ x: 5, y: 5 }, [], 'rain', a)).toBe(fieldCapacity('rain'));
    precipField({ x: 100, y: 100 }, [], 'rain', b);
    expect(Array.from(a)).toEqual(Array.from(b));
  });

  it('refills round 60 rooms within its budget', () => {
    const boxes = indoorBoxes(grid(60));
    const out = new Float32Array(fieldCapacity('rain') * 3);
    // The least of a few runs: a refill is about 0.5 to 1 ms, and a single sample also counted the first call's
    // compile and whatever the collector did meanwhile (12.7 ms once, against this 4 ms budget).
    const ms = cpuLeastMsOf(() => precipField({ x: 2000, y: 1000 }, boxes, 'rain', out));
    expect(ms).toBeLessThan(cpuBudgetMs(4));
  });
});

const area = (tris: Float32Array) => {
  let s = 0;
  for (let i = 0; i < tris.length; i += 6) {
    const [ax, ay, bx, by, cx, cy] = tris.subarray(i, i + 6);
    s += Math.abs((bx! - ax!) * (cy! - ay!) - (cx! - ax!) * (by! - ay!)) / 2;
  }
  return s;
};

describe('the night wash', () => {
  it('covers the region exactly once, indoors where the rooms are', () => {
    const boxes: Box[] = [
      { x0: 0, y0: 0, x1: 100, y1: 100 },
      { x0: 50, y0: 50, x1: 200, y1: 120 },
    ];
    const w = nightWash(boxes);
    // The union of the two rooms.
    expect(area(w.indoor)).toBeCloseTo(100 * 100 + 150 * 70 - 50 * 50, 3);
    const side = 40_000 * 2 + 200;
    const height = 40_000 * 2 + 120;
    expect(area(w.indoor) + area(w.outdoor)).toBeCloseTo(side * height, -2);
  });

  it('builds for 60 rooms within its budget', () => {
    const boxes = indoorBoxes(grid(60));
    const ms = cpuLeastMsOf(() => nightWash(boxes));
    expect(ms).toBeLessThan(cpuBudgetMs(25));
  });
});

describe('the lamps’ light', () => {
  it('lights every lamp kind at its shade, the street lamp the widest', () => {
    const kinds = ['floor-lamp', 'table-lamp', 'desk-lamp', 'street-lamp'] as const;
    const els = kinds.map((k, i) => ({ ...createShape(k, i * 200, 0), id: k }));
    const lights = lampLights([...els, { ...createShape('bench', 0, 0), id: 'b' }]);
    expect(lights).toHaveLength(4);
    for (const l of lights) {
      expect(l.z).toBeGreaterThan(l.poolZ);
      expect(Number.isFinite(l.x + l.y + l.px + l.py)).toBe(true);
    }
    expect(Math.max(...lights.map((l) => l.pool))).toBe(lights[3]!.pool);
  });

  it('lights the outdoor lights: two globes, a bulb each, flames that flicker', () => {
    const at = (k: Parameters<typeof createShape>[0], x: number) => ({
      ...createShape(k, x, 0),
      id: k,
    });
    const post = lampLights([at('lamppost', 0)]);
    expect(post).toHaveLength(2);
    expect(post[0]!.pool).toBeGreaterThan(lampLights([at('street-lamp', 0)])[0]!.pool);
    expect(post[1]!.pool).toBe(0);
    expect(post[0]!.x).toBeLessThan(post[1]!.x);
    const festoon = lampLights([at('festoon-lights', 0)]);
    expect(festoon).toHaveLength(festoonBulbs(320).length);
    for (const b of festoon) expect(b.z).toBeGreaterThan(40);
    const [bollard, lantern, torch] = lampLights([
      at('bollard-light', 0),
      at('lantern', 100),
      at('garden-torch', 200),
    ]);
    expect(bollard!.flicker).toBeUndefined();
    expect(lantern!.flicker).toBeGreaterThan(0);
    expect(torch!.flicker).toBeGreaterThan(0);
    expect(lantern!.flicker).not.toBe(torch!.flicker);
    expect(flickerPhase(1, 2)).toBe(flickerPhase(1, 2));
  });

  it('caps the lights and builds 200 lamps and 20 long festoons within its budget', () => {
    const els = [
      ...Array.from({ length: 200 }, (_, i) => ({
        ...createShape('lantern', i * 40, 0),
        id: `l${i}`,
      })),
      ...Array.from({ length: 20 }, (_, i) => ({
        ...createShape('festoon-lights', 0, 200 + i * 120),
        id: `f${i}`,
        width: 2000,
      })),
    ];
    expect(lampLights(els).length).toBeLessThanOrEqual(LAMP_LIGHT_MAX);
    const many = Array.from({ length: 60 }, (_, i) => ({
      ...createShape('festoon-lights', 0, i * 120),
      id: `m${i}`,
      width: 2000,
    }));
    expect(lampLights(many)).toHaveLength(LAMP_LIGHT_MAX);
    expect(cpuLeastMsOf(() => lampLights(els))).toBeLessThan(cpuBudgetMs(6));
  });

  it('lights a fire as a lamp: a Campfire and a Fireplace glow at their flames and flicker', () => {
    const campfire = { ...createShape('campfire', 0, 0), id: 'c' };
    const fireplace = { ...createShape('fireplace', 400, 0), id: 'f' };
    const [camp, hearth] = lampLights([campfire, fireplace]);
    // The Campfire's light is at its middle, lit at its flames' heart, its pool wider than a Garden Torch's.
    expect(camp!.x).toBeCloseTo(campfire.x + campfire.width / 2, 0);
    expect(camp!.z).toBeCloseTo(CAMPFIRE_LIGHT_Z * RISE);
    const torch = lampLights([{ ...createShape('garden-torch', 0, 0), id: 't' }])[0]!;
    expect(camp!.pool).toBeGreaterThan(torch.pool);
    expect(camp!.flicker).toBeGreaterThan(0);
    // The Fireplace throws its pool forward, onto the floor in front of its hearth.
    expect(hearth!.z).toBeCloseTo(FIREPLACE_LIGHT_Z * RISE);
    expect(hearth!.py).toBeGreaterThan(hearth!.y);
    expect(hearth!.flicker).toBeGreaterThan(0);
    expect(camp!.flicker).not.toBe(hearth!.flicker);
  });

  it('builds 500 fires within its budget, one light each', () => {
    const fires = Array.from({ length: 500 }, (_, i) => ({
      ...createShape(i % 2 ? 'campfire' : 'fireplace', (i % 25) * 160, Math.floor(i / 25) * 160),
      id: `fire${i}`,
    }));
    expect(lampLights(fires)).toHaveLength(500);
    expect(cpuLeastMsOf(() => lampLights(fires))).toBeLessThan(cpuBudgetMs(6));
  });
});

describe('the window views', () => {
  it('puts the view on the face toward the room and the glow outside', () => {
    const r = room('r', 0, 0);
    // A window in the room's back wall (its face 31 px down the room's box), facing in (down the canvas).
    const win = { ...createShape('window', 140, 19), id: 'w', rotation: 0 };
    const els = [r, win] as Parameters<typeof spaceWalls>[0];
    const p = windowPanes(spaceWalls(els), els);
    expect(p.count).toBe(12);
    const insideY = p.positions[1]!;
    const outsideY = p.positions[6 * 3 + 1]!;
    expect(insideY).toBeGreaterThan(outsideY);
    expect(Array.from(p.sides.subarray(0, 6))).toEqual([1, 1, 1, 1, 1, 1]);
    expect(Array.from(p.sides.subarray(6))).toEqual([0, 0, 0, 0, 0, 0]);
    // Its wall, so it goes with that wall's cut-away.
    const wall = spaceWalls(els).find((w) => w.windowId === 'w')!;
    expect(p.walls).toEqual([wall.id]);
  });

  it('carries each window\'s View, Auto as -1, and gives See Through no quads (room-builder.md "Its View")', () => {
    const r = room('r', 0, 0);
    const at = (id: string, x: number, windowView?: string) => ({
      ...createShape('window', x, 19),
      id,
      width: 60,
      rotation: 0,
      ...(windowView ? { windowView } : {}),
    });
    const els = [
      r,
      at('a', 20),
      at('s', 100, 'sea'),
      at('m', 180, 'mountains'),
      at('t', 260, 'see-through'),
    ] as Parameters<typeof spaceWalls>[0];
    const p = windowPanes(spaceWalls(els), els);
    expect(p.count).toBe(3 * PANE_CORNERS);
    expect(p.views).toHaveLength(p.count);
    const perWindow = [0, 1, 2].map((i) => p.views[i * PANE_CORNERS]);
    expect(perWindow.sort()).toEqual(
      [WINDOW_VIEW_INDEX.auto, WINDOW_VIEW_INDEX.sea, WINDOW_VIEW_INDEX.mountains].sort(),
    );
    // Every corner of a window carries its view.
    for (let i = 0; i < 3; i++)
      expect(new Set(p.views.subarray(i * PANE_CORNERS, (i + 1) * PANE_CORNERS)).size).toBe(1);
    const tWall = spaceWalls(els).find((w) => w.windowId === 't')!;
    expect(p.walls).not.toContain(tWall.id);
    // City and Countryside pick their own rows whatever the floor.
    const one = [r, at('c', 20, 'city')] as typeof els;
    const city = windowPanes(spaceWalls(one), one);
    expect(city.views[0]).toBe(WINDOW_VIEW_INDEX.city);
  });

  it('fades each window with its wall, writing only what changed (sky-and-weather.md)', () => {
    const out = new Float32Array(3 * PANE_CORNERS).fill(1);
    const fade = new Map([['b', 0.25]]);
    const of = (id: string) => fade.get(id) ?? 1;
    // A wall standing changes nothing; a wall going down fades its windows' corners alone.
    expect(writePaneFades(['a', 'b', 'c'], of, out)).toBe(true);
    expect(Array.from(out.subarray(0, PANE_CORNERS))).toEqual(Array(PANE_CORNERS).fill(1));
    expect(Array.from(out.subarray(PANE_CORNERS, 2 * PANE_CORNERS))).toEqual(
      Array(PANE_CORNERS).fill(0.25),
    );
    // A still frame writes nothing, and one that brings the wall back up writes it back.
    expect(writePaneFades(['a', 'b', 'c'], of, out)).toBe(false);
    fade.set('b', 1);
    expect(writePaneFades(['a', 'b', 'c'], of, out)).toBe(true);
    expect(out.every((v) => v === 1)).toBe(true);
  });

  it('builds 200 windows within its budget', () => {
    const els = [] as Parameters<typeof spaceWalls>[0][number][];
    for (let i = 0; i < 40; i++) {
      els.push(room(`r${i}`, (i % 8) * 600, Math.floor(i / 8) * 500) as never);
      for (let k = 0; k < 5; k++)
        els.push({
          ...createShape('window', (i % 8) * 600 + 10 + k * 70, Math.floor(i / 8) * 500 + 19),
          id: `w${i}-${k}`,
          width: 60,
        });
    }
    const walls = spaceWalls(els);
    expect(windowPanes(walls, els).count).toBe(200 * 12);
    const ms = cpuLeastMsOf(() => windowPanes(walls, els));
    expect(ms).toBeLessThan(cpuBudgetMs(5));
    // Each frame reads every window's fade: well under a frame for 200 of them, nothing written when still.
    const panes = windowPanes(walls, els);
    const out = new Float32Array(panes.count).fill(1);
    const fadeMs = cpuLeastMsOf(() => writePaneFades(panes.walls, () => 1, out));
    expect(fadeMs).toBeLessThan(cpuBudgetMs(0.2));
  });
});
