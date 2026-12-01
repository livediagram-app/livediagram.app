// Home's reads, folded (README "How it loads"). Home opens with four questions about items, each asked from its own
// part of the page, and two about what was shared:
//
//   - Most Used and Recent: Recent's first page with Most Used beside it (HomePane);
//   - New: the items made most recently in the person's spaces (HomeNew);
//   - the hero's pill: how many items are in every space the person is in, My Work and each team (HomeHero);
//   - the first run: whether the person can open anything at all (WelcomeProvider);
//   - Home's dashboard: the pins, Live Now, the saved layout and the live calls (`dash`, home/useHomeDash);
//   - the sidebar's Shared With Me count (one page of Shared With Me).
//
// Asked in the same tick (the effects of one commit), the items' questions go to the index as one request
// (`view=recent&used=…&newest=…&mine=…&any=1&dash=…`), and the two Shared reads as one page of the larger size, each asker taking
// its own part. Asked alone, each is the one request it always was. A request is cancelled only once every asker
// has let go of it.

import {
  LIST_LIMIT_MAX,
  NEWEST_MAX,
  type App,
  type HomeDash,
  type IndexClient,
  type Item,
  type LiveNowWindow,
} from '@liveworkspace/index-client';
import type { AppFilter } from '../words';

/** Recent's first page and its Most Used. */
type RecentAsk = { limit: number; used: number };
type RecentAnswer = { items: Item[]; nextCursor: string | null; mostUsed: Item[] };
type MineAnswer = { count: number; more: boolean };

type HomeAsk = {
  recent?: RecentAsk;
  mine?: number;
  any?: true;
  newest?: number;
  dash?: LiveNowWindow;
};
type HomeAnswer = {
  recent?: RecentAnswer;
  mine?: MineAnswer;
  any?: boolean;
  newest?: Item[];
  dash?: HomeDash;
};

type SharedPage = Awaited<ReturnType<IndexClient['listShared']>>;

type Waiter<A, R> = {
  ask: A;
  resolve: (answer: R) => void;
  reject: (error: unknown) => void;
  signal?: AbortSignal;
};

type Batch<A, R> = { waiters: Waiter<A, R>[] };

const abortError = () => new DOMException('The read was cancelled.', 'AbortError');

/**
 * One request for the asks made under the same key in the same tick. `run` gets every live ask and a signal that
 * aborts only when every asker has aborted; each asker gets the shared answer back.
 */
function batcher<A, R>(run: (client: IndexClient, asks: A[], signal: AbortSignal) => Promise<R>) {
  const open = new WeakMap<IndexClient, Map<string, Batch<A, R>>>();
  return (client: IndexClient, key: string, ask: A, signal?: AbortSignal): Promise<R> =>
    new Promise<R>((resolve, reject) => {
      if (signal?.aborted) return reject(abortError());
      const waiter: Waiter<A, R> = { ask, resolve, reject, signal };
      signal?.addEventListener('abort', () => reject(abortError()), { once: true });
      let byKey = open.get(client);
      if (!byKey) open.set(client, (byKey = new Map()));
      const batch = byKey.get(key);
      if (batch) {
        batch.waiters.push(waiter);
        return;
      }
      const fresh: Batch<A, R> = { waiters: [waiter] };
      byKey.set(key, fresh);
      queueMicrotask(() => {
        byKey.delete(key);
        const live = fresh.waiters.filter((w) => !w.signal?.aborted);
        if (live.length === 0) return;
        const controller = new AbortController();
        let left = live.length;
        for (const w of live) {
          w.signal?.addEventListener(
            'abort',
            () => {
              left -= 1;
              if (left === 0) controller.abort();
            },
            { once: true },
          );
        }
        run(
          client,
          live.map((w) => w.ask),
          controller.signal,
        ).then(
          (answer) => {
            for (const w of live) w.resolve(answer);
          },
          (error: unknown) => {
            for (const w of live) w.reject(error);
          },
        );
      });
    });
}

const scopeKey = (app: App, filter: AppFilter) => (filter === 'app' ? app : '*');
const appOf = (app: App, filter: AppFilter) => (filter === 'app' ? { app } : {});

