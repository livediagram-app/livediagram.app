import { describe, expect, it } from 'vitest';
import {
  arrowRoutePoints,
  headingShortfall,
  type ArrowElement,
  type BoxedElement,
  type Element,
  type Tab,
} from '@livediagram/document';
import kanban from './fixtures/set-b/b03-kanban.json';
import er from './fixtures/set-b/b20-er.json';
import venn from './fixtures/set-b/b02-venn.json';
import { OVERLAP_OPACITY } from '@livediagram/document';
import { applied } from './fixtures/outcomes';
import { fixedIds } from './fixtures/checkout-flow';
import { applyReplace } from './replace';
import { applyEditOperations } from './apply';

// Test set B, each replayed from its run's own calls (docs/specs/024-agents/blueprints/edit-operations.md).
const options = { tabId: 't', name: 'Tab', makeId: fixedIds() };
// The MCP's mcpOpsToEditOperations for these ops: an update is a set.
const setsOf = (ops: readonly { elementId: string; element: Record<string, unknown> }[]) =>
  ops.map((o) => ({ op: 'set', target: o.elementId, fields: o.element }));
const byId = (tab: Tab, id: string) => tab.elements.find((e) => e.id === id) as Element;
type Pt = { x: number; y: number };
// The point halfway along a polyline.
function midway(route: readonly Pt[]): Pt {
  const len = (a: Pt, b: Pt) => Math.hypot(b.x - a.x, b.y - a.y);
  let left = route.slice(1).reduce((sum, p, i) => sum + len(route[i]!, p), 0) / 2;
  for (let i = 1; i < route.length; i++) {
    const [a, b] = [route[i - 1]!, route[i]!];
    const d = len(a, b);
    if (d >= left) return { x: a.x + ((b.x - a.x) * left) / d, y: a.y + ((b.y - a.y) * left) / d };
    left -= d;
  }
  return route.at(-1)!;
}

describe('b03: lanes turned into tabbed boundaries', () => {
  const created = applied(
    applyReplace(null, { elements: kanban.elements, layout: 'preserve' } as never, options),
  ).tab;
  const tab = applied(applyEditOperations(created, setsOf(kanban.ops) as never)).tab;

  it("takes the boundary's text defaults the lane's were standing in for", () => {
    const lane = byId(created, 'l1') as BoxedElement & { padding?: string };
    expect(lane.padding).toBe('lg');
    for (const id of ['l1', 'l2', 'l3']) {
      const b = byId(tab, id) as BoxedElement & { padding?: string; shape: string };
      expect([b.shape, b.padding, b.textSize], id).toEqual(['boundary', 'none', 'sm']);
      expect(headingShortfall(b, 1)).toBe(0);
    }
  });

  it('keeps a text default the same set names', () => {
    const named = applied(
      applyEditOperations(created, [
        { op: 'set', target: 'l1', fields: { shape: 'boundary', padding: 'md' } },
      ] as never),
    ).tab;
    expect((byId(named, 'l1') as { padding?: string }).padding).toBe('md');
  });
});

describe('b20: a self-relation rewired between two of its own anchors', () => {
  const created = applied(applyReplace(null, { mermaid: er.mermaid }, options)).tab;
  const self = created.elements.find(
    (e): e is ArrowElement =>
      e.type === 'arrow' &&
      e.from.kind === 'pinned' &&
      e.to.kind === 'pinned' &&
      e.from.elementId === e.to.elementId,
  )!;
  const tab = applied(
    applyEditOperations(created, [{ op: 'set', target: self.id, fields: er.selfLoop }] as never),
  ).tab;

  it('loops out past the side and top, its label run clear of the table', () => {
    const task = byId(tab, 'TASK') as BoxedElement;
    const route = arrowRoutePoints(byId(tab, self.id) as ArrowElement, tab.elements);
    // The label sits halfway along the line: outside the table, above its header.
    const half = midway(route);
    expect(half.y).toBeLessThan(task.y);
    expect(Math.min(...route.map((p) => p.y))).toBeLessThan(task.y);
  });
});

describe('b02: a Venn of three circles', () => {
  it('draws the crossing circles see-through', () => {
    const created = applied(
      applyReplace(null, { elements: venn.elements, layout: 'preserve' } as never, options),
    ).tab;
    for (const id of ['c1', 'c2', 'c3'])
      expect((byId(created, id) as { opacity?: number }).opacity, id).toBe(OVERLAP_OPACITY);
  });
});

describe('b02: a field a model names from CSS', () => {
  it('points fillOpacity to opacity', () => {
    const created = applied(
      applyReplace(null, { elements: venn.elements, layout: 'preserve' } as never, options),
    ).tab;
    const out = applyEditOperations(created, setsOf(venn.ops) as never);
    expect('errors' in out && out.errors[0]).toMatchObject({
      code: 'unknown_field',
      hint: expect.stringMatching(/^use opacity \(/),
    });
  });
});
