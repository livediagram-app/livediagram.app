// The 3D tools' edits (docs/specs/032-model/model-pages.md "The 3D tools", "Parts, holes and groups"): each a pure
// change from one model to the next, by the selected part ids, so the editor, an agent and the tests share one
// rule. A selection always takes whole groups.
import {
  MODEL_MAX_PARTS,
  MODEL_PALETTE,
  PLATES,
  SMOOTH_SIDES,
  plateOf,
  type Model,
  type Part,
  type PartShape,
  type PlateId,
  type SurfaceId,
  type Vec3,
} from './model';
import {
  apply3,
  mul3,
  partBounds,
  partCentre,
  turnMatrix,
  turnOf,
  unionBox,
  type Box3,
  type Mat3,
} from './geometry';
import { parsePart, roundMm } from './parse';

/** Where a part's mesh reaches, when the builder knows it exactly; else its turned box. */
export type BoundsOf = (part: Part) => Box3;
const boxBounds: BoundsOf = (p) => partBounds(p);

/** A new part id, never one in `taken`. */
export function newPartId(taken: Iterable<string> = []): string {
  const used = new Set(taken);
  let id: string;
  do id = `pt-${crypto.randomUUID().replace(/-/g, '').slice(0, 10)}`;
  while (used.has(id));
  return id;
}

// The colours new parts take in turn: the palette's brightest first.
const NEW_PART_COLOURS = ['Blue', 'Orange', 'Green', 'Purple', 'Red', 'Yellow', 'Cyan', 'Pink'].map(
  (n) => MODEL_PALETTE.find((c) => c.name === n)!.hex,
);

/** The colour the next new part takes. */
export function nextColour(model: Model): string {
  return NEW_PART_COLOURS[model.parts.length % NEW_PART_COLOURS.length]!;
}

/** A new shape's size and settings (docs/specs/032-model/model-pages.md "The 3D tools"): 20 mm across. */
export function shapeDefaults(shape: PartShape): Pick<Part, 'size'> & Partial<Part> {
  switch (shape) {
    case 'cylinder':
      return { size: [20, 20, 20], sides: SMOOTH_SIDES };
    case 'cone':
      return { size: [20, 20, 20], sides: SMOOTH_SIDES };
    case 'pyramid':
      return { size: [20, 20, 20], sides: 4 };
    case 'torus':
      return { size: [20, 20, 6], thickness: 3 };
    case 'tube':
      return { size: [20, 20, 20], wall: 2 };
    case 'text':
    case 'outline':
      return { size: [40, 40, 5] };
    default:
      return { size: [20, 20, 20] };
  }
}

/** The ids with every part of their groups. */
export function withGroups(model: Model, ids: Iterable<string>): Set<string> {
  const want = new Set(ids);
  const groups = new Set(model.parts.filter((p) => want.has(p.id) && p.group).map((p) => p.group!));
  for (const p of model.parts) if (p.group && groups.has(p.group)) want.add(p.id);
  return new Set(model.parts.filter((p) => want.has(p.id)).map((p) => p.id));
}

/** The units a selection moves as: each group, and each part alone. */
export function unitsOf(model: Model, ids: Iterable<string>): Part[][] {
  const sel = withGroups(model, ids);
  const units = new Map<string, Part[]>();
  for (const p of model.parts) {
    if (!sel.has(p.id)) continue;
    const key = p.group ? `g:${p.group}` : `p:${p.id}`;
    const list = units.get(key) ?? [];
    list.push(p);
    units.set(key, list);
  }
  return [...units.values()];
}

/** The selection's bounds (its solids and holes). */
export function selectionBounds(
  model: Model,
  ids: Iterable<string>,
  boundsOf: BoundsOf = boxBounds,
): Box3 | null {
  const sel = withGroups(model, ids);
  return unionBox(model.parts.filter((p) => sel.has(p.id)).map(boundsOf));
}

// Each part re-read, so an edit never stores a value out of range.
function clean(p: Part): Part {
  return parsePart(p) ?? p;
}

