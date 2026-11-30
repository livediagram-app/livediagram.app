// The 3D view's floor tilt (livehuddle/apps/editor/lib/space-3d/space-3d-tilt.ts: 52 degrees under an 1100px
// perspective), for a flat piece the hero lays on its floor as the editor lays a rug: a test keeps the two equal.
export const SPACE_TILT_DEG = 52;
export const SPACE_PERSPECTIVE_PX = 1100;
export const SPACE_TILT_CSS = `perspective(${SPACE_PERSPECTIVE_PX}px) rotateX(${SPACE_TILT_DEG}deg)`;
