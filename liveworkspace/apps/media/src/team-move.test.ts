// The one-off move of pictures from before team galleries (liveworkspace/docs/specs/006-media/media.md "Team
// galleries"): a picture moves to a team's gallery only when every item placing it is that team's and its uploader
// is a member; everything else stays its uploader's, and no answer moves nothing.
import { beforeEach, describe, expect, it } from 'vitest';
import type { Env } from './env';
import { moveTeamPictures, TEAM_MOVE_PAGE } from './team-move';
import { testDb, type TestDb } from './test-sqlite-d1';

const INDEX_KEY = 'index-media-key';
const ACCOUNTS_KEY = 'accounts-media-key';

let db: TestDb;
// The index's items, `${app}/${id}` to their team (null: a person's).
let items: Map<string, string | null>;
// Accounts' joined members, `${team}/${person}`.
let members: Set<string>;
let indexDown: boolean;
let accountsDown: boolean;
let indexCalls: number;

const index = {
  fetch: async (url: string, init: RequestInit) => {
    expect(url).toBe('https://index/api/index/internal/item-teams');
    expect(new Headers(init.headers).get('authorization')).toBe(`Bearer ${INDEX_KEY}`);
    indexCalls += 1;
    if (indexDown) return new Response('{}', { status: 503 });
    const { items: asked } = JSON.parse(String(init.body)) as {
      items: { app: string; id: string }[];
    };
    expect(asked.length).toBeLessThanOrEqual(100);
    // As the index does: one id it could never hold refuses the whole call.
    if (asked.some((i) => !/^[A-Za-z0-9_-]{1,128}$/.test(i.id))) {
      return Response.json({ error: 'invalid_body' }, { status: 400 });
    }
    return Response.json({
      items: asked
        .filter((i) => items.has(`${i.app}/${i.id}`))
        .map((i) => ({ ...i, team: items.get(`${i.app}/${i.id}`) })),
    });
  },
} as unknown as Fetcher;

const accounts = {
  fetch: async (url: string, init: RequestInit) => {
    expect(url).toBe('https://accounts/api/account/media/team-members');
    expect(new Headers(init.headers).get('authorization')).toBe(`Bearer ${ACCOUNTS_KEY}`);
    if (accountsDown) throw new TypeError('fetch failed');
    const { pairs } = JSON.parse(String(init.body)) as {
      pairs: { team: string; person: string }[];
    };
    return Response.json({ members: pairs.filter((p) => members.has(`${p.team}/${p.person}`)) });
  },
} as unknown as Fetcher;

beforeEach(() => {
  db = testDb({
    INDEX: index,
    ACCOUNTS: accounts,
    INDEX_KEY_MEDIA: INDEX_KEY,
    ACCOUNTS_KEY_MEDIA: ACCOUNTS_KEY,
  } as Partial<Env>);
  items = new Map();
  members = new Set(['team_1/user_a']);
  indexDown = false;
  accountsDown = false;
  indexCalls = 0;
});

let seq = 0;
function picture(owner: string, places: [app: string, document: string][], sha = `sha${seq}`) {
  seq += 1;
  const id = `img_${String(seq).padStart(5, '0')}`;
  db.sql
    .prepare(
      `INSERT INTO images (id, owner, app, content_type, byte_size, width, height, sha256, created_at)
       VALUES (?, ?, 'livediagram.app', 'image/png', 10, 1, 1, ?, ?)`,
    )
    .run(id, owner, sha, Date.now() - 1_000);
  for (const [app, document] of places) {
    db.sql
      .prepare('INSERT INTO refs (app, document, image_id) VALUES (?, ?, ?)')
      .run(app, document, id);
  }
  return id;
}

const ownerOf = (id: string) =>
  (db.sql.prepare('SELECT owner FROM images WHERE id = ?').get(id) as { owner: string }).owner;

