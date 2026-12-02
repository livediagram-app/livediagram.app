// Flat outlines for extrusions (docs/specs/032-model/model-pages.md "The 3D tools" Text and Symbols, pasting a drawing): SVG
// path data flattened to closed contours, then fitted into the unit square a part keeps (y up), so text, icons and
// drawings all build the same way on every peer.
import type { Outline } from './model';
import { OUTLINE_POINTS_MAX } from './model';

type Pt = [number, number];

/** A 2D affine matrix, as SVG's matrix(a b c d e f). */
export type Affine = [number, number, number, number, number, number];

// Curves are cut into this many straight pieces per 10 units of their rough length, within [2, 24].
const pieces = (len: number) => Math.max(2, Math.min(24, Math.ceil(len / 10) * 4));

const TOKEN = /([MmLlHhVvCcSsQqTtAaZz])|([-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?)/g;

function tokens(d: string): (string | number)[] {
  const out: (string | number)[] = [];
  for (const m of d.matchAll(TOKEN)) out.push(m[1] ?? Number(m[2]));
  return out;
}

function arcPoints(
  from: Pt,
  rxIn: number,
  ryIn: number,
  rotDeg: number,
  large: boolean,
  sweep: boolean,
  to: Pt,
): Pt[] {
  // SVG's endpoint-to-centre conversion (SVG 1.1 F.6.5).
  let rx = Math.abs(rxIn);
  let ry = Math.abs(ryIn);
  if (rx === 0 || ry === 0 || (from[0] === to[0] && from[1] === to[1])) return [to];
  const phi = (rotDeg * Math.PI) / 180;
  const cos = Math.cos(phi);
  const sin = Math.sin(phi);
  const dx = (from[0] - to[0]) / 2;
  const dy = (from[1] - to[1]) / 2;
  const x1 = cos * dx + sin * dy;
  const y1 = -sin * dx + cos * dy;
  const lambda = (x1 * x1) / (rx * rx) + (y1 * y1) / (ry * ry);
  if (lambda > 1) {
    rx *= Math.sqrt(lambda);
    ry *= Math.sqrt(lambda);
  }
  const num = rx * rx * ry * ry - rx * rx * y1 * y1 - ry * ry * x1 * x1;
  const den = rx * rx * y1 * y1 + ry * ry * x1 * x1;
  const k = (large === sweep ? -1 : 1) * Math.sqrt(Math.max(0, num / den));
  const cx1 = (k * rx * y1) / ry;
  const cy1 = (-k * ry * x1) / rx;
  const cx = cos * cx1 - sin * cy1 + (from[0] + to[0]) / 2;
  const cy = sin * cx1 + cos * cy1 + (from[1] + to[1]) / 2;
  const angle = (ux: number, uy: number, vx: number, vy: number) =>
    Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
  const t1 = angle(1, 0, (x1 - cx1) / rx, (y1 - cy1) / ry);
  let dt = angle((x1 - cx1) / rx, (y1 - cy1) / ry, (-x1 - cx1) / rx, (-y1 - cy1) / ry);
  if (!sweep && dt > 0) dt -= 2 * Math.PI;
  if (sweep && dt < 0) dt += 2 * Math.PI;
  const n = Math.max(2, Math.ceil((Math.abs(dt) / (Math.PI / 2)) * 12));
  const out: Pt[] = [];
  for (let i = 1; i <= n; i++) {
    const t = t1 + (dt * i) / n;
    const ex = rx * Math.cos(t);
    const ey = ry * Math.sin(t);
    out.push([cos * ex - sin * ey + cx, sin * ex + cos * ey + cy]);
  }
  out[out.length - 1] = to;
  return out;
}

/** Path data's contours, each a closed list of points (curves flattened). Open subpaths are closed, as a fill
 *  closes them. Unknown commands end the read. */
export function flattenPath(d: string): Pt[][] {
  const t = tokens(d);
  const contours: Pt[][] = [];
  let ring: Pt[] = [];
  let i = 0;
  let cmd = '';
  let cur: Pt = [0, 0];
  let start: Pt = [0, 0];
  let lastCtrl: Pt | null = null;
  let lastQuad: Pt | null = null;
  const num = () => {
    const v = t[i];
    if (typeof v !== 'number') throw new Error('number');
    i++;
    return v;
  };
  const end = () => {
    if (ring.length >= 3) contours.push(ring);
    ring = [];
  };
  try {
    while (i < t.length) {
      if (typeof t[i] === 'string') cmd = t[i++] as string;
      else if (!cmd) break;
      const rel = cmd === cmd.toLowerCase();
      const ox = rel ? cur[0] : 0;
      const oy = rel ? cur[1] : 0;
      const C = cmd.toUpperCase();
      let ctrl: Pt | null = null;
      let quad: Pt | null = null;
      switch (C) {
        case 'M': {
          end();
          cur = [ox + num(), oy + num()];
          start = cur;
          ring.push(cur);
          // Further pairs after a move are lines.
          cmd = rel ? 'l' : 'L';
          break;
        }
        case 'L':
          cur = [ox + num(), oy + num()];
          ring.push(cur);
          break;
        case 'H':
          cur = [(rel ? cur[0] : 0) + num(), cur[1]];
          ring.push(cur);
          break;
        case 'V':
          cur = [cur[0], (rel ? cur[1] : 0) + num()];
          ring.push(cur);
          break;
        case 'C':
        case 'S': {
          const c1: Pt =
            C === 'C'
              ? [ox + num(), oy + num()]
              : lastCtrl
                ? [2 * cur[0] - lastCtrl[0], 2 * cur[1] - lastCtrl[1]]
                : cur;
          const c2: Pt = [ox + num(), oy + num()];
          const to: Pt = [ox + num(), oy + num()];
          const n = pieces(
            Math.hypot(to[0] - cur[0], to[1] - cur[1]) + Math.hypot(c2[0] - c1[0], c2[1] - c1[1]),
          );
          for (let k = 1; k <= n; k++) {
            const s = k / n;
            const u = 1 - s;
            ring.push([
              u * u * u * cur[0] +
                3 * u * u * s * c1[0] +
                3 * u * s * s * c2[0] +
                s * s * s * to[0],
              u * u * u * cur[1] +
                3 * u * u * s * c1[1] +
                3 * u * s * s * c2[1] +
                s * s * s * to[1],
            ]);
          }
          ctrl = c2;
          cur = to;
          break;
        }
        case 'Q':
        case 'T': {
          const c: Pt =
            C === 'Q'
              ? [ox + num(), oy + num()]
              : lastQuad
                ? [2 * cur[0] - lastQuad[0], 2 * cur[1] - lastQuad[1]]
                : cur;
          const to: Pt = [ox + num(), oy + num()];
          const n = pieces(Math.hypot(to[0] - cur[0], to[1] - cur[1]));
          for (let k = 1; k <= n; k++) {
            const s = k / n;
            const u = 1 - s;
            ring.push([
              u * u * cur[0] + 2 * u * s * c[0] + s * s * to[0],
              u * u * cur[1] + 2 * u * s * c[1] + s * s * to[1],
            ]);
          }
          quad = c;
          cur = to;
          break;
        }
        case 'A': {
          const rx = num();
          const ry = num();
          const rot = num();
          const large = num() !== 0;
          const sweep = num() !== 0;
          const to: Pt = [ox + num(), oy + num()];
          ring.push(...arcPoints(cur, rx, ry, rot, large, sweep, to));
          cur = to;
          break;
        }
        case 'Z':
          end();
          cur = start;
          cmd = '';
          break;
        default:
          i = t.length;
      }
      lastCtrl = ctrl;
      lastQuad = quad;
    }
  } catch {
    // A path cut short keeps what was read.
  }
  end();
  // Drop repeated points (a closing L back to the start included).
  return contours
    .map((c) => c.filter((p, k) => k === 0 || p[0] !== c[k - 1]![0] || p[1] !== c[k - 1]![1]))
    .map((c) =>
      c.length > 1 && c[0]![0] === c.at(-1)![0] && c[0]![1] === c.at(-1)![1] ? c.slice(0, -1) : c,
    )
    .filter((c) => c.length >= 3);
}

const applyAffine = (m: Affine, p: Pt): Pt => [
  m[0] * p[0] + m[2] * p[1] + m[4],
  m[1] * p[0] + m[3] * p[1] + m[5],
];

/** Signed area (positive counter-clockwise, y up). */
export function ringArea(ring: readonly Pt[]): number {
  let a = 0;
  for (let k = 0; k < ring.length; k++) {
    const p = ring[k]!;
    const q = ring[(k + 1) % ring.length]!;
    a += p[0] * q[1] - q[0] * p[1];
  }
  return a / 2;
}

/** Fewer points along nearly straight runs: a point is dropped while it sits within `tol` of the line between its
 *  neighbours kept. */
function thin(ring: Pt[], tol: number): Pt[] {
  if (ring.length <= 8) return ring;
  const out: Pt[] = [ring[0]!];
  for (let k = 1; k < ring.length - 1; k++) {
    const a = out.at(-1)!;
    const p = ring[k]!;
    const b = ring[k + 1]!;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const dist =
      len === 0
        ? Math.hypot(p[0] - a[0], p[1] - a[1])
        : Math.abs((b[0] - a[0]) * (a[1] - p[1]) - (a[0] - p[0]) * (b[1] - a[1])) / len;
    if (dist > tol) out.push(p);
  }
  out.push(ring.at(-1)!);
  return out.length >= 3 ? out : ring;
}

/** SVG paths (in SVG space, y down, each with an optional transform) as an outline in the unit square (y up), with
 *  the aspect its drawing had (width / height). Null when nothing closed with area is drawn. */
export function outlineFromPaths(
  paths: readonly { d: string; transform?: Affine }[],
  fill: Outline['fill'] = 'nonzero',
): { outline: Outline; aspect: number } | null {
  let rings: Pt[][] = [];
  for (const p of paths)
    for (const ring of flattenPath(p.d))
      rings.push(p.transform ? ring.map((q) => applyAffine(p.transform!, q)) : ring);
  rings = rings.filter((r) => Math.abs(ringArea(r)) > 1e-9);
  if (rings.length === 0) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const r of rings)
    for (const [x, y] of r) {
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
    }
  const w = maxX - minX;
  const h = maxY - minY;
  if (!(w > 0) || !(h > 0)) return null;
  // Thin to within 1/2000 of the drawing, more while past the point cap.
  let tol = Math.max(w, h) / 2000;
  let contours: Pt[][] = rings;
  for (let tries = 0; tries < 8; tries++) {
    contours = rings.map((r) => thin(r, tol));
    if (contours.reduce((n, r) => n + r.length, 0) <= OUTLINE_POINTS_MAX) break;
    tol *= 2;
  }
  const unit = contours.map((r) =>
    r.map(
      ([x, y]) =>
        [
          Math.round(((x - minX) / w) * 1e5) / 1e5,
          Math.round((1 - (y - minY) / h) * 1e5) / 1e5,
        ] as Pt,
    ),
  );
  return { outline: { contours: unit, fill }, aspect: w / h };
}
