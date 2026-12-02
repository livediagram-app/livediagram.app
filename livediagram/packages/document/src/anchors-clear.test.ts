import { describe, expect, it } from 'vitest';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { pathPassesThrough } from '@liveworkspace/element-model/arrow-path-hits';
import b14 from './fixtures/b14-data-pipeline.json';
import { anchorsClearOfBoxes } from './anchors-clear';
import { arrowRoutePoints, isBoxed, normaliseElements, widenToLabels } from './index';
import type { ArrowElement, Element } from './index';

const box = (id: string, x: number, y: number, extra: Partial<Element> = {}): Element =>
  ({ id, type: 'shape', shape: 'square', x, y, width: 100, height: 60, ...extra }) as Element;
const elbow = (extra: Partial<ArrowElement> = {}): ArrowElement => ({
  id: 'l',
  type: 'arrow',
  arrowStyle: 'angled',
  from: { kind: 'pinned', elementId: 'a', anchor: 's' },
  to: { kind: 'pinned', elementId: 'b', anchor: 'n' },
  ...extra,
});
// A over B with C between: pinned bottom to top, the line runs down through C.
const stacked = (line: Partial<ArrowElement> = {}, more: Element[] = []): Element[] => [
  box('a', 0, 0),
  box('c', 0, 150),
  box('b', 0, 300),
  elbow(line),
  ...more,
];
const lineOf = (els: Element[], id = 'l') => els.find((el) => el.id === id) as ArrowElement;
// A line's two boxes; a box holding either (its frame) is not one it passes behind.
const ends = (els: Element[], a: ArrowElement) =>
  els
    .filter(isBoxed)
    .filter((b) => [a.from, a.to].some((e) => e.kind === 'pinned' && e.elementId === b.id));
const behind = (els: Element[], a: ArrowElement) => {
  const route = arrowRoutePoints(a, els);
  return els
    .filter(isBoxed)
    .filter(
      (b) =>
        !ends(els, a).some(
          (e) =>
            e.id === b.id ||
            (b.x <= e.x &&
              b.y <= e.y &&
              b.x + b.width >= e.x + e.width &&
              b.y + b.height >= e.y + e.height),
        ) && pathPassesThrough(route, b),
    )
    .map((b) => b.id);
};

describe('anchorsClearOfBoxes', () => {
  it('re-pins an angled line behind a box to the sides that run clear of it', () => {
    const els = stacked();
    expect(behind(els, lineOf(els))).toEqual(['c']);
    const out = anchorsClearOfBoxes(els);
    expect(behind(out, lineOf(out))).toEqual([]);
  });

  it('leaves a straight, curved or bent line, a free end and a loop as given', () => {
    for (const line of [
      { arrowStyle: 'straight' as const },
      { arrowStyle: undefined },
      { arrowStyle: 'curved' as const },
      { curvePoints: [{ dx: 0, dy: 0 }] },
      { from: { kind: 'free' as const, x: 50, y: 70 } },
      { to: { kind: 'free' as const, x: 50, y: 290 } },
      { to: { kind: 'pinned' as const, elementId: 'a', anchor: 'n' as const } },
      { to: { kind: 'pinned' as const, elementId: 'gone', anchor: 'n' as const } },
    ]) {
      const els = stacked(line);
      expect(anchorsClearOfBoxes(els)).toBe(els);
    }
  });

  it('re-pins a line the normaliser gave its default bends, working them out again', () => {
    const els = normaliseElements<Element[]>(stacked({ arrowStyle: undefined }));
    expect(lineOf(els).curvePoints?.length ?? 0).toBe(0);
    // Ends that do not line up get the normaliser's bends: still not the line's own.
    const offset = normaliseElements<Element[]>(
      stacked({ arrowStyle: undefined }).map((el) => (el.id === 'b' ? { ...el, x: 200 } : el)),
    );
    expect(lineOf(offset).curvePoints).toHaveLength(2);
    expect(behind(offset, lineOf(offset))).toEqual(['c']);
    const out = anchorsClearOfBoxes(offset);
    expect(behind(out, lineOf(out))).toEqual([]);
  });

  it('looks only at the lines it is given', () => {
    const els = stacked();
    expect(anchorsClearOfBoxes(els, new Set(['other']))).toBe(els);
    expect(anchorsClearOfBoxes(els, new Set(['l']))).not.toBe(els);
  });

  it('leaves a clear line, and one with no clearer sides, as it was', () => {
    const clear = stacked().filter((el) => el.id !== 'c');
    expect(anchorsClearOfBoxes(clear)).toBe(clear);
    // B ringed by boxes: every way in passes behind one, so the line keeps its sides.
    const ringed = clear.concat([
      box('rt', -60, 240, { width: 220, height: 50 }),
      box('rb', -60, 370, { width: 220, height: 50 }),
      box('rl', -60, 290, { width: 50, height: 80 }),
      box('rr', 110, 290, { width: 50, height: 80 }),
    ]);
    expect(behind(ringed, lineOf(ringed))).toEqual(['rt']);
    expect(anchorsClearOfBoxes(ringed)).toBe(ringed);
  });

  it('does not count the frame holding an end as a box to keep out of', () => {
    const els = stacked({}, [box('f', -50, -50, { shape: 'frame', width: 200, height: 450 })]);
    const out = anchorsClearOfBoxes(els);
    expect(behind(out, lineOf(out))).toEqual([]);
  });

  it("takes run b14's S3 to dbt line out from behind Snowflake", () => {
    const els = widenToLabels(b14 as Element[]);
    expect(behind(els, lineOf(els, 'a5'))).toEqual(['snow']);
    const out = anchorsClearOfBoxes(els);
    expect(behind(out, lineOf(out, 'a5'))).toEqual([]);
    // Only that line changes.
    expect(out.filter((el, i) => el !== els[i]).map((el) => el.id)).toEqual(['a5']);
  });

  it('clears 200 lines behind boxes on a 800-element tab within budget', () => {
    const els: Element[] = [];
    for (let i = 0; i < 200; i++) {
      const x = i * 300;
      els.push(
        box(`a${i}`, x, 0),
        box(`c${i}`, x, 150),
        box(`b${i}`, x, 300),
        elbow({
          id: `l${i}`,
          from: { kind: 'pinned', elementId: `a${i}`, anchor: 's' },
          to: { kind: 'pinned', elementId: `b${i}`, anchor: 'n' },
        }),
      );
    }
    let out: Element[] = [];
    const best = Math.min(...[0, 1, 2].map(() => cpuMsOf(() => (out = anchorsClearOfBoxes(els)))));
    expect(out.filter((el, i) => el !== els[i])).toHaveLength(200);
    expect(best).toBeLessThan(cpuBudgetMs(400));
  });
});
