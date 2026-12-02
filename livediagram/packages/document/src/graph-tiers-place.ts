// Where each tier row's nodes stand (docs/specs/015-api/mcp-server.md §4.7 "Systems sit in tiers"): the widest row
// packed tight, every other row drawn toward the lines it shares with the rows placed before it, each store beneath
// its owner, a group's members kept close and framed. Linear in the graph.

import {
  reanchorArrow,
  LAYER_GAP,
  SIBLING_GAP,
  type Pt,
} from '@liveworkspace/element-model/auto-layout-shared';
import { bowReciprocalEdges } from '@liveworkspace/element-model/arrow-reciprocal';
import { FRAME_PAD, FRAME_TOP } from './auto-layout-clusters';
import type { GraphCluster, GraphLook } from './graph-authoring';
import type { TierRole } from './graph-tiers-roles';
import type { Row } from './graph-tiers-order';
import { isBoxed, type ArrowElement, type BoxedElement, type Element } from './index';

// How much wider than tight a gap between two members of one group may open to bring each nearer its lines.
const GROUP_SPREAD = 120;
// The gap between two framed rows' frames, room for a few lines to run along.
const FRAMED_ROW_GAP = 56;
// The room between the rows and a side column beside them.
const SIDE_GAP = 120;

export type PlaceContext = {
  axis: 'TB' | 'LR';
  look?: GraphLook;
  groupOf: ReadonlyMap<string, string>;
  roles: ReadonlyMap<string, TierRole>;
  owners: ReadonlyMap<string, string[]>;
  neighbours: ReadonlyMap<string, string[]>;
  clusters: readonly GraphCluster[];
};