function mapSelected(model: Model, ids: Iterable<string>, fn: (p: Part) => Part): Model {
  const sel = withGroups(model, ids);
  let changed = false;
  const parts = model.parts.map((p) => {
    if (!sel.has(p.id)) return p;
    const next = clean(fn(p));
    if (JSON.stringify(next) !== JSON.stringify(p)) changed = true;
    return next;
  });
  return changed ? { ...model, parts } : model;
}

/** The model with a new part of `shape` (its defaults under `fields`), its centre at `x`, `y`, on the plate. Null
 *  at the part cap. */
export function addPart(
  model: Model,
  shape: PartShape,
  fields: Partial<Part> = {},
  x = 0,
  y = 0,
): { model: Model; id: string } | null {
  if (model.parts.length >= MODEL_MAX_PARTS) return null;
  const id = newPartId(model.parts.map((p) => p.id));
  const part = parsePart({
    ...shapeDefaults(shape),
    colour: nextColour(model),
    ...fields,
    id,
    shape,
    at: [roundMm(x), roundMm(y), 0],
  });
  if (!part) return null;
  return { model: { ...model, parts: [...model.parts, part] }, id };
}

/** Where a part landing on `footprint` (its box on the plate) rests: on top of the highest solid already under it,
 *  else on the plate. Holes are not something to stand on. */
export function landingHeight(model: Model, footprint: Box3, boundsOf: BoundsOf): number {
  let z = 0;
  for (const p of model.parts) {
    if (p.hole) continue;
    const b = boundsOf(p);
    const overlaps =
      b.min[0] < footprint.max[0] &&
      b.max[0] > footprint.min[0] &&
      b.min[1] < footprint.max[1] &&
      b.max[1] > footprint.min[1];
    if (overlaps && b.max[2] > z) z = b.max[2];
  }
  return roundMm(z);
}

/** Locks the selection (`locked`), or frees it. */
export function setLocked(model: Model, ids: Iterable<string>, locked: boolean): Model {
  return mapSelected(model, ids, (p) => {
    if (locked) return { ...p, locked: true };
    const { locked: _drop, ...rest } = p;
    void _drop;
    return rest;
  });
}

/** An edit's result with every part locked before it put back as it was (docs/specs/032-model/model-pages.md
 *  "Locking"): in its place in the order, whatever the edit did to it, moved, restyled or deleted. Only its own
 *  `locked` may change, so Unlock goes through (and nothing else of it in that edit). */
export function keepLocked(before: Model, after: Model): Model {
  const locked = before.parts.filter((p) => p.locked);
  if (!locked.length) return after;
  const was = new Map(locked.map((p) => [p.id, p]));
  let changed = false;
  const parts = after.parts.map((p) => {
    const old = was.get(p.id);
    if (!old) return p;
    was.delete(p.id);
    if (p === old) return p;
    changed = true;
    if (p.locked) return old;
    // Unlocked: freed, and nothing else of it changes in the same edit.
    const { locked: _drop, ...free } = old;
    void _drop;
    return free;
  });
  // Deleted: back where it stood.
  for (const old of was.values()) {
    changed = true;
    const i = before.parts.indexOf(old);
    parts.splice(Math.min(i, parts.length), 0, old);
  }
  return changed ? { ...after, parts } : after;
}

/** Turns the selection into holes (`hole`), or solid. */
export function setHole(model: Model, ids: Iterable<string>, hole: boolean): Model {
  return mapSelected(model, ids, (p) => {
    if (hole) return { ...p, hole: true };
    const { hole: _drop, ...rest } = p;
    void _drop;
    return rest;
  });
}

/** Each selected part's fields set to `patch` (a field set to undefined is cleared). */
export function patchParts(
  model: Model,
  ids: Iterable<string>,
  patch: Partial<Omit<Part, 'id'>>,
): Model {
  return mapSelected(model, ids, (p) => {
    const next: Record<string, unknown> = { ...p, ...patch };
    for (const [k, v] of Object.entries(patch)) if (v === undefined) delete next[k];
    return next as Part;
  });
}

