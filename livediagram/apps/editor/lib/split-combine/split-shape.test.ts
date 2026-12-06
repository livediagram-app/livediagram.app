import { describe, expect, it } from 'vitest';
import {
  createShape,
  createSticky,
  createText,
  type ArrowElement,
  type Element,
  type ShapeElement,
} from '@livediagram/document';
import { textWordsWidth } from '@liveworkspace/element-model/text-fit';
import { SPLIT_GRID_GAP, gridSlots, isListBox, splitShape, splittable } from './split-shape';

// docs/specs/008-canvas/split-and-combine.md "Split into Shapes".
const none = { has: () => false };

const box = (id: string, label: string, over: Partial<ShapeElement> = {}): ShapeElement => ({
  ...createShape('square', 100, 200),
  id,
  label,
  width: 120,
  height: 60,
  ...over,
});

const arrow = (id: string, from: string, to: string, over: Partial<ArrowElement> = {}) =>
  ({
    id,
    type: 'arrow',
    from: { kind: 'pinned', elementId: from, anchor: 's' },
    to: { kind: 'pinned', elementId: to, anchor: 'n' },
    ...over,
  }) as ArrowElement;

const counter = () => {
  let n = 0;
  return () => `n${++n}`;
};

describe('splittable', () => {
  it('offers the items of a shape, a text and a sticky', () => {
    expect(splittable(box('a', 'x, y'), none)).toEqual(['x', 'y']);
    expect(splittable({ ...createText(0, 0), id: 't', label: 'x\ny' }, none)).toEqual(['x', 'y']);
    expect(splittable({ ...createSticky(0, 0), id: 's', label: 'x; y' }, none)).toEqual(['x', 'y']);
  });

  it('is not offered on one item, a locked box, a held box, or a kind that keeps its structure', () => {
    expect(splittable(box('a', 'one'), none)).toBeNull();
    expect(splittable(box('a', 'x, y', { locked: true }), none)).toBeNull();
    expect(splittable(box('a', 'x, y'), { has: (id) => id === 'a' })).toBeNull();
    expect(splittable(box('a', 'x, y', { shape: 'mind-node' }), none)).toBeNull();
    expect(splittable(box('a', 'x, y', { shape: 'lane', flowchartId: 'f' }), none)).toBeNull();
    expect(splittable(box('a', 'x, y', { shape: 'progress-bar' }), none)).toBeNull();
    expect(splittable(arrow('r', 'a', 'b') as Element, none)).toBeNull();
    expect(isListBox(box('a', 'x', { shape: 'badge', attachedTo: 'h' }), none)).toBe(false);
  });
});

describe('gridSlots', () => {
  it('lays a square-ish grid centred across the box, from its top', () => {
    const slots = gridSlots({ x: 100, y: 200, width: 120, height: 60 }, 11);
    // ceil(sqrt(11)) = 4 columns: 4 * 120 + 3 * gap wide, centred on the box's centre (160).
    const span = 4 * 120 + 3 * SPLIT_GRID_GAP;
    expect(slots[0]).toEqual({ x: 160 - span / 2, y: 200 });
    expect(slots[3]!.x).toBe(160 - span / 2 + 3 * (120 + SPLIT_GRID_GAP));
    expect(slots[4]).toEqual({ x: 160 - span / 2, y: 200 + 60 + SPLIT_GRID_GAP });
    expect(slots[10]!.y).toBe(200 + 2 * (60 + SPLIT_GRID_GAP));
  });

  it('centres a short first row on the box', () => {
    const [a, b] = gridSlots({ x: 0, y: 0, width: 100, height: 40 }, 2);
    expect(a!.x + (b!.x + 100 - a!.x) / 2).toBe(50);
  });
});

