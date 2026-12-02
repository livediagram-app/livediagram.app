// A model drawn without a 3D renderer (docs/specs/032-model/model-pages.md "Exports and other views"): its plate
// and its solid parts in an isometric sketch, as SVG markup filling a rect. What the server draws where a browser
// would show the 3D view (Explorer previews, share pictures, Community cards, the API's renders), and what a page
// shows before its picture is taken. Boxes and wedges as blocks, round shapes as upright cylinders or a ball, an
// outline (text, an icon, a drawing) as its shape lifted to its height; turned parts by their bounds. Holes are
// left out, as they do not print.
import { partBounds } from './geometry';
import { SURFACES, plateOf, surfaceOf, type Model, type Part } from './model';

type Rect = { x: number; y: number; width: number; height: number };
type Pt = [number, number];

// Isometric, seen from the front right and above, as the 3D view's Home is.
const COS = Math.cos(Math.PI / 6);
const SIN = 0.5;
const iso = (x: number, y: number, z: number): Pt => [(x + y) * COS, (x - y) * SIN - z];

const ROUND = new Set<Part['shape']>(['cylinder', 'cone', 'tube', 'torus']);
const r1 = (n: number) => Math.round(n * 10) / 10;

/** A hex colour lightened (k > 0) or darkened (k < 0) toward white or black. */
function shade(hex: string, k: number): string {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) return hex;
  const n = parseInt(m[1]!, 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) =>
    Math.round(k >= 0 ? c + (255 - c) * k : c * (1 + k)),
  );
  return `#${ch.map((c) => c.toString(16).padStart(2, '0')).join('')}`;
}

type Shape = { depth: number; draw: (to: (p: Pt) => Pt) => string };

const poly = (pts: Pt[], fill: string, to: (p: Pt) => Pt, stroke = 'none') =>
  `<path d="M${pts
    .map(to)
    .map(([x, y]) => `${r1(x)} ${r1(y)}`)
    .join('L')}Z" fill="${fill}" stroke="${stroke}" stroke-width="0.6" stroke-linejoin="round"/>`;

function blockOf(min: number[], max: number[], colour: string): Shape['draw'] {
  const [x0, y0, z0] = min as [number, number, number];
  const [x1, y1, z1] = max as [number, number, number];
  return (to) =>
    poly([iso(x0, y0, z0), iso(x1, y0, z0), iso(x1, y0, z1), iso(x0, y0, z1)], colour, to) +
    poly(
      [iso(x1, y0, z0), iso(x1, y1, z0), iso(x1, y1, z1), iso(x1, y0, z1)],
      shade(colour, -0.25),
      to,
    ) +
    poly(
      [iso(x0, y0, z1), iso(x1, y0, z1), iso(x1, y1, z1), iso(x0, y1, z1)],
      shade(colour, 0.2),
      to,
    );
}

function ellipseRing(cx: number, cy: number, z: number, rx: number, ry: number, n = 24): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    out.push(iso(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry, z));
  }
  return out;
}

function roundOf(min: number[], max: number[], colour: string, topScale: number): Shape['draw'] {
  const cx = (min[0]! + max[0]!) / 2;
  const cy = (min[1]! + max[1]!) / 2;
  const rx = (max[0]! - min[0]!) / 2;
  const ry = (max[1]! - min[1]!) / 2;
  const bottom = ellipseRing(cx, cy, min[2]!, rx, ry);
  const top = ellipseRing(cx, cy, max[2]!, rx * topScale, ry * topScale);
  return (to) => {
    // The side: the outline round both rings, as one shape under the top.
    const all = [...bottom, ...top];
    const hull = convexHull(all);
    return (
      poly(hull, shade(colour, -0.15), to) +
      (topScale > 0.02 ? poly(top, shade(colour, 0.2), to) : '')
    );
  };
}

function ballOf(min: number[], max: number[], colour: string): Shape['draw'] {
  const c = iso((min[0]! + max[0]!) / 2, (min[1]! + max[1]!) / 2, (min[2]! + max[2]!) / 2);
  const r = Math.max(max[0]! - min[0]!, max[1]! - min[1]!, max[2]! - min[2]!) / 2;
  return (to) => {
    const [x, y] = to(c);
    const [ex] = to([c[0] + r * 1.05, c[1]]);
    const R = r1(Math.abs(ex - x));
    return `<circle cx="${r1(x)}" cy="${r1(y)}" r="${R}" fill="${colour}"/><circle cx="${r1(x - R * 0.3)}" cy="${r1(y - R * 0.3)}" r="${r1(R * 0.45)}" fill="${shade(colour, 0.3)}" opacity="0.6"/>`;
  };
}

