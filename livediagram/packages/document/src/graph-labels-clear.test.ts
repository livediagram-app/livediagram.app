import { describe, expect, it } from 'vitest';
import { arrowRoutePoints } from '@liveworkspace/element-model/arrow-label-layout';
import { labelRoom } from '@liveworkspace/element-model/auto-layout-tidy-flow';
import { graphFromMermaid, layoutGraph, type GraphInput } from './graph-input';
import { labelBoxSize } from './graph-authoring';
import { loopSelfEdges } from './graph-self-loops';
import { parseSequenceDiagram } from './mermaid-sequence';
import { layoutSequence } from './sequence-layout';
import { isBoxed, type ArrowElement, type BoxedElement, type Element } from './index';

// docs/specs/015-api/mcp-server.md §4.7 "Labels are kept whole", "Self-edges", "An actor's name sits under its
// figure", and mermaid.md's sequence rows: labels clear of shapes and notes, and never cut.

const box = (els: Element[], id: string) => els.find((e) => e.id === id) as BoxedElement;
const arrows = (els: Element[]) => els.filter((e): e is ArrowElement => e.type === 'arrow');
const between = (els: Element[], from: string, to: string) =>
  arrows(els).find(
    (a) =>
      a.from.kind === 'pinned' &&
      a.to.kind === 'pinned' &&
      a.from.elementId === from &&
      a.to.elementId === to,
  )!;

describe('a labelled side step', () => {
  // The login flowchart: "Correct" sat on the decision diamond's tip, the gap beside it no wider than a sibling gap.
  const login: GraphInput = {
    nodes: [
      { id: 'form', label: 'Enter credentials' },
      { id: 'check', label: 'Credentials valid?', shape: 'diamond' },
      { id: 'ok', label: 'Dashboard' },
      { id: 'fail', label: 'Show error' },
    ],
    edges: [
      { from: 'form', to: 'check' },
      { from: 'check', to: 'ok', label: 'Correct' },
      { from: 'check', to: 'fail', label: 'Incorrect' },
      { from: 'fail', to: 'form', label: 'Retry' },
    ],
    direction: 'down',
  };

  it('stands as far from its decision as its label needs', () => {
    const els = layoutGraph(login);
    const [check, ok] = [box(els, 'check'), box(els, 'ok')];
    // Level with the decision, beside it.
    expect(Math.abs(check.y + check.height / 2 - (ok.y + ok.height / 2))).toBeLessThan(1);
    const gap = ok.x - (check.x + check.width);
    expect(gap).toBeGreaterThanOrEqual(labelRoom('Correct').w - 1);
  });
});

describe('a self-edge', () => {
  // The ER diagram: CATEGORIES' "parent_of" was drawn over its own columns, the loop run up through the table.
  const er = graphFromMermaid(`erDiagram
  CATEGORIES ||--o{ CATEGORIES : parent_of
  CATEGORIES ||--o{ PRODUCTS : contains
  CATEGORIES {
    int id PK
    int parent_id FK
    string name
  }`);

  it('loops round a corner outside its node, clear of it but at its ends', () => {
    if (!er.ok) throw new Error(er.error);
    const els = layoutGraph(er.graph);
    const loop = between(els, 'CATEGORIES', 'CATEGORIES');
    const table = box(els, 'CATEGORIES');
    const pts = arrowRoutePoints(loop, els);
    // Every bend outside the table: none runs through it.
    for (const p of pts.slice(1, -1))
      expect(
        p.x < table.x ||
          p.x > table.x + table.width ||
          p.y < table.y ||
          p.y > table.y + table.height,
      ).toBe(true);
    // The label sits on the loop, above the table.
    const t = loop.labelOffset?.t ?? 0.5;
    const total = pts
      .slice(1)
      .reduce((s, p, i) => s + Math.hypot(p.x - pts[i]!.x, p.y - pts[i]!.y), 0);
    let left = t * total;
    let at = pts[0]!;
    for (let i = 1; i < pts.length; i++) {
      const len = Math.hypot(pts[i]!.x - pts[i - 1]!.x, pts[i]!.y - pts[i - 1]!.y);
      if (left <= len) {
        const f = left / Math.max(len, 1e-9);
        at = {
          x: pts[i - 1]!.x + (pts[i]!.x - pts[i - 1]!.x) * f,
          y: pts[i - 1]!.y + (pts[i]!.y - pts[i - 1]!.y) * f,
        };
        break;
      }
      left -= len;
    }
    expect(
      at.y < table.y || at.x > table.x + table.width || at.x < table.x,
      `label at ${JSON.stringify(at)}`,
    ).toBe(true);
  });

  it('takes the side with room: left when a box stands close to its right', () => {
    const sq = (id: string, x: number): BoxedElement => ({
      id,
      type: 'shape',
      shape: 'square',
      x,
      y: 0,
      width: 180,
      height: 64,
    });
    const self = {
      id: 'l',
      type: 'arrow',
      from: { kind: 'pinned', elementId: 'a', anchor: 's' },
      to: { kind: 'pinned', elementId: 'a', anchor: 'n' },
      label: 'again',
    } as ArrowElement;
    const near = loopSelfEdges([sq('a', 0), sq('b', 200), self]);
    const loop = near.find((e) => e.id === 'l') as ArrowElement;
    expect(loop.from.kind === 'pinned' && loop.from.anchor).toBe('wnw');
    expect(loop.to.kind === 'pinned' && loop.to.anchor).toBe('nnw');
    const alone = loopSelfEdges([sq('a', 0), self]).find((e) => e.id === 'l') as ArrowElement;
    expect(alone.from.kind === 'pinned' && alone.from.anchor).toBe('ene');
    // Two loops on one node take two tracks.
    const two = loopSelfEdges([sq('a', 0), self, { ...self, id: 'm' }]).filter(
      (e): e is ArrowElement => e.type === 'arrow',
    );
    expect(two[0]!.curvePoints![1]!.dy).not.toBe(two[1]!.curvePoints![1]!.dy);
  });
});

