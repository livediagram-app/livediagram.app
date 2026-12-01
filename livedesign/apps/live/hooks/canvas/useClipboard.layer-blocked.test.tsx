// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { DesignComponent, Element, StickyElement, Layer } from '@livedesign/design';
import { serialiseElements } from '@/lib/clipboard-payload';
import { blockedLayerMessage } from '@/app/design/[id]/useLayersState';
import { useClipboard } from './useClipboard';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn(), titleCaseType: (s: string) => s }));

// docs/specs/006-design/layers.md: while the active layer is hidden or locked,
// element creation is blocked. A paste creates elements, so it is refused, and
// says why (a keystroke has nothing else on screen to show it was ignored).

const copied: StickyElement = {
  id: 'copied',
  type: 'sticky',
  x: 0,
  y: 0,
  width: 200,
  height: 200,
  label: 'Order placed',
};

function harness(createBlocked: boolean, layers?: Layer[]) {
  let elements: Element[] = [copied];
  const explainCreateBlocked = vi.fn();
  const addMissingComponents = vi.fn();
  const { result } = renderHook(() =>
    useClipboard({
      isReadOnly: false,
      createBlocked,
      explainCreateBlocked,
      addMissingComponents,
      embedMode: false,
      readSelection: () => ({ selectedId: 'copied', multiSelectedIds: new Set<string>() }),
      editingId: null,
      setEditingId: () => {},
      activeTab: { id: 't', name: 'Board', elements, layers },
      commit: (m) => {
        elements = m(elements);
      },
      setSelectedId: () => {},
      setMultiSelectedIds: () => {},
      ownerId: 'me',
      designId: 'd',
      toast: { error: vi.fn(), info: vi.fn() } as never,
    }),
  );
  return { result, elements: () => elements, explainCreateBlocked, addMissingComponents };
}

function paste(text: string, files: File[] = []) {
  const event = new Event('paste', { bubbles: true, cancelable: true });
  Object.defineProperty(event, 'clipboardData', {
    value: { getData: () => text, files, items: [] },
  });
  document.body.dispatchEvent(event);
}

afterEach(() => {
  cleanup();
  document.body.innerHTML = '';
});

describe('paste onto a hidden or locked active layer', () => {
  it('refuses copied elements from the system clipboard and explains', () => {
    const h = harness(true);
    paste(serialiseElements([copied]));
    expect(h.elements()).toHaveLength(1);
    expect(h.explainCreateBlocked).toHaveBeenCalledTimes(1);
  });

  it('refuses the canvas menu Paste row (the in-app buffer) too', () => {
    const h = harness(true);
    act(() => h.result.current.copySelection());
    act(() => h.result.current.pasteFromClipboard());
    expect(h.elements()).toHaveLength(1);
    expect(h.explainCreateBlocked).toHaveBeenCalledTimes(1);
  });

  it('pastes as before when the layer takes elements', () => {
    const h = harness(false);
    paste(serialiseElements([copied]));
    expect(h.elements()).toHaveLength(2);
    expect(h.explainCreateBlocked).not.toHaveBeenCalled();
  });

  // docs/specs/009-elements/components.md: the mains a copy carries join the library with its paste. A refused paste
  // added them anyway, so a blocked layer still grew the library.
  const main: DesignComponent = {
    id: 'main-1',
    name: 'Button',
    width: 200,
    height: 200,
    updatedAt: 1,
    elements: [{ ...copied, id: 'm1' }],
  };

  it('leaves the library alone when it refuses a paste carrying components', () => {
    const h = harness(true);
    paste(serialiseElements([copied], [main]));
    expect(h.addMissingComponents).not.toHaveBeenCalled();
  });

  it('adds the carried components when the paste lands', () => {
    const h = harness(false);
    paste(serialiseElements([copied], [main]));
    expect(h.addMissingComponents).toHaveBeenCalledWith([main]);
  });

  it('says which state paused adding', () => {
    expect(blockedLayerMessage(true)).toMatch(/hidden/);
    expect(blockedLayerMessage(false)).toMatch(/locked/);
  });
});

// docs/specs/006-design/layers.md: a pasted copy keeps its layer only while that layer is open. Copied from a layer since
// hidden or locked, it landed there: out of sight, or out of reach, and selected.
describe('a paste whose layer is now hidden or locked', () => {
  const layers: Layer[] = [
    { id: 'shut', name: 'Layer 1', locked: true },
    { id: 'hidden', name: 'Layer 2', visible: false },
    { id: 'open', name: 'Layer 3' },
  ];

  it('leaves it off that layer, for the commit to put it on the active one', () => {
    const h = harness(false, layers);
    paste(
      serialiseElements([
        { ...copied, id: 'a', layerId: 'shut' },
        { ...copied, id: 'b', layerId: 'hidden' },
        { ...copied, id: 'c', layerId: 'open' },
      ]),
    );
    expect(
      h
        .elements()
        .slice(1)
        .map((el) => el.layerId),
    ).toEqual([undefined, undefined, 'open']);
  });
});
