import type { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { IndexPurgeConfig } from './index-purge.ts';
import {
  eventStatement,
  flushEvents,
  flushEventsAfter,
  EVENTS_BATCH,
  EVENTS_MAX_ATTEMPTS,
  EVENTS_OUTBOX_MAX,
  trimEventOutbox,
  type TeamEvent,
} from './index-events.ts';
import {
  answerInvitation,
  createTeam,
  declineByToken,
  deleteTeam,
  inviteMember,
  joinByInviteLink,
  listMembers,
  makeInviteLink,
  removeMember,
  setMemberRole,
  updateTeam,
  type Actor,
} from './teams.ts';
import { addUser, testD1 } from './test-d1.ts';
import {
  MAX_API_TOKENS_PER_ACCOUNT,
  mintApiToken,
  revokeApiToken,
  revokeApiTokenBySecret,
} from './tokens.ts';
import { cpuBudgetMs, cpuNowMs } from '@liveworkspace/vitest-config/cpu-time';

const NOW = Date.UTC(2026, 9, 23, 9, 17);
const INDEX_URL = 'https://liveworkspace.app/api/index';
const ADA: Actor = { id: 'user_ada', email: 'ada@example.com', name: 'Ada' };
const BEA: Actor = { id: 'user_bea', email: 'bea@example.com', name: 'Bea' };
const CY: Actor = { id: 'user_cy', email: 'cy@example.com', name: 'Cy' };

type Event = {
  id: string;
  type: string;
  actorId: string | null;
  actorName: string | null;
  title: string;
  detail: Record<string, string | null>;
  at: number;
};

let db: D1Database;
let sql: DatabaseSync;
let sent: { url: string; auth: string | null; events: Event[] }[];
let answer: () => Response;

const indexService = {
  fetch: async (input: RequestInfo | URL, init: RequestInit = {}) => {
    sent.push({
      url: String(input),
      auth: new Headers(init.headers).get('authorization'),
      events: (JSON.parse(String(init.body)) as { events: Event[] }).events,
    });
    return answer();
  },
} as unknown as Fetcher;
const config: IndexPurgeConfig = { indexUrl: INDEX_URL, indexService, indexKey: 'merge-key' };

// What waits in the outbox, oldest first.
const queued = () =>
  (
    sql.prepare('SELECT body FROM index_events_outbox ORDER BY createdAt, id').all() as {
      body: string;
    }[]
  ).map((row) => JSON.parse(row.body) as Event);
const ofType = (type: string) => queued().filter((e) => e.type === type);

beforeEach(() => {
  ({ db, sql } = testD1());
  sent = [];
  answer = () => new Response(null, { status: 204 });
  for (const actor of [ADA, BEA, CY]) {
    addUser(sql, { id: actor.id, email: actor.email!, name: actor.name! });
  }
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
});

async function team(...members: Actor[]) {
  const made = await createTeam(db, ADA, 'Design', NOW);
  if (!made.ok) throw new Error(made.error);
  for (const member of members) {
    const invited = await inviteMember(db, ADA, made.value.id, member.email, 'member', NOW);
    if (!invited.ok) throw new Error(invited.error);
    await answerInvitation(db, member, invited.value.member.id, true, NOW);
  }
  return made.value.id;
}
const memberOf = async (teamId: string, actor: Actor) =>
  (await listMembers(db, teamId)).find((m) => m.userId === actor.id)!.id;

describe('API token events', () => {
  it('queues nothing for a token made, revoked or revoked by its secret: no audit log reads them', async () => {
    const token = await mintApiToken(db, ADA.id, { name: 'CI deploy', readOnly: false }, NOW);
    expect(await revokeApiToken(db, ADA.id, token!.id, NOW + 1)).toBe(true);
    expect(await revokeApiToken(db, ADA.id, token!.id, NOW + 2)).toBe(false);
    const other = await mintApiToken(db, BEA.id, { name: 'Claude', readOnly: true }, NOW);
    expect(await revokeApiTokenBySecret(db, other!.secret, NOW + 5)).toBe(true);
    expect(await revokeApiTokenBySecret(db, other!.secret, NOW + 6)).toBe(false);
    expect(queued()).toEqual([]);
  });

  it('still refuses a token over the limit', async () => {
    for (let i = 0; i < MAX_API_TOKENS_PER_ACCOUNT; i++) {
      expect(await mintApiToken(db, ADA.id, { name: `t${i}`, readOnly: true }, NOW)).not.toBeNull();
    }
    expect(await mintApiToken(db, ADA.id, { name: 'one more', readOnly: true }, NOW)).toBeNull();
  });
});

describe('team events', () => {
  it('notes an invitation to the team and to the person invited', async () => {
    const id = await team();
    await inviteMember(db, ADA, id, 'BEA@example.com', 'admin', NOW);
    await inviteMember(db, ADA, id, 'new@example.com', 'member', NOW);
    const invites = ofType('team_invite_sent').sort((a, b) =>
      String(a.detail.memberName).localeCompare(String(b.detail.memberName)),
    );
    expect(invites).toEqual([
      expect.objectContaining({
        actorId: ADA.id,
        actorName: 'Ada',
        title: 'Design',
        // BEA's address is a verified account's, yet the event names only the address typed: an admin inviting
        // any address must not learn whose it is from the audit log.
        detail: { teamId: id, memberName: 'bea@example.com', role: 'admin' },
      }),
      expect.objectContaining({
        detail: { teamId: id, memberName: 'new@example.com', role: 'member' },
      }),
    ]);
  });

  it('notes a join, a decline from the site and one from the email', async () => {
    const id = await team(BEA);
    const cy = await inviteMember(db, ADA, id, CY.email, 'member', NOW);
    await answerInvitation(db, CY, cy.ok ? cy.value.member.id : '', false, NOW);
    addUser(sql, { id: 'user_dee', email: 'dee@example.com', name: 'Dee' });
    const dee = await inviteMember(db, ADA, id, 'dee@example.com', 'member', NOW);
    if (!dee.ok) throw new Error(dee.error);
    await declineByToken(db, dee.value.declineToken, NOW + 1);
    await declineByToken(db, dee.value.declineToken, NOW + 2);
    expect(ofType('team_joined')).toEqual([
      expect.objectContaining({
        actorId: BEA.id,
        detail: { teamId: id, personId: BEA.id, memberName: 'Bea' },
      }),
    ]);
    expect(ofType('team_declined')).toEqual([
      expect.objectContaining({
        actorId: CY.id,
        actorName: 'Cy',
      }),
      expect.objectContaining({
        actorId: null,
        actorName: 'dee@example.com',
        at: NOW + 1,
      }),
    ]);
  });

  it('notes a join by link', async () => {
    const id = await team();
    const link = await makeInviteLink(db, ADA, id, 'secret', 'https://liveworkspace.app', NOW);
    if (!link.ok) throw new Error(link.error);
    const token = new URL(link.value.url).searchParams.get('token');
    await joinByInviteLink(db, CY, token, NOW);
    await joinByInviteLink(db, CY, token, NOW);
    expect(ofType('team_joined')).toEqual([
      expect.objectContaining({
        actorId: CY.id,
        detail: expect.objectContaining({ via: 'link', personId: CY.id }),
      }),
    ]);
  });

  it('notes a role change, a removal and a member leaving', async () => {
    const id = await team(BEA, CY);
    await setMemberRole(db, ADA, id, await memberOf(id, BEA), 'admin', NOW + 1);
    await setMemberRole(db, ADA, id, await memberOf(id, BEA), 'admin', NOW + 2);
    const cy = await memberOf(id, CY);
    await removeMember(db, ADA, id, cy, NOW + 3);
    await removeMember(db, BEA, id, await memberOf(id, BEA), NOW + 4);
    expect(ofType('team_role_changed')).toEqual([
      expect.objectContaining({
        detail: { teamId: id, personId: BEA.id, memberName: 'Bea', role: 'admin' },
      }),
    ]);
    expect(ofType('team_member_removed')).toEqual([
      expect.objectContaining({
        id: `team_member_removed:${cy}`,
        actorId: ADA.id,
        detail: { teamId: id, personId: CY.id, memberName: 'Cy', left: null },
      }),
      expect.objectContaining({ actorId: BEA.id, detail: expect.objectContaining({ left: '1' }) }),
    ]);
  });

  it('notes a withdrawn invitation as nothing', async () => {
    const id = await team();
    const cy = await inviteMember(db, ADA, id, CY.email, 'member', NOW);
    await removeMember(db, ADA, id, cy.ok ? cy.value.member.id : '', NOW);
    expect(ofType('team_member_removed')).toEqual([]);
  });

  it('notes a rename only when the name changes, and nothing for a deletion (nobody can read its log)', async () => {
    const id = await team(BEA);
    await updateTeam(db, ADA, id, { name: 'Design' }, NOW + 1);
    await updateTeam(db, ADA, id, { name: 'Studio' }, NOW + 2);
    await deleteTeam(db, ADA, id, NOW + 3);
    expect(ofType('team_renamed')).toEqual([
      expect.objectContaining({ title: 'Studio', detail: { teamId: id, from: 'Design' } }),
    ]);
    expect(ofType('team_deleted')).toEqual([]);
  });

  it('notes nothing for the last member leaving, which deletes the team', async () => {
    const id = await team();
    const before = queued().length;
    await removeMember(db, ADA, id, await memberOf(id, ADA), NOW);
    expect(queued()).toHaveLength(before);
  });

  it('queues no scopes: the index reads the team from detail.teamId', async () => {
    await team(BEA);
    for (const event of queued()) {
      expect(event).not.toHaveProperty('scopes');
      expect(event.detail.teamId).toEqual(expect.any(String));
    }
  });
});

// Team events straight into the outbox, `t<i>` each, a millisecond apart.
async function queue(n: number) {
  const events: TeamEvent[] = Array.from({ length: n }, (_, i) => ({
    id: `team_renamed:t:${i}`,
    type: 'team_renamed',
    actorId: ADA.id,
    title: `t${i}`,
    detail: { teamId: 'team_1', from: null },
    at: NOW + i,
  }));
  await db.batch(events.map((event) => eventStatement(db, event)));
}

describe('sending to the index', () => {
  it('sends what waits in batches, with the merge key, and clears what the index took', async () => {
    await queue(EVENTS_BATCH + 5);
    expect(await flushEvents(db, config, 1)).toEqual({ sent: EVENTS_BATCH, waiting: true });
    expect(await flushEvents(db, config, 3)).toEqual({ sent: 5, waiting: false });
    expect(sent.map((s) => s.events.length)).toEqual([EVENTS_BATCH, 5]);
    expect(sent[0]).toMatchObject({
      url: `${INDEX_URL}/internal/events`,
      auth: 'Bearer merge-key',
    });
    expect(sent[0]!.events[0]).toMatchObject({ title: 't0', at: NOW });
    expect(queued()).toEqual([]);
  });

  it('keeps what the index refused, and drops it after its last try', async () => {
    await queue(1);
    answer = () => new Response(null, { status: 503 });
    expect(await flushEvents(db, config)).toEqual({ sent: 0, waiting: true });
    expect(queued()).toHaveLength(1);
    sql.prepare('UPDATE index_events_outbox SET attempts = ?').run(EVENTS_MAX_ATTEMPTS - 1);
    await flushEvents(db, config);
    expect(queued()).toEqual([]);
  });

  it('sends nothing without an index, and after a request only when it wrote an event', async () => {
    await queue(1);
    expect(await flushEvents(db, {})).toEqual({ sent: 0, waiting: false });
    const waits: Promise<unknown>[] = [];
    const env = {
      AUTH_DB: db,
      INDEX_URL,
      INDEX: indexService,
      INDEX_MERGE_KEY: 'merge-key',
    } as unknown as Parameters<typeof flushEventsAfter>[0];
    flushEventsAfter(env, { waitUntil: (p) => void waits.push(p) });
    flushEventsAfter(env, { waitUntil: (p) => void waits.push(p) });
    await Promise.all(waits);
    expect(waits).toHaveLength(1);
    expect(sent).toHaveLength(1);
  });
});

describe('the outbox’s bound', () => {
  const fill = (n: number) => {
    const insert = sql.prepare(
      'INSERT INTO index_events_outbox (id, body, createdAt) VALUES (?, ?, ?)',
    );
    sql.exec('BEGIN');
    for (let i = 0; i < n; i++) insert.run(`e${String(i).padStart(6, '0')}`, '{}', NOW + i);
    sql.exec('COMMIT');
  };
  const count = () =>
    (sql.prepare('SELECT count(*) AS n FROM index_events_outbox').get() as { n: number }).n;

  it('keeps the newest events up to the limit, with no index to send them to', async () => {
    fill(EVENTS_OUTBOX_MAX + 25);
    expect(await flushEvents(db, {})).toEqual({ sent: 0, waiting: false });
    expect(await trimEventOutbox(db)).toBe(25);
    expect(count()).toBe(EVENTS_OUTBOX_MAX);
    const oldest = sql.prepare('SELECT min(createdAt) AS at FROM index_events_outbox').get() as {
      at: number;
    };
    expect(oldest.at).toBe(NOW + 25);
    expect(await trimEventOutbox(db)).toBe(0);
  });

  it('trims a worst-case backlog, ten times the limit, within budget', async () => {
    fill(EVENTS_OUTBOX_MAX * 10);
    const started = cpuNowMs();
    expect(await trimEventOutbox(db)).toBe(EVENTS_OUTBOX_MAX * 9);
    const ms = cpuNowMs() - started;
    expect(count()).toBe(EVENTS_OUTBOX_MAX);
    expect(ms).toBeLessThan(cpuBudgetMs(2_000));
  });
});
