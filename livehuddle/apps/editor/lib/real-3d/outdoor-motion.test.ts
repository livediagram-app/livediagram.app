// What moves on water and transport (docs/specs/009-elements/water-and-transport.md).
import { describe, expect, it } from 'vitest';
import { createShape, type Element } from '@livehuddle/document';
import {
  BUS_DWELL_S,
  BUS_SLOT_S,
  busAlong,
  busMotion,
  busOnLaneBetween,
  busWindow,
  fountainMotion,
  laneHasBus,
  lastBusDoors,
  lastBusWindow,
  lineMotion,
  outdoorRuns,
  riverMotion,
  TRAIN_SLOT_S,
  truckMotion,
  type MotionSink,
} from './outdoor-motion';

const T0 = 1_700_000_000;

const el = (id: string, kind: string, x: number, y: number, w?: number, h?: number, extra = {}) => {
  const base = createShape(kind as never, x, y);
  return { ...base, id, width: w ?? base.width, height: h ?? base.height, ...extra } as Element;
};

/** A sink that records what was drawn, by sort. */
function recorder() {
  const got = {
    box: [] as number[][],
    leaf: [] as number[][],
    ring: [] as number[][],
    carriage: [] as number[][],
    bus: [] as number[][],
  };
  const sink: MotionSink = {
    box: (...a) => void got.box.push(a),
    leaf: (...a) => void got.leaf.push(a),
    ring: (...a) => void got.ring.push(a),
    carriage: (...a) => void got.carriage.push(a),
    bus: (...a) => void got.bus.push(a),
  };
  return { got, sink };
}

describe('reading the board', () => {
  it('finds nothing to move on a board without these pieces', () => {
    const runs = outdoorRuns([el('r', 'road', 0, 0, 800, 136)]);
    expect(runs).toEqual({ rivers: [], lines: [], stops: [], trucks: [], fountains: [] });
  });

  it('runs no train indoors, and finds where a road crosses a line', () => {
    const line = el('t', 'train-line', 0, 300, 1200, 96);
    const crossing = el('c', 'road', 500, 200, 136, 300);
    const runs = outdoorRuns([line, crossing]);
    expect(runs.lines).toHaveLength(1);
    expect(runs.lines[0]!.crossings).toEqual([{ s: 568, half: 68 }]);
    const room = el('room', 'room', -100, 200, 1600, 400);
    expect(outdoorRuns([room, line]).lines).toHaveLength(0);
  });

  it('gives a Bus Stop the lane nearer it on the road beside it, and none far from a road', () => {
    const road = el('r', 'road', 0, 0, 1600, 136);
    const below = outdoorRuns([road, el('s', 'bus-stop', 700, 150)]).stops;
    expect(below).toHaveLength(1);
    // Below a road across: its bottom lane, which drives left to right.
    expect(below[0]!.lane.x1).toBeGreaterThan(below[0]!.lane.x0);
    const above = outdoorRuns([road, el('s', 'bus-stop', 700, -110)]).stops;
    expect(above[0]!.lane.x1).toBeLessThan(above[0]!.lane.x0);
    expect(outdoorRuns([road, el('s', 'bus-stop', 700, 400)]).stops).toHaveLength(0);
    // Too near an end for a bus to pull in.
    expect(outdoorRuns([road, el('s', 'bus-stop', 10, 150)]).stops).toHaveLength(0);
  });
});

describe('a river', () => {
  const runs = outdoorRuns([el('w', 'river', 0, 0, 1200, 160)]);
  it('drifts the same glints and leaves for everyone at the same moment, downstream', () => {
    const a = recorder();
    const b = recorder();
    riverMotion(runs.rivers[0]!, T0 + 12.5, a.sink);
    riverMotion(runs.rivers[0]!, T0 + 12.5, b.sink);
    expect(a.got).toEqual(b.got);
    expect(a.got.box.length).toBeGreaterThan(5);
    const later = recorder();
    riverMotion(runs.rivers[0]!, T0 + 13.5, later.sink);
    expect(later.got.box[0]![0]).not.toBe(a.got.box[0]![0]);
  });

  it('floats a leaf by now and then, not always', () => {
    let seen = 0;
    for (let t = 0; t < 600; t += 5) {
      const r = recorder();
      riverMotion(runs.rivers[0]!, T0 + t, r.sink);
      if (r.got.leaf.length) seen += 1;
    }
    expect(seen).toBeGreaterThan(10);
    expect(seen).toBeLessThan(110);
  });
});

