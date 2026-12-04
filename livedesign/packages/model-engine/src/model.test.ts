import { describe, expect, it } from 'vitest';
import {
  MODEL_MAX_PARTS,
  OUTLINE_CONTOURS_MAX,
  OUTLINE_POINTS_MAX,
  emptyModel,
  partName,
  plateOf,
  type Model,
  type Part,
} from './model';
import {
  isHex,
  isPlateId,
  modelsOf,
  needsOutline,
  normalDegrees,
  parseModel,
  parseOutline,
  parsePart,
} from './parse';
import { applyModelOps, diffModel, modelOpFrames, parseModelOps, MODEL_FRAME_CHARS } from './ops';

const box = (over: Partial<Part> = {}): Part => ({
  id: 'a',
  shape: 'box',
  size: [20, 20, 20],
  at: [0, 0, 0],
  colour: '#3b82f6',
  ...over,
});
const tri = {
  contours: [
    [
      [0, 0],
      [1, 0],
      [0, 1],
    ],
  ],
  fill: 'nonzero',
};

describe('parsePart', () => {
  it('keeps a valid part as it is', () => {
    expect(parsePart(box())).toEqual(box());
  });

  it('refuses a part without an id, shape, size or place', () => {
    expect(parsePart(null)).toBeUndefined();
    expect(parsePart([])).toBeUndefined();
    expect(parsePart({ ...box(), id: 'bad id!' })).toBeUndefined();
    expect(parsePart({ ...box(), id: '' })).toBeUndefined();
    expect(parsePart({ ...box(), shape: 'blob' })).toBeUndefined();
    expect(parsePart({ ...box(), size: [1, 2] })).toBeUndefined();
    expect(parsePart({ ...box(), at: [0, 0, Number.NaN] })).toBeUndefined();
    expect(parsePart({ ...box(), shape: 'outline' })).toBeUndefined();
    // Text may wait for its outline.
    expect(parsePart({ ...box(), shape: 'text', text: 'Hi' })).toMatchObject({
      shape: 'text',
      text: 'Hi',
    });
    expect(needsOutline(parsePart({ ...box(), shape: 'text', text: 'Hi' })!)).toBe(true);
    expect(needsOutline(box())).toBe(false);
  });

  it('clamps sizes, places and settings into range', () => {
    const p = parsePart({
      ...box({ size: [0, 5000, 10.12345], at: [9999, -9999, 1] }),
      radius: 99,
      colour: 'red',
      name: '  x'.padEnd(100, 'y'),
      group: 'g1',
      hole: true,
      turn: [370, -190, 0],
    })!;
    expect(p.size).toEqual([0.1, 1000, 10.123]);
    expect(p.at).toEqual([2000, -2000, 1]);
    expect(p.radius).toBe(0.05);
    expect(p.colour).toBe('#9ca3af');
    expect(p.name).toHaveLength(60);
    expect(p.group).toBe('g1');
    expect(p.hole).toBe(true);
    expect(p.turn).toEqual([10, 170, 0]);
  });

  it('drops a turn of nothing and settings the shape does not take', () => {
    const p = parsePart({
      ...box(),
      turn: [0, 360, -0],
      sides: 5,
      top: 0.5,
      thickness: 1,
      text: 'x',
      outline: tri,
    })!;
    expect(p).toEqual(box());
    // A box takes a wall (hollow, open at the top); a sphere does not.
    expect(parsePart({ ...box(), wall: 2 })!.wall).toBe(2);
    expect(parsePart({ ...box(), shape: 'sphere', wall: 2 })!.wall).toBeUndefined();
  });

  it("reads each shape's own settings", () => {
    expect(parsePart({ ...box({ shape: 'cylinder' }), sides: 200 })!.sides).toBe(64);
    expect(parsePart({ ...box({ shape: 'pyramid' }), sides: 1.4 })!.sides).toBe(3);
    expect(parsePart({ ...box({ shape: 'cone' }), top: 0.333 })!.top).toBe(0.33);
    expect(parsePart({ ...box({ shape: 'cone' }), top: 0 })!.top).toBeUndefined();
    expect(parsePart({ ...box({ shape: 'tube' }), wall: 50 })!.wall).toBe(10);
    expect(parsePart({ ...box({ shape: 'torus' }), thickness: 0 })!.thickness).toBe(0.1);
    const t = parsePart({
      ...box({ shape: 'text' }),
      outline: tri,
      text: '   ',
      font: 'serif',
      flip: true,
    })!;
    expect(t.text).toBe('Text');
    expect(t.font).toBe('serif');
    expect(t.flip).toBe(true);
    expect(
      parsePart({ ...box({ shape: 'text' }), outline: tri, text: 'Hi', font: 'x'.repeat(41) })!
        .font,
    ).toBeUndefined();
  });
});

