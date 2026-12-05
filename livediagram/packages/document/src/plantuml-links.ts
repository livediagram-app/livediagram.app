// What the PlantUML class and component readers share (docs/specs/020-import-export/plantuml-import.md): the link
// between two names (`A <|-- B`, `[Web] ..> DB : reads`) read left to right, the edge it becomes with its decorated
// end as the arrow's end, and the graph the statements build (nodes, edges, nested frames, notes).

import type { GraphCluster, GraphEdge, GraphNode } from './graph-authoring';
import { foldedEdgeEnds, framedClusters, pointEdgesAtFrames } from './mermaid-shared';
import { ClusterNest } from './mermaid-nesting';
import { isWordChar, skipSpaces } from './plantuml-scan';

type Decoration = 'triangle-hollow' | 'diamond' | 'diamond-hollow' | 'arrow' | 'other';

export type Link = {
  left: Decoration | null;
  right: Decoration | null;
  dashed: boolean;
  thick: boolean;
  hidden: boolean;
  // An old-activity label written in brackets after the arrow, `-->[yes]`.
  label?: string;
  end: number;
};

const BODY = '-.=';
const LEFT_DECORATIONS: readonly [string, Decoration][] = [
  ['<|', 'triangle-hollow'],
  ['<', 'arrow'],
  ['^', 'triangle-hollow'],
  ['*', 'diamond'],
  ['o', 'diamond-hollow'],
  ['#', 'other'],
  ['x', 'other'],
  ['+', 'other'],
  ['}', 'other'],
  ['(', 'other'],
  [')', 'other'],
];
const RIGHT_DECORATIONS: readonly [string, Decoration][] = [
  ['|>', 'triangle-hollow'],
  ['>', 'arrow'],
  ['^', 'triangle-hollow'],
  ['*', 'diamond'],
  ['o', 'diamond-hollow'],
  ['#', 'other'],
  ['x', 'other'],
  ['+', 'other'],
  ['{', 'other'],
  ['(', 'other'],
  [')', 'other'],
];
const DIRECTIONS = ['up', 'down', 'left', 'right'];

// A letter decoration (`o`, `x`) ends at a space, a quote or the line's end, so `--> oven` keeps its name.
const endsWord = (c: string | undefined) => c === undefined || c === ' ' || c === '\t' || c === '"';

/** A link at `i` (after spaces), or null when no `-`, `.` or `=` run starts there. */
export function readLink(s: string, i: number): Link | null {
  let j = skipSpaces(s, i);
  let left: Decoration | null = null;
  for (const [mark, deco] of LEFT_DECORATIONS)
    if (s.startsWith(mark, j) && BODY.includes(s[j + mark.length] ?? '')) {
      left = deco;
      j += mark.length;
      break;
    }
  let body = 0;
  let dashed = false;
  let thick = false;
  let hidden = false;
  while (j < s.length) {
    const c = s[j]!;
    if (BODY.includes(c)) {
      body += 1;
      if (c === '.') dashed = true;
      if (c === '=') thick = true;
      j += 1;
    } else if (c === '[' && body > 0) {
      const close = s.indexOf(']', j);
      if (close === -1) break;
      const style = s.slice(j + 1, close).toLowerCase();
      if (style.includes('hidden')) hidden = true;
      if (style.includes('dashed') || style.includes('dotted')) dashed = true;
      if (style.includes('bold') || style.includes('thickness')) thick = true;
      j = close + 1;
    } else if (body > 0 && /[a-z]/i.test(c)) {
      // A direction word inside the link, `-up->`, `.left.>`: read only when a link character follows it.
      let k = j;
      while (k < s.length && /[a-z]/i.test(s[k]!)) k += 1;
      const word = s.slice(j, k).toLowerCase();
      if (!BODY.includes(s[k] ?? '') && s[k] !== '[') break;
      if (!DIRECTIONS.some((d) => d.startsWith(word))) break;
      j = k;
    } else break;
  }
  if (body === 0) return null;
  let right: Decoration | null = null;
  for (const [mark, deco] of RIGHT_DECORATIONS)
    if (s.startsWith(mark, j) && (/[a-z]/i.test(mark) ? endsWord(s[j + 1]) : true)) {
      right = deco;
      j += mark.length;
      break;
    }
  let label: string | undefined;
  if (s[j] === '[') {
    const close = s.indexOf(']', j);
    if (close !== -1) {
      label = s.slice(j + 1, close).trim();
      j = close + 1;
    }
  }
  return {
    left,
    right,
    dashed,
    thick: thick && !dashed,
    hidden,
    ...(label ? { label } : {}),
    end: j,
  };
}

