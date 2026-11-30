// A live wall screen's place in Real 3D (docs/specs/008-canvas/3d-engine.md "A live wall screen shows its page"): the
// quad an app board's frame or a Screen's panel lies on, its proportions, and the CSS transform that lays a page of its
// layout size onto that quad as the camera projects it. Pure: no three.js, no DOM.

/** Which face a live screen lies on: a Screen's glass, or the area under an app board's header strip. */
export type WallScreenKind = 'screen' | 'board';

/**
 * How far out from its picture place each face lies (scene units, along the face's normal into the room): proud of
 * the Screen's glint and of the Plan Board's still columns and cards (models/first.ts, models/team-utility.ts), so
 * the window drawn there is nearer the camera than the still it replaces.
 */
export const WALL_SCREEN_LIFT: Record<WallScreenKind, number> = { screen: 0.3, board: 0.8 };

/**
 * An app board's live area inside its picture place (models/team-utility.ts `appBoard`), in scene units as risen (the
 * built units times RISE, 1.4): under the header strip (its foot 15 built units below the face's top, 12 below the
 * picture's, plus a unit of air), above the still's foot 2 built units over the picture's, a unit in from each side.
 * Fixed units, not fractions, so a board built shorter or wider (app-boards.md "Sizes") keeps its strip clear. The
 * flat face's `PLAN_BOARD_AREA` is the same area.
 */
export const PLAN_BOARD_LIVE_INSET = { top: 13 * 1.4, bottom: 2 * 1.4, side: 1 } as const;

type V = [number, number, number];
const at = (c: readonly number[], i: number): V => [c[i * 3]!, c[i * 3 + 1]!, c[i * 3 + 2]!];
const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const len = (a: V) => Math.hypot(a[0], a[1], a[2]);
const lerp = (a: V, b: V, t: number): V => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

/**
 * The quad a live face lies on (twelve numbers: bottom left, bottom right, top right, top left as you face it), from
 * its picture place's corners in the same order (scene-pieces.ts `screenFaces`, `posterPictures`). Null for a place
 * that is not four corners or has no area.
 */
export function wallScreenCorners(
  kind: WallScreenKind,
  corners: readonly number[],
): number[] | null {
  if (corners.length !== 12) return null;
  let bl = at(corners, 0);
  let br = at(corners, 1);
  let tr = at(corners, 2);
  let tl = at(corners, 3);
  const across = sub(br, bl);
  const up = sub(tl, bl);
  // Into the room: up × across (the place faces +y as built, and a piece's frame only turns, never mirrors).
  const n: V = [
    up[1] * across[2] - up[2] * across[1],
    up[2] * across[0] - up[0] * across[2],
    up[0] * across[1] - up[1] * across[0],
  ];
  const nl = len(n);
  if (!(nl > 0)) return null;
  if (kind === 'board') {
    const h = len(up);
    const w = len(across);
    const { top, bottom, side } = PLAN_BOARD_LIVE_INSET;
    // A place too small to hold the strip and the area under it has no live area.
    if (!(h > top + bottom) || !(w > 2 * side)) return null;
    const b0 = lerp(bl, tl, bottom / h);
    const b1 = lerp(br, tr, bottom / h);
    const t0 = lerp(bl, tl, 1 - top / h);
    const t1 = lerp(br, tr, 1 - top / h);
    bl = lerp(b0, b1, side / w);
    br = lerp(b0, b1, 1 - side / w);
    tl = lerp(t0, t1, side / w);
    tr = lerp(t0, t1, 1 - side / w);
  }
  const k = WALL_SCREEN_LIFT[kind] / nl;
  const out: number[] = [];
  for (const p of [bl, br, tr, tl]) out.push(p[0] + n[0] * k, p[1] + n[1] * k, p[2] + n[2] * k);
  return out;
}

/** A quad's height over its width (its proportions on the wall), or 0 for one with no width. */
export function quadAspect(corners: readonly number[]): number {
  const w = len(sub(at(corners, 1), at(corners, 0)));
  return w > 0 ? len(sub(at(corners, 3), at(corners, 0))) / w : 0;
}

/** A layout height for a page `width` wide on a quad of these proportions, in whole px (at least 1). */
export function layoutHeight(width: number, aspect: number): number {
  return Math.max(1, Math.round(width * aspect));
}

/**
 * The quad's corners on the view in px (top left, top right, bottom right, bottom left: the page's own order), from the
 * scene's clip matrix (column-major, sixteen numbers, Real3DLayer's `camera.projectionMatrix`) and the view's size.
 * Null when a corner is behind the camera, where no flat transform can follow it.
 */
export function projectQuad(
  clip: ArrayLike<number>,
  corners: readonly number[],
  width: number,
  height: number,
): number[] | null {
  const out: number[] = [];
  // The page's order from the place's: top left (3), top right (2), bottom right (1), bottom left (0).
  for (const i of [3, 2, 1, 0]) {
    const x = corners[i * 3]!;
    const y = corners[i * 3 + 1]!;
    const z = corners[i * 3 + 2]!;
    const cx = clip[0]! * x + clip[4]! * y + clip[8]! * z + clip[12]!;
    const cy = clip[1]! * x + clip[5]! * y + clip[9]! * z + clip[13]!;
    const cw = clip[3]! * x + clip[7]! * y + clip[11]! * z + clip[15]!;
    if (!(cw > 1e-6)) return null;
    out.push(((cx / cw + 1) / 2) * width, ((1 - cy / cw) / 2) * height);
  }
  return out;
}

const fix = (v: number) => (Math.abs(v) < 1e-12 ? '0' : String(Number(v.toPrecision(9))));

/**
 * The CSS `matrix3d` that lays a page `w` by `h` (its origin at its top left) onto four points on the view (top left,
 * top right, bottom right, bottom left), the projective map of a square onto a quad. Null for points that fold over.
 */
export function quadTransform(points: readonly number[], w: number, h: number): string | null {
  if (points.length !== 8 || !(w > 0) || !(h > 0)) return null;
  const [x0, y0, x1, y1, x2, y2, x3, y3] = points as [
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
  ];
  const dx1 = x1 - x2;
  const dx2 = x3 - x2;
  const dx3 = x0 - x1 + x2 - x3;
  const dy1 = y1 - y2;
  const dy2 = y3 - y2;
  const dy3 = y0 - y1 + y2 - y3;
  let g = 0;
  let hh = 0;
  if (Math.abs(dx3) > 1e-9 || Math.abs(dy3) > 1e-9) {
    const det = dx1 * dy2 - dx2 * dy1;
    if (Math.abs(det) < 1e-12) return null;
    g = (dx3 * dy2 - dx2 * dy3) / det;
    hh = (dx1 * dy3 - dx3 * dy1) / det;
  }
  const a = x1 - x0 + g * x1;
  const b = x3 - x0 + hh * x3;
  const d = y1 - y0 + g * y1;
  const e = y3 - y0 + hh * y3;
  // A quad seen edge on, or from behind (its corners wound the other way): nothing to lay a page on.
  // (The map's turn at the page's top left: its numerator's less its denominator's share of that corner.)
  if ((a - g * x0) * (e - hh * y0) - (b - hh * x0) * (d - g * y0) <= 1e-9) return null;
  const m = [a / w, d / w, 0, g / w, b / h, e / h, 0, hh / h, 0, 0, 1, 0, x0, y0, 0, 1];
  return `matrix3d(${m.map(fix).join(',')})`;
}