describe('parseOutline', () => {
  it('clamps points and drops short contours', () => {
    expect(
      parseOutline({
        contours: [[[-1, 2], [0.5, 0.5], [1, 0], 'x', [1, Number.NaN]], [[0, 0]], 'no'],
        fill: 'evenodd',
      }),
    ).toEqual({
      contours: [
        [
          [0, 1],
          [0.5, 0.5],
          [1, 0],
        ],
      ],
      fill: 'evenodd',
    });
  });

  it('refuses what is not an outline or passes the caps', () => {
    expect(parseOutline(null)).toBeUndefined();
    expect(parseOutline({ contours: 'x' })).toBeUndefined();
    expect(parseOutline({ contours: [[[0, 0]]] })).toBeUndefined();
    expect(
      parseOutline({ contours: new Array(OUTLINE_CONTOURS_MAX + 1).fill([]) }),
    ).toBeUndefined();
    const many = Array.from({ length: OUTLINE_POINTS_MAX + 1 }, () => [0, 0]);
    expect(parseOutline({ contours: [many] })).toBeUndefined();
  });
});

describe('parseModel and modelsOf', () => {
  it('keeps readable parts once each, to the cap', () => {
    const parts = Array.from({ length: MODEL_MAX_PARTS + 5 }, (_, i) => box({ id: `p${i}` }));
    const m = parseModel({ parts: [box(), box(), null, ...parts], plate: 'h2d' });
    expect(m.parts).toHaveLength(MODEL_MAX_PARTS);
    expect(m.parts[0]!.id).toBe('a');
    expect(m.plate).toBe('h2d');
    expect(parseModel({ parts: [], plate: 'bambu' })).toEqual({ parts: [] });
    expect(parseModel('x')).toEqual({ parts: [] });
  });

  it("reads a tab's models by page", () => {
    expect(modelsOf(undefined)).toEqual({});
    expect(modelsOf({ models: [] })).toEqual({});
    expect(modelsOf({ models: { p1: { parts: [box()] }, ['x'.repeat(201)]: {} } })).toEqual({
      p1: { parts: [box()] },
    });
  });

  it('names plates, colours and parts', () => {
    expect(isPlateId('a1mini')).toBe(true);
    expect(isPlateId('toString')).toBe(false);
    expect(isHex('#ABCDEF')).toBe(false);
    expect(plateOf({}).width).toBe(256);
    expect(plateOf({ plate: 'a1mini' }).width).toBe(180);
    expect(partName(box())).toBe('Box');
    expect(partName(box({ name: 'Lid' }))).toBe('Lid');
    expect(partName(box({ shape: 'text', text: 'Hi', name: 'Words' }))).toBe('Hi');
    expect(emptyModel()).toEqual({ parts: [] });
    expect(normalDegrees(-180)).toBe(180);
    expect(normalDegrees(540)).toBe(180);
  });
});

