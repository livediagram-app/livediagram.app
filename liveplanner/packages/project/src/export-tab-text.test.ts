import type { ArrowElement, Element, Tab } from './index';
import { describe, expect, it } from 'vitest';
import {
  TAB_SCHEMA_VERSION,
  tabToJsonText,
  tabToMarkdownText,
  type ExportedTabEnvelope,
} from './export-tab-text';

const shape = (id: string, over: Record<string, unknown> = {}): Element => ({
  id,
  type: 'shape',
  shape: 'square',
  x: 0,
  y: 0,
  width: 10,
  height: 10,
  ...over,
});

const arrow = (id: string, over: Partial<ArrowElement> = {}): Element => ({
  id,
  type: 'arrow',
  from: { kind: 'free', x: 0, y: 0 },
  to: { kind: 'free', x: 10, y: 10 },
  ...over,
});

const tab = (name: string, elements: Element[]): Tab => ({ name, elements }) as Tab;

describe('tabToJsonText', () => {
  it('wraps the tab in a versioned envelope', () => {
    const t = tab('My tab', [shape('a', { label: 'A' })]);
    const env = JSON.parse(tabToJsonText(t)) as ExportedTabEnvelope;
    expect(env.schemaVersion).toBe(TAB_SCHEMA_VERSION);
    expect(env.kind).toBe('liveplanner.tab');
    expect(typeof env.exportedAt).toBe('number');
    expect(env.tab).toEqual(t);
  });
});

describe('tabToMarkdownText', () => {
  const md = (t: Tab) => tabToMarkdownText(t).split('\n');

  it('titles with the tab name and tags shapes by kind', () => {
    const lines = md(tab('Flow', [shape('a', { label: 'Start' })]));
    expect(lines[0]).toBe('# Flow');
    expect(lines).toContain('## Elements');
    expect(lines).toContain('- **Start** (square)');
  });

  it('falls back to a default title when the tab is unnamed', () => {
    const lines = md(tab('', [shape('a', { label: 'X' })]));
    expect(lines[0]).toBe('# Untitled tab');
  });

  it('orders elements top-to-bottom then left-to-right', () => {
    const lines = md(
      tab('T', [
        shape('a', { label: 'Lower', x: 0, y: 100 }),
        shape('b', { label: 'UpperRight', x: 50, y: 10 }),
        shape('c', { label: 'UpperLeft', x: 0, y: 10 }),
      ]),
    );
    const order = lines.filter((l) => l.startsWith('- **'));
    expect(order).toEqual([
      '- **UpperLeft** (square)',
      '- **UpperRight** (square)',
      '- **Lower** (square)',
    ]);
  });

  it('drops unlabelled boxed elements and arrows', () => {
    const lines = md(
      tab('T', [shape('a'), arrow('x')]), // no labels anywhere
    );
    expect(lines).toContain('_No labelled content._');
    expect(lines).not.toContain('## Elements');
    expect(lines).not.toContain('## Connections');
  });

  it('renders labelled arrows with resolved endpoint labels', () => {
    const lines = md(
      tab('T', [
        shape('a', { label: 'A' }),
        arrow('e', {
          label: 'flows to',
          from: { kind: 'pinned', elementId: 'a', anchor: 's' },
          to: { kind: 'free', x: 12.4, y: 30.6 },
        }),
      ]),
    );
    expect(lines).toContain('## Connections');
    // pinned endpoint resolves to its target's label; free endpoint rounds.
    expect(lines).toContain('- *flows to*: A → (12, 31)');
  });

  it('lists an unlabelled arrow that joins two elements as the plain edge, so a flowchart keeps its main path', () => {
    // Issue #985: the Flowchart template's Checkout → Enter card details path carries no labels and was left out.
    const lines = md(
      tab('T', [
        shape('a', { label: 'Checkout' }),
        shape('b', { label: 'Enter card details' }),
        arrow('e', {
          from: { kind: 'pinned', elementId: 'a', anchor: 's' },
          to: { kind: 'pinned', elementId: 'b', anchor: 'n' },
        }),
        arrow('loose', { to: { kind: 'free', x: 5, y: 5 } }),
      ]),
    );
    expect(lines).toContain('## Connections');
    expect(lines).toContain('- Checkout → Enter card details');
    // A free unlabelled line joins nothing and stays out.
    expect(lines.filter((l) => l.startsWith('- ') && l.includes('→'))).toHaveLength(1);
  });

  it('shows ? for an arrow pinned to a missing element', () => {
    const lines = md(
      tab('T', [
        arrow('e', {
          label: 'dangles',
          from: { kind: 'pinned', elementId: 'gone', anchor: 'n' },
          to: { kind: 'free', x: 0, y: 0 },
        }),
      ]),
    );
    expect(lines).toContain('- *dangles*: ? → (0, 0)');
  });
});

describe('tabToMarkdownText and hidden layers', () => {
  // As livediagram: what sits on a hidden layer stays out of the Markdown, as it stays out of the image exports.
  it('leaves out what sits on a hidden layer, and the arrows pinned to it', () => {
    const t = {
      ...tab('T', [
        shape('a', { label: 'Shown' }),
        shape('b', { label: 'Hidden note', layerId: 'L' }),
        arrow('e', {
          from: { kind: 'pinned', elementId: 'a', anchor: 'e' },
          to: { kind: 'pinned', elementId: 'b', anchor: 'w' },
        }),
      ]),
      layers: [
        { id: 'base', name: 'Base' },
        { id: 'L', name: 'Secret', visible: false },
      ],
    } as Tab;
    const md = tabToMarkdownText(t);
    expect(md).toContain('Shown');
    expect(md).not.toContain('Hidden note');
    expect(md).not.toContain('## Connections');
  });
});