describe('a sequence message label wrapped past one line', () => {
  // OAuth PKCE: a note sat on the authorise request's label, which wrapped and climbed onto it.
  it('moves its row down by its extra lines, clear of the note above', () => {
    const read = parseSequenceDiagram(`sequenceDiagram
  participant A as App
  participant S as Auth server
  Note over A: Generate code_verifier and code_challenge
  A->>S: GET /authorize with response_type=code, client_id, redirect_uri, scope, state, code_challenge and code_challenge_method=S256
  S->>A: Code`);
    if (!read.ok) throw new Error(read.error);
    const els = layoutSequence(read.diagram);
    const note = els.find((e) => e.type === 'sticky') as BoxedElement;
    const message = arrows(els).find((a) => a.label?.startsWith('GET'))!;
    const y = (message.from as { y: number }).y;
    // The label is lifted above its line by half its block and a gap; its top must clear the note's foot.
    const lines = Math.ceil(message.label!.length / 60);
    expect(lines).toBeGreaterThan(1);
    const lift = Math.abs(message.labelOffset!.offset);
    const top = y - 2 * lift;
    expect(top).toBeGreaterThan(note.y + note.height);
  });
});

describe("an actor's name", () => {
  it('sits under its figure', () => {
    const els = layoutGraph({
      nodes: [
        { id: 'u', label: 'Users', shape: 'actor' },
        { id: 'w', label: 'Web' },
      ],
      edges: [{ from: 'u', to: 'w' }],
    });
    expect(box(els, 'u')).toMatchObject({ shape: 'actor', textAlignY: 'bottom' });
  });
});

describe('labels kept whole', () => {
  const long =
    'Is the architecture or platform a dead end that cannot be extended without heroic effort from the team?';

  it('keeps a long node label and grows its box to hold it, wider past three lines', () => {
    const els = layoutGraph({
      nodes: [
        { id: 'q', label: long, shape: 'diamond' },
        { id: 'r', label: 'Rewrite' },
      ],
      edges: [{ from: 'q', to: 'r', label: 'Yes, it blocks every feature planned for this year' }],
    });
    expect(box(els, 'q')).toMatchObject({ label: long });
    expect(JSON.stringify(els)).not.toContain('…');
    const short = labelBoxSize('Dead end?', 'diamond', { textSize: 'md' });
    expect(box(els, 'q').height).toBeGreaterThan(short.height);
    const tower = labelBoxSize(long.repeat(2), 'square', { textSize: 'md' });
    expect(tower.width).toBeGreaterThan(300);
  });

  it("lets one long label keep its own size, not its siblings'", () => {
    const els = layoutGraph({
      nodes: [
        { id: 'a', label: 'Pay' },
        { id: 'b', label: long },
        { id: 'c', label: 'Ship' },
      ],
      edges: [
        { from: 'a', to: 'b' },
        { from: 'b', to: 'c' },
      ],
    });
    const [a, b, c] = ['a', 'b', 'c'].map((id) => box(els, id));
    expect(b!.height).toBeGreaterThan(a!.height);
    expect([a!.width, a!.height]).toEqual([c!.width, c!.height]);
  });

  it('reserves a rank gap as deep as a wrapped edge label', () => {
    expect(labelRoom('Yes').h).toBe(18);
    expect(labelRoom('Yes, it blocks every new feature we have planned this year').h).toBe(54);
    const els = layoutGraph({
      nodes: [
        { id: 'a', label: 'A' },
        { id: 'b', label: 'B' },
      ],
      edges: [{ from: 'a', to: 'b', label: 'Gets account data from and makes payments using it' }],
      direction: 'down',
    });
    const [a, b] = [box(els, 'a'), box(els, 'b')];
    expect(b.y - (a.y + a.height)).toBeGreaterThanOrEqual(labelRoom('x').h * 3 * 2);
    expect(els.filter(isBoxed)).toHaveLength(2);
  });
});
