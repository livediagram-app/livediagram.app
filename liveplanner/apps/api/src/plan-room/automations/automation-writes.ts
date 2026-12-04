// A planned run applied (docs/specs/026-plan/automations.md "Actions", "On cards"; blueprint automations.md
// "Files", "The run"). The triggering card's changes land as ONE write through the item store's rev-guarded update,
// with the checks a card write passes (a column its type leaves out, a required field emptied, a Calculated field
// set, the card's size), by Automation with the rule's name and history tag 'automation'. Then the card it makes (as
// a Repeat makes its copies), the threads it starts (by Automation, through the thread store) and its emails
// (account people alone, their opt-out honoured, in the background; typed-in addresses claimed against the day's
// limit first, automation-addresses.ts), its mentions and Resolve Threads. Each write is relayed to the room and carries
// the rule and chain, so the events it causes know where they came from.
import { cutText } from '@liveworkspace/model-core/text-cut';
import {
  ITEMS_MAX,
  ITEM_LABELS_MAX,
  ITEM_WRITE_RETRIES,
  AUTOMATION_ADDRESS_EMAILS_PER_DAY,
  AUTOMATION_COLOR,
  AUTOMATION_PERSON_ID,
  addressWords,
  applyMove,
  applyPatch,
  automationPerson,
  calculatedWritten,
  isTrashed,
  createRefusal,
  fieldsWithinBounds,
  itemLabels,
  itemPlacer,
  itemStatus,
  itemTitle,
  makeItem,
  newItemId,
  requiredClearedBy,
  statusExcluded,
  typeIn,
  withDefaultStatuses,
  type AutomationRule,
  type AutomationStepLine,
  type Item,
  type ItemPatch,
  type PlannedCard,
  type PlannedEmail,
  type PlannedMention,
} from '@liveplanner/items';
import {
  CARD_THREADS_MAX,
  THREAD_COMMENT_TEXT_MAX,
  mentionHandle,
  newThreadId,
  startThread,
  type Comment,
  type CommentMention,
} from '@liveplanner/project';
import { isAccountId } from '@liveworkspace/auth-client';
import {
  getItemStoreHead,
  fieldsGrowth,
  insertItems,
  passesPlanBudget,
  planFullFor,
  listItems,
  readItem,
  updateItemAtRev,
} from '../../db/items';
import { linksOfItem, threadCountOfItem } from '../../db/card-threads';
import { appendItemHistory } from '../../db/item-history';
import { notifyRecipients } from '../../person/notify';
import { emailEnabled, sendEmail } from '../../email/client';
import { automationEmail } from '../../email/templates';
import type { PlanEnv } from '../../types';
import { SYSTEM_ACTOR, insertThread, writeThread } from '../card-thread-store';
import type { AutomationPlan } from './automation-plan';
import type { HistorySource } from './automation-queue';
import type { Sql } from './automation-store';
import { claimAddresses, sendToAddresses, type AddressClaim } from './automation-addresses';

export interface WriteDeps {
  env: PlanEnv;
  planId: string;
  // Hands landed cards to the room.
  relay: (items: Item[], rev: number) => void;
  // Work that may outlive the run (a thread's relay, an email).
  defer: (p: Promise<unknown>) => void;
  // The plan's cards as they are now, from those the wake holds while the store's rev has not moved (the runner's
  // cardsNow); absent, read afresh.
  cards?: () => Promise<Item[]>;
  // The room's own SQLite, where an email to typed-in addresses is claimed (automation-addresses.ts); absent, none is
  // sent.
  sql?: () => Sql;
}

// `notes`: lines the Audit Trail adds after the planned ones (an address that unsubscribed); `skipped`: a step the
// day's limit on emails to typed-in addresses held back, which makes the run Skipped when nothing failed.
type WriteOutcome =
  { ok: true; notes?: AutomationStepLine[]; skipped?: string } | { ok: false; reason: string };

