import { describe, expect, it, vi } from 'vitest';
import {
  ANONYMISED_PERSON,
  budgetOf,
  continuePurges,
  LINGER_MS,
  purgePerson,
  TOMBSTONE_RETRY_AFTER_MS,
} from './account-purge';
import { NOTICE_GIVE_UP_MS, NOTICE_RETRY_AFTER_MS } from './notice-queue';
import { drainPersonNotices, PERSON_ITEMS_PER_CALL } from './person-notices';
import { body, call, h, settle, useHarness } from './test-support';
import { cpuBudgetMs, cpuNowMs } from '@liveworkspace/vitest-config/cpu-time';

useHarness();

const ADA = 'user_ada';
const BEA = 'user_bea';

const purge = (payload: unknown, auth: string | null = 'merge-key') =>
  call('/internal/purge-person', { method: 'POST', auth, body: payload });

function addItem(
  id: string,
  owner: string,
  options: { team?: string; folder?: string; trashed?: boolean; app?: string } = {},
) {
  const app = options.app ?? 'liveplanner';
  h.db.sql
    .prepare(
      `INSERT INTO items (id, app, kind, owner_id, team_id, scope, folder_id, title, created_at, updated_at,
                          trashed_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, 1, ?)`,
    )
    .run(
      id,
      app,
      app === 'liveplanner' ? 'plan' : 'canvas',
      owner,
      options.team ?? null,
      options.team ? `t:${options.team}` : `p:${owner}`,
      options.folder ?? null,
      id,
      options.trashed ? 1 : null,
    );
}

function addFolder(id: string, owner: string, team?: string) {
  h.db.sql
    .prepare(
      `INSERT INTO folders (id, name, parent_id, owner_id, team_id, scope, created_at, updated_at)
       VALUES (?, ?, NULL, ?, ?, ?, 1, 1)`,
    )
    .run(id, id, owner, team ?? null, team ? `t:${team}` : `p:${owner}`);
}

const run = (query: string, ...args: (string | number | null)[]) =>
  h.db.sql.prepare(query).run(...args);
const rows = (query: string, ...args: (string | number | null)[]) =>
  h.db.sql.prepare(query).all(...args) as Record<string, unknown>[];
const count = (query: string, ...args: (string | number | null)[]) =>
  Number((h.db.sql.prepare(query).get(...args) as { n: number }).n);

