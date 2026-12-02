import { describe, expect, it } from 'vitest';
import { graphFromMermaid, resolveGraphInput } from './graph-input';

// docs/specs/020-import-export/mermaid.md "Subgraphs → frames": a subgraph nested past three deep is folded, and said.

describe('graph input notes', () => {
  const az = (id: string) => `      subgraph ${id}[AZ ${id}]
        subgraph ${id}s[Subnet ${id}]
          ${id}1[ECS ${id}]
        end
      end`;
  const nested = `flowchart TD
  subgraph vpc[VPC]
    subgraph region[Region]
${az('a')}
${az('b')}
    end
  end
  a1 --> b1`;

  it('says how many subgraphs nested past three deep it folded into their outer group', () => {
    const g = graphFromMermaid(nested);
    expect(g.ok && g.notes).toEqual([
      '2 subgraphs nested deeper than 3 folded into their outer group',
    ]);
    expect(resolveGraphInput({ mermaid: nested }).notes).toHaveLength(1);
    const one = graphFromMermaid(nested.replace(az('b'), '      b1[ECS b]'));
    expect(one.ok && one.notes).toEqual([
      '1 subgraph nested deeper than 3 folded into its outer group',
    ]);
  });

  it('says nothing of subgraphs nested within three', () => {
    const three = `flowchart TD
  subgraph vpc[VPC]
${az('a')}
  end`;
    expect(graphFromMermaid(three).ok && graphFromMermaid(three)).not.toHaveProperty('notes');
  });

  it('says nothing when nothing was folded', () => {
    expect(resolveGraphInput({ mermaid: 'flowchart TD\n  a --> b' }).notes).toBeUndefined();
    expect(resolveGraphInput({ graph: { nodes: [{ id: 'a' }], edges: [] } }).notes).toBeUndefined();
  });

  // docs/specs/015-api/mcp-server.md §4.7 "What a graph leaves out".
  const node = (id: string, label = id) => ({ id, label });
  const LONG =
    'This is a really long label that goes on well past the two hundred character limit, because it says ' +
    'everything twice. This is a really long label that goes on well past the two hundred character limit.';
  const MID = 'A label past forty characters, kept whole and never cut to a heading';

  it('says which edges it left out and which labels over the cap were shortened', () => {
    const { graph, notes } = resolveGraphInput({
      graph: {
        nodes: [node('a', LONG), node('b'), { id: 'c', label: 'C', group: 'made' }],
        groups: [{ id: 'g', members: ['b'] }],
        edges: [
          { from: 'a', to: 'b', label: LONG },
          { from: 'a', to: 'ghost', label: LONG },
          { from: 'nowhere', to: 'b' },
          { from: 'a', to: 'g' },
          { from: 'a', to: 'made' },
          { from: 'b', to: 'c', label: 'short' },
          { from: 'c', to: 'b', label: MID },
        ],
      },
    });
    expect(graph).toBeDefined();
    expect(notes).toHaveLength(3);
    expect(notes![0]).toBe('2 edges left out, naming no node or group: a → ghost, nowhere → b');
    expect(notes![1]).toMatch(
      /^1 node label over 200 characters shortened, the full text kept in the node's note: a reads "/,
    );
    expect(notes![2]).toMatch(/^1 edge label over 200 characters shortened: a → b reads "/);
    // A label under the cap is said nowhere: it was kept whole.
    expect(notes!.join(' ')).not.toContain('c → b');
  });

  it('counts the rest past five names, and says nothing of a graph drawn whole', () => {
    const edges = Array.from({ length: 7 }, (_, i) => ({ from: 'a', to: `x${i}` }));
    expect(resolveGraphInput({ graph: { nodes: [node('a')], edges } }).notes).toEqual([
      '7 edges left out, naming no node or group: a → x0, a → x1, a → x2, a → x3, a → x4 and 2 more',
    ]);
    const whole = resolveGraphInput({
      graph: { nodes: [node('a'), { id: 'b' }], edges: [{ from: 'a', to: 'b' }] },
    });
    expect(whole.notes).toBeUndefined();
  });

  it('leaves a sequence message and an event-storming note whole', () => {
    for (const style of ['sequence', 'storm'] as const)
      expect(
        resolveGraphInput({
          graph: {
            style,
            nodes: [node('a', LONG), node('b')],
            edges: [{ from: 'a', to: 'b', label: LONG }],
          },
        }).notes,
      ).toBeUndefined();
  });

  it('says the same of a graph given as Mermaid', () => {
    const { notes } = resolveGraphInput({ mermaid: `flowchart TD\n  a[${LONG}] --> b[B]` });
    expect(notes?.[0]).toMatch(/^1 node label over 200 characters shortened/);
    expect(
      resolveGraphInput({ mermaid: `flowchart TD\n  a[${MID}] --> b[B]` }).notes,
    ).toBeUndefined();
  });

  // docs/specs/015-api/mcp-server.md §4.7 "A Mermaid type that is not read".
  it.each([
    ['pie title Share\n  "A" : 1', 'pie-chart'],
    ['mindmap\n  root((x))', 'style "mindmap"'],
    ['gantt\n  title x', '"gantt" template'],
    ['classDiagram\n  class A', 'shape "entity"'],
    ['---\ntitle: Plan\n---\n%% a comment\ntimeline\n  2024 : x', 'timeline-rail'],
    ['xychart-beta\n  x-axis [a]', 'bar-chart'],
    ['sankey-beta\n a,b,1', 'sankeyFlows'],
    ['C4Context\n  Person(a, "A")', 'style "c4"'],
  ])('says what to give instead of %j', (mermaid, form) => {
    const { error } = resolveGraphInput({ mermaid });
    expect(error).toMatch(/^Could not read the Mermaid: Only Mermaid flowcharts/);
    expect(error).toContain(form);
  });

  it('adds nothing for a type with no closer form, or for text that is none', () => {
    expect(resolveGraphInput({ mermaid: 'gitGraph\n  commit' }).error).toMatch(/diagram types\.$/);
    expect(resolveGraphInput({ mermaid: '' }).error).toBeDefined();
  });
});
