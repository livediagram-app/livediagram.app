// Nested Mermaid blocks as nested clusters (docs/specs/020-import-export/mermaid.md): a flowchart's `subgraph`, or a
// state diagram's composite `state X { … }`, opened inside another becomes a cluster listed among its parent's
// members, up to GROUP_NEST_MAX deep. A block deeper than that folds into the innermost cluster it is in, counted so
// the import says so.

import { GROUP_NEST_MAX, type GraphCluster } from './graph-authoring';

export class ClusterNest {
  private readonly stack: { cluster: GraphCluster; real: boolean }[] = [];
  private readonly byId = new Map<string, GraphCluster>();
  /** Each nested cluster's parent, as written. */
  readonly childOf = new Map<string, string>();
  /** Each folded block's id, by the cluster it folded into: an edge naming it points at that frame. */
  readonly foldedInto = new Map<string, string>();
  folded = 0;
  private readonly clusters: GraphCluster[];

  constructor(clusters: GraphCluster[]) {
    this.clusters = clusters;
  }

  /** The innermost open cluster, which a node mentioned now joins. */
  get current(): GraphCluster | null {
    return this.stack.at(-1)?.cluster ?? null;
  }

  /** Opens a block: a new cluster, or one of the same id opened before carried on (two frames under one id would
   *  collide). */
  open(id: string, label: string): void {
    const outer = this.current;
    if (this.stack.filter((s) => s.real).length >= GROUP_NEST_MAX && outer) {
      this.folded += 1;
      if (id !== outer.id) this.foldedInto.set(id, outer.id);
      this.stack.push({ cluster: outer, real: false });
      return;
    }
    let cluster = this.byId.get(id);
    if (!cluster) {
      cluster = { id, label, members: [] };
      this.clusters.push(cluster);
      this.byId.set(id, cluster);
    }
    if (outer && outer.id !== id && !this.childOf.has(id)) {
      this.childOf.set(id, outer.id);
      outer.members.push(id);
    }
    this.stack.push({ cluster, real: true });
  }

  /** How many blocks are open, folded ones included. */
  get depth(): number {
    return this.stack.length;
  }

  close(): void {
    this.stack.pop();
  }

  /** The clusters that drew (framedClusters' survivors) with their nesting kept: a child taken out of its parent's
   *  members (an edge naming it made it an implicit node there, which gave way to its frame) is listed again, and a
   *  parent that held only such children draws again; a child that drew nothing is dropped from its parent, and a
   *  parent left holding nothing goes too. Linear in the clusters and their members. */
  nested(drawn: GraphCluster[]): GraphCluster[] {
    if (this.childOf.size === 0) return drawn;
    const kept = new Set(drawn.map((c) => c.id));
    // Up from each drawn child: its parent draws, and so on to the top (each parent climbed once).
    for (const id of [...kept])
      for (let p = this.childOf.get(id); p !== undefined && !kept.has(p); p = this.childOf.get(p))
        kept.add(p);
    const children = new Map<string, string[]>();
    for (const [child, parent] of this.childOf)
      if (kept.has(child))
        (children.get(parent) ?? children.set(parent, []).get(parent)!).push(child);
    const out: GraphCluster[] = [];
    for (const c of this.clusters) {
      if (!kept.has(c.id)) continue;
      const members = c.members.filter((m) => this.childOf.get(m) !== c.id || kept.has(m));
      const listed = new Set(members);
      for (const child of children.get(c.id) ?? []) if (!listed.has(child)) members.push(child);
      if (members.length > 0) out.push({ ...c, members });
    }
    return out;
  }

  /** Whether `member` of the cluster `parent` names a cluster nested in it (rather than a node of the same id). */
  isChild(member: string, parent: string): boolean {
    return this.childOf.get(member) === parent;
  }
}
