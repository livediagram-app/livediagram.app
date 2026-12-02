// A group's tier in rows of its own (docs/specs/015-api/mcp-server.md §4.7 "Systems sit in tiers"): where a top-level
// group's members play different parts (a VPC's load balancer, its services and their databases), the group stands in
// its row as one block, its members inside it in rows by their own tier, each store directly under its owner. The
// rows outside place the block as one box (graph-tiers-place.ts); its members then take their places inside it.
// Linear in the graph.

import {
  reanchorArrow,
  LAYER_GAP,
  SIBLING_GAP,
  type Pt,
} from '@liveworkspace/element-model/auto-layout-shared';
import { bowReciprocalEdges } from '@liveworkspace/element-model/arrow-reciprocal';
import { unionRects } from '@liveworkspace/model-core/geometry-primitives';
import { FRAME_PAD, FRAME_TOP } from './auto-layout-clusters';
import type { Row } from './graph-tiers-order';
import { framesRound, placer, sharedDepth, type PlaceContext } from './graph-tiers-place';
import { isBoxed, type ArrowElement, type BoxedElement, type Element } from './index';

// The room between two rows inside a block whose members share their frames.
const BLOCK_ROW_GAP = 60;
// The gap between two framed rows inside a block (as between framed rows outside).
const BLOCK_FRAMED_GAP = 56;

type Block = {
  id: string;
  members: string[];
  // Each member's top-left corner inside the block, along and across the flow.
  at: Map<string, { main: number; cross: number }>;
  main: number;
  cross: number;
};

/**
 * A placer (graph-tiers-place.ts) that stands each top-level group whose members' own row keys (`ownKey`) differ as a
 * block of rows. Groups whose members all share one key are placed as `placer` places them.
 */
