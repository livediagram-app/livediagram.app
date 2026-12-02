import { describe, expect, it, vi } from 'vitest';
import type { LintReport } from '@livediagram/api-schema';
import type { GraphInput } from '@livediagram/document';

vi.mock('./image-result', () => ({
  imageResult: (data: unknown) => ({ content: [], structuredContent: data }),
}));

import { toolsHarness } from './tools-harness';
import { nextCallNotes, untangleStep } from './untangle-step';

// Crossings fixed, or the next call named (docs/specs/015-api/mcp-server.md §4.3).

// 20 grouped steps wired across their groups, drawn down the page with curved lines as a caller set them: a tidy
// finds a direction and line style that tangle about half as much.
const tangled = (): GraphInput => ({
  nodes: Array.from({ length: 20 }, (_, i) => ({
    id: `n${i}`,
    label: `Step ${i}`,
    group: `g${i % 5}`,
  })),
  edges: Array.from({ length: 30 }, (_, i) => ({
    from: `n${i % 20}`,
    to: `n${(i * 9 + 3) % 20}`,
  })).filter((e) => e.from !== e.to),
  groups: Array.from({ length: 5 }, (_, i) => ({ id: `g${i}`, label: `Group ${i}` })),
  direction: 'down',
  lines: 'curved',
});

const UNTANGLED =
  /^Tab "Stack": untangled, (drawn|laid out (down|right)) with (angled|straight|curved) lines: \d+ (crossings|crossed, hidden or doubled lines) to \d+\.$/;

const crossingReport = (fix: string): LintReport =>
  ({
    findings: [
      { code: 'edge-crossings', severity: 'warning', refs: ['a'], message: 'm', fix },
      {
        code: 'edge-overlap',
        severity: 'warning',
        refs: ['p', 'q'],
        message: 'm',
        fix: 'set q line=curved',
      },
    ],
    measures: { crossings: 9, behind: 0, overlaps: 0, edgeOverlaps: 1, arrows: 12, extent: null },
    counts: { error: 0, warning: 2, info: 0 },
  }) as unknown as LintReport;

describe('create_document untangles on tidy', () => {
  it('draws the graph as the call gave it unless asked to tidy', async () => {
    const plain = toolsHarness();
    const asGiven = await plain.call('create_document', {
      name: 'Shop',
      tabs: [{ name: 'Stack', graph: tangled() }],
    });
    expect(asGiven.isError).toBeFalsy();
    expect(
      ((asGiven.structuredContent.notes as string[] | undefined) ?? []).some((n) =>
        UNTANGLED.test(n),
      ),
    ).toBe(false);
    const { call, posted } = toolsHarness();
    const answer = await call('create_document', {
      name: 'Shop',
      tabs: [{ name: 'Stack', graph: tangled() }],
      tidy: true,
    });
    expect(answer.isError).toBeFalsy();
    const notes = answer.structuredContent.notes as string[];
    expect(notes.find((note) => UNTANGLED.test(note))).toBeDefined();
    expect(posted[0]!.tabs).toHaveLength(1);
  });

  it('leaves a calm graph as drawn, with no note', async () => {
    const { call } = toolsHarness();
    const answer = await call('create_document', {
      name: 'Two',
      tabs: [
        {
          name: 'Stack',
          graph: {
            nodes: [
              { id: 'a', label: 'a' },
              { id: 'b', label: 'b' },
            ],
            edges: [{ from: 'a', to: 'b' }],
          },
        },
      ],
    });
    expect(answer.structuredContent.notes).toBeUndefined();
  });
});

// Seven services that cross at least three times as many lines drawn down as across (graph-turn.ts).
const turning = (): GraphInput => ({
  direction: 'down',
  nodes: Array.from({ length: 7 }, (_, i) => ({ id: `n${i}`, label: `Service ${i}` })),
  edges: '0>1 1>2 2>1 6>3 2>4 5>6 5>3 3>1 2>6 1>6 3>5 6>2'.split(' ').map((pair) => {
    const [from, to] = pair.split('>');
    return { from: `n${from}`, to: `n${to}` };
  }),
});
const TURNED =
  /^Tab "(Stack|Flow)": drawn right, not down as asked: down crossed \d+ lines, right crosses \d+\.$/;

