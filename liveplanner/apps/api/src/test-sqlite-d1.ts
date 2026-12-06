import { DatabaseSync } from 'node:sqlite';
import { ItemDb, type ItemSql } from '@liveworkspace/index-app';
import { migratePlanSchema } from './plan-room/plan-schema';
import {
  bindTestRooms,
  nodeItemSql,
  nodeTransaction,
  testIndexGrant,
  testItemGrant,
  testListFolders,
  testOutboxFlush,
  testRequestGrant as requestTestGrant,
  testRoomNamespace,
  type TestGrantCaller,
} from '@liveworkspace/index-app/testing';
import type { AccessLevel } from '@liveplanner/api-schema';
import type { GrantCaller, GrantOutcome, PlanGrant } from './index-service';
import type { IndexClient, ShareAccess } from '@liveworkspace/index-client';
import type { Env, PlanEnv } from './types';

// The plans' storage for tests (docs/specs/015-api/api.md "Storage"): each plan's own SQLite is its Durable
// Object's in production; here every plan's tables sit in one in-memory node:sqlite database behind `env.PLAN_DB`,
// so a test arranges and asserts on them through one handle, and a handler runs as it does inside a plan's object.
// Foreign keys are on, as in a Durable Object. `env.PLAN_ROOM` answers the plan RPCs (plan-client.ts) from those
// same tables, and hands `fetch` (the room's relays) to the PLAN_ROOM the test passed, if any. `flush` drains what
// the plans owe the index (plan-outbox.ts) now.
//
// Not a `.test.ts` file, so vitest doesn't collect it as a suite.

// A Durable Object's SQLite refuses a statement with more than 100 bound parameters, where node:sqlite allows 32,766;
// the plans' storage here refuses one too, so a query that passes its tests cannot fail in production.
export const PLAN_SQL_BOUND_PARAMETERS_MAX = 100;

function withBoundParameterCap(inner: ItemSql): ItemSql {
  return {
    exec: (query, ...bindings) => {
      if (bindings.length > PLAN_SQL_BOUND_PARAMETERS_MAX) {
        throw new Error('too many SQL variables: SQLITE_ERROR');
      }
      return inner.exec(query, ...bindings);
    },
  };
}

export type SqliteD1 = {
  // The worker's bindings and the plans' (PLAN_DB): every content module runs against it.
  env: PlanEnv;
  // The raw handle, for arranging rows and asserting on them directly.
  sql: DatabaseSync;
  // Drain what the plans owe the index now (plan-outbox.ts), as a plan's alarm would.
  flush: () => Promise<void>;
};

export function sqliteD1(base: Partial<Env> = {}): SqliteD1 {
  const sql = new DatabaseSync(':memory:');
  sql.exec('PRAGMA foreign_keys = ON');
  const planSql = withBoundParameterCap(nodeItemSql(sql));
  migratePlanSchema((q) => planSql.exec(q));
  // Test scaffolding for what the index holds in production (liveworkspace/docs/specs/004-index/one-explorer.md): `test_plans`
  // writes a started plan's own row (what a create writes), and `test_share_links` holds the links the index
  // would grant through. `testGrantFor` (below) reads both, as the index's access rule does.
  sql.exec(`CREATE TEMP VIEW test_plans AS
    SELECT id, owner_id, name, team_id, source, saved_at, created_at, opens_in, tab_kind, template_family,
           0 AS shareable, NULL AS folder_id
      FROM plan`);
  sql.exec(`CREATE TEMP TRIGGER test_plans_insert INSTEAD OF INSERT ON test_plans
    BEGIN
      INSERT INTO plan (id, owner_id, name, team_id, source, saved_at, created_at, opens_in, tab_kind,
                        template_family)
      VALUES (NEW.id, NEW.owner_id, COALESCE(NEW.name, ''), NEW.team_id, NEW.source, COALESCE(NEW.saved_at, 0),
              MAX(COALESCE(NEW.created_at, 1), 1), NEW.opens_in, NEW.tab_kind, NEW.template_family)
      ON CONFLICT (id) DO UPDATE SET owner_id = excluded.owner_id, name = excluded.name,
        team_id = excluded.team_id, source = excluded.source, saved_at = excluded.saved_at,
        created_at = excluded.created_at;
    END`);
  sql.exec(`CREATE TEMP TABLE test_folders (
    id TEXT PRIMARY KEY, owner_id TEXT NOT NULL, team_id TEXT NULL, parent_id TEXT NULL, name TEXT NOT NULL)`);
  sql.exec(`CREATE TEMP TABLE test_share_links (
    code TEXT PRIMARY KEY, project_id TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'edit', level TEXT NULL,
    tab_id TEXT NULL, created_at INTEGER NOT NULL DEFAULT 0, expires_at INTEGER NULL, expiry TEXT NULL)`);

  // One drain at a time, every plan with keys, until each is empty.
  const push = testOutboxFlush(sql, {
    itemColumn: 'plan_id',
    mode: 'serial',
    drain: async (id) => (await import('./plan-room/plan-outbox')).drainOutbox(env, id),
  });

  const planDb = new ItemDb(planSql, {
    transaction: nodeTransaction(sql),
    ensureSchema: () => {},
    onWrite: () => {},
  });
  const env = { ...base, PLAN_DB: planDb.asD1() } as unknown as PlanEnv;
  Object.defineProperty(env, TEST_GRANT_HOOK, {
    value: (planId: string, who: TestGrantCaller) => testGrantFor(sql, planId, who),
    enumerable: false,
  });
  Object.defineProperty(env, TEST_SQL, { value: sql, enumerable: false });
  // A test that sets env.PLAN_ROOM later (its relay recorder) gets it wrapped the same way.
  bindTestRooms(env, 'PLAN_ROOM', base.PLAN_ROOM, (rooms) => testPlanRooms(env, sql, rooms));
  return { env, sql, flush: push };
}

