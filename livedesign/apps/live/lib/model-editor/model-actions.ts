// The 3D tools' commands (docs/specs/032-model/model-pages.md "The 3D tools"), shared by the strip, a phone's row,
// the keys and the Part panel: each is one edit of the model in focus, by this person's selection, with its
// telemetry. Placing a new part puts it where the camera looks and selects it.
import {
  addPart,
  alignParts,
  dropToPlate,
  besideOffset,
  clearSpot,
  duplicateParts,
  groupParts,
  mirrorParts,
  landingHeight,
  moveParts,
  partBounds,
  unionBox,
  removeParts,
  setHole,
  ungroupParts,
  withGroups,
  MODEL_MAX_PARTS,
  type AlignAt,
  type BoundsOf,
  type Model,
  type Part,
  type PartShape,
  type Vec3,
  setLocked,
} from '@livedesign/model-engine';
import type { ModelEditorView } from '@/hooks/editor/useModelEditor';
import { liveViewport } from './live-canvas';
import { modelUi, selectionOn } from './model-ui';
import type { MadeOutline } from './outlines';

export const SHAPE_EVENT = (shape: string) =>
  `Model${shape.charAt(0).toUpperCase()}${shape.slice(1)}`;

const PART_CAP = `A model holds at most ${MODEL_MAX_PARTS} parts: delete one first.`;

/** The exact bounds of each part where the builder knows them (a sphere's, text's), else its turned box. */
export function boundsFor(view: ModelEditorView, model: Model): BoundsOf {
  const built = view.builder?.build(model);
  return (p: Part) => built?.bounds[p.id] ?? partBounds(p);
}

const selected = (view: ModelEditorView) => selectionOn(modelUi.get(), view.focusId);

/** Adds a part of `shape` where the camera looks, solid, in the next colour, and selects it. */
export function addShape(
  view: ModelEditorView,
  shape: PartShape,
  fields: Partial<Part> = {},
  event?: string,
  // Where on the plate, mm (a tile dropped there); absent, where the camera looks.
  at?: [number, number],
): void {
  if (!view.focusId || !view.canEdit) return;
  if ((view.model?.parts.length ?? 0) >= MODEL_MAX_PARTS) return view.toast(PART_CAP);
  const [x, y] = at ?? liveViewport.get()?.viewCentre() ?? [0, 0];
  let made: string | null = null;
  view.edit(
    (m) => {
      const out = addPart(m, shape, fields, Math.round(x), Math.round(y));
      if (!out) return null;
      made = out.id;
      // It lands on whatever is already there, never inside it.
      const added = out.model.parts.at(-1)!;
      const z = landingHeight(m, partBounds(added), boundsFor(view, m));
      return z > 0 ? moveParts(out.model, [out.id], [0, 0, z]) : out.model;
    },
    event ?? SHAPE_EVENT(shape),
  );
  if (made) modelUi.select(view.focusId, [made]);
}

/** A ready-made part of several (a screw hole, a name tag): each piece offset from the drop point, mm, then all of
 *  them one group. `land`: it rests on whatever is under it, as a shape does; a hole cutting into what is there stays
 *  on the plate. */
export type Piece = Partial<Part> & { shape: PartShape; offset?: Vec3 };

export function addPieces(
  view: ModelEditorView,
  pieces: readonly Piece[],
  event: string,
  {
    at,
    land = true,
    name,
    clear = false,
  }: {
    at?: [number, number];
    land?: boolean;
    name?: string;
    // Placed clear of what is already on the plate, beside it, rather than on top of it (an imported model).
    clear?: boolean;
  } = {},
): void {
  if (!view.focusId || !view.canEdit) return;
  if ((view.model?.parts.length ?? 0) + pieces.length > MODEL_MAX_PARTS)
    return view.toast(PART_CAP);
  const [x, y] = at ?? liveViewport.get()?.viewCentre() ?? [0, 0];
  let made: string[] = [];
  view.edit((m) => {
    let next = m;
    const ids: string[] = [];
    // One thing added, one colour: each solid piece after the first takes the first's (a lid the box's).
    let colour: string | undefined;
    for (const { offset: [ox, oy, oz] = [0, 0, 0], ...piece } of pieces) {
      const fields = piece.colour || piece.hole || !colour ? piece : { ...piece, colour };
      const out = addPart(next, fields.shape, fields, Math.round(x) + ox, Math.round(y) + oy);
      if (!out) return null;
      next = oz ? moveParts(out.model, [out.id], [0, 0, oz]) : out.model;
      ids.push(out.id);
      if (!colour && !piece.hole) colour = next.parts.find((p) => p.id === out.id)?.colour;
    }
    if (ids.length > 1) next = groupParts(next, ids);
    if (name && ids.length === 1)
      next = { ...next, parts: next.parts.map((p) => (p.id === ids[0] ? { ...p, name } : p)) };
    if (clear) {
      const by = clearSpot(next, ids, boundsFor(view, next));
      if (by.some((v) => v !== 0)) next = moveParts(next, ids, by);
    }
    if (land) {
      const solids = next.parts.filter((p) => ids.includes(p.id) && !p.hole);
      const box = unionBox(solids.map((p) => partBounds(p)));
      const z = box ? landingHeight(m, box, boundsFor(view, m)) : 0;
      if (z > 0) next = moveParts(next, ids, [0, 0, z]);
    }
    made = ids;
    return next;
  }, event);
  if (made.length) modelUi.select(view.focusId, made);
}

