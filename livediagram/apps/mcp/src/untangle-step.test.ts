import { describe, expect, it, vi } from 'vitest';
import type { LintReport } from '@livediagram/api-schema';
import type { GraphInput } from '@livediagram/document';

vi.mock('./image-result', () => ({
  imageResult: (data: unknown) => ({ content: [], structuredContent: data }),
}));

import { toolsHarness } from './tools-harness';
import { nextCallNotes, untangleStep } from './untangle-step';

// Crossings fixed, or the next call named (docs/specs/015-api/mcp-server.md §4.3).

// An AWS-like system whose default layout crosses well past the limit.
const n = (id: string, extra: Record<string, unknown> = {}) => ({ id, label: id, ...extra });
const aws = (): GraphInput => ({
  nodes: [
    n('users'),
    n('cdn'),
    n('alb'),
    n('app1', { group: 'vpc' }),
    n('app2', { group: 'vpc' }),
    n('worker', { group: 'vpc' }),
    n('rds', { shape: 'cylinder', group: 'data' }),
    n('redis', { shape: 'cylinder', group: 'data' }),
    n('s3', { shape: 'cylinder' }),
    n('sqs'),
  ],
  edges: [
    ['users', 'cdn'],
    ['cdn', 'alb'],
    ['alb', 'app1'],
    ['alb', 'app2'],
    ['app1', 'rds'],
    ['app2', 'rds'],
    ['app1', 'redis'],
    ['app2', 'redis'],
    ['app1', 'sqs'],
    ['sqs', 'worker'],
    ['worker', 'rds'],
    ['worker', 's3'],
    ['app2', 's3'],
  ].map(([from, to]) => ({ from: from!, to: to! })),
  groups: [
    { id: 'vpc', label: 'VPC' },
    { id: 'data', label: 'Data' },
  ],
});

const UNTANGLED =
  /^Tab "Stack": untangled, laid out (down|right) with (angled|straight|curved) lines: \d+ crossings to \d+\.$/;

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

describe('create_document untangles', () => {
  it('lays a tangled graph out again and says how far the crossings fell', async () => {
    const { call, posted } = toolsHarness();
    const answer = await call('create_document', {
      name: 'Shop',
      tabs: [{ name: 'Stack', graph: aws() }],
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
        { name: 'Stack', graph: { nodes: [n('a'), n('b')], edges: [{ from: 'a', to: 'b' }] } },
      ],
    });
    expect(answer.structuredContent.notes).toBeUndefined();
  });
});

describe('add_tab and update_document untangle the graph they send', () => {
  it('add_tab sends the untangled direction and lines', async () => {
    const { call, changesets } = toolsHarness();
    const answer = await call('add_tab', { documentId: 'd', name: 'Stack', graph: aws() });
    const sent = changesets[0]!.replace!.graph as GraphInput;
    expect(sent.direction).toMatch(/^(down|right)$/);
    expect(sent.lines).toMatch(/^(angled|straight|curved)$/);
    expect((answer.structuredContent.notes as string[]).some((note) => UNTANGLED.test(note))).toBe(
      true,
    );
  });

  it('a replace keeps a direction and lines the call set, unless it asks to tidy', async () => {
    const { call, changesets } = toolsHarness({ id: 't0', name: 'Stack', rev: 1, elements: [] });
    const set = { ...aws(), direction: 'down', lines: 'angled' };
    await call('update_document', { documentId: 'd', mode: 'replace', graph: set });
    expect(changesets[0]!.replace!.graph).toMatchObject({ direction: 'down', lines: 'angled' });
    const tidied = await call('update_document', {
      documentId: 'd',
      mode: 'replace',
      graph: set,
      tidy: true,
    });
    const sent = changesets[1]!.replace!.graph as GraphInput;
    expect([sent.direction, sent.lines]).not.toEqual(['down', 'angled']);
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
