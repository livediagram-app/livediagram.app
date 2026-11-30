import { beforeEach, describe, expect, it, vi } from 'vitest';
import { nodeSql } from './test-sqlite';
import { editKeyOf } from './outbox';
import {
  createImageGrants,
  editorsOfKeys,
  ensureImageGrantSchema,
  imageGrantSqlOf,
  type ImageGrantDeps,
} from './image-grants';
import { cpuBudgetMs, cpuNowMs } from '@liveworkspace/vitest-config/cpu-time';

// Which images an item may serve: its owner's, an entitled person's (an editor since the last push, a joined
// teammate), and those it holds a grant for, in the item's own SQLite.

let exec: ReturnType<typeof nodeSql>;
let owners: Map<string, string>;
let members: Map<string, string[]>;
let deps: ImageGrantDeps & {
  lookupOwner: ReturnType<typeof vi.fn>;
  teamMembers: ReturnType<typeof vi.fn>;
};

beforeEach(() => {
  exec = nodeSql();
  ensureImageGrantSchema(exec);
  owners = new Map();
  members = new Map();
  deps = {
    lookupOwner: vi.fn(async (id: string) => owners.get(id) ?? null),
    // A guest is named by a hash at the media service; an account by its id.
    mediaOwnerOf: async (id: string) => (id.startsWith('guest-') ? `h:${id}` : id),
    teamMembers: vi.fn(async (team: string) => members.get(team) ?? []),
  };
});

const sql = () => imageGrantSqlOf(exec);
const granted = () =>
  (
    exec.exec('SELECT image_id FROM image_grants ORDER BY image_id').toArray() as {
      image_id: string;
    }[]
  ).map((r) => r.image_id);
const ada = { ownerId: 'user_ada', teamId: null };

describe('servableImageIds', () => {
  it("serves the owner's own images, and refuses anyone else's and unknown ids", async () => {
    owners.set('mine', 'user_ada').set('bobs', 'user_bob');
    const g = createImageGrants(deps);
    expect([...(await g.servableImageIds(sql(), ada, ['mine', 'bobs', 'nope'], []))]).toEqual([
      'mine',
    ]);
  });

  it('names a guest owner as the media service does', async () => {
    owners.set('g', 'h:guest-1');
    const g = createImageGrants(deps);
    const item = { ownerId: 'guest-1', teamId: null };
    expect([...(await g.servableImageIds(sql(), item, ['g'], []))]).toEqual(['g']);
  });

  it('serves the images of someone who wrote since the last push, read only when needed', async () => {
    owners.set('bobs', 'user_bob').set('mine', 'user_ada');
    const g = createImageGrants(deps);
    const keys = vi.fn(async () => ['user_bob@1']);
    expect([...(await g.servableImageIds(sql(), ada, ['mine'], keys))]).toEqual(['mine']);
    expect(keys).not.toHaveBeenCalled();
    expect([...(await g.servableImageIds(sql(), ada, ['bobs'], keys))]).toEqual(['bobs']);
  });

  it("serves a joined teammate's images, remembering the team for a while", async () => {
    owners.set('bobs', 'user_bob').set('cys', 'user_cy');
    members.set('t1', ['user_ada', 'user_bob']);
    let at = 0;
    const g = createImageGrants(deps, { now: () => at, teamTtlMs: 1_000 });
    const item = { ownerId: 'user_ada', teamId: 't1' };
    expect([...(await g.servableImageIds(sql(), item, ['bobs', 'cys'], []))]).toEqual(['bobs']);
    await g.servableImageIds(sql(), item, ['cys'], []);
    expect(deps.teamMembers).toHaveBeenCalledTimes(1);
    at = 2_000;
    await g.servableImageIds(sql(), item, ['cys'], []);
    expect(deps.teamMembers).toHaveBeenCalledTimes(2);
  });

  it('asks the service once per image, then answers from the item', async () => {
    owners.set('a', 'user_ada').set('b', 'user_ada');
    const g = createImageGrants(deps);
    await g.servableImageIds(sql(), ada, ['a', 'b', 'x'], []);
    await g.servableImageIds(sql(), ada, ['a', 'b', 'x'], []);
    expect(deps.lookupOwner).toHaveBeenCalledTimes(3);
  });

  it('answers 500 placed images within budget', async () => {
    const ids = Array.from({ length: 500 }, (_, i) => `img-${i}`);
    for (const id of ids) owners.set(id, 'user_bob');
    members.set('t1', ['user_bob']);
    const g = createImageGrants(deps);
    const item = { ownerId: 'user_ada', teamId: 't1' };
    const cold = cpuNowMs();
    expect((await g.servableImageIds(sql(), item, ids, [])).size).toBe(500);
    const coldMs = cpuNowMs() - cold;
    const warm = cpuNowMs();
    expect((await g.servableImageIds(sql(), item, ids, [])).size).toBe(500);
    const warmMs = cpuNowMs() - warm;
    expect(coldMs).toBeLessThan(cpuBudgetMs(2_000));
    expect(warmMs).toBeLessThan(cpuBudgetMs(100));
  });
});

