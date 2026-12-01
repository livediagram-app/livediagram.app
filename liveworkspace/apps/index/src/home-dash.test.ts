// Home's dashboard beside the first page (`dash=M`, home-dash.ts): Live Now (the person's own and their teams' live
// items changed in the window, never a link's or another person's, in the app asked, with the last editor), the
// live calls of every item in the answer, and the bound: each statement walks its own index, never the table, and
// Home's read stays within its CPU budget over a large index.
import {
  ANONYMISED_PERSON,
  LIVE_NOW_MAX,
  type HomeDash,
  type Item,
} from '@liveworkspace/index-client';
import { cpuBudgetMs, cpuMsOfAsync } from '@liveworkspace/vitest-config/cpu-time';
import type { SQLInputValue } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import type { Person } from './auth';
import { buildCallsQuery, buildLiveNowQuery, buildPinsQuery } from './home-dash';
import { body, call, h, makeItem, person, useHarness } from './test-support';

useHarness();

type Page = { items: Item[]; nextCursor: string | null; dash?: HomeDash };
const list = async (auth: string, query: string) =>
  body<Page>(await call(`/items?${query}`, { auth }));
const MINUTE = 60_000;
const changedAt = (id: string, at: number) =>
  h.db.sql.prepare('UPDATE items SET updated_at = ? WHERE id = ?').run(at, id);
const liveTitles = (dash: HomeDash | undefined) => (dash?.live ?? []).map((l) => l.item.title);
let eventN = 0;
const edited = (itemId: string, actorId: string, actorName: string | null, at: number) =>
  h.db.sql
    .prepare(
      `INSERT INTO events (id, app, item_id, actor_id, actor_name, type, title, occurred_at)
       VALUES (?, 'liveplanner', ?, ?, ?, 'edited', 't', ?)`,
    )
    .run(`ev-${eventN++}`, itemId, actorId, actorName, at);
let callN = 0;
const liveCall = (
  itemId: string,
  spaceId: string,
  row: { people?: number; names?: string[]; endedAt?: number | null; startedAt?: number } = {},
) =>
  h.db.sql
    .prepare(
      `INSERT INTO item_calls (id, item_id, space_id, host_id, share_code, people, names, started_at, ended_at,
         updated_at)
       VALUES (?, ?, ?, 'user_host', NULL, ?, ?, ?, ?, 1)`,
    )
    .run(
      `ic-${callN++}`,
      itemId,
      spaceId,
      row.people ?? 2,
      JSON.stringify(row.names ?? ['Ada', 'Ben']),
      row.startedAt ?? Date.now() - MINUTE,
      row.endedAt ?? null,
    );

