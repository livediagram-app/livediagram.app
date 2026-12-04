import { describe, expect, it, vi } from 'vitest';
import { reportOwnerActivity } from '../../activity';
import type { OutboxRow } from '../../outbox';
import {
  collabPushOf,
  drainRoomOutbox,
  elementsOfTabData,
  forgetRoomImageRefs,
  pushRoomImageRefs,
  readRoomContentSummary,
  roomItemSummary,
  roomOutbox,
  roomTables,
  soleEditorPerson,
  syncRoomImageRefs,
  type RoomCollabPush,
  type RoomImages,
} from './outbox';
import { ROOM_TABLES, roomTestDb } from './test-db';

const thread = (over: Record<string, unknown> = {}) => ({
  elementId: 'e1',
  elementLabel: 'Box',
  resolved: false,
  commentCount: 1,
  participantIds: ['a'],
  mentionedIds: [],
  latestText: 'hi',
  latestAuthorName: null,
  latestAuthorColor: null,
  latestAuthorId: null,
  firstAt: 1,
  latestAt: 2,
  ...over,
});
const action = (over: Record<string, unknown> = {}) => ({
  elementId: 'e1',
  actionId: 'a1',
  elementLabel: 'Box',
  name: 'Do it',
  description: '',
  status: 'open',
  assigneeUserId: null,
  assigneeMemberId: 'm1',
  assigneeName: 'Ada',
  assignerId: 'u1',
  assignerName: 'Ben',
  teamId: null,
  createdAt: 1,
  updatedAt: 2,
  ...over,
});

describe('roomTables', () => {
  it("names a room's tables and outbox by its item, `document` by default", () => {
    expect(roomTables()).toEqual({
      itemTable: 'document',
      linkTable: 'document_tabs',
      itemColumn: 'document_id',
    });
    expect(roomTables('design')).toEqual({
      itemTable: 'design',
      linkTable: 'design_tabs',
      itemColumn: 'design_id',
    });
    expect(roomOutbox()).toEqual({ table: 'outbox', itemColumn: 'document_id' });
    expect(roomOutbox('design')).toEqual({ table: 'outbox', itemColumn: 'design_id' });
  });
});

describe('collabPushOf', () => {
  it('names the sole editor on a resolved thread and a done action, nobody otherwise', () => {
    const push = collabPushOf(
      [
        thread({
          resolved: true,
          agentIds: ['x'],
          latestAgent: 'Claude',
          aiState: 'asks',
          mentionedBy: {},
        }),
      ],
      [action({ status: 'done', due: '2026-12-03' })],
      { by: 'u9' },
    );
    expect(push.threads[0]).toMatchObject({
      resolvedById: 'u9',
      latestAuthorName: '',
      latestAuthorColor: '',
      latestAuthorId: null,
      agentIds: ['x'],
      latestAgent: 'Claude',
      aiState: 'asks',
      mentionedBy: {},
    });
    expect(push.actions[0]).toMatchObject({ doneById: 'u9', due: '2026-12-03', assigneeId: 'm1' });
    const open = collabPushOf([thread()], [action()]);
    expect(open.threads[0]).toMatchObject({ resolvedById: null });
    expect(open.threads[0]).not.toHaveProperty('agentIds');
    expect(open.actions[0]).toMatchObject({ doneById: null });
    expect(open.actions[0]).not.toHaveProperty('due');
    expect(open).not.toHaveProperty('tabName');
    expect(open).not.toHaveProperty('suggestions');

    // The assignee is the account when there is one, the team member otherwise, and nobody when neither.
    const assigned = collabPushOf(
      [],
      [action({ assigneeUserId: 'u5' }), action({ assigneeUserId: null, assigneeMemberId: null })],
    );
    expect(assigned.actions.map((x) => x.assigneeId)).toEqual(['u5', null]);
  });

  it("carries the tab's name and its suggestions only when given", () => {
    const push = collabPushOf([], [], { tabName: 'Board', suggestions: [{ id: 's' }] });
    expect(push).toEqual({
      tabName: 'Board',
      threads: [],
      actions: [],
      suggestions: [{ id: 's' }],
    });
    expect(collabPushOf([], [], { suggestions: [] })).toEqual({ threads: [], actions: [] });
  });
});

