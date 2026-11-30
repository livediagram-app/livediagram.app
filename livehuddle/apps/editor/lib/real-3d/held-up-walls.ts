import type { SpaceWall } from '@/lib/space-3d/space-3d-walls';

// A selected Door or Window keeps its wall standing while editing (docs/specs/008-canvas/3d-view.md "Editing in 3D"):
// editing cuts every room's camera-side walls down, and a Window or Door on one vanished with it the moment it was
// placed, leaving its selection box round nothing (QA 2026-11-29). The wall it stands in is its own opening and the
// run of segments in line with it, end to end, up to the wall's corners.

/** The walls a run is made of: a fence, a lawn or a stage is no room's wall. */
const STANDING: ReadonlySet<SpaceWall['kind']> = new Set(['wall', 'glass', 'doorway', 'window']);

/** How near (canvas px) a segment's ends lie to a line to be in it, and two spans' ends to touch. */
const NEAR = 1.5;

const distToLine = (p: SpaceWall['a'], w: SpaceWall): number => {
  const dx = w.b.x - w.a.x;
  const dy = w.b.y - w.a.y;
  const len = Math.hypot(dx, dy) || 1;
  return Math.abs((p.x - w.a.x) * dy - (p.y - w.a.y) * dx) / len;
};
/** A segment's span along a line's direction (its two ends projected), low to high. */
const spanOn = (w: SpaceWall, line: SpaceWall): [number, number] => {
  const dx = line.b.x - line.a.x;
  const dy = line.b.y - line.a.y;
  const len = Math.hypot(dx, dy) || 1;
  const t = (p: SpaceWall['a']) => ((p.x - line.a.x) * dx + (p.y - line.a.y) * dy) / len;
  const [p, q] = [t(w.a), t(w.b)];
  return p < q ? [p, q] : [q, p];
};

/** The ids of the walls the selected Doors and Windows stand in: each opening and its run of segments in line. */
export function heldUpWalls(
  walls: readonly SpaceWall[],
  selected: ReadonlySet<string>,
): Set<string> {
  const held = new Set<string>();
  for (const opening of walls) {
    const owner = opening.doorId ?? opening.windowId;
    if (!owner || !selected.has(owner)) continue;
    const run = [opening];
    held.add(opening.id);
    for (let grew = true; grew;) {
      grew = false;
      for (const w of walls) {
        if (held.has(w.id) || !STANDING.has(w.kind)) continue;
        if (distToLine(w.a, opening) > NEAR || distToLine(w.b, opening) > NEAR) continue;
        // Joined when their spans along the line touch or overlap (a window cut wider than the doorway in it).
        const [lo, hi] = spanOn(w, opening);
        const joined = run.some((r) => {
          const [rlo, rhi] = spanOn(r, opening);
          return lo <= rhi + NEAR && hi >= rlo - NEAR;
        });
        if (!joined) continue;
        run.push(w);
        held.add(w.id);
        grew = true;
      }
    }
  }
  return held;
}

/**
 * heldUpWalls kept for the walls and the selection it was found for: the scene asks each frame, and finds them again
 * only when either changes.
 */
export function heldWallsMemo(): (
  walls: readonly SpaceWall[],
  selection: { selectedId: string | null; multiSelectedIds: ReadonlySet<string> },
) => ReadonlySet<string> {
  let lastWalls: readonly SpaceWall[] | null = null;
  let lastKey: unknown = null;
  let held: ReadonlySet<string> = new Set();
  return (walls, { selectedId, multiSelectedIds }) => {
    const multi = multiSelectedIds.size > 0;
    const key = multi ? multiSelectedIds : selectedId;
    if (walls !== lastWalls || key !== lastKey) {
      lastWalls = walls;
      lastKey = key;
      held = heldUpWalls(walls, multi ? multiSelectedIds : new Set(selectedId ? [selectedId] : []));
    }
    return held;
  };
}
