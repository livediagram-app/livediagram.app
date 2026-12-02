// Reading a stored or received model defensively (docs/specs/032-model/model-pages.md): what is valid is kept, numbers
// are clamped into their ranges, and anything else is dropped, so a peer, an agent or an old save can never hand
// the builder a part it cannot build.
import { isMeshId } from './mesh';
import {
  FINISHES,
  FINISH_DEPTH_MAX,
  FINISH_DEPTH_MIN,
  FINISH_SPACING_MAX,
  FINISH_SPACING_MIN,
  MODEL_MAX_PARTS,
  OUTLINE_CONTOURS_MAX,
  OUTLINE_POINTS_MAX,
  PART_AT_MAX,
  PART_ID_MAX,
  PART_NAME_MAX,
  PART_SHAPES,
  PART_SIDES_MAX,
  PART_SIDES_MIN,
  PART_SIZE_MAX,
  PART_SIZE_MIN,
  PART_TEXT_MAX,
  PLATES,
  SURFACES,
  takesFinishOn,
  FINISHES_MAX,
  type PartFinish,
  type Model,
  type Outline,
  type Part,
  type PartShape,
  type PlateId,
  type SurfaceId,
  type Vec3,
} from './model';

const isRecord = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === 'object' && !Array.isArray(v);

const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Rounded to 0.001: the stored precision of every length. */
export const roundMm = (v: number) => Math.round(v * 1000) / 1000;

function vec3(v: unknown, lo: number, hi: number): Vec3 | undefined {
  if (!Array.isArray(v) || v.length !== 3) return undefined;
  const [x, y, z] = v as unknown[];
  if (!finite(x) || !finite(y) || !finite(z)) return undefined;
  return [roundMm(clamp(x, lo, hi)), roundMm(clamp(y, lo, hi)), roundMm(clamp(z, lo, hi))];
}

/** Degrees into -180..180, rounded to 0.01. */
export function normalDegrees(d: number): number {
  let a = d % 360;
  if (a > 180) a -= 360;
  if (a <= -180) a += 360;
  return Math.round(a * 100) / 100 || 0;
}

const isShape = (v: unknown): v is PartShape =>
  typeof v === 'string' && (PART_SHAPES as readonly string[]).includes(v);

export const isPlateId = (v: unknown): v is PlateId =>
  typeof v === 'string' && Object.hasOwn(PLATES, v);

export const isSurfaceId = (v: unknown): v is SurfaceId =>
  typeof v === 'string' && Object.hasOwn(SURFACES, v);

const HEX = /^#[0-9a-f]{6}$/;
export const isHex = (v: unknown): v is string => typeof v === 'string' && HEX.test(v);

export const isPartId = (v: unknown): v is string =>
  typeof v === 'string' && v.length > 0 && v.length <= PART_ID_MAX && /^[\w-]+$/.test(v);

function text(v: unknown, max: number): string | undefined {
  if (typeof v !== 'string') return undefined;
  const t = [...v.trim()].slice(0, max).join('');
  return t || undefined;
}

/** A stored outline, its points clamped into the unit square; undefined past the caps or with no contour of three
 *  points or more. */
export function parseOutline(v: unknown): Outline | undefined {
  if (!isRecord(v) || !Array.isArray(v.contours)) return undefined;
  if (v.contours.length > OUTLINE_CONTOURS_MAX) return undefined;
  let points = 0;
  const contours: [number, number][][] = [];
  for (const c of v.contours) {
    if (!Array.isArray(c)) continue;
    const ring: [number, number][] = [];
    for (const p of c) {
      if (!Array.isArray(p) || p.length !== 2 || !finite(p[0]) || !finite(p[1])) continue;
      ring.push([
        Math.round(clamp(p[0], 0, 1) * 1e5) / 1e5,
        Math.round(clamp(p[1], 0, 1) * 1e5) / 1e5,
      ]);
    }
    points += ring.length;
    if (points > OUTLINE_POINTS_MAX) return undefined;
    if (ring.length >= 3) contours.push(ring);
  }
  if (contours.length === 0) return undefined;
  return { contours, fill: v.fill === 'evenodd' ? 'evenodd' : 'nonzero' };
}

/** A stored part, or undefined when it has no valid id, shape, size or place (or is a drawing with no outline).
 *  Settings its shape does not take are dropped. A text part may wait for its outline (an agent's: the editor draws
 *  its words the first time it opens; `needsOutline`). */