/** A function placing rows of the laid-out boxes (sizes from the template look) and their arrows. */
export function placer(
  laid: readonly Element[],
  { axis, look, groupOf, roles, owners, neighbours, clusters }: PlaceContext,
): (rows: readonly Row[]) => Element[] {
  const boxes = new Map(laid.filter(isBoxed).map((b) => [b.id, b] as const));
  const nodeOrder = laid.filter(isBoxed).map((b) => b.id);
  const lines = laid.filter((el): el is ArrowElement => el.type === 'arrow');
  return (all) => {
    // The rows stacked along the flow; a side row stands as a column beside them (placed last, below).
    const rows = all.filter((r) => !r.side);
    const sides = all.filter((r) => r.side);
    const lr = axis === 'LR';
    const crossLen = (b: BoxedElement) => (lr ? b.height : b.width);
    const mainLen = (b: BoxedElement) => (lr ? b.width : b.height);
    // The room between two neighbours in a row: wider where a frame's border runs between them.
    const frameCross = lr ? FRAME_TOP + FRAME_PAD : 2 * FRAME_PAD;
    // A node's groups, outermost first, and how many frame borders run between two neighbours.
    const pathOf = (id: string) => groupOf.get(id)?.split('/') ?? [];
    const borders = (a: string, b: string) => {
      const [pa, pb] = [pathOf(a), pathOf(b)];
      let shared = 0;
      while (shared < pa.length && shared < pb.length && pa[shared] === pb[shared]) shared++;
      return pa.length - shared + (pb.length - shared);
    };
    const gapBetween = (a: string, b: string) => SIBLING_GAP + (borders(a, b) * frameCross) / 2;
    const centre = new Map<string, number>();
    const packRow = (row: Row, want: (id: string) => number | undefined) => {
      const ids = row.ids;
      const wished = ids.map((id) => want(id));
      const pos: number[] = [];
      // Left to right: each at its wish, or just clear of the one before.
      ids.forEach((id, i) => {
        const clear = i
          ? pos[i - 1]! +
            crossLen(boxes.get(ids[i - 1]!)!) / 2 +
            gapBetween(ids[i - 1]!, id) +
            crossLen(boxes.get(id)!) / 2
          : -Infinity;
        // A group's members stay close: none further from the one before than GROUP_SPREAD past clear.
        const together =
          i > 0 && groupOf.get(id) !== undefined && groupOf.get(id) === groupOf.get(ids[i - 1]!);
        const wish = wished[i] ?? (i ? clear : 0);
        pos.push(Math.max(clear, together ? Math.min(wish, clear + GROUP_SPREAD) : wish));
      });
      // Then the whole row back by its mean overshoot, so a crowded row stays centred on what it serves.
      let over = 0;
      let counted = 0;
      wished.forEach((w, i) => {
        if (w === undefined) return;
        over += pos[i]! - w;
        counted++;
      });
      const shift = counted ? over / counted : 0;
      ids.forEach((id, i) => centre.set(id, pos[i]! - shift));
    };
    const meanOf = (id: string, placed: (o: string) => boolean) => {
      const near = neighbours.get(id)!.filter(placed);
      return near.length ? near.reduce((s, o) => s + centre.get(o)!, 0) / near.length : undefined;
    };
    // The widest row first, packed tight from zero: the others are drawn toward it.
    const widest = rows.reduce((b, r) =>
      rowWidth(r, boxes, crossLen, gapBetween) > rowWidth(b, boxes, crossLen, gapBetween) ? r : b,
    );
    packRow(widest, () => undefined);
    const done = new Set(widest.ids);
    const order = [
      ...rows.slice(rows.indexOf(widest) + 1),
      ...rows.slice(0, rows.indexOf(widest)).reverse(),
    ];
    const placeRow = (r: Row) => {
      const want = (id: string) => {
        const own = owners.get(id);
        if (roles.get(id) === 'store' && own?.length) {
          const placed = own.filter((o) => centre.has(o));
          if (placed.length) return placed.reduce((s, o) => s + centre.get(o)!, 0) / placed.length;
        }
        return meanOf(id, (o) => done.has(o));
      };
      // A row of stores follows its owners as they now stand, so each lands beneath its own (a group's stay together).
      const stores = r.ids.every((id) => roles.get(id) === 'store');
      const wishes = new Map(r.ids.map((id) => [id, want(id)]));
      const groupWish = (id: string) => {
        const g = groupOf.get(id);
        const ms = g === undefined ? [id] : r.ids.filter((m) => groupOf.get(m) === g);
        const ws = ms.map((m) => wishes.get(m)).filter((w): w is number => w !== undefined);
        return ws.length ? ws.reduce((a, b) => a + b, 0) / ws.length : Infinity;
      };
      const row = stores
        ? {
            ids: r.ids
              .map((id, i) => ({ id, i }))
              .sort(
                (p, q) =>
                  groupWish(p.id) - groupWish(q.id) ||
                  (wishes.get(p.id) ?? Infinity) - (wishes.get(q.id) ?? Infinity) ||
                  p.i - q.i,
              )
              .map((x) => x.id),
          }
        : r;
      packRow(row, (id) => wishes.get(id));
      r.ids.forEach((id) => done.add(id));
    };
    // A row of stores packed before its owners (above the widest row) is packed again beneath them as they stand.
    const early = new Set<Row>();
    for (const r of order) {
      if (
        r.ids.some((id) =>
          (owners.get(id) ?? []).some((o) => roles.get(id) === 'store' && !done.has(o)),
        )
      )
        early.add(r);
      placeRow(r);
    }
    for (const r of early) if (r.ids.every((id) => roles.get(id) === 'store')) placeRow(r);

    // Rows along the flow: each as deep as its deepest box, a frame's heading and border given room.
    // How deep a row's groups nest: each level a frame's heading above and border below to give room for.
    const framed = (r: Row) => Math.max(0, ...r.ids.map((id) => pathOf(id).length));
    const leadIn = lr ? FRAME_PAD : FRAME_TOP;
    const leadOut = FRAME_PAD;
    let along = 0;
    const mainAt = new Map<string, number>();
    rows.forEach((r, i) => {
      // Between two framed rows the frames' own borders already part them: the gap between frames is narrower.
      // Two rows of one group (a wide services group in two rows) share its frame: no border runs between them.
      if (i > 0) {
        const prev = rows[i - 1]!;
        const common = sharedDepth([...prev.ids, ...r.ids].map(pathOf));
        const [out, into] = [framed(prev) - common, framed(r) - common];
        const gap = out && into ? FRAMED_ROW_GAP : LAYER_GAP;
        along += gap + out * leadOut + into * leadIn;
      }
      const depth = Math.max(...r.ids.map((id) => mainLen(boxes.get(id)!)));
      for (const id of r.ids) mainAt.set(id, along + (depth - mainLen(boxes.get(id)!)) / 2);
      along += depth;
    });
    // Each side row a column beside the rows, its nodes level with what they join (packed like a row, along the flow).
    for (const r of sides) {
      const right = Math.max(...[...centre].map(([id, c]) => c + crossLen(boxes.get(id)!) / 2));
      const width = Math.max(...r.ids.map((id) => crossLen(boxes.get(id)!)));
      const at = right + SIDE_GAP + framed(r) * frameCross + width / 2;
      const wish = new Map(
        r.ids.map((id) => {
          const near = neighbours.get(id)!.filter((o) => mainAt.has(o));
          const w = near.length
            ? near.reduce((s, o) => s + mainAt.get(o)! + mainLen(boxes.get(o)!) / 2, 0) /
              near.length
            : undefined;
          return [id, w] as const;
        }),
      );
      const ids = [...r.ids].sort((p, q) => (wish.get(p) ?? Infinity) - (wish.get(q) ?? Infinity));
      let end = -Infinity;
      let over = 0;
      let counted = 0;
      const mid = new Map<string, number>();
      ids.forEach((id, i) => {
        const len = mainLen(boxes.get(id)!);
        const clear = i ? end + gapBetween(ids[i - 1]!, id) + len / 2 : -Infinity;
        const w = wish.get(id);
        const m = Math.max(clear, w ?? (i ? clear : 0));
        if (w !== undefined) {
          over += m - w;
          counted++;
        }
        mid.set(id, m);
        end = m + len / 2;
      });
      const shift = counted ? over / counted : 0;
      for (const id of ids) {
        centre.set(id, at);
        mainAt.set(id, Math.max(0, mid.get(id)! - shift) - mainLen(boxes.get(id)!) / 2);
      }
    }
    const lo = Math.min(...[...centre].map(([id, c]) => c - crossLen(boxes.get(id)!) / 2));
    const placed = new Map<string, BoxedElement>();
    for (const [id, b] of boxes) {
      const c = centre.get(id)! - crossLen(b) / 2 - lo;
      placed.set(id, lr ? { ...b, x: mainAt.get(id)!, y: c } : { ...b, x: c, y: mainAt.get(id)! });
    }

    // 4. Frames round each group's members, in the clustered layout's look (auto-layout-clusters.ts).
    const frames = framesRound(placed, groupOf, clusters, look);
    const centres = new Map<string, Pt>(
      [...placed.values()].map((b) => [b.id, { x: b.x + b.width / 2, y: b.y + b.height / 2 }]),
    );
    const arrows = lines.map((a) => reanchorArrow(a, centres, axis));
    return bowReciprocalEdges([...frames, ...nodeOrder.map((id) => placed.get(id)!), ...arrows]);
  };
}

