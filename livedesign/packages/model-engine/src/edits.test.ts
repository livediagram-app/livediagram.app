import type { Vec3 } from './model';
import { describe, expect, it } from 'vitest';
import { MODEL_MAX_PARTS, plateOf, surfaceOf, type Model, type Part } from './model';
import { applyModelOps, diffModel, parseModelOps } from './ops';
import { parseModel, parsePart } from './parse';
import {
  landingHeight,
  addPart,
  alignParts,
  dropToPlate,
  besideOffset,
  clearSpot,
  duplicateParts,
  groupParts,
  mirrorParts,
  moveParts,
  newPartId,
  nextColour,
  patchParts,
  removeParts,
  scaleParts,
  selectionBounds,
  setHole,
  setPlate,
  setSurface,
  shapeDefaults,
  turnParts,
  ungroupParts,
  unitsOf,
  withGroups,
} from './edits';
import { partBounds, turnMatrix, turnOf, unionBox, apply3, partMatrix } from './geometry';

const box = (over: Partial<Part> = {}): Part => ({
  id: 'a',
  shape: 'box',
  size: [20, 20, 20],
  at: [0, 0, 0],
  colour: '#3b82f6',
  ...over,
});
const three: Model = {
  parts: [
    box({ id: 'a' }),
    box({ id: 'b', at: [40, 0, 0], group: 'g' }),
    box({ id: 'c', at: [80, 0, 5], group: 'g' }),
  ],
};

describe('geometry', () => {
  it('turns about X, then Y, then Z and reads the turn back', () => {
    for (const t of [
      [30, 0, 0],
      [0, 45, 0],
      [10, 20, 30],
      [-120, 60, 170],
    ] as [number, number, number][])
      expect(turnOf(turnMatrix(t))).toEqual(t);
    expect(turnOf(turnMatrix([0, 90, 30]))[1]).toBe(90);
    expect(turnOf(turnMatrix(undefined))).toEqual([0, 0, 0]);
    // X then Z: the X axis ends up on Y.
    const v = apply3(turnMatrix([0, 0, 90]), [1, 0, 0]);
    expect(v[1]).toBeCloseTo(1);
  });

  it('bounds a turned box and places it by its centre', () => {
    const b = partBounds(box({ turn: [0, 0, 45] }));
    expect(b.max[0]).toBeCloseTo(Math.SQRT2 * 10);
    expect(b.min[2]).toBe(0);
    expect(unionBox([])).toBeNull();
    expect(partMatrix(box({ at: [1, 2, 3] })).slice(12)).toEqual([1, 2, 13, 1]);
  });
});