describe('elementsOfTabData', () => {
  it('answers the elements, or none for a body without them or one that is not JSON', () => {
    expect(elementsOfTabData('{"elements":[{"id":"a"}]}')).toEqual([{ id: 'a' }]);
    expect(elementsOfTabData('{"elements":{}}')).toEqual([]);
    expect(elementsOfTabData('not json')).toEqual([]);
  });
});

describe('soleEditorPerson', () => {
  it('names the one editor with their colour, or a default, and nobody for none', async () => {
    expect(await soleEditorPerson(null, async () => null)).toBeNull();
    expect(await soleEditorPerson('u1', async () => ({ name: 'Ada', color: '#111111' }))).toEqual({
      id: 'u1',
      name: 'Ada',
      color: '#111111',
    });
    expect(await soleEditorPerson('u1', async () => null)).toEqual({
      id: 'u1',
      name: 'Someone',
      color: '#94a3b8',
    });
  });
});

const SHAPE = {
  statsSql: `(SELECT '{"mode":"diagram","elements":3,"comments":1,"bytes":9}' WHERE ?1 IS NOT NULL) AS doc_stats`,
};

function summaryDb() {
  const { db, raw } = roomTestDb(ROOM_TABLES);
  raw.exec(`INSERT INTO document VALUES ('doc', 77, '')`);
  return { db, raw };
}
const tab = (
  raw: ReturnType<typeof summaryDb>['raw'],
  id: string,
  data: string,
  count: number | null,
  order: number,
) => {
  raw.prepare('INSERT INTO tabs (id, data, element_count) VALUES (?, ?, ?)').run(id, data, count);
  raw.prepare(`INSERT INTO document_tabs VALUES ('doc', ?, ?)`).run(id, order);
};

describe('readRoomContentSummary', () => {
  it('counts each tab, reads an unknown count as -1 and content, and reads its head', async () => {
    const { db, raw } = summaryDb();
    tab(raw, 't1', '{"elements":[]}', null, 0);
    tab(raw, 't2', '{"elements":[]}', 0, 1);
    const { summary, savedAt, ownerId } = await readRoomContentSummary(db, SHAPE, 'doc');
    expect(summary).toEqual({
      firstTabCount: -1,
      tabCounts: { t1: -1, t2: 0 },
      stats: { mode: 'diagram', elements: 3, comments: 1, bytes: 9 },
      hasContent: true,
      communityListed: false,
    });
    expect(savedAt).toBe(77);
    // An empty owner is none.
    expect(ownerId).toBeNull();
  });

  it("takes a body that is not JSON, one with elements, or the product's own content as content", async () => {
    for (const [data, contentWhen, has] of [
      ['{"elements":[]}', [], false],
      ['not json', [], true],
      ['{"elements":[{"id":"a"}]}', [], true],
      ['{"elements":[],"articles":[{"id":"x"}]}', [], false],
      [
        '{"elements":[],"articles":[{"id":"x"}]}',
        ["EXISTS (SELECT 1 FROM json_each(t.data, '$.articles'))"],
        true,
      ],
    ] as const) {
      const { db, raw } = summaryDb();
      tab(raw, 't1', data, 0, 0);
      const { summary } = await readRoomContentSummary(db, { ...SHAPE, contentWhen }, 'doc');
      expect(summary.hasContent).toBe(has);
    }
  });

  it('reads the stats through the product, or none when they do not parse, and the Community listing', async () => {
    const { db, raw } = summaryDb();
    raw.exec(`INSERT INTO community_post VALUES (NULL, 'public')`);
    const bad = { ...SHAPE, statsSql: `(SELECT '{' WHERE ?1 IS NOT NULL) AS doc_stats` };
    expect((await readRoomContentSummary(db, bad, 'doc')).summary).toMatchObject({
      stats: null,
      firstTabCount: null,
      hasContent: false,
      communityListed: true,
    });
    const none = { ...SHAPE, statsSql: `(SELECT NULL WHERE ?1 IS NOT NULL) AS doc_stats` };
    expect((await readRoomContentSummary(db, none, 'doc')).summary.stats).toBeNull();
    const own = { ...SHAPE, readStats: () => ({ elements: 1, comments: 0, bytes: 0 }) };
    expect((await readRoomContentSummary(db, own, 'doc')).summary.stats).toEqual({
      elements: 1,
      comments: 0,
      bytes: 0,
    });
    // An item that is not there reads as never saved, with no owner.
    expect(await readRoomContentSummary(db, SHAPE, 'gone')).toMatchObject({
      savedAt: 0,
      ownerId: null,
    });
  });
});

