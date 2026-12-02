import { afterEach, describe, expect, it, vi } from 'vitest';
import { MODEL_MAX_PARTS, type Model } from '@livedesign/model-engine';
import type { ModelEditorView } from '@/hooks/editor/useModelEditor';
import { liveViewport } from './live-canvas';
import { modelUi } from './model-ui';
import * as act from './model-actions';

// An editor view over a model held here: edits apply to it, as a commit would.
function editor(parts: Model['parts'] = [], canEdit = true) {
  const box = { model: { parts } as Model };
  const toast = vi.fn();
  const view = {
    focusId: 'p1',
    canEdit,
    builder: null,
    toast,
    get model() {
      return box.model;
    },
    edit: (change: (m: Model) => Model | null) => {
      if (!canEdit) return;
      const next = change(box.model);
      if (next) box.model = next;
    },
  } as unknown as ModelEditorView;
  return { view, box, toast };
}

afterEach(() => {
  modelUi.reset();
  liveViewport.set(null);
});

describe('model actions', () => {
  it('adds a shape where the camera looks, selected, landing on what is under it', () => {
    liveViewport.set({ viewCentre: () => [10.4, -3.6], dolly: () => {}, platePointAt: () => null });
    const { view, box } = editor([
      { id: 'base', shape: 'box', size: [60, 60, 12], at: [0, 0, 0], colour: '#f97316' },
    ]);
    act.addShape(view, 'cylinder');
    const added = box.model.parts.at(-1)!;
    expect(added.shape).toBe('cylinder');
    expect(added.at).toEqual([10, -4, 12]);
    expect(modelUi.get().selection).toEqual([added.id]);
  });

  it('adds on the plate where nothing is under it, and says so at the cap', () => {
    const { view, box, toast } = editor();
    act.addShape(view, 'box');
    expect(box.model.parts[0]!.at).toEqual([0, 0, 0]);
    const full = editor(
      Array.from({ length: MODEL_MAX_PARTS }, (_, i) => ({
        id: `p${i}`,
        shape: 'box' as const,
        size: [1, 1, 1] as [number, number, number],
        at: [i * 2, 0, 0] as [number, number, number],
        colour: '#000000',
      })),
    );
    act.addShape(full.view, 'box');
    expect(full.box.model.parts).toHaveLength(MODEL_MAX_PARTS);
    expect(full.toast).toHaveBeenCalled();
    expect(toast).not.toHaveBeenCalled();
  });

  it('turns the selection into holes, duplicates and deletes it', () => {
    const { view, box } = editor([
      { id: 'a', shape: 'box', size: [10, 10, 10], at: [0, 0, 0], colour: '#3b82f6' },
    ]);
    modelUi.select('p1', ['a']);
    act.toggleHole(view);
    expect(box.model.parts[0]!.hole).toBe(true);
    act.duplicate(view);
    expect(box.model.parts).toHaveLength(2);
    expect(modelUi.get().selection).toEqual([box.model.parts[1]!.id]);
    act.selectAll(view);
    act.remove(view);
    expect(box.model.parts).toEqual([]);
    expect(modelUi.get().selection).toEqual([]);
  });

  it('changes nothing for someone who may not edit, or with nothing selected', () => {
    const parts: Model['parts'] = [
      { id: 'a', shape: 'box', size: [10, 10, 10], at: [0, 0, 0], colour: '#3b82f6' },
    ];
    const viewer = editor(parts, false);
    modelUi.select('p1', ['a']);
    act.addShape(viewer.view, 'box');
    act.remove(viewer.view);
    expect(viewer.box.model.parts).toEqual(parts);
    const none = editor(parts);
    modelUi.select('p1', []);
    act.nudge(none.view, [5, 0, 0]);
    expect(none.box.model.parts).toEqual(parts);
  });
});
