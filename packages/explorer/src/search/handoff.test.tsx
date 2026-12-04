// The Search panel's focus, handed over from the tap that opens it (Work Tracker 1574): the box tapped or a stand-in
// field holds the focus (so iOS raises its keyboard inside the tap), the panel takes it and the words typed meanwhile,
// and closing on a touch screen leaves no search box focused.
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createFakeIndex } from '../test/fakeClient';
import { holdSearchFocus, releaseSearchHold, searchClosed, takeSearchSeed } from './handoff';
import { searchMoreFor } from './more';
import { SearchPanel } from './SearchPanel';

const standIn = () => document.querySelector<HTMLInputElement>('[data-search-stand-in]');

function touch(coarse: boolean) {
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => ({ matches: coarse, addEventListener: vi.fn(), removeEventListener: vi.fn() })),
  );
}

afterEach(() => {
  releaseSearchHold();
  vi.unstubAllGlobals();
  vi.useRealTimers();
  for (const el of document.querySelectorAll('[data-test-box]')) el.remove();
});

describe('the Search panel’s focus hand-over', () => {
  it('focuses a hidden stand-in inside the tap, and hands its words on', () => {
    holdSearchFocus();
    const stand = standIn()!;
    expect(document.activeElement).toBe(stand);
    expect(stand.getAttribute('aria-hidden')).toBe('true');
    expect(stand.tabIndex).toBe(-1);
    // 16px, so iOS never zooms to it.
    expect(stand.style.fontSize).toBe('16px');
    stand.value = 'road';
    expect(takeSearchSeed()).toBe('road');
    releaseSearchHold();
    expect(standIn()).toBeNull();
    expect(takeSearchSeed()).toBe('');
  });

  it('holds the box tapped, and empties it once the panel has the words', () => {
    const box = document.createElement('input');
    box.dataset.testBox = '';
    document.body.appendChild(box);
    holdSearchFocus(box);
    expect(document.activeElement).toBe(box);
    expect(standIn()).toBeNull();
    box.value = 'bud';
    expect(takeSearchSeed()).toBe('bud');
    releaseSearchHold();
    expect(box.value).toBe('');
  });

  it('keeps one stand-in at a time', () => {
    holdSearchFocus();
    holdSearchFocus();
    expect(document.querySelectorAll('[data-search-stand-in]')).toHaveLength(1);
  });

  it('lets a search box go after closing on a touch screen, and keeps the focus with a pointer', () => {
    vi.useFakeTimers();
    const box = document.createElement('input');
    box.dataset.testBox = '';
    box.dataset.searchLauncher = '';
    document.body.appendChild(box);
    touch(true);
    box.focus();
    searchClosed();
    vi.runAllTimers();
    expect(document.activeElement).not.toBe(box);
    touch(false);
    box.focus();
    searchClosed();
    vi.runAllTimers();
    expect(document.activeElement).toBe(box);
  });

  it('leaves any other field alone after closing on a touch screen', () => {
    vi.useFakeTimers();
    const other = document.createElement('input');
    other.dataset.testBox = '';
    document.body.appendChild(other);
    touch(true);
    other.focus();
    searchClosed();
    vi.runAllTimers();
    expect(document.activeElement).toBe(other);
  });
});

describe('the Search panel opening', () => {
  const panel = (more?: ReturnType<typeof searchMoreFor>) => {
    const onOpen = vi.fn();
    const onClose = vi.fn();
    render(
      <SearchPanel
        client={createFakeIndex().client}
        itemHref={(i) => `/open/${i.id}`}
        {...(more ? { moreFor: more } : {})}
        onOpen={onOpen}
        onClose={onClose}
      />,
    );
    return { onOpen, onClose, field: screen.getByRole('combobox', { name: 'Search' }) };
  };

  it('focuses its field at once, on a touch screen too, with the words carried over and the caret after them', () => {
    touch(true);
    holdSearchFocus();
    standIn()!.value = 'road m';
    const { field } = panel();
    expect(document.activeElement).toBe(field);
    expect((field as HTMLInputElement).value).toBe('road m');
    expect((field as HTMLInputElement).selectionStart).toBe(6);
    // The stand-in is gone once the panel has the focus.
    expect(standIn()).toBeNull();
  });

  it('opens empty and focused with nothing held (the keyboard chord)', () => {
    const { field } = panel();
    expect(document.activeElement).toBe(field);
    expect((field as HTMLInputElement).value).toBe('');
  });

  it('lists the host’s More steps for the words, and opens the one picked', async () => {
    const { onOpen, onClose, field } = panel(searchMoreFor({ kind: 'all' }));
    fireEvent.change(field, { target: { value: 'road' } });
    const more = await screen.findByRole('group', { name: 'More' });
    const options = more.querySelectorAll('[role="option"]');
    expect([...options].map((o) => o.textContent)).toEqual([
      'All Results for “⁨road⁩”',
      'Filter This List by “⁨road⁩”',
    ]);
    await act(async () => {
      fireEvent.click(options[1]!);
    });
    expect(onClose).toHaveBeenCalled();
    expect(onOpen).toHaveBeenCalledWith('/explorer/all?q=road');
  });
});

describe('searchMoreFor', () => {
  it('offers All Results everywhere and Filter This List only on a list that takes a filter', () => {
    expect(searchMoreFor({ kind: 'home' })('road').map((m) => m.href)).toEqual([
      '/explorer/search?q=road',
    ]);
    expect(searchMoreFor({ kind: 'team', id: 't1' })('made-by:ai x').map((m) => m.href)).toEqual([
      '/explorer/search?q=made-by%3Aai%20x',
      '/explorer/team?id=t1&q=made-by%3Aai%20x',
    ]);
    // On Search results its words are the ones replaced: All Results alone.
    expect(searchMoreFor({ kind: 'search', q: 'old' })('new').map((m) => m.id)).toEqual([
      'all-results',
    ]);
    expect(searchMoreFor({ kind: 'recent' }, '/x')('a')[1]!.href).toBe('/x/recent?q=a');
  });
});
