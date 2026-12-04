import { describe, expect, it } from 'vitest';
import b07 from './fixtures/b07-claim-lanes-r5.json';
import { CAPTION_NODE, CAPTION_OF, captionedSize } from './graph-caption-node';
import { captionBox, captionedNodes, settleCaptions, withCaptionsBelow } from './graph-captions';
import { arrowRoutePoints, isBoxed, layoutGraph } from './index';
import type { ArrowElement, Element, GraphInputNode } from './index';

const sm = { textSize: 'sm' as const };
type Rect = { x: number; y: number; width: number; height: number };
const meets = (a: { x: number; y: number }, b: { x: number; y: number }, r: Rect) =>
  Math.min(a.x, b.x) < r.x + r.width &&
  Math.max(a.x, b.x) > r.x &&
  Math.min(a.y, b.y) < r.y + r.height &&
  Math.max(a.y, b.y) > r.y;

// Run b07: the model sent a BPMN start and a timer as circles with long names, and each grew past 100 px to hold its
// name, dwarfing its lane. They stay event-sized, the name a text beside them, and no line runs through a name.
describe('b07 claim lanes', () => {
  const els = layoutGraph(b07 as never);
  const names = { start: 'Loss occurs', timer: '14-day response SLA timer', end: 'Claim closed' };

  it('keeps each named event small, its name a text by it', () => {
    for (const [id, name] of Object.entries(names)) {
      const circle = els.find((el) => el.id === id) as Element & Rect;
      expect(circle).toMatchObject({ width: 40, height: 40, label: '' });
      const text = els.find((el) => el.type === 'text' && el.label === name) as Element & Rect;
      expect(text).toBeDefined();
      // Under the circle or over it, centred on it, never on it.
      expect(text.x + text.width / 2).toBeCloseTo(circle.x + circle.width / 2, 6);
      expect(text.y >= circle.y + 40 || text.y + text.height <= circle.y).toBe(true);
      expect(CAPTION_OF in text).toBe(false);
    }
  });

  it('runs no line through a name, and every line into an event straight', () => {
    const texts = els.filter(
      (el) => el.type === 'text' && Object.values(names).includes(el.label ?? ''),
    );
    const arrows = els.filter((el): el is ArrowElement => el.type === 'arrow');
    for (const a of arrows) {
      const pts = arrowRoutePoints(a, els);
      for (const t of texts)
        expect(pts.some((p, i) => i > 0 && meets(pts[i - 1]!, p, t as Element & Rect))).toBe(false);
      const ends = [a.from, a.to].map((e) => (e.kind === 'pinned' ? e.elementId : ''));
      if (ends.some((id) => id in names)) {
        // A line into a circle is level or upright where it meets it.
        const [p, q] =
          a.to.kind === 'pinned' && a.to.elementId in names ? pts.slice(-2) : pts.slice(0, 2);
        expect(Math.abs(p!.x - q!.x) < 0.5 || Math.abs(p!.y - q!.y) < 0.5).toBe(true);
      }
    }
    expect(els.filter(isBoxed).every((b) => b.width < 100 || !(b.id in names))).toBe(true);
  });
});

describe('captionBox', () => {
  it('wraps a long name and fits a short one on a line', () => {
    const one = captionBox('Loss occurs', sm);
    const two = captionBox('14-day response SLA timer', sm);
    expect(two.height).toBeGreaterThan(one.height);
    expect(two.width).toBeLessThanOrEqual(158);
  });
});

