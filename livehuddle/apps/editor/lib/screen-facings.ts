import type { ChairFacing } from '@livehuddle/document';
import { toCamera } from '@/lib/space-3d/space-3d-turn';

// A piece's facing tiles as the screen shows it (docs/specs/009-elements/furniture-facing.md "Turning a placed piece"):
// with the camera turned, the tile with the down arrow faces the piece down the screen, not down the plan (QA
// 2026-11-29: after a camera turn, Up turned a sofa to face sideways).

export type ScreenWay = 'Down' | 'Left' | 'Up' | 'Right';

/** The way each facing points on the plan: `n` faces down the plan, `e` left, `s` up, `w` right. */
const PLAN_WAY: Record<ChairFacing, { x: number; y: number }> = {
  n: { x: 0, y: 1 },
  e: { x: -1, y: 0 },
  s: { x: 0, y: -1 },
  w: { x: 1, y: 0 },
};

const SCREEN_WAYS: readonly { way: ScreenWay; arrow: string; x: number; y: number }[] = [
  { way: 'Down', arrow: '↓', x: 0, y: 1 },
  { way: 'Left', arrow: '←', x: -1, y: 0 },
  { way: 'Up', arrow: '↑', x: 0, y: -1 },
  { way: 'Right', arrow: '→', x: 1, y: 0 },
];

/** Down, Left, Up and Right on the screen, each with the facing that points the piece that way under the camera's
 *  turn `quarter` (0 to 3, clockwise). Unturned, Down is `n`, Left `e`, Up `s` and Right `w`. */
export function screenFacings(
  quarter: number,
): { way: ScreenWay; arrow: string; facing: ChairFacing }[] {
  return SCREEN_WAYS.map(({ way, arrow, x, y }) => {
    const plan = toCamera({ x, y }, -quarter);
    const facing = (Object.keys(PLAN_WAY) as ChairFacing[]).find(
      (f) => Math.round(plan.x) === PLAN_WAY[f].x && Math.round(plan.y) === PLAN_WAY[f].y,
    )!;
    return { way, arrow, facing };
  });
}