const TEST_SQL = '__testSql';

// The index as a test's caller reaches it (index-service.ts `indexFor` and `requestGrant`, mocked with these): its
// grants by `testGrantFor`'s rule, and the folders in `test_folders` (a person's own, and their teams').
export function testIndexFor(env: unknown, caller: GrantCaller): IndexClient | null {
  const sql = (env as Record<string, unknown>)[TEST_SQL] as DatabaseSync | undefined;
  if (!sql) return null;
  const person = caller.kind === 'delegate' ? caller.personId : null;
  const teams = caller.kind === 'delegate' ? caller.teams : [];
  const client: Partial<IndexClient> = {
    grant: testIndexGrant((itemId, who) => testGrantFor(sql, itemId, who), person, teams),
    listFolders: testListFolders(sql, person, teams),
  };
  return client as IndexClient;
}

export async function testRequestGrant(
  env: Env,
  caller: GrantCaller,
  planId: string,
  share: ShareAccess | null,
): Promise<GrantOutcome> {
  return requestTestGrant(testIndexFor(env, caller), planId, share);
}

// What the index would grant on a plan in a test (test-route-context.ts): the owner and a member of its team
// edit; a live `test_share_links` code grants its level, on its tab. A create (no started plan yet) is the
// caller's own. Null for anything else.
export const TEST_GRANT_HOOK = '__testGrant';

export type { TestGrantCaller };

function testGrantFor(sql: DatabaseSync, itemId: string, who: TestGrantCaller): PlanGrant | null {
  return testItemGrant(sql, itemId, who, {
    item: 'plan',
    linkColumn: 'project_id',
    linkLevel: true,
  }) as PlanGrant | null;
}