// Spec "Typed-in addresses": the Audit Trail's words when the day's limit, or a count that would not read, held an
// email back.
const ADDRESSES_SPENT = `the plan's ${AUTOMATION_ADDRESS_EMAILS_PER_DAY} emails a day to typed-in addresses are spent`;
export const ADDRESS_COUNT_UNREAD = "Not emailed: today's email count couldn't be read";

// The rule's write as a card write would be refused, in words.
function refusalOf(plan: AutomationPlan, next: Item, before: Item): string | null {
  const types = plan.types;
  if (statusExcluded(types, next, before, false)) return `The card's type leaves out that column`;
  const calculated = calculatedWritten(types, next, before);
  if (calculated) return `${calculated} is worked out, never set`;
  const cleared = requiredClearedBy(types, next, before, false);
  if (cleared) return `${cleared} is required`;
  return fieldsWithinBounds(next.fields) ? 'The card would be too big' : null;
}

// A rule's history tag: GitHub's when a GitHub trigger started the run (docs/specs/026-plan/github-pull-requests.md
// "GitHub triggers").
const historyTag = (source: HistorySource): 'automation' | 'automation_github' =>
  source.via === 'github' ? 'automation_github' : 'automation';

// A patch's labels, planned against `base` (the card as the run read it), rebased onto `now` (the card as read for
// the write): the labels it added and took off, applied to what is there now, so a label someone added or took off
// meanwhile (while the AI answered) stays as they left it. A card at its label cap gains no more. Any other patch, or
// a card whose labels did not change, is the patch as planned.
export function rebaseLabels(patch: ItemPatch, base: Item, now: Item): ItemPatch {
  const planned = patch.set?.['labels'];
  if (!Array.isArray(planned)) return patch;
  const was = itemLabels(base);
  const is = itemLabels(now);
  if (was.length === is.length && was.every((l, i) => l === is[i])) return patch;
  const wanted = planned.filter((l): l is string => typeof l === 'string');
  const kept = is.filter((l) => !was.includes(l) || wanted.includes(l));
  const added = wanted.filter((l) => !was.includes(l) && !kept.includes(l));
  const labels = [...kept, ...added.slice(0, Math.max(0, ITEM_LABELS_MAX - kept.length))];
  return { ...patch, set: { ...patch.set, labels } };
}

// The one write to the triggering card: the patch, as a move when it changes the column (so the card goes to the
// end of its new column, as a drop would put it, from the cards the wake holds: a branch moving 100 cards reads the
// plan's cards once, not 100 times). `card`: the card the patch was planned from, its labels rebased
// onto the card as it is when written (rebaseLabels).
// `tag`: the history line's, 'automation_ai' for an AI step's write.
export async function patchCard(
  deps: WriteDeps,
  plan: AutomationPlan,
  rule: AutomationRule,
  card: Item,
  planned: ItemPatch,
  source: HistorySource,
  tag: 'automation' | 'automation_ai' = 'automation',
): Promise<WriteOutcome> {
  const line = tag === 'automation' ? historyTag(source) : tag;
  // The stamp says GitHub when the history line does (automations.md "On cards").
  const by = automationPerson(rule.name, line === 'automation_github' ? 'github' : undefined);
  for (let attempt = 1; attempt <= ITEM_WRITE_RETRIES; attempt += 1) {
    const now = Date.now();
    const before = await readItem(deps.env, deps.planId, card.id);
    // A card moved to the Trash counts as gone, as one deleted does (readItem answers both).
    if (!before || isTrashed(before)) return { ok: false, reason: 'The card is gone' };
    const patch = rebaseLabels(planned, card, before);
    const status = patch.set?.['status'];
    const { status: _status, ...set } = patch.set ?? {};
    const next =
      typeof status === 'string' && status !== itemStatus(before)
        ? applyMove(
            before,
            {
              status,
              set,
              ...(patch.clear ? { clear: patch.clear } : {}),
              ...(patch.type ? { type: patch.type } : {}),
            },
            await (deps.cards?.() ?? listItems(deps.env, deps.planId)),
            { now, by },
          )
        : applyPatch(before, patch, { now, by });
    const refused = refusalOf(plan, next, before);
    if (refused) return { ok: false, reason: refused };
    if (await planFullFor(deps.env, deps.planId, fieldsGrowth([{ before, next }])))
      return { ok: false, reason: PLAN_FULL_REASON };
    const rev = await updateItemAtRev(deps.env, deps.planId, next, before.rev);
    if (rev === null) continue;
    deps.relay([next], rev);
    await appendItemHistory(deps.env, deps.planId, [{ before, after: next }], line, source);
    return { ok: true };
  }
  return { ok: false, reason: 'The card kept changing' };
}

