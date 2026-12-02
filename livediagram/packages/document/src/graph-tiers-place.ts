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
  return (rows) => {
    const lr = axis === 'LR';
    const crossLen = (b: BoxedElement) => (lr ? b.height : b.width);
    const mainLen = (b: BoxedElement) => (lr ? b.width : b.height);
    // The room between two neighbours in a row: wider where a frame's border runs between them.
    const frameCross = lr ? FRAME_TOP + FRAME_PAD : 2 * FRAME_PAD;
    const gapBetween = (a: string, b: string) => {
      const [ga, gb] = [groupOf.get(a), groupOf.get(b)];
      if (ga === gb) return SIBLING_GAP;
      return (
        SIBLING_GAP +
        (ga !== undefined ? frameCross / 2 : 0) +
        (gb !== undefined ? frameCross / 2 : 0)
      );
    };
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
    for (const r of order) {
      packRow(r, (id) => {
        const own = owners.get(id);
        if (roles.get(id) === 'store' && own?.length) {
          const placed = own.filter((o) => centre.has(o));
          if (placed.length) return placed.reduce((s, o) => s + centre.get(o)!, 0) / placed.length;
        }
        return meanOf(id, (o) => done.has(o));
      });
      r.ids.forEach((id) => done.add(id));
    }

    // Rows along the flow: each as deep as its deepest box, a frame's heading and border given room.
    const framed = (r: Row) => r.ids.some((id) => groupOf.has(id));
    const leadIn = lr ? FRAME_PAD : FRAME_TOP;
    const leadOut = FRAME_PAD;
    let along = 0;
    const mainAt = new Map<string, number>();
    rows.forEach((r, i) => {
      if (i > 0)
        along += LAYER_GAP + (framed(rows[i - 1]!) ? leadOut : 0) + (framed(r) ? leadIn : 0);
      const depth = Math.max(...r.ids.map((id) => mainLen(boxes.get(id)!)));
      for (const id of r.ids) mainAt.set(id, along + (depth - mainLen(boxes.get(id)!)) / 2);
      along += depth;
    });
    const lo = Math.min(...[...centre].map(([id, c]) => c - crossLen(boxes.get(id)!) / 2));
    const placed = new Map<string, BoxedElement>();
    for (const [id, b] of boxes) {
      const c = centre.get(id)! - crossLen(b) / 2 - lo;
      placed.set(id, lr ? { ...b, x: mainAt.get(id)!, y: c } : { ...b, x: c, y: mainAt.get(id)! });
    }

    // 4. Frames round each group's members, in the clustered layout's look (auto-layout-clusters.ts).
    const frames: BoxedElement[] = clusters.flatMap((c) => {
      const ms = [...placed.values()].filter((b) => groupOf.get(b.id) === c.id);
      if (ms.length === 0) return [];
      const x0 = Math.min(...ms.map((b) => b.x));
      const y0 = Math.min(...ms.map((b) => b.y));
      const x1 = Math.max(...ms.map((b) => b.x + b.width));
      const y1 = Math.max(...ms.map((b) => b.y + b.height));
      return [
        {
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
        },
      ];
    });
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
