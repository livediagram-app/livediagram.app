// @vitest-environment jsdom

// A live embed's target's tabs (live-embeds.md "Choosing a tab"): read from the target app's tabs route with the
// reader's own token, only well-formed tabs kept, none when it cannot be read; read again on each open.
import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { configureWorkbench, WORKBENCH_DEFAULTS } from '../../bindings';
import { testBindings } from '../../lib/testing/bindings';
import {
  LIVE_TABS_MAX,
  liveItemTabsUrl,
  loadLiveItemTabs,
  useLiveItemTabs,
} from './live-embed-tabs';

const plan = { app: 'liveplanner', itemId: 'p1' } as const;
const wiki = { app: 'liveknowledge', itemId: 'k 1' } as const;

function bind(bearer: string | null) {
  configureWorkbench(
    testBindings({
      api: { ...WORKBENCH_DEFAULTS.api, currentBearer: () => Promise.resolve(bearer) },
    }),
  );
}

afterEach(() => configureWorkbench(WORKBENCH_DEFAULTS));

describe('where a file’s tabs are read', () => {
  it('is its own app’s tabs route, from the page’s environment', () => {
    expect(liveItemTabsUrl(plan, 'www.livediagram.app')).toBe(
      'https://www.liveplanner.app/api/projects/p1/tabs',
    );
    expect(liveItemTabsUrl(wiki, 'www.livediagram.app')).toMatch(/\/api\/documents\/k%201\/tabs$/);
  });
});

describe('reading them', () => {
  it('asks with the reader’s own token and keeps only well-formed tabs, in order', async () => {
    bind('at-ada');
    const doFetch = vi.fn(async () =>
      Response.json({
        tabs: [
          { id: 't1', name: 'Board', kind: 'board' },
          { id: 'bad id', name: 'x' },
          { id: 't2' },
          null,
        ],
      }),
    );
    const tabs = await loadLiveItemTabs(plan, 'www.livediagram.app', doFetch);
    expect(tabs).toEqual([
      { id: 't1', name: 'Board' },
      { id: 't2', name: '' },
    ]);
    const [, init] = doFetch.mock.calls[0] as unknown as [string, RequestInit];
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer at-ada');
    expect(init.credentials).toBe('omit');
  });

  it('lists at most LIVE_TABS_MAX', async () => {
    bind('at-ada');
    const many = Array.from({ length: LIVE_TABS_MAX + 5 }, (_, i) => ({ id: `t${i}`, name: '' }));
    const tabs = await loadLiveItemTabs(plan, 'h', async () => Response.json({ tabs: many }));
    expect(tabs).toHaveLength(LIVE_TABS_MAX);
  });

  it('is none with no one to ask as, a refusal, a bad answer or no answer', async () => {
    bind(null);
    expect(await loadLiveItemTabs(plan, 'h', vi.fn() as never)).toBeNull();
    bind('at-ada');
    const refused = async () => new Response(null, { status: 404 });
    expect(await loadLiveItemTabs(plan, 'h', refused as never)).toBeNull();
    const odd = async () => Response.json({ tabs: 'no' });
    expect(await loadLiveItemTabs(plan, 'h', odd as never)).toBeNull();
    const offline = async () => {
      throw new Error('offline');
    };
    expect(await loadLiveItemTabs(plan, 'h', offline as never)).toBeNull();
  });
});

describe('the hook', () => {
  it('reads only while open, again on each open and on Try Again', async () => {
    const load = vi.fn(async () => [{ id: 't1', name: 'Board' }]);
    const { result, rerender } = renderHook(
      ({ open }: { open: boolean }) => useLiveItemTabs(plan, open, load),
      { initialProps: { open: false } },
    );
    expect(result.current.state).toBe('idle');
    expect(load).not.toHaveBeenCalled();
    rerender({ open: true });
    expect(result.current.state).toBe('loading');
    await waitFor(() => expect(result.current.state).toBe('ready'));
    rerender({ open: false });
    rerender({ open: true });
    await waitFor(() => expect(load).toHaveBeenCalledTimes(2));
    act(() => result.current.retry());
    await waitFor(() => expect(load).toHaveBeenCalledTimes(3));
  });

  it('says when they could not be read', async () => {
    const { result } = renderHook(() => useLiveItemTabs(plan, true, async () => null));
    await waitFor(() => expect(result.current.state).toBe('failed'));
  });
});
