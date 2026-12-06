import { describe, expect, it } from 'vitest';
import {
  createShape,
  type ArrowElement,
  type Element,
  type ShapeElement,
} from '@livediagram/document';
import { textWordsWidth } from '@liveworkspace/element-model/text-fit';
import { COMBINE_MAX_WORD_WIDTH, combinable, combineShapes, readingOrder } from './combine-shapes';
import { splitShape } from './split-shape';

// docs/specs/008-canvas/split-and-combine.md "Combine Shapes".
const none = { has: () => false };

const box = (
  id: string,
  label: string,
  x: number,
  y: number,
  over: Partial<ShapeElement> = {},
): ShapeElement => ({
  ...createShape('square', x, y),
  id,
  label,
  width: 120,
  height: 60,
  ...over,
});

const arrow = (id: string, from: string, to: string) =>
  ({
    id,
    type: 'arrow',
    from: { kind: 'pinned', elementId: from, anchor: 's' },
    to: { kind: 'pinned', elementId: to, anchor: 'n' },
  }) as ArrowElement;

const ends = (els: Element[]) =>
  els
    .filter((e): e is ArrowElement => e.type === 'arrow')
    .map((a) => [
      a.id,
      a.from.kind === 'pinned' ? a.from.elementId : 'free',
      a.to.kind === 'pinned' ? a.to.elementId : 'free',
    ]);

describe('readingOrder', () => {
  it('reads rows top to bottom, each left to right, forgiving a slightly lower neighbour', () => {
    const order = readingOrder([
      box('c', '', 300, 10),
      box('d', '', 0, 100),
      box('a', '', 0, 0),
      box('b', '', 150, 20),
    ]);
    expect(order.map((b) => b.id)).toEqual(['a', 'b', 'c', 'd']);
  });
});

describe('combinable', () => {
  it('needs two boxes that can merge', () => {
    expect(combinable([box('a', 'x', 0, 0)], none)).toBeNull();
    expect(
      combinable([box('a', 'x', 0, 0), box('b', 'y', 0, 0, { locked: true })], none),
    ).toBeNull();
    expect(combinable([box('a', 'x', 0, 0), box('b', '', 200, 0)], none)?.length).toBe(2);
  });
});

