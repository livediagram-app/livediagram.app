// The walking camera's zoom in the 3D view (docs/specs/008-canvas/3d-view.md "The camera"; DEFAULTS.md D145). Pure.

/** The zoom a walk lands at, close enough to see your character and what is round it. */
export const SPACE_3D_ZOOM = 1.8;

/** The short side of the view (px) at and above which a walk lands at the full SPACE_3D_ZOOM. */
const FULL_ZOOM_SIDE = 720;
/** The closest a small screen's walk lands: a phone still sees the room round the character. */
const SMALL_SCREEN_ZOOM = 1;

/**
 * The zoom a walk lands at for a view this size (avatar-mode.md "The camera"): SPACE_3D_ZOOM on a laptop or a tablet,
 * easing down with the view's short side to 100% on a phone, where 180% showed little more than the character (the
 * owner, 2026-11-30: a world-class walk on a phone too).
 */
export function walkingZoom(width: number, height: number): number {
  const side = Math.min(width, height);
  if (!(side > 0)) return SPACE_3D_ZOOM;
  return Math.max(
    SMALL_SCREEN_ZOOM,
    Math.min(SPACE_3D_ZOOM, (SPACE_3D_ZOOM * side) / FULL_ZOOM_SIDE),
  );
}