describe('roomItemSummary', () => {
  it('carries the numbers under the mode, empty as the kit says, and the Public badge when listed', () => {
    const summary = {
      firstTabCount: 0,
      tabCounts: {},
      stats: null,
      hasContent: false,
      communityListed: true,
    };
    expect(roomItemSummary(summary, 'pages')).toEqual({
      mode: 'pages',
      elements: 0,
      comments: 0,
      bytes: 0,
      empty: true,
      hasContent: false,
      public: true,
    });
    expect(
      roomItemSummary(
        {
          ...summary,
          firstTabCount: 2,
          communityListed: false,
          stats: { elements: 2, comments: 1, bytes: 5 },
        },
        'pages',
      ),
    ).toEqual({
      mode: 'pages',
      elements: 2,
      comments: 1,
      bytes: 5,
      empty: false,
      hasContent: false,
    });
  });
});

const media = (ok = true) => {
  const syncRefs = vi.fn(async () =>
    ok ? { ok: true as const, status: 200 } : { ok: false as const, status: 503 },
  );
  return { syncRefs } as unknown as { syncRefs: typeof syncRefs } & Parameters<
    typeof syncRoomImageRefs
  >[0];
};

describe('the images', () => {
  it('sends the whole set, capped with a log line, and throws when the service refuses', async () => {
    const m = media();
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const many = Array.from({ length: 1001 }, (_, i) => `img-${i}`);
    await syncRoomImageRefs(m, 'doc', many);
    expect(error).toHaveBeenCalledOnce();
    error.mockRestore();
    await expect(syncRoomImageRefs(media(false), 'doc', [])).rejects.toThrow(
      'media refs sync failed: 503',
    );
    await forgetRoomImageRefs(m, 'doc');
    expect(m.syncRefs).toHaveBeenLastCalledWith({
      documents: [{ document: 'doc', images: [] }],
      complete: true,
    });
    await forgetRoomImageRefs(null, 'doc');
  });

  it('grants the placed images, then sends them with the kept ones, once each; nothing without the service', async () => {
    const m = media();
    const grant = vi.fn(async () => {});
    const images: RoomImages = {
      media: m,
      placed: async () => ['a', 'b'],
      grant,
      kept: async () => ['b', 'c'],
    };
    expect(await pushRoomImageRefs('doc', images, ['edit-key'])).toBe(true);
    expect(grant).toHaveBeenCalledWith(['a', 'b'], ['edit-key'], expect.any(Number));
    expect(m.syncRefs).toHaveBeenCalledWith({
      documents: [{ document: 'doc', images: ['a', 'b', 'c'] }],
      complete: true,
    });
    expect(await pushRoomImageRefs('doc', { ...images, media: null }, [])).toBe(false);
  });
});

