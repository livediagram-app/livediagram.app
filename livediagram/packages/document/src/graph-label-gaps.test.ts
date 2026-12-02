import { describe, expect, it } from 'vitest';
import containers from './fixtures/c4-containers-run18-r4.json';
import { openLabelGaps } from './graph-label-gaps';
import { arrowLabelPass, isBoxed, layoutGraph, type Element, type GraphInput } from './index';

// docs/specs/015-api/mcp-server.md §4.7 "Labels stay off boxes": run 18's Containers tab, where "Makes API calls to ·
// JSON/HTTPS" between Mobile App and API Application was set across Mobile App's description.
const sq = (id: string, x: number, y = 0, width = 120, shape = 'square') =>
  ({ id, type: 'shape', shape, x, y, width, height: 60, label: id }) as Element;
const line = (id: string, from: string, to: string, label = 'Makes API calls to · JSON/HTTPS') =>
  ({
    id,
    type: 'arrow',
    label,
    from: { kind: 'pinned', elementId: from, anchor: 'e' },
    to: { kind: 'pinned', elementId: to, anchor: 'w' },
  }) as Element;
const at = (els: Element[], id: string) =>
  els.find((e) => e.id === id) as Element & { x: number; width: number };

describe('openLabelGaps', () => {
  it('sets no edge label of the real containers tab on a box', () => {
    const els = layoutGraph(containers as GraphInput);
    const boxes = els
      .filter(isBoxed)
      .filter((b) => !(b.type === 'shape' && (b.shape === 'frame' || b.shape === 'boundary')));
    const pass = arrowLabelPass(els);
    for (const a of els) {
      if (a.type !== 'arrow' || !a.label) continue;
      const l = pass.layouts.get(a.id)!;
      const r = { x: l.center.x - l.width / 2, y: l.center.y - l.height / 2 };
      const hits = boxes.filter(
        (b) =>
          b.x < r.x + l.width &&
          r.x < b.x + b.width &&
          b.y < r.y + l.height &&
          r.y < b.y + b.height,
      );
      expect(
        hits.map((b) => b.id),
        a.label,
      ).toEqual([]);
    }
  });

  it('opens a narrow gap by what the label lacks, moving what is right and growing what spans it', () => {
    const els = [
      sq('frame', -20, -20, 400, 'frame'),
      sq('a', 0),
      sq('b', 160),
      sq('c', 400),
      line('l', 'a', 'b'),
    ];
    const out = openLabelGaps(els);
    const by = at(out, 'b').x - 160;
    expect(by).toBeGreaterThan(0);
    expect(at(out, 'c').x).toBe(400 + by);
    expect(at(out, 'frame').width).toBe(400 + by);
    expect(at(out, 'a').x).toBe(0);
  });

  it('leaves a wide gap, a stacked pair, an unlabelled line and a line to a group as they are', () => {
    const els = [
      sq('a', 0),
      sq('b', 600),
      sq('d', 0, 200),
      sq('g', 160, 0, 300, 'frame'),
      line('wide', 'a', 'b'),
      line('down', 'a', 'd'),
      line('bare', 'a', 'b', ' '),
      line('group', 'a', 'g'),
      { ...line('free', 'a', 'b'), to: { kind: 'free', x: 0, y: 0 } } as Element,
    ];
    expect(openLabelGaps(els)).toBe(els);
  });
});