const homeBatch = batcher<HomeAsk & { scope: { app: App; filter: AppFilter } }, HomeAnswer>(
  async (client, asks, signal) => {
    const { app, filter } = asks[0]!.scope;
    const recents = asks.flatMap((a) => (a.recent ? [a.recent] : []));
    const mines = asks.flatMap((a) => (a.mine ? [a.mine] : []));
    const recent =
      recents.length > 0
        ? {
            limit: Math.max(...recents.map((r) => r.limit)),
            used: Math.max(...recents.map((r) => r.used)),
          }
        : null;
    const mine = mines.length > 0 ? Math.min(Math.max(...mines), LIST_LIMIT_MAX) : undefined;
    const any = asks.some((a) => a.any);
    const newests = asks.flatMap((a) => (a.newest ? [a.newest] : []));
    const newest = newests.length > 0 ? Math.min(Math.max(...newests), NEWEST_MAX) : undefined;
    // One window a read: asked in the same tick, every asker wants the same one (the dashboard's choice).
    const dash = asks.findLast((a) => a.dash !== undefined)?.dash;
    // Recent's page carries the others; without it, the smallest page of everything that opens carries them, and
    // itself says whether anything does.
    const res = await client.listItems(
      recent
        ? {
            view: 'recent',
            limit: recent.limit,
            used: recent.used,
            mine,
            any: any || undefined,
            newest,
            dash,
            ...appOf(app, filter),
          }
        : { view: 'search', limit: 1, mine, newest, dash, ...appOf(app, filter) },
      { signal },
    );
    const answer: HomeAnswer = {};
    if (recent)
      answer.recent = {
        items: res.items,
        nextCursor: res.nextCursor,
        mostUsed: res.mostUsed ?? [],
      };
    if (mine !== undefined && res.mine) answer.mine = res.mine;
    if (any) answer.any = recent ? res.any : res.items.length > 0;
    if (newest !== undefined) answer.newest = res.newest ?? [];
    if (dash !== undefined) answer.dash = res.dash ?? NO_DASH;
    return answer;
  },
);

function askHome(
  c: IndexClient,
  app: App,
  filter: AppFilter,
  ask: HomeAsk,
  signal?: AbortSignal,
): Promise<HomeAnswer> {
  return homeBatch(c, scopeKey(app, filter), { ...ask, scope: { app, filter } }, signal);
}

/** Most Used and Recent's read: Recent's first page with Most Used, folded with Home's other reads asked with it. */
export async function readRecentForHome(
  c: IndexClient,
  app: App,
  filter: AppFilter,
  recent: RecentAsk,
  signal?: AbortSignal,
): Promise<RecentAnswer> {
  const answer = await askHome(c, app, filter, { recent }, signal);
  return answer.recent!;
}

/**
 * New's read: up to `limit` items made most recently in the person's own space and their teams', folded with Home's
 * other reads asked with it. An index that doesn't answer `newest` answers none, so the section stays away rather
 * than costing a request of its own.
 */
export async function readNewestForHome(
  c: IndexClient,
  app: App,
  filter: AppFilter,
  limit: number,
  signal?: AbortSignal,
): Promise<Item[]> {
  const answer = await askHome(c, app, filter, { newest: limit }, signal);
  return answer.newest!.slice(0, limit);
}

/** What an index that doesn't answer `dash` gives the dashboard: nothing pinned, nothing live, the default layout. */
export const NO_DASH: HomeDash = { pins: [], live: [], calls: {}, layout: null };

/**
 * Home's dashboard (pins, Live Now over `window` minutes, the saved layout and the live calls), folded with Home's
 * other reads asked with it, so the dashboard costs no request of its own.
 */
export async function readDashForHome(
  c: IndexClient,
  app: App,
  filter: AppFilter,
  window: LiveNowWindow,
  signal?: AbortSignal,
): Promise<HomeDash> {
  const answer = await askHome(c, app, filter, { dash: window }, signal);
  return answer.dash!;
}

/** The count of every space the person is in (My Work and each team) up to `cap`, for the hero's pill. */
export async function readMineCount(
  c: IndexClient,
  app: App,
  filter: AppFilter,
  cap: number,
  signal?: AbortSignal,
): Promise<MineAnswer> {
  const answer = await askHome(c, app, filter, { mine: cap }, signal);
  if (answer.mine) return answer.mine;
  // An index that doesn't count beside a page: one page of every space (no team named), counted.
  const res = await c.listItems({ view: 'all', limit: cap, ...appOf(app, filter) }, { signal });
  return { count: res.items.length, more: res.nextCursor !== null };
}

/** Whether the person can open anything at all, for the first run. */
export async function readAnyItem(
  c: IndexClient,
  app: App,
  filter: AppFilter,
  signal?: AbortSignal,
): Promise<boolean> {
  const answer = await askHome(c, app, filter, { any: true }, signal);
  if (answer.any !== undefined) return answer.any;
  const res = await c.listItems({ view: 'search', limit: 1, ...appOf(app, filter) }, { signal });
  return res.items.length > 0;
}

const sharedBatch = batcher<{ app: App; filter: AppFilter; limit: number }, SharedPage>(
  (client, asks, signal) => {
    const { app, filter } = asks[0]!;
    const limit = Math.min(Math.max(...asks.map((a) => a.limit)), LIST_LIMIT_MAX);
    return client.listShared({ limit, ...appOf(app, filter) }, { signal });
  },
);

/**
 * Shared With Me's first page of `limit`, folded with any other first page of it asked in the same tick: the larger
 * page is read once and each asker takes its own (`shared` cut to its limit; `more` whether its own page was full).
 */
export async function readSharedFirstPage(
  c: IndexClient,
  app: App,
  filter: AppFilter,
  limit: number,
  signal?: AbortSignal,
): Promise<{ shared: SharedPage['shared']; more: boolean }> {
  const res = await sharedBatch(c, scopeKey(app, filter), { app, filter, limit }, signal);
  return {
    shared: res.shared.slice(0, limit),
    more: res.shared.length > limit || res.nextCursor !== null,
  };
}
