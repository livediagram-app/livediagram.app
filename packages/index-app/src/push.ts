// When an app sends a phone notification, written once for every app (liveworkspace/docs/specs/003-accounts/push.md
// "When an app notifies"; each app's docs/specs/014-identity/phone-notifications.md). The app decides who hears of
// what; accounts keeps the devices and the switches and sends (@liveworkspace/auth-client sendPush). Every rule the
// apps share is here:
//
//   - Only accounts, never the person who did it, never an API token's or a link visitor's doing.
//   - Never someone who can't read the item: its owner, its team's joined people and anyone the index grants it.
//   - Never someone already looking at it: their session is in the item's room (`ROOM_PEOPLE` on the room's env).
//   - One notification a person per event, the strongest kind first: a mention, then a reply in a thread they
//     commented in, then a comment on what they own.
//   - A short title and the link only: never the comment's words.
//
// Each runs off the request's path (the caller's waitUntil) and never throws into it.

import {
  teamTargets,
  type NotifyTarget,
  type PushKind,
  type PushNotification,
  type TeamPerson,
} from '@liveworkspace/auth-client';
import { cachedTeamPeople, joinedAccounts, readsWithoutIndex } from './item-readers';

/** What a room's env carries when the request runs inside the item's room: the person tags of the sessions that
 *  have said hello, sha256(`<itemId>:<personId>`) as each app's personTagFor makes them. */
export type RoomPeople = { ROOM_PEOPLE?: () => ReadonlySet<string> };

export type PushItem = { id: string; name: string; ownerId: string; teamId: string | null };

export type PusherDeps<E> = {
  /** Hands the notifications to accounts; never throws (logs). */
  send(env: E, notifications: PushNotification[]): Promise<void>;
  /** Whether an id is an account's (`user_…`). */
  isAccount(id: string): boolean;
  /** A team's people (joined and invited), or null when it can't be read. */
  teamPeople(env: E, teamId: string): Promise<readonly TeamPerson[] | null>;
  /** Whether the index grants this person the item with no team in hand (a share link they opened before). */
  indexGrants(env: E, itemId: string, personId: string): Promise<boolean>;
};

export type CommentPush = {
  item: PushItem;
  authorId: string;
  authorName: string | null;
  /** Whoever wrote earlier in the comment's thread: their replies. Empty for a new thread. */
  threadAuthorIds: readonly string[];
  /** The comment's @-mentions, as the comment holds them. */
  mentions?: readonly NotifyTarget[];
  /** The most mentions one comment may reach (the app's MENTIONS_MAX). */
  mentionsMax: number;
  /** Where a tap opens: the item, at the comment's thread. */
  url: string;
  /** Replaces the thread's earlier notification on the device. */
  tag: string;
};

export type ActionPush = {
  item: PushItem;
  assignerId: string;
  assignerName: string | null;
  assigneeUserId: string | null;
  url: string;
  tag: string;
};

export type Pusher<E> = {
  pushComment(env: E, input: CommentPush): Promise<void>;
  /** A save's comments on one item: one team read, one index ask a person, and one send for them all. */
  pushComments(env: E, inputs: readonly CommentPush[]): Promise<void>;
  pushActionAssigned(env: E, input: ActionPush): Promise<void>;
};

const SOMEONE = 'Someone';
// The most people one event reaches: a thread of fifty writers is past any real one, and it bounds the index asks.
export const PUSH_RECIPIENTS_MAX = 50;

const TITLES: Record<PushKind, (who: string, item: string) => string> = {
  mention: (who, item) => `${who} mentioned you in ${item}`,
  threadReply: (who, item) => `${who} replied in ${item}`,
  comment: (who, item) => `${who} commented on ${item}`,
  action: (who, item) => `${who} assigned you an action in ${item}`,
};

/** A notification's title: who and the item's name, nothing they wrote. */
export function pushTitle(kind: PushKind, who: string | null, itemName: string): string {
  return TITLES[kind](who?.trim() || SOMEONE, itemName.trim() || 'Untitled');
}

