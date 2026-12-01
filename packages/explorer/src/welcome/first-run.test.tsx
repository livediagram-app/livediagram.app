import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakeIndex, makeItem } from '../test/fakeClient';
import { Explorer, type ExplorerProps } from '../explorer/Explorer';
import type { WelcomeManifest, WelcomeOptions } from './types';

const MANIFEST: WelcomeManifest = {
  name: 'liveplanner',
  pillFree: 'Free, no trackers',
  blanks: [
    {
      id: 'blank-plan',
      name: 'Blank Plan',
      href: 'https://lp/new?template=blank-plan',
      svg: '<svg/>',
    },
  ],
  popular: [
    {
      id: 'kanban',
      name: 'Kanban Board',
      description: 'Columns',
      href: 'https://lp/new?template=kanban',
    },
  ],
  fan: ['kanban'],
  startBlankHref: 'https://lp/new?start=blank',
  allTemplatesHref: 'https://lp/new',
  searchHref: (q) => `https://lp/new?q=${encodeURIComponent(q)}`,
};

function renderHome(index: ReturnType<typeof createFakeIndex>, over: Partial<ExplorerProps> = {}) {
  const onSelected = vi.fn();
  const onFirstRun = vi.fn();
  const welcome: WelcomeOptions = {
    manifest: MANIFEST,
    signedIn: false,
    signInHref: '/sign-in',
    onSelected,
    onFirstRun,
  };
  render(
    <Explorer
      app="liveplanner"
      client={index.client}
      view={{ kind: 'home' }}
      onNavigate={vi.fn()}
      itemHref={(item) => `/open/${item.id}`}
      onCreate={vi.fn()}
      welcome={welcome}
      {...over}
    />,
  );
  return { onSelected, onFirstRun };
}