// docs/specs/015-api/mcp-server.md §4.7 "A dense overview says to split it".
describe('a dense graph tab is told how to split', () => {
  it('create_document says so, naming the tab link', async () => {
    const { call } = toolsHarness();
    const answer = await call('create_document', {
      name: 'Dense',
      tabs: [
        {
          name: 'System',
          graph: {
            nodes: Array.from({ length: 24 }, (_, i) => ({ id: `n${i}`, label: `Service ${i}` })),
            edges: Array.from({ length: 24 }, (_, i) => ({
              from: `n${i}`,
              to: `n${(i * 3 + 1) % 24}`,
            })),
          },
        },
      ],
    });
    const notes = answer.structuredContent.notes as string[];
    expect(
      notes.filter((n) => /^Tab "System": opens at \d+% with 24 boxes\. .*"kind":"tab"/.test(n)),
    ).toHaveLength(1);
  });
});

describe('a direction turned is said back', () => {
  it('create_document says a graph was drawn the other way', async () => {
    const { call } = toolsHarness();
    const answer = await call('create_document', {
      name: 'Turn',
      tabs: [{ name: 'Stack', graph: turning() }],
    });
    expect((answer.structuredContent.notes as string[]).filter((n) => TURNED.test(n))).toHaveLength(
      1,
    );
  });

  it('a replace is drawn by the api, whose answer’s notes are relayed; the MCP draws nothing to say it', async () => {
    expect(untangleStep(turning(), null, {}, 'Flow').notes).toEqual([]);
    const said = 'drawn right, not down as asked: down crossed 6 lines, right crosses 1.';
    const added = await toolsHarness(undefined, null, [said]).call('add_tab', {
      documentId: 'd',
      name: 'Flow',
      graph: turning(),
    });
    expect(added.structuredContent.notes).toContain(`Tab "Flow": ${said}`);
    const replaced = await toolsHarness(undefined, null, [said]).call('update_document', {
      documentId: 'd',
      tabId: 't0',
      mode: 'replace',
      graph: turning(),
    });
    expect(replaced.structuredContent.notes).toContain(`Tab "Main": ${said}`);
  });

  it('reads an older api’s answer, with no notes, as saying nothing more', async () => {
    const replaced = await toolsHarness().call('update_document', {
      documentId: 'd',
      tabId: 't0',
      mode: 'replace',
      graph: turning(),
    });
    expect(replaced.isError).toBeFalsy();
    expect(
      ((replaced.structuredContent.notes as string[] | undefined) ?? []).filter((n) =>
        TURNED.test(n),
      ),
    ).toEqual([]);
  });
});

describe('add_tab and update_document untangle the graph they send on tidy', () => {
  it('add_tab sends the graph as given, and the untangled one with tidy', async () => {
    const { call, changesets } = toolsHarness();
    await call('add_tab', { documentId: 'd', name: 'Stack', graph: tangled() });
    expect(changesets[0]!.replace!.graph).toMatchObject({ direction: 'down', lines: 'curved' });
    const answer = await call('add_tab', {
      documentId: 'd',
      name: 'Stack',
      graph: tangled(),
      tidy: true,
    });
    const sent = changesets[1]!.replace!.graph as GraphInput;
    expect([sent.direction, sent.lines]).not.toEqual(['down', 'curved']);
    expect((answer.structuredContent.notes as string[]).some((note) => UNTANGLED.test(note))).toBe(
      true,
    );
  });

  it('a replace keeps a direction and lines the call set, unless it asks to tidy', async () => {
    const { call, changesets } = toolsHarness({ id: 't0', name: 'Stack', rev: 1, elements: [] });
    const set = tangled();
    await call('update_document', { documentId: 'd', mode: 'replace', graph: set });
    expect(changesets[0]!.replace!.graph).toMatchObject({ direction: 'down', lines: 'curved' });
    const tidied = await call('update_document', {
      documentId: 'd',
      mode: 'replace',
      graph: set,
      tidy: true,
    });
    const sent = changesets[1]!.replace!.graph as GraphInput;
    expect([sent.direction, sent.lines]).not.toEqual(['down', 'curved']);
    expect((tidied.structuredContent.notes as string[]).some((note) => UNTANGLED.test(note))).toBe(
      true,
    );
  });

  it('names the exact next call for what still crosses or doubles up', async () => {
    const { call } = toolsHarness(
      { id: 't0', name: 'Stack', rev: 1, elements: [] },
      crossingReport('set a line=curved'),
    );
    const answer = await call('update_document', { documentId: 'd', mode: 'edits', edits: 'rm x' });
    expect(answer.structuredContent.notes).toEqual([
      'Tab "Stack": 9 crossings left. Next: update_document {"documentId":"d","tabId":"t0","mode":"edits","edits":"set a line=curved"}.',
      'Tab "Stack": 1 doubled lines left. Next: update_document {"documentId":"d","tabId":"t0","mode":"edits","edits":"set q line=curved"}.',
    ]);
  });
});

