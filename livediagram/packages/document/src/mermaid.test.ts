import { describe, it, expect } from 'vitest';
import {
  MERMAID_UNSUPPORTED_ERROR,
  parseMermaid,
  mermaidFromTab,
  startsWithMermaidHeader,
} from './mermaid';
import { graphToElements } from './graph-authoring';
import { autoLayoutElements } from '@liveworkspace/element-model/auto-layout';
import { layoutClusteredGraph } from './auto-layout-clusters';
import { isValidTab } from './validate';
import type { Element } from './index';
import { cpuBudgetMs, cpuNowMs } from '@liveworkspace/vitest-config/cpu-time';

describe('parseMermaid', () => {
  it('parses a basic top-down flowchart with shapes and edge labels', () => {
    const r = parseMermaid(`flowchart TD
  A([Start]) --> B{OK?}
  B -->|yes| C[Ship]
  B -->|no| D[(Log)]`);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.direction).toBe('TB');
    const byId = Object.fromEntries(r.graph.nodes.map((n) => [n.id, n]));
    expect(byId.A).toMatchObject({ label: 'Start', shape: 'stadium' });
    expect(byId.B).toMatchObject({ label: 'OK?', shape: 'diamond' });
    expect(byId.C).toMatchObject({ label: 'Ship', shape: 'square' });
    expect(byId.D).toMatchObject({ label: 'Log', shape: 'cylinder' });
    expect(r.graph.edges).toEqual([
      { from: 'A', to: 'B' },
      { from: 'B', to: 'C', label: 'yes' },
      { from: 'B', to: 'D', label: 'no' },
    ]);
  });

  // Mermaid takes letters in any script in a bare id; ASCII-only reading cut `node_é` to `node_` and dropped its edge.
  it('reads ids, subgraph ids, classes and click targets in any script', () => {
    const res = parseMermaid(
      [
        'flowchart LR',
        '  node_é --> b',
        '  subgraph Küche[Kitchen]',
        '    Ä[Über] --> Ö',
        '  end',
        '  Ö:::heiß --> 日本 --> नमस्ते',
        '  click Ä "https://example.com"',
      ].join('\n'),
    );
    if (!res.ok) throw new Error(res.error);
    expect(res.graph.nodes.map((n) => [n.id, n.label])).toEqual([
      ['node_é', 'node_é'],
      ['b', 'b'],
      ['Ä', 'Über'],
      ['Ö', 'Ö'],
      ['日本', '日本'],
      ['नमस्ते', 'नमस्ते'],
    ]);
    expect(res.graph.edges.map((e) => `${e.from}>${e.to}`)).toEqual([
      'node_é>b',
      'Ä>Ö',
      'Ö>日本',
      '日本>नमस्ते',
    ]);
    expect(res.graph.nodes.find((n) => n.id === 'Ä')?.link).toBe('https://example.com');
    expect(res.graph.clusters?.map((c) => [c.id, c.label, c.members])).toEqual([
      ['Küche', 'Kitchen', ['Ä', 'Ö']],
    ]);
  });

  it('reads LR direction and bare (undefined) nodes', () => {
    const r = parseMermaid('graph LR\n  A --> B --> C');
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.direction).toBe('LR');
    // Chained: two edges; bare nodes labelled by their id.
    expect(r.graph.edges).toEqual([
      { from: 'A', to: 'B' },
      { from: 'B', to: 'C' },
    ]);
    expect(r.graph.nodes.map((n) => n.label)).toEqual(['A', 'B', 'C']);
  });

  it('skips decoration lines (classDef / style / comments)', () => {
    const r = parseMermaid(`flowchart TD
  %% a comment
  A --> B
  classDef big fill:#f00
  style A stroke:#333
  linkStyle 0 stroke:#0f0
  click A callback`);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.graph.edges).toEqual([{ from: 'A', to: 'B' }]);
  });

  it('maps edge operators onto stroke / ends / head fields', () => {
    const r = parseMermaid(`flowchart TD
  A --- B
  B -.-> C
  C ==> D
  D <--> E
  E --o F
  F --x G
  G ---> H`);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.graph.edges).toEqual([
      { from: 'A', to: 'B', ends: 'none' },
      { from: 'B', to: 'C', line: 'dashed' },
      { from: 'C', to: 'D', line: 'thick' },
      { from: 'D', to: 'E', ends: 'both' },
      { from: 'E', to: 'F', head: 'circle' },
      { from: 'F', to: 'G', head: 'cross' },
      { from: 'G', to: 'H' },
    ]);
  });

  it('reads inline `-- text -->` labels in all three stroke forms', () => {
    const r = parseMermaid(`flowchart TD
  A -- yes --> B
  B -. maybe .-> C
  C == no ==> D`);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.graph.edges).toEqual([
      { from: 'A', to: 'B', label: 'yes' },
      { from: 'B', to: 'C', label: 'maybe', line: 'dashed' },
      { from: 'C', to: 'D', label: 'no', line: 'thick' },
    ]);
  });

  it('reads a hyphenated id as one node, never cut at its dash', () => {
    const r = parseMermaid(`flowchart LR
  api-gateway-->auth-service
  auth-service-.->user-db[(Users)]
  user-db --- x-ray
  x-ray -- ok --> api-gateway`);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.unread).toBeUndefined();
    expect(r.graph.nodes.map((n) => n.id)).toEqual([
      'api-gateway',
      'auth-service',
      'user-db',
      'x-ray',
    ]);
    expect(r.graph.edges).toEqual([
      { from: 'api-gateway', to: 'auth-service' },
      { from: 'auth-service', to: 'user-db', line: 'dashed' },
      { from: 'user-db', to: 'x-ray', ends: 'none' },
      { from: 'x-ray', to: 'api-gateway', label: 'ok' },
    ]);
  });

  it('reads an inline label written without spaces, as Mermaid does', () => {
    const r = parseMermaid(`flowchart LR
  A--yes-->B
  B--plain---C
  C-.maybe.->D
  D==no==>E
  E<--both-->F
  F-- left-->G
  G--right -->H
  H--I
  I--oJ`);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.graph.nodes.map((n) => n.id)).toEqual([
      'A',
      'B',
      'C',
      'D',
      'E',
      'F',
      'G',
      'H',
      'I',
      'J',
    ]);
    expect(r.graph.edges).toEqual([
      { from: 'A', to: 'B', label: 'yes' },
      { from: 'B', to: 'C', label: 'plain', ends: 'none' },
      { from: 'C', to: 'D', label: 'maybe', line: 'dashed' },
      { from: 'D', to: 'E', label: 'no', line: 'thick' },
      { from: 'E', to: 'F', label: 'both', ends: 'both' },
      { from: 'F', to: 'G', label: 'left' },
      { from: 'G', to: 'H', label: 'right' },
      { from: 'H', to: 'I', ends: 'none' },
      { from: 'I', to: 'J', head: 'circle' },
    ]);
  });

  it('reads a start marker on an inline-labelled edge as a head at its start', () => {
    const r = parseMermaid(`flowchart LR
  A <-- both --> B
  B o-. ring .-o C
  C x== cut ==x D`);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.graph.nodes.map((n) => n.id)).toEqual(['A', 'B', 'C', 'D']);
    expect(r.graph.edges).toEqual([
      { from: 'A', to: 'B', label: 'both', ends: 'both' },
      { from: 'B', to: 'C', label: 'ring', line: 'dashed', ends: 'both', head: 'circle' },
      { from: 'C', to: 'D', label: 'cut', line: 'thick', ends: 'both', head: 'cross' },
    ]);
  });

  it('fans `A & B --> C & D` into the cartesian product', () => {
    const r = parseMermaid('flowchart TD\n  A & B --> C & D');
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.graph.edges).toEqual([
      { from: 'A', to: 'C' },
      { from: 'A', to: 'D' },
      { from: 'B', to: 'C' },
      { from: 'B', to: 'D' },
    ]);
  });

  it('parses invisible ~~~ links but drops the edge (nodes survive)', () => {
    const r = parseMermaid('flowchart TD\n  A ~~~ B\n  A --> C');
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.graph.nodes.map((n) => n.id)).toEqual(['A', 'B', 'C']);
    expect(r.graph.edges).toEqual([{ from: 'A', to: 'C' }]);
  });

  it('reads the extended shape brackets', () => {
    const r = parseMermaid(`flowchart TD
  A[[Sub]] --> B>Flag]
  B --> C(((Double)))
  C --> D[/Trap\\]
  D --> E[\\PadT/]
  E --> F[/Lean/]`);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const byId = Object.fromEntries(r.graph.nodes.map((n) => [n.id, n]));
    expect(byId.A).toMatchObject({ label: 'Sub', shape: 'square' });
    expect(byId.B).toMatchObject({ label: 'Flag', shape: 'square' });
    expect(byId.C).toMatchObject({ label: 'Double', shape: 'circle' });
    expect(byId.D).toMatchObject({ label: 'Trap', shape: 'trapezoid' });
    expect(byId.E).toMatchObject({ label: 'PadT', shape: 'trapezoid' });
    expect(byId.F).toMatchObject({ label: 'Lean', shape: 'parallelogram' });
  });

  it('reads the @{ shape, label } attribute form', () => {
    const r = parseMermaid(`flowchart TD
  A@{ shape: cyl, label: "Store" } --> B@{ shape: doc }`);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const byId = Object.fromEntries(r.graph.nodes.map((n) => [n.id, n]));
    expect(byId.A).toMatchObject({ label: 'Store', shape: 'cylinder' });
    expect(byId.B).toMatchObject({ label: 'B', shape: 'document' });
  });

  it('decodes <br/> and entities in labels', () => {
    const r = parseMermaid('flowchart TD\n  A["Line 1<br/>Line 2 &quot;q&quot; &amp; more"] --> B');
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.graph.nodes[0]!.label).toBe('Line 1\nLine 2 "q" & more');
  });

  it('collects top-level subgraphs as clusters (id[title] and bare forms)', () => {
    const r = parseMermaid(`flowchart TD
  subgraph s1["Payments"]
    A --> B
  end
  subgraph backend
    C
  end
  B --> C`);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.graph.clusters).toEqual([
      { id: 's1', label: 'Payments', members: ['A', 'B'] },
      { id: 'backend', label: 'backend', members: ['C'] },
    ]);
    expect(r.graph.edges).toHaveLength(2);
  });

  // docs/specs/020-import-export/mermaid.md: nested subgraphs nest, each listed among its parent's members.
  it('nests a subgraph in its parent, listed among its members', () => {
    const r = parseMermaid(`flowchart TD
  subgraph outer
    A
    subgraph inner
      B
    end
    C
  end
  A --> B`);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.graph.clusters).toEqual([
      { id: 'outer', label: 'outer', members: ['A', 'inner', 'C'] },
      { id: 'inner', label: 'inner', members: ['B'] },
    ]);
    expect(r.folded).toBeUndefined();
  });

  it('folds a subgraph nested past three deep into the third, and says how many', () => {
    const r = parseMermaid(`flowchart TD
  subgraph a
    subgraph b
      subgraph c
        C
        subgraph d
          D
        end
      end
    end
  end
  X --> d`);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.graph.clusters).toEqual([
      { id: 'a', label: 'a', members: ['b'] },
      { id: 'b', label: 'b', members: ['c'] },
      { id: 'c', label: 'c', members: ['C', 'D'] },
    ]);
    expect(r.folded).toBe(1);
    // An edge to the folded subgraph points at the frame it folded into.
    expect(r.graph.edges).toEqual([{ from: 'X', to: 'c' }]);
  });

  it("points an edge at a nested subgraph's own frame, which stays listed in its parent", () => {
    const r = parseMermaid(`flowchart TD
  subgraph outer
    A
    subgraph inner
      B
    end
  end
  X --> inner
  inner --> Y`);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.graph.nodes.map((n) => n.id).sort()).toEqual(['A', 'B', 'X', 'Y']);
    expect(r.graph.edges).toEqual([
      { from: 'X', to: 'inner' },
      { from: 'inner', to: 'Y' },
    ]);
    expect(r.graph.clusters).toEqual([
      { id: 'outer', label: 'outer', members: ['A', 'inner'] },
      { id: 'inner', label: 'inner', members: ['B'] },
    ]);
  });

  it("renames a parent frame that shares a node's id, keeping its child listed", () => {
    const r = parseMermaid(`flowchart TD
  subgraph outer
    subgraph inner [Inner]
      B
    end
  end
  outer[A real node] --> inner`);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.graph.edges).toEqual([{ from: 'outer', to: 'inner' }]);
    expect(r.graph.nodes.map((n) => n.id).sort()).toEqual(['B', 'outer']);
    expect(r.graph.clusters).toEqual([
      { id: 'outer_subgraph', label: 'outer', members: ['inner'] },
      { id: 'inner', label: 'Inner', members: ['B'] },
    ]);
  });

  it('keeps a node written out under a folded subgraph id', () => {
    const r = parseMermaid(`flowchart TD
  subgraph outer
    subgraph inner
      B
    end
  end
  inner[Inner node] --> B`);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.graph.nodes.find((n) => n.id === 'inner')?.label).toBe('Inner node');
    expect(r.graph.edges).toEqual([{ from: 'inner', to: 'B' }]);
  });

  it('keeps the box for a folded subgraph when the outer one holds nothing else', () => {
    const r = parseMermaid(`flowchart TD
  subgraph outer
    subgraph inner
    end
  end
  X --> inner`);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.graph.edges).toEqual([{ from: 'X', to: 'inner' }]);
    expect(r.graph.nodes.map((n) => n.id).sort()).toEqual(['X', 'inner']);
  });

  // Mermaid's rule: the first subgraph to mention a node holds it, wherever the node was first written.
  it('puts a node in the first subgraph that mentions it, though it was written above', () => {
    const r = parseMermaid(`flowchart LR
  A --> C[Brew]
  subgraph Kitchen
    C --> E((Serve))
  end
  subgraph Counter
    E --> F
  end
  F --> A`);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.graph.clusters).toEqual([
      { id: 'Kitchen', label: 'Kitchen', members: ['C', 'E'] },
      { id: 'Counter', label: 'Counter', members: ['F'] },
    ]);
    // Its definition above still names it.
    expect(r.graph.nodes.find((n) => n.id === 'C')!.label).toBe('Brew');
  });

  it('lets an edge reference a subgraph id without minting a node for it', () => {
    const r = parseMermaid(`flowchart TD
  subgraph s1["Group"]
    A
  end
  B --> s1`);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.graph.nodes.map((n) => n.id)).toEqual(['A', 'B']);
    expect(r.graph.edges).toEqual([{ from: 'B', to: 's1' }]);
    expect(r.graph.clusters).toEqual([{ id: 's1', label: 'Group', members: ['A'] }]);
  });

  // An empty subgraph makes no frame, so its node stays and the edge keeps a target (as mermaid-state does).
  it('keeps an edge to an EMPTY subgraph (its node survives, no frame)', () => {
    const r = parseMermaid(`flowchart TD
  subgraph s1["Group"]
  end
  B --> s1`);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.graph.nodes.map((n) => n.id).sort()).toEqual(['B', 's1']);
    expect(r.graph.edges).toEqual([{ from: 'B', to: 's1' }]);
    expect(r.graph.clusters).toBeUndefined();
  });

  it('imports click href lines as node URL links (callback form skipped)', () => {
    const r = parseMermaid(`flowchart TD
  A[Docs] --> B[App]
  click A "https://example.com/docs"
  click B href "https://example.com/app" "tooltip"
  click B someJsCallback`);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const byId = Object.fromEntries(r.graph.nodes.map((n) => [n.id, n]));
    expect(byId.A!.link).toBe('https://example.com/docs');
    expect(byId.B!.link).toBe('https://example.com/app');
  });

  it('keeps only a web or mail address as an element link', () => {
    const r = parseMermaid(`flowchart TD
  A --> B --> C
  click A "javascript:alert(1)"
  click B " JavaScript:alert(1)"
  click C "mailto:team@example.com"`);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const links = graphToElements(r.graph).map((e) => e.link);
    expect(links.slice(0, 3)).toEqual([
      undefined,
      undefined,
      { kind: 'url', url: 'mailto:team@example.com' },
    ]);
  });

  it('tolerates a bare header and trailing semicolons', () => {
    const r = parseMermaid('flowchart\n  A --> B;');
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.direction).toBe('TB');
    expect(r.graph.edges).toEqual([{ from: 'A', to: 'B' }]);
  });

  it('rejects non-flowchart diagram types', () => {
    const r = parseMermaid('sequenceDiagram\n  Alice->>Bob: hi');
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.error).toMatch(/flowchart/i);
  });

  it('names the supported types for every other Mermaid diagram type, never importing its header as boxes', () => {
    for (const text of [
      'block-beta\n  columns 3\n  a b c\n  a --> b',
      'gitGraph\n  commit\n  branch develop',
      'C4Context\n  Person(a, "A")\n  Rel(a, b, "Uses")',
      'architecture-beta\n  service db(database)[DB]\n  db:L -- R:server',
      'requirementDiagram\n  a - satisfies -> b',
      'xychart-beta\n  bar [1, 2]',
      'sankey-beta\n  A,B,10',
      'packet-beta\n  0-15: "Port"',
      'kanban\n  todo\n    a --> b',
      'radar-beta\n  axis a, b',
      'treemap-beta\n  "A": 1',
      'zenuml\n  A->B: hi',
    ]) {
      const r = parseMermaid(text);
      expect(r.ok, text.split('\n')[0]).toBe(false);
      if (!r.ok) expect(r.error).toBe(MERMAID_UNSUPPORTED_ERROR);
    }
  });

  it('still reads a headerless edge list whose node is named like a diagram type', () => {
    const r = parseMermaid('block --> packet\npacket --> kanban');
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.graph.nodes.map((n) => n.id)).toEqual(['block', 'packet', 'kanban']);
  });

  it('reads capitalised keywords as node ids, as Mermaid does', () => {
    const r = parseMermaid(
      [
        'flowchart LR',
        '  Journey --> Checkout',
        '  Class --> Student',
        '  Style --> Theme',
        '  subgraph S',
        '    Pie --> End',
        '  end',
        '  End --> Timeline',
      ].join('\n'),
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.graph.edges.map((e) => `${e.from}>${e.to}`)).toEqual([
      'Journey>Checkout',
      'Class>Student',
      'Style>Theme',
      'Pie>End',
      'End>Timeline',
    ]);
    // `End` inside the subgraph is a member, not its close.
    expect(r.graph.clusters?.[0]?.members).toEqual(['Pie', 'End']);
  });

  it('errors on empty / non-graph input', () => {
    expect(parseMermaid('').ok).toBe(false);
    expect(parseMermaid('just some prose').ok).toBe(false);
  });

  it('parses into a valid, laid-out tab via graphToElements', () => {
    const r = parseMermaid('flowchart TD\n A[One] --> B[Two] --> C[Three]');
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const els = autoLayoutElements(graphToElements(r.graph), { direction: r.direction });
    expect(isValidTab({ id: 't', name: 'T', elements: els })).toBe(true);
  });
});

