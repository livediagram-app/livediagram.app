import { describe, expect, it, vi } from 'vitest';

vi.mock('./image-result', () => ({
  imageResult: (data: unknown) => ({ content: [], structuredContent: data }),
}));

import { carryGraphIcons, carryStyle } from './carry-style';
import { toolsHarness } from './tools-harness';

// A rebuild keeps the styling (docs/specs/015-api/mcp-server.md §4.4).
const box = (id: string, label: string, extra: Record<string, unknown> = {}) => ({
  id,
  type: 'shape',
  shape: 'square',
  x: 0,
  y: 0,
  width: 160,
  height: 80,
  label,
  ...extra,
});

const old = [
  box('web', 'Web', { iconId: 'globe', iconPosition: 'top', textSize: 'lg', textBold: true }),
  box('db', 'Orders DB', { iconId: 'database', colorPreset: 'blue' }),
  box('n1', 'Same'),
  box('n2', 'Same', { iconId: 'star' }),
  {
    id: 'a1',
    type: 'arrow',
    label: 'calls',
    from: { kind: 'pinned', elementId: 'web', anchor: 'e' },
    to: { kind: 'pinned', elementId: 'db', anchor: 'w' },
    arrowStyle: 'curved',
    strokeStyle: 'dashed',
  },
];

describe('carryStyle', () => {
  it('keeps what an element matched by id leaves unset, and never what it sets', () => {
    const { elements, carried } = carryStyle([box('web', 'Website', { textSize: 'sm' })], old);
    expect(elements[0]).toMatchObject({
      iconId: 'globe',
      iconPosition: 'top',
      textSize: 'sm',
      textBold: true,
    });
    expect(carried).toBe(1);
  });

  it('matches by exact label when the id is new, and only a label one old element has', () => {
    const { elements } = carryStyle([box('x1', 'Orders DB'), box('x2', 'Same')], old);
    expect(elements[0]).toMatchObject({ iconId: 'database', colorPreset: 'blue' });
    expect(elements[1]).not.toHaveProperty('iconId');
  });

  it('keeps an arrow’s line by id, never by its label, and leaves a new id of another type alone', () => {
    const arrow = {
      id: 'a1',
      type: 'arrow',
      from: { kind: 'pinned', elementId: 'web', anchor: 'e' },
      to: { kind: 'pinned', elementId: 'db', anchor: 'w' },
    };
    const { elements } = carryStyle(
      [arrow, { ...arrow, id: 'a2', label: 'calls' }, { ...box('web', 'Note'), type: 'text' }],
      old,
    );
    expect(elements[0]).toMatchObject({ arrowStyle: 'curved', strokeStyle: 'dashed' });
    expect(elements[1]).not.toHaveProperty('arrowStyle');
    expect(elements[2]).not.toHaveProperty('iconId');
  });

  it('changes nothing on a tab with nothing to keep', () => {
    expect(carryStyle([box('a', 'A')], [])).toEqual({ elements: [box('a', 'A')], carried: 0 });
    expect(carryStyle([box('zz', 'New')], old).carried).toBe(0);
  });
});

describe('carryGraphIcons', () => {
  it('gives a node with no icon its old element’s, by id then label', () => {
    const { graph, carried } = carryGraphIcons(
      {
        nodes: [
          { id: 'web', label: 'Web' },
          { id: 'orders', label: 'Orders DB' },
          { id: 'x', label: 'X', icon: 'cpu' },
        ],
        edges: [],
      },
      old,
    );
    expect(graph.nodes.map((n) => n.icon)).toEqual(['globe', 'database', 'cpu']);
    expect(carried).toBe(2);
  });
});

describe('update_document replace keeps the styling', () => {
  it('sends the kept fields and says how many elements kept them', async () => {
    const { call, changesets } = toolsHarness({ id: 't0', name: 'Stack', rev: 1, elements: old });
    const answer = await call('update_document', {
      documentId: 'd',
      mode: 'replace',
      elements: [box('web', 'Web'), box('cache', 'Cache')],
    });
    const sent = changesets[0]!.replace!.elements as Record<string, unknown>[];
    expect(sent[0]).toMatchObject({ iconId: 'globe', textBold: true });
    expect(sent[1]).not.toHaveProperty('iconId');
    expect(answer.structuredContent.notes).toContain(
      'Kept the icons and text styles of 1 element from the tab as it was; set a field to change it.',
    );
  });

  it('gives a rebuilt graph its old icons', async () => {
    const { call, changesets } = toolsHarness({ id: 't0', name: 'Stack', rev: 1, elements: old });
    await call('update_document', {
      documentId: 'd',
      mode: 'replace',
      graph: { nodes: [{ id: 'web', label: 'Web' }], edges: [] },
    });
    expect(changesets[0]!.replace!.graph).toMatchObject({ nodes: [{ id: 'web', icon: 'globe' }] });
  });
});
