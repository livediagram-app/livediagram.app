// @vitest-environment jsdom

// A live embed's tab (live-embeds.md "Choosing a tab"): the frame opens on the kept tab (Fixed asks for no switcher);
// the chip names the tab the frame shows; an Editor keeps a tab, the whole file or Fixed from its menu; anyone else
// moves only their own frame, never on a Fixed embed; a kept tab that is gone shows as removed to an Editor; a reader
// without access sees no tab name.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LiveTab } from '@liveworkspace/element-model/live-item';
import type { LiveEmbedFrame } from './useLiveEmbedFrame';

let frame: LiveEmbedFrame;
let asked: { tabId?: string | null; tabsFixed?: boolean }[];

vi.mock('./useLiveEmbedSlot', () => ({ useLiveEmbedSlot: () => true }));
vi.mock('./useLiveEmbedFrame', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./useLiveEmbedFrame')>()),
  useLiveEmbedFrame: (props: { tabId?: string | null; tabsFixed?: boolean }) => {
    asked.push({ tabId: props.tabId ?? null, tabsFixed: props.tabsFixed ?? false });
    return { ...frame, retry: () => {} };
  },
}));
const TABS: LiveTab[] = [
  { id: 't1', name: 'Pitch' },
  { id: 't2', name: 'Pricing' },
  { id: 't3', name: 'Appendix' },
];
let tabsReady = true;
vi.mock('./live-embed-tabs', () => ({
  useLiveItemTabs: (_item: unknown, open: boolean) =>
    !open
      ? { state: 'idle', retry: () => {} }
      : tabsReady
        ? { state: 'ready', tabs: TABS, retry: () => {} }
        : { state: 'loading', retry: () => {} },
}));

const { LiveEmbedView } = await import('./LiveEmbedView');

const ITEM = { app: 'livedocuments', itemId: 'd1' } as const;
const live = (tab: LiveTab | null): LiveEmbedFrame => ({
  state: 'live',
  src: 'https://x/embed',
  ready: true,
  tab,
});

beforeEach(() => {
  tabsReady = true;
  frame = live({ id: 't2', name: 'Pricing' });
  asked = [];
});
afterEach(cleanup);

const view = (over: Partial<Parameters<typeof LiveEmbedView>[0]> = {}) =>
  render(
    <LiveEmbedView
      liveItem={ITEM}
      liveName="Launch deck"
      livePoster={undefined}
      liveTab={{ id: 't2', name: 'Pricing' }}
      hostName="livediagram"
      canChoose
      {...over}
    />,
  );

describe('the frame', () => {
  it('opens on the kept tab, and asks for no switcher only when Fixed', () => {
    view();
    expect(asked.at(-1)).toEqual({ tabId: 't2', tabsFixed: false });
    cleanup();
    view({ liveTabFixed: true });
    expect(asked.at(-1)).toEqual({ tabId: 't2', tabsFixed: true });
    cleanup();
    view({ liveTab: undefined, liveTabFixed: true });
    expect(asked.at(-1)).toEqual({ tabId: null, tabsFixed: false });
  });
});

describe('an Editor’s chip', () => {
  it('keeps a tab, the whole file, or Fixed', () => {
    const onKeepTab = vi.fn();
    view({ onKeepTab });
    const chip = screen.getByRole('button', { name: 'Show tab: Pricing' });
    fireEvent.click(chip);
    expect(
      screen.getByRole('menuitemradio', { name: 'Pricing' }).getAttribute('aria-checked'),
    ).toBe('true');
    fireEvent.click(screen.getByRole('menuitemradio', { name: 'Appendix' }));
    expect(onKeepTab).toHaveBeenLastCalledWith({ id: 't3', name: 'Appendix' }, false);
    fireEvent.click(chip);
    fireEvent.click(screen.getByRole('menuitemradio', { name: 'Whole file' }));
    expect(onKeepTab).toHaveBeenLastCalledWith(null, false);
    fireEvent.click(chip);
    const readers = screen.getByRole('menuitemcheckbox', { name: 'Readers can switch tabs' });
    expect(readers.getAttribute('aria-checked')).toBe('true');
    fireEvent.click(readers);
    expect(onKeepTab).toHaveBeenLastCalledWith({ id: 't2', name: 'Pricing' }, true);
  });

  it('shows a kept tab the file no longer has as removed', () => {
    frame = live({ id: 't1', name: 'Pitch' });
    view({ liveTab: { id: 'gone', name: 'Old' }, onKeepTab: vi.fn() });
    expect(screen.getByRole('button', { name: 'Show tab: Tab removed' })).toBeTruthy();
  });
});