// The index's outbox kit as the drain uses it: an in-memory outbox, a drain that pushes every collab key it is given.
const kit = vi.hoisted(() => ({
  rows: [] as { id: number; kind: string; key: string; retry_at?: number }[],
  fail: false,
  settled: [] as { done: readonly number[]; failed: readonly unknown[] }[],
  tended: [] as unknown[],
  pushes: [] as unknown[],
}));
vi.mock('../../outbox', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../outbox')>()),
  readOutbox: async () => kit.rows,
  dueOutboxRows: (r: OutboxRow[]) => r.filter((row) => (row.retry_at ?? 0) <= Date.now()),
  editedOf: (key: string) => ({ actorId: key.split(':')[1] ?? null }),
  drainIndexOutbox: async (
    _id: string,
    due: OutboxRow[],
    _client: unknown,
    source: {
      collab(tabId: string): Promise<unknown>;
      summary(): Promise<{ ownerId?: string | null; updatedAt: number }>;
      onSummary?(ownerId: string, at: number): Promise<void>;
    },
  ) => {
    for (const row of due.filter((r) => r.kind === 'tab'))
      kit.pushes.push(await source.collab(row.key));
    if (due.some((r) => r.kind === 'summary')) {
      const { ownerId, updatedAt } = await source.summary();
      if (ownerId) await source.onSummary?.(ownerId, updatedAt);
    }
    return kit.fail
      ? {
          done: [],
          failed: [{ ids: due.map((r) => r.id), error: new Error('down') }],
          pushes: 0,
          more: false,
        }
      : { done: due.map((r) => r.id), failed: [], pushes: due.length, more: false };
  },
  settleOutbox: async (
    _db: unknown,
    _outbox: unknown,
    _id: string,
    _rows: unknown,
    outcome: { done: readonly number[]; failed: readonly unknown[] },
  ) => {
    kit.settled.push(outcome);
    return { parked: 0 };
  },
  capCollabPush: (push: unknown) => push,
}));
vi.mock('../../outbox-parked', () => ({
  tendParkedOutbox: async (_db: unknown, _outbox: unknown, _id: string, drain: unknown) =>
    void kit.tended.push(drain),
}));
vi.mock('../../activity', () => ({ reportOwnerActivity: vi.fn(async () => {}) }));

function fakeKit(rows: OutboxRow[], fail = false) {
  Object.assign(kit, { rows, fail, settled: [], tended: [], pushes: [] });
  return kit;
}

function drainDb() {
  const { db, raw } = roomTestDb(ROOM_TABLES);
  raw.exec(`INSERT INTO document VALUES ('doc', 5, 'u1')`);
  raw.exec(
    `INSERT INTO tabs (id, name, data) VALUES ('t1', 'Board', '{"elements":[{"id":"e1"}]}')`,
  );
  raw.exec(`INSERT INTO document_tabs VALUES ('doc', 't1', 0)`);
  return db;
}
const row = (id: number, kind: string, key: string): OutboxRow => ({ id, kind, key });

