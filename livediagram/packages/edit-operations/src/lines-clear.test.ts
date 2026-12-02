import { describe, expect, it } from 'vitest';
import type { ArrowElement, Element, Tab } from '@livediagram/document';
import b06 from './fixtures/set-b/b06-library-classes.json';
import { applied } from './fixtures/outcomes';
import { applyEditOperations } from './apply';
import { applyReplace } from './replace';
import { fixedIds } from './fixtures/checkout-flow';

// docs/specs/015-api/mcp-server.md §4.7 "A label keeps off other lines", "A line keeps out from behind boxes": a
// replace and a changeset check the lines they add or write.
const box = (id: string, x: number, y: number): Element => ({
  id,
  type: 'shape',
  shape: 'square',
  x,
  y,
  width: 100,
  height: 60,
});
const line = (
  id: string,
  from: [string, string],
  to: [string, string],
  extra: Partial<ArrowElement> = {},
) =>
  ({
    id,
    type: 'arrow',
    arrowStyle: 'straight',
    from: { kind: 'pinned', elementId: from[0], anchor: from[1] },
    to: { kind: 'pinned', elementId: to[0], anchor: to[1] },
    ...extra,
  }) as ArrowElement;
const tabOf = (elements: Element[]) => ({ id: 't', name: 'T', elements }) as unknown as Tab;
// "named" runs level from A to B, its label at the middle; "across" runs down from C to D through it.
const boxes = [box('a', 0, 0), box('b', 400, 0), box('c', 200, -300), box('d', 200, 300)];
const named = line('named', ['a', 'e'], ['b', 'w'], { label: 'named' });
const across = line('across', ['c', 's'], ['d', 'n']);
const arrow = (els: readonly Element[], id: string) =>
  els.find((el) => el.id === id) as ArrowElement;
const options = { tabId: 't', name: 'T', makeId: fixedIds() };

describe('a replace', () => {
  it("b06: moves the crossing associations' names off each other", () => {
    const out = applied(applyReplace(null, { elements: b06, layout: 'preserve' }, options)).tab
      .elements;
    expect(out.filter((el) => el.type === 'arrow' && el.labelOffset).map((el) => el.id)).toEqual([
      'a8',
      'a9',
    ]);
  });

  it('leaves a line the tab held as it was where it was', () => {
    const tab = tabOf([...boxes, named, across]);
    const out = applied(applyReplace(tab, { elements: tab.elements, layout: 'preserve' }, options))
      .tab.elements;
    expect(arrow(out, 'named').labelOffset).toBeUndefined();
  });
});

describe('a changeset', () => {
  it('moves the label of a line it adds off a line it crosses', () => {
    const out = applied(
      applyEditOperations(tabOf([...boxes, across]), [{ op: 'add', element: named }] as never),
    ).tab.elements;
    expect(arrow(out, 'named').labelOffset).toEqual({ t: 0.25, offset: 0 });
  });

  it("leaves another line's label where it was", () => {
    const out = applied(
      applyEditOperations(tabOf([...boxes, named]), [{ op: 'add', element: across }] as never),
    ).tab.elements;
    expect(arrow(out, 'named').labelOffset).toBeUndefined();
  });

  it('re-pins an angled line it adds behind a box to sides that run clear', () => {
    const stacked = [box('a', 0, 0), box('m', 0, 150), box('z', 0, 300)];
    const elbow = line('l', ['a', 's'], ['z', 'n'], { arrowStyle: 'angled' });
    const out = applied(
      applyEditOperations(tabOf(stacked), [{ op: 'add', element: elbow }] as never),
    ).tab.elements;
    const anchors = [arrow(out, 'l').from, arrow(out, 'l').to].map(
      (e) => (e as { anchor: string }).anchor,
    );
    expect(anchors).not.toEqual(['s', 'n']);
  });
});
