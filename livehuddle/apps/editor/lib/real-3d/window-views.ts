// Every Window looks out (docs/specs/008-canvas/sky-and-weather.md "Window views"): each window standing in a wall
// gets two quads in its pane, the inside face (toward where its light falls, room-builder.md "It faces in") showing
// the view and the outside face glowing after dark. `u` runs along the wall's line in canvas px over PANO_SPAN, so
// windows side by side continue one panorama. Each window's own View (room-builder.md "Its View") rides along as a
// `views` float a corner; a See Through window gets no quads, leaving its frame's clear glass. Pure: no three.js, no DOM.

import type { SpaceWall } from '@/lib/space-3d/space-3d-walls';
import { WINDOW_HEAD, WINDOW_SILL } from './scene-walls';
import { WALL_RISE } from './models/kit';
import { windowViewOf, type WindowView } from '@livehuddle/document';

/**
 * Each View's row pair in the panorama (window-view-art.ts PANO_ROWS, two rows a scene): -1 is Auto, which the shader
 * settles by the Space's floor (`uView`). See Through has none: it draws no quads.
 */
export const WINDOW_VIEW_INDEX: Record<Exclude<WindowView, 'see-through'>, number> = {
  auto: -1,
  city: 0,
  country: 1,
  sea: 2,
  mountains: 3,
};

/** How many canvas px along a wall the panorama spans before it repeats. */
export const PANO_SPAN = 320;
/** The frame round the pane, along the wall and at its sill and head, in canvas px. */
const FRAME = 4;
/** How far off the pane's middle each face lies: just proud of the glass, inside the frame's recess. */
const FACE_OFF = 1.3;

export type WindowPanes = {
  /** Two triangles a face, three floats a corner. */
  positions: Float32Array;
  /** (u along the panorama, v up the pane). */
  uvs: Float32Array;
  /** 1 on the inside face (the view), 0 on the outside (the glow). */
  sides: Float32Array;
  /** Each corner's window's View (WINDOW_VIEW_INDEX). */
  views: Float32Array;
  count: number;
  /** Each window's wall (SpaceWall.id), one per window, in order: its 12 corners go with that wall's cut-away. */
  walls: readonly string[];
};

/** Corners a window takes: two faces of two triangles. */
export const PANE_CORNERS = 12;

/**
 * Each window's fade (1 shown, 0 gone) from its wall's, written into `out` (one per corner) only where it changed, so a
 * still frame writes nothing: true when anything did (docs/specs/008-canvas/sky-and-weather.md "A window goes with its
 * wall").
 */
export function writePaneFades(
  walls: readonly string[],
  fadeOf: (wallId: string) => number,
  out: Float32Array,
): boolean {
  let changed = false;
  for (let i = 0; i < walls.length; i++) {
    const f = fadeOf(walls[i]!);
    const at = i * PANE_CORNERS;
    if (out[at] === f) continue;
    out.fill(f, at, at + PANE_CORNERS);
    changed = true;
  }
  return changed;
}

type WindowBox = {
  id: string;
  type: string;
  shape?: string;
  rotation?: number;
  windowView?: unknown;
};

/** The view and glow quads of every window wall. */
export function windowPanes(
  walls: readonly SpaceWall[],
  elements: readonly WindowBox[],
): WindowPanes {
  const turnOf = new Map<string, number>();
  const viewOf = new Map<string, number>();
  for (const el of elements) {
    if (el.type !== 'shape' || el.shape !== 'window') continue;
    const view = windowViewOf(el);
    // See Through: no view and no glow, only the frame's glass (scene-walls.ts).
    if (view === 'see-through') continue;
    turnOf.set(el.id, el.rotation ?? 0);
    viewOf.set(el.id, WINDOW_VIEW_INDEX[view]);
  }
  const pos: number[] = [];
  const uv: number[] = [];
  const side: number[] = [];
  const view: number[] = [];
  const wallIds: string[] = [];
  const z0 = (WINDOW_SILL + 3) * WALL_RISE;
  const z1 = (WINDOW_HEAD - FRAME) * WALL_RISE;
  for (const w of walls) {
    if (w.kind !== 'window' || !w.windowId || !turnOf.has(w.windowId)) continue;
    const len = Math.hypot(w.b.x - w.a.x, w.b.y - w.a.y);
    if (len <= FRAME * 2 + 1) continue;
    const ux = (w.b.x - w.a.x) / len;
    const uy = (w.b.y - w.a.y) / len;
    // Inside is the window's own "down", turned with it.
    const a = (turnOf.get(w.windowId)! * Math.PI) / 180;
    let nx = -Math.sin(a);
    let ny = Math.cos(a);
    // Square to the wall, on the inside's side of it.
    const dot = nx * -uy + ny * ux;
    nx = dot >= 0 ? -uy : uy;
    ny = dot >= 0 ? ux : -ux;
    const p0 = { x: w.a.x + ux * FRAME, y: w.a.y + uy * FRAME };
    const p1 = { x: w.b.x - ux * FRAME, y: w.b.y - uy * FRAME };
    // Along the wall's line wherever it lies, the same way for every wall of one direction.
    const along = (p: { x: number; y: number }) =>
      (p.x * Math.abs(ux) + p.y * Math.abs(uy)) / PANO_SPAN;
    const u0 = along(p0);
    const u1 = along(p1);
    wallIds.push(w.id);
    const v = viewOf.get(w.windowId)!;
    for (let k = 0; k < PANE_CORNERS; k++) view.push(v);
    for (const s of [1, 0]) {
      const o = (s ? 1 : -1) * FACE_OFF;
      const ax = p0.x + nx * o;
      const ay = p0.y + ny * o;
      const bx = p1.x + nx * o;
      const by = p1.y + ny * o;
      pos.push(ax, ay, z0, bx, by, z0, bx, by, z1, ax, ay, z0, bx, by, z1, ax, ay, z1);
      uv.push(u0, 0, u1, 0, u1, 1, u0, 0, u1, 1, u0, 1);
      for (let k = 0; k < 6; k++) side.push(s);
    }
  }
  return {
    positions: new Float32Array(pos),
    uvs: new Float32Array(uv),
    sides: new Float32Array(side),
    views: new Float32Array(view),
    count: side.length,
    walls: wallIds,
  };
}