function outlineOf(p: Part, min: number[], max: number[], colour: string): Shape['draw'] {
  const rings = p.outline?.contours ?? [];
  const w = p.size[0];
  const d = p.size[1];
  const cx = (min[0]! + max[0]!) / 2;
  const cy = (min[1]! + max[1]!) / 2;
  const at = (ring: [number, number][], z: number): Pt[] =>
    ring.map(([x, y]) => iso(cx + (x - 0.5) * w, cy + (y - 0.5) * d, z));
  const path = (z: number, fill: string, to: (p: Pt) => Pt) =>
    `<path fill-rule="${p.outline?.fill === 'evenodd' ? 'evenodd' : 'nonzero'}" fill="${fill}" d="${rings
      .map(
        (ring) =>
          `M${at(ring, z)
            .map(to)
            .map(([x, y]) => `${r1(x)} ${r1(y)}`)
            .join('L')}Z`,
      )
      .join('')}"/>`;
  // Its sides as a few copies stepping up to its top: reads as a solid at a thumbnail's size.
  return (to) => {
    const steps = 4;
    let out = '';
    for (let i = 0; i < steps; i++)
      out += path(min[2]! + ((max[2]! - min[2]!) * i) / steps, shade(colour, -0.3), to);
    return out + path(max[2]!, shade(colour, 0.15), to);
  };
}

function convexHull(points: Pt[]): Pt[] {
  const pts = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: Pt, a: Pt, b: Pt) =>
    (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower: Pt[] = [];
  for (const p of pts) {
    while (lower.length >= 2 && cross(lower[lower.length - 2]!, lower[lower.length - 1]!, p) <= 0)
      lower.pop();
    lower.push(p);
  }
  const upper: Pt[] = [];
  for (const p of pts.reverse()) {
    while (upper.length >= 2 && cross(upper[upper.length - 2]!, upper[upper.length - 1]!, p) <= 0)
      upper.pop();
    upper.push(p);
  }
  return [...lower.slice(0, -1), ...upper.slice(0, -1)];
}

/** The model's sketch as SVG markup inside `rect`: the plate, then its solid parts back to front. */
export function modelSketchSvg(
  model: Model,
  rect: Rect,
  { dark = false }: { dark?: boolean } = {},
): string {
  const plate = plateOf(model);
  const hw = plate.width / 2;
  const hd = plate.depth / 2;
  const plateRing: Pt[] = [iso(-hw, -hd, 0), iso(hw, -hd, 0), iso(hw, hd, 0), iso(-hw, hd, 0)];
  const shapes: Shape[] = [];
  // What the sketch frames: the parts, or the plate when there are none.
  const reach: Pt[] = [];
  for (const p of model.parts) {
    if (p.hole || (p.shape === 'text' && !p.outline)) continue;
    const b = partBounds(p);
    const colour = /^#[0-9a-f]{6}$/i.test(p.colour) ? p.colour : '#9ca3af';
    const draw =
      p.shape === 'sphere'
        ? ballOf(b.min, b.max, colour)
        : ROUND.has(p.shape)
          ? roundOf(b.min, b.max, colour, p.shape === 'cone' ? (p.top ?? 0) : 1)
          : (p.shape === 'text' || p.shape === 'outline') && p.outline
            ? outlineOf(p, b.min, b.max, colour)
            : blockOf(b.min, b.max, colour);
    // Nearer the eye (front, right, up) draws later.
    shapes.push({ depth: (b.min[0] + b.max[0]) / 2 - (b.min[1] + b.max[1]) / 2 + b.min[2], draw });
    for (const x of [b.min[0], b.max[0]])
      for (const y of [b.min[1], b.max[1]])
        for (const z of [b.min[2], b.max[2]]) reach.push(iso(x, y, z));
  }
  shapes.sort((a, b) => a.depth - b.depth);
  if (!reach.length) reach.push(...plateRing);
  // Fit the plate and everything on it into the rect, a margin round it.
  const xs = reach.map((p) => p[0]);
  const ys = reach.map((p) => p[1]);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  const spanX = Math.max(1, Math.max(...xs) - minX);
  const spanY = Math.max(1, Math.max(...ys) - minY);
  const pad = shapes.length ? 0.16 : 0.08;
  const k = Math.min((rect.width * (1 - 2 * pad)) / spanX, (rect.height * (1 - 2 * pad)) / spanY);
  const ox = rect.x + (rect.width - spanX * k) / 2 - minX * k;
  const oy = rect.y + (rect.height - spanY * k) / 2 - minY * k;
  const to = ([x, y]: Pt): Pt => [ox + x * k, oy + y * k];
  // The sheet as it is: its surface's own colour, whatever the theme.
  const plateFill = SURFACES[surfaceOf(model)].colour;
  const plateLine = dark ? '#475569' : '#94a3b8';
  // The plate reaches past a close frame: clipped to the page.
  const clip = `lvd-sketch-${Math.round(rect.x)}-${Math.round(rect.y)}`;
  return (
    `<g data-model-sketch=""><clipPath id="${clip}"><rect x="${r1(rect.x)}" y="${r1(rect.y)}" width="${r1(rect.width)}" height="${r1(rect.height)}"/></clipPath>` +
    `<g clip-path="url(#${clip})">${poly(plateRing, plateFill, to, plateLine)}</g>` +
    shapes.map((s) => s.draw(to)).join('') +
    `</g>`
  );
}