// Ada's whole world, beside Bea's: personal items and folders, a team that outlives her (T) and one that
// closed with her (D), opens, Shared with me, a placement default, and the Inbox.
function arrange() {
  addFolder('f-ada', ADA);
  addFolder('f-ada-team', ADA, 'T');
  addFolder('f-ada-gone', ADA, 'D');
  addFolder('f-bea', BEA);
  addItem('ada-1', ADA, { folder: 'f-ada' });
  addItem('ada-2', ADA, { trashed: true, app: 'livediagram' });
  addItem('ada-team', ADA, { team: 'T', folder: 'f-ada-team' });
  addItem('ada-gone', ADA, { team: 'D', folder: 'f-ada-gone' });
  addItem('bea-gone', BEA, { team: 'D', folder: 'f-ada-gone' });
  addItem('bea-1', BEA, { folder: 'f-bea' });
  for (const [person, item] of [
    [ADA, 'bea-1'],
    [BEA, 'bea-1'],
    [BEA, 'ada-1'],
  ]) {
    run('INSERT INTO opens (person_id, item_id, last_opened_at) VALUES (?, ?, 1)', person!, item!);
  }
  run(
    `INSERT INTO share_links (code, item_id, level, created_at) VALUES ('code-bea', 'bea-1', 'view', 1)`,
  );
  run(
    `INSERT INTO share_links (code, item_id, level, created_at) VALUES ('code-ada', 'ada-1', 'view', 1)`,
  );
  run(
    `INSERT INTO shared_with (person_id, item_id, share_code, last_seen) VALUES (?, 'bea-1', 'code-bea', 1)`,
    ADA,
  );
  run(
    `INSERT INTO shared_with (person_id, item_id, share_code, last_seen) VALUES (?, 'ada-1', 'code-ada', 1)`,
    BEA,
  );
  run(
    `INSERT INTO placement_defaults (person_id, default_key, folder_id, updated_at) VALUES (?, 'k', 'f-bea', 1)`,
    ADA,
  );
  run(
    `INSERT INTO placement_defaults (person_id, default_key, folder_id, updated_at) VALUES (?, 'k', 'f-bea', 1)`,
    BEA,
  );
  // Home's pins (Ada's on Bea's item, Bea's on Ada's and her own) and layouts.
  for (const [person, item] of [
    [ADA, 'bea-1'],
    [BEA, 'ada-1'],
    [BEA, 'bea-1'],
  ]) {
    run(
      'INSERT INTO pins (person_id, item_id, position, pinned_at) VALUES (?, ?, 0, 1)',
      person!,
      item!,
    );
  }
  for (const person of [ADA, BEA]) {
    run(
      `INSERT INTO home_layouts (person_id, layout, updated_at) VALUES (?, '{"main":[],"side":[]}', 1)`,
      person,
    );
  }
  // The guests each signed in from (Work Tracker 678).
  run(
    `INSERT INTO person_aliases (guest_id, person_id, merged_at) VALUES ('guest_ada', ?, 1)`,
    ADA,
  );
  run(
    `INSERT INTO person_aliases (guest_id, person_id, merged_at) VALUES ('guest_bea', ?, 1)`,
    BEA,
  );
  // A thread on Bea's item that Ada is in and is mentioned in, and one on Ada's own item.
  for (const item of ['bea-1', 'ada-1']) {
    run(
      `INSERT INTO collab_threads (app, item_id, tab_id, element_id, element_label, resolved, comment_count,
         participant_ids, mentioned_ids, latest_text, latest_author_name, latest_author_id, mentioned_by, first_at,
         latest_at)
       VALUES ('liveplanner', ?, 'tab', 'el', 'Box', 0, 2, ?, ?, 'hi', 'Ada', ?, ?, 1, 1)`,
      item,
      JSON.stringify([BEA, ADA]),
      JSON.stringify([ADA]),
      ADA,
      // Bea mentioned Ada and Dee; Ada mentioned Cy.
      JSON.stringify({
        [ADA]: { id: BEA, name: 'Bea' },
        user_cy: { id: ADA, name: 'Ada' },
        user_dee: { id: BEA, name: 'Bea' },
      }),
    );
    for (const person of [ADA, BEA]) {
      run(
        `INSERT INTO collab_thread_people (app, item_id, tab_id, element_id, person_id)
         VALUES ('liveplanner', ?, 'tab', 'el', ?)`,
        item,
        person,
      );
    }
  }
  run(
    `INSERT INTO collab_actions (app, item_id, tab_id, element_id, action_id, element_label, name, status,
       assignee_id, assignee_name, assigner_id, assigner_name, created_at, updated_at)
     VALUES ('liveplanner', 'bea-1', 'tab', 'el', 'a1', 'Box', 'Do it', 'open', ?, 'Ada', ?, 'Bea', 1, 1),
            ('liveplanner', 'bea-1', 'tab', 'el', 'a2', 'Box', 'And this', 'open', ?, 'Bea', ?, 'Ada', 1, 1)`,
    ADA,
    BEA,
    BEA,
    ADA,
  );
}

// Everything that still names Ada, anywhere.
function mentionsOfAda(): number {
  return (
    count('SELECT COUNT(*) AS n FROM items WHERE owner_id = ?', ADA) +
    count('SELECT COUNT(*) AS n FROM folders WHERE owner_id = ?', ADA) +
    count('SELECT COUNT(*) AS n FROM opens WHERE person_id = ?', ADA) +
    count('SELECT COUNT(*) AS n FROM shared_with WHERE person_id = ?', ADA) +
    count('SELECT COUNT(*) AS n FROM placement_defaults WHERE person_id = ?', ADA) +
    count('SELECT COUNT(*) AS n FROM pins WHERE person_id = ?', ADA) +
    count('SELECT COUNT(*) AS n FROM home_layouts WHERE person_id = ?', ADA) +
    count('SELECT COUNT(*) AS n FROM collab_thread_people WHERE person_id = ?', ADA) +
    count('SELECT COUNT(*) AS n FROM person_aliases WHERE person_id = ?', ADA) +
    count(
      'SELECT COUNT(*) AS n FROM collab_actions WHERE assignee_id = ? OR assigner_id = ?',
      ADA,
      ADA,
    ) +
    count(
      `SELECT COUNT(*) AS n FROM collab_threads
       WHERE participant_ids LIKE '%' || ? || '%' OR mentioned_ids LIKE '%' || ? || '%'`,
      ADA,
      ADA,
    )
  );
}

