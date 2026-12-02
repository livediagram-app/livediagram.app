import { afterEach, describe, expect, it, vi } from 'vitest';
import { modelUi, selectionOn } from './model-ui';

afterEach(() => modelUi.reset());

describe('modelUi', () => {
  it("selects a page's parts, toggles with Shift, and keeps only those still there", () => {
    const heard = vi.fn();
    const stop = modelUi.subscribe(heard);
    modelUi.select('p1', ['a', 'b']);
    expect(selectionOn(modelUi.get(), 'p1')).toEqual(['a', 'b']);
    expect(selectionOn(modelUi.get(), 'p2')).toEqual([]);
    modelUi.select('p1', ['a', 'b']);
    expect(heard).toHaveBeenCalledTimes(1);
    modelUi.toggle('p1', ['c']);
    expect(modelUi.get().selection).toEqual(['a', 'b', 'c']);
    modelUi.toggle('p1', ['a', 'c']);
    expect(modelUi.get().selection).toEqual(['b']);
    modelUi.keep('p1', (id) => id !== 'b');
    expect(modelUi.get().selection).toEqual([]);
    stop();
  });

  it('opens the panel again for a new selection, and raises each view and menu asked for', () => {
    modelUi.select('p1', ['a']);
    modelUi.shutPanel();
    expect(modelUi.get().panelShut).toBe(true);
    modelUi.select('p1', ['b']);
    expect(modelUi.get().panelShut).toBe(false);
    modelUi.view('fit');
    modelUi.view('fit');
    expect(modelUi.get().view).toEqual({ name: 'fit', n: 2 });
    modelUi.openMenu('mirror');
    expect(modelUi.get().menu).toEqual({ name: 'mirror', n: 1 });
    modelUi.openDialog('export');
    expect(modelUi.get().dialog).toBe('export');
  });
});