describe('splitShape', () => {
  it("makes one shape per item, the first keeping the original's id and attachments", () => {
    const original = box('list', 'site, help, media', {
      fillColor: '#123456',
      richText: [{ text: 'site, help, media', bold: true }] as never,
      note: 'mine',
      commentThread: { comments: [] } as never,
    });
    const out = splitShape([original], 'list', none, counter())!;
    expect(out.ids).toEqual(['list', 'n1', 'n2']);
    const made = out.elements as ShapeElement[];
    expect(made.map((m) => m.label)).toEqual(['site', 'help', 'media']);
    expect(made.every((m) => m.fillColor === '#123456' && m.width === 120 && m.height === 60)).toBe(
      true,
    );
    expect(made.every((m) => m.shape === 'square' && m.richText === undefined)).toBe(true);
    expect(made[0]!.note).toBe('mine');
    expect(made[1]!.note).toBeUndefined();
    expect(made[1]!.commentThread).toBeUndefined();
  });

  it('widens every box to keep the longest word whole, one width for the grid, unless it is fixed size', () => {
    const src = box('a', 'site, subscription', { width: 60 });
    const out = splitShape([src], 'a', none, counter())!;
    const made = out.elements as ShapeElement[];
    const need = textWordsWidth({ ...src, type: 'text', x: 0, label: 'subscription' });
    expect(need).toBeGreaterThan(60);
    expect(made.map((b) => b.width)).toEqual([need, need]);
    expect(made[1]!.x - made[0]!.x).toBe(need + SPLIT_GRID_GAP);
    expect(made.map((b) => b.height)).toEqual([60, 60]);
    const fixed = splitShape(
      [box('f', 'site, subscription', { width: 60, fixedSize: true })],
      'f',
      none,
      counter(),
    )!;
    expect((fixed.elements as ShapeElement[]).map((b) => b.width)).toEqual([60, 60]);
    const wide = splitShape([box('w', 'a, b', { width: 300 })], 'w', none, counter())!;
    expect((wide.elements as ShapeElement[]).map((b) => b.width)).toEqual([300, 300]);
  });

  it('keeps its place in the stacking order', () => {
    const out = splitShape(
      [box('before', 'x'), box('list', 'a, b'), box('after', 'y')],
      'list',
      none,
      counter(),
    )!;
    expect(out.elements.map((e) => e.id)).toEqual(['before', 'list', 'n1', 'after']);
  });

  it('attaches every arrow that touched the original to every new shape, without its bend', () => {
    const www = box('www', 'www.liveworkspace.app');
    const list = box('list', 'site, help, accounts');
    const into = arrow('in', 'www', 'list', { curveOffset: { dx: 5, dy: 5 }, label: 'serves' });
    const out = arrow('out', 'list', 'db');
    const result = splitShape([www, list, into, out], 'list', none, counter())!;
    const arrows = result.elements.filter((e): e is ArrowElement => e.type === 'arrow');
    const targets = arrows
      .filter((a) => a.from.kind === 'pinned' && a.from.elementId === 'www')
      .map((a) => (a.to.kind === 'pinned' ? a.to.elementId : null));
    expect(targets).toEqual(['list', 'n1', 'n2']);
    const copies = arrows.filter((a) => a.id !== 'in' && a.id !== 'out');
    expect(copies.every((a) => a.curveOffset === undefined)).toBe(true);
    expect(copies.filter((a) => a.label === 'serves')).toHaveLength(2);
    expect(arrows.find((a) => a.id === 'in')!.curveOffset).toEqual({ dx: 5, dy: 5 });
    // The arrow out of the list leaves each item too, at the same anchor.
    const sources = arrows
      .filter((a) => a.to.kind === 'pinned' && a.to.elementId === 'db')
      .map((a) => (a.from.kind === 'pinned' ? [a.from.elementId, a.from.anchor] : null));
    expect(sources).toEqual([
      ['list', 's'],
      ['n1', 's'],
      ['n2', 's'],
    ]);
  });

  it('turns a self-loop into one on each new shape', () => {
    const result = splitShape(
      [box('list', 'a, b'), arrow('loop', 'list', 'list')],
      'list',
      none,
      counter(),
    )!;
    const loops = result.elements.filter((e): e is ArrowElement => e.type === 'arrow');
    expect(
      loops.map((a) => [
        a.from.kind === 'pinned' && a.from.elementId,
        a.to.kind === 'pinned' && a.to.elementId,
      ]),
    ).toEqual([
      ['list', 'list'],
      ['n1', 'n1'],
    ]);
  });

  it('is null for an unknown id or a box that cannot split', () => {
    expect(splitShape([box('a', 'x, y')], 'missing', none, counter())).toBeNull();
    expect(splitShape([box('a', 'one')], 'a', none, counter())).toBeNull();
  });
});
