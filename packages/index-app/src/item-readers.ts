// "May this person read this item now", asked by everything an app sends about an item: an email, a phone
// notification, a notice (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Who gets what"). Never an
// `ownerId` comparison alone: a team item's maker is one of its team's people like anyone else, so once they leave or
// are removed the item stops answering to them.
//
//   - A personal item: its owner.
//   - A team item: a joined member of its team, as accounts answers now (the team's people, never a token's `teams`
//     claim, which a send on someone else's request does not carry).
//   - Otherwise: whoever the index grants the item through a delegated ask (a share link they opened before), where
//     the app can ask.
//
// The team read is held a few seconds per team, per app's read function and per env, so a burst of sends (form
// responses, comments) makes one accounts call. A read that fails or finds no team is not held, and fails closed.

import type { TeamPerson } from '@liveworkspace/auth-client';

/** An item as the check reads it. */
export type ReadableItem = { id: string; ownerId: string; teamId?: string | null };

export type TeamPeopleRead<E> = (env: E, teamId: string) => Promise<readonly TeamPerson[] | null>;

export type ItemReaderDeps<E> = {
  /** A team's people (joined and invited), or null when it can't be read. */
  teamPeople: TeamPeopleRead<E>;
  /** Whether the index grants this person the item with no team in hand; absent, nobody outside is granted. */
  indexGrants?(env: E, itemId: string, personId: string): Promise<boolean>;
};

export type ItemReaders<E> = {
  /** Whether this person may read the item now. Never throws: a failed read is a no. */
  mayRead(env: E, item: ReadableItem, personId: string): Promise<boolean>;
  /** Of these people, those who may read the item now, in order. One team read and one index ask a person outside. */
  readers(env: E, item: ReadableItem, ids: readonly string[]): Promise<string[]>;
};

/** How long one team's people are held: seconds, so a removal reaches the next send almost at once. */
export const TEAM_READERS_CACHE_MS = 5_000;
/** The most teams held per read function and env: past a real burst, and it bounds the memory. */
export const TEAM_READERS_CACHE_MAX = 64;

type Held = { at: number; read: Promise<readonly TeamPerson[] | null> };

// Per read function, per env (an isolate's env, or a test's own), per team. Weak, so nothing outlives its env.
const held = new WeakMap<object, WeakMap<object, Map<string, Held>>>();

/** `read`, holding each team's answer TEAM_READERS_CACHE_MS. Concurrent asks for one team share one call. */
export function cachedTeamPeople<E>(
  read: TeamPeopleRead<E>,
  now: () => number = Date.now,
): TeamPeopleRead<E> {
  return (env, teamId) => {
    if (typeof env !== 'object' || env === null) return read(env, teamId);
    let byEnv = held.get(read);
    if (!byEnv) held.set(read, (byEnv = new WeakMap()));
    let teams = byEnv.get(env);
    if (!teams) byEnv.set(env, (teams = new Map()));
    const at = now();
    const hit = teams.get(teamId);
    if (hit && at - hit.at < TEAM_READERS_CACHE_MS) return hit.read;
    if (hit) teams.delete(teamId);
    if (teams.size >= TEAM_READERS_CACHE_MAX) {
      // The oldest first: a Map keeps insertion order.
      const oldest = teams.keys().next().value;
      if (oldest !== undefined) teams.delete(oldest);
    }
    const map = teams;
    const entry: Held = {
      at,
      read: read(env, teamId).then(
        (people) => {
          if (people === null && map.get(teamId) === entry) map.delete(teamId);
          return people;
        },
        (error: unknown) => {
          if (map.get(teamId) === entry) map.delete(teamId);
          throw error;
        },
      ),
    };
    map.set(teamId, entry);
    return entry.read;
  };
}

/** The account ids of a team's joined people. */
export function joinedAccounts(people: readonly TeamPerson[] | null): Set<string> {
  const out = new Set<string>();
  for (const p of people ?? []) if (p.status === 'joined' && p.userId) out.add(p.userId);
  return out;
}

/** The rule without the index: the owner of a personal item, or a joined member (`joined`) of a team item's team.
 *  Anyone else may read it only if the index grants it. */
export function readsWithoutIndex(
  item: ReadableItem,
  joined: ReadonlySet<string>,
  personId: string,
): boolean {
  if (!personId) return false;
  return item.teamId ? joined.has(personId) : personId === item.ownerId;
}

export function createItemReaders<E>(deps: ItemReaderDeps<E>): ItemReaders<E> {
  const team = cachedTeamPeople(deps.teamPeople);

  async function joinedOf(env: E, teamId: string): Promise<Set<string>> {
    try {
      return joinedAccounts(await team(env, teamId));
    } catch (error) {
      console.warn('[readers] team_failed', { error: String(error) });
      return new Set();
    }
  }

  async function granted(env: E, itemId: string, personId: string): Promise<boolean> {
    if (!deps.indexGrants) return false;
    try {
      return await deps.indexGrants(env, itemId, personId);
    } catch {
      return false;
    }
  }

  async function readers(env: E, item: ReadableItem, ids: readonly string[]): Promise<string[]> {
    const teamId = item.teamId ?? null;
    const joined = teamId ? await joinedOf(env, teamId) : new Set<string>();
    const asks = new Map<string, Promise<boolean>>();
    const checks = await Promise.all(
      ids.map((id) => {
        if (!id) return false;
        if (readsWithoutIndex(item, joined, id)) return true;
        let ask = asks.get(id);
        if (!ask) asks.set(id, (ask = granted(env, item.id, id)));
        return ask;
      }),
    );
    return ids.filter((_, i) => checks[i]);
  }

  return {
    readers,
    async mayRead(env, item, personId) {
      return (await readers(env, item, [personId])).length === 1;
    },
  };
}
