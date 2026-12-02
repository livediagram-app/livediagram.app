import { describe, expect, it } from 'vitest';
import { layoutGraph } from '@livediagram/document';
import { box, lint, of, tabOf } from '../fixtures/build';
import { lintGraph } from '../index';

// docs/specs/024-agents/diagram-lint.md `label-collision`: an actor's name written over its figure.
const actor = (extra: Record<string, unknown> = {}) =>
  box('u', 0, 0, { shape: 'actor', width: 90, height: 130, label: 'Users', ...extra });

describe('label-collision: an actor name on its figure', () => {
  it('fires when the name is not set under the figure, with the fix', () => {
    const [f] = of(lint(tabOf(actor())), 'label-collision');
    expect(f).toMatchObject({ refs: ['u'], message: 'u name is written over its figure' });
    expect(f!.fix).toContain('textAlignY=bottom');
  });

  it('is quiet when the name sits under the figure, or there is none', () => {
    expect(of(lint(tabOf(actor({ textAlignY: 'bottom' }))), 'label-collision')).toEqual([]);
    expect(of(lint(tabOf(actor({ label: ' ' }))), 'label-collision')).toEqual([]);
    expect(of(lint(tabOf(box('s', 0, 0, { label: 'Users' }))), 'label-collision')).toEqual([]);
  });

  it('is quiet on a laid-out graph actor', () => {
    const els = layoutGraph({
      nodes: [
        { id: 'u', label: 'Users', shape: 'actor' },
        { id: 'w', label: 'Web' },
      ],
      edges: [{ from: 'u', to: 'w', label: 'HTTPS' }],
    });
    expect(of(lint(tabOf(...els)), 'label-collision')).toEqual([]);
  });
});

// docs/specs/015-api/mcp-server.md §4.7 `groups`: nested frames read as nesting, not as a box escaping its group.
describe('a nested graph', () => {
  it('lints with no group-escape and no label-collision', () => {
    const { report } = lintGraph({
      nodes: [
        { id: 'users', label: 'Users', shape: 'actor' },
        { id: 'alb', label: 'Load balancer', group: 'pub' },
        { id: 'app', label: 'App server', group: 'priv' },
        { id: 'db', label: 'Database', shape: 'cylinder', group: 'priv' },
      ],
      groups: [
        { id: 'vpc', label: 'VPC', members: ['az'] },
        { id: 'az', label: 'Availability zone', members: ['pub', 'priv'] },
        { id: 'pub', label: 'Public subnet' },
        { id: 'priv', label: 'Private subnet' },
      ],
      edges: [
        { from: 'users', to: 'alb', label: 'HTTPS' },
        { from: 'alb', to: 'app' },
        { from: 'app', to: 'db', label: 'SQL' },
      ],
    });
    const codes = report.findings.map((f) => f.code);
    expect(codes).not.toContain('group-escape');
    expect(codes).not.toContain('label-collision');
  });
});

// docs/specs/015-api/mcp-server.md §4.7 "Labels are kept whole": a long label grows its box, so nothing renders cut.
describe('a long label kept whole', () => {
  it('lays out with no label-overflow, on a box or a diamond', () => {
    const long =
      'Is the architecture or platform a dead end that cannot be extended without heroic effort from the whole team, every quarter?';
    const { report, elements } = lintGraph({
      nodes: [
        { id: 'q', label: long, shape: 'diamond' },
        { id: 'r', label: long },
        { id: 's', label: 'Ship' },
      ],
      edges: [
        { from: 'q', to: 'r', label: 'Yes, and it blocks every feature planned for the year' },
        { from: 'r', to: 's' },
      ],
    });
    expect(elements.find((e) => e.id === 'r')).toMatchObject({ label: long });
    expect(report.findings.filter((f) => f.code === 'label-overflow')).toEqual([]);
  });
});
