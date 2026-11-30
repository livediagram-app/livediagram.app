import { describe, expect, it, vi } from 'vitest';
import { createShape, type Element } from '@livehuddle/document';
import { track } from '@/lib/telemetry';
import { useDataShapeSetters } from './useDataShapeSetters';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));

function harness(selected: string[]) {
  const tab = {
    els: [
      { ...createShape('window', 0, 0), id: 'w1' },
      { ...createShape('window', 200, 0), id: 'w2', windowView: 'sea' },
      { ...createShape('room', 600, 0), id: 'room' },
    ] as Element[],
    commits: 0,
  };
  return {
    deps: {
      currentSelectionIds: () => new Set(selected),
      commit: (map: (els: Element[]) => Element[]) => {
        tab.commits++;
        tab.els = map(tab.els);
      },
      elements: () => tab.els,
    },
    byId: (id: string) => tab.els.find((e) => e.id === id)! as Element & { windowView?: string },
    commits: () => tab.commits,
  };
}

// docs/specs/009-elements/room-builder.md "Its View": every selected window takes the View, one undo step.
describe('the window view setter', () => {
  it('sets the View on every selected window and nothing else, counted once', () => {
    vi.mocked(track).mockClear();
    const h = harness(['w1', 'w2', 'room']);
    useDataShapeSetters(h.deps).setWindowViewSelected('mountains');
    expect(h.byId('w1').windowView).toBe('mountains');
    expect(h.byId('w2').windowView).toBe('mountains');
    expect(h.byId('room')).not.toHaveProperty('windowView');
    expect(h.commits()).toBe(1);
    expect(track).toHaveBeenCalledExactlyOnceWith('Element', 'Changed', 'Window');
  });

  it('clears the field on Auto', () => {
    const h = harness(['w2']);
    useDataShapeSetters(h.deps).setWindowViewSelected('auto');
    expect(h.byId('w2').windowView).toBeUndefined();
  });

  it('does nothing with nothing selected', () => {
    vi.mocked(track).mockClear();
    const h = harness([]);
    useDataShapeSetters(h.deps).setWindowViewSelected('city');
    expect(h.commits()).toBe(0);
    expect(track).not.toHaveBeenCalled();
  });
});