// docs/specs/020-import-export/mermaid.md "Subgraphs → frames": every node and every frame arrives under an id of
// its own.
describe('parseMermaid subgraph ids', () => {
  const ids = (text: string) => {
    const r = parseMermaid(text);
    if (!r.ok) throw new Error(r.error);
    return r.graph;
  };

  it('carries a subgraph opened again by its id on as the same frame', () => {
    const g = ids('flowchart TD\n  subgraph g [Team]\n    x\n  end\n  subgraph g\n    y\n  end');
    expect(g.clusters).toEqual([{ id: 'g', label: 'Team', members: ['x', 'y'] }]);
  });

  it('gives a frame a fresh id when a node is written out with its id', () => {
    const g = ids('flowchart TD\n  subgraph a\n    b\n  end\n  a[Real node] --> b');
    expect(g.nodes.map((n) => n.id).sort()).toEqual(['a', 'b']);
    expect(g.clusters).toEqual([{ id: 'a_subgraph', label: 'a', members: ['b'] }]);
    expect(g.edges).toEqual([{ from: 'a', to: 'b' }]);
    const els = layoutClusteredGraph(g);
    expect(new Set(els.map((e) => e.id)).size).toBe(els.length);
    expect(isValidTab({ id: 't', name: 'T', elements: els })).toBe(true);
  });
});