export function blockPlacer(
  laid: readonly Element[],
  ctx: PlaceContext,
  ownKey: ReadonlyMap<string, string>,
  keyOrder: readonly string[],
): (rows: readonly Row[]) => Element[] {
  const { axis, groupOf, roles, owners, neighbours, clusters, look } = ctx;
  const lr = axis === 'LR';
  const boxes = new Map(laid.filter(isBoxed).map((b) => [b.id, b] as const));
  const lines = laid.filter((el): el is ArrowElement => el.type === 'arrow');
  const crossLen = (b: BoxedElement) => (lr ? b.height : b.width);
  const mainLen = (b: BoxedElement) => (lr ? b.width : b.height);
  const pathOf = (id: string) => groupOf.get(id)?.split('/') ?? [];
  const topOf = (id: string) => pathOf(id)[0];
  const frameCross = lr ? FRAME_TOP + FRAME_PAD : 2 * FRAME_PAD;
  const leadIn = lr ? FRAME_PAD : FRAME_TOP;

  // The groups that stand as blocks, and each block laid out inside.
  const tops = new Set([...groupOf.values()].map((g) => g.split('/')[0]!));
  const blocks = new Map<string, Block>();
  for (const top of tops) {
    const members = laid
      .filter(isBoxed)
      .map((b) => b.id)
      .filter((id) => topOf(id) === top);
    const keys = new Set(members.map((m) => ownKey.get(m)));
    if (members.length < 3 || keys.size < 2) continue;
    blocks.set(top, layBlock(`block:${top}`, members));
  }
  if (blocks.size === 0) return placer(laid, ctx);

  function layBlock(id: string, members: string[]): Block {
    const subRows = keyOrder
      .map((k) => members.filter((m) => ownKey.get(m) === k))
      .filter((r) => r.length > 0);
    const borders = (a: string, b: string) => {
      const [pa, pb] = [pathOf(a), pathOf(b)];
      const shared = sharedDepth([pa, pb]);
      return pa.length - shared + (pb.length - shared);
    };
    const gap = (a: string, b: string) => SIBLING_GAP + (borders(a, b) * frameCross) / 2;
    // Across: each row packed in order; a row of stores under its owners, as near as the row allows.
    const centre = new Map<string, number>();
    for (const r of subRows) {
      let end = -Infinity;
      r.forEach((m, i) => {
        const len = crossLen(boxes.get(m)!);
        const clear = i ? end + gap(r[i - 1]!, m) + len / 2 : -Infinity;
        const own = (owners.get(m) ?? []).filter((o) => centre.has(o));
        const wish = own.length
          ? own.reduce((s, o) => s + centre.get(o)!, 0) / own.length
          : i
            ? clear
            : len / 2;
        const c = Math.max(clear, wish);
        centre.set(m, c);
        end = c + len / 2;
      });
    }
    // Along: each row as deep as its deepest box, framed rows parted by their frames' heading and border.
    const at = new Map<string, { main: number; cross: number }>();
    let along = 0;
    subRows.forEach((r, i) => {
      if (i > 0) {
        const prev = subRows[i - 1]!;
        const common = sharedDepth([...prev, ...r].map(pathOf));
        const depth = (ids: string[]) => Math.max(...ids.map((m) => pathOf(m).length));
        const [out, into] = [depth(prev) - common, depth(r) - common];
        along +=
          (out && into ? BLOCK_FRAMED_GAP : out || into ? LAYER_GAP : BLOCK_ROW_GAP) +
          out * FRAME_PAD +
          into * leadIn;
      }
      const deepest = Math.max(...r.map((m) => mainLen(boxes.get(m)!)));
      for (const m of r)
        at.set(m, {
          main: along + (deepest - mainLen(boxes.get(m)!)) / 2,
          cross: centre.get(m)! - crossLen(boxes.get(m)!) / 2,
        });
      along += deepest;
    });
    // The block reaches round its nested groups' frames, so the rows outside leave them room.
    const local = new Map(
      members.map((m) => {
        const p = at.get(m)!;
        const b = boxes.get(m)!;
        return [
          m,
          { ...b, ...(lr ? { x: p.main, y: p.cross } : { x: p.cross, y: p.main }) },
        ] as const;
      }),
    );
    const nested = new Map(
      members
        .filter((m) => pathOf(m).length > 1)
        .map((m) => [m, pathOf(m).slice(1).join('/')] as const),
    );
    const inner = framesRound(local, nested, clusters, look);
    const all = unionRects([...local.values(), ...inner])!;
    const [main0, cross0] = lr ? [all.x, all.y] : [all.y, all.x];
    for (const [m, p] of at) at.set(m, { main: p.main - main0, cross: p.cross - cross0 });
    return {
      id,
      members,
      at,
      main: lr ? all.width : all.height,
      cross: lr ? all.height : all.width,
    };
  }

  // The rows outside see each block as one box in its group, joined to whatever its members join.
  const blockOf = new Map<string, Block>();
  for (const b of blocks.values()) for (const m of b.members) blockOf.set(m, b);
  const proxy = (id: string) => blockOf.get(id)?.id ?? id;
  const outerBoxes: Element[] = [
    ...laid.filter(isBoxed).filter((b) => !blockOf.has(b.id)),
    ...[...blocks].map(([top, b]) => ({
      id: b.id,
      type: 'shape' as const,
      shape: 'square' as const,
      x: 0,
      y: 0,
      ...(lr ? { width: b.main, height: b.cross } : { width: b.cross, height: b.main }),
      // Kept for the frame round the block: its group.
      label: top,
    })),
  ];
  const outerGroupOf = new Map(
    [...groupOf]
      .filter(([id]) => !blockOf.has(id))
      .concat([...blocks].map(([top, b]) => [b.id, top] as const)),
  );
  const outerNeighbours = new Map<string, string[]>();
  for (const [id, ns] of neighbours) {
    const p = proxy(id);
    const list = outerNeighbours.get(p) ?? outerNeighbours.set(p, []).get(p)!;
    for (const n of ns) if (proxy(n) !== p && !list.includes(proxy(n))) list.push(proxy(n));
  }
  const outerOwners = new Map<string, string[]>(
    [...owners]
      .filter(([id]) => !blockOf.has(id))
      .map(([id, os]): [string, string[]] => [id, [...new Set(os.map(proxy))]]),
  );
  const outerRoles = new Map(
    [...roles]
      .filter(([id]) => !blockOf.has(id))
      .concat([...blocks.values()].map((b) => [b.id, 'service' as const] as const)),
  );
  const outer = placer(outerBoxes, {
    ...ctx,
    groupOf: outerGroupOf,
    neighbours: outerNeighbours,
    owners: outerOwners,
    roles: outerRoles,
  });

  return (rows) => {
    const outerRows = rows.map((r) => ({
      ...r,
      ids: [...new Set(r.ids.map(proxy))],
    }));
    const placedOuter = outer(outerRows).filter(isBoxed);
    // Each member inside its block as placed; then every frame, nested ones too, and the lines.
    const placed = new Map<string, BoxedElement>();
    for (const b of placedOuter) {
      if (b.type === 'shape' && b.shape === 'frame') continue;
      const block = [...blocks.values()].find((k) => k.id === b.id);
      if (!block) {
        placed.set(b.id, b);
        continue;
      }
      for (const m of block.members) {
        const p = block.at.get(m)!;
        const [mx, my] = lr ? [b.x + p.main, b.y + p.cross] : [b.x + p.cross, b.y + p.main];
        placed.set(m, { ...boxes.get(m)!, x: mx, y: my });
      }
    }
    const frames = framesRound(placed, groupOf, clusters, look);
    const centres = new Map<string, Pt>(
      [...placed.values()].map((b) => [b.id, { x: b.x + b.width / 2, y: b.y + b.height / 2 }]),
    );
    const arrows = lines.map((a) => reanchorArrow(a, centres, axis));
    const order = laid.filter(isBoxed).map((b) => placed.get(b.id)!);
    return bowReciprocalEdges([...frames, ...order, ...arrows]);
  };
}
