// A tab's models as `model` room ops (docs/specs/032-model/model-pages.md "Collaboration"): per model page, its part
// ops in frames the room will carry, or that its model is gone. Every path that sends a tab's change uses it, so each
// says the same about its models.
import { diffModel, modelOpFrames, modelsOf } from '@livedesign/model-engine';
import type { RoomOp } from './room-messages';

type ModelsTab = { id: string; models?: unknown };

/** The `model` ops from `before`'s models to `after`'s. Stored models are compared by identity first, so an
 *  untouched model costs nothing. */
export function tabModelOps(before: ModelsTab, after: ModelsTab): RoomOp[] {
  if (before.models === after.models) return [];
  const rawWas = (before.models ?? {}) as Record<string, unknown>;
  const rawNow = (after.models ?? {}) as Record<string, unknown>;
  const was = modelsOf(before);
  const now = modelsOf(after);
  const ops: RoomOp[] = [];
  for (const pageId of Object.keys(was))
    if (!(pageId in now)) ops.push({ kind: 'model', tabId: after.id, pageId, removed: true });
  for (const [pageId, model] of Object.entries(now)) {
    if (rawWas[pageId] !== undefined && rawWas[pageId] === rawNow[pageId]) continue;
    const diff = diffModel(was[pageId], model);
    // A model new to the tab says so even while empty, so a peer holds its plate.
    if (diff.length === 0 && was[pageId]) continue;
    const frames = modelOpFrames(diff);
    for (const frame of frames.length ? frames : [[]])
      ops.push({ kind: 'model', tabId: after.id, pageId, ops: frame });
  }
  return ops;
}
