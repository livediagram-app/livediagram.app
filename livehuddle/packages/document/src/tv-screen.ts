// The TV (docs/specs/009-elements/screen-and-room-sign.md "TV"): the one Screen type that stands free on the floor, a
// flat TV on a low media cabinet, instead of hanging on a wall. It faces a way and turns as a Rug does. Pure.

/** The Screen type that stands free. */
export const TV_VARIANT = 'tv';

/** Whether a piece is a TV: a Screen whose type is `tv`. */
export function isTvScreen(el: { shape: string; variant?: unknown }): boolean {
  return el.shape === 'screen' && el.variant === TV_VARIANT;
}

/**
 * The TV's front drawing as fractions of its box (120 by 80 at its default size): a 16 by 9 panel 0.8 of the box's
 * width at the top, a short neck under it and a media cabinet as wide as the box along its foot. Shared by the canvas
 * and the 3D model, so both read the same TV.
 */
export const TV_ART = {
  panel: { x: 0.1, y: 0, w: 0.8, h: 0.675 },
  neck: { x: 0.45, y: 0.675, w: 0.1, h: 0.075 },
  cabinet: { x: 0, y: 0.75, w: 1, h: 0.25 },
  tones: { cabinet: '#5b4636', cabinetTop: '#6f5745', cabinetEdge: '#3f3026', back: '#1f2937' },
} as const;
