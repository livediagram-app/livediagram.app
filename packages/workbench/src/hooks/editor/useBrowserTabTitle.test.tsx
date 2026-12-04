// @vitest-environment jsdom
import { cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { editorTabTitle, loadingTabTitle, useBrowserTabTitle } from './useBrowserTabTitle';

afterEach(() => {
  cleanup();
  document.head.innerHTML = '';
  document.title = '';
});

describe('useBrowserTabTitle', () => {
  it('sets the title, and puts it back when the route metadata rewrites it after hydration', async () => {
    document.title = 'Form | liveplanner';
    renderHook(() => useBrowserTabTitle('Job Application | liveplanner'));
    expect(document.title).toBe('Job Application | liveplanner');
    document.querySelector('title')!.textContent = 'Form | liveplanner';
    await waitFor(() => expect(document.title).toBe('Job Application | liveplanner'));
  });

  // The Thomas HQ open: the not-found route's metadata title landed after the warm paint named the Space.
  it('puts the title back when the framework replaces the title element', async () => {
    renderHook(() => useBrowserTabTitle('Thomas HQ | livehuddle'));
    const replaced = document.createElement('title');
    replaced.textContent = 'livehuddle';
    document.head.replaceChildren(replaced);
    await waitFor(() => expect(document.title).toBe('Thomas HQ | livehuddle'));
  });

  // A status screen (Canvas Not Found) names the tab over the item's own title, which the page still holds.
  it('lets a status screen name the tab over the item, and hands it back when the screen goes', async () => {
    const page = renderHook(({ t }: { t: string }) => useBrowserTabTitle(t), {
      initialProps: { t: 'Untitled canvas | livediagram' },
    });
    const screen = renderHook(() =>
      useBrowserTabTitle('Canvas Not Found | livediagram', { status: true }),
    );
    expect(document.title).toBe('Canvas Not Found | livediagram');
    // The item's title changing under the screen does not take the tab back.
    page.rerender({ t: 'Roadmap | livediagram' });
    expect(document.title).toBe('Canvas Not Found | livediagram');
    document.querySelector('title')!.textContent = 'livediagram';
    await waitFor(() => expect(document.title).toBe('Canvas Not Found | livediagram'));
    screen.unmount();
    expect(document.title).toBe('Roadmap | livediagram');
    page.unmount();
  });

  // Among equals the latest mounted holder names the tab, and the earlier one takes it back when that one goes.
  it('lets the latest of two status screens, or of two items, name the tab', () => {
    const first = renderHook(() => useBrowserTabTitle('Plan A | liveplanner'));
    const second = renderHook(() => useBrowserTabTitle('Plan B | liveplanner'));
    expect(document.title).toBe('Plan B | liveplanner');
    const archived = renderHook(() =>
      useBrowserTabTitle('Archived | liveplanner', { status: true }),
    );
    const missing = renderHook(() =>
      useBrowserTabTitle('Not Found | liveplanner', { status: true }),
    );
    expect(document.title).toBe('Not Found | liveplanner');
    missing.unmount();
    expect(document.title).toBe('Archived | liveplanner');
    archived.unmount();
    expect(document.title).toBe('Plan B | liveplanner');
    second.unmount();
    expect(document.title).toBe('Plan A | liveplanner');
    first.unmount();
  });

  it('leaves the title alone while there is none to show, follows a rename, and stops once unmounted', async () => {
    document.title = 'Form | liveplanner';
    const { rerender, unmount } = renderHook(
      ({ t }: { t: string | null }) => useBrowserTabTitle(t),
      {
        initialProps: { t: null as string | null },
      },
    );
    expect(document.title).toBe('Form | liveplanner');
    rerender({ t: 'Feedback | liveplanner' });
    expect(document.title).toBe('Feedback | liveplanner');
    unmount();
    document.title = 'Elsewhere';
    await new Promise((r) => setTimeout(r, 20));
    expect(document.title).toBe('Elsewhere');
  });
});

describe('editorTabTitle', () => {
  it('names the item, its tab and the app, leaving out a tab with no name yet', () => {
    expect(editorTabTitle('Plan', 'Board', 'liveplanner')).toBe('Plan | Board | liveplanner');
    expect(editorTabTitle('Plan', '  ', 'liveplanner')).toBe('Plan | liveplanner');
    expect(editorTabTitle('Plan', null, 'liveplanner')).toBe('Plan | liveplanner');
  });

  // An item still loading wore its Untitled placeholder ("Untitled canvas | livediagram") until it arrived.
  it('reads "Loading | <app>" while the item is loading, never its Untitled placeholder', () => {
    expect(editorTabTitle('Untitled canvas', null, 'livediagram', { loading: true })).toBe(
      'Loading | livediagram',
    );
    expect(editorTabTitle('Untitled plan', 'Board', 'liveplanner', { loading: true })).toBe(
      'Loading | liveplanner',
    );
    expect(loadingTabTitle('livehuddle')).toBe('Loading | livehuddle');
  });

  it('names the item once loaded, an unnamed one by its Untitled name', () => {
    expect(editorTabTitle('Roadmap', 'Board', 'livediagram', { loading: false })).toBe(
      'Roadmap | Board | livediagram',
    );
    expect(editorTabTitle('Untitled canvas', 'Page 1', 'livediagram', { loading: false })).toBe(
      'Untitled canvas | Page 1 | livediagram',
    );
  });

  // Work Tracker 1567: a copy opened under its copy's name, then renamed at the index; the rename reaches the editor as
  // the room's meta op (each app's title door), which renames the item there, and the tab follows with no reload.
  it('follows a cloned item’s rename straight away', () => {
    const page = renderHook(
      ({ name }: { name: string }) =>
        useBrowserTabTitle(editorTabTitle(name, 'Room 1', 'livehuddle', { loading: false })),
      { initialProps: { name: 'Team Huddle (Copy)' } },
    );
    expect(document.title).toBe('Team Huddle (Copy) | Room 1 | livehuddle');
    page.rerender({ name: 'Design Review' });
    expect(document.title).toBe('Design Review | Room 1 | livehuddle');
  });

  // A status screen (Canvas Not Found) still names the tab over a loading item's title.
  it('lets a status screen name the tab over a loading item', () => {
    renderHook(() =>
      useBrowserTabTitle(editorTabTitle('Untitled canvas', null, 'livediagram', { loading: true })),
    );
    expect(document.title).toBe('Loading | livediagram');
    renderHook(() => useBrowserTabTitle('Canvas Not Found | livediagram', { status: true }));
    expect(document.title).toBe('Canvas Not Found | livediagram');
  });
});