describe('combineShapes', () => {
  it('joins the labels as lines in reading order on the first, which keeps its look', () => {
    const els = [
      box('b', 'help', 150, 0, { fillColor: '#ff0000' }),
      box('a', 'site', 0, 0, { fillColor: '#00ff00', richText: [] as never }),
      box('c', '  ', 0, 100),
      box('d', 'media', 150, 100),
    ];
    const out = combineShapes(els, new Set(['a', 'b', 'c', 'd']), none)!;
    expect(out.id).toBe('a');
    expect(out.elements).toHaveLength(1);
    const merged = out.elements[0] as ShapeElement;
    expect(merged.label).toBe('site\nhelp\nmedia');
    expect(merged.fillColor).toBe('#00ff00');
    expect(merged.richText).toBeUndefined();
    // Centred across the members' union (0..270) at its top, as wide as the widest, tall enough for three lines.
    expect(merged.width).toBe(120);
    expect(merged.x).toBe(135 - 60);
    expect(merged.y).toBe(0);
    expect(merged.height).toBeGreaterThan(60);
  });

  it('never shrinks the kept box, and a fixed-size box keeps its size', () => {
    const big = box('a', 'x', 0, 0, { width: 400, height: 300 });
    const out = combineShapes([big, box('b', 'y', 500, 0)], new Set(['a', 'b']), none)!;
    const merged = out.elements[0] as ShapeElement;
    expect([merged.width, merged.height]).toEqual([400, 300]);
    const fixed = box('f', 'x', 0, 0, { fixedSize: true, width: 50, height: 50 });
    const kept = combineShapes(
      [fixed, box('g', 'a\nb\nc\nd\ne', 0, 100, { width: 300 })],
      new Set(['f', 'g']),
      none,
    )!.elements[0] as ShapeElement;
    expect([kept.width, kept.height]).toEqual([50, 50]);
  });

  it('widens to keep its longest word whole, up to a cap', () => {
    const out = combineShapes(
      [box('a', 'site', 0, 0, { width: 60 }), box('b', 'subscription now', 100, 0, { width: 60 })],
      new Set(['a', 'b']),
      none,
    )!;
    const merged = out.elements[0] as ShapeElement;
    const need = textWordsWidth({ ...merged, type: 'text', x: 0, label: 'subscription' });
    expect(need).toBeGreaterThan(60);
    expect(merged.width).toBe(need);
    expect(merged.x + merged.width / 2).toBe(80);
    const long = combineShapes(
      [box('c', 'x'.repeat(200), 0, 0), box('d', 'y', 0, 100)],
      new Set(['c', 'd']),
      none,
    )!.elements[0] as ShapeElement;
    expect(long.width).toBe(COMBINE_MAX_WORD_WIDTH);
  });

  it('keeps every arrow on the combined shape, dropping loops and duplicates it made', () => {
    const els: Element[] = [
      box('www', 'www', 0, -200),
      box('a', 'site', 0, 0),
      box('b', 'help', 150, 0),
      arrow('toA', 'www', 'a'),
      arrow('toB', 'www', 'b'),
      arrow('between', 'a', 'b'),
      arrow('out', 'b', 'db'),
    ];
    const out = combineShapes(els, new Set(['a', 'b']), none)!;
    expect(ends(out.elements)).toEqual([
      ['toA', 'www', 'a'],
      ['out', 'a', 'db'],
    ]);
  });

  it('tells free and on-arrow ends apart when it looks for duplicates', () => {
    const free = (id: string, to: string, x: number) =>
      ({ ...arrow(id, 'x', to), from: { kind: 'free', x, y: 0 } }) as ArrowElement;
    const onLine = (id: string, to: string) =>
      ({
        ...arrow(id, 'x', to),
        from: { kind: 'on-arrow', arrowId: 'line', t: 0.5 },
      }) as ArrowElement;
    const els: Element[] = [
      box('a', 'x', 0, 0),
      box('b', 'y', 150, 0),
      free('fa', 'a', 5),
      free('fb', 'b', 5),
      free('fc', 'b', 9),
      onLine('la', 'a'),
      onLine('lb', 'b'),
    ];
    const out = combineShapes(els, new Set(['a', 'b']), none)!;
    expect(ends(out.elements).map((e) => e[0])).toEqual(['fa', 'fc', 'la']);
  });

  it('never drops an arrow the combine did not touch, even a duplicate already there', () => {
    const els: Element[] = [
      box('a', 'x', 0, 0),
      box('b', 'y', 150, 0),
      arrow('one', 'www', 'a'),
      arrow('two', 'www', 'a'),
      arrow('fromB', 'www', 'b'),
    ];
    const out = combineShapes(els, new Set(['a', 'b']), none)!;
    expect(ends(out.elements).map((e) => e[0])).toEqual(['one', 'two']);
  });

  it('takes the chips riding a member that goes with it', () => {
    const els: Element[] = [
      box('a', 'x', 0, 0),
      box('b', 'y', 150, 0),
      { ...createShape('badge', 0, 0), id: 'chip', attachedTo: 'b' },
    ];
    const out = combineShapes(els, new Set(['a', 'b', 'chip']), none)!;
    expect(out.elements.map((e) => e.id)).toEqual(['a']);
  });

  it('leaves out what is held and is null below two members', () => {
    const els = [box('a', 'x', 0, 0), box('b', 'y', 150, 0), box('c', 'z', 300, 0)];
    const out = combineShapes(els, new Set(['a', 'b', 'c']), { has: (id) => id === 'c' })!;
    expect(out.elements.map((e) => e.id)).toEqual(['a', 'c']);
    expect(combineShapes(els, new Set(['a']), none)).toBeNull();
  });

  it('undoes a split: combining the split boxes gives the list back, with one arrow', () => {
    const list = box('list', 'site, help, accounts', 0, 0);
    let n = 0;
    const split = splitShape([list, arrow('in', 'www', 'list')], 'list', none, () => `n${++n}`)!;
    const out = combineShapes(split.elements, new Set(split.ids), none)!;
    expect((out.elements.find((e) => e.id === 'list') as ShapeElement).label).toBe(
      'site\nhelp\naccounts',
    );
    expect(ends(out.elements)).toEqual([['in', 'www', 'list']]);
  });
});
