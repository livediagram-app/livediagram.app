// The touch walk stick (docs/specs/008-canvas/avatar-mode.md "Walking", blueprints/walk-stick.md): the push a drag on
// the stick makes, the pace that push asks for (a creep, a walk, a run), and the page's one channel from the stick
// to the walk. Pure apart from the channel, which holds one listener: the walk that is on.

import { arrowDirection, AVATAR_RUN_FACTOR, type AvatarPoint } from './walk';

/** The pad's size, its knob's and how far the knob travels from the middle, in px (blueprints/walk-stick.md). */
export const STICK_SIZE_PX = 128;
export const STICK_KNOB_PX = 56;
export const STICK_TRAVEL_PX = 40;
/** A push shorter than this (of the travel) does not walk: a resting thumb's wobble. */
export const STICK_DEAD_ZONE = 0.15;
/** The pace just past the dead zone, of the size's walk. */
export const STICK_SLOWEST = 0.4;
/** How far out (of the travel) the push reaches the size's walk; from there to the rim it runs. */
export const STICK_WALK_TO = 0.75;

/** A push: the knob's offset over its travel, by the screen, at most 1 long. */
export type StickPush = AvatarPoint;

/**
 * The push a drag of (dx, dy) px from the pad's middle makes, and where the knob is drawn: following the thumb,
 * stopped at `travel` px out.
 */
export function stickPush(
  dx: number,
  dy: number,
  travel = STICK_TRAVEL_PX,
): { x: number; y: number; knobX: number; knobY: number } {
  const len = Math.hypot(dx, dy);
  if (!Number.isFinite(len) || len === 0 || travel <= 0) return { x: 0, y: 0, knobX: 0, knobY: 0 };
  const k = Math.min(len, travel) / len;
  const knobX = dx * k;
  const knobY = dy * k;
  return { x: knobX / travel, y: knobY / travel, knobX, knobY };
}

/**
 * The walk-speed factor a push of length `m` asks for: none in the dead zone, a creep rising to the size's own walk at
 * STICK_WALK_TO, then rising to the run (AVATAR_RUN_FACTOR) at the rim.
 */
export function stickPace(m: number): number {
  const push = Math.min(1, Math.max(0, Number.isFinite(m) ? m : 0));
  if (push < STICK_DEAD_ZONE) return 0;
  if (push <= STICK_WALK_TO)
    return (
      STICK_SLOWEST +
      ((1 - STICK_SLOWEST) * (push - STICK_DEAD_ZONE)) / (STICK_WALK_TO - STICK_DEAD_ZONE)
    );
  return 1 + ((AVATAR_RUN_FACTOR - 1) * (push - STICK_WALK_TO)) / (1 - STICK_WALK_TO);
}

/** Whether a push of length `m` runs (the pad's rim lights). */
export function stickRuns(m: number): boolean {
  return stickPace(m) > 1;
}

/** What steers the walk: the held arrows and Shift, and the stick's push on the plan while it steers. */
export type SteerHeld = {
  up?: boolean;
  down?: boolean;
  left?: boolean;
  right?: boolean;
  run?: boolean;
  stick?: AvatarPoint;
};

/**
 * The unit direction the walk steers this frame, or null when nothing steers: the stick's way while it steers (it
 * wins over the arrows), else the held arrows' (arrowDirection).
 */
export function steerDirection(held: SteerHeld): AvatarPoint | null {
  const stick = held.stick;
  if (stick) {
    const len = Math.hypot(stick.x, stick.y);
    if (len > 0) return { x: stick.x / len, y: stick.y / len };
  }
  return arrowDirection(held);
}

/** The walk-speed factor for what steers: the stick's pace from its push, else the run's with Shift, else 1. */
export function steerPace(held: SteerHeld): number {
  const stick = held.stick;
  if (stick && (stick.x !== 0 || stick.y !== 0)) return stickPace(Math.hypot(stick.x, stick.y));
  return held.run ? AVATAR_RUN_FACTOR : 1;
}

/** What the stick tells the walk: a new press, a push, or the thumb lifted. */
export type StickEvent =
  { kind: 'press' } | { kind: 'move'; push: StickPush } | { kind: 'release' };

let listener: ((event: StickEvent) => void) | null = null;

/**
 * The walk that is on listens here, until the answered stop is called. One listener per page, as one character walks:
 * a later listener takes over, and an earlier one's stop then leaves it be.
 */
export function listenToStick(next: (event: StickEvent) => void): () => void {
  listener = next;
  return () => {
    if (listener === next) listener = null;
  };
}

export function pressStick(): void {
  listener?.({ kind: 'press' });
}

export function moveStick(push: StickPush): void {
  listener?.({ kind: 'move', push });
}

export function releaseStick(): void {
  listener?.({ kind: 'release' });
}