/** Joins the selection into one group (its parts' groups joined in; groups never nest). */
export function groupParts(model: Model, ids: Iterable<string>): Model {
  const sel = withGroups(model, ids);
  if (sel.size < 2) return model;
  const group = newPartId([
    ...model.parts.map((p) => p.id),
    ...model.parts.flatMap((p) => p.group ?? []),
  ]);
  return { ...model, parts: model.parts.map((p) => (sel.has(p.id) ? { ...p, group } : p)) };
}

/** Each part of the selected groups alone again. */
export function ungroupParts(model: Model, ids: Iterable<string>): Model {
  const sel = withGroups(model, ids);
  if (!model.parts.some((p) => sel.has(p.id) && p.group)) return model;
  return {
    ...model,
    parts: model.parts.map((p) => {
      if (!sel.has(p.id) || !p.group) return p;
      const { group: _drop, ...rest } = p;
      void _drop;
      return rest;
    }),
  };
}

/** The selection removed. */
export function removeParts(model: Model, ids: Iterable<string>): Model {
  const sel = withGroups(model, ids);
  if (sel.size === 0) return model;
  return { ...model, parts: model.parts.filter((p) => !sel.has(p.id)) };
}

// The gap between a copy and what it was copied from, mm.
const COPY_GAP = 5;

/** Where a copy of the selection goes: just beside it, clear of it, on the plate where there is room (to the right,
 *  then the left, behind, in front), else to the right. */
export function besideOffset(
  model: Model,
  ids: Iterable<string>,
  boundsOf: BoundsOf = boxBounds,
): Vec3 {
  const b = selectionBounds(model, ids, boundsOf);
  if (!b) return [10, 0, 0];
  const p = plateOf(model);
  const w = roundMm(b.max[0] - b.min[0] + COPY_GAP);
  const d = roundMm(b.max[1] - b.min[1] + COPY_GAP);
  if (b.max[0] + w <= p.width / 2) return [w, 0, 0];
  if (b.min[0] - w >= -p.width / 2) return [-w, 0, 0];
  if (b.max[1] + d <= p.depth / 2) return [0, d, 0];
  if (b.min[1] - d >= -p.depth / 2) return [0, -d, 0];
  return [w, 0, 0];
}

/** How far to slide new parts (`ids`) so they stand clear of the rest of the model, as a slicer places a second object:
 *  nothing when they overlap nothing on the plate; else just beside everything else (to the right where the plate has
 *  room, then the left, behind, in front), else to the right. */
export function clearSpot(
  model: Model,
  ids: Iterable<string>,
  boundsOf: BoundsOf = boxBounds,
): Vec3 {
  const own = withGroups(model, ids);
  const b = selectionBounds(model, own, boundsOf);
  const rest = unionBox(model.parts.filter((p) => !own.has(p.id)).map(boundsOf));
  if (!b || !rest) return [0, 0, 0];
  const apart =
    b.max[0] <= rest.min[0] ||
    b.min[0] >= rest.max[0] ||
    b.max[1] <= rest.min[1] ||
    b.min[1] >= rest.max[1];
  if (apart) return [0, 0, 0];
  const p = plateOf(model);
  const w = b.max[0] - b.min[0];
  const d = b.max[1] - b.min[1];
  const right = roundMm(rest.max[0] + COPY_GAP - b.min[0]);
  const left = roundMm(rest.min[0] - COPY_GAP - b.max[0]);
  const back = roundMm(rest.max[1] + COPY_GAP - b.min[1]);
  const front = roundMm(rest.min[1] - COPY_GAP - b.max[1]);
  if (rest.max[0] + COPY_GAP + w <= p.width / 2) return [right, 0, 0];
  if (rest.min[0] - COPY_GAP - w >= -p.width / 2) return [left, 0, 0];
  if (rest.max[1] + COPY_GAP + d <= p.depth / 2) return [0, back, 0];
  if (rest.min[1] - COPY_GAP - d >= -p.depth / 2) return [0, front, 0];
  return [right, 0, 0];
}