describe('edits', () => {
  it('makes ids and colours', () => {
    expect(newPartId(['x'])).toMatch(/^pt-[0-9a-f]{10}$/);
    expect(nextColour({ parts: [] })).toBe('#3b82f6');
    expect(nextColour(three)).not.toBe(nextColour({ parts: [] }));
    expect(shapeDefaults('torus').thickness).toBe(3);
    expect(shapeDefaults('tube').wall).toBe(2);
    expect(shapeDefaults('pyramid').sides).toBe(4);
    expect(shapeDefaults('cone').sides).toBe(64);
    expect(shapeDefaults('cylinder').sides).toBe(64);
    expect(shapeDefaults('text').size).toEqual([40, 40, 5]);
    expect(shapeDefaults('sphere').size).toEqual([20, 20, 20]);
  });

  it('adds a part on the plate, never past the cap or unreadable', () => {
    const r = addPart({ parts: [] }, 'cylinder', { size: [10, 10, 10] }, 5.55555, -3)!;
    expect(r.model.parts[0]).toMatchObject({
      id: r.id,
      shape: 'cylinder',
      size: [10, 10, 10],
      at: [5.556, -3, 0],
      sides: 64,
    });
    const full: Model = {
      parts: Array.from({ length: MODEL_MAX_PARTS }, (_, i) => box({ id: `p${i}` })),
    };
    expect(addPart(full, 'box')).toBeNull();
    expect(addPart({ parts: [] }, 'outline')).toBeNull();
  });

  it('selects whole groups and moves them as units', () => {
    expect([...withGroups(three, ['b'])]).toEqual(['b', 'c']);
    expect(unitsOf(three, ['a', 'c']).map((u) => u.map((p) => p.id))).toEqual([['a'], ['b', 'c']]);
    expect(selectionBounds(three, ['b'])!.max[0]).toBe(90);
    expect(selectionBounds(three, [])).toBeNull();
  });

  it('turns holes and solids, patches fields, keeps the model when nothing changes', () => {
    const holed = setHole(three, ['a'], true);
    expect(holed.parts[0]!.hole).toBe(true);
    expect(setHole(holed, ['a'], false).parts[0]!.hole).toBeUndefined();
    expect(setHole(three, ['a'], false)).toBe(three);
    const named = patchParts(three, ['a'], { name: 'Lid', colour: '#000000' });
    expect(named.parts[0]).toMatchObject({ name: 'Lid', colour: '#000000' });
    expect(patchParts(named, ['a'], { name: undefined }).parts[0]!.name).toBeUndefined();
    expect(patchParts(three, ['a'], { size: [0, 0, 0] }).parts[0]!.size).toEqual([0.1, 0.1, 0.1]);
  });

  it('groups (joining groups) and ungroups', () => {
    const g = groupParts(three, ['a', 'b']);
    const ids = new Set(g.parts.map((p) => p.group));
    expect(ids.size).toBe(1);
    expect([...ids][0]).not.toBe('g');
    expect(groupParts(three, ['a'])).toBe(three);
    const u = ungroupParts(three, ['c']);
    expect(u.parts.every((p) => !p.group)).toBe(true);
    expect(ungroupParts(three, ['a'])).toBe(three);
  });

  it('removes and duplicates whole groups', () => {
    expect(removeParts(three, ['c']).parts.map((p) => p.id)).toEqual(['a']);
    expect(removeParts(three, [])).toBe(three);
    const d = duplicateParts(three, ['b'])!;
    expect(d.ids).toHaveLength(2);
    expect(d.model.parts).toHaveLength(5);
    const copies = d.model.parts.filter((p) => d.ids.includes(p.id));
    expect(new Set(copies.map((p) => p.group)).size).toBe(1);
    expect(copies[0]!.group).not.toBe('g');
    expect(copies[0]!.at).toEqual([50, 0, 0]);
    expect(duplicateParts(three, [])).toEqual({ model: three, ids: [] });
  });

  it('never sizes the selection past the plate, kept in proportion when it is', () => {
    const m = {
      parts: [
        {
          id: 'a',
          shape: 'box' as const,
          at: [0, 0, 0] as Vec3,
          size: [100, 50, 10] as Vec3,
          colour: '#fff',
        },
      ],
    };
    expect(scaleParts(m, ['a'], [4, 1, 1], [0, 0, 0]).parts[0]!.size).toEqual([256, 50, 10]);
    const both = scaleParts(m, ['a'], [4, 4, 4], [0, 0, 0]).parts[0]!.size;
    expect(both[0]).toBeCloseTo(256);
    expect(both[2]).toBeCloseTo(25.6);
    // Smaller is free.
    expect(scaleParts(m, ['a'], [0.5, 1, 1], [0, 0, 0]).parts[0]!.size[0]).toBe(50);
  });

  it('slides new parts clear of the rest of the model, and leaves them where nothing is', () => {
    const box = (id: string, at: [number, number, number]) => ({
      id,
      shape: 'box' as const,
      at,
      size: [20, 10, 5] as [number, number, number],
      colour: '#fff',
    });
    expect(clearSpot({ parts: [box('a', [0, 0, 0]), box('b', [5, 0, 0])] }, ['b'])).toEqual([
      20, 0, 0,
    ]);
    expect(clearSpot({ parts: [box('a', [0, 0, 0]), box('b', [60, 0, 0])] }, ['b'])).toEqual([
      0, 0, 0,
    ]);
    expect(clearSpot({ parts: [box('b', [0, 0, 0])] }, ['b'])).toEqual([0, 0, 0]);
  });

  it('puts a copy just beside the selection, on the plate where there is room', () => {
    const one = (at: [number, number, number], size: [number, number, number] = [20, 10, 5]) => ({
      parts: [{ id: 'a', shape: 'box' as const, at, size, colour: '#fff' }],
    });
    // Room to the right.
    expect(besideOffset(one([0, 0, 0]), ['a'])).toEqual([25, 0, 0]);
    // At the right edge: to the left.
    expect(besideOffset(one([115, 0, 0]), ['a'])).toEqual([-25, 0, 0]);
    // As wide as the plate: behind.
    expect(besideOffset(one([0, 0, 0], [250, 10, 5]), ['a'])).toEqual([0, 15, 0]);
    expect(besideOffset(one([0, 0, 0]), [])).toEqual([10, 0, 0]);
    const full: Model = {
      parts: Array.from({ length: MODEL_MAX_PARTS }, (_, i) => box({ id: `p${i}` })),
    };
    expect(duplicateParts(full, ['p0'])).toBeNull();
  });

  it('moves, drops to the plate and aligns', () => {
    expect(moveParts(three, ['a'], [0, 0, 0])).toBe(three);
    expect(moveParts(three, ['a'], [1, 2, 3]).parts[0]!.at).toEqual([1, 2, 3]);
    const dropped = dropToPlate(three, ['b']);
    expect(dropped.parts[1]!.at[2]).toBe(0);
    expect(dropped.parts[2]!.at[2]).toBe(5);
    const left = alignParts(three, ['a', 'b'], 0, 'min');
    expect(left.parts[0]!.at[0]).toBe(0);
    expect(left.parts[1]!.at[0]).toBe(0);
    const mid = alignParts(three, ['a', 'b'], 0, 'mid');
    expect(mid.parts[0]!.at[0]).toBe(40);
    const top = alignParts(three, ['a', 'b'], 2, 'max');
    expect(top.parts[0]!.at[2]).toBe(5);
    // One part alone lines up with the plate: its left edge, its middle, its bottom.
    const half = plateOf(three).width / 2;
    const one = alignParts(three, ['a'], 0, 'min');
    expect(partBounds(one.parts[0]!).min[0]).toBeCloseTo(-half);
    expect(alignParts(three, ['a'], 0, 'mid').parts[0]!.at[0]).toBeCloseTo(0);
    expect(alignParts(three, ['a'], 2, 'max')).toBe(three);
  });

  it("mirrors through the selection's centre, reflecting outlines and flipping text", () => {
    const m = mirrorParts(three, ['a', 'b'], 0);
    expect(m.parts[0]!.at[0]).toBe(80);
    expect(m.parts[0]!.turn).toBeUndefined();
    const turned = mirrorParts({ parts: [box({ turn: [0, 0, 30] })] }, ['a'], 0);
    expect(turned.parts[0]!.turn).toEqual([0, 0, -30]);
    const flatY = mirrorParts({ parts: [box({ turn: [0, 0, 30] })] }, ['a'], 1);
    expect(flatY.parts[0]!.turn).toEqual([0, 0, -30]);
    // A wedge's ramp turns round; an odd-sided pyramid mirrored front to back turns to point the other way.
    expect(mirrorParts({ parts: [box({ shape: 'wedge' })] }, ['a'], 0).parts[0]!.turn).toEqual([
      0, 0, 180,
    ]);
    expect(
      mirrorParts({ parts: [box({ shape: 'wedge' })] }, ['a'], 1).parts[0]!.turn,
    ).toBeUndefined();
    expect(
      mirrorParts({ parts: [box({ shape: 'pyramid', sides: 3 })] }, ['a'], 1).parts[0]!.turn,
    ).toEqual([0, 0, 180]);
    expect(
      mirrorParts({ parts: [box({ shape: 'pyramid', sides: 3 })] }, ['a'], 0).parts[0]!.turn,
    ).toBeUndefined();
    expect(
      mirrorParts({ parts: [box({ shape: 'cylinder' })] }, ['a'], 2).parts[0]!.turn,
    ).toBeUndefined();
    const outline = {
      contours: [
        [
          [0, 0],
          [1, 0],
          [0, 0.25],
        ] as [number, number][],
      ],
      fill: 'nonzero' as const,
    };
    const t = box({ shape: 'text', text: 'Hi', outline });
    const once = mirrorParts({ parts: [t] }, ['a'], 2);
    expect(once.parts[0]!.flip).toBe(true);
    expect(once.parts[0]!.outline!.contours[0]![2]).toEqual([0, 0.75]);
    expect(mirrorParts(once, ['a'], 2).parts[0]!.flip).toBeUndefined();
    expect(mirrorParts(three, [], 0)).toBe(three);
  });

  it('scales and turns about a pivot', () => {
    const s = scaleParts({ parts: [box({ shape: 'tube', wall: 2 })] }, ['a'], [2, 2, 1], [0, 0, 0]);
    expect(s.parts[0]!.size).toEqual([40, 40, 20]);
    // A wall keeps its thickness as the part is sized (2 mm stays 2 mm).
    expect(s.parts[0]!.wall).toBe(2);
    const turned = scaleParts({ parts: [box({ turn: [0, 0, 90] })] }, ['a'], [2, 1, 1], [0, 0, 10]);
    expect(turned.parts[0]!.size[1]).toBeCloseTo(40);
    const rounded = scaleParts(
      { parts: [box({ radius: 2 }), box({ id: 'b', shape: 'torus', thickness: 3 })] },
      ['a', 'b'],
      [2, 2, 2],
      [0, 0, 0],
    );
    expect(rounded.parts[0]!.radius).toBe(4);
    expect(rounded.parts[1]!.thickness).toBe(6);
    expect(scaleParts(three, ['a'], [1, 1, 1], [0, 0, 0])).toBe(three);
    const t = turnParts({ parts: [box({ at: [10, 0, 0] })] }, ['a'], [0, 0, 90], [0, 0, 10]);
    expect(t.parts[0]!.at[1]).toBeCloseTo(10);
    expect(t.parts[0]!.turn).toEqual([0, 0, 90]);
    expect(
      turnParts({ parts: [box({ turn: [0, 0, 90] })] }, ['a'], [0, 0, -90], [0, 0, 10]).parts[0]!
        .turn,
    ).toBeUndefined();
    expect(turnParts(three, ['a'], [0, 0, 0], [0, 0, 0])).toBe(three);
  });

  it('sets the plate', () => {
    expect(setPlate({ parts: [] }, 'bambu')).toEqual({ parts: [] });
    expect(setPlate({ parts: [] }, 'h2d')).toEqual({ parts: [], plate: 'h2d' });
    expect(setPlate({ parts: [], plate: 'h2d' }, 'bambu')).toEqual({ parts: [] });
  });
});

