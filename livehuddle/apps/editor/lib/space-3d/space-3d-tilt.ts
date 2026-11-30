// The 3D camera's fixed numbers (docs/specs/008-canvas/3d-view.md "The camera"), in a module of their own that imports
// nothing: space-3d-camera.ts and space-3d-turn.ts import each other, and a turn's store reads the tilt as it loads, so
// with the constants inside the camera module a bundle that loaded the camera first read them before they were set
// ("Cannot access before initialization", every livehuddle page, CI 2026-11-30). Pure.

/** How far the camera looks back from straight down, in degrees (DEFAULTS.md D136). */
export const SPACE_3D_TILT_DEG = 52;
/** How far a right-drag tilts the camera: from nearly overhead to low over the floor (3d-view.md "Turning the camera"). */
export const SPACE_3D_TILT_RANGE: readonly [number, number] = [24, 70];
/** The perspective's distance, in screen px (DEFAULTS.md D136). */
export const SPACE_3D_PERSPECTIVE_PX = 1100;
/** How long the tilt (and the walls' fold) takes, in ms. */
export const SPACE_3D_TILT_MS = 520;