/** A copy of the selection `offset` away, its groups copied as new groups, after the last part copied. Null when
 *  the copies would pass the part cap. */
export function duplicateParts(
  model: Model,
  ids: Iterable<string>,
  offset: Vec3 = [10, 0, 0],
): { model: Model; ids: string[] } | null {
  const sel = withGroups(model, ids);
  if (sel.size === 0) return { model, ids: [] };
  if (model.parts.length + sel.size > MODEL_MAX_PARTS) return null;
  const taken = new Set([
    ...model.parts.map((p) => p.id),
    ...model.parts.flatMap((p) => p.group ?? []),
  ]);
  const groupIds = new Map<string, string>();
  const copies: Part[] = [];
  for (const p of model.parts) {
    if (!sel.has(p.id)) continue;
    const id = newPartId(taken);
    taken.add(id);
    let group: string | undefined;
    if (p.group) {
      group = groupIds.get(p.group);
      if (!group) {
        group = newPartId(taken);
        taken.add(group);
        groupIds.set(p.group, group);
      }
    }
    copies.push(
      clean({
        ...p,
        id,
        ...(group ? { group } : {}),
        at: [p.at[0] + offset[0], p.at[1] + offset[1], p.at[2] + offset[2]],
      }),
    );
  }
  const last = Math.max(...model.parts.map((p, i) => (sel.has(p.id) ? i : -1)));
  const parts = [...model.parts];
  parts.splice(last + 1, 0, ...copies);
  return { model: { ...model, parts }, ids: copies.map((p) => p.id) };
}

/** The selection moved by `delta` mm. */
export function moveParts(model: Model, ids: Iterable<string>, delta: Vec3): Model {
  if (delta.every((d) => d === 0)) return model;
  return mapSelected(model, ids, (p) => ({
    ...p,
    at: [p.at[0] + delta[0], p.at[1] + delta[1], p.at[2] + delta[2]],
  }));
}

const REFLECT_X: Mat3 = [-1, 0, 0, 0, 1, 0, 0, 0, 1];
const REFLECT_Y: Mat3 = [1, 0, 0, 0, -1, 0, 0, 0, 1];
const REFLECT_Z: Mat3 = [1, 0, 0, 0, 1, 0, 0, 0, -1];
const reflectAxis = (axis: 0 | 1 | 2): Mat3 =>
  [axis === 0 ? -1 : 1, 0, 0, 0, axis === 1 ? -1 : 1, 0, 0, 0, axis === 2 ? -1 : 1] as Mat3;

// The local reflections a part's shape is its own mirror under: across X (x to -x), Y and Z. A polygon of odd sides
// points to +Y, so it is its own mirror across X only; a cone, pyramid and wedge are not upside down; a wedge ramps
// along X; an extrusion is under none (its outline is reflected instead).
function selfMirrors(p: Part): Mat3[] {
  switch (p.shape) {
    case 'wedge':
      return [REFLECT_Y];
    case 'text':
    case 'outline':
      return [];
    case 'cylinder':
    case 'cone':
    case 'pyramid': {
      const even = (p.sides ?? (p.shape === 'pyramid' ? 4 : SMOOTH_SIDES)) % 2 === 0;
      return [
        REFLECT_X,
        ...(even ? [REFLECT_Y] : []),
        ...(p.shape === 'cylinder' ? [REFLECT_Z] : []),
      ];
    }
    default:
      return [REFLECT_X, REFLECT_Y, REFLECT_Z];
  }
}

const turnSize = (t: Vec3) => Math.abs(t[0]) + Math.abs(t[1]) + Math.abs(t[2]);

/** The selection mirrored across `axis` (0 X, 1 Y, 2 Z) through its bounds' centre. A part whose shape is its own
 *  mirror under a local reflection F keeps its shape and turns by M · R · F (the smallest such turn); an extrusion is
 *  turned by M · R · Fy and its outline reflected across its own Y (text remembers it is flipped). */
