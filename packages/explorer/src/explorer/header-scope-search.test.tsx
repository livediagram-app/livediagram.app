// The Explorer's header (liveworkspace/docs/specs/010-site/site.md "The Explorer"): its search box and Home's hero's
// are launchers of the host's Search panel (Work Tracker 1574), and the scope toggle stands in the header, the one
// place the scope changes (Work Tracker 1571).
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { useState, type ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { releaseSearchHold, takeSearchSeed } from '../search/handoff';
import { createFakeIndex, makeItem } from '../test/fakeClient';
import type { AppFilter } from '../words';
import type { ExplorerView } from '../views';
import { Explorer, type ExplorerProps } from './Explorer';

afterEach(() => releaseSearchHold());

function page(view: ExplorerView, over: Partial<ExplorerProps> = {}) {
  const onOpenSearch = vi.fn();
  const onPrepareSearch = vi.fn();
  const onFilterChange = vi.fn();
  const parts: { scope: ReactNode; search: ReactNode }[] = [];
  function Host() {
    const [filter, setFilter] = useState<AppFilter>('app');
    return (
      <Explorer
        app="liveplanner"
        client={
          createFakeIndex({
            items: [
              makeItem(1, { title: 'A plan', app: 'liveplanner' }),
              makeItem(2, { title: 'A canvas', app: 'livediagram' }),
            ],
          }).client
        }
        view={view}
        onNavigate={vi.fn()}
        itemHref={(i) => `/p/${i.id}`}
        onCreate={vi.fn()}
        viewerId="user_me"
        allLabel="All Apps"
        filter={filter}
        onFilterChange={(next) => {
          onFilterChange(next);
          setFilter(next);
        }}
        onOpenSearch={onOpenSearch}
        onPrepareSearch={onPrepareSearch}
        header={(p) => {
          parts.push(p);
          return (
            <header data-host-header="">
              {p.search}
              <span data-host-end="">{p.scope}</span>
            </header>
          );
        }}
        {...over}
      />
    );
  }
  render(<Host />);
  return { onOpenSearch, onPrepareSearch, onFilterChange, parts };
}

const box = () => screen.getByRole('textbox', { name: 'Search your work' }) as HTMLInputElement;

describe('the search box', () => {
  it('opens the Search panel on a click, holding the focus for it, and searches nothing inline', async () => {
    const { onOpenSearch } = page({ kind: 'all' });
    await screen.findByText('A plan');
    expect(box().getAttribute('aria-haspopup')).toBe('dialog');
    expect(box().placeholder).toBe('Search your work');
    fireEvent.click(box());
    expect(onOpenSearch).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(box());
    // No combobox, no suggestions: the panel is the search.
    expect(screen.queryByRole('combobox', { name: /Filter/ })).toBeNull();
    expect(screen.queryByRole('listbox', { name: 'Suggestions' })).toBeNull();
  });

  it('opens on Enter or typing once Tab has reached it, and not on the focus alone', async () => {
    const { onOpenSearch, onPrepareSearch } = page({ kind: 'all' });
    await screen.findByText('A plan');
    fireEvent.focus(box());
    expect(onPrepareSearch).toHaveBeenCalled();
    expect(onOpenSearch).not.toHaveBeenCalled();
    fireEvent.keyDown(box(), { key: 'a' });
    expect(onOpenSearch).not.toHaveBeenCalled();
    fireEvent.keyDown(box(), { key: 'Enter' });
    expect(onOpenSearch).toHaveBeenCalledTimes(1);
    fireEvent.change(box(), { target: { value: 'ro' } });
    expect(onOpenSearch).toHaveBeenCalledTimes(2);
    // What was typed waits in the box for the panel.
    expect(takeSearchSeed()).toBe('ro');
  });

  it('opens on Cmd or Ctrl+K while it holds the focus, as the page’s chord does elsewhere', async () => {
    const { onOpenSearch } = page({ kind: 'all' });
    await screen.findByText('A plan');
    fireEvent.keyDown(box(), { key: 'k' });
    expect(onOpenSearch).not.toHaveBeenCalled();
    fireEvent.keyDown(box(), { key: 'k', metaKey: true });
    fireEvent.keyDown(box(), { key: 'K', ctrlKey: true });
    expect(onOpenSearch).toHaveBeenCalledTimes(2);
  });

  it('waits for an input method’s word before opening', async () => {
    const { onOpenSearch } = page({ kind: 'all' });
    await screen.findByText('A plan');
    fireEvent.keyDown(box(), { key: 'Enter', isComposing: true });
    // A composing keystroke: the value changes under an input event that says it is composing.
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
    set.call(box(), 'に');
    box().dispatchEvent(new InputEvent('input', { bubbles: true, isComposing: true }));
    expect(onOpenSearch).not.toHaveBeenCalled();
    fireEvent.compositionEnd(box());
    expect(onOpenSearch).toHaveBeenCalledTimes(1);
  });

  it('opens from a press on the box around the words, but leaves the hero’s New its own', async () => {
    const { onOpenSearch } = page({ kind: 'home' });
    const hero = await screen.findByRole('textbox', { name: 'Search your work' });
    expect(hero.dataset.searchField).toBe('hero');
    const frame = hero.parentElement!;
    fireEvent.mouseDown(frame);
    expect(onOpenSearch).toHaveBeenCalledTimes(1);
    fireEvent.mouseDown(within(frame).getByRole('button', { name: 'New Plan' }));
    expect(onOpenSearch).toHaveBeenCalledTimes(1);
  });

  it('is not drawn without a panel to open', async () => {
    page({ kind: 'all' }, { onOpenSearch: undefined });
    await screen.findByText('A plan');
    expect(screen.queryByRole('textbox', { name: 'Search your work' })).toBeNull();
  });
});

describe('the header’s scope toggle', () => {
  it('stands in the host’s header, beside its account control, and re-scopes in place', async () => {
    const { onFilterChange } = page({ kind: 'all' });
    await screen.findByText('A plan');
    const end = document.querySelector<HTMLElement>('[data-host-end]')!;
    const toggle = within(end).getByRole('group', { name: 'Which apps' });
    fireEvent.click(within(toggle).getByRole('button', { name: /All Apps/ }));
    expect(onFilterChange).toHaveBeenCalledWith('all');
    expect(await screen.findByText('A canvas')).toBeTruthy();
    // The chip, its narrow form, says the same.
    expect(within(end).getByRole('button', { name: 'Show: All Apps' })).toBeTruthy();
  });

  it('is the only scope control on every page', async () => {
    for (const view of [
      { kind: 'home' },
      { kind: 'all' },
      { kind: 'recent' },
      { kind: 'shared' },
      { kind: 'trash' },
      { kind: 'archived' },
      { kind: 'gallery' },
    ] satisfies ExplorerView[]) {
      const { parts } = page(view);
      await screen.findAllByRole('heading', { level: 1 });
      expect(document.querySelectorAll('[data-header-scope]')).toHaveLength(1);
      expect(document.querySelector('[data-host-end] [data-header-scope]')).toBeTruthy();
      expect(screen.getAllByRole('group', { name: 'Which apps' })).toHaveLength(1);
      expect(parts.at(-1)!.scope).not.toBeNull();
      cleanup();
    }
  });

  it('is left out where the host shows no app switch', async () => {
    page({ kind: 'all' }, { showAppFilter: false });
    await screen.findByText('A plan');
    expect(document.querySelector('[data-header-scope]')).toBeNull();
    expect(screen.queryByRole('button', { name: /^Show:/ })).toBeNull();
  });
});