describe('Live Now', () => {
  it("lists the person's own and their teams' items changed in the window, the latest first", async () => {
    const ada = await person('user_ln_a', { teams: [{ id: 'team_ln' }] });
    const bob = await person('user_ln_b', { teams: [{ id: 'team_ln' }] });
    const now = Date.now();
    const own = await makeItem(ada.auth, { title: 'Own' });
    const team = await makeItem(bob.auth, { title: 'Team', teamId: 'team_ln' });
    const old = await makeItem(ada.auth, { title: 'Old' });
    const canvas = await makeItem(ada.auth, { title: 'Canvas', app: 'livediagram' });
    const bobs = await makeItem(bob.auth, { title: "Bob's own" });
    const linked = await makeItem(bob.auth, { title: 'Linked' });
    const trashed = await makeItem(ada.auth, { title: 'Trashed' });
    await call(`/items/${trashed.id}`, { method: 'DELETE', auth: ada.auth });
    // Reached through a link: Ada can open it, but it is not in her spaces.
    const made = await body<{ link: { code: string } }>(
      await call(`/items/${linked.id}/share`, {
        method: 'POST',
        auth: bob.auth,
        body: { level: 'view' },
      }),
    );
    await call(`/share/${made.link.code}`, { auth: ada.auth });
    changedAt(own.id, now - 2 * MINUTE);
    changedAt(team.id, now - MINUTE);
    changedAt(canvas.id, now - 3 * MINUTE);
    changedAt(old.id, now - 11 * MINUTE);
    changedAt(bobs.id, now - MINUTE);
    changedAt(linked.id, now - MINUTE);
    changedAt(trashed.id, now - MINUTE);
    // The newest edit names the editor; an older one by someone else doesn't.
    edited(team.id, 'user_someone', 'Someone', now - 5 * MINUTE);
    edited(team.id, bob.id, 'Bob', now - MINUTE);
    edited(canvas.id, ANONYMISED_PERSON, null, now - 3 * MINUTE);

    const home = await list(ada.auth, 'view=recent&limit=16&dash=10');
    expect(liveTitles(home.dash)).toEqual(['Team', 'Own', 'Canvas']);
    const [first, second, third] = home.dash!.live;
    expect(first).toMatchObject({
      editedAt: now - MINUTE,
      editor: { id: bob.id, name: 'Bob' },
      call: null,
    });
    expect(first!.item.teamId).toBe('team_ln');
    expect(second!.editor).toBeNull();
    // A closed account's edit: no id, no name.
    expect(third!.editor).toEqual({ id: null, name: null });
    // The hour's window reaches the older one.
    expect(liveTitles((await list(ada.auth, 'view=recent&dash=60')).dash)).toEqual([
      'Team',
      'Own',
      'Canvas',
      'Old',
    ]);
    // In one app.
    expect(liveTitles((await list(ada.auth, 'view=recent&app=liveplanner&dash=10')).dash)).toEqual([
      'Team',
      'Own',
    ]);
  });

  it('stops at LIVE_NOW_MAX', async () => {
    const ada = await person('user_ln_c');
    for (let k = 0; k < LIVE_NOW_MAX + 3; k++) await makeItem(ada.auth, { title: `I${k}` });
    const live = (await list(ada.auth, 'view=all&limit=1&dash=10')).dash!.live;
    expect(live).toHaveLength(LIVE_NOW_MAX);
  });

  it('answers only when asked, on a first page, and refuses another window', async () => {
    const ada = await person('user_ln_d');
    await makeItem(ada.auth, { title: 'One' });
    await makeItem(ada.auth, { title: 'Two' });
    expect((await list(ada.auth, 'view=all')).dash).toBeUndefined();
    const first = await list(ada.auth, 'view=all&limit=1&dash=10');
    expect(first.dash).toMatchObject({ layout: null, pins: [], calls: {} });
    const next = await list(ada.auth, `view=all&limit=1&dash=10&cursor=${first.nextCursor}`);
    expect(next.dash).toBeUndefined();
    for (const q of ['dash=0', 'dash=30', 'dash=x', 'dash=10.5', 'dash=']) {
      const res = await call(`/items?view=recent&${q}`, { auth: ada.auth });
      expect(res.status, q).toBe(400);
      expect(await body(res)).toEqual({ error: 'invalid_dash' });
    }
  });
});

describe("the answer's calls", () => {
  it('names the live call about each item, or in each Space, and leaves out an ended one', async () => {
    const ada = await person('user_lc_a');
    const doc = await makeItem(ada.auth, { title: 'Doc' });
    const ended = await makeItem(ada.auth, { title: 'Ended' });
    const quiet = await makeItem(ada.auth, { title: 'Quiet' });
    const space = await makeItem(ada.auth, { title: 'Room', app: 'livehuddle' });
    const space2 = await makeItem(ada.auth, { title: 'Room 2', app: 'livehuddle' });
    liveCall(doc.id, space.id, { people: 3, names: ['Ada', 'Ben', 'Cy'] });
    liveCall(ended.id, space2.id, { endedAt: Date.now() - MINUTE });
    // An old call nobody is in any more, past the start's grace, is not live either.
    liveCall(quiet.id, space2.id, { people: 0, startedAt: Date.now() - 60 * MINUTE });
    await call(`/pins/${doc.id}`, { method: 'PUT', auth: ada.auth, body: {} });

    const home = await list(ada.auth, 'view=all&limit=16&dash=10');
    const calls = home.dash!.calls;
    expect(Object.keys(calls).sort()).toEqual([doc.id, space.id].sort());
    expect(calls[doc.id]).toMatchObject({ people: 3, names: ['Ada', 'Ben', 'Cy'] });
    expect(calls[doc.id]!.link).toContain(space.id);
    expect(calls[space.id]).toEqual(calls[doc.id]);
    // Live Now's rows carry their call too.
    expect(home.dash!.live.find((l) => l.item.id === doc.id)!.call).toEqual(calls[doc.id]);
    // A pin away from the page still has its call.
    const narrow = await list(ada.auth, 'view=all&limit=1&app=livehuddle&dash=10');
    expect(narrow.dash!.pins.map((i) => i.id)).toEqual([doc.id]);
    expect(narrow.dash!.calls[doc.id]).toBeDefined();
  });
});