// docs/specs/020-import-export/mermaid.md: a real-world paste imports its graph and skips the decoration.
describe('parseMermaid real-world forms', () => {
  const edgesOf = (text: string) => {
    const r = parseMermaid(text);
    if (!r.ok) throw new Error(r.error);
    return r.graph.edges.map((e) => `${e.from}>${e.to}${e.label ? `[${e.label}]` : ''}`);
  };

  it('reads statements separated by semicolons, as Mermaid does', () => {
    expect(edgesOf('graph TD; A-->B; B-->C;')).toEqual(['A>B', 'B>C']);
    expect(startsWithMermaidHeader('graph LR; a-->b')).toBe(true);
  });

  it('keeps a semicolon inside a label as label text', () => {
    expect(edgesOf('graph TD\n A["x; y"] -->|a;b| B[c;d]')).toEqual(['A>B[a;b]']);
  });

  it('skips a node class written on the node, keeping the edge after it', () => {
    expect(edgesOf('flowchart TD\n a:::hot --> b')).toEqual(['a>b']);
    expect(edgesOf('flowchart TD\n a[Label]:::hot --> b:::cold & c')).toEqual(['a>b', 'a>c']);
  });

  it('keeps the edge when the class sits against its operator', () => {
    // The class name's `[\w-]+` ate the edge's dashes: `a:::hot-->b` imported `a` alone.
    expect(edgesOf('flowchart TD\n a:::hot-->b')).toEqual(['a>b']);
    expect(edgesOf('flowchart TD\n a[x]:::my-class-.->b')).toEqual(['a>b']);
    expect(edgesOf('flowchart TD\n a:::hot==>b:::cold---c')).toEqual(['a>b', 'b>c']);
  });

  it("reads past an edge's id and skips the line that styles it", () => {
    const r = parseMermaid('flowchart TD\n A e1@--> B\n A e2@==>|go| C\n e1@{ animate: true }');
    if (!r.ok) throw new Error(r.error);
    expect(r.graph.nodes.map((n) => n.id)).toEqual(['A', 'B', 'C']);
    expect(r.graph.edges.map((e) => `${e.from}>${e.to}${e.label ?? ''}`)).toEqual(['A>B', 'A>Cgo']);
  });

  it('skips the accessibility lines rather than drawing them as boxes', () => {
    const r = parseMermaid(
      'flowchart TD\n accTitle: Checkout\n accDescr: How an order is paid\n accDescr {\n  Two\n  lines\n }\n A --> B',
    );
    if (!r.ok) throw new Error(r.error);
    expect(r.graph.nodes.map((n) => n.id)).toEqual(['A', 'B']);
    const oneLine = parseMermaid('flowchart TD\n accDescr { all on one line }\n A --> B');
    expect(oneLine.ok && oneLine.graph.nodes.map((n) => n.id)).toEqual(['A', 'B']);
  });

  it("decodes Mermaid's named entity codes, as its docs write a quote", () => {
    const r = parseMermaid(
      'flowchart TD\n A["#quot;Hi#quot; #lt;b#gt; #amp; #hearts; #nosuch;"] --> B',
    );
    expect(r.ok && r.graph.nodes[0]!.label).toBe('"Hi" <b> & \u2665 #nosuch;');
  });

  it("reads a markdown string's words without its backticks and emphasis", () => {
    const r = parseMermaid('flowchart TD\n A["`**Bold** and _soft_ text`"] --> B');
    expect(r.ok && r.graph.nodes.find((n) => n.id === 'A')!.label).toBe('Bold and soft text');
  });
});