export function mirrorParts(
  model: Model,
  ids: Iterable<string>,
  axis: 0 | 1 | 2,
  boundsOf: BoundsOf = boxBounds,
): Model {
  const box = selectionBounds(model, ids, boundsOf);
  if (!box) return model;
  const mid = (box.min[axis] + box.max[axis]) / 2;
  const m = reflectAxis(axis);
  return mapSelected(model, ids, (p) => {
    const c = partCentre(p);
    c[axis] = 2 * mid - c[axis];
    const own = selfMirrors(p);
    const turns = (own.length ? own : [REFLECT_Y]).map((f) =>
      turnOf(mul3(m, mul3(turnMatrix(p.turn), f))),
    );
    const turn = turns.reduce((a, b) => (turnSize(b) < turnSize(a) ? b : a));
    const next: Part = { ...p, at: [c[0], c[1], c[2] - p.size[2] / 2] };
    if (turn.some((d) => d !== 0)) next.turn = turn;
    else delete next.turn;
    if (own.length === 0) {
      if (p.shape === 'text') {
        if (p.flip) delete next.flip;
        else next.flip = true;
      }
      if (p.outline)
        next.outline = {
          ...p.outline,
          contours: p.outline.contours.map((ring) =>
            ring.map(([x, y]) => [x, 1 - y] as [number, number]),
          ),
        };
    }
    return next;
  });
}

export type AlignAt = 'min' | 'mid' | 'max';

/** Each unit of the selection (a group, a part alone) moved so its bounds' `at` on `axis` meets the selection's. */
export function alignParts(
  model: Model,
  ids: Iterable<string>,
  axis: 0 | 1 | 2,
  at: AlignAt,
  boundsOf: BoundsOf = boxBounds,
): Model {
  const units = unitsOf(model, ids);
  const own = unionBox(units.flat().map(boundsOf));
  if (!own) return model;
  // Several units line up against the selection's bounds; one alone, against the plate (its edges and middle on X
  // and Y; on Z, its bottom on the plate, there being no plate top to meet).
  let all = own;
  if (units.length < 2) {
    if (axis === 2 && at !== 'min') return model;
    const p = plateOf(model);
    all = { min: [-p.width / 2, -p.depth / 2, 0], max: [p.width / 2, p.depth / 2, 0] };
  }
  const target =
    at === 'min'
      ? all.min[axis]
      : at === 'max'
        ? all.max[axis]
        : (all.min[axis] + all.max[axis]) / 2;
  let next = model;
  for (const unit of units) {
    const b = unionBox(unit.map(boundsOf))!;
    const now =
      at === 'min' ? b.min[axis] : at === 'max' ? b.max[axis] : (b.min[axis] + b.max[axis]) / 2;
    const delta: Vec3 = [0, 0, 0];
    delta[axis] = target - now;
    next = moveParts(next, [unit[0]!.id], delta);
  }
  return next;
}

/** Each unit of the selection moved up or down so its lowest point is on the plate. */
export function dropToPlate(
  model: Model,
  ids: Iterable<string>,
  boundsOf: BoundsOf = boxBounds,
): Model {
  let next = model;
  for (const unit of unitsOf(model, ids)) {
    const b = unionBox(unit.map(boundsOf))!;
    next = moveParts(next, [unit[0]!.id], [0, 0, -b.min[2]]);
  }
  return next;
}

/** A size factor held so the selection grows no wider or deeper than the plate (it would not print there): an axis
 *  that would pass the plate's side reaches it at most, all three together while they keep proportion. Shrinking, and
 *  a selection already past the plate, are free. */