describe('a train line', () => {
  const line = el('t', 'train-line', 0, 300, 1600, 96);
  const runs = outdoorRuns([line, el('c', 'road', 700, 200, 136, 300)]);
  const l = runs.lines[0]!;

  it('sends one train through in every slot, three or four carriages in its colour', () => {
    for (let k = 0; k < 6; k++) {
      let most = 0;
      for (let t = 0; t < TRAIN_SLOT_S; t += 0.5) {
        const r = recorder();
        lineMotion(l, (Math.floor(T0 / TRAIN_SLOT_S) + k) * TRAIN_SLOT_S + t, true, r.sink);
        most = Math.max(most, r.got.carriage.length);
        for (const c of r.got.carriage) expect(c[4]).toBe(l.tone);
      }
      expect(most).toBeGreaterThanOrEqual(3);
      expect(most).toBeLessThanOrEqual(4);
    }
  });

  it('blinks the crossing lights in turn only while a train is near, and none under reduced motion', () => {
    const lit = (t: number, moving = true) => {
      const r = recorder();
      lineMotion(l, t, moving, r.sink);
      return r.got.box.filter((b) => b[8] === 0xff3b30).length;
    };
    let on = 0;
    let off = 0;
    for (let t = 0; t < TRAIN_SLOT_S * 2; t += 0.25) {
      const n = lit(T0 + t);
      expect(n === 0 || n === 2).toBe(true);
      if (n) on += 1;
      else off += 1;
    }
    expect(on).toBeGreaterThan(0);
    expect(off).toBeGreaterThan(on);
    for (let t = 0; t < 300; t += 1) expect(lit(T0 + t, false)).toBe(0);
    const still = recorder();
    lineMotion(l, T0, false, still.sink);
    expect(still.got.carriage).toHaveLength(0);
    // The posts stand all the same: two posts, each a pole, a plate and two lamps.
    expect(still.got.box).toHaveLength(8);
  });
});

describe('a bus stop', () => {
  const road = el('r', 'road', 0, 0, 1600, 136);
  const st = outdoorRuns([road, el('s', 'bus-stop', 700, 150)]).stops[0]!;

  it('pulls a bus in to the stop, opens its doors for a few seconds and drives on', () => {
    let slot = Math.floor(T0 / BUS_SLOT_S);
    while (!busWindow(st, slot)) slot += 1;
    const { from, to } = lastBusWindow();
    expect(to - from).toBeGreaterThan(BUS_DWELL_S);
    let atStop = 0;
    let open = 0;
    let last = -Infinity;
    for (let age = 0; age < to - from; age += 0.1) {
      const s = busAlong(st, age);
      expect(s).toBeGreaterThanOrEqual(last - 1e-6);
      last = s;
      if (Math.abs(s - st.at) < 0.01) atStop += 0.1;
      if (lastBusDoors() > 0.5) open += 0.1;
    }
    expect(atStop).toBeGreaterThan(BUS_DWELL_S - 0.3);
    expect(open).toBeGreaterThan(3);
    const r = recorder();
    expect(busMotion(st, from + (to - from) / 2, r.sink)).toBe(true);
    expect(r.got.bus).toHaveLength(1);
    expect(r.got.box).toHaveLength(2);
  });

  it('keeps cars off its lane while the bus is on it', () => {
    let slot = Math.floor(T0 / BUS_SLOT_S);
    while (!busWindow(st, slot)) slot += 1;
    const { from, to } = lastBusWindow();
    expect(busOnLaneBetween(st, from - 2, from + 1)).toBe(true);
    expect(laneHasBus([st], 'r', st.laneIndex, from + 1, from + 2)).toBe(true);
    expect(laneHasBus([st], 'r', 1 - st.laneIndex, from + 1, from + 2)).toBe(false);
    expect(laneHasBus([st], 'other', st.laneIndex, from + 1, from + 2)).toBe(false);
    void to;
  });
});

describe('a food truck', () => {
  const tr = outdoorRuns([el('f', 'food-truck', 0, 0)]).trucks[0]!;
  it('lights its menu board and raises its hatch only while open', () => {
    const open = recorder();
    truckMotion(tr, true, open.sink);
    const shut = recorder();
    truckMotion(tr, false, shut.sink);
    expect(open.got.box).toHaveLength(3);
    expect(shut.got.box).toHaveLength(2);
    expect(open.got.box.at(-1)![8]).not.toBe(shut.got.box.at(-1)![8]);
  });
});

describe('a fountain', () => {
  it('runs its jets, spill, ripples and shimmer, the same at the same moment', () => {
    const fo = outdoorRuns([el('f', 'fountain', 0, 0)]).fountains[0]!;
    const a = recorder();
    const b = recorder();
    fountainMotion(fo, T0 + 3, a.sink);
    fountainMotion(fo, T0 + 3, b.sink);
    expect(a.got).toEqual(b.got);
    expect(a.got.box.length).toBe(32 + 5 + 10 + 4);
    expect(a.got.ring.length).toBe(8 + 3);
    // Every drop lies inside the fountain's box.
    for (const d of a.got.box) {
      expect(d[0]).toBeGreaterThan(0);
      expect(d[0]).toBeLessThan(136);
    }
  });
});
