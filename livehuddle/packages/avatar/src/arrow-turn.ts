// The arrow keys steer by the screen (docs/specs/008-canvas/3d-view.md "Turning the camera"): with the 3D camera turned
// q quarters clockwise, the screen's up is the plan's west at 1, its south at 2 and its east at 3. The editor sets the
// turn, a free turn's fraction included; useAvatarKeys reads its nearest quarter, the touch walk stick
// (useAvatarStick) its exact angle. One value per page, as walk-guard's.

import type { AvatarPoint } from './walk';

export type ArrowDir = 'up' | 'right' | 'down' | 'left';

const ORDER: readonly ArrowDir[] = ['up', 'right', 'down', 'left'];

let turn = 0;

/** The camera's turn now, in quarters, any fraction included. */
export function setArrowTurn(quarters: number): void {
  turn = quarters;
}

/** The plan direction a screen direction steers, for the camera's nearest quarter now (or `quarters`'). */
export function planDir(screen: ArrowDir, quarters = turn): ArrowDir {
  const i = ORDER.indexOf(screen);
  return ORDER[(((i - Math.round(quarters)) % 4) + 4) % 4]!;
}

/**
 * A screen vector as a plan vector, for the camera's exact turn now (or `quarters`): turned back `quarters` quarter
 * turns, as a pan's drag is (the editor's screenToPlan), so up on the screen is away from the camera.
 */
export function planVector(screen: AvatarPoint, quarters = turn): AvatarPoint {
  const a = (-quarters * Math.PI) / 2;
  const c = Math.cos(a);
  const s = Math.sin(a);
  return { x: screen.x * c - screen.y * s, y: screen.x * s + screen.y * c };
}
