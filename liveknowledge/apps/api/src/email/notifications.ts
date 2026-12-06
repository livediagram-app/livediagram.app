// docs/specs/014-identity/profile-and-email-notifications.md: the opt-out transactional notifications layered on top
// of the docs/specs/014-identity/transactional-email.md email feature: a new comment, someone joining a shared
// document, an action assigned, a mention, and the two milestones (the tenth document and the first share link).
// Every app sends the last five the same way, so they are @liveworkspace/index-app's createNotifier with this app's
// templates and accounts; the new-comment email, throttled in the document's own storage, is this app's.
//
// Like every docs/specs/014-identity/transactional-email.md send these never throw — sendEmail swallows failures — so
// a notification problem can't break the request that triggered it.

import { accountsAllowance, createNotifier } from '@liveworkspace/index-app';
import { accountAddresses, type TeamPerson } from '@liveworkspace/auth-client';
import type {
  AccessGrantedNotice,
  AccessRequestedNotice,
  ApprovalNotice,
} from '@liveworkspace/index-client';
import { MENTIONS_MAX, type Comment } from '@liveknowledge/document';
import { ownerEmail } from '../person/account-app';
import {
  claimOwnerMilestone,
  notifyRecipients,
  documentsMadeBy,
  teamPeople,
  type NotifySetting,
} from '../person/notify';
import { isAccountOwner } from '../person/owner';
import { accountCredentials } from '../auth/accounts';
import { getParticipant } from '../person/profiles';
import { getNotificationPrefs } from '../person/settings';
import { claimCommentNotify } from '../document-room/document-content';
import type { Env, DocumentEnv } from '../types';
import { indexGrants } from '../person/push';
import { emailEnabled, sendEmail } from './client';
import {
  accessGrantedEmail,
  accessRequestedEmail,
  actionAssignedEmail,
  approvalRequestedEmail,
  commentNotificationEmail,
  firstShareEmail,
  mentionedEmail,
  milestoneEmail,
  documentJoinedEmail,
  type RenderedEmail,
} from './templates';

// At most one "new comment" email per document per this window (docs/specs/014-identity/transactional-email.md #1), so a
// burst of comments doesn't spam the owner.
const COMMENT_NOTIFY_THROTTLE_MS = 15 * 60 * 1000;

// Someone OTHER than the owner left a comment on a document the owner owns
// (docs/specs/014-identity/transactional-email.md #1). Immediate, opt-out (notifyComments). Best-effort; never blocks
// the comment write. The comment text is deliberately NOT included.
export async function notifyNewComment(
  env: DocumentEnv,
  liveDoc: { id: string; ownerId: string; name: string; teamId: string | null },
  commenterName: string | null,
  ai = false,
): Promise<void> {
  if (!emailEnabled(env)) return;
  // Only while the owner may still read it: a team item's maker who left its team hears nothing.
  if (!(await notifier.mayRead(env, liveDoc, liveDoc.ownerId))) return;
  const to = await ownerEmail(env, liveDoc.ownerId);
  if (!to) return;
  const prefs = await getNotificationPrefs(env, liveDoc.ownerId);
  if (!prefs.notifyComments) return;
  // Throttle so a burst of comments is one email, not one per comment.
  const now = Date.now();
  if (!(await claimCommentNotify(env, liveDoc.id, now, now - COMMENT_NOTIFY_THROTTLE_MS))) return;
  await sendEmail(env, {
    to,
    ...commentNotificationEmail(env, liveDoc.name, liveDoc.id, commenterName, ai),
  });
}

// ---------- Milestones, joins, actions and mentions: the kit's, with this app's wording -----------------------------

const notifier = createNotifier<Env, RenderedEmail>({
  enabled: emailEnabled,
  send: sendEmail,
  isAccount: isAccountOwner,
  recipients: (env, ids, setting) => notifyRecipients(env, ids, setting as NotifySetting),
  itemsMadeBy: documentsMadeBy,
  claimMilestone: claimOwnerMilestone,
  claims: (env) => (env as DocumentEnv).DOCUMENT_DB,
  allowance: (env) => accountsAllowance(accountCredentials(env)),
  nameOf: async (env, id) => (await getParticipant(env, id))?.name ?? null,
  teamPeople,
  indexGrants,
  addresses: (env, ids) => accountAddresses(accountCredentials(env), ids),
  settings: { join: 'notifyDocumentJoin' },
  emails: {
    milestone: milestoneEmail,
    firstShare: firstShareEmail,
    joined: documentJoinedEmail,
    actionAssigned: actionAssignedEmail,
    accessRequested: accessRequestedEmail,
    accessGranted: accessGrantedEmail,
    approvalRequested: approvalRequestedEmail,
    mentioned: (env, authorName, document, text) =>
      mentionedEmail(env, authorName, document.name, document.id, text),
  },
});