// A write past the plan fields budget (docs/specs/026-plan/items.md "Limits"), as the run's log shows it.
const PLAN_FULL_REASON = "The plan's cards hold as much as they may";

// The card a Create Card makes, in its column or its type's Default State, by Automation.
async function createCard(
  deps: WriteDeps,
  plan: AutomationPlan,
  rule: AutomationRule,
  planned: PlannedCard,
  source: HistorySource,
): Promise<WriteOutcome> {
  const [create] = withDefaultStatuses(
    [
      {
        type: planned.type,
        fields: planned.fields,
        ...(planned.status ? { place: { status: planned.status } } : {}),
      },
    ],
    plan.types,
  );
  const missing = createRefusal(plan.types, create!);
  if (missing) {
    const type = typeIn(plan.types, planned.type);
    const label = type.custom?.find((f) => f.id === missing.field)?.label ?? missing.field;
    return { ok: false, reason: `${type.label} cards need ${label}` };
  }
  for (let attempt = 1; attempt <= ITEM_WRITE_RETRIES; attempt += 1) {
    const head = await getItemStoreHead(deps.env, deps.planId);
    if (head.count >= ITEMS_MAX)
      return { ok: false, reason: 'The plan holds as many cards as it may' };
    const items = await listItems(deps.env, deps.planId);
    const keys = new Set(items.map((i) => i.key));
    let key = head.nextKey;
    while (keys.has(key)) key += 1;
    const made = makeItem(create!, {
      id: newItemId(),
      key,
      now: Date.now(),
      by: automationPerson(rule.name, source.via),
      items: itemPlacer(items),
    });
    if (passesPlanBudget(head.bytes, fieldsGrowth([{ before: null, next: made }])))
      return { ok: false, reason: PLAN_FULL_REASON };
    try {
      const rev = await insertItems(deps.env, deps.planId, [made]);
      deps.relay([made], rev);
      await appendItemHistory(
        deps.env,
        deps.planId,
        [{ before: null, after: made }],
        historyTag(source),
        source,
      );
      return { ok: true };
    } catch (error) {
      // A key taken since the store was read: read it again.
      if (attempt >= ITEM_WRITE_RETRIES) throw error;
    }
  }
  return { ok: false, reason: 'The plan kept changing' };
}

// A new thread on the card, its comment by Automation with the rule's name (`ai`: an AI step's, marked Generated by
// AI). It starts no Comment Added rule.
export async function addComment(
  deps: WriteDeps,
  rule: AutomationRule,
  card: Item,
  text: string,
  mark: { ai?: true; mentions?: CommentMention[] } = {},
): Promise<WriteOutcome> {
  if ((await threadCountOfItem(deps.env, deps.planId, card.id)) >= CARD_THREADS_MAX)
    return { ok: false, reason: 'The card holds as many threads as it may' };
  const now = Date.now();
  const comment: Comment = {
    id: crypto.randomUUID(),
    text,
    createdAt: now,
    authorName: 'Automation',
    authorColor: AUTOMATION_COLOR,
    authorId: AUTOMATION_PERSON_ID,
    automation: { ruleId: rule.id, rule: rule.name },
    ...(mark.ai ? { ai: true as const } : {}),
    ...(mark.mentions?.length ? { mentions: mark.mentions } : {}),
  };
  const thread = startThread({
    id: newThreadId(),
    home: deps.planId,
    card: { projectId: deps.planId, itemId: card.id, key: card.key },
    comment,
    now,
  });
  await insertThread(deps.env, thread, deps.defer);
  return { ok: true };
}

