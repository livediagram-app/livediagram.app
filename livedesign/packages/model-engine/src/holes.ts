// Loose holes (docs/specs/032-model/model-pages.md "Exports"): a hole cuts only the solids grouped with it, so one that
// sits in a solid but was never grouped shows as a hole and prints as nothing. Found for the export to say so, and
// grouped in one step.
import type { Box3 } from './geometry';
import { groupParts } from './edits';
import type { Model, Part } from './model';

const overlaps = (a: Box3, b: Box3) =>
  [0, 1, 2].every((i) => a.min[i]! < b.max[i]! && b.min[i]! < a.max[i]!);

/** Each hole cutting no solid of its own group that overlaps a solid outside it: the hole, and the solids it sits in. */
export function looseHoles(
  model: Model,
  boundsOf: (p: Part) => Box3,
): { hole: string; solids: string[] }[] {
  const out: { hole: string; solids: string[] }[] = [];
  for (const h of model.parts) {
    if (!h.hole) continue;
    const mates = h.group ? model.parts.filter((p) => p.group === h.group && !p.hole) : [];
    if (mates.length) continue;
    const box = boundsOf(h);
    const solids = model.parts
      .filter((p) => !p.hole && overlaps(box, boundsOf(p)))
      .map((p) => p.id);
    if (solids.length) out.push({ hole: h.id, solids });
  }
  return out;
}

/** The model with each loose hole grouped with the solids it sits in, so it cuts them. */
export function groupLooseHoles(model: Model, boundsOf: (p: Part) => Box3): Model {
  let m = model;
  for (const { hole, solids } of looseHoles(model, boundsOf)) m = groupParts(m, [hole, ...solids]);
  return m;
}