describe('parseMermaid %% comments', () => {
  it('keeps a %% inside a quoted label and still drops a trailing comment', () => {
    const r = parseMermaid('flowchart TD\n  A["50%% done"] --> B %% the tail\n  %% a whole line');
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.graph.nodes.map((n) => n.label)).toEqual(['50%% done', 'B']);
    expect(r.graph.edges).toHaveLength(1);
  });

  it('decodes Mermaid numeric entity codes and leaves an out-of-range one as written', () => {
    const r = parseMermaid('flowchart TD\n  A["#37; and #9999999;"]');
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.graph.nodes[0]!.label).toBe('% and #9999999;');
  });

  it('scans a long line of quotes and percents in linear time', () => {
    const line = `A["${'"%%'.repeat(50_000)}"]`;
    const t0 = cpuNowMs();
    parseMermaid(`flowchart TD\n  ${line}`);
    expect(cpuNowMs() - t0).toBeLessThan(cpuBudgetMs(1000));
  });
});

describe('mermaidFromTab', () => {
  it('serialises shapes + labelled arrows to flowchart text', () => {
    const els = graphToElements(
      {
        nodes: [
          { id: 'a', label: 'Start', shape: 'stadium' },
          { id: 'b', label: 'Choose', shape: 'diamond' },
        ],
        edges: [{ from: 'a', to: 'b', label: 'go' }],
      },
      () => 'edge-1',
    );
    const out = mermaidFromTab({ elements: els });
    expect(out).toContain('flowchart TD');
    expect(out).toMatch(/n1\(\["Start"\]\)/);
    expect(out).toMatch(/n2\{"Choose"\}/);
    expect(out).toMatch(/n1 -->\|go\| n2/);
  });

  it('spells edge operators from the arrow stroke / ends / head fields', () => {
    const els = graphToElements(
      {
        nodes: ['a', 'b', 'c', 'd', 'e'].map((id) => ({ id, label: id.toUpperCase() })),
        edges: [
          { from: 'a', to: 'b', line: 'dashed' },
          { from: 'b', to: 'c', line: 'thick' },
          { from: 'c', to: 'd', ends: 'none' },
          { from: 'd', to: 'e', ends: 'both' },
          { from: 'a', to: 'e', head: 'circle' },
        ],
      },
      (() => {
        let i = 0;
        return () => `edge-${++i}`;
      })(),
    );
    const out = mermaidFromTab({ elements: els });
    expect(out).toContain('n1 -.-> n2');
    expect(out).toContain('n2 ==> n3');
    expect(out).toContain('n3 --- n4');
    expect(out).toContain('n4 <--> n5');
    expect(out).toContain('n1 --o n5');
  });

  it('exports a head-at-from arrow with its endpoints swapped', () => {
    const els = graphToElements({
      nodes: [
        { id: 'a', label: 'A' },
        { id: 'b', label: 'B' },
      ],
      edges: [{ from: 'a', to: 'b', ends: 'from' }],
    });
    expect(mermaidFromTab({ elements: els })).toContain('n2 --> n1');
  });

  it('exports frames as subgraph blocks around the nodes they contain', () => {
    const els: Element[] = [
      {
        id: 'f',
        type: 'shape',
        shape: 'frame',
        x: 0,
        y: 0,
        width: 400,
        height: 300,
        label: 'Group',
      },
      {
        id: 'in',
        type: 'shape',
        shape: 'square',
        x: 100,
        y: 100,
        width: 120,
        height: 120,
        label: 'In',
      },
      {
        id: 'out',
        type: 'shape',
        shape: 'square',
        x: 600,
        y: 0,
        width: 120,
        height: 120,
        label: 'Out',
      },
      {
        id: 'a1',
        type: 'arrow',
        from: { kind: 'pinned', elementId: 'in', anchor: 'e' },
        to: { kind: 'pinned', elementId: 'out', anchor: 'w' },
      },
      {
        id: 'a2',
        type: 'arrow',
        from: { kind: 'pinned', elementId: 'out', anchor: 'w' },
        to: { kind: 'pinned', elementId: 'f', anchor: 'e' },
      },
    ];
    const out = mermaidFromTab({ elements: els });
    expect(out).toContain('subgraph s1["Group"]');
    expect(out).toContain('subgraph s1["Group"]\n    n1["In"]\n  end');
    expect(out).toContain('n2["Out"]');
    expect(out).toContain('n1 --> n2');
    expect(out).toContain('n2 --> s1');
  });

  it('emits click lines for URL element links, and they round-trip', () => {
    const els = graphToElements({
      nodes: [
        { id: 'a', label: 'Docs', link: 'https://example.com/docs' },
        { id: 'b', label: 'Plain' },
      ],
      edges: [{ from: 'a', to: 'b' }],
    });
    const out = mermaidFromTab({ elements: els });
    expect(out).toContain('click n1 "https://example.com/docs"');
    expect(out).not.toContain('click n2');
    const back = parseMermaid(out);
    expect(back.ok).toBe(true);
    if (!back.ok) return;
    expect(back.graph.nodes.find((n) => n.label === 'Docs')!.link).toBe('https://example.com/docs');
  });

  it('round-trips a label containing the shape’s own closing bracket', () => {
    // The reader used to find the close bracket with a bare indexOf, so on
    // `n1["Array[0]"]` — which is valid Mermaid and exactly what we export —
    // it stopped at the `]` INSIDE the label. That gave the label `"Array[0`
    // (unbalanced, so the quotes couldn't be stripped) and left `"]` behind to
    // be discarded. Our own export didn't survive our own import.
    const out = mermaidFromTab({
      elements: graphToElements({ nodes: [{ id: 'a', label: 'Array[0]' }], edges: [] }),
    });
    expect(out).toContain('n1["Array[0]"]');
    const back = parseMermaid(out);
    expect(back.ok).toBe(true);
    if (!back.ok) return;
    expect(back.graph.nodes[0]!.label).toBe('Array[0]');
  });

  it('keeps a document and a triangle through a round trip, in the attribute form', () => {
    // Neither has a bracket, so both used to export as a square box and came back square.
    const out = mermaidFromTab({
      elements: graphToElements({
        nodes: [
          { id: 'a', label: 'Email {receipt}, sent', shape: 'document' },
          { id: 'b', label: 'Warn', shape: 'triangle' },
        ],
        edges: [{ from: 'a', to: 'b' }],
      }),
    });
    expect(out).toContain('n1@{ shape: doc, label: "Email {receipt#125;, sent" }');
    expect(out).toContain('n2@{ shape: tri, label: "Warn" }');
    const back = parseMermaid(out);
    expect(back.ok).toBe(true);
    if (!back.ok) return;
    expect(back.graph.nodes.map((n) => [n.label, n.shape])).toEqual([
      ['Email {receipt}, sent', 'document'],
      ['Warn', 'triangle'],
    ]);
    expect(back.graph.edges).toHaveLength(1);
  });

  it('keeps the shape when a bracket in the label sits inside a multi-char pair', () => {
    // The follow-on trap. A stadium is `(["…"])`, so the plain `(`/`)` pair
    // also matches its opening — and on `(["Retry (3)"])` that pair's closer
    // is the `)` inside the label, at a LOWER index than the stadium's real
    // one. The earliest-closer tie-break therefore preferred it, and a
    // stadium came back as a rounded box labelled `["Retry (3`. A quoted
    // label delimits itself, so it now outranks any positional guess.
    for (const [label, shape] of [
      ['Retry (3)', 'stadium'],
      ['circ (c)', 'circle'],
      ['hex {h}', 'hexagon'],
      ['tr [z]', 'trapezoid'],
      ['par [/x/]', 'parallelogram'],
    ] as const) {
      const out = mermaidFromTab({
        elements: graphToElements({ nodes: [{ id: 'a', label, shape }], edges: [] }),
      });
      const back = parseMermaid(out);
      expect(back.ok, `${shape} did not parse: ${out}`).toBe(true);
      if (!back.ok) return;
      expect([back.graph.nodes[0]!.label, back.graph.nodes[0]!.shape]).toEqual([label, shape]);
    }
  });

  it('still reads unquoted labels, which third-party Mermaid usually has', () => {
    // The quoted path must not become the only path: hand-written Mermaid
    // rarely quotes, and those labels can't contain a bracket anyway.
    const back = parseMermaid('flowchart TD\n  a[Start] --> b{Ok?}\n  b -->|yes| c([Done])');
    expect(back.ok).toBe(true);
    if (!back.ok) return;
    expect(back.graph.nodes.map((n) => [n.label, n.shape])).toEqual([
      ['Start', 'square'],
      ['Ok?', 'diamond'],
      ['Done', 'stadium'],
    ]);
  });

  it('escapes newlines and quotes so labels round-trip', () => {
    const els = graphToElements({
      nodes: [{ id: 'a', label: 'Line 1\nSay "hi"' }],
      edges: [],
    });
    const out = mermaidFromTab({ elements: els });
    expect(out).toContain('n1["Line 1<br/>Say &quot;hi&quot;"]');
    const back = parseMermaid(`flowchart TD\n  ${'n1["Line 1<br/>Say &quot;hi&quot;"]'}`);
    expect(back.ok).toBe(true);
    if (!back.ok) return;
    expect(back.graph.nodes[0]!.label).toBe('Line 1\nSay "hi"');
  });

  it('round-trips an edge label containing the pipe that delimits it', () => {
    const els = graphToElements({
      nodes: [
        { id: 'a', label: 'A' },
        { id: 'b', label: 'B' },
      ],
      edges: [{ from: 'a', to: 'b', label: 'yes|no' }],
    });
    const back = parseMermaid(mermaidFromTab({ elements: els }));
    expect(back.ok).toBe(true);
    if (!back.ok) return;
    expect(back.graph.nodes).toHaveLength(2);
    expect(back.graph.edges.map((e) => e.label)).toEqual(['yes|no']);
  });

  it('round-trips labels holding %% and entity-looking text, node and edge alike', () => {
    const labels = ['50%% done', 'a %%%b', '#124; and #37;', '#%%', '100%', 'Say #quot;hi#quot;'];
    const els = graphToElements({
      nodes: [...labels.map((label, i) => ({ id: `n${i}`, label })), { id: 'z', label: 'Z' }],
      edges: labels.map((label, i) => ({ from: `n${i}`, to: 'z', label })),
    });
    const out = mermaidFromTab({ elements: els });
    // Never a raw `%%`: an unquoted edge label would read it as a comment.
    expect(out).not.toContain('%%');
    const back = parseMermaid(out);
    expect(back.ok).toBe(true);
    if (!back.ok) return;
    expect(back.graph.nodes.map((n) => n.label)).toEqual([...labels, 'Z']);
    expect(back.graph.edges.map((e) => e.label)).toEqual(labels);
  });

  it("brings an arrow's empty frame back under its title, never its id", () => {
    const elements = [
      {
        id: 'f',
        type: 'shape',
        shape: 'frame',
        x: 0,
        y: 0,
        width: 300,
        height: 200,
        label: 'Backend',
      },
      {
        id: 'a',
        type: 'shape',
        shape: 'square',
        x: 500,
        y: 0,
        width: 100,
        height: 50,
        label: 'Client',
      },
      {
        id: 'e',
        type: 'arrow',
        from: { kind: 'pinned', elementId: 'a' },
        to: { kind: 'pinned', elementId: 'f' },
      },
    ] as unknown as Element[];
    const back = parseMermaid(mermaidFromTab({ elements }));
    expect(back.ok).toBe(true);
    if (!back.ok) return;
    expect(back.graph.nodes.map((n) => n.label).sort()).toEqual(['Backend', 'Client']);
    expect(back.graph.edges).toHaveLength(1);
  });

  it('round-trips labels wrapped in backticks or holding a <br> written as text', () => {
    const labels = ['`code`', '`*a*`', 'Use <br> here', 'a<BR/>b', 'x < y'];
    const els = graphToElements({
      nodes: [...labels.map((label, i) => ({ id: `n${i}`, label })), { id: 'z', label: 'Z' }],
      edges: labels.map((label, i) => ({ from: `n${i}`, to: 'z', label })),
    });
    const back = parseMermaid(mermaidFromTab({ elements: els }));
    expect(back.ok).toBe(true);
    if (!back.ok) return;
    expect(back.graph.nodes.map((n) => n.label)).toEqual([...labels, 'Z']);
    expect(back.graph.edges.map((e) => e.label)).toEqual(labels);
  });

  it('round-trips a clustered, styled flowchart through layout and back', () => {
    const src = `flowchart LR
  subgraph s1["Backend"]
    A[Api] -.-> B[(Db)]
  end
  C([Client]) ==> A
  C --- s1`;
    const parsed = parseMermaid(src);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const els = layoutClusteredGraph(parsed.graph, { direction: parsed.direction });
    const back = parseMermaid(mermaidFromTab({ elements: els }));
    expect(back.ok).toBe(true);
    if (!back.ok) return;
    expect(back.graph.clusters).toHaveLength(1);
    expect(back.graph.clusters![0]!.members).toHaveLength(2);
    const labels = Object.fromEntries(
      back.graph.nodes.map((n): [string, unknown] => [n.label ?? '', n.shape]),
    );
    expect(labels).toMatchObject({ Api: 'square', Db: 'cylinder', Client: 'stadium' });
    expect(back.graph.edges).toHaveLength(3);
    expect(back.graph.edges.find((e) => e.line === 'dashed')).toBeTruthy();
    expect(back.graph.edges.find((e) => e.line === 'thick')).toBeTruthy();
    expect(back.graph.edges.find((e) => e.ends === 'none')).toBeTruthy();
  });

  it('round-trips: serialise then parse preserves the graph shape', () => {
    const els = graphToElements({
      nodes: [
        { id: 'x', label: 'A', shape: 'square' },
        { id: 'y', label: 'B', shape: 'circle' },
        { id: 'z', label: 'C', shape: 'cylinder' },
      ],
      edges: [
        { from: 'x', to: 'y' },
        { from: 'y', to: 'z', label: 'next' },
      ],
    });
    const text = mermaidFromTab({ elements: els });
    const r = parseMermaid(text);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.graph.nodes.map((n) => [n.label, n.shape])).toEqual([
      ['A', 'square'],
      ['B', 'circle'],
      ['C', 'cylinder'],
    ]);
    expect(r.graph.edges).toHaveLength(2);
    expect(r.graph.edges[1]).toMatchObject({ label: 'next' });
  });
});