describe('drainRoomOutbox', () => {
  const base = (db: D1Database) => ({
    env: {},
    db,
    itemId: 'doc',
    client: null,
    summary: {
      statsSql: `(SELECT NULL WHERE ?1 IS NOT NULL) AS doc_stats`,
      of: (summary: { hasContent: boolean }) => ({ hasContent: summary.hasContent }),
    },
    images: { media: null, placed: async () => [], grant: async () => {}, kept: async () => [] },
  });

  it("pushes each tab's rows naming the sole editor, its name where shown, and tends parked keys", async () => {
    const db = drainDb();
    const { settled, tended, pushes } = fakeKit([
      row(1, 'tab', 't1'),
      row(2, 'edit', 'edit:u7'),
      row(3, 'summary', ''),
      row(4, 'tab', 'gone'),
    ]);
    const note = vi.fn(
      async (_tab: string, _rows: unknown, _now: number, sole: () => Promise<unknown>) => sole(),
    );
    const opts = base(db);
    const result = await drainRoomOutbox({
      ...opts,
      collab: {
        rows: async (tab) => ({
          rows: {
            threads: tab ? [thread({ resolved: true })] : [],
            actions: [],
          },
          suggestions: tab ? [{ id: 's1' }] : [],
        }),
        tabName: true,
        watch: { watching: () => true, note },
        participant: async () => ({ name: 'Ada' }),
      },
    });
    expect(pushes[0]).toMatchObject({ tabName: 'Board', suggestions: [{ id: 's1' }] });
    expect((pushes[0] as RoomCollabPush).threads[0]).toMatchObject({ resolvedById: 'u7' });
    // A tab that is gone pushes no rows, so the index drops its own.
    expect(pushes[1]).toEqual({ threads: [], actions: [] });
    expect(note).toHaveBeenCalledTimes(2);
    expect(note.mock.calls[1]![1]).toBeNull();
    expect(await note.mock.results[0]!.value).toEqual({ id: 'u7', name: 'Ada', color: '#94a3b8' });
    // The owner's newest save goes to the accounts Worker, with no credentials where it has none.
    expect(reportOwnerActivity).toHaveBeenCalledWith(null, 'u1', 5);
    expect(settled[0]!.done).toEqual([1, 2, 3, 4]);
    expect(tended).toHaveLength(1);
    expect(result).toEqual({ keys: 4, pushes: 4, more: false });
  });

  it('pushes a tab bare when nothing is watching, no suggestions came and the one edit key names nobody', async () => {
    const db = drainDb();
    const { pushes } = fakeKit([row(1, 'tab', 't1'), row(2, 'edit', 'unreadable')]);
    const note = vi.fn(async () => null);
    await drainRoomOutbox({
      ...base(db),
      collab: {
        rows: async () => ({ rows: { threads: [thread({ resolved: true })], actions: [] } }),
        watch: { watching: () => false, note },
        participant: async () => null,
      },
    });
    expect(note).not.toHaveBeenCalled();
    expect(pushes).toHaveLength(1);
    expect(pushes[0]).not.toHaveProperty('suggestions');
    expect(pushes[0]).not.toHaveProperty('tabName');
    // Nobody is named as having resolved it.
    expect((pushes[0] as RoomCollabPush).threads[0]).toMatchObject({ resolvedById: null });
  });

  it('settles tab keys unpushed without an Inbox, and tends parked keys still', async () => {
    const db = drainDb();
    const { settled, tended, pushes } = fakeKit([
      row(1, 'tab', 't1'),
      row(2, 'edit', 'edit:a'),
      row(3, 'edit', 'edit:b'),
    ]);
    const result = await drainRoomOutbox({ ...base(db), collab: null });
    expect(pushes).toEqual([]);
    expect(settled[0]!.done).toEqual([1, 2, 3]);
    expect(tended).toHaveLength(1);
    expect(result.keys).toBe(3);
  });

  it('pushes the images beside the index under its own kind, and keeps their key when the service fails', async () => {
    const db = drainDb();
    const ok = fakeKit([row(1, 'media', ''), row(2, 'edit', 'edit:a')]);
    const okSettled = ok.settled;
    const m = media();
    const images = {
      media: m,
      placed: async () => ['p'],
      grant: async () => {},
      kept: async () => [],
    };
    const pushed = await drainRoomOutbox({
      ...base(db),
      collab: null,
      images,
      imagesKind: 'media',
    });
    expect(m.syncRefs).toHaveBeenCalledOnce();
    expect(okSettled[0]!.done).toEqual(expect.arrayContaining([1, 2]));
    expect(pushed.pushes).toBe(2);

    const down = fakeKit([row(1, 'images', '')]).settled;
    await drainRoomOutbox({
      ...base(db),
      collab: null,
      images: { ...images, media: media(false) },
    });
    expect(down[0]!.failed).toEqual([{ ids: [1], error: expect.any(Error) }]);

    // Without the service the key is done, and nothing counts as pushed.
    const none = fakeKit([row(1, 'images', '')]).settled;
    const quiet = await drainRoomOutbox({ ...base(db), collab: null });
    expect(none[0]!.done).toEqual([1]);
    expect(quiet.pushes).toBe(0);
  });

  it('keeps a failed index push for settleOutbox to count', async () => {
    const db = drainDb();
    const { settled } = fakeKit([row(1, 'summary', '')], true);
    await drainRoomOutbox({ ...base(db), collab: null });
    expect(settled[0]!.failed).toHaveLength(1);
  });
});
