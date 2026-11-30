// Telling a mouse wheel from a trackpad's two-finger scroll (docs/specs/008-canvas/avatar-mode.md "The camera"). Pure.

/** What a wheel event carries that tells the two apart; `wheelDeltaY` is the legacy field Chromium and Safari keep. */
export type WheelLike = {
  deltaMode: number;
  deltaX: number;
  deltaY: number;
  wheelDeltaY?: number;
};

/**
 * Whether a wheel event comes from a mouse's wheel rather than a trackpad. A wheel scrolls in lines (Firefox) or in
 * notches of 120 on the legacy field; a trackpad scrolls in pixels, often sideways too, and its legacy delta is
 * exactly -3 times its pixel delta. Unsure answers false, so a trackpad is never taken for a wheel.
 */
export function isMouseWheel(e: WheelLike): boolean {
  if (e.deltaMode !== 0) return true;
  if (e.deltaX !== 0 || e.deltaY === 0) return false;
  const legacy = e.wheelDeltaY;
  if (typeof legacy !== 'number' || legacy === 0) return false;
  if (legacy === -3 * e.deltaY) return false;
  return Math.abs(legacy) % 120 === 0;
}

/** How much a mouse wheel's scroll zooms: a notch (100 px) about 18%, in or out alike. */
export function wheelZoomFactor(deltaY: number, deltaMode: number): number {
  const px = deltaMode === 1 ? deltaY * 33 : deltaMode === 2 ? deltaY * 800 : deltaY;
  return Math.exp(-px / 500);
}
