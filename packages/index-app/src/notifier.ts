// The notification emails every app sends about its items, written once (docs/specs/014-identity/
// profile-and-email-notifications.md in each app): the two milestones (the tenth item, the first share link), someone
// joining a shared item, an action assigned and a mention. Each is best-effort and opt-out: the recipient's address is
// their verified one at liveworkspace accounts and their switch is read there (`recipients`), never the caller's
// headers. The numbers every app shares (milestone counts, windows, the hourly cap) are @liveworkspace/auth-client's
// notify.ts; the once-only state is accounts' (the milestones) or the item's own (notify-claims.ts).
//
// An app hands `createNotifier` how to reach its accounts, its item's claims table and its sender allowance, plus its
// own email templates (the wording names its item: a canvas, a document, a design, a plan). Nothing here throws on a
// send: the app's `send` swallows failures, so a notification problem never breaks the request that triggered it.

import {
  JOIN_NOTIFY_THROTTLE_MS,
  MILESTONE_ITEM_COUNTS,
  NOTIFY_EMAIL_DEDUPE_MS,
  NOTIFY_EMAILS_PER_SENDER_PER_HOUR,
  NOTIFY_RATE_WINDOW_MS,
  notifyClaimKey,
  reachedMilestone,
  teamTargets,
  type NotifyTarget,
  type TeamPerson,
} from '@liveworkspace/auth-client';
import type {
  AccessGrantedNotice,
  AccessRequestedNotice,
  ApprovalNotice,
  Level,
} from '@liveworkspace/index-client';
import { createItemReaders, type ReadableItem } from './item-readers';
import { claimNotice, claimNotices, type SenderAllowance } from './notify-claims';

type ClaimsDb = Parameters<typeof claimNotices>[0];

/** An email as an app's template builds it; the notifier adds `to`. */
export type NotifierEmail = {
  subject: string;
  html: string;
  text?: string;
  unsubscribeUrl?: string;
};

/** The switches the notifier reads, by the name each app's settings use. `join` is the app's own (`notifyDocumentJoin`,
 *  `notifyPlanJoin`, ...). */
export type NotifierSettings = { join: string };

export type NotifierItem = { id: string; name: string };

export type NotifierDeps<E, M extends NotifierEmail = NotifierEmail> = {
  /** Whether this environment sends email at all. */
  enabled(env: E): boolean;
  /** Sends one email; never throws. */
  send(env: E, email: M & { to: string }): Promise<unknown>;
  /** Whether an id is an account's (`user_…`): the only kind with an address. */
  isAccount(id: string): boolean;
  /** The verified address of each of these accounts whose `setting` is on, by id (auth-client notificationRecipients). */
  recipients(env: E, ids: readonly string[], setting: string): Promise<Map<string, string>>;
  /** How many items the person has made, counted up to `upTo` (the index's count). */
  itemsMadeBy(env: E, ownerId: string, upTo: number): Promise<number | null>;
  /** Claims a once-per-account milestone at accounts; false when it was claimed before. */
  claimMilestone(env: E, ownerId: string, kind: 'milestone' | 'firstShare'): Promise<boolean>;
  /** The item's own claims table (its Durable Object's D1-shaped facade). */
  claims(env: E): ClaimsDb;
  /** The sender's hourly allowance (accountsAllowance(accountCredentials(env))). */
  allowance(env: E): SenderAllowance;
  /** A person's display name, or null. */
  nameOf(env: E, personId: string): Promise<string | null>;
  /** A team's people (joined and invited), or null when it can't be read. */
  teamPeople(env: E, teamId: string): Promise<readonly TeamPerson[] | null>;
  /** Whether the index grants this person the item with no team in hand (a share link they opened before): who else
   *  may still hear of a team item they are not a member of. Absent, nobody outside the team. */
  indexGrants?(env: E, itemId: string, personId: string): Promise<boolean>;
  /** The verified addresses of these accounts, whatever their switches (auth-client's accountAddresses), for the
   *  access granted email; an app without it sends none. */
  addresses?(env: E, ids: readonly string[]): Promise<Map<string, string>>;
  settings: NotifierSettings;
  emails: {
    milestone(env: E, count: number): M;
    firstShare(env: E): M;
    joined(env: E, itemName: string, joinerName: string | null): M;
    actionAssigned(
      env: E,
      assignerName: string | null,
      item: NotifierItem | null,
      actionName: string,
      description: string | null,
      /** Its due day (`YYYY-MM-DD`), null for none. */
      due: string | null,
    ): M;
    /** An approval request (approvals.md "The email"); an app without it sends none. */
    approvalRequested?(env: E, input: ApprovalEmailInput): M;
    /** Request Access (request-access.md "The emails"): a manager told someone asked, and the requester told a manager
     *  shared it. An app without them sends none. */
    accessRequested?(env: E, input: AccessRequestedEmailInput): M;
    accessGranted?(env: E, input: AccessGrantedEmailInput): M;
    /** `partId` is the part the comment sits on (a plan's card), for the email's button. */
    mentioned(
      env: E,
      authorName: string | null,
      item: NotifierItem,
      commentText: string,
      partId: string | null,
    ): M;
  };
};