// The Knowledgebase Reviews notices (docs/specs/030-knowledgebase/verification.md "Reminders"; liveworkspace
// accounts.md "An app's own notices"): each account its own email, at its verified address, unless it turned
// Knowledgebase Reviews off. Answers the ids emailed.
export const notifyKnowledgeReviews = (
  env: Env,
  emails: ReadonlyMap<string, RenderedEmail>,
): Promise<string[]> => notifier.notifyAccounts(env, { setting: 'notifyKnowledgeReviews', emails });

// The Daily Digest of Watched Pages (docs/specs/030-knowledgebase/watching.md "The daily digest email"): each account
// its own email, at its verified address, only when it turned the digest on (a switch off by default: `optIn`).
// Answers the ids emailed.
export async function notifyWatchDigests(
  env: Env,
  emails: ReadonlyMap<string, RenderedEmail>,
): Promise<string[]> {
  if (!emailEnabled(env)) return [];
  const ids = [...emails.keys()].filter(isAccountOwner);
  if (ids.length === 0) return [];
  const addresses = await notifyRecipients(env, ids, 'notifyWatchDigest', { optIn: true });
  const sent = ids.filter((id) => addresses.has(id));
  await Promise.all(
    sent.map((id) => sendEmail(env, { ...emails.get(id)!, to: addresses.get(id)! })),
  );
  return sent;
}

// The owner just made a document: the tenth celebrates, once (docs/specs/014-identity/transactional-email.md #6).
export const notifyMilestone = (env: Env, ownerId: string): Promise<void> =>
  notifier.notifyMilestone(env, ownerId);

// Someone asked these people to approve a document (the index's `approval_requested` notice,
// routes/internal-items.ts). Opt-out with assigned actions (notifyActionAssigned).
export const notifyApprovalRequested = (
  env: Env,
  id: string,
  notice: ApprovalNotice,
): Promise<void> => notifier.notifyApprovalRequested(env, id, notice);

// Someone made a share link for the first time (the index's `shared` notice, routes/internal-items.ts).
export const notifyFirstShare = (env: Env, actorId: string): Promise<void> =>
  notifier.notifyFirstShare(env, actorId);

// Someone asked for access to a document these managers run (the index's `access_requested` notice,
// routes/internal-items.ts; liveworkspace request-access.md "The emails"). Opt-out with the join switch.
export const notifyAccessRequested = (
  env: Env,
  id: string,
  notice: AccessRequestedNotice,
): Promise<void> => notifier.notifyAccessRequested(env, id, notice);

// A manager shared a document with the person who asked (the index's `access_granted` notice): their email, which no
// switch holds back.
export const notifyAccessGranted = (
  env: Env,
  id: string,
  notice: AccessGrantedNotice,
): Promise<void> => notifier.notifyAccessGranted(env, id, notice);

// A signed-in person opened one of an owner's documents through a share link for the first time (the index's `joined`
// notice, run inside the document's Durable Object). Opt-out (notifyDocumentJoin).
export const notifyDocumentJoin = (
  env: DocumentEnv,
  document: { id: string; ownerId: string; name: string; teamId: string | null },
  joinerId: string,
): Promise<void> => notifier.notifyJoin(env, document, joinerId);

// A teammate assigned the recipient an action on a document (routes/notify-action-route.ts, after it checked both
// people and the document). Opt-out (notifyActionAssigned).
export function notifyActionAssigned(
  env: DocumentEnv,
  input: {
    assignee: TeamPerson;
    assignerUserId: string;
    assignerName: string | null;
    document: { id: string; name: string };
    assigneeCanOpen: boolean;
    actionName: string;
    description: string | null;
    // Its due day ('2026-12-03'), which the email names; null or absent for none.
    due?: string | null;
  },
): Promise<void> {
  const { document, ...rest } = input;
  return notifier.notifyActionAssigned(env, { ...rest, item: document });
}

// The author's new comments on a team document @-mentioned teammates (docs/specs/012-collaboration/comment-mentions.md
// "The email"): each person mentioned gets one email per comment. Opt-out (notifyMentions).
export function notifyMentions(
  env: DocumentEnv,
  input: {
    document: { id: string; name: string; teamId: string | null };
    authorId: string;
    // Who signs the email when the author has no profile name (their verified address).
    authorFallbackName?: string | null;
    comments: readonly Comment[];
  },
): Promise<void> {
  const { document, ...rest } = input;
  return notifier.notifyMentions(env, { ...rest, item: document, mentionsMax: MENTIONS_MAX });
}
