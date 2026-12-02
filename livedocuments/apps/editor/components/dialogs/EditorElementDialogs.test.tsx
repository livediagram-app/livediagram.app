// @vitest-environment jsdom

// Placing an Embed File opens Embed File at once (liveworkspace/docs/specs/004-index/live-embeds.md "Making one"),
// though the element dialogs render nothing until one is open: the watcher sits outside that gate.

import { act, cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SelectionStoreProvider } from '@liveworkspace/workbench/hooks/canvas/useSelectionStore';
import { createSelectionStore } from '@liveworkspace/workbench/lib/selection-store';

vi.mock('next/dynamic', () => ({ default: () => () => null }));

import {
  EditorChromeContext,
  createEditorChromeStore,
  type EditorContextValue,
} from '@/app/document/[id]/EditorContext';
import { EditorElementDialogs } from './EditorElementDialogs';

afterEach(cleanup);

const embed = (id: string) => ({ id, type: 'video', embedProvider: 'live' });

function view(elements: unknown[], over: Record<string, unknown> = {}) {
  return {
    activeTab: { id: 't1', name: 'Tab 1', elements },
    isReadOnly: false,
    documentId: 'd1',
    linkPickerOpenForId: null,
    cellLinkPickerOpenFor: null,
    lineDataOpenForId: null,
    codeEditOpenForId: null,
    rowsEditorOpenFor: null,
    resourcesOpenForId: null,
    sankeyFlowsOpenForId: null,
    mapDialogOpenForId: null,
    imagePickerOpenFor: null,
    setLinkPickerOpenForId: vi.fn(),
    ...over,
  } as unknown as EditorContextValue;
}

function host(first: EditorContextValue) {
  const store = createEditorChromeStore(first);
  const selection = createSelectionStore();
  render(
    <EditorChromeContext.Provider value={store}>
      <SelectionStoreProvider store={selection}>
        <EditorElementDialogs />
      </SelectionStoreProvider>
    </EditorChromeContext.Provider>,
  );
  // An embed appears and the editor selects it, as placing one does.
  const place = (next: EditorContextValue, id: string) =>
    act(() => {
      store.set(next);
      selection.setSelectedId(id);
    });
  return { place };
}

describe('EditorElementDialogs: Embed File on place', () => {
  it('opens Embed File for an embed placed while no dialog is open', () => {
    const { place } = host(view([]));
    const next = view([embed('e1')]);
    place(next, 'e1');
    expect(next.setLinkPickerOpenForId).toHaveBeenCalledWith('e1');
  });

  it('never opens it for an embed the editor opened with, or for a reader', () => {
    const opened = view([embed('e1')]);
    const { place } = host(opened);
    const again = view([embed('e1')]);
    place(again, 'e1');
    expect(again.setLinkPickerOpenForId).not.toHaveBeenCalled();

    const reader = view([embed('e1'), embed('e2')], { isReadOnly: true });
    place(reader, 'e2');
    expect(reader.setLinkPickerOpenForId).not.toHaveBeenCalled();
  });
});