/** sha256(`<itemId>:<personId>`), lower-case hex: the room's person tag (each app's personTagFor). */
export async function roomPersonTag(itemId: string, personId: string): Promise<string> {
  const digest = new Uint8Array(
    await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${itemId}:${personId}`)),
  );
  return Array.from(digest, (b) => b.toString(16).padStart(2, '0')).join('');
}

/** One comment thread as an app's save holds it: where it is (the app's own key, for the link) and its comments in
 *  order. */
export type PushThread<C> = {
  at: string;
  comments: readonly C[];
};

type ThreadComment = { id: string; authorId?: string | null };

/** The most new comments one save or changeset notifies about: past any real save, and it bounds the work. */
export const PUSH_COMMENTS_PER_SAVE_MAX = 5;

/**
 * The comments `next` adds over `previous` that `authorId` wrote, each with where its thread is and who wrote earlier
 * in it (their replies): what a save's phone notifications are about. One pass over each side; at most
 * PUSH_COMMENTS_PER_SAVE_MAX.
 */
export function freshCommentsInThreads<C extends ThreadComment>(
  next: Iterable<PushThread<C>>,
  previous: Iterable<PushThread<C>>,
  authorId: string,
): { at: string; comment: C; threadAuthorIds: string[] }[] {
  const seen = new Set<string>();
  for (const thread of previous) for (const c of thread.comments) seen.add(c.id);
  const out: { at: string; comment: C; threadAuthorIds: string[] }[] = [];
  for (const thread of next) {
    const earlier: string[] = [];
    for (const c of thread.comments) {
      if (!seen.has(c.id) && c.authorId === authorId) {
        out.push({ at: thread.at, comment: c, threadAuthorIds: [...new Set(earlier)] });
        if (out.length >= PUSH_COMMENTS_PER_SAVE_MAX) return out;
      }
      if (c.authorId) earlier.push(c.authorId);
    }
  }
  return out;
}

export function createPusher<E>(deps: PusherDeps<E>): Pusher<E> {
  // A team's people, held a few seconds (item-readers.ts): a burst of saves reads accounts once.
  const teamPeople = cachedTeamPeople(deps.teamPeople);
  // What one call reads, read once however many comments it covers: each team's people and each index ask.
  type Reads = {
    team(teamId: string | null): Promise<readonly TeamPerson[] | null>;
    grants(itemId: string, personId: string): Promise<boolean>;
  };
  function readsFor(env: E): Reads {
    const teams = new Map<string, Promise<readonly TeamPerson[] | null>>();
    const grants = new Map<string, Promise<boolean>>();
    return {
      team(teamId) {
        if (!teamId) return Promise.resolve(null);
        let read = teams.get(teamId);
        if (!read) teams.set(teamId, (read = teamPeople(env, teamId)));
        return read;
      },
      grants(itemId, personId) {
        const key = `${itemId}\n${personId}`;
        let ask = grants.get(key);
        if (!ask)
          grants.set(key, (ask = deps.indexGrants(env, itemId, personId).catch(() => false)));
        return ask;
      },
    };
  }

  // Who of these may read the item now (item-readers.ts): a personal item's owner, a team item's joined people (its
  // maker only while they are one), and anyone the index grants it. One team read and one index ask a person outside
  // the team, whatever the count.
  async function readers(
    reads: Reads,
    item: PushItem,
    ids: readonly string[],
    team: readonly TeamPerson[] | null,
  ) {
    const joined = joinedAccounts(team);
    const checks = await Promise.all(
      ids.map(async (id) =>
        readsWithoutIndex(item, joined, id) ? true : reads.grants(item.id, id),
      ),
    );
    return ids.filter((_, i) => checks[i]);
  }

  // Of these, those not looking at the item right now.
  async function away(env: E, itemId: string, ids: readonly string[]): Promise<string[]> {
    const present = (env as RoomPeople).ROOM_PEOPLE?.();
    if (!present || present.size === 0) return [...ids];
    const tags = await Promise.all(ids.map((id) => roomPersonTag(itemId, id)));
    return ids.filter((_, i) => !present.has(tags[i]!));
  }

  // The notifications one event makes: the picked people who can read the item and aren't looking at it.
  async function notificationsFor(
    env: E,
    reads: Reads,
    item: PushItem,
    picked: Map<string, PushKind>,
    team: readonly TeamPerson[] | null,
    who: string | null,
    url: string,
    tag: string,
  ): Promise<PushNotification[]> {
    if (picked.size === 0) return [];
    const allowed = await readers(
      reads,
      item,
      [...picked.keys()].slice(0, PUSH_RECIPIENTS_MAX),
      team,
    );
    const reach = await away(env, item.id, allowed);
    return reach.map((userId) => {
      const kind = picked.get(userId)!;
      return { userId, kind, title: pushTitle(kind, who, item.name), url, tag };
    });
  }

  // A person posted a comment (a new thread or a reply): who they mentioned on a team item (when they are one of its
  // joined people, as for the mention email), who wrote earlier in the thread, and the item's owner.
  async function commentNotifications(
    env: E,
    reads: Reads,
    input: CommentPush,
  ): Promise<PushNotification[]> {
    const { item, authorId } = input;
    if (!deps.isAccount(authorId)) return [];
    const picked = new Map<string, PushKind>();
    const pick = (id: string | null | undefined, kind: PushKind) => {
      if (id && id !== authorId && deps.isAccount(id) && !picked.has(id)) picked.set(id, kind);
    };
    const team = await reads.team(item.teamId);
    if (
      team &&
      input.mentions?.length &&
      team.some((p) => p.userId === authorId && p.status === 'joined')
    )
      for (const person of teamTargets(team, input.mentions.slice(0, input.mentionsMax), authorId))
        pick(person.userId, 'mention');
    for (const id of input.threadAuthorIds) pick(id, 'threadReply');
    pick(item.ownerId, 'comment');
    return notificationsFor(env, reads, item, picked, team, input.authorName, input.url, input.tag);
  }

  async function pushComments(env: E, inputs: readonly CommentPush[]): Promise<void> {
    try {
      const reads = readsFor(env);
      // Each comment on its own: one whose checks fail is logged and left out, and the rest still go.
      const each = await Promise.all(
        inputs.map((input) =>
          commentNotifications(env, reads, input).catch((error: unknown) => {
            console.warn('[push] comment_failed', { error: String(error) });
            return [];
          }),
        ),
      );
      const notifications = each.flat();
      if (notifications.length > 0) await deps.send(env, notifications);
    } catch (error) {
      console.warn('[push] comment_failed', { error: String(error) });
    }
  }

  return {
    pushComment: (env, input) => pushComments(env, [input]),
    pushComments,

    // A teammate assigned someone an action (after the app checked both people and the item).
    async pushActionAssigned(env, input) {
      try {
        const { item } = input;
        if (!deps.isAccount(input.assignerId)) return;
        const picked = new Map<string, PushKind>();
        const id = input.assigneeUserId;
        if (id && id !== input.assignerId && deps.isAccount(id)) picked.set(id, 'action');
        if (picked.size === 0) return;
        const reads = readsFor(env);
        const team = await reads.team(item.teamId);
        const notifications = await notificationsFor(
          env,
          reads,
          item,
          picked,
          team,
          input.assignerName,
          input.url,
          input.tag,
        );
        if (notifications.length > 0) await deps.send(env, notifications);
      } catch (error) {
        console.warn('[push] action_failed', { error: String(error) });
      }
    },
  };
}