// An email to a person of the plan with an account whom the plan's own notices reach (AutomationPlan.mayEmail),
// unless they turned these off. Never fails the run.
async function sendOne(
  deps: WriteDeps,
  plan: AutomationPlan,
  rule: AutomationRule,
  card: Item,
  email: PlannedEmail,
  url: string,
): Promise<void> {
  const accountId = email.to ? plan.accounts.get(email.to.id) : undefined;
  if (!accountId || !isAccountId(accountId) || !plan.mayEmail(accountId)) return;
  if (!emailEnabled(deps.env)) return;
  const to = (await notifyRecipients(deps.env, [accountId], 'notifyActionAssigned')).get(accountId);
  if (!to) return;
  await sendEmail(deps.env, {
    to,
    ...automationEmail(deps.env, {
      subject: email.subject || itemTitle(card),
      body: email.body,
      rule: rule.name,
      planName: plan.name,
      cardUrl: url,
    }),
  });
}

// Mention Someone: a thread "@handle message" naming the person (their Inbox reads it), at most a comment's 2,000
// characters, and an email unless they turned mention emails off. Nobody to mention: nothing is written.
async function mentionOne(
  deps: WriteDeps,
  plan: AutomationPlan,
  rule: AutomationRule,
  card: Item,
  mention: PlannedMention,
  url: string,
): Promise<WriteOutcome> {
  const to = mention.to;
  if (!to) return { ok: true };
  const handle = mentionHandle(to.name) || 'teammate';
  const accountId = plan.accounts.get(to.id);
  // The whole comment within a comment's limit: the message is cut, never the handle.
  const text = cutText(`@${handle} ${mention.text}`.trim(), THREAD_COMMENT_TEXT_MAX);
  const out = await addComment(deps, rule, card, text, {
    mentions: [{ userId: accountId ?? null, name: to.name, handle }],
  });
  if (!out.ok || !accountId || !isAccountId(accountId) || !plan.mayEmail(accountId)) return out;
  if (!emailEnabled(deps.env)) return out;
  deps.defer(
    (async () => {
      const email = (await notifyRecipients(deps.env, [accountId], 'notifyMentions')).get(
        accountId,
      );
      if (!email) return;
      await sendEmail(deps.env, {
        to: email,
        ...automationEmail(deps.env, {
          subject: `${rule.name} mentioned you on ${itemTitle(card)}`,
          body: mention.text,
          rule: rule.name,
          planName: plan.name,
          cardUrl: url,
        }),
      });
    })().catch((error: unknown) =>
      console.warn('[automations] mention.failed', { error: String(error) }),
    ),
  );
  return out;
}

// Resolve Threads: each open thread on the card, resolved by Automation. One already resolved, or gone, is passed.
async function resolveThreads(deps: WriteDeps, card: Item): Promise<WriteOutcome> {
  const links = await linksOfItem(deps.env, deps.planId, card.id);
  for (const link of links) {
    const out = await writeThread(
      deps.env,
      link.home,
      link.threadId,
      {
        kind: 'change',
        change: { kind: 'resolve', resolved: true, by: 'Automation', byId: AUTOMATION_PERSON_ID },
        actor: SYSTEM_ACTOR,
      },
      deps.planId,
      deps.defer,
    );
    if (!out.ok && out.error === 'thread_busy')
      return { ok: false, reason: 'A thread kept changing' };
  }
  return { ok: true };
}

