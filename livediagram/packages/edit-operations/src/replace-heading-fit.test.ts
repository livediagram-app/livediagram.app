import { describe, expect, it } from 'vitest';
import { headingShortfall, type BoxedElement, type Element, type Tab } from '@livediagram/document';
import run from './fixtures/aws-run13-calls.json';
import { applied } from './fixtures/outcomes';
import { fixedIds } from './fixtures/checkout-flow';
import { applyReplace } from './replace';
import { applyEditOperations } from './apply';

// docs/specs/015-api/mcp-server.md §4.7 "Labels are kept whole", run 13 replayed in order: an AWS graph (two icons the
// MCP left off, as it did), a hand-placed `replace` with layout "preserve", then three `ops` updates. The public subnet
// boundary drew "Public subnets (2" on the canvas: the graph's frame was cut already, the replace kept the agent's
// 260 px as the tab's own, and the heading was measured at 14 px where the canvas sets it at the carried `md`.
const options = { tabId: 't', name: 'Architecture', makeId: fixedIds() };
const STYLE = ['textSize', 'textBold'] as const;

// The MCP's carryStyle, for the fields that size a heading: a new element takes its old match's text style it leaves
// unset.
function carried(elements: readonly Record<string, unknown>[], old: readonly Element[]) {
  const byId = new Map(old.map((e) => [e.id, e as unknown as Record<string, unknown>]));
  return elements.map((el) => {
    const was = byId.get(String(el.id));
    if (!was) return el;
    const out = { ...el };
    for (const k of STYLE) if (out[k] === undefined && was[k] !== undefined) out[k] = was[k];
    return out;
  });
}

// The MCP's mcpOpsToEditOperations for these ops: an update is a set, an add a raw add.
const opsOf = (ops: readonly Record<string, unknown>[]) =>
  ops.map((o) =>
    o.op === 'add'
      ? { op: 'add', element: o.element }
      : { op: 'set', target: o.elementId, fields: o.element },
  );

const headed = (tab: Tab) =>
  tab.elements.filter(
    (e): e is BoxedElement & Element =>
      e.type === 'shape' && (e.shape === 'frame' || e.shape === 'boundary'),
  );

function expectWhole(tab: Tab, step: string) {
  for (const h of headed(tab)) expect(headingShortfall(h, 1), `${step}: ${h.id}`).toBe(0);
}

describe('run 13: every heading whole, every step', () => {
  let tab = applied(applyReplace(null, { graph: run.graph } as never, options)).tab;
  it('the graph draws every group heading whole', () => expectWhole(tab, 'graph'));

  it('a preserved replace widens the boundary it resized, at the size its heading carries', () => {
    const elements = carried(run.elements, tab.elements);
    const pub = elements.find((e) => e.id === 'pub')!;
    expect([pub.width, pub.textSize]).toEqual([260, 'md']);
    tab = applied(applyReplace(tab, { elements, layout: 'preserve' } as never, options)).tab;
    expectWhole(tab, 'replace');
    const after = headed(tab).find((e) => e.id === 'pub')!;
    expect(after.width).toBeGreaterThan(260);
  });

  it('the ops updates keep it whole', () => {
    for (const [i, ops] of run.ops.entries()) {
      tab = applied(applyEditOperations(tab, opsOf(ops as never) as never)).tab;
      expectWhole(tab, `ops ${i + 1}`);
    }
    const pub = headed(tab).find((e) => e.id === 'pub')!;
    expect(pub.label).toBe('Public subnets (2 AZs)');
  });
});