const STRONG = new Set<Decoration>(['triangle-hollow', 'diamond', 'diamond-hollow']);
const headOf = (d: Decoration | null): Pick<GraphEdge, 'head'> =>
  d === 'triangle-hollow' || d === 'diamond' || d === 'diamond-hollow' ? { head: d } : {};

/** The edge a link between `a` and `b` becomes: its decorated end the arrow's end, its style kept. */
export function edgeOf(a: string, b: string, link: Link, label?: string): GraphEdge {
  const { left, right } = link;
  const leftHead = left !== null && left !== 'other';
  const rightHead = right !== null && right !== 'other';
  // The stronger end is the arrow's: a UML triangle or diamond over a plain head.
  const turned =
    leftHead && (!rightHead || (STRONG.has(left) && (right === null || !STRONG.has(right))));
  const [from, to] = turned ? [b, a] : [a, b];
  const head = turned ? left : right;
  const both = leftHead && rightHead && left === 'arrow' && right === 'arrow';
  return {
    from,
    to,
    ...(label ? { label } : {}),
    ...(link.dashed ? { line: 'dashed' as const } : link.thick ? { line: 'thick' as const } : {}),
    ...(both
      ? { ends: 'both' as const }
      : !leftHead && !rightHead
        ? { ends: 'none' as const }
        : {}),
    ...(both ? {} : headOf(head)),
  };
}

/** A label read past a link: the text after `:`, a `>` or `<` reading hint at either end dropped. */
export function linkLabel(text: string): string {
  let t = text.trim();
  if (t.endsWith('>') || t.endsWith('<')) t = t.slice(0, -1).trim();
  if (t.startsWith('>') || t.startsWith('<')) t = t.slice(1).trim();
  return t;
}

/** The graph a class or component diagram builds: nodes by id, edges, nested frames and notes. */
export class PlantUmlGraph {
  readonly nodes = new Map<string, GraphNode>();
  readonly edges: GraphEdge[] = [];
  readonly clusters: GraphCluster[] = [];
  readonly nest = new ClusterNest(this.clusters);
  // Ids only met as a link's end, never declared: a frame of that id takes them over.
  private readonly implicit = new Set<string>();
  private readonly claimed = new Set<string>();

  /** The node of `id`, made (as `make` says) when new; joins the open frame the first time a frame meets it. */
  node(id: string, make: () => Omit<GraphNode, 'id'>, declared: boolean): GraphNode {
    let n = this.nodes.get(id);
    if (!n) {
      n = { id, ...make() };
      this.nodes.set(id, n);
      if (!declared) this.implicit.add(id);
    }
    if (declared) this.implicit.delete(id);
    const frame = this.nest.current;
    if (frame && !this.claimed.has(id)) {
      this.claimed.add(id);
      frame.members.push(id);
    }
    return n;
  }

  /** Adds `text` to a node's note, under what it holds. */
  note(id: string, text: string): void {
    const n = this.nodes.get(id);
    if (!n || !text) return;
    n.note = n.note ? `${n.note}\n${text}` : text;
  }

  /** The nodes, edges and frames, a link to a frame's id pinned to the frame. */
  finish(): { nodes: GraphNode[]; edges: GraphEdge[]; clusters: GraphCluster[]; folded: number } {
    const nodes = this.nodes as Map<string, { label?: string }>;
    pointEdgesAtFrames(
      this.edges,
      foldedEdgeEnds(this.nest.foldedInto, this.implicit, nodes, this.clusters),
    );
    const clusters = this.nest.nested(framedClusters(this.clusters, this.implicit, nodes));
    // A frame whose id a declared node also holds takes a fresh id, so neither is lost.
    const taken = new Set([...this.nodes.keys()]);
    const renamed = new Map<string, string>();
    for (const c of clusters) {
      if (!taken.has(c.id)) continue;
      let id = `${c.id}_group`;
      for (let n = 2; taken.has(id); n += 1) id = `${c.id}_group${n}`;
      taken.add(id);
      renamed.set(c.id, id);
    }
    const framed = renamed.size
      ? clusters.map((c) => ({
          ...c,
          id: renamed.get(c.id) ?? c.id,
          members: c.members.map((m) => (this.nest.isChild(m, c.id) ? (renamed.get(m) ?? m) : m)),
        }))
      : clusters;
    return {
      nodes: [...this.nodes.values()],
      edges: this.edges,
      clusters: framed,
      folded: this.nest.folded,
    };
  }
}

/** Whether `c` can start a bare name. */
export const startsName = (c: string | undefined) =>
  c !== undefined && (c === '"' || isWordChar(c));