export function plateFit(
  model: Model,
  ids: Iterable<string>,
  factor: Vec3,
  boundsOf: BoundsOf = boxBounds,
): Vec3 {
  const b = selectionBounds(model, ids, boundsOf);
  if (!b) return factor;
  const p = plateOf(model);
  const most = [p.width, p.depth].map((side, i) => {
    const now = b.max[i]! - b.min[i]!;
    const f = factor[i]!;
    return f > 1 && now * f > side + 1e-6 ? Math.max(1, side / now) : f;
  });
  if (factor[0] === factor[1] && factor[1] === factor[2]) {
    const k = Math.min(most[0]!, most[1]!, factor[0]);
    return [k, k, k];
  }
  return [most[0]!, most[1]!, factor[2]];
}

/** The selection sized by `factor` on each world axis about `pivot` (the gizmo's Size, a group's size in the Part
 *  panel). Exact for parts turned by quarter turns; a part turned otherwise takes the nearest size along its own
 *  axes. */
export function scaleParts(model: Model, ids: Iterable<string>, given: Vec3, pivot: Vec3): Model {
  const list = [...ids];
  const factor = plateFit(model, list, given);
  if (factor.every((f) => f === 1)) return model;
  return mapSelected(model, list, (p) => {
    const r = turnMatrix(p.turn);
    // Each local axis's stretch: the length of the world factor along that axis.
    const size = p.size.map((s, i) => {
      const axisWorld = apply3(r, [i === 0 ? 1 : 0, i === 1 ? 1 : 0, i === 2 ? 1 : 0]);
      const k = Math.hypot(
        axisWorld[0] * factor[0],
        axisWorld[1] * factor[1],
        axisWorld[2] * factor[2],
      );
      return s * k;
    }) as Vec3;
    const c = partCentre(p);
    const nc = c.map((v, i) => pivot[i]! + (v - pivot[i]!) * factor[i]!) as Vec3;
    const scaled: Part = { ...p, size, at: [nc[0], nc[1], nc[2] - size[2] / 2] };
    // Settings in mm follow the smaller of the sides they live in; a wall keeps its thickness (2 mm stays 2 mm).
    const k = Math.min(size[0] / p.size[0], size[1] / p.size[1]);
    if (p.thickness) scaled.thickness = p.thickness * k;
    if (p.radius) scaled.radius = p.radius * Math.min(k, size[2] / p.size[2]);
    return scaled;
  });
}

/** The selection turned by `turn` (degrees about X, then Y, then Z, fixed axes) about `pivot`. */
export function turnParts(model: Model, ids: Iterable<string>, turn: Vec3, pivot: Vec3): Model {
  if (turn.every((d) => d === 0)) return model;
  const by = turnMatrix(turn);
  return mapSelected(model, ids, (p) => {
    const c = partCentre(p);
    const off = apply3(by, [c[0] - pivot[0], c[1] - pivot[1], c[2] - pivot[2]]);
    const next: Part = {
      ...p,
      at: [pivot[0] + off[0], pivot[1] + off[1], pivot[2] + off[2] - p.size[2] / 2],
    };
    const t = turnOf(mul3(by, turnMatrix(p.turn)));
    if (t.some((d) => d !== 0)) next.turn = t;
    else delete next.turn;
    return next;
  });
}

/** The plate's surface; the one it ships with leaves the field absent. */
export function setSurface(model: Model, surface: SurfaceId): Model {
  const { surface: _drop, ...rest } = model;
  void _drop;
  const next: Model = plateOf(model).surfaces[0] === surface ? rest : { ...rest, surface };
  return (next.surface ?? null) === (model.surface ?? null) ? model : next;
}

export function setPlate(model: Model, plate: PlateId): Model {
  if ((model.plate ?? 'bambu') === plate) return model;
  const { plate: _plate, surface, ...rest } = model;
  void _plate;
  // A surface the new plate has is kept; another (a Bambu plate's on a Prusa) goes.
  const kept =
    surface && (PLATES[plate].surfaces as readonly SurfaceId[]).includes(surface)
      ? { surface }
      : {};
  return plate === 'bambu' ? { ...rest, ...kept } : { ...rest, plate, ...kept };
}
