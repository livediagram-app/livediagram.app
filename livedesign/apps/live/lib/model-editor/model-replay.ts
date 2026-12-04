// A 3D Watch It Built replay's own copy of the model (docs/specs/032-model/model-pages.md "Watch It Built"): while one
// plays, the page in focus shows and edits this copy, never the design's. Nothing is committed, synced or saved, and
// Undo never sees it; ending the replay puts the design's model back on screen as it was.
import type { Model } from '@livedesign/model-engine';
import { createListeners } from '@liveworkspace/workbench/lib/listeners';

export type ModelReplay = { pageId: string; model: Model } | null;

let state: ModelReplay = null;
const listeners = createListeners();

export const modelReplay = {
  get: (): ModelReplay => state,
  subscribe: listeners.subscribe,
  /** Starts a replay on `pageId` from `model` (an empty plate, so what it builds is clear). */
  start(pageId: string, model: Model): void {
    state = { pageId, model };
    listeners.notify();
  },
  set(model: Model): void {
    if (!state) return;
    state = { ...state, model };
    listeners.notify();
  },
  end(): void {
    if (!state) return;
    state = null;
    listeners.notify();
  },
};
