// A model's changes as ops (docs/specs/032-model/model-pages.md "Collaboration"): what changed from one model to the
// next, part by part, applied by part id so two people changing different parts both keep their changes, and the
// later edit wins on the same part.
import { MODEL_MAX_PARTS, type Model, type Part, type PlateId, type SurfaceId } from './model';
import { isPartId, isPlateId, isSurfaceId, parsePart } from './parse';

export type ModelOp =
  // `after`: the id of the part before it at the sender (null: first), so a new part lands in the same place.
  | { op: 'put'; part: Part; after?: string | null }
  | { op: 'remove'; id: string }
  | { op: 'order'; ids: string[] }
  // The plate and its surface (absent: the plate's own), together, so a change of printer and of surface is one.
  | { op: 'plate'; plate: PlateId; surface?: SurfaceId };

const same = (a: Part, b: Part) => a === b || JSON.stringify(a) === JSON.stringify(b);

/** The ops from `before` to `after` (`before` absent: everything is new). */
export function diffModel(before: Model | undefined, after: Model): ModelOp[] {
  const ops: ModelOp[] = [];
  if (
    (before?.plate ?? 'bambu') !== (after.plate ?? 'bambu') ||
    (before?.surface ?? null) !== (after.surface ?? null) ||
    (!before && (after.plate || after.surface))
  )
    ops.push({
      op: 'plate',
      plate: after.plate ?? 'bambu',
      ...(after.surface ? { surface: after.surface } : {}),
    });
  const was = new Map((before?.parts ?? []).map((p) => [p.id, p]));
  const now = new Set(after.parts.map((p) => p.id));
  for (const p of before?.parts ?? []) if (!now.has(p.id)) ops.push({ op: 'remove', id: p.id });
  after.parts.forEach((p, i) => {
    const prev = was.get(p.id);
    if (prev && same(prev, p)) return;
    ops.push({ op: 'put', part: p, after: i > 0 ? after.parts[i - 1]!.id : null });
  });
  const beforeOrder = (before?.parts ?? []).map((p) => p.id).filter((id) => now.has(id));
  const afterOrder = after.parts.map((p) => p.id).filter((id) => was.has(id));
  if (beforeOrder.join() !== afterOrder.join())
    ops.push({ op: 'order', ids: after.parts.map((p) => p.id) });
  return ops;
}

/** `ids` as the parts' order; a part they do not name keeps its place after the named part before it. */
function reorder(parts: readonly Part[], ids: readonly string[]): Part[] {
  const byId = new Map(parts.map((p) => [p.id, p]));
  const named = ids.filter((id, i) => byId.has(id) && ids.indexOf(id) === i);
  const namedSet = new Set(named);
  const riders = new Map<string | null, Part[]>();
  let lastNamed: string | null = null;
  for (const p of parts) {
    if (namedSet.has(p.id)) {
      lastNamed = p.id;
      continue;
    }
    const list = riders.get(lastNamed) ?? [];
    list.push(p);
    riders.set(lastNamed, list);
  }
  const out: Part[] = [...(riders.get(null) ?? [])];
  for (const id of named) {
    out.push(byId.get(id)!);
    out.push(...(riders.get(id) ?? []));
  }
  return out;
}

/** The model with the ops applied in order. A put past the part cap is dropped. */
export function applyModelOps(model: Model, ops: readonly ModelOp[]): Model {
  let next: Model = model;
  for (const op of ops) {
    switch (op.op) {
      case 'plate': {
        const { plate: _plate, surface: _surface, ...rest } = next;
        void _plate;
        void _surface;
        next = {
          ...rest,
          ...(op.plate === 'bambu' ? {} : { plate: op.plate }),
          ...(op.surface ? { surface: op.surface } : {}),
        };
        break;
      }
      case 'put': {
        const at = next.parts.findIndex((p) => p.id === op.part.id);
        const parts = [...next.parts];
        if (at >= 0) parts[at] = op.part;
        else {
          if (parts.length >= MODEL_MAX_PARTS) break;
          const before = op.after ? parts.findIndex((p) => p.id === op.after) : -1;
          if (op.after === null) parts.unshift(op.part);
          else if (before >= 0) parts.splice(before + 1, 0, op.part);
          else parts.push(op.part);
        }
        next = { ...next, parts };
        break;
      }
      case 'remove':
        if (next.parts.some((p) => p.id === op.id))
          next = { ...next, parts: next.parts.filter((p) => p.id !== op.id) };
        break;
      case 'order':
        next = { ...next, parts: reorder(next.parts, op.ids) };
        break;
    }
  }
  return next;
}

// The most ops one frame is read with.
const MAX_OPS = MODEL_MAX_PARTS * 2 + 2;

/** The ops a frame carries, read defensively: undefined when any is malformed (the receiver changes nothing). */
export function parseModelOps(v: unknown): ModelOp[] | undefined {
  if (!Array.isArray(v) || v.length > MAX_OPS) return undefined;
  const out: ModelOp[] = [];
  for (const raw of v) {
    if (typeof raw !== 'object' || raw === null) return undefined;
    const o = raw as Record<string, unknown>;
    switch (o.op) {
      case 'put': {
        const part = parsePart(o.part);
        if (!part) return undefined;
        const after = o.after === null ? null : isPartId(o.after) ? o.after : undefined;
        out.push(after === undefined ? { op: 'put', part } : { op: 'put', part, after });
        break;
      }
      case 'remove':
        if (!isPartId(o.id)) return undefined;
        out.push({ op: 'remove', id: o.id });
        break;
      case 'order':
        if (!Array.isArray(o.ids) || o.ids.length > MODEL_MAX_PARTS * 2 || !o.ids.every(isPartId))
          return undefined;
        out.push({ op: 'order', ids: o.ids });
        break;
      case 'plate':
        if (!isPlateId(o.plate)) return undefined;
        out.push({
          op: 'plate',
          plate: o.plate,
          ...(isSurfaceId(o.surface) ? { surface: o.surface } : {}),
        });
        break;
      default:
        return undefined;
    }
  }
  return out;
}

// One frame's most characters: a model of long text parts splits into several frames.
export const MODEL_FRAME_CHARS = 200_000;

/** The ops in frames of at most MODEL_FRAME_CHARS characters each (one op larger than that is a frame alone). */
export function modelOpFrames(ops: readonly ModelOp[]): ModelOp[][] {
  const frames: ModelOp[][] = [];
  let frame: ModelOp[] = [];
  let chars = 0;
  for (const op of ops) {
    const size = JSON.stringify(op).length;
    if (frame.length > 0 && chars + size > MODEL_FRAME_CHARS) {
      frames.push(frame);
      frame = [];
      chars = 0;
    }
    frame.push(op);
    chars += size;
  }
  if (frame.length > 0) frames.push(frame);
  return frames;
}