function rowWidth(
  r: Row,
  boxes: ReadonlyMap<string, BoxedElement>,
  crossLen: (b: BoxedElement) => number,
  gap: (a: string, b: string) => number,
): number {
  return r.ids.reduce(
    (s, id, i) => s + crossLen(boxes.get(id)!) + (i ? gap(r.ids[i - 1]!, id) : 0),
    0,
  );
}

// How many groups, outermost first, every one of `paths` shares.
export function sharedDepth(paths: readonly (readonly string[])[]): number {
  const first = paths[0] ?? [];
  let n = 0;
  while (n < first.length && paths.every((p) => p[n] === first[n])) n++;
  return n;
}

/**
 * Frames round each group's placed members (`placed` by id), deepest first so each closes round its nested groups'
 * frames too; returned outermost first, so a nested frame draws over the frame it sits in.
 */
export function framesRound(
  placed: ReadonlyMap<string, BoxedElement>,
  groupOf: ReadonlyMap<string, string>,
  clusters: readonly GraphCluster[],
  look: GraphLook | undefined,
): BoxedElement[] {
  const pathOf = (id: string) => groupOf.get(id)?.split('/') ?? [];
  // Deepest first, so each group's frame closes round its nested groups' frames as well as its own members.
  const depthOf = new Map<string, number>();
  for (const g of groupOf.values()) g.split('/').forEach((c, i) => depthOf.set(c, i));
  const framed_ = new Map<string, BoxedElement>();
  return (
    [...clusters]
      .filter((c) => depthOf.has(c.id))
      .sort((p, q) => depthOf.get(q.id)! - depthOf.get(p.id)!)
      .map((c) => {
        const ms = [...placed.values()].filter((b) => pathOf(b.id).at(-1) === c.id);
        const inner = [...framed_.values()].filter((f) => {
          const d = depthOf.get(f.id)!;
          return (
            d === depthOf.get(c.id)! + 1 &&
            [...groupOf.values()].some((g) => {
              const path = g.split('/');
              return path[d - 1] === c.id && path[d] === f.id;
            })
          );
        });
        const all = [...ms, ...inner];
        const x0 = Math.min(...all.map((b) => b.x));
        const y0 = Math.min(...all.map((b) => b.y));
        const x1 = Math.max(...all.map((b) => b.x + b.width));
        const y1 = Math.max(...all.map((b) => b.y + b.height));
        const frame: BoxedElement = {
          id: c.id,
          type: 'shape' as const,
          shape: 'frame' as const,
          x: x0 - FRAME_PAD,
          y: y0 - FRAME_TOP,
          width: x1 - x0 + 2 * FRAME_PAD,
          height: y1 - y0 + FRAME_TOP + FRAME_PAD,
          label: c.label ?? c.id,
          textAlignY: 'top' as const,
          textAlignX: 'left' as const,
          textSize: look?.textSize ?? ('sm' as const),
          textBold: true,
          padding: 'lg' as const,
        };
        framed_.set(c.id, frame);
        return frame;
      })
      // Outermost first, so a nested frame draws over the frame it sits in.
      .reverse()
  );
}