describe('landingHeight', () => {
  const box = (min: [number, number, number], max: [number, number, number]) => ({ min, max });
  it('rests on the highest solid under the footprint, ignoring holes and parts beside it', () => {
    const model: Model = {
      parts: [
        parsePart({ id: 'low', shape: 'box', size: [40, 40, 10], at: [0, 0, 0] })!,
        parsePart({ id: 'tall', shape: 'box', size: [10, 10, 30], at: [100, 0, 0] })!,
        parsePart({
          id: 'bore',
          shape: 'cylinder',
          size: [10, 10, 50],
          at: [0, 0, 0],
          hole: true,
        })!,
      ],
    };
    expect(landingHeight(model, box([-5, -5, 0], [5, 5, 10]), partBounds)).toBe(10);
    expect(landingHeight(model, box([200, 200, 0], [210, 210, 10]), partBounds)).toBe(0);
  });
});

// docs/specs/032-model/model-pages.md "The build plate": a surface by its maker's name, the plate's own by default.
describe('plate surfaces', () => {
  it('reads the plate’s own surface until another is set, and keeps only a surface the plate has', () => {
    const m: Model = { parts: [] };
    expect(surfaceOf(m)).toBe('textured-pei');
    const cool = setSurface(m, 'cool');
    expect(cool.surface).toBe('cool');
    expect(setSurface(cool, 'textured-pei')).toEqual({ parts: [] });
    expect(setSurface(m, 'textured-pei')).toBe(m);
    expect(setPlate(cool, 'a1mini').surface).toBe('cool');
    const prusa = setPlate(cool, 'mk4');
    expect(prusa.surface).toBeUndefined();
    expect(surfaceOf(prusa)).toBe('prusa-satin');
    expect(surfaceOf({ plate: 'mk4', surface: 'cool' })).toBe('prusa-satin');
  });

  it('sends a surface change as one plate op, and reads it back', () => {
    const before: Model = { parts: [] };
    const after = setSurface(before, 'engineering');
    const ops = diffModel(before, after);
    expect(ops).toEqual([{ op: 'plate', plate: 'bambu', surface: 'engineering' }]);
    expect(applyModelOps(before, parseModelOps(JSON.parse(JSON.stringify(ops)))!)).toEqual(after);
    expect(parseModel({ parts: [], surface: 'nope' })).toEqual({ parts: [] });
  });
});
