// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import type { Element as CanvasElement } from '@livediagram/document';
import { drawnBox, tabFitView } from './tab-fit-view';
import { computeFitToScreen } from '@liveworkspace/workbench/lib/viewport';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';

// The view Fit to Screen and a double-tap's fit back out both land on (docs/specs/008-canvas/canvas-and-palette.md
// "Double-tap to zoom").

const canvas = () => {
  const node = document.createElement('main');
  node.getBoundingClientRect = () =>
    ({ left: 0, top: 0, right: 400, bottom: 800, width: 400, height: 800 }) as DOMRect;
  document.body.append(node);
  return node;
};
const shape = (id: string, x: number, y: number) =>
  ({
    id,
    type: 'shape',
    shape: 'square',
    x,
    y,
    width: 100,
    height: 50,
    label: '',
  }) as CanvasElement;

afterEach(() => document.body.replaceChildren());

describe('tabFitView', () => {
  it('fits every boxed element on the tab', () => {
    const view = tabFitView(canvas(), [shape('a', 0, 0), shape('b', 900, 400)]);
    expect(view).toEqual(
      computeFitToScreen({ width: 400, height: 800 }, { x: 0, y: 0, width: 1000, height: 450 }),
    );
  });

  it('goes back to the origin at 100% on an empty tab', () => {
    expect(tabFitView(canvas(), [])).toEqual({ zoom: 1, offset: { x: 0, y: 0 } });
  });

  it('is null without a canvas to measure', () => {
    expect(tabFitView(null, [shape('a', 0, 0)])).toBeNull();
  });
});

// Run b20: TASK's `parent_of` loops out past the table's top, the topmost box, and its label rides the loop; framed by
// the boxes alone, the loop and its label ran off the top of the opening view.
describe('drawnBox', () => {
  it('frames a self-loop and its label past the boxes', async () => {
    const { arrowLabelPass, graphFromMermaid, isBoxed, layoutGraph } =
      await import('@livediagram/document');
    const { default: er } =
      await import('../../../packages/edit-operations/src/fixtures/set-b/b20-er.json');
    const graph = graphFromMermaid(er.mermaid);
    if (!graph.ok) throw new Error(graph.error);
    const els = layoutGraph(graph.graph);
    const top = Math.min(...els.filter(isBoxed).map((b) => b.y));
    const loop = els.find(
      (e) =>
        e.type === 'arrow' &&
        e.from.kind === 'pinned' &&
        e.to.kind === 'pinned' &&
        e.from.elementId === e.to.elementId,
    )!;
    const label = arrowLabelPass(els).layouts.get(loop.id)!;
    const box = drawnBox(els);
    expect(box.y).toBeLessThan(top);
    expect(box.y).toBeLessThanOrEqual(label.center.y - label.height / 2);
  });

  it('frames a tab of boxes alone by the boxes', () => {
    expect(drawnBox([shape('a', 0, 0), shape('b', 200, 100)])).toEqual({
      x: 0,
      y: 0,
      width: 300,
      height: 150,
    });
  });

  // Every fit lays the tab's labels out once. 2,000 boxes and 1,500 labelled lines measured 9 ms (median of 5,
  // warm) on a laptop, 12 ms cold, against a frame's 16 ms.
  it('frames a large tab within a frame', () => {
    const cols = 45;
    const els: CanvasElement[] = Array.from({ length: 2000 }, (_, i) =>
      shape(`b${i}`, (i % cols) * 220, Math.floor(i / cols) * 160),
    );
    for (let i = 0; i < 1500; i++)
      els.push({
        id: `l${i}`,
        type: 'arrow',
        label: `calls ${i}`,
        arrowStyle: i % 2 ? 'angled' : 'straight',
        from: { kind: 'pinned', elementId: `b${i}`, anchor: 'e' },
        to: { kind: 'pinned', elementId: `b${(i * 7 + 1) % 2000}`, anchor: 'w' },
      });
    for (let w = 0; w < 3; w++) drawnBox(els);
    const runs = Array.from({ length: 5 }, () => cpuMsOf(() => drawnBox(els))).sort(
      (a, b) => a - b,
    );
    expect(runs[2]).toBeLessThan(cpuBudgetMs(16));
  });
});