/** What an approval request's email says. */
export type ApprovalEmailInput = {
  requesterName: string | null;
  item: NotifierItem;
  note: string | null;
  // The day hoped for, `YYYY-MM-DD`.
  due: string | null;
};

/** What the access requested email says: who asks, the item, their note, and the request, for the Inbox's link. */
export type AccessRequestedEmailInput = {
  requestId: string;
  requesterName: string | null;
  item: NotifierItem;
  note: string | null;
};

/** What the access granted email says: who shared it, the item and the level it opens at. */
export type AccessGrantedEmailInput = {
  granterName: string | null;
  item: NotifierItem;
  level: Level;
};

/** A comment as the mention email reads it. */
export type NotifierComment = { id: string; text: string; mentions?: readonly NotifyTarget[] };

export type ActionAssignedInput = {
  assignee: TeamPerson;
  /** The assigner's verified account id: the claim's sender and whose hourly cap the email counts against. */
  assignerUserId: string;
  assignerName: string | null;
  item: NotifierItem;
  /** False when the assignee cannot open the item: the email then names no item and does not link into it. */
  assigneeCanOpen: boolean;
  actionName: string;
  description: string | null;
  /** Its due day (`YYYY-MM-DD`), which the email names; null or absent for none. */
  due?: string | null;
};

export type MentionsInput = {
  item: NotifierItem & { teamId: string | null };
  authorId: string;
  /** Who signs the email when the author has no profile name (their verified address). */
  authorFallbackName?: string | null;
  comments: readonly NotifierComment[];
  /** The most mentions one comment may reach (the item's MENTIONS_MAX). */
  mentionsMax: number;
  /** A part of the item the comments sit on (a plan's card), when it is not the item itself. */
  partId?: string | null;
};

export type MentionedInput = {
  /** Already checked by the caller: the item's team's people other than the author. */
  recipients: readonly TeamPerson[];
  /** The author's verified account id: the claim's sender and whose hourly cap the emails count against. */
  authorUserId: string;
  authorName: string | null;
  item: NotifierItem;
  commentText: string;
};

/** An app's own notice: one email per account, behind one of the app's own `notify…` switches. */
export type AccountsNoticeInput<M extends NotifierEmail = NotifierEmail> = {
  /** The switch the recipients may have turned off, by its settings key (the app's scope unless every app's). */
  setting: string;
  /** Each recipient's email, by account id. */
  emails: ReadonlyMap<string, M>;
};

export type Notifier<E, M extends NotifierEmail = NotifierEmail> = {
  notifyMilestone(env: E, ownerId: string): Promise<void>;
  notifyFirstShare(env: E, actorId: string): Promise<void>;
  notifyJoin(
    env: E,
    item: NotifierItem & { ownerId: string; teamId: string | null },
    joinerId: string,
  ): Promise<void>;
  /** Whether this person may read the item now (item-readers.ts): every app's own owner email asks it first, so a
   *  team item's maker hears nothing once they leave or are removed from its team. */
  mayRead(env: E, item: ReadableItem, personId: string): Promise<boolean>;
  notifyActionAssigned(env: E, input: ActionAssignedInput): Promise<void>;
  notifyMentions(env: E, input: MentionsInput): Promise<void>;
  /** Answers the ids of the people it emailed (the caller may fall back for anyone left out). */
  notifyMentioned(env: E, input: MentionedInput): Promise<string[]>;
  notifyApprovalRequested(env: E, itemId: string, notice: ApprovalNotice): Promise<void>;
  notifyAccessRequested(env: E, itemId: string, notice: AccessRequestedNotice): Promise<void>;
  notifyAccessGranted(env: E, itemId: string, notice: AccessGrantedNotice): Promise<void>;
  /** An app's own notice (accounts.md "An app's own notices"). Answers the ids of the accounts it emailed. */
  notifyAccounts(env: E, input: AccountsNoticeInput<M>): Promise<string[]>;
};