describe('anyone else', () => {
  it('moves only their own frame', () => {
    view({ canChoose: false });
    fireEvent.click(screen.getByRole('button', { name: 'Show tab: Pricing' }));
    fireEvent.click(screen.getByRole('menuitemradio', { name: 'Pitch' }));
    expect(asked.at(-1)).toEqual({ tabId: 't1', tabsFixed: false });
    expect(screen.queryByRole('menuitemradio', { name: 'Whole file' })).toBeNull();
  });

  it('sees the tab’s name alone on a Fixed embed, and no tab at all without access', () => {
    view({ canChoose: false, liveTabFixed: true });
    expect(screen.queryByRole('button', { name: /Show tab/ })).toBeNull();
    expect(screen.getByText('Pricing')).toBeTruthy();
    cleanup();
    frame = { state: 'no-access' };
    view({ canChoose: false });
    expect(screen.queryByText('Pricing')).toBeNull();
  });

  it('says a knowledgebase’s are pages', () => {
    view({ liveItem: { app: 'liveknowledge', itemId: 'k1' }, canChoose: false });
    expect(screen.getByRole('button', { name: 'Show page: Pricing' })).toBeTruthy();
  });
});

describe('the menu', () => {
  it('stays an Editor’s while the frame reloads after a change', () => {
    const onKeepTab = vi.fn();
    const { rerender } = view({ onKeepTab });
    frame = { state: 'loading' };
    rerender(
      <LiveEmbedView
        liveItem={ITEM}
        liveName="Launch deck"
        livePoster={undefined}
        liveTab={{ id: 't2', name: 'Pricing' }}
        hostName="livediagram"
        canChoose
        onKeepTab={onKeepTab}
      />,
    );
    expect(screen.getByRole('button', { name: 'Show tab: Pricing' })).toBeTruthy();
  });

  it('never opens again by itself after a reader’s frame reloads under it', () => {
    const { rerender } = view({ canChoose: false });
    fireEvent.click(screen.getByRole('button', { name: 'Show tab: Pricing' }));
    expect(screen.getByRole('menuitemradio', { name: 'Pitch' })).toBeTruthy();
    const props = {
      liveItem: ITEM,
      liveName: 'Launch deck',
      livePoster: undefined,
      liveTab: { id: 't2', name: 'Pricing' },
      hostName: 'livediagram',
      canChoose: false,
    } as const;
    frame = { state: 'loading' };
    rerender(<LiveEmbedView {...props} />);
    expect(screen.queryByRole('menuitemradio')).toBeNull();
    frame = live({ id: 't2', name: 'Pricing' });
    rerender(<LiveEmbedView {...props} />);
    expect(screen.queryByRole('menuitemradio')).toBeNull();
  });

  it('moves focus to the tab shown once the tabs arrive', () => {
    tabsReady = false;
    const { rerender } = view({ onKeepTab: vi.fn() });
    fireEvent.click(screen.getByRole('button', { name: 'Show tab: Pricing' }));
    tabsReady = true;
    rerender(
      <LiveEmbedView
        liveItem={ITEM}
        liveName="Launch deck"
        livePoster={undefined}
        liveTab={{ id: 't2', name: 'Pricing' }}
        hostName="livediagram"
        canChoose
        onKeepTab={vi.fn()}
      />,
    );
    expect(document.activeElement?.textContent).toBe('Pricing');
  });
});

describe('the menu’s keys', () => {
  it('reach Readers can switch tabs, and Escape from it closes the menu back to the chip', () => {
    view({ onKeepTab: vi.fn() });
    const chip = screen.getByRole('button', { name: 'Show tab: Pricing' });
    fireEvent.click(chip);
    const readers = screen.getByRole('menuitemcheckbox', { name: 'Readers can switch tabs' });
    fireEvent.keyDown(document.activeElement!, { key: 'End' });
    expect(document.activeElement).toBe(readers);
    fireEvent.keyDown(readers, { key: 'Escape' });
    expect(screen.queryByRole('menuitemcheckbox')).toBeNull();
    expect(document.activeElement).toBe(chip);
  });
});

describe('a kept tab deleted while the board is open', () => {
  const props = {
    liveItem: ITEM,
    liveName: 'Launch deck',
    livePoster: undefined,
    hostName: 'livediagram',
    canChoose: true,
    onKeepTab: () => {},
  } as const;

  it('shows as removed once the frame moves off it and the file no longer has it', () => {
    frame = live({ id: 't9', name: 'Gone' });
    const { rerender } = render(<LiveEmbedView {...props} liveTab={{ id: 't9', name: 'Gone' }} />);
    expect(screen.queryByText('Tab removed')).toBeNull();
    frame = live({ id: 't1', name: 'Pitch' });
    rerender(<LiveEmbedView {...props} liveTab={{ id: 't9', name: 'Gone' }} />);
    expect(screen.getByText('Tab removed')).toBeTruthy();
  });

  it('stays the tab shown when the Editor moved the frame to a tab the file still has', () => {
    const { rerender } = view({ onKeepTab: () => {} });
    frame = live({ id: 't1', name: 'Pitch' });
    rerender(<LiveEmbedView {...props} liveTab={{ id: 't2', name: 'Pricing' }} />);
    expect(screen.queryByText('Tab removed')).toBeNull();
    expect(screen.getByRole('button', { name: 'Show tab: Pitch' })).toBeTruthy();
  });
});

describe('before the frame has opened', () => {
  it('shows no tab name, so a reader without access to the file never sees it', () => {
    frame = { state: 'loading' };
    view({ canChoose: false });
    expect(screen.queryByText('Pricing')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Show tab: Pricing' })).toBeNull();
  });
});