describe('POST /internal/purge-person', () => {
  it("takes accounts' key only, and a well-formed person", async () => {
    expect((await purge({ personId: ADA }, null)).status).toBe(401);
    expect((await purge({ personId: ADA }, 'ld-key')).status).toBe(401);
    expect((await purge({ personId: 'link:abc' })).status).toBe(400);
    expect((await purge({ personId: ADA, teamIds: 'D' })).status).toBe(400);
    expect((await purge({ personId: ADA, teamIds: [1] })).status).toBe(400);
  });

  it('purges everything that is theirs and anonymises what only names them', async () => {
    arrange();
    const res = await purge({ personId: ADA, teamIds: ['D'] });
    expect(res.status).toBe(200);
    expect(await body(res)).toEqual({ done: true, items: 3 });
    await settle();

    expect(mentionsOfAda()).toBe(0);
    // Her items, the Trash included and the one in the team that closed with her, are gone, with
    // what hung off them; the apps were asked to drop each one's content.
    expect(rows('SELECT id FROM items ORDER BY id').map((r) => r.id)).toEqual([
      'ada-team',
      'bea-1',
      'bea-gone',
    ]);
    expect(count(`SELECT COUNT(*) AS n FROM share_links WHERE code = 'code-ada'`)).toBe(0);
    expect(count(`SELECT COUNT(*) AS n FROM collab_threads WHERE item_id = 'ada-1'`)).toBe(0);
    expect(
      h.appCalls
        .filter((c) => c.method === 'DELETE')
        .map((c) => `${c.method} ${c.url}`)
        .sort(),
    ).toEqual([
      'DELETE https://liveplanner.app/api/internal/items/ada-1',
      'DELETE https://liveplanner.app/api/internal/items/ada-gone',
      'DELETE https://www.livediagram.app/api/internal/items/ada-2',
    ]);
    expect(count('SELECT COUNT(*) AS n FROM purge_tombstones')).toBe(0);
    // Each app heard of her once, with the items of others that name her: her team plan (her own work in it
    // stays with the team) and Bea's, where she commented and was given and gave actions.
    const told = h.appCalls.filter((c) => c.url.includes('/api/internal/people/'));
    expect(told.map((c) => c.url)).toContain(
      `https://www.livediagram.app/api/internal/people/${ADA}/purge`,
    );
    expect(new Set(told.map((c) => c.url)).size).toBe(told.length);
    const planner = told.find((c) => c.url.startsWith('https://liveplanner.app'))!;
    // With the guest she signed in from, so what she left as a guest goes too, and never Bea's (Work Tracker 1241).
    expect(planner.body).toEqual({ items: ['ada-team', 'bea-1'], guests: ['guest_ada'] });
    expect(told.every((c) => JSON.stringify(c.body).includes('"guests":["guest_ada"]'))).toBe(true);
    expect(count('SELECT COUNT(*) AS n FROM person_app_notices')).toBe(0);

    // Team work stays with the team, under an anonymised owner.
    expect(rows(`SELECT owner_id, folder_id FROM items WHERE id = 'ada-team'`)).toEqual([
      { owner_id: ANONYMISED_PERSON, folder_id: 'f-ada-team' },
    ]);
    expect(rows(`SELECT owner_id FROM folders WHERE id = 'f-ada-team'`)).toEqual([
      { owner_id: ANONYMISED_PERSON },
    ]);
    // Bea's item in the closed team stays hers, out of Ada's folder.
    expect(rows(`SELECT owner_id, folder_id FROM items WHERE id = 'bea-gone'`)).toEqual([
      { owner_id: BEA, folder_id: null },
    ]);

    // The Inbox rows on Bea's item keep their shape, naming nobody.
    expect(
      rows(`SELECT participant_ids, mentioned_ids FROM collab_threads WHERE item_id = 'bea-1'`),
    ).toEqual([
      {
        participant_ids: JSON.stringify([BEA, ANONYMISED_PERSON]),
        mentioned_ids: JSON.stringify([ANONYMISED_PERSON]),
      },
    ]);
    // Who wrote last and who mentioned whom forget Ada, both ways (Work Tracker 1036).
    expect(
      rows(`SELECT latest_author_id, mentioned_by FROM collab_threads WHERE item_id = 'bea-1'`),
    ).toEqual([
      {
        latest_author_id: ANONYMISED_PERSON,
        mentioned_by: JSON.stringify({ user_dee: { id: BEA, name: 'Bea' } }),
      },
    ]);
    expect(
      rows(
        `SELECT action_id, assignee_id, assignee_name, assigner_id, assigner_name FROM collab_actions
         ORDER BY action_id`,
      ),
    ).toEqual([
      {
        action_id: 'a1',
        assignee_id: ANONYMISED_PERSON,
        assignee_name: null,
        assigner_id: BEA,
        assigner_name: 'Bea',
      },
      {
        action_id: 'a2',
        assignee_id: BEA,
        assignee_name: 'Bea',
        assigner_id: ANONYMISED_PERSON,
        assigner_name: null,
      },
    ]);

    // Bea's own things are untouched.
    expect(count('SELECT COUNT(*) AS n FROM opens WHERE person_id = ?', BEA)).toBe(1);
    expect(count('SELECT COUNT(*) AS n FROM placement_defaults WHERE person_id = ?', BEA)).toBe(1);
    // Bea's pin on Ada's item went with the item; her own stays, with her layout.
    expect(rows('SELECT item_id FROM pins WHERE person_id = ?', BEA)).toEqual([
      { item_id: 'bea-1' },
    ]);
    expect(count('SELECT COUNT(*) AS n FROM home_layouts WHERE person_id = ?', BEA)).toBe(1);
    expect(count('SELECT COUNT(*) AS n FROM person_aliases WHERE person_id = ?', BEA)).toBe(1);
    expect(count('SELECT COUNT(*) AS n FROM collab_thread_people WHERE person_id = ?', BEA)).toBe(
      1,
    );
  });

  it("drops the person's use days (Most Used), on others' items too, and leaves everyone else's", async () => {
    addItem('bea-used', BEA);
    addItem('ada-used', ADA);
    const use = (person: string, item: string, day: number) =>
      run('INSERT INTO use_days (person_id, item_id, day) VALUES (?, ?, ?)', person, item, day);
    use(ADA, 'bea-used', 20_000);
    use(ADA, 'bea-used', 20_001);
    use(ADA, 'ada-used', 20_001);
    use(BEA, 'bea-used', 20_001);
    expect((await purge({ personId: ADA, teamIds: [] })).status).toBe(200);
    await settle();
    expect(count('SELECT COUNT(*) AS n FROM use_days WHERE person_id = ?', ADA)).toBe(0);
    expect(rows('SELECT person_id, item_id FROM use_days')).toEqual([
      { person_id: BEA, item_id: 'bea-used' },
    ]);
  });

  it("drops the Notify notices in the person's Inbox, on others' items too, and leaves everyone else's", async () => {
    addItem('bea-plan', BEA);
    const notice = (id: string, person: string) =>
      run(
        `INSERT INTO automation_notices (id, person_id, app, item_id, rule, text, at)
         VALUES (?, ?, 'liveplanner', 'bea-plan', 'Rule', 'Card moved', 1)`,
        id,
        person,
      );
    notice('n1', ADA);
    notice('n2', BEA);
    expect((await purge({ personId: ADA, teamIds: [] })).status).toBe(200);
    await settle();
    expect(rows('SELECT id, person_id FROM automation_notices')).toEqual([
      { id: 'n2', person_id: BEA },
    ]);
  });

  it('deletes the events only they see, and takes their name off what others still see', async () => {
    addItem('ada-own', ADA);
    addItem('ada-in-team', ADA, { team: 'T' });
    addItem('bea-own', BEA);
    addItem('bea-team', BEA, { team: 'T' });
    const event = (id: string, item: string, actor: string, type = 'edited') => {
      run(
        `INSERT INTO events (id, app, item_id, actor_id, actor_name, type, title, occurred_at)
         VALUES (?, 'liveplanner', ?, ?, ?, ?, ?, 1)`,
        id,
        item,
        actor,
        actor === ADA ? 'Ada' : 'Bea',
        type,
        item,
      );
    };
    event('e-own', 'ada-own', ADA); // her own item: goes with it
    event('e-fav', 'bea-own', ADA, 'favourited'); // only she saw it
    event('e-team', 'ada-in-team', ADA); // the team keeps it, unnamed
    event('e-edit', 'bea-team', ADA); // her edit on Bea's team item, unnamed
    event('e-bea', 'bea-own', BEA); // Bea's own, untouched
    event('e-bea-ada', 'ada-in-team', BEA); // Bea's on Ada's team item, untouched

    expect((await purge({ personId: ADA, teamIds: [] })).status).toBe(200);
    await settle();
    expect(rows('SELECT id, actor_id, actor_name FROM events ORDER BY id')).toEqual([
      { id: 'e-bea', actor_id: BEA, actor_name: 'Bea' },
      { id: 'e-bea-ada', actor_id: BEA, actor_name: 'Bea' },
      { id: 'e-edit', actor_id: ANONYMISED_PERSON, actor_name: null },
      { id: 'e-team', actor_id: ANONYMISED_PERSON, actor_name: null },
    ]);
  });

  it("takes their id off a team's account events about them, and off webhook deliveries they did", async () => {
    // Team events (no item) that the team still sees: Bea removed Ada, Ada joined, Bea joined; and one whose detail
    // is not JSON, which must not stop the purge.
    const accountEvent = (id: string, actor: string, detail: string | null) => {
      run(
        `INSERT INTO events (id, app, item_id, actor_id, actor_name, type, title, detail, occurred_at)
         VALUES (?, 'liveworkspace', NULL, ?, 'X', 'team_member_removed', 'Team', ?, 1)`,
        id,
        actor,
        detail,
      );
    };
    const about = (person: string, name: string) =>
      JSON.stringify({ teamId: 'T', personId: person, memberName: name });
    accountEvent('t-removed', BEA, about(ADA, 'ada@example.com'));
    accountEvent('t-joined', ADA, about(ADA, 'Ada'));
    accountEvent('t-bea', BEA, about(BEA, 'Bea'));
    accountEvent('t-odd', BEA, 'not json');
    accountEvent('t-none', BEA, null);
    addItem('bea-hooked', BEA);
    // Bea gave Ada an action and Cy one: the event's detail names the assignee.
    const assigned = (assignee: string, name: string) =>
      JSON.stringify({ action: 'Do it', assigneeId: assignee, assigneeName: name });
    for (const [id, assignee, name] of [
      [`aa:bea-hooked:tab:el:a1:${ADA}`, ADA, 'Ada'],
      ['aa:bea-hooked:tab:el:a2:user_cy', 'user_cy', 'Cy'],
    ] as const) {
      run(
        `INSERT INTO events (id, app, item_id, actor_id, actor_name, type, title, detail, occurred_at)
         VALUES (?, 'liveplanner', 'bea-hooked', ?, 'Bea', 'action_assigned', 'Plan', ?, 1)`,
        id,
        BEA,
        assigned(assignee, name),
      );
    }
    // Bea's webhook on her plan, with a delivery of Ada's edit and one of her own.
    run(
      `INSERT INTO webhooks (id, item_id, kind, name, url_sealed, host, events, created_by, created_at)
       VALUES ('wh-1', 'bea-hooked', 'json', 'Hook', 's', 'example.com', 'all', ?, 1)`,
      BEA,
    );
    for (const [event, actor, state, type, detail] of [
      ['ev-ada', ADA, 'delivered', 'edited', null],
      ['ev-ada-2', ADA, 'pending', 'edited', null],
      ['ev-bea', BEA, 'delivered', 'edited', null],
      ['ev-assigned', BEA, 'delivered', 'action_assigned', assigned(ADA, 'Ada')],
    ] as const) {
      run(
        `INSERT INTO webhook_deliveries (webhook_id, event_id, type, app, item_id, title, actor_id, actor_name,
           detail, occurred_at, state, next_at)
         VALUES ('wh-1', ?, ?, 'liveplanner', 'bea-hooked', 'Plan', ?, ?, ?, 1, ?, 1)`,
        event,
        type,
        actor,
        actor === ADA ? 'Ada' : 'Bea',
        detail,
        state,
      );
    }

    expect((await purge({ personId: ADA, teamIds: [] })).status).toBe(200);
    await settle();
    const detailOf = (id: string) =>
      rows('SELECT detail FROM events WHERE id = ?', id)[0]?.detail as string | null;
    expect(JSON.parse(detailOf('t-removed')!)).toEqual({
      teamId: 'T',
      personId: ANONYMISED_PERSON,
      memberName: null,
    });
    expect(JSON.parse(detailOf('t-joined')!)).toEqual({
      teamId: 'T',
      personId: ANONYMISED_PERSON,
      memberName: null,
    });
    expect(detailOf('t-bea')).toBe(about(BEA, 'Bea'));
    expect(detailOf('t-odd')).toBe('not json');
    expect(detailOf('t-none')).toBeNull();
    expect(
      rows('SELECT event_id, actor_id, actor_name FROM webhook_deliveries ORDER BY event_id'),
    ).toEqual([
      { event_id: 'ev-ada', actor_id: ANONYMISED_PERSON, actor_name: null },
      { event_id: 'ev-ada-2', actor_id: ANONYMISED_PERSON, actor_name: null },
      { event_id: 'ev-assigned', actor_id: BEA, actor_name: 'Bea' },
      { event_id: 'ev-bea', actor_id: BEA, actor_name: 'Bea' },
    ]);
    // The actions given to her keep their events, her name off their detail; Cy's stays his.
    const anonymous = { action: 'Do it', assigneeId: ANONYMISED_PERSON, assigneeName: null };
    expect(JSON.parse(detailOf(`aa:bea-hooked:tab:el:a1:${ADA}`)!)).toEqual(anonymous);
    expect(detailOf('aa:bea-hooked:tab:el:a2:user_cy')).toBe(assigned('user_cy', 'Cy'));
    expect(
      JSON.parse(
        rows(`SELECT detail FROM webhook_deliveries WHERE event_id = 'ev-assigned'`)[0]!
          .detail as string,
      ),
    ).toEqual(anonymous);
    // Nothing on an account event or a delivery still names her.
    expect(
      count(
        `SELECT COUNT(*) AS n FROM events WHERE item_id IS NULL AND (actor_id = ?1 OR detail LIKE '%' || ?1 || '%')`,
        ADA,
      ),
    ).toBe(0);
    expect(count('SELECT COUNT(*) AS n FROM webhook_deliveries WHERE actor_id = ?', ADA)).toBe(0);
  });

  it('is safe to run again, and remembers the request until the linger window ends', async () => {
    arrange();
    await purge({ personId: ADA, teamIds: ['D'] });
    const again = await purge({ personId: ADA, teamIds: ['D'] });
    expect(await body(again)).toEqual({ done: true, items: 0 });
    expect(rows('SELECT team_ids FROM person_purges WHERE person_id = ?', ADA)).toEqual([
      { team_ids: '["D"]' },
    ]);

    // Something written after the purge, with a token issued before the account closed, goes on the
    // next run; past the linger window the request is forgotten.
    addItem('ada-late', ADA);
    const later = Date.now() + LINGER_MS + 1;
    await continuePurges(h.db.env, later);
    expect(count(`SELECT COUNT(*) AS n FROM items WHERE id = 'ada-late'`)).toBe(0);
    expect(count('SELECT COUNT(*) AS n FROM person_purges')).toBe(0);
  });

  it('a call that runs out of budget is finished by the cron', async () => {
    for (let i = 0; i < 1_200; i++) addItem(`ada-${i}`, ADA);
    run(
      `INSERT INTO person_purges (person_id, team_ids, requested_at) VALUES (?, '[]', ?)`,
      ADA,
      Date.now(),
    );
    const first = await purgePerson(h.db.env, ADA, [], { deadline: Date.now() + 60_000, calls: 4 });
    expect(first).toMatchObject({ done: false, items: 500 });
    expect(count('SELECT COUNT(*) AS n FROM items WHERE owner_id = ?', ADA)).toBe(700);

    const cron = await continuePurges(h.db.env);
    expect(cron).toMatchObject({ persons: 1, finished: 1 });
    expect(count('SELECT COUNT(*) AS n FROM items WHERE owner_id = ?', ADA)).toBe(0);
    // Inside the linger window the request stays, marked finished.
    expect(rows('SELECT finished_at IS NOT NULL AS finished FROM person_purges')).toEqual([
      { finished: 1 },
    ]);
  });

  it('the cron tells the apps about fresh tombstones, and retries a failed one after an hour', async () => {
    addItem('ada-1', ADA);
    addItem('ada-2', ADA);
    await purgePerson(h.db.env, ADA, [], budgetOf({ ms: 60_000, calls: 100 }));
    h.appAnswer = (c) => new Response(null, { status: c.url.endsWith('ada-2') ? 503 : 200 });
    const now = Date.now();
    expect((await continuePurges(h.db.env, now)).confirmed).toBe(1);
    expect(rows('SELECT item_id, attempts FROM purge_tombstones')).toEqual([
      { item_id: 'ada-2', attempts: 1 },
    ]);

    h.appCalls = [];
    h.appAnswer = () => new Response(null, { status: 200 });
    // Too soon: left alone.
    expect((await continuePurges(h.db.env, now + 60_000)).confirmed).toBe(0);
    expect(h.appCalls).toHaveLength(0);
    expect((await continuePurges(h.db.env, now + TOMBSTONE_RETRY_AFTER_MS + 1)).confirmed).toBe(1);
    expect(count('SELECT COUNT(*) AS n FROM purge_tombstones')).toBe(0);
  });

  // Worst case: 50,000 items, each opened, plus 5,000 threads and actions on
  // someone else's items. Measured, and the call budget must hold.
  it('purges 50,000 items within the per-call D1 budget', async () => {
    const N = 50_000;
    addItem('bea-1', BEA);
    const insert = h.db.sql.prepare(
      `INSERT INTO items (id, app, kind, owner_id, team_id, scope, title, created_at, updated_at)
       VALUES (?, 'liveplanner', 'plan', ?, NULL, ?, 't', 1, 1)`,
    );
    h.db.sql.exec('BEGIN');
    for (let i = 0; i < N; i++) {
      const id = `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`;
      insert.run(id, ADA, `p:${ADA}`);
      run('INSERT INTO opens (person_id, item_id, last_opened_at) VALUES (?, ?, 1)', ADA, id);
    }
    for (let i = 0; i < 5_000; i++) {
      run(
        `INSERT INTO collab_threads (app, item_id, tab_id, element_id, element_label, resolved, comment_count,
           participant_ids, mentioned_ids, latest_text, latest_author_name, first_at, latest_at)
         VALUES ('liveplanner', 'bea-1', 'tab', ?, 'Box', 0, 1, ?, '[]', 'hi', 'Bea', 1, 1)`,
        `el-${i}`,
        JSON.stringify([BEA, ADA]),
      );
      run(
        `INSERT INTO collab_thread_people (app, item_id, tab_id, element_id, person_id)
         VALUES ('liveplanner', 'bea-1', 'tab', ?, ?)`,
        `el-${i}`,
        ADA,
      );
      run(
        `INSERT INTO collab_actions (app, item_id, tab_id, element_id, action_id, element_label, name, status,
           assignee_id, assigner_id, created_at, updated_at)
         VALUES ('liveplanner', 'bea-1', 'tab', ?, 'a', 'Box', 'Do', 'open', ?, ?, 1, 1)`,
        `el-${i}`,
        ADA,
        BEA,
      );
    }
    h.db.sql.exec('COMMIT');

    const budget = { deadline: Date.now() + 120_000, calls: 300 };
    const started = cpuNowMs();
    const outcome = await purgePerson(h.db.env, ADA, [], budget);
    const ms = cpuNowMs() - started;
    const calls = 300 - budget.calls;
    console.log(`[purge 50k] ${ms.toFixed(0)} ms, ${calls} D1 calls, done ${outcome.done}`);

    expect(outcome).toMatchObject({ done: true, items: N });
    expect(calls).toBeLessThanOrEqual(300);
    expect(mentionsOfAda()).toBe(0);
    expect(count('SELECT COUNT(*) AS n FROM purge_tombstones')).toBe(N);
    expect(count('SELECT COUNT(*) AS n FROM opens')).toBe(0);
    expect(count('SELECT COUNT(*) AS n FROM collab_threads')).toBe(5_000);
    // A generous ceiling for a slow CI machine; locally it is a few seconds.
    expect(ms).toBeLessThan(cpuBudgetMs(60_000));
  }, 180_000);
});

