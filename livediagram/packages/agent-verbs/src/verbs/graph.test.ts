import { describe, expect, it } from 'vitest';
import { graphLint, graphLintVerb, graphOfSource } from './graph';

const arch = JSON.stringify({
  nodes: [
    { id: 'web', label: 'Web' },
    { id: 'api', label: 'API' },
    { id: 'db', label: 'DB' },
  ],
  edges: [
    { from: 'web', to: 'api' },
    { from: 'api', to: 'db' },
  ],
  direction: 'right',
});

describe('graphOfSource', () => {
  it('reads graph JSON, a replace holding one, and Mermaid', () => {
    expect(graphOfSource(arch, 'a.json').nodes).toHaveLength(3);
    expect(
      graphOfSource(JSON.stringify({ replace: { graph: JSON.parse(arch) as unknown } }), 'r.json')
        .edges,
    ).toHaveLength(2);
    expect(graphOfSource('flowchart LR\n  a --> b', 'f.mmd').nodes.map((n) => n.id)).toEqual([
      'a',
      'b',
    ]);
  });

  it('reads PlantUML, telling its skipped lines, and puts them at the head of the lint', () => {
    const said: string[] = [];
    const text = '@startuml\n[Web] --> [Api]\n== x ==\n@enduml';
    expect(graphOfSource(text, 'c.puml', (l) => said.push(l)).nodes).toHaveLength(2);
    expect(said).toEqual([expect.stringContaining('“== x ==”')]);
    expect(graphOfSource(text, 'c.puml').edges).toHaveLength(1);
    expect(graphLint(text, 'c.puml', undefined, () => {}).text).toMatch(/^Note: Lines livediagram/);
    expect(() => graphOfSource('@startuml\n@enduml', 'e.puml')).toThrow('e.puml: The PlantUML');
  });

  it('refuses edit operations, a malformed graph and unsupported Mermaid, naming the file', () => {
    expect(() => graphOfSource('rm n1', 'ops.txt')).toThrow('ops.txt holds no graph or Mermaid');
    expect(() => graphOfSource('{"name":"x"}', 'x.json')).toThrow(
      'x.json holds no graph or Mermaid',
    );
    expect(() => graphOfSource('{"nodes":[{"id":"a"}]}', 'g.json')).toThrow(
      'g.json: graph.edges: expected',
    );
    expect(() => graphOfSource('sequenceDiagram\nA->>B: hi', 's.mmd')).toThrow(
      's.mmd holds no graph or Mermaid',
    );
    expect(() => graphOfSource('graph TD', 'e.mmd')).toThrow(
      'e.mmd: No nodes found in the flowchart.',
    );
  });
});

describe('graphLint', () => {
  it('lints the laid-out graph, counting its errors, its own lines kept out of the output', () => {
    const logs: string[] = [];
    const out = graphLint(arch, 'a.json', undefined, (line) => void logs.push(line));
    expect(out.text).toMatch(/^0 crossings · 0 behind · 0 overlaps · \d+×\d+ → /);
    expect(out.errors).toBe(0);
    expect(logs[0]).toMatch(/^\[lint\] run \{/);
    expect(graphLintVerb.exitCode!(out)).toBe(0);
    expect(graphLintVerb.exitCode!({ ...out, errors: 2 })).toBe(1);
    expect(graphLintVerb.text!(out)).toEqual([out.text]);
  });

  it('heads the lint with a note when the graph is drawn the other way than asked', () => {
    // Seven services that cross at least three times as many lines drawn down as across (graph-turn.ts).
    const turning = JSON.stringify({
      direction: 'down',
      nodes: Array.from({ length: 7 }, (_, i) => ({ id: `n${i}`, label: `Service ${i}` })),
      edges: '0>1 1>2 2>1 6>3 2>4 5>6 5>3 3>1 2>6 1>6 3>5 6>2'.split(' ').map((pair) => {
        const [from, to] = pair.split('>');
        return { from: `n${from}`, to: `n${to}` };
      }),
    });
    const [note, summary] = graphLint(turning, 't.json', undefined, () => {}).text.split('\n');
    expect(note).toMatch(
      /^Note: drawn right, not down as asked: down crossed \d+ lines, right crosses \d+\.$/,
    );
    expect(summary).toMatch(/^\d+ crossings? · /);
  });

  it('heads the lint with a note when the graph is too dense to read at its opening zoom', () => {
    const dense = JSON.stringify({
      nodes: Array.from({ length: 24 }, (_, i) => ({ id: `n${i}`, label: `Service ${i}` })),
      edges: Array.from({ length: 24 }, (_, i) => ({ from: `n${i}`, to: `n${(i * 3 + 1) % 24}` })),
    });
    const [note, summary] = graphLint(dense, 't.json', undefined, () => {}).text.split('\n');
    expect(note).toMatch(
      /^Note: opens at \d+% with 24 boxes\. .*an overview tab of its main parts/,
    );
    expect(summary).toMatch(/^\d+ crossings? · /);
  });

  it('compares layout variants, and refuses a dimension it does not know', () => {
    const out = graphLint(arch, 'a.json', 'direction', () => {});
    expect(out.text.split('\n')[0]).toMatch(/^variant/);
    expect(
      out.text
        .split('\n')
        .slice(1)
        .map((line) => line.split(/\s+/)[0]),
    ).toEqual(['down', 'right']);
    expect(() => graphLint(arch, 'a.json', 'colour', () => {})).toThrow(
      'unknown dimension "colour"',
    );
  });
});