// The plan RPCs (plan-client.ts) over the shared tables, and the room's `fetch` handed to the test's own
// PLAN_ROOM (a recorder of relays), or answered 404 without one.
function testPlanRooms(
  env: PlanEnv,
  sql: DatabaseSync,
  rooms: DurableObjectNamespace | undefined,
): DurableObjectNamespace {
  // The plan's Community post's link as the room reads it (plan-room.ts communityOf).
  const communityOf = async (planId: string) => {
    const cp = await import('./plan-room/community-post');
    const post = await cp.readCommunityPost(env);
    if (!post) return null;
    const meta = await (await import('./plan-room/plan-content')).readPlanMeta(env, planId);
    return { code: post.shareCode, open: cp.openCommunityCode(env, post, meta) === post.shareCode };
  };
  // The post when `code` is its open link (plan-room.ts openPost).
  const openPost = async (planId: string, code: string) => {
    const post = await communityOf(planId);
    if (!post || post.code !== code || !post.open) return null;
    return (await import('./plan-room/community-post')).readCommunityPost(env);
  };
  return testRoomNamespace(rooms, (id, roomOf) => ({
    outline: async (planId: string) =>
      (await import('./plan-room/plan-content')).readPlanOutline(env, planId),
    route: async (planId: string, request: Request, identity: unknown) =>
      (await import('./plan-room/plan-route')).answerPlanRequest(
        env,
        request,
        identity as never,
        () => {},
        await communityOf(planId),
      ),
    exportImage: async (
      planId: string,
      query: { tabId: string | null; code: string | null; ifVersion: number | null },
    ) => {
      const outline = await (await import('./plan-room/plan-content')).readPlanOutline(env, planId);
      if (!outline.meta) return { status: 'not_found' };
      // A Community post's link draws only while the post is open (plan-room.ts exportImage).
      const post = query.code ? await communityOf(planId) : null;
      const onPost = post !== null && post.code === query.code;
      if (onPost && !post.open) return { status: 'not_found' };
      const version = outline.savedAt;
      if (query.ifVersion === version) return { status: 'unchanged', version };
      if (
        query.tabId !== null &&
        !(await (await import('./db/tabs')).planHasTab(env, planId, query.tabId))
      ) {
        return { status: 'not_found' };
      }
      const svg = await (
        await import('./thumbnail')
      ).drawPlan(
        env,
        { id: planId, name: outline.meta.name, itemTypes: outline.itemTypes },
        query.tabId,
        { community: onPost },
      );
      return svg === null
        ? { status: 'empty', version }
        : { status: 'ok', body: svg, contentType: 'image/svg+xml; charset=utf-8', version };
    },
    // The Drive file's two halves (plan-room.ts exportFile and importFile).
    exportFile: async (planId: string, query: { ifVersion: number | null }) =>
      (await import('./plan-room/project-file')).exportProjectFile(env, planId, query.ifVersion),
    importFile: async (planId: string, file: unknown) =>
      (await import('./plan-room/project-file')).importProjectFile(env, planId, file as never),
    // The data export's two formats (plan-room.ts exportTables and exportComments).
    exportTables: async (planId: string) =>
      (await import('./plan-room/plan-export')).exportPlanTables(env, planId),
    exportComments: async (planId: string) =>
      (await import('./plan-room/plan-export')).exportPlanComments(env, planId),
    // A chart in another app reading a Sheet (plan-room.ts listSheets and readSheetRange), its watch kept on the test
    // database as the room keeps it in its own.
    listSheets: async (planId: string) =>
      (await import('./plan-room/sheet-source')).listPlanSheets(env, planId),
    readSheetRange: async (
      planId: string,
      ask: import('@liveworkspace/index-client').SheetRangeAsk,
      watcher: string | null,
    ) => {
      const result = await (
        await import('./plan-room/sheet-source')
      ).readPlanSheetRange(env, planId, ask);
      if (result.status === 'ok' && watcher) {
        const { SheetWatches } = await import('./plan-room/sheet-watchers');
        new SheetWatches(nodeItemSql(sql), () => null).watch(planId, ask.sheetId, watcher);
      }
      return result;
    },
    // A chart or table counting the plan's cards (plan-room.ts planDataList and planData), its watch kept likewise.
    planDataList: async (planId: string) =>
      (await import('./plan-room/plan-data-source')).listPlanData(env, planId),
    planData: async (
      planId: string,
      ask: import('@liveworkspace/index-client').PlanDataAsk,
      watcher: string | null,
    ) => {
      const result = await (
        await import('./plan-room/plan-data-source')
      ).readPlanData(env, planId, ask);
      if (result.status === 'ok' && watcher) {
        const { SheetWatches } = await import('./plan-room/sheet-watchers');
        new SheetWatches(nodeItemSql(sql), () => null).watch(planId, 'cards', watcher);
      }
      return result;
    },
    hasTab: async (planId: string, tabId: string) =>
      (await import('./db/tabs')).planHasTab(env, planId, tabId),
    item: async (planId: string, itemId: string) =>
      (await import('./db/items')).readItem(env, planId, itemId),
    exportCopy: async (
      planId: string,
      onlyTabId: string | null,
      copier: { by: string | null; code: string | null } | null,
      copyId: string | null = null,
    ) => {
      const post = copier?.code ? await communityOf(planId) : null;
      const community = post !== null && post.open && post.code === copier?.code;
      const copy = await (
        await import('./plan-room/plan-content')
      ).exportPlanCopy(env, planId, onlyTabId, null, community);
      if (copy && copyId !== null) {
        // As the room's door notes them (plan-room-doors.ts exportCopy).
        const claims = await import('./plan-room/copy-image-claims');
        const ids = onlyTabId === null ? null : copy.items.map((row) => String(row.id));
        const images = await claims.copiedPlacedImages(env, planId, ids);
        await claims.noteCopyClaim(env, planId, copyId, images, Date.now());
      }
      return copy ? { copy, community } : null;
    },
    community: (planId: string) => communityOf(planId),
    communityPostTitle: async (planId: string, code: string) =>
      (await openPost(planId, code))?.title ?? null,
    communityListing: async (planId: string, code: string) => {
      const stored = await openPost(planId, code);
      if (!stored) return null;
      const cp = await import('./plan-room/community-post');
      return { postId: stored.postId, author: await cp.communityPostAuthor(env, stored) };
    },
    joined: async (planId: string, personId: string) => {
      const meta = await (await import('./plan-room/plan-content')).readPlanMeta(env, planId);
      if (!meta) return;
      await (
        await import('./email/notifications')
      ).notifyProjectJoin(
        env,
        { id: planId, ownerId: meta.ownerId, name: meta.name, teamId: meta.teamId },
        personId,
      );
    },
    takeTitle: async (planId: string, title: string) =>
      (await import('./plan-room/plan-content')).takePlanTitle(env, planId, title),
    importCopy: async (planId: string, copy: unknown) =>
      (await import('./plan-room/plan-content')).importPlanCopy(env, planId, copy as never),
    // Everything the plan stored goes, and the room hears it as it did (its `/purge`).
    purge: async (planId: string) => {
      sql.exec('SAVEPOINT purge');
      try {
        sql
          .prepare(`DELETE FROM tabs WHERE id IN (SELECT tab_id FROM plan_tabs WHERE plan_id = ?)`)
          .run(planId);
        sql.prepare('DELETE FROM plan WHERE id = ?').run(planId);
        sql.prepare('DELETE FROM outbox WHERE plan_id = ?').run(planId);
        sql.exec('RELEASE purge');
      } catch (err) {
        sql.exec('ROLLBACK TO purge');
        sql.exec('RELEASE purge');
        throw err;
      }
      const room = roomOf(id);
      if (room) {
        const res = await room.fetch('https://room/purge', { method: 'POST' });
        if (!res.ok) throw new Error(`status ${res.status}`);
      }
    },
    revokeCodes: async () => 0,
    // A room that never heard where the item stands refuses no grant (Work Tracker 1323).
    takeGrantStanding: async () => null,
    // A card's comment threads across plans (plan-room/card-thread-store.ts), against the shared tables.
    threadsFor: async (planId: string, ids: string[], via: string) =>
      (await import('./plan-room/card-thread-store')).threadsForVia(env, planId, ids, via),
    // Its relays are awaited before it answers, so a test sees every plan told.
    threadWrite: async (planId: string, threadId: string, op: never, via: string) => {
      const relays: Promise<unknown>[] = [];
      const result = await (
        await import('./plan-room/card-thread-store')
      ).writeThread(env, planId, threadId, op, via, (p) => void relays.push(p));
      await Promise.all(relays);
      return result;
    },
    // A calendar feed link's fetch (plan-room.ts calendarFeed).
    calendarFeed: async (planId: string, call: never) =>
      (await import('./calendar/feed-room')).answerFeedCall(env, planId, call),
    threadsRelayed: async (planId: string, relay: never) =>
      (await import('./plan-room/card-thread-store')).threadsRelayed(env, planId, relay),
  }));
}

