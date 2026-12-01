// The seat camera (docs/specs/008-canvas/avatar-mode.md "The camera", "Settling into a seat brings you closer"): one
// rule for every seat you sit in. After a short settle the view eases to the seat's view (a step closer, or the Screen
// ahead and you together); standing up eases back to the zoom you sat down with. Pure: the numbers, the view to ease
// to, the ease itself and which seats skip it. useSeatCamera runs it.

import { prefersReducedMotion } from '@liveworkspace/workbench/lib/motion-preference';
import type { ViewPose } from '@liveworkspace/workbench/lib/viewport-glide';
import { seatedScreenFrame, type FrameBox } from './seated-screen-frame';

export const SEAT_CAMERA = {
  /** How long you sit before the view eases in, ms (the owner, 2026-12-01: "reduce the 10 seconds thing to 1 second"). */
  settleMs: 1_000,
  /** The step in: your zoom times this. */
  step: 1.25,
  /** Never closer than this. */
  maxZoom: 3,
  /** The ease in and back out, ms: unhurried, as someone settles. */
  glideMs: 900,
} as const;

/** The seats whose game brings its own camera (social-pieces.md "A game", gathering-pieces.md). */
const GAME_SEAT_KINDS: ReadonlySet<string> = new Set(['ping-pong-table', 'chess-table']);

/** Whether the seat camera leaves the view alone: a table game's seat, or while following someone. */
export function seatCameraSkips(kind: string | null | undefined, following: boolean): boolean {
  return following || (!!kind && GAME_SEAT_KINDS.has(kind));
}

/**
 * The view to ease to once settled at `pos`, on a view `view` px in size, from `zoom`: with a Screen ahead, the frame
 * that holds it and you, as close as the step in at most (seatedScreenFrame never zooms past the zoom it is given);
 * else a step closer with you in the middle. Null when there is nowhere to go (no size yet, already at the cap with no
 * Screen).
 */
export function seatCameraView(
  pos: { x: number; y: number },
  screen: FrameBox | null,
  view: { width: number; height: number },
  zoom: number,
): ViewPose | null {
  if (view.width <= 0 || view.height <= 0) return null;
  const stepped = Math.max(zoom, Math.min(SEAT_CAMERA.maxZoom, zoom * SEAT_CAMERA.step));
  if (screen) return seatedScreenFrame(pos, screen, view, stepped);
  if (!(stepped > zoom)) return null;
  // The canvas scales about its own centre, so the offset that centres a point is half the view less the point, at
  // any zoom (useAvatarCamera's centreAvatar).
  return { zoom: stepped, offset: centredOn(pos, view) };
}

/** The offset that puts `pos` in the middle of a view `view` px in size, at any zoom. */
export function centredOn(
  pos: { x: number; y: number },
  view: { width: number; height: number },
): { x: number; y: number } {
  return { x: view.width / 2 - pos.x, y: view.height / 2 - pos.y };
}

/** The ease's curve: ease-out cubic, 0 at the start and 1 at the end, held in [0, 1]. */
export function seatEase(k: number): number {
  const t = Math.min(1, Math.max(0, k));
  return 1 - Math.pow(1 - t, 3);
}

/** The view `e` of the way from `from` to `to`. */
export function viewBetween(from: ViewPose, to: ViewPose, e: number): ViewPose {
  return {
    zoom: from.zoom + (to.zoom - from.zoom) * e,
    offset: {
      x: from.offset.x + (to.offset.x - from.offset.x) * e,
      y: from.offset.y + (to.offset.y - from.offset.y) * e,
    },
  };
}

/**
 * Eases the view from `from` to `to()`, read afresh every frame (so the way out follows you as you walk off), one
 * animation frame at a time; `set` is told each frame's view and `landed` once it is there. Returns a cancel, after
 * which nothing more is set. Reduced motion lands at once, in one set.
 */
export function easeSeatView(
  from: ViewPose,
  to: () => ViewPose,
  set: (view: ViewPose) => void,
  landed: () => void,
  ms: number = SEAT_CAMERA.glideMs,
): () => void {
  if (prefersReducedMotion() || ms <= 0) {
    set(to());
    landed();
    return () => {};
  }
  let t0: number | null = null;
  let raf = 0;
  const step = (now: number) => {
    // The first frame starts the clock, so the ease always begins at `from` (a frame stamped before the ask would
    // otherwise run it backwards).
    if (t0 === null) t0 = now;
    const k = (now - t0) / ms;
    set(viewBetween(from, to(), seatEase(k)));
    if (k >= 1) {
      raf = 0;
      landed();
      return;
    }
    raf = requestAnimationFrame(step);
  };
  raf = requestAnimationFrame(step);
  return () => {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  };
}
