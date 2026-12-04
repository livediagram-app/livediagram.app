// @vitest-environment jsdom

// The Embed element's live face (live-embeds.md "Choosing a tab"): its fields reach the face, and its tab chip keeps a
// tab through the editor's write for an Editor alone, by the element's id; with no write (a read-only page) it keeps
// none.
import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { LiveEmbedViewProps } from './LiveEmbedView';

let seen: LiveEmbedViewProps | null = null;
vi.mock('./LiveEmbedView', () => ({
  LiveEmbedView: (props: LiveEmbedViewProps) => {
    seen = props;
    return null;
  },
}));

const { LiveEmbedElement } = await import('./LiveEmbedElement');
const { LiveEmbedTabProvider } = await import('./live-embed-tab-context');

const element = {
  id: 'e1',
  liveItem: { app: 'liveplanner', itemId: 'p1' } as const,
  liveName: 'Roadmap',
  liveTab: { id: 't2', name: 'Timeline' },
  liveTabFixed: true as const,
};
const TAB = { id: 't3', name: 'Budget' };

describe('LiveEmbedElement', () => {
  it('hands the face its fields and keeps an Editor’s tab by the element’s id', () => {
    const setTab = vi.fn();
    render(
      <LiveEmbedTabProvider setTab={setTab}>
        <LiveEmbedElement element={element} hostName="livediagram" canChoose />
      </LiveEmbedTabProvider>,
    );
    expect(seen).toMatchObject({
      liveTab: element.liveTab,
      liveTabFixed: true,
      liveName: 'Roadmap',
    });
    seen!.onKeepTab!(TAB, false);
    expect(setTab).toHaveBeenCalledWith('e1', TAB, false);
  });

  it('keeps nothing for anyone else, or where the page may not write', () => {
    render(
      <LiveEmbedTabProvider setTab={vi.fn()}>
        <LiveEmbedElement element={element} hostName="livediagram" canChoose={false} />
      </LiveEmbedTabProvider>,
    );
    expect(seen!.onKeepTab).toBeUndefined();
    render(
      <LiveEmbedTabProvider setTab={undefined}>
        <LiveEmbedElement element={element} hostName="livediagram" canChoose />
      </LiveEmbedTabProvider>,
    );
    expect(seen!.onKeepTab).toBeUndefined();
    render(<LiveEmbedElement element={element} hostName="livediagram" canChoose />);
    expect(seen!.onKeepTab).toBeUndefined();
  });
});
