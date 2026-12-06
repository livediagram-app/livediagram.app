import { describe, expect, it, vi } from 'vitest';
import type { TeamPerson } from '@liveworkspace/auth-client';
import {
  TEAM_READERS_CACHE_MAX,
  TEAM_READERS_CACHE_MS,
  cachedTeamPeople,
  createItemReaders,
  joinedAccounts,
  readsWithoutIndex,
} from './item-readers';

type Env = { name: string };

const person = (userId: string | null, status: 'joined' | 'invited' = 'joined'): TeamPerson => ({
  id: `m_${userId ?? 'inv'}`,
  userId,
  email: `${userId}@x.test`,
  name: userId,
  role: 'member',
  status,
});

const personal = { id: 'i1', ownerId: 'user_maker', teamId: null };
const teamItem = { id: 'i1', ownerId: 'user_maker', teamId: 'team_1' };

describe('readsWithoutIndex', () => {
  it("is a personal item's owner, or a team item's joined member, never a departed maker", () => {
    expect(readsWithoutIndex(personal, new Set(), 'user_maker')).toBe(true);
    expect(readsWithoutIndex(personal, new Set(['user_x']), 'user_x')).toBe(false);
    expect(readsWithoutIndex(teamItem, new Set(['user_maker']), 'user_maker')).toBe(true);
    expect(readsWithoutIndex(teamItem, new Set(['user_x']), 'user_maker')).toBe(false);
    expect(readsWithoutIndex(personal, new Set(), '')).toBe(false);
  });
});

describe('joinedAccounts', () => {
  it('keeps joined accounts only', () => {
    expect([
      ...joinedAccounts([person('user_a'), person('user_b', 'invited'), person(null)]),
    ]).toEqual(['user_a']);
    expect(joinedAccounts(null).size).toBe(0);
  });
});

describe('createItemReaders', () => {
  function setup(team: readonly TeamPerson[] | null, grants: string[] = []) {
    const teamPeople = vi.fn(async () => team);
    const indexGrants = vi.fn(async (_env: Env, _item: string, id: string) => {
      if (id === 'user_boom') throw new Error('index down');
      return grants.includes(id);
    });
    return {
      readers: createItemReaders<Env>({ teamPeople, indexGrants }),
      teamPeople,
      indexGrants,
    };
  }

  it("lets a personal item's owner read with no team read and no index ask", async () => {
    const { readers, teamPeople, indexGrants } = setup(null);
    expect(await readers.mayRead({ name: 'a' }, personal, 'user_maker')).toBe(true);
    expect(teamPeople).not.toHaveBeenCalled();
    expect(indexGrants).not.toHaveBeenCalled();
  });

  it("lets a team item's maker read only while joined, else asks the index", async () => {
    const joined = setup([person('user_maker')]);
    expect(await joined.readers.mayRead({ name: 'a' }, teamItem, 'user_maker')).toBe(true);
    expect(joined.indexGrants).not.toHaveBeenCalled();

    const left = setup([person('user_other'), person('user_maker', 'invited')]);
    expect(await left.readers.mayRead({ name: 'b' }, teamItem, 'user_maker')).toBe(false);
    expect(left.indexGrants).toHaveBeenCalledWith({ name: 'b' }, 'i1', 'user_maker');

    const linked = setup([person('user_other')], ['user_maker']);
    expect(await linked.readers.mayRead({ name: 'c' }, teamItem, 'user_maker')).toBe(true);
  });

  it('fails closed: a team that cannot be read or an index that throws is a no', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const gone = setup(null);
    expect(await gone.readers.mayRead({ name: 'a' }, teamItem, 'user_maker')).toBe(false);
    const thrown = createItemReaders<Env>({
      teamPeople: async () => {
        throw new Error('down');
      },
    });
    expect(await thrown.mayRead({ name: 'b' }, teamItem, 'user_maker')).toBe(false);
    const boom = setup([]);
    expect(await boom.readers.mayRead({ name: 'c' }, teamItem, 'user_boom')).toBe(false);
  });

  it('filters many people with one team read and one index ask a person outside', async () => {
    const { readers, teamPeople, indexGrants } = setup(
      [person('user_a'), person('user_b')],
      ['user_link'],
    );
    expect(
      await readers.readers({ name: 'a' }, teamItem, [
        'user_a',
        'user_maker',
        'user_link',
        'user_b',
        'user_link',
      ]),
    ).toEqual(['user_a', 'user_link', 'user_b', 'user_link']);
    expect(teamPeople).toHaveBeenCalledOnce();
    expect(indexGrants).toHaveBeenCalledTimes(2);
  });
});

