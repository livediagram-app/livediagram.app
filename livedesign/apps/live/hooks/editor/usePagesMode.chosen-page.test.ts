// @vitest-environment jsdom

// Going to a page (a Contents row, the page keys, a page just added) makes it the chosen page a photo or model page's
// focus follows (docs/specs/031-photo/photo-pages.md "Working on a photo page").

import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { newPhotoPage, type Tab } from '@livedesign/design';
import { usePagesMode } from './usePagesMode';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));

describe("pages mode's chosen page", () => {
  it('is the page last gone to, by a Contents row or a page just added', () => {
    let tabs: Tab[] = [
      { id: 't', name: 'T', elements: [], pages: [newPhotoPage('a'), newPhotoPage('b')] },
    ];
    const { result } = renderHook(() =>
      usePagesMode({
        activeTab: tabs[0]!,
        canEdit: true,
        tabLoaded: false,
        commitTabs: (map) => {
          tabs = map(tabs);
        },
        canvasMainRef: { current: null },
        setViewportZoom: vi.fn(),
        setViewportOffset: vi.fn(),
        getViewport: () => ({ zoom: 1, offset: { x: 0, y: 0 } }),
        clearSelection: vi.fn(),
        toastInfo: vi.fn(),
      }),
    );
    const chosen = result.current.chosenPage!;
    expect(chosen.get()).toBeNull();
    act(() => result.current.focusPage('b'));
    expect(chosen.get()).toBe('b');
    const added = result.current.edit!.addPhotoPage!('a');
    expect(added).toBeTruthy();
    expect(chosen.get()).toBe(added);
  });
});