describe('model ops', () => {
  const a = box({ id: 'a' });
  const b = box({ id: 'b', at: [30, 0, 0] });
  const c = box({ id: 'c', at: [60, 0, 0] });

  it('diffs part by part and applies back to the same model', () => {
    const before: Model = { parts: [a, b] };
    const after: Model = { parts: [c, { ...b, colour: '#ff0000' }], plate: 'h2d' };
    const ops = diffModel(before, after);
    expect(ops).toEqual([
      { op: 'plate', plate: 'h2d' },
      { op: 'remove', id: 'a' },
      { op: 'put', part: c, after: null },
      { op: 'put', part: { ...b, colour: '#ff0000' }, after: 'c' },
    ]);
    expect(applyModelOps(before, ops)).toEqual(after);
    expect(diffModel(after, after)).toEqual([]);
    expect(diffModel(undefined, { parts: [a] })).toEqual([{ op: 'put', part: a, after: null }]);
    expect(diffModel({ parts: [], plate: 'h2d' }, { parts: [] })).toEqual([
      { op: 'plate', plate: 'bambu' },
    ]);
  });

  it('sends a reorder and keeps parts the order does not name', () => {
    const ops = diffModel({ parts: [a, b] }, { parts: [b, a] });
    expect(ops).toEqual([{ op: 'order', ids: ['b', 'a'] }]);
    // A peer added c after a meanwhile: it rides behind a.
    expect(applyModelOps({ parts: [a, c, b] }, ops).parts.map((p) => p.id)).toEqual([
      'b',
      'a',
      'c',
    ]);
    expect(applyModelOps({ parts: [c, a, b] }, ops).parts.map((p) => p.id)).toEqual([
      'c',
      'b',
      'a',
    ]);
  });

  it('places a new part after the one named, else last; never past the cap', () => {
    expect(
      applyModelOps({ parts: [a, b] }, [{ op: 'put', part: c, after: 'a' }]).parts.map((p) => p.id),
    ).toEqual(['a', 'c', 'b']);
    expect(
      applyModelOps({ parts: [a, b] }, [{ op: 'put', part: c, after: 'zz' }]).parts.map(
        (p) => p.id,
      ),
    ).toEqual(['a', 'b', 'c']);
    expect(
      applyModelOps({ parts: [a, b] }, [{ op: 'put', part: c }]).parts.map((p) => p.id),
    ).toEqual(['a', 'b', 'c']);
    const full: Model = {
      parts: Array.from({ length: MODEL_MAX_PARTS }, (_, i) => box({ id: `p${i}` })),
    };
    expect(applyModelOps(full, [{ op: 'put', part: c }]).parts).toHaveLength(MODEL_MAX_PARTS);
    const m = { parts: [a] };
    expect(applyModelOps(m, [{ op: 'remove', id: 'zz' }])).toBe(m);
    expect(applyModelOps({ parts: [], plate: 'h2d' }, [{ op: 'plate', plate: 'bambu' }])).toEqual({
      parts: [],
    });
  });

  it('reads frames defensively', () => {
    expect(parseModelOps('x')).toBeUndefined();
    expect(parseModelOps([null])).toBeUndefined();
    expect(parseModelOps([{ op: 'put', part: {} }])).toBeUndefined();
    expect(parseModelOps([{ op: 'remove', id: 1 }])).toBeUndefined();
    expect(parseModelOps([{ op: 'order', ids: [1] }])).toBeUndefined();
    expect(parseModelOps([{ op: 'plate', plate: 'x' }])).toBeUndefined();
    expect(parseModelOps([{ op: 'nope' }])).toBeUndefined();
    expect(
      parseModelOps([
        { op: 'put', part: a, after: null },
        { op: 'put', part: b, after: 'a' },
        { op: 'put', part: c, after: 5 },
        { op: 'remove', id: 'a' },
        { op: 'order', ids: ['b'] },
        { op: 'plate', plate: 'mk4' },
      ]),
    ).toEqual([
      { op: 'put', part: a, after: null },
      { op: 'put', part: b, after: 'a' },
      { op: 'put', part: c },
      { op: 'remove', id: 'a' },
      { op: 'order', ids: ['b'] },
      { op: 'plate', plate: 'mk4' },
    ]);
  });

  it('splits large changes into frames', () => {
    const big = box({
      id: 'big',
      shape: 'outline',
      outline: {
        contours: [
          Array.from({ length: 9000 }, (_, i) => [i / 9000, (i % 7) / 7] as [number, number]),
        ],
        fill: 'nonzero',
      },
    });
    const ops = [
      { op: 'put' as const, part: big },
      { op: 'put' as const, part: { ...big, id: 'big2' } },
      { op: 'remove' as const, id: 'x' },
    ];
    const frames = modelOpFrames(ops);
    expect(frames.length).toBeGreaterThan(1);
    expect(frames.flat()).toEqual(ops);
    for (const f of frames)
      expect(f.length === 1 || JSON.stringify(f).length <= MODEL_FRAME_CHARS + 10).toBe(true);
  });
});