describe('cachedTeamPeople', () => {
  it('holds one team a few seconds per env: a burst is one read, and it reads again after', async () => {
    let now = 1_000;
    const read = vi.fn(async (_env: Env, teamId: string) => [person(`user_${teamId}`)]);
    const cached = cachedTeamPeople(read, () => now);
    const env = { name: 'a' };
    await Promise.all([cached(env, 't1'), cached(env, 't1'), cached(env, 't1')]);
    expect(read).toHaveBeenCalledOnce();
    now += TEAM_READERS_CACHE_MS - 1;
    await cached(env, 't1');
    expect(read).toHaveBeenCalledOnce();
    now += 1;
    await cached(env, 't1');
    expect(read).toHaveBeenCalledTimes(2);
  });

  it('never shares an answer across teams or envs', async () => {
    const read = vi.fn(async (_env: Env, teamId: string) => [person(`user_${teamId}`)]);
    const cached = cachedTeamPeople(read, () => 0);
    const a = { name: 'a' };
    expect((await cached(a, 't1'))?.[0]?.userId).toBe('user_t1');
    expect((await cached(a, 't2'))?.[0]?.userId).toBe('user_t2');
    await cached({ name: 'b' }, 't1');
    expect(read).toHaveBeenCalledTimes(3);
  });

  it('holds no failure and no missing team', async () => {
    let answer: 'fail' | 'none' | 'ok' = 'fail';
    const read = vi.fn(async () => {
      if (answer === 'fail') throw new Error('down');
      return answer === 'none' ? null : [person('user_a')];
    });
    const cached = cachedTeamPeople<Env>(read, () => 0);
    const env = { name: 'a' };
    await expect(cached(env, 't1')).rejects.toThrow('down');
    answer = 'none';
    expect(await cached(env, 't1')).toBeNull();
    answer = 'ok';
    expect(await cached(env, 't1')).toHaveLength(1);
    expect(await cached(env, 't1')).toHaveLength(1);
    expect(read).toHaveBeenCalledTimes(3);
  });

  it('holds at most TEAM_READERS_CACHE_MAX teams, the oldest let go first', async () => {
    const read = vi.fn(async () => [person('user_a')]);
    const cached = cachedTeamPeople<Env>(read, () => 0);
    const env = { name: 'a' };
    for (let i = 0; i <= TEAM_READERS_CACHE_MAX; i += 1) await cached(env, `t${i}`);
    expect(read).toHaveBeenCalledTimes(TEAM_READERS_CACHE_MAX + 1);
    await cached(env, `t${TEAM_READERS_CACHE_MAX}`);
    expect(read).toHaveBeenCalledTimes(TEAM_READERS_CACHE_MAX + 1);
    await cached(env, 't0');
    expect(read).toHaveBeenCalledTimes(TEAM_READERS_CACHE_MAX + 2);
  });

  it('reads straight through for an env that is not an object', async () => {
    const read = vi.fn(async () => [person('user_a')]);
    const cached = cachedTeamPeople<string>(read, () => 0);
    await cached('env', 't1');
    await cached('env', 't1');
    expect(read).toHaveBeenCalledTimes(2);
  });
});