describe('the one-off team gallery move', () => {
  it("moves a member's picture every placing item of one team holds, and leaves everything else", async () => {
    items.set('livediagram/doc_t1', 'team_1');
    items.set('livedocuments/doc_t1b', 'team_1');
    items.set('livediagram/doc_t2', 'team_2');
    items.set('livediagram/doc_own', null);
    items.set('liveplanner/plan_t1', 'team_1');

    const moved = picture('user_a', [
      ['livediagram.app', 'doc_t1'],
      ['livedocuments.app', 'doc_t1b'],
    ]);
    const alsoPersonal = picture('user_a', [
      ['livediagram.app', 'doc_t1'],
      ['livediagram.app', 'doc_own'],
    ]);
    const twoTeams = picture('user_a', [
      ['livediagram.app', 'doc_t1'],
      ['livediagram.app', 'doc_t2'],
    ]);
    const notMember = picture('user_b', [['livediagram.app', 'doc_t1']]);
    const placedNowhere = picture('user_a', []);
    const inPlan = picture('user_a', [['liveplanner.app', 'plan_t1']]);
    const inLibrary = picture('user_a', [['library', 'lib_1']]);
    const unknownItem = picture('user_a', [['livediagram.app', 'doc_gone']]);
    // A document id the index could never hold: not asked about (one would refuse the whole call), so it stays.
    const oddId = picture('user_a', [['livediagram.app', 'doc:odd']]);
    const guest = picture('guest:abc', [['livediagram.app', 'doc_t1']]);
    // The team already holds the same bytes: the person's copy stays.
    picture('team:team_1', [], 'same');
    const dupe = picture('user_a', [['livediagram.app', 'doc_t1']], 'same');

    const outcome = await moveTeamPictures(db.env);
    expect(outcome).toMatchObject({ skipped: false, done: true, moved: 1, stopped: false });
    expect(ownerOf(moved)).toBe('team:team_1');
    for (const id of [
      alsoPersonal,
      twoTeams,
      placedNowhere,
      inPlan,
      inLibrary,
      unknownItem,
      oddId,
      dupe,
    ]) {
      expect(ownerOf(id)).toBe('user_a');
    }
    expect(ownerOf(notMember)).toBe('user_b');
    expect(ownerOf(guest)).toBe('guest:abc');

    // Finished: the next run asks nothing.
    indexCalls = 0;
    expect(await moveTeamPictures(db.env)).toMatchObject({ done: true, looked: 0 });
    expect(indexCalls).toBe(0);
  });

  it('leaves pictures uploaded after it first ran', async () => {
    items.set('livediagram/doc_t1', 'team_1');
    indexDown = true;
    await moveTeamPictures(db.env);
    indexDown = false;
    const later = picture('user_a', [['livediagram.app', 'doc_t1']]);
    db.sql.prepare('UPDATE images SET created_at = ? WHERE id = ?').run(Date.now() + 60_000, later);
    await moveTeamPictures(db.env);
    expect(ownerOf(later)).toBe('user_a');
  });

  it('moves nothing and keeps its place when the index or accounts gives no answer', async () => {
    items.set('livediagram/doc_t1', 'team_1');
    const id = picture('user_a', [['livediagram.app', 'doc_t1']]);
    indexDown = true;
    expect(await moveTeamPictures(db.env)).toMatchObject({ stopped: true, moved: 0, done: false });
    indexDown = false;
    accountsDown = true;
    expect(await moveTeamPictures(db.env)).toMatchObject({ stopped: true, moved: 0, done: false });
    expect(ownerOf(id)).toBe('user_a');
    accountsDown = false;
    expect(await moveTeamPictures(db.env)).toMatchObject({ moved: 1, done: true });
    expect(ownerOf(id)).toBe('team:team_1');
  });

  it('treats a body that is no answer as none', async () => {
    items.set('livediagram/doc_t1', 'team_1');
    const id = picture('user_a', [['livediagram.app', 'doc_t1']]);
    const garbage = { fetch: async () => Response.json({ items: 'no' }) } as unknown as Fetcher;
    expect(await moveTeamPictures({ ...db.env, INDEX: garbage })).toMatchObject({ stopped: true });
    const text = { fetch: async () => new Response('not json') } as unknown as Fetcher;
    expect(await moveTeamPictures({ ...db.env, INDEX: text })).toMatchObject({ stopped: true });
    const thrown = {
      fetch: async () => {
        throw 'down';
      },
    } as unknown as Fetcher;
    expect(await moveTeamPictures({ ...db.env, INDEX: thrown })).toMatchObject({ stopped: true });
    expect(ownerOf(id)).toBe('user_a');
  });

  it('walks more than a page, asking at most a hundred items a call', async () => {
    const ids: string[] = [];
    for (let i = 0; i < TEAM_MOVE_PAGE + 5; i += 1) {
      items.set(`livediagram/doc_${i}`, 'team_1');
      ids.push(picture('user_a', [['livediagram.app', `doc_${i}`]]));
    }
    const outcome = await moveTeamPictures(db.env);
    expect(outcome).toMatchObject({
      looked: TEAM_MOVE_PAGE + 5,
      moved: TEAM_MOVE_PAGE + 5,
      done: true,
    });
    expect(ids.every((id) => ownerOf(id) === 'team:team_1')).toBe(true);
  });

  it('does nothing without its key or bindings', async () => {
    const id = picture('user_a', [['livediagram.app', 'doc_t1']]);
    items.set('livediagram/doc_t1', 'team_1');
    expect(await moveTeamPictures({ ...db.env, INDEX_KEY_MEDIA: undefined })).toEqual({
      skipped: true,
    });
    expect(await moveTeamPictures({ ...db.env, ACCOUNTS: undefined })).toEqual({ skipped: true });
    expect(ownerOf(id)).toBe('user_a');
  });
});