describe('telling the apps about a closed account', () => {
  it('keeps what an app did not take, tries again an hour later, and gives up after a week', async () => {
    arrange();
    h.appAnswer = (c) =>
      new Response(null, { status: c.url.includes('/api/internal/people/') ? 503 : 200 });
    await purge({ personId: ADA, teamIds: ['D'] });
    await settle();
    const waiting = count('SELECT COUNT(*) AS n FROM person_app_notices');
    expect(waiting).toBeGreaterThan(0);
    const now = Date.now();
    h.appCalls = [];
    await drainPersonNotices(h.db.env, now + 1000);
    expect(h.appCalls.filter((c) => c.url.includes('/people/'))).toHaveLength(0);
    h.appAnswer = () => new Response(null, { status: 200 });
    await drainPersonNotices(h.db.env, now + NOTICE_RETRY_AFTER_MS + 1);
    expect(count('SELECT COUNT(*) AS n FROM person_app_notices')).toBe(0);

    run(
      `INSERT INTO person_app_notices (person_id, app, item_id, created_at) VALUES (?, 'liveplanner', '', 1)`,
      BEA,
    );
    h.appAnswer = () => new Response(null, { status: 503 });
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    await drainPersonNotices(h.db.env, 1 + NOTICE_GIVE_UP_MS + 1);
    expect(count('SELECT COUNT(*) AS n FROM person_app_notices')).toBe(0);
  });

  it('names her merged guests on every retry, after her aliases are gone, and forgets them once told', async () => {
    arrange();
    run(
      `INSERT INTO person_aliases (guest_id, person_id, merged_at) VALUES ('guest_ada2', ?, 2)`,
      ADA,
    );
    h.appAnswer = (c) =>
      new Response(null, { status: c.url.includes('/api/internal/people/') ? 503 : 200 });
    await purge({ personId: ADA, teamIds: ['D'] });
    await settle();
    // The aliases went with the account; the copy for the notices stays while one is waiting.
    expect(count('SELECT COUNT(*) AS n FROM person_aliases WHERE person_id = ?', ADA)).toBe(0);
    const kept = () =>
      rows('SELECT guest_id FROM person_notice_guests WHERE person_id = ? ORDER BY guest_id', ADA);
    expect(kept()).toEqual([{ guest_id: 'guest_ada' }, { guest_id: 'guest_ada2' }]);
    const now = Date.now();
    h.appCalls = [];
    h.appAnswer = () => new Response(null, { status: 200 });
    await drainPersonNotices(h.db.env, now + NOTICE_RETRY_AFTER_MS + 1);
    const told = h.appCalls.filter((c) => c.url.includes('/api/internal/people/'));
    expect(told.length).toBeGreaterThan(0);
    for (const call of told) {
      expect((call.body as { guests: string[] }).guests).toEqual(['guest_ada', 'guest_ada2']);
    }
    // Every notice confirmed: the next run forgets her guests, and Bea's alias was never copied.
    await drainPersonNotices(h.db.env, now + NOTICE_RETRY_AFTER_MS + 2);
    expect(count('SELECT COUNT(*) AS n FROM person_notice_guests')).toBe(0);
    expect(count('SELECT COUNT(*) AS n FROM person_aliases WHERE person_id = ?', BEA)).toBe(1);
  });

  it("sends the '' row with the first call, marks the whole group on a failure, and confirms only what was sent", async () => {
    const now = Date.now();
    const notice = (item: string) =>
      run(
        `INSERT INTO person_app_notices (person_id, app, item_id, created_at) VALUES (?, 'liveplanner', ?, ?)`,
        BEA,
        item,
        now,
      );
    notice('');
    for (let i = 0; i < PERSON_ITEMS_PER_CALL + 5; i++) notice(`i${String(i).padStart(3, '0')}`);
    const told = () =>
      h.appCalls
        .filter((c) => c.url.includes('/api/internal/people/'))
        .map((c) => (c.body as { items: string[] }).items);
    h.appCalls = [];
    h.appAnswer = () => new Response(null, { status: 503 });
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(await drainPersonNotices(h.db.env, now)).toBe(0);
    // The failure marks every row of the (person, app) group, the '' row and those not yet sent too.
    expect(
      count(
        'SELECT COUNT(*) AS n FROM person_app_notices WHERE attempts = 1 AND last_attempt_at = ?',
        now,
      ),
    ).toBe(PERSON_ITEMS_PER_CALL + 6);

    h.appCalls = [];
    h.appAnswer = () => new Response(null, { status: 200 });
    expect(await drainPersonNotices(h.db.env, now + NOTICE_RETRY_AFTER_MS + 1)).toBe(1);
    expect(told().map((items) => items.length)).toEqual([PERSON_ITEMS_PER_CALL]);
    // The items sent and the '' row go; the rest wait for the next run.
    expect(count("SELECT COUNT(*) AS n FROM person_app_notices WHERE item_id = ''")).toBe(0);
    expect(count('SELECT COUNT(*) AS n FROM person_app_notices')).toBe(5);

    h.appCalls = [];
    expect(await drainPersonNotices(h.db.env, now + NOTICE_RETRY_AFTER_MS + 2)).toBe(1);
    expect(told().map((items) => items.length)).toEqual([5]);
    expect(count('SELECT COUNT(*) AS n FROM person_app_notices')).toBe(0);
  });

  it('names no guests for a person who never signed in from one', async () => {
    await purge({ personId: 'user_solo' });
    await settle();
    const told = h.appCalls.filter((c) => c.url.includes('/api/internal/people/'));
    expect(told.length).toBeGreaterThan(0);
    for (const call of told) expect((call.body as { guests: string[] }).guests).toEqual([]);
  });
});