describe('mermaidFromTab frame membership', () => {
  const shape = (
    id: string,
    kind: string,
    x: number,
    y: number,
    w: number,
    h: number,
    label: string,
  ) => ({ id, type: 'shape', shape: kind, x, y, width: w, height: h, label }) as Element;

  it('puts a node in the smallest frame holding its centre, the earlier on a tie, edges inclusive', () => {
    const text = mermaidFromTab({
      elements: [
        shape('outer', 'frame', 0, 0, 1000, 1000, 'Outer'),
        shape('inner', 'frame', 0, 0, 200, 200, 'Inner'),
        shape('twin', 'frame', 0, 0, 200, 200, 'Twin'),
        shape('a', 'square', 50, 50, 20, 20, 'A'),
        shape('edge', 'square', 190, 190, 20, 20, 'On the edge'),
        shape('big', 'square', -400, -400, 1200, 1200, 'Bigger than its frame'),
        shape('out', 'square', 2000, 0, 20, 20, 'Outside'),
      ],
    });
    expect(text).toBe(
      [
        'flowchart TD',
        '  subgraph s1["Outer"]',
        '  end',
        '  subgraph s2["Inner"]',
        '    n1["A"]',
        '    n2["On the edge"]',
        '    n3["Bigger than its frame"]',
        '  end',
        '  subgraph s3["Twin"]',
        '  end',
        '  n4["Outside"]',
        '',
      ].join('\n'),
    );
  });
});