export function parsePart(v: unknown): Part | undefined {
  if (!isRecord(v) || !isPartId(v.id) || !isShape(v.shape)) return undefined;
  const size = vec3(v.size, PART_SIZE_MIN, PART_SIZE_MAX);
  const at = vec3(v.at, -PART_AT_MAX, PART_AT_MAX);
  if (!size || !at) return undefined;
  const shape = v.shape;
  const outline = shape === 'text' || shape === 'outline' ? parseOutline(v.outline) : undefined;
  if (shape === 'outline' && !outline) return undefined;
  if (shape === 'mesh' && !isMeshId(v.mesh)) return undefined;
  const turnRaw = vec3(v.turn, -1e6, 1e6);
  const turn = turnRaw ? (turnRaw.map(normalDegrees) as Vec3) : undefined;
  const part: Part = {
    id: v.id,
    shape,
    size,
    at,
    ...(turn && turn.some((d) => d !== 0) ? { turn } : {}),
    ...(v.hole === true ? { hole: true as const } : {}),
    ...(v.locked === true ? { locked: true as const } : {}),
    colour: isHex(v.colour) ? v.colour : '#9ca3af',
    ...(isPartId(v.group) ? { group: v.group } : {}),
  };
  const name = text(v.name, PART_NAME_MAX);
  if (name) part.name = name;
  const minSide = Math.min(size[0], size[1]);
  if (shape === 'box' && finite(v.radius) && v.radius > 0)
    part.radius = roundMm(clamp(v.radius, 0, Math.min(minSide, size[2]) / 2));
  if ((shape === 'cylinder' || shape === 'cone' || shape === 'pyramid') && finite(v.sides))
    part.sides = Math.round(clamp(v.sides, PART_SIDES_MIN, PART_SIDES_MAX));
  if (shape === 'cone' && finite(v.top) && v.top > 0)
    part.top = Math.round(clamp(v.top, 0, 1) * 100) / 100;
  if ((shape === 'tube' || shape === 'box') && finite(v.wall))
    part.wall = roundMm(clamp(v.wall, PART_SIZE_MIN, minSide / 2));
  if (shape === 'torus' && finite(v.thickness))
    part.thickness = roundMm(clamp(v.thickness, PART_SIZE_MIN, minSide / 2));
  if (shape === 'text') {
    part.text = text(v.text, PART_TEXT_MAX) ?? 'Text';
    if (typeof v.font === 'string' && v.font.length <= 40) part.font = v.font;
    if (v.flip === true) part.flip = true;
  }
  if (outline) part.outline = outline;
  if (shape === 'mesh') part.mesh = v.mesh as string;
  if (Array.isArray(v.finishes)) {
    const finishes = v.finishes.flatMap((f) => finishOf(part, f)).slice(0, FINISHES_MAX);
    if (finishes.length) part.finishes = finishes;
  }
  return part;
}

/** One finish as stored, or none when it is not one part `part` takes. */
function finishOf(part: Part, v: unknown): PartFinish[] {
  if (!v || typeof v !== 'object') return [];
  const f = v as Record<string, unknown>;
  if (typeof f.kind !== 'string' || f.kind === 'smooth' || !Object.hasOwn(FINISHES, f.kind))
    return [];
  const kind = f.kind as PartFinish['kind'];
  const on = f.on === 'top' ? 'top' : 'sides';
  if (!takesFinishOn(part, kind, on)) return [];
  const out: PartFinish = { kind, on };
  if (finite(f.depth)) out.depth = roundMm(clamp(f.depth, FINISH_DEPTH_MIN, FINISH_DEPTH_MAX));
  if (finite(f.spacing))
    out.spacing = roundMm(clamp(f.spacing, FINISH_SPACING_MIN, FINISH_SPACING_MAX));
  if (f.direction === 'level' || f.direction === 'slant') out.direction = f.direction;
  return [out];
}

/** Whether a part is text still waiting for its outline (nothing is built for it until it has one). */
export const needsOutline = (p: Pick<Part, 'shape' | 'outline'>): boolean =>
  p.shape === 'text' && !p.outline;

/** A stored model: its readable parts (the first of a repeated id kept, at most the cap) and its plate. */
export function parseModel(v: unknown): Model {
  const parts: Part[] = [];
  const seen = new Set<string>();
  const raw = isRecord(v) && Array.isArray(v.parts) ? v.parts : [];
  for (const r of raw) {
    if (parts.length >= MODEL_MAX_PARTS) break;
    const p = parsePart(r);
    if (!p || seen.has(p.id)) continue;
    seen.add(p.id);
    parts.push(p);
  }
  const plate = isRecord(v) && isPlateId(v.plate) && v.plate !== 'bambu' ? v.plate : undefined;
  const surface = isRecord(v) && isSurfaceId(v.surface) ? v.surface : undefined;
  return { parts, ...(plate ? { plate } : {}), ...(surface ? { surface } : {}) };
}

/** A tab's models by page id, each read defensively; a tab without any answers {}. */
export function modelsOf(tab: { models?: unknown } | undefined): Record<string, Model> {
  const raw = tab?.models;
  if (!isRecord(raw)) return {};
  const out: Record<string, Model> = {};
  for (const [pageId, m] of Object.entries(raw))
    if (pageId.length > 0 && pageId.length <= 200) out[pageId] = parseModel(m);
  return out;
}