describe('a team\'s pictures (media.md "Team galleries")', () => {
  const teamItem = { ownerId: 'user_ada', teamId: 't1' };

  it("serves a team's picture in that team's items, never in another team's or a person's", async () => {
    owners.set('t1pic', 'team:t1').set('t2pic', 'team:t2').set('odd', 'team:');
    const g = createImageGrants(deps);
    expect([...(await g.servableImageIds(sql(), teamItem, ['t1pic', 't2pic', 'odd'], []))]).toEqual(
      ['t1pic'],
    );
    expect([...(await g.servableImageIds(sql(), ada, ['t1pic'], []))]).toEqual([]);
    // Its own team's picture needs no grant on the push.
    expect(await g.grantPlaced(sql(), teamItem, ['t1pic'], ['user_bob@1'], 1)).toBe(0);
  });

  it("serves and grants another team's picture while an editor since the push is its member", async () => {
    owners.set('t2pic', 'team:t2');
    members.set('t2', ['user_bob']);
    const g = createImageGrants(deps);
    // Nobody wrote: not served, and the team is not read.
    expect([...(await g.servableImageIds(sql(), ada, ['t2pic'], []))]).toEqual([]);
    expect(deps.teamMembers).not.toHaveBeenCalled();
    // An outsider wrote: not served.
    expect([...(await g.servableImageIds(sql(), ada, ['t2pic'], ['user_cy@1']))]).toEqual([]);
    // A member wrote: served, and the push grants it.
    expect([...(await g.servableImageIds(sql(), ada, ['t2pic'], ['user_bob@1']))]).toEqual([
      't2pic',
    ]);
    expect(await g.grantPlaced(sql(), ada, ['t2pic'], ['user_bob@1'], 1)).toBe(1);
    expect([...(await g.servableImageIds(sql(), ada, ['t2pic'], []))]).toEqual(['t2pic']);
  });

  it("grants a member's claim on their team's picture, and nobody else's", async () => {
    owners.set('t2pic', 'team:t2').set('t3pic', 'team:t3');
    members.set('t2', ['user_bob']);
    const g = createImageGrants(deps);
    expect(await g.grantOwn(sql(), ['t2pic', 't3pic'], 'user_bob', 1)).toBe(1);
    expect(await g.grantOwn(sql(), ['t3pic'], 'user_cy', 1)).toBe(0);
    expect(granted()).toEqual(['t2pic']);
  });
});

describe('grants', () => {
  it("grants an editor's placed images and keeps serving them once the editor is gone", async () => {
    owners.set('bobs', 'user_bob');
    const g = createImageGrants(deps);
    expect(await g.grantPlaced(sql(), ada, ['bobs'], ['user_bob@1'], 1)).toBe(1);
    expect(granted()).toEqual(['bobs']);
    expect([...(await g.servableImageIds(sql(), ada, ['bobs'], []))]).toEqual(['bobs']);
  });

  it('grants nothing for an image its owner may not place here, nor the owner’s own', async () => {
    owners.set('mine', 'user_ada').set('pasted', 'user_mallory');
    const g = createImageGrants(deps);
    expect(await g.grantPlaced(sql(), ada, ['mine', 'pasted'], ['user_bob@1'], 1)).toBe(0);
    expect(granted()).toEqual([]);
  });

  it('grants outright, idempotently (a copy)', async () => {
    const g = createImageGrants(deps);
    await g.grant(sql(), ['a', 'b'], 1);
    await g.grant(sql(), ['a'], 2);
    expect(granted()).toEqual(['a', 'b']);
  });

  it("grants a claimant's own images only, named as the service names them (a Participant's claim)", async () => {
    owners.set('bobs', 'user_bob').set('guests', 'h:guest-1').set('adas', 'user_ada');
    const g = createImageGrants(deps);
    expect(await g.grantOwn(sql(), [], 'user_bob', 1)).toBe(0);
    expect(await g.grantOwn(sql(), ['bobs', 'adas', 'nope'], 'user_bob', 1)).toBe(1);
    expect(await g.grantOwn(sql(), ['guests'], 'guest-1', 1)).toBe(1);
    expect(granted()).toEqual(['bobs', 'guests']);
    // Kept once Bob's tie to the item ends: no edit key, no team.
    expect([...(await g.servableImageIds(sql(), ada, ['bobs', 'guests'], []))]).toEqual([
      'bobs',
      'guests',
    ]);
  });

  it('reads the people edit keys name', () => {
    expect(editorsOfKeys(['user_bob@1', 'a@b@2', '@3'])).toEqual(['user_bob', 'a@b']);
    // An agent's edit for its person names the person.
    expect(editorsOfKeys([editKeyOf('user_cy', 4, { name: 'Claude', via: 'mcp' })])).toEqual([
      'user_cy',
    ]);
  });
});
