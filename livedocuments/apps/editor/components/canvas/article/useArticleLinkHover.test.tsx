// @vitest-environment jsdom

// A link's card in the writing (docs/specs/007-editor/article-pages.md "Writing", Links): a mouse or pen hovering
// opens it, a finger never does (Work Tracker 1573: on an iPad a tap left it on screen for good); a writer's tap opens
// it to stay; and whatever opened it, a press outside, a scroll or Escape closes it.
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { EditorState } from 'prosemirror-state';
import { EditorView } from 'prosemirror-view';
import { useLayoutEffect, useRef } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ArticleBlock } from '@livedocuments/document';
import { blocksToDoc } from '@/lib/article/article-convert';
import { useArticleLinkHover } from './useArticleLinkHover';

const HREF = 'https://example.com/guide';
const BLOCKS = [
  {
    id: 'p',
    type: 'paragraph',
    runs: [{ text: 'Read ' }, { text: 'the guide', href: HREF }, { text: ' first.' }],
  },
] as ArticleBlock[];

let view: EditorView | null = null;

function Writing({ editable }: { editable: boolean }) {
  const host = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const card = useArticleLinkHover(viewRef, editable);
  useLayoutEffect(() => {
    const made = new EditorView(host.current, {
      state: EditorState.create({ doc: blocksToDoc(BLOCKS) }),
      editable: () => editable,
    });
    viewRef.current = made;
    view = made;
    return () => made.destroy();
    // oxlint-disable-next-line react/exhaustive-deps -- made once, as the writing's own view is
  }, []);
  return (
    <>
      <div ref={host} />
      <button type="button">Elsewhere</button>
      {card}
    </>
  );
}

// The view is made in a layout effect, so it exists when the hook's effect binds its listeners.
function mount(editable: boolean) {
  render(<Writing editable={editable} />);
  return document.querySelector<HTMLAnchorElement>('a.article-link')!;
}

const card = () => screen.queryByRole('dialog', { name: 'Link' });

// A finger's tap, as iPad Safari sends it: touch pointer events, then the compatibility mouse events (a mouseover
// with no mouseout to follow, which is what opened the card for good before), then the click.
function tap(target: Element) {
  fireEvent.pointerOver(target, { pointerType: 'touch' });
  fireEvent.pointerDown(target, { pointerType: 'touch' });
  fireEvent.pointerUp(target, { pointerType: 'touch' });
  fireEvent.pointerOut(target, { pointerType: 'touch' });
  fireEvent.mouseOver(target);
  return fireEvent.click(target, { detail: 1 });
}

// Each test a minute on, past the touch echo window an earlier test's tap opened.
let clock = Date.now();
beforeEach(() => {
  clock += 60_000;
  vi.useFakeTimers({ now: clock });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  view = null;
});

describe('a mouse or pen hovering a link', () => {
  it.each(['mouse', 'pen'])('a %s opens the card and leaving closes it after the grace', (by) => {
    const link = mount(true);
    fireEvent.pointerOver(link, { pointerType: by });
    expect(card()?.textContent).toContain(HREF);
    expect(screen.getByRole('button', { name: 'Edit' })).toBeTruthy();
    fireEvent.pointerOut(link, { pointerType: by });
    expect(card()).toBeTruthy();
    act(() => void vi.advanceTimersByTime(300));
    expect(card()).toBeNull();
  });

  it('stays while the pointer crosses onto the card', () => {
    const link = mount(true);
    fireEvent.pointerOver(link, { pointerType: 'mouse' });
    fireEvent.pointerOut(link, { pointerType: 'mouse' });
    fireEvent.pointerEnter(card()!, { pointerType: 'mouse' });
    act(() => void vi.advanceTimersByTime(300));
    expect(card()).toBeTruthy();
    fireEvent.pointerLeave(card()!, { pointerType: 'mouse' });
    act(() => void vi.advanceTimersByTime(300));
    expect(card()).toBeNull();
  });

  it('offers a reader Open only, and Open closes the card', () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    const link = mount(false);
    fireEvent.pointerOver(link, { pointerType: 'mouse' });
    expect(screen.queryByRole('button', { name: 'Edit' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Open' }));
    expect(open).toHaveBeenCalledWith(HREF, '_blank', 'noopener,noreferrer');
    expect(card()).toBeNull();
    open.mockRestore();
  });

  it('a ⌘-press opens the link in a new tab', () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    const link = mount(true);
    const event = fireEvent.click(link, { metaKey: true });
    expect(event).toBe(false);
    expect(open).toHaveBeenCalledWith(HREF, '_blank', 'noopener,noreferrer');
    open.mockRestore();
  });
});

describe('a finger on a link', () => {
  it('never opens the card in a reader’s view: the tap is left to follow the link', () => {
    const link = mount(false);
    // Not prevented, so the browser follows the address.
    expect(tap(link)).toBe(true);
    act(() => void vi.advanceTimersByTime(1_000));
    expect(card()).toBeNull();
  });

  it('a mouse arriving just after a tap is its echo, not a hover', () => {
    const link = mount(false);
    tap(link);
    fireEvent.pointerOver(link, { pointerType: 'mouse' });
    expect(card()).toBeNull();
  });

  it('opens the card to stay for a writer, its lift no leave', () => {
    const link = mount(true);
    tap(link);
    expect(card()?.textContent).toContain(HREF);
    fireEvent.pointerLeave(card()!, { pointerType: 'touch' });
    act(() => void vi.advanceTimersByTime(1_000));
    expect(card()).toBeTruthy();
    // A tap on the card itself or on its link leaves it.
    fireEvent.pointerDown(card()!.querySelector('span')!, { pointerType: 'touch' });
    fireEvent.pointerDown(link, { pointerType: 'touch' });
    expect(card()).toBeTruthy();
  });

  it('a keyboard click on a link never opens the card', () => {
    const link = mount(true);
    fireEvent.click(link, { detail: 0 });
    expect(card()).toBeNull();
  });
});

describe('closing the card, however it opened', () => {
  it('a tap outside it closes it (the tree’s row for another page is one)', () => {
    const link = mount(true);
    tap(link);
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Elsewhere' }), {
      pointerType: 'touch',
    });
    expect(card()).toBeNull();
  });

  it('a scroll closes it, except the tap’s own as the keyboard rises', () => {
    const link = mount(true);
    tap(link);
    fireEvent.scroll(window);
    expect(card()).toBeTruthy();
    act(() => void vi.advanceTimersByTime(600));
    fireEvent.scroll(window);
    expect(card()).toBeNull();
    fireEvent.pointerOver(link, { pointerType: 'mouse' });
    fireEvent.scroll(window);
    expect(card()).toBeNull();
  });

  it('Escape closes it', () => {
    const link = mount(true);
    fireEvent.pointerOver(link, { pointerType: 'mouse' });
    fireEvent.keyDown(window, { key: 'Enter' });
    expect(card()).toBeTruthy();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(card()).toBeNull();
  });

  it('Edit selects the link and Remove takes the link off its words', () => {
    const link = mount(true);
    fireEvent.pointerOver(link, { pointerType: 'mouse' });
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
    expect(card()).toBeNull();
    expect(view!.state.selection.empty).toBe(false);
    fireEvent.pointerOver(document.querySelector('a.article-link')!, { pointerType: 'mouse' });
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
    expect(card()).toBeNull();
    expect(document.querySelector('a.article-link')).toBeNull();
  });
});