describe('the bound', () => {
  const plan = (sql: string, args: unknown[]) =>
    h.db.sql
      .prepare(`EXPLAIN QUERY PLAN ${sql}`)
      .all(...(args as SQLInputValue[]))
      .map((r) => String((r as { detail: string }).detail));
  const teams = Array.from({ length: 50 }, (_, k) => `team${k}`);
  const ada: Person = { id: 'user_big', kind: 'account', teams };
  const noScan = (lines: string[]) =>
    expect(
      lines.filter((l) => /\bSCAN (i|x|items|p|pins|c|item_calls)\b(?! USING)/.test(l)),
    ).toEqual([]);

  it('walks each scope’s live index for Live Now, pins_person for the pins, and the call indexes', () => {
    for (const [app, index] of [
      ['liveplanner', 'items_live_app'],
      [undefined, 'items_live'],
    ] as const) {
      const q = buildLiveNowQuery(ada, app, 10, Date.now());
      expect(q.args.length).toBe(app ? 3 : 2);
      const lines = plan(q.sql, q.args);
      console.info(`[home-dash] Live Now plan (${app ?? 'every app'}):\n  ${lines.join('\n  ')}`);
      expect(
        lines.some((l) => l.includes(`USING INDEX ${index}`)),
        lines.join('\n'),
      ).toBe(true);
      expect(
        lines.some((l) => l.includes('USING INDEX events_item')),
        lines.join('\n'),
      ).toBe(true);
      noScan(lines);
    }
    const pins = buildPinsQuery(ada, Date.now());
    const pinLines = plan(pins.sql, pins.args);
    console.info(`[home-dash] pins plan:\n  ${pinLines.join('\n  ')}`);
    expect(pinLines.some((l) => l.includes('USING INDEX pins_person'))).toBe(true);
    noScan(pinLines);
    const calls = buildCallsQuery(['a', 'b'], Date.now());
    const callLines = plan(calls.sql, calls.args);
    console.info(`[home-dash] calls plan:\n  ${callLines.join('\n  ')}`);
    for (const index of ['item_calls_item', 'item_calls_space'])
      expect(callLines.some((l) => l.includes(`USING INDEX ${index}`))).toBe(true);
    noScan(callLines);
  });

  it("answers Home's read within budget over 100,000 items in 51 scopes", async () => {
    const db = h.db.sql;
    const now = Date.now();
    const insert = db.prepare(
      `INSERT INTO items (id, app, kind, owner_id, team_id, scope, folder_id, title, summary, created_at, updated_at)
       VALUES (?, ?, 'plan', ?, ?, ?, NULL, ?, '{}', ?, ?)`,
    );
    const event = db.prepare(
      `INSERT INTO events (id, app, item_id, actor_id, actor_name, type, title, occurred_at)
       VALUES (?, 'liveplanner', ?, 'user_big', 'Big', 'edited', 't', ?)`,
    );
    const scopes = [
      { scope: 'p:user_big', team: null as string | null },
      ...teams.map((t) => ({ scope: `t:${t}`, team: t })),
    ];
    db.exec('BEGIN');
    for (let i = 0; i < 100_000; i++) {
      const s = scopes[i % scopes.length]!;
      const id = `hd-${String(i).padStart(6, '0')}`;
      // Every scope has items changed in the hour (the newest few each), the rest long ago.
      const at = i >= 99_000 ? now - (100_000 - i) * 1000 : now - 86_400_000 - i;
      insert.run(
        id,
        i % 4 < 2 ? 'liveplanner' : 'livediagram',
        'user_big',
        s.team,
        s.scope,
        `Item ${i}`,
        i,
        at,
      );
      if (i % 10 === 0) for (let e = 0; e < 3; e++) event.run(`hd-e-${i}-${e}`, id, at - e);
    }
    for (let k = 0; k < 6; k++) {
      db.prepare(
        `INSERT INTO pins (person_id, item_id, position, pinned_at) VALUES ('user_big', ?, ?, 1)`,
      ).run(`hd-${String(k * 997).padStart(6, '0')}`, k);
    }
    db.exec('COMMIT');
    const big = await person('user_big', { teams: teams.map((id) => ({ id })) });
    let home: Page | undefined;
    const ms = await cpuMsOfAsync(async () => {
      home = await list(big.auth, 'view=recent&limit=16&used=8&newest=4&dash=60');
    });
    expect(home!.dash!.live).toHaveLength(LIVE_NOW_MAX);
    expect(home!.dash!.live[0]!.item.id).toBe('hd-099999');
    expect(home!.dash!.pins).toHaveLength(6);
    console.info(
      `[home-dash] 100,000 items in 51 scopes, 30,000 events: ${ms.toFixed(1)} ms for Home's read with dash`,
    );
    expect(ms).toBeLessThan(cpuBudgetMs(250));
  }, 30_000);
});