export function createNotifier<E, M extends NotifierEmail = NotifierEmail>(
  deps: NotifierDeps<E, M>,
): Notifier<E, M> {
  const itemReaders = createItemReaders<E>({
    teamPeople: deps.teamPeople,
    indexGrants: deps.indexGrants,
  });
  const recipient = async (env: E, id: string, setting: string) =>
    (await deps.recipients(env, [id], setting)).get(id) ?? null;

  // The action-assigned and mentioned emails carry the sender's words, so each is claimed in the item before it goes:
  // the same email (sender, item, recipient, wording) once a day, and NOTIFY_EMAILS_PER_SENDER_PER_HOUR per sender at
  // most, counted across every item in the sender's own store.
  async function claimTeamNotices(
    env: E,
    senderId: string,
    emails: (string | null)[][],
  ): Promise<boolean[]> {
    const now = Date.now();
    const keys = await Promise.all(emails.map((parts) => notifyClaimKey([senderId, ...parts])));
    const allowed = await claimNotices(
      deps.claims(env),
      keys.map((key) => ({
        key,
        sender: senderId,
        now,
        dedupeSince: now - NOTIFY_EMAIL_DEDUPE_MS,
        rate: { max: NOTIFY_EMAILS_PER_SENDER_PER_HOUR, windowMs: NOTIFY_RATE_WINDOW_MS },
      })),
      deps.allowance(env),
    );
    const skipped = allowed.filter((ok) => !ok).length;
    if (skipped > 0)
      console.warn(
        `[notify-email] skipped ${skipped} ${String(emails[0]?.[0])} email(s): duplicate or sender over the hourly cap`,
      );
    return allowed;
  }

  // Where each of these team people's email goes: an account's verified address unless they turned `setting` off, an
  // invited person's invite address (no account, so no switch: on).
  async function teamAddresses(
    env: E,
    people: readonly TeamPerson[],
    setting: string,
  ): Promise<Map<string, string>> {
    const accounts = people.flatMap((p) => (p.userId ? [p.userId] : []));
    const verified =
      accounts.length > 0
        ? await deps.recipients(env, accounts, setting)
        : new Map<string, string>();
    const out = new Map<string, string>();
    for (const p of people) {
      const to = p.userId ? verified.get(p.userId) : p.email;
      if (to) out.set(p.id, to);
    }
    return out;
  }

  return {
    mayRead: itemReaders.mayRead,

    // The owner just made an item: when it brings them to a milestone (the tenth), celebrate it once. The count is
    // the index's, asked only up to the milestone; the claim at accounts means a burst of creates sends one email.
    async notifyMilestone(env, ownerId) {
      if (!deps.enabled(env) || !deps.isAccount(ownerId)) return;
      const reached = reachedMilestone(
        await deps.itemsMadeBy(env, ownerId, Math.max(...MILESTONE_ITEM_COUNTS)),
      );
      if (reached === null) return;
      const to = await recipient(env, ownerId, 'notifyMilestones');
      if (!to) return;
      if (!(await deps.claimMilestone(env, ownerId, 'milestone'))) return;
      await deps.send(env, { ...deps.emails.milestone(env, reached), to });
    },

    // Someone made a share link for the first time (the index's `shared` notice). The milestones' switch; claimed
    // once per account at accounts.
    async notifyFirstShare(env, actorId) {
      if (!deps.enabled(env) || !deps.isAccount(actorId)) return;
      const to = await recipient(env, actorId, 'notifyMilestones');
      if (!to) return;
      if (!(await deps.claimMilestone(env, actorId, 'firstShare'))) return;
      await deps.send(env, { ...deps.emails.firstShare(env), to });
    },

    // A signed-in person opened one of an owner's items through a share link for the first time (the index's `joined`
    // notice, run inside the item's Durable Object). Never for a guest, never for the owner; throttled per item so a
    // run of joins is one email. Only while the owner may still read the item: a team item's maker who left or was
    // removed from its team hears nothing of who joins.
    async notifyJoin(env, item, joinerId) {
      if (!deps.enabled(env) || !deps.isAccount(joinerId) || joinerId === item.ownerId) return;
      if (!deps.isAccount(item.ownerId)) return;
      if (!(await itemReaders.mayRead(env, item, item.ownerId))) return;
      const to = await recipient(env, item.ownerId, deps.settings.join);
      if (!to) return;
      const now = Date.now();
      const claimed = await claimNotice(deps.claims(env), {
        key: 'join',
        sender: item.ownerId,
        now,
        dedupeSince: now - JOIN_NOTIFY_THROTTLE_MS,
      });
      if (!claimed) return;
      const joinerName = await deps.nameOf(env, joinerId);
      await deps.send(env, { ...deps.emails.joined(env, item.name, joinerName), to });
    },

    // A teammate assigned the recipient an action on an item (after the app checked both people and the item).
    async notifyActionAssigned(env, input) {
      if (!deps.enabled(env)) return;
      const to = (await teamAddresses(env, [input.assignee], 'notifyActionAssigned')).get(
        input.assignee.id,
      );
      if (!to) return;
      const [claimed] = await claimTeamNotices(env, input.assignerUserId, [
        [
          'action',
          input.item.id,
          input.assignee.userId ?? `mail:${to}`,
          input.actionName,
          input.description,
        ],
      ]);
      if (!claimed) return;
      const email = deps.emails.actionAssigned(
        env,
        input.assignerName,
        input.assigneeCanOpen ? input.item : null,
        input.actionName,
        input.description,
        input.due ?? null,
      );
      await deps.send(env, { ...email, to });
    },

    // The author's new comments on a team item @-mentioned teammates: each person mentioned gets one email per
    // comment. A mention only ever reaches the item's own team, and only from one of its joined members; anyone else a
    // comment names is skipped. One team read, one recipients read and one claim batch, whatever the number of
    // comments and mentions.
    async notifyMentions(env, input) {
      const { item, authorId } = input;
      if (!deps.enabled(env) || !item.teamId || !deps.isAccount(authorId)) return;
      const mentioning = input.comments.filter((c) => (c.mentions?.length ?? 0) > 0);
      if (mentioning.length === 0) return;
      const people = await deps.teamPeople(env, item.teamId);
      if (!people?.some((p) => p.userId === authorId && p.status === 'joined')) return;
      const sends = mentioning.map((c) => ({
        comment: c,
        to: teamTargets(people, c.mentions!.slice(0, input.mentionsMax), authorId),
      }));
      const everyone = new Map(sends.flatMap((s) => s.to).map((p) => [p.id, p]));
      if (everyone.size === 0) return;
      const [addresses, name] = await Promise.all([
        teamAddresses(env, [...everyone.values()], 'notifyMentions'),
        deps.nameOf(env, authorId),
      ]);
      const authorName = name ?? input.authorFallbackName ?? null;
      const pending: { to: string; comment: NotifierComment; parts: (string | null)[] }[] = [];
      for (const { comment, to: recipients } of sends) {
        for (const person of recipients) {
          const to = addresses.get(person.id);
          if (!to) continue;
          pending.push({
            to,
            comment,
            parts: [
              'mention',
              item.id,
              input.partId ?? null,
              person.userId ?? `mail:${to}`,
              `comment:${comment.id}`,
            ],
          });
        }
      }
      if (pending.length === 0) return;
      const allowed = await claimTeamNotices(
        env,
        authorId,
        pending.map((p) => p.parts),
      );
      await Promise.all(
        pending
          .filter((_, i) => allowed[i])
          .map(({ to, comment }) =>
            deps.send(env, {
              ...deps.emails.mentioned(env, authorName, item, comment.text, input.partId ?? null),
              to,
            }),
          ),
      );
    },

    // A comment @-mentioned these people, already checked by the caller (the item is the team's, the author one of
    // its joined people, each recipient one of its people other than the author): each gets one email for it.
    async notifyMentioned(env, input) {
      if (!deps.enabled(env) || input.recipients.length === 0) return [];
      const addresses = await teamAddresses(env, input.recipients, 'notifyMentions');
      const pending = input.recipients.flatMap((person) => {
        const to = addresses.get(person.id);
        return to
          ? [
              {
                id: person.id,
                to,
                parts: [
                  'mention',
                  input.item.id,
                  null,
                  person.userId ?? `mail:${to}`,
                  input.commentText,
                ],
              },
            ]
          : [];
      });
      if (pending.length === 0) return [];
      const allowed = await claimTeamNotices(
        env,
        input.authorUserId,
        pending.map((p) => p.parts),
      );
      const email = deps.emails.mentioned(
        env,
        input.authorName,
        input.item,
        input.commentText,
        null,
      );
      const sent = pending.filter((_, i) => allowed[i]);
      await Promise.all(sent.map(({ to }) => deps.send(env, { ...email, to })));
      return sent.map(({ id }) => id);
    },

    // Someone asked these people to approve an item (the index's `approval_requested` notice). Each approver who has
    // an address and their Actions Assigned to Me emails on gets one; the index already checked each reaches the item
    // and limits an item's requests a day, so no claim is kept here.
    async notifyApprovalRequested(env, itemId, notice) {
      const template = deps.emails.approvalRequested;
      if (!deps.enabled(env) || !template) return;
      const ids = notice.approverIds.filter((id) => deps.isAccount(id));
      if (ids.length === 0) return;
      const addresses = await deps.recipients(env, ids, 'notifyActionAssigned');
      const email = template(env, {
        requesterName: notice.requesterName,
        item: { id: itemId, name: notice.itemTitle },
        note: notice.note,
        due: notice.due,
      });
      await Promise.all(
        ids.flatMap((id) => {
          const to = addresses.get(id);
          return to ? [deps.send(env, { ...email, to })] : [];
        }),
      );
    },

    // Someone asked these managers for access to an item (the index's `access_requested` notice). Each who has an
    // address and the app's join switch on gets one; the index already limits one person's ask about one item to a
    // week and an item's emails to ten a day, so no claim is kept here.
    async notifyAccessRequested(env, itemId, notice) {
      const template = deps.emails.accessRequested;
      if (!deps.enabled(env) || !template) return;
      const ids = notice.recipientIds.filter((id) => deps.isAccount(id));
      if (ids.length === 0) return;
      const addresses = await deps.recipients(env, ids, deps.settings.join);
      const email = template(env, {
        requestId: notice.requestId,
        requesterName: notice.requesterName,
        item: { id: itemId, name: notice.itemTitle },
        note: notice.note,
      });
      await Promise.all(
        ids.flatMap((id) => {
          const to = addresses.get(id);
          return to ? [deps.send(env, { ...email, to })] : [];
        }),
      );
    },

    // A manager shared an item with the person who asked (the index's `access_granted` notice): they asked for it, so
    // their verified address gets it whatever their switches. The index sends one notice per grant.
    async notifyAccessGranted(env, itemId, notice) {
      const template = deps.emails.accessGranted;
      if (!deps.enabled(env) || !template || !deps.addresses) return;
      if (!deps.isAccount(notice.requesterId)) return;
      const to = (await deps.addresses(env, [notice.requesterId])).get(notice.requesterId);
      if (!to) return;
      const email = template(env, {
        granterName: notice.granterName,
        item: { id: itemId, name: notice.itemTitle },
        level: notice.level,
      });
      await deps.send(env, { ...email, to });
    },

    // A notice only this app sends (liveknowledge's reviews), behind a switch of its own: every account named gets
    // its email at its verified address unless it turned the switch off. One recipients read whatever the count. No
    // claim is kept here: how often it goes is the app's rule, held where its item lives.
    async notifyAccounts(env, input) {
      if (!deps.enabled(env)) return [];
      const ids = [...input.emails.keys()].filter((id) => deps.isAccount(id));
      if (ids.length === 0) return [];
      const addresses = await deps.recipients(env, ids, input.setting);
      const sent = ids.filter((id) => addresses.has(id));
      await Promise.all(
        sent.map((id) => deps.send(env, { ...input.emails.get(id)!, to: addresses.get(id)! })),
      );
      return sent;
    },
  };
}
