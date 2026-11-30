// Settling into a seat brings you a little closer (docs/specs/008-canvas/avatar-mode.md "The camera"): after ten
// seconds seated the view eases in a step, centred on you, and standing up eases back to the zoom you sat down with.
// Pure: what to glide to, and which seats skip it. useSeatZoom runs it.

import type { ViewPose } from '@liveworkspace/workbench/lib/viewport-glide';

export const SEAT_ZOOM = {
  /** How long you sit before the view eases in, ms. */
  afterMs: 10_000,
  /** The step in: your zoom times this. */
  step: 1.25,
  /** Never closer than this. */
  maxZoom: 3,
  /** The ease in and back out, ms: unhurried, as someone settles. */
  glideMs: 900,
} as const;

/** The seats whose game brings its own camera (social-pieces.md "A game", gathering-pieces.md): the seat zoom skips. */
const GAME_SEAT_KINDS: ReadonlySet<string> = new Set(['ping-pong-table', 'chess-table']);

/** Whether sitting on a piece of `kind` leaves the camera to its game. */
export function isGameSeat(kind: string | null | undefined): boolean {
  return !!kind && GAME_SEAT_KINDS.has(kind);
}

/**
 * The view to ease to after sitting a while at `pos`, on a canvas `canvas` px in size, from `zoom`: a step closer,
 * with you in the middle. Null when the view is already as close as the seat zoom goes.
 */
export function seatZoomView(
  pos: { x: number; y: number },
  canvas: { width: number; height: number },
  zoom: number,
): ViewPose | null {
  const to = Math.min(SEAT_ZOOM.maxZoom, zoom * SEAT_ZOOM.step);
  if (!(to > zoom) || canvas.width <= 0 || canvas.height <= 0) return null;
  // The canvas scales about its own centre, so the offset that centres a point is half the canvas less the point, at
  // any zoom (useAvatarCamera's centreAvatar).
  return { zoom: to, offset: { x: canvas.width / 2 - pos.x, y: canvas.height / 2 - pos.y } };
}
