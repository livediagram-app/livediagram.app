// The press-to-piece hook between Real 3D's layer and the canvas's gestures (docs/specs/008-canvas/3d-engine.md "The
// camera and the pixel look"): the layer, while it is drawing, answers which piece a press is on from its own scene;
// the gestures ask it before the 3D view's own guesses. One layer draws at a time, so one slot is enough.

type Picker = (
  clientX: number,
  clientY: number,
) => { id: string | null; point: { x: number; y: number }; z?: number } | null;

let picker: Picker | null = null;

/** Sets (or, with null, clears) the drawing layer's picker. */
export function setReal3DPicker(next: Picker | null): void {
  picker = next;
}

type Projector = (x: number, y: number, z: number) => { x: number; y: number } | null;
let projector: Projector | null = null;

/** Sets (or, with null, clears) the drawing layer's projection from a canvas point to the screen. */
export function setReal3DProjector(next: Projector | null): void {
  projector = next;
}

/**
 * Where a canvas point (on the floor, or `z` above it) shows on the screen, in client px, as Real 3D draws it; null
 * when Real 3D is not drawing. What the canvas draws over the scene in screen space (the snap guides) goes through it.
 */
export function real3DScreenAt(x: number, y: number, z = 0): { x: number; y: number } | null {
  return projector ? projector(x, y, z) : null;
}

/** Whether Real 3D is drawing, so its scene, not the stood-up drawings, is what a press lands on. */
export function real3DDrawing(): boolean {
  return picker !== null;
}

/**
 * The canvas point a press on Real 3D's scene stands for: on a piece's model, or on the floor under it (traced through
 * the camera the scene drew with, so it is where the press is seen to land); null above the horizon.
 */
export function real3DPointAt(clientX: number, clientY: number): { x: number; y: number } | null {
  return picker ? (picker(clientX, clientY)?.point ?? null) : null;
}

/**
 * Everything a press on Real 3D's scene meets in one pick: the piece (its id, or null over bare floor), the canvas
 * point it stands for, and `z`, how high it meets the piece's model (absent when it met no model, only a floor piece
 * or the floor); null when Real 3D is not drawing or the press is above the horizon.
 */
export function real3DPickAt(clientX: number, clientY: number): ReturnType<Picker> {
  return picker ? picker(clientX, clientY) : null;
}

/** The piece a press lands on in Real 3D's scene, by id, or null when it is over none. */
export function real3DPieceAt(clientX: number, clientY: number): string | null {
  return picker ? (picker(clientX, clientY)?.id ?? null) : null;
}

/**
 * How high above the floor a press meets the piece it lands on in Real 3D's scene (in the scene's risen canvas px),
 * with that piece's id; null when it is over no piece or Real 3D is not drawing. A Signpost's arm is told by it.
 */
export function real3DPieceHitAt(
  clientX: number,
  clientY: number,
): { id: string; z: number | null } | null {
  const hit = picker ? picker(clientX, clientY) : null;
  return hit?.id ? { id: hit.id, z: hit.z ?? null } : null;
}

// Each modelled piece's model box (piece-pick.ts), so what floats over a piece (the selection toolbar,
// docs/specs/008-canvas/3d-view.md "Editing in 3D") sits over the model as drawn, not over its footprint.
type ModelBox = {
  f: { cx: number; cy: number; yaw: number };
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  /** Its lowest point: above the floor for a piece hung on a wall. */
  z0?: number;
  z1: number;
};
let models: ReadonlyMap<string, ModelBox> = new Map();
let version = 0;
const listeners = new Set<() => void>();

/** Sets (or, with an empty map, clears) the drawing layer's model boxes, and tells whoever places over them. */
export function setReal3DModels(next: ReadonlyMap<string, ModelBox>): void {
  models = next;
  version++;
  for (const fn of listeners) fn();
}

/** For useSyncExternalStore: re-place what floats over a piece when the models are rebuilt. */
export function subscribeReal3DModels(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
export const real3DModelsVersion = (): number => version;

/** How far above the floor a hung model starts before the floor under it is floor (risen canvas px). */
const HUNG_ABOVE = 8;

/**
 * Whether a piece's model hangs clear of the floor (a Whiteboard, a Screen, a Room Sign on its wall), so a walking
 * press on the floor under it, which its footprint still covers, is a press on the floor and walks there (QA
 * 2026-11-28: a press under a Whiteboard opened it). False when Real 3D is not drawing or the piece has no model.
 */
export function real3DHangsClear(id: string): boolean {
  return (models.get(id)?.z0 ?? 0) > HUNG_ABOVE;
}

/**
 * The corners (canvas x, y and height z) of these pieces' model boxes; empty for what is not modelled. `version` is
 * real3DModelsVersion() as the caller's useSyncExternalStore read it: the React Compiler memoises a call by its
 * arguments, so a component passing it gets fresh corners when the models are rebuilt (QA 2026-11-28: a Room Sign just
 * added kept its toolbar over its footprint, on the sign, because the call was cached from before its model existed).
 */
export function real3DCornersOf(
  ids: Iterable<string>,
  version: number = real3DModelsVersion(),
): { x: number; y: number; z: number }[] {
  void version;
  const out: { x: number; y: number; z: number }[] = [];
  for (const id of ids) {
    const m = models.get(id);
    if (!m) continue;
    const c = Math.cos(m.f.yaw);
    const s = Math.sin(m.f.yaw);
    for (const x of [m.x0, m.x1])
      for (const y of [m.y0, m.y1])
        for (const z of [0, Math.max(0, m.z1)])
          out.push({ x: m.f.cx + x * c - y * s, y: m.f.cy + x * s + y * c, z });
  }
  return out;
}

// Aiming a wall piece (wall-aim.ts): the drawing layer answers where the sight line through a floor point first meets
// a standing wall in its scene.
type WallAim = (
  floor: { x: number; y: number },
  // The piece's kind: one that hangs on its wall never goes on a wall cut down out of the view's way.
  shape?: string,
) => {
  at: { x: number; y: number };
  toward: { x: number; y: number };
  // The faces it may go on (snapToWallFace's `faceOk`).
  faceOk?: (face: { line: number; vertical: boolean; lo: number; hi: number }) => boolean;
} | null;
let wallAim: WallAim | null = null;

/** Sets (or, with null, clears) the drawing layer's wall aim. */
export function setReal3DWallAim(next: WallAim | null): void {
  wallAim = next;
}

/**
 * Where the camera's sight line to a floor point first meets a standing wall, with a point on the camera's side of
 * it (docs/specs/009-elements/wall-pieces.md "Aimed at a wall in 3D"); null when it meets none or Real 3D is not
 * drawing.
 */
export function real3DWallAim(
  floor: { x: number; y: number },
  shape?: string,
): ReturnType<WallAim> {
  return wallAim ? wallAim(floor, shape) : null;
}