// What a run (or one related card) writes.
type RunWrites = {
  patch: ItemPatch;
  comments: string[];
  created: PlannedCard[];
  emails: PlannedEmail[];
  mentions: PlannedMention[];
  resolve: boolean;
};

// The planned run's writes, in order: the card's one patch, the card it makes, its threads, then its emails. The
// first that is refused stops the rest; what landed before it stays.
export async function applyPlannedRun(
  deps: WriteDeps,
  plan: AutomationPlan,
  rule: AutomationRule,
  card: Item,
  planned: RunWrites,
  source: HistorySource,
  url: string,
): Promise<WriteOutcome> {
  if (planned.patch.set || planned.patch.clear || planned.patch.type) {
    const out = await patchCard(deps, plan, rule, card, planned.patch, source);
    if (!out.ok) return out;
  }
  for (const made of planned.created) {
    const out = await createCard(deps, plan, rule, made, source);
    if (!out.ok) return out;
  }
  for (const text of planned.comments) {
    const out = await addComment(deps, rule, card, text);
    if (!out.ok) return out;
  }
  for (const mention of planned.mentions) {
    const out = await mentionOne(deps, plan, rule, card, mention, url);
    if (!out.ok) return out;
  }
  if (planned.resolve) {
    const out = await resolveThreads(deps, card);
    if (!out.ok) return out;
  }
  const notes: AutomationStepLine[] = [];
  let skipped: string | undefined;
  for (const email of planned.emails) {
    if (email.addresses) {
      const held = emailAddresses(deps, plan, rule, card, email, email.addresses, url, notes);
      skipped ??= held;
      continue;
    }
    deps.defer(
      sendOne(deps, plan, rule, card, email, url).catch((error: unknown) =>
        console.warn('[automations] email.failed', { error: String(error) }),
      ),
    );
  }
  return {
    ok: true,
    ...(notes.length ? { notes } : {}),
    ...(skipped ? { skipped } : {}),
  };
}

// An email to typed-in addresses: claimed on the room's SQLite now (so the Audit Trail can say what went), sent in
// the background. Answers the reason when the day's limit, or a count that would not read, held any back; an
// address that unsubscribed is a note, and the others still get theirs. Email off: nothing claimed, nothing sent.
function emailAddresses(
  deps: WriteDeps,
  plan: AutomationPlan,
  rule: AutomationRule,
  card: Item,
  email: PlannedEmail,
  addresses: readonly string[],
  url: string,
  notes: AutomationStepLine[],
): string | undefined {
  if (!emailEnabled(deps.env)) return undefined;
  let claim: AddressClaim;
  try {
    if (!deps.sql) throw new Error('no room storage');
    claim = claimAddresses(deps.sql(), addresses, Date.now());
  } catch (error) {
    console.warn('[automations] email.count_failed', { error: String(error) });
    notes.push({ kind: 'action', ok: false, text: ADDRESS_COUNT_UNREAD });
    return ADDRESS_COUNT_UNREAD;
  }
  if (claim.unsubscribed.length)
    notes.push({
      kind: 'action',
      ok: true,
      text: `Not emailed: ${addressWords(claim.unsubscribed)} unsubscribed`,
    });
  if (claim.send.length)
    deps.defer(
      sendToAddresses(
        deps.env,
        deps.planId,
        {
          rule,
          card,
          planName: plan.name,
          subject: email.subject || itemTitle(card),
          body: email.body,
          cardUrl: url,
          ...(email.fromField ? { fromField: true } : {}),
        },
        claim.send,
      ).catch((error: unknown) =>
        console.warn('[automations] email.failed', { error: String(error) }),
      ),
    );
  if (!claim.capped) return undefined;
  const wanted = claim.send.length + claim.capped;
  const reason = claim.send.length
    ? `Emailed ${claim.send.length} of ${wanted} addresses: ${ADDRESSES_SPENT}`
    : `Not emailed: ${ADDRESSES_SPENT}`;
  notes.push({ kind: 'action', ok: false, text: reason });
  return reason;
}