describe('nextCallNotes', () => {
  const where = { documentId: 'd', tabId: 't', tabName: 'Flow', graph: true, tidied: false };

  it('offers tidy for a graph that was not tidied, and turns advice into words', () => {
    const [crossings] = nextCallNotes(
      crossingReport('move a box so a→b crosses fewer lines'),
      where,
    );
    expect(crossings).toBe(
      'Tab "Flow": 9 crossings left. Next: move a box so a→b crosses fewer lines, as update_document mode "edits" ("move <box> by=dx,dy"), or update_document mode "replace" with the same graph and "tidy": true.',
    );
    expect(
      nextCallNotes(crossingReport('layout type:shape'), { ...where, tidied: true })[0],
    ).not.toContain('tidy');
  });

  it('says nothing for a clean tab or no lint', () => {
    expect(nextCallNotes(null, where)).toEqual([]);
    expect(nextCallNotes({ ...crossingReport('x'), findings: [] }, where)).toEqual([]);
  });
});

describe('untangleStep for elements', () => {
  // Boxes placed so their arrows cross: a tidy lays them out by the server.
  const crossed = [
    { id: 'a', type: 'shape', shape: 'square', x: 0, y: 0, width: 120, height: 60, label: 'A' },
    { id: 'b', type: 'shape', shape: 'square', x: 400, y: 0, width: 120, height: 60, label: 'B' },
    { id: 'c', type: 'shape', shape: 'square', x: 0, y: 300, width: 120, height: 60, label: 'C' },
    { id: 'd', type: 'shape', shape: 'square', x: 400, y: 300, width: 120, height: 60, label: 'D' },
    { id: 'e', type: 'shape', shape: 'square', x: 200, y: 150, width: 120, height: 60, label: 'E' },
    ...[
      ['a', 'd'],
      ['b', 'c'],
      ['c', 'b'],
      ['e', 'a'],
    ].map(([from, to], i) => ({
      id: `x${i}`,
      type: 'arrow',
      from: { kind: 'pinned', elementId: from, anchor: 'e' },
      to: { kind: 'pinned', elementId: to, anchor: 'w' },
      arrowStyle: 'straight',
    })),
  ];

  it('keeps the layout as given without tidy, and never worsens it with tidy', () => {
    expect(untangleStep(null, crossed, { layout: 'preserve' }, 'Flow')).toEqual({
      layout: 'preserve',
      tidied: false,
      notes: [],
    });
    const tidied = untangleStep(null, crossed, { tidy: true, layout: 'preserve' }, 'Flow');
    expect(tidied.tidied).toBe(true);
    if (tidied.layout === 'auto')
      expect(tidied.notes[0]).toMatch(
        /^Tab "Flow": tidied, laid out by the server: \d+ .* to \d+\.$/,
      );
    else expect(tidied.notes).toEqual([]);
  });

  it('sends elements as given when they cannot be laid out here', () => {
    // Arrow ends with no anchor, which the api refuses with its own words.
    const broken = crossed.map((el) =>
      el.type === 'arrow'
        ? {
            ...el,
            from: { kind: 'pinned', elementId: 'a' },
            to: { kind: 'pinned', elementId: 'b' },
          }
        : el,
    );
    expect(untangleStep(null, broken, { tidy: true }, 'Flow')).toEqual({
      tidied: false,
      notes: [],
    });
  });
});
