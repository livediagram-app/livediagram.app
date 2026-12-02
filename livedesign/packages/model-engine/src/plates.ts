// A model's plates (docs/specs/032-model/model-pages.md "Plates"): a model prints on one plate or several, each part on
// one of them. The editor shows one plate at a time: it hands every tool the model as that plate holds it (`onPlate`),
// and folds what they make back into the whole (`withPlate`), so adding, landing, aligning, selecting every part and
// the estimate all act on the plate in view and never see another's parts.
import { MODEL_MAX_PLATES, type Model, type Part } from './model';
import { withGroups } from './edits';

/** How many plates a model prints on. */
export const platesOf = (m: Pick<Model, 'plates'>): number => m.plates ?? 1;

/** The plate a part is on, 1 up. */
export const plateNo = (p: Pick<Part, 'plate'>): number => p.plate ?? 1;

/** The model as plate `n` holds it: its parts on that plate, the rest of the model as it is. */
export function onPlate(model: Model, n: number): Model {
  if (platesOf(model) === 1) return model;
  return { ...model, parts: model.parts.filter((p) => plateNo(p) === n) };
}

/** The whole model with plate `n` as `made` holds it: its parts (new ones put on that plate), every other plate's as
 *  they were, in plate order; the model's own settings (printer, surface) from `made`. */
export function withPlate(whole: Model, n: number, made: Model): Model {
  if (platesOf(whole) === 1 && made.plates === whole.plates) return made;
  const mine = made.parts.map((p) => setPlate(p, n));
  const others = whole.parts.filter((p) => plateNo(p) !== n);
  const parts = [...others, ...mine].sort((a, b) => plateNo(a) - plateNo(b));
  return { ...made, parts, ...(whole.plates ? { plates: whole.plates } : {}) };
}

const setPlate = (p: Part, n: number): Part => {
  if (plateNo(p) === n) return p;
  if (n === 1) {
    const { plate: _drop, ...rest } = p;
    void _drop;
    return rest;
  }
  return { ...p, plate: n };
};

/** One more plate, empty, after the last; null at the cap. */
export function addPlate(model: Model): Model | null {
  const n = platesOf(model);
  return n >= MODEL_MAX_PLATES ? null : { ...model, plates: n + 1 };
}

/** Plate `n` taken away, null unless it is empty and not the only one; the plates after it move up one. */
export function removePlate(model: Model, n: number): Model | null {
  const count = platesOf(model);
  if (count === 1 || model.parts.some((p) => plateNo(p) === n)) return null;
  const parts = model.parts.map((p) => (plateNo(p) > n ? setPlate(p, plateNo(p) - 1) : p));
  const { plates: _drop, ...rest } = model;
  void _drop;
  return { ...rest, parts, ...(count - 1 > 1 ? { plates: count - 1 } : {}) };
}

/** The parts `ids` (whole groups) moved to plate `n`, where they stand as they stood. */
export function movePartsToPlate(model: Model, ids: Iterable<string>, n: number): Model {
  if (n < 1 || n > platesOf(model)) return model;
  const own = withGroups(model, ids);
  if (!own.size) return model;
  const parts = model.parts
    .map((p) => (own.has(p.id) ? setPlate(p, n) : p))
    .sort((a, b) => plateNo(a) - plateNo(b));
  return { ...model, parts };
}

/** How many parts stand on each plate, 1 up (index 0 is plate 1). */
export function platePartCounts(model: Model): number[] {
  const counts = Array.from({ length: platesOf(model) }, () => 0);
  for (const p of model.parts) counts[plateNo(p) - 1] = (counts[plateNo(p) - 1] ?? 0) + 1;
  return counts;
}