/** Adds an extrusion of an outline: `height` mm high, its longer side `longest` mm. */
export function addOutline(
  view: ModelEditorView,
  made: MadeOutline,
  event: string,
  extra: Partial<Part> = {},
  longest = 40,
  height = 5,
  at?: [number, number],
): void {
  const a = Math.max(0.05, Math.min(20, made.aspect));
  const size: [number, number, number] =
    a >= 1 ? [longest, longest / a, height] : [longest * a, longest, height];
  addShape(view, extra.shape ?? 'outline', { ...extra, size, outline: made.outline }, event, at);
}

/** One edit of the selection (whole groups), with its telemetry; nothing selected changes nothing. */
function onSelection(
  view: ModelEditorView,
  change: (m: Model, ids: readonly string[]) => Model | null,
  event?: string,
): void {
  const ids = selected(view);
  if (!ids.length) return;
  view.edit((m) => change(m, ids), event);
}

/** Locks the selection, or unlocks it when every part of it is locked. */
export const toggleLock = (view: ModelEditorView) =>
  onSelection(
    view,
    (m, ids) => {
      const on = new Set(ids);
      const all = m.parts.filter((p) => on.has(p.id)).every((p) => p.locked);
      return setLocked(m, ids, !all);
    },
    'ModelLock',
  );
export const toggleHole = (view: ModelEditorView, hole?: boolean) =>
  onSelection(
    view,
    (m, ids) => {
      const sel = withGroups(m, ids);
      const next = hole ?? !m.parts.filter((p) => sel.has(p.id)).every((p) => p.hole);
      return setHole(m, ids, next);
    },
    hole === false ? undefined : 'ModelHole',
  );

export const group = (view: ModelEditorView) => onSelection(view, groupParts, 'ModelGroup');
export const ungroup = (view: ModelEditorView) => onSelection(view, ungroupParts, 'ModelUngroup');
export const mirror = (view: ModelEditorView, axis: 0 | 1 | 2) =>
  onSelection(view, (m, ids) => mirrorParts(m, ids, axis, boundsFor(view, m)), 'ModelMirror');
export const align = (view: ModelEditorView, axis: 0 | 1 | 2, at: AlignAt) =>
  onSelection(view, (m, ids) => alignParts(m, ids, axis, at, boundsFor(view, m)), 'ModelAlign');
/** Lines the selection up on X and Y at once (the Align grid's cell): one step to undo. */
export const alignPlan = (view: ModelEditorView, x: AlignAt, y: AlignAt) =>
  onSelection(
    view,
    (m, ids) => {
      const across = alignParts(m, ids, 0, x, boundsFor(view, m)) ?? m;
      const done = alignParts(across, ids, 1, y, boundsFor(view, across)) ?? across;
      return done === m ? null : done;
    },
    'ModelAlign',
  );
export const drop = (view: ModelEditorView) =>
  onSelection(view, (m, ids) => dropToPlate(m, ids, boundsFor(view, m)), 'ModelDrop');
export const nudge = (view: ModelEditorView, delta: [number, number, number]) =>
  onSelection(view, (m, ids) => moveParts(m, ids, delta));

export function remove(view: ModelEditorView): void {
  const ids = selected(view);
  if (!ids.length) return;
  view.edit((m) => removeParts(m, ids), 'ModelDelete');
  modelUi.select(view.focusId, []);
}

export function duplicate(view: ModelEditorView): void {
  const ids = selected(view);
  if (!ids.length || !view.focusId) return;
  let copies: string[] = [];
  let full = false;
  view.edit((m) => {
    // Just beside the original, clear of it, rather than over it.
    const out = duplicateParts(m, ids, besideOffset(m, ids));
    if (!out) {
      full = true;
      return null;
    }
    copies = out.ids;
    return out.model;
  }, 'ModelDuplicate');
  if (full) view.toast(PART_CAP);
  if (copies.length) modelUi.select(view.focusId, copies);
}

export function selectAll(view: ModelEditorView): void {
  if (view.focusId && view.model)
    modelUi.select(
      view.focusId,
      view.model.parts.map((p) => p.id),
    );
}