describe('Home’s first run', () => {
  beforeEach(() => localStorage.clear());

  it('greets someone with nothing yet with the app’s starts, its template search and a way back', async () => {
    const index = createFakeIndex();
    const { onSelected, onFirstRun } = renderHome(index);
    expect(await screen.findByRole('heading', { name: 'Start Blank' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Popular Templates' })).toBeTruthy();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(
      'Welcome to liveplanner. What are you making first?',
    );
    expect(screen.getByText('Free, no trackers')).toBeTruthy();
    expect(screen.getByText('No sign-up to start')).toBeTruthy();
    const start = document.querySelector('[data-welcome-start="blank-plan"]') as HTMLAnchorElement;
    expect(start.href).toBe('https://lp/new?template=blank-plan');
    expect(start.querySelector('img')?.getAttribute('src')).toMatch(/^data:image\/svg\+xml/);
    expect(decodeURIComponent(start.querySelector('img')!.getAttribute('src')!)).toContain(
      'xmlns="http://www.w3.org/2000/svg"',
    );
    expect(screen.getByRole('link', { name: 'Browse All Templates' }).getAttribute('href')).toBe(
      'https://lp/new',
    );
    expect(screen.getByRole('link', { name: 'Sign In' }).getAttribute('href')).toBe('/sign-in');
    expect(screen.getByRole('searchbox', { name: 'Search templates' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Start Blank' }).getAttribute('href')).toBe(
      'https://lp/new?start=blank',
    );
    expect(onFirstRun).toHaveBeenCalled();
    fireEvent.click(start);
    expect(onSelected).toHaveBeenCalledWith('Welcome.Blank');
    // One small question for the answer, in this app, asked beside Most Used and Recent's read (data/homeReads.ts).
    const probe = index.calls.find(
      (c) => c.method === 'listItems' && (c.args[0] as { any?: boolean }).any === true,
    );
    expect(probe?.args[0]).toMatchObject({ view: 'recent', any: true, app: 'liveplanner' });
    expect(index.count('listItems')).toBe(1);
  });

  it('lays its sections out by its own width: reading order kept, Popular Templates beside the blanks when wide', async () => {
    renderHome(createFakeIndex());
    await screen.findByRole('heading', { name: 'Start Blank' });
    const root = document.querySelector('[data-home-welcome]')!;
    // A size container, so the columns follow the pane (the sidebar takes its share), never the window.
    expect(root.className).toContain('@container');
    const layout = root.querySelector('[data-welcome-layout]')!;
    expect(layout.className).toContain('@6xl:grid-cols-[22rem_minmax(0,1fr)]');
    const sections = [...layout.querySelectorAll(':scope > [data-home-section]')];
    expect(sections.map((s) => s.getAttribute('data-home-section'))).toEqual([
      'start-blank',
      'popular-templates',
      'have-work',
    ]);
    expect(sections[1]!.className).toContain('@6xl:col-start-2');
    expect(sections[2]!.className).toContain('@6xl:col-start-1');
    // In the wide rail a blank is a row; a template's picture keeps its card's proportions.
    const blank = document.querySelector('[data-welcome-start="blank-plan"]')!;
    expect(blank.className).toContain('@6xl:flex-row');
    const template = document.querySelector('[data-welcome-start="kanban"] > span')!;
    expect(template.className).toContain('@6xl:aspect-[2/1]');
  });

  it('greets without a gap for the name while the app’s welcome loads', async () => {
    const index = createFakeIndex();
    renderHome(index, { welcome: { manifest: null, signedIn: false } });
    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Welcome. What are you making first?',
      }),
    ).toBeTruthy();
  });

  it('shows each start’s whole name and description, wrapped rather than clamped', async () => {
    const long =
      'An empty form to share by link: add your questions, then choose a board or a sheet for the answers.';
    const index = createFakeIndex();
    renderHome(index, {
      welcome: {
        manifest: {
          ...MANIFEST,
          blanks: [{ ...MANIFEST.blanks[0]!, description: long }],
          popular: [
            {
              ...MANIFEST.popular[0]!,
              name: 'Sailboat Retrospective With A Long Name',
              description: long,
            },
          ],
        },
        signedIn: true,
      },
    });
    expect(await screen.findByRole('heading', { name: 'Start Blank' })).toBeTruthy();
    const texts = [
      ...document.querySelectorAll<HTMLElement>(
        '[data-welcome-start-name], [data-welcome-start-description]',
      ),
    ];
    expect(texts).toHaveLength(4);
    expect(texts.filter((t) => t.textContent === long)).toHaveLength(2);
    for (const t of texts) {
      expect(t.className).not.toMatch(
        /\b(truncate|line-clamp-\S+|text-ellipsis|whitespace-nowrap)\b/,
      );
      expect(t.className).toMatch(/\bbreak-words\b/);
    }
    // Each card fills its grid cell, so a row's cards stand as tall as its tallest.
    for (const card of document.querySelectorAll('[data-welcome-start]'))
      expect(card.className).toMatch(/\bh-full\b/);
  });

  it('shows the ordinary Home to someone with anything to open', async () => {
    const index = createFakeIndex({ items: [makeItem(1)] });
    renderHome(index);
    expect(await screen.findByRole('heading', { name: 'Recent' })).toBeTruthy();
    // Most Used and Recent, the hero's count and the first-run question: one request.
    await waitFor(() => expect(index.count('listItems')).toBe(1));
    expect(screen.queryByRole('heading', { name: 'Start Blank' })).toBeNull();
    expect(screen.getByRole('heading', { level: 1 }).textContent).not.toMatch(/Welcome/);
  });

  it('asks nothing without a welcome', async () => {
    const index = createFakeIndex();
    renderHome(index, { welcome: undefined });
    expect(await screen.findByRole('heading', { name: 'Recent' })).toBeTruthy();
    expect(
      index.calls.some(
        (c) =>
          c.method === 'listItems' &&
          ((c.args[0] as { view?: string }).view === 'search' ||
            (c.args[0] as { any?: boolean }).any !== undefined),
      ),
    ).toBe(false);
  });

  it('offers no way back to someone signed in', async () => {
    const index = createFakeIndex();
    renderHome(index, {
      welcome: { manifest: MANIFEST, signedIn: true, signInHref: '/sign-in' },
    });
    expect(await screen.findByRole('heading', { name: 'Start Blank' })).toBeTruthy();
    expect(screen.getByText('Saved to your account')).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Already Have Work?' })).toBeNull();
  });
});