// A share link the index would grant through, for a test (as the index's createShareLink was called).
export function testShareLink(
  db: SqliteD1,
  projectId: string,
  code: string,
  role: AccessLevel,
  _expiry: string = 'never',
  tabId: string | null = null,
): void {
  db.sql
    .prepare(
      'INSERT INTO test_share_links (code, project_id, role, level, tab_id, created_at) VALUES (?, ?, ?, ?, ?, 1)',
    )
    .run(code, projectId, role, role, tabId);
}

// A copy as the index makes one (its `copy-to` call, routes/internal-items.ts), then opened by its new owner, as
// copyProject did in one step: the source's content into the new plan, which starts as `owner`'s, named `name`.
export async function testCopyPlan(
  env: PlanEnv,
  sourceId: string,
  newId: string,
  owner: string,
  name: string,
  onlyTabId: string | null = null,
  redactAuthorsFor: string | null = null,
): Promise<import('./types').ProjectDTO | null> {
  const content = await import('./plan-room/plan-content');
  const copy = await content.exportPlanCopy(env, sourceId, onlyTabId, redactAuthorsFor);
  if (!copy) return null;
  await content.importPlanCopy(env, newId, copy);
  const now = Date.now();
  await content.initPlan(env, newId, {
    name,
    ownerId: owner,
    teamId: null,
    source: null,
    opensIn: null,
    tabKind: null,
    templateFamily: null,
    savedAt: now,
    createdAt: now,
  });
  return (await import('./db/projects')).getProject(env, newId);
}
