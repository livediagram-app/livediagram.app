import { describe, expect, it } from 'vitest';
import {
  linesShortfall,
  wordShortfall,
  type BoxedElement,
  type Element,
  type Tab,
} from '@livediagram/document';
import { applied } from './fixtures/outcomes';
import { applyEditOperations } from './apply';

// docs/specs/024-agents/blueprints/edit-operations.md "Finalise": a size write is fitted to the label too. Runs b09
// and b07 moved every box with an `update` naming the size each was first written at, narrower than create had grown
// it to, and the labels broke mid-word ("Recommendat" / "ions", "Managemen" / "t", "assessmen" / "t").
const square = (id: string, label: string, width: number, height: number, x = 0, y = 0) =>
  ({ id, type: 'shape', shape: 'square', x, y, width, height, label }) as Element;
const tabOf = (elements: Element[]) => ({ id: 't', name: 'T', elements }) as unknown as Tab;
// update_document's `update` op, as the MCP sends it on (changeset-client.ts mcpOpsToEditOperations).
const resize = (id: string, width: number, height: number) => ({
  op: 'set',
  target: `id:"${id}"`,
  fields: { width, height },
});
const whole = (el: Element) => {
  const box = el as BoxedElement & Element;
  return wordShortfall(box).by === 0 && linesShortfall(box) === 0;
};

describe('a box resized narrower than its label', () => {
  it('grows back to hold every word (run b09, 150 × 44 Wardley boxes)', () => {
    const labels = {
      recs: 'Curated Recommendations',
      orders: 'Order Management',
      catalogue: 'Book Catalogue Data',
    };
    const tab = tabOf(
      Object.entries(labels).map(([id, label], i) => square(id, label, 216, 95, i * 400, 0)),
    );
    expect(tab.elements.map(whole)).toEqual([true, true, true]);
    const ops = [resize('recs', 170, 67), resize('orders', 150, 67), resize('catalogue', 150, 67)];
    const out = applied(applyEditOperations(tab, ops as never)).tab.elements;
    for (const id of Object.keys(labels)) expect(whole(out.find((e) => e.id === id)!)).toBe(true);
  });

  it('grows back to hold every word (run b07, 140 × 70 BPMN tasks)', () => {
    const labels = { t4: 'Request assessment', t7: 'Review assessment & decide' };
    const tab = tabOf(
      Object.entries(labels).map(([id, label], i) => square(id, label, 148, 95, i * 400, 0)),
    );
    const ops = [resize('t4', 140, 70), resize('t7', 140, 70)];
    const out = applied(applyEditOperations(tab, ops as never)).tab.elements;
    for (const id of Object.keys(labels)) expect(whole(out.find((e) => e.id === id)!)).toBe(true);
  });

  it('keeps a size that holds its label as written', () => {
    const tab = tabOf([square('a', 'Payments', 150, 44)]);
    const out = applied(applyEditOperations(tab, [resize('a', 160, 50)] as never)).tab.elements;
    expect(out[0]).toMatchObject({ width: 160, height: 50 });
  });
});
