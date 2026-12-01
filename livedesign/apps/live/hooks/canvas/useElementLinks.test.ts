// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createLinkCard,
  createShape,
  createVideo,
  type Element,
  type Tab,
} from '@livedesign/design';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));
const api = vi.hoisted(() => ({ apiUnfurl: vi.fn() }));
vi.mock('@/lib/api-client', () => api);

import { useElementLinks } from './useElementLinks';

const linkCard: Element = { ...createLinkCard(0, 0), id: 'card' };
const square: Element = { ...createShape('square', 0, 0), id: 'box' };

function links(selected: string, setActiveId: (id: string) => void = () => {}) {
  const tab: Tab = { id: 't', name: 'Tab', elements: [linkCard, square] };
  return renderHook(() =>
    useElementLinks({
      currentSelectionIds: () => new Set([selected]),
      commit: () => {},
      tabs: [tab],
      setActiveId,
      setSelectedId: () => {},
      setEditingId: () => {},
      setFormatSourceId: () => {},
      openDesign: () => {},
    }),
  ).result.current;
}

// docs/specs/009-elements/link-cards.md "Fetching the preview": only a link card draws a preview, so only a link
// card's URL is sent to the unfurl endpoint.
describe('useElementLinks unfurl', () => {
  beforeEach(() => {
    api.apiUnfurl.mockReset();
    api.apiUnfurl.mockResolvedValue(null);
  });

  it('fetches a preview for a URL set on a link card', () => {
    links('card').applyElementLink({ kind: 'url', url: 'https://example.com' });
    expect(api.apiUnfurl).toHaveBeenCalledWith('https://example.com');
  });

  it('sends no request for a URL linked from any other element', () => {
    links('box').applyElementLink({ kind: 'url', url: 'https://example.com' });
    expect(api.apiUnfurl).not.toHaveBeenCalled();
  });
});

// docs/specs/007-editor/wireframe-pages.md "Clickable prototypes": a screen link is followed in Prototype mode, so in
// the editor following one (a link to a deleted page included) does nothing and never throws.
describe('useElementLinks follow', () => {
  it('leaves a screen link and a back link alone in the editor', () => {
    const setActiveId = vi.fn();
    const open = vi.spyOn(window, 'open').mockImplementation(() => null);
    const { followLink } = links('box', setActiveId);
    followLink({ kind: 'page', pageId: 'gone', transition: 'slide' });
    followLink({ kind: 'back' });
    expect(setActiveId).not.toHaveBeenCalled();
    expect(open).not.toHaveBeenCalled();
    open.mockRestore();
  });

  it('still follows a tab link', () => {
    const setActiveId = vi.fn();
    links('box', setActiveId).followLink({ kind: 'tab', tabId: 't' });
    expect(setActiveId).toHaveBeenCalledWith('t');
  });
});

// docs/specs/007-editor/wireframe-pages.md "Setting a link": the link handle's drop links that element alone.
describe('useElementLinks linkElementToScreen', () => {
  const deps = (commit: (map: (els: Element[]) => Element[]) => void) => ({
    currentSelectionIds: () => new Set(['other']),
    commit,
    tabs: [],
    setActiveId: () => {},
    setSelectedId: () => {},
    setEditingId: () => {},
    setFormatSourceId: () => {},
    openDesign: () => {},
  });

  it('links the dropped element only, keeping its transition, and counts it', async () => {
    const { track } = await import('@/lib/telemetry');
    let els: Element[] = [
      { ...square, link: { kind: 'back', transition: 'slide' } },
      { ...createShape('square', 0, 0), id: 'other' },
    ];
    const { result } = renderHook(() =>
      useElementLinks(
        deps((map) => {
          els = map(els);
        }),
      ),
    );
    result.current.linkElementToScreen('box', 'page-2');
    expect(els[0]!.link).toEqual({ kind: 'page', pageId: 'page-2', transition: 'slide' });
    expect(els[1]!.link).toBeUndefined();
    expect(track).toHaveBeenCalledWith('Element', 'Linked', 'Screen');
  });

  it('opens the picker on the Screen mode', () => {
    const { result } = renderHook(() => useElementLinks(deps(() => {})));
    act(() => result.current.openLinkPicker('box', 'screen'));
    expect(result.current.linkPickerOpenForId).toBe('box');
    expect(result.current.linkPickerInitialMode).toBe('screen');
  });
});

// A live embed's tab chip (liveworkspace/docs/specs/004-index/live-embeds.md "Choosing a tab"): the kept tab and Fixed
// land on that one embed, in one history step; the whole file clears both; nothing else changes.
describe('useElementLinks applyLiveTab', () => {
  const live: Element = {
    ...createVideo(0, 0, 'live'),
    id: 'embed',
    liveItem: { app: 'liveplanner', itemId: 'p1' },
    liveName: 'Roadmap',
  };
  const other: Element = { ...createVideo(0, 0, 'live'), id: 'other' };

  function keep(elements: Element[]) {
    let out = elements;
    const commit = vi.fn((f: (els: Element[]) => Element[]) => {
      out = f(out);
    });
    const tab: Tab = { id: 't', name: 'Tab', elements };
    const hook = renderHook(() =>
      useElementLinks({
        currentSelectionIds: () => new Set<string>(),
        commit,
        tabs: [tab],
        setActiveId: () => {},
        setSelectedId: () => {},
        setEditingId: () => {},
        setFormatSourceId: () => {},
        openDesign: () => {},
      }),
    ).result.current;
    return { hook, commit, out: () => out };
  }

  it('keeps a tab, Fixed, on the embed named, in one step', () => {
    const { hook, commit, out } = keep([live, other, square]);
    hook.applyLiveTab('embed', { id: 't2', name: 'Pricing' }, true);
    expect(commit).toHaveBeenCalledTimes(1);
    expect(out()[0]).toMatchObject({ liveTab: { id: 't2', name: 'Pricing' }, liveTabFixed: true });
    expect(out()[1]).toBe(other);
    expect(out()[2]).toBe(square);
  });

  it('clears the tab and Fixed for the whole file', () => {
    const kept = { ...live, liveTab: { id: 't2', name: 'Pricing' }, liveTabFixed: true as const };
    const { hook, out } = keep([kept]);
    hook.applyLiveTab('embed', null, true);
    expect(out()[0]).not.toHaveProperty('liveTab');
    expect(out()[0]).not.toHaveProperty('liveTabFixed');
  });
});