describe('mermaidFromTab fallbacks and line forms', () => {
  const node = (id: string, extra: Record<string, unknown> = {}) =>
    ({
      id,
      type: 'shape',
      shape: 'square',
      x: 0,
      y: 0,
      width: 10,
      height: 10,
      ...extra,
    }) as Element;
  const arrow = (id: string, from: string, to: string, extra: Record<string, unknown> = {}) =>
    ({
      id,
      type: 'arrow',
      from: { kind: 'pinned', elementId: from, anchor: 'e' },
      to: { kind: 'pinned', elementId: to, anchor: 'w' },
      ...extra,
    }) as Element;

  it('writes unlabelled nodes and frames blank, never as their ids, and boxes an unknown shape', () => {
    const text = mermaidFromTab({
      elements: [
        node('a', { label: '  ' }),
        node('b', { shape: 'blob', label: 'Blob' }),
        node('c', { shape: undefined, label: 'No kind' }),
        node('d'),
        node('f', { shape: 'frame', x: 500, width: 100, height: 100 }),
        // Joined, so the two blank nodes say something (an unjoined one is a key's swatch, left out).
        arrow('1', 'a', 'd'),
      ],
    });
    expect(text).toBe(
      [
        'flowchart TD',
        '  subgraph s1[" "]',
        '  end',
        '  n1[" "]',
        '  n2["Blob"]',
        '  n3["No kind"]',
        '  n4[" "]',
        '  n1 --> n4',
        '',
      ].join('\n'),
    );
  });

  it('keeps every connection: stickies are nodes, and a text or table an arrow pins is one for its sake', () => {
    const sticky = {
      id: 's',
      type: 'sticky',
      x: 0,
      y: 0,
      width: 160,
      height: 160,
      label: 'Idea',
    } as Element;
    const text = {
      id: 't',
      type: 'text',
      x: 300,
      y: 0,
      width: 80,
      height: 20,
      label: 'Caption',
    } as Element;
    const table = { id: 'tb', type: 'table', x: 600, y: 0, width: 200, height: 100 } as Element;
    const loose = {
      id: 'lt',
      type: 'text',
      x: 900,
      y: 0,
      width: 80,
      height: 20,
      label: 'Title',
    } as Element;
    const out = mermaidFromTab({
      elements: [
        sticky,
        text,
        table,
        loose,
        node('a', { label: 'A' }),
        arrow('1', 's', 'a'),
        arrow('2', 't', 'tb'),
      ],
    });
    expect(out.split('\n').slice(1, -1)).toEqual([
      '  n1["Idea"]',
      '  n2["Caption"]',
      '  n3[" "]',
      '  n4["A"]',
      '  n1 --> n4',
      '  n2 --> n3',
    ]);
  });

  it('exports a board of stickies as nodes its own import reads', () => {
    const out = mermaidFromTab({
      elements: [{ id: 's', type: 'sticky', x: 0, y: 0, width: 160, height: 160, label: 'Event' }],
    });
    const back = parseMermaid(out);
    expect(back.ok && back.graph.nodes.map((n) => n.label)).toEqual(['Event']);
  });

  it('reads a blank label back as none, so an unlabelled dot round-trips as a dot', () => {
    const out = mermaidFromTab({
      elements: [
        node('f', { shape: 'frame', x: -10, y: -10, width: 100, height: 100 }),
        node('a', { label: 'Start' }),
        node('dot', { shape: 'circle', x: 500 }),
        arrow('1', 'a', 'dot'),
      ],
    });
    const back = parseMermaid(out);
    expect(back.ok).toBe(true);
    if (!back.ok) return;
    expect(back.graph.nodes.map((n) => [n.label, n.shape])).toEqual([
      ['Start', 'square'],
      ['', 'circle'],
    ]);
    expect(back.graph.clusters?.map((c) => c.label)).toEqual(['']);
  });

  // Work Tracker 444: a template key's swatches came out as a row of blank nodes.
  it('leaves a key out: its blank, unjoined swatches and the Key card that held only them', () => {
    const text = mermaidFromTab({
      elements: [
        node('a', { label: 'Start' }),
        node('b', { label: 'Done', x: 0, y: 200 }),
        arrow('1', 'a', 'b'),
        node('key', { shape: 'frame', label: 'Key', x: 400, y: 0, width: 250, height: 200 }),
        node('swatch-1', { x: 420, y: 40, width: 56, height: 24 }),
        node('swatch-2', { shape: 'diamond', x: 420, y: 90, width: 56, height: 30 }),
        {
          id: 'caption',
          type: 'text',
          x: 490,
          y: 40,
          width: 120,
          height: 28,
          label: 'Step',
        },
        // A swimlane key: its title is text, its swatches loose on the canvas.
        node('loose-swatch', { x: 0, y: 500, width: 40, height: 20 }),
      ],
    });
    expect(text).toBe(
      ['flowchart TD', '  n1["Start"]', '  n2["Done"]', '  n1 --> n2', ''].join('\n'),
    );
  });

  it('keeps a frame that holds a real node beside a swatch, and a frame an arrow is pinned to', () => {
    const text = mermaidFromTab({
      elements: [
        node('group', { shape: 'frame', label: 'Group', x: 0, y: 0, width: 400, height: 200 }),
        node('a', { label: 'A', x: 20, y: 20, width: 80, height: 40 }),
        node('swatch', { x: 200, y: 20, width: 40, height: 20 }),
        node('pinned', { shape: 'frame', label: 'Pinned', x: 600, y: 0, width: 200, height: 200 }),
        node('swatch-2', { x: 620, y: 20, width: 40, height: 20 }),
        arrow('1', 'a', 'pinned'),
      ],
    });
    expect(text.split('\n').slice(1, -1)).toEqual([
      '  subgraph s1["Group"]',
      '    n1["A"]',
      '  end',
      '  subgraph s2["Pinned"]',
      '  end',
      '  n1 --> s2',
    ]);
  });

  it('spells undirected dashed and thick lines, circle heads, and skips free ends', () => {
    const text = mermaidFromTab({
      elements: [
        node('a', { label: 'A' }),
        node('b', { label: 'B' }),
        arrow('dashed', 'a', 'b', { arrowEnds: 'none', strokeStyle: 'dashed' }),
        arrow('thick', 'a', 'b', { arrowEnds: 'none', strokeWidth: 99 }),
        arrow('circles', 'a', 'b', { arrowEnds: 'both', arrowheadShape: 'circle' }),
        {
          id: 'free',
          type: 'arrow',
          from: { kind: 'free', x: 0, y: 0 },
          to: { kind: 'pinned', elementId: 'b', anchor: 'w' },
        },
        arrow('to-nowhere', 'a', 'gone'),
        arrow('free-head', 'a', 'b', { to: { kind: 'free', x: 9, y: 9 } }),
      ],
    });
    expect(text.split('\n').slice(3, -1)).toEqual(['  n1 -.- n2', '  n1 === n2', '  n1 o--o n2']);
  });
});

describe('startsWithMermaidHeader', () => {
  it('reads the first meaningful line as a header the importer accepts', () => {
    expect(startsWithMermaidHeader('%% comment\n\nflowchart LR\n  a --> b')).toBe(true);
    expect(startsWithMermaidHeader('graph TD\na-->b')).toBe(true);
    expect(startsWithMermaidHeader('stateDiagram-v2\n[*] --> A')).toBe(true);
    expect(startsWithMermaidHeader('erDiagram\nA ||--o{ B : has')).toBe(true);
  });

  it('is false for edit operations, an unsupported dialect and nothing at all', () => {
    expect(startsWithMermaidHeader('add square id=web label=Web\nconnect web -> api')).toBe(false);
    expect(startsWithMermaidHeader('sequenceDiagram\nA->>B: hi')).toBe(false);
    expect(startsWithMermaidHeader('\n  \n')).toBe(false);
  });
});