describe('captionedNodes', () => {
  const mark = (n: GraphInputNode) => (n as { [CAPTION_NODE]?: unknown })[CAPTION_NODE];
  it('marks a circle whose name outgrows it and a named final state, nothing else', () => {
    const out = captionedNodes(
      [
        { id: 'a', label: '14-day response SLA timer', shape: 'circle' },
        { id: 'b', label: 'Go', shape: 'circle' },
        { id: 'c', label: 'Claim closed', shape: 'final-state' },
        { id: 'd', label: 'Long enough to outgrow a circle', shape: 'circle', icon: 'clock' },
        { id: 'e', shape: 'final-state' },
        { id: 'f', label: 'Long enough to outgrow a circle', shape: 'square' },
      ] as GraphInputNode[],
      sm,
    );
    expect(out.map((n) => !!mark(n))).toEqual([true, false, true, false, false, false]);
    expect(mark(out[0]!)).toMatchObject({ size: 40, textSize: 'sm' });
  });
});

describe('withCaptionsBelow', () => {
  const spec = { size: 40, width: 100, height: 20, textSize: 'sm' as const };
  const placed = (id: string, extra: object = {}) =>
    ({
      id,
      type: 'shape',
      shape: 'circle',
      x: 0,
      y: 0,
      ...captionedSize(spec),
      label: 'Loss occurs',
      [CAPTION_NODE]: spec,
      ...extra,
    }) as unknown as Element;

  it('leaves a drawing with no marked node as it is', () => {
    const els = [
      { id: 'a', type: 'shape', shape: 'square', x: 0, y: 0, width: 9, height: 9 },
    ] as Element[];
    expect(withCaptionsBelow(els)).toEqual(els);
  });

  it('draws the circle in the middle of its place and the name under it, on its layer, with an unused id', () => {
    const out = withCaptionsBelow([
      placed('s', { layerId: 'L' }),
      { id: 's-name', type: 'text', x: 0, y: 0, width: 1, height: 1 },
    ]);
    const size = captionedSize(spec);
    expect(out[0]).toMatchObject({
      x: size.width / 2 - 20,
      y: (size.height - 40) / 2,
      width: 40,
      label: '',
    });
    expect(CAPTION_NODE in out[0]!).toBe(false);
    expect(out[1]).toMatchObject({
      id: 's-name-',
      type: 'text',
      label: 'Loss occurs',
      layerId: 'L',
    });
    expect((out[1] as Rect).y).toBe((size.height - 40) / 2 + 40 + 6);
  });

  it('names a node with no layer and no label', () => {
    const out = withCaptionsBelow([placed('t', { label: undefined })]);
    expect(out[1]).toMatchObject({ id: 't-name', label: '' });
    expect('layerId' in out[1]!).toBe(false);
  });
});

describe('settleCaptions', () => {
  const circle = {
    id: 'c',
    type: 'shape',
    shape: 'circle',
    x: 100,
    y: 100,
    width: 40,
    height: 40,
  } as Element;
  const name = {
    id: 'n',
    type: 'text',
    x: 70,
    y: 146,
    width: 100,
    height: 20,
    label: 'Loss',
    [CAPTION_OF]: 'c',
  };
  const line = (id: string, y: number): ArrowElement => ({
    id,
    type: 'arrow',
    from: { kind: 'free', x: 0, y },
    to: { kind: 'free', x: 300, y },
  });

  it('leaves a drawing with no names as it is', () => {
    expect(settleCaptions([circle])).toEqual([circle]);
  });

  it('keeps a name no line crosses under its circle, its mark dropped', () => {
    const out = settleCaptions([circle, name as unknown as Element, line('l', 300)]);
    expect(out[1]).toMatchObject({ y: 146 });
    expect(CAPTION_OF in out[1]!).toBe(false);
  });

  it('lifts a name a line runs through over its circle', () => {
    const out = settleCaptions([circle, name as unknown as Element, line('l', 156)]);
    expect((out[1] as Rect).y).toBe(100 - 6 - 20);
  });

  it('leaves it under when a line runs over the circle too, or its circle is gone', () => {
    const both = settleCaptions([
      circle,
      name as unknown as Element,
      line('l', 156),
      line('m', 85),
    ]);
    expect((both[1] as Rect).y).toBe(146);
    const orphan = settleCaptions([name as unknown as Element, line('l', 156)]);
    expect((orphan[0] as Rect).y).toBe(146);
  });
});
