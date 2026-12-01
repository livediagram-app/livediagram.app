// Which Inbox rows notify, and what each says (inbox-notices.md "What notifies"): a mention, a comment on the
// reader's item or a reply in a thread they are in, an action or card handed to them, an access request on an item
// they manage, their own request granted, and a change to a page they watch. Never their own move: a thread whose
// latest comment is theirs (their assistant's ask aside, which asks them), work they assigned, a self-assignment. Every row comes from the reader's own Inbox read, which lists only items they
// reach, so a notice says nothing the Inbox row does not.

import {
  cardNumber,
  type App,
  type InboxResponse,
  type InboxThread,
} from '@liveworkspace/index-client';
import { mentionHandle } from '@liveworkspace/model-core/comment-mentions';
import { APP_ITEMS, PLATFORM_SITE, siteOfApp, siteUrlHere } from '@liveworkspace/sites';
import { appHasInbox } from '../inbox-apps';
import {
  actionKey,
  requestKey,
  threadKey,
  updateKey,
  updateReason,
  callKey,
  noticeKey,
} from '../explorer/inbox/sections';
import type { SeenStore } from './seen';

/** A row older than this never notifies: it waits in the Inbox and its count. */
export const NOTICE_MAX_AGE_MS = 24 * 60 * 60 * 1000;

export type NoticeKind =
  'mention' | 'comment' | 'assigned' | 'access' | 'share' | 'update' | 'call' | 'automation';

export type NoticeRow = {
  key: string;
  at: number;
  kind: NoticeKind;
  app: App;
  /** Who, as the row names them ("Someone" when it names no one). */
  who: string;
  /** What they did: "mentioned you", "assigned you a card". */
  verb: string;
  /** The comment's first line, for a thread. */
  quote: string | null;
  /** The item's name, and the card, or the tab and the element, where there are. */
  place: string;
  detail: string | null;
  href: string;
};

const SOMEONE = 'Someone';
const QUOTE_MAX = 120;

const firstLine = (text: string): string | null => {
  const line =
    text
      .split('\n')
      .find((l) => l.trim())
      ?.trim() ?? '';
  if (!line) return null;
  return line.length > QUOTE_MAX ? `${line.slice(0, QUOTE_MAX - 1).trimEnd()}…` : line;
};

// An `@handle` as a whole token, the rule the comment's own chips use (model-core's mentionSegments).
const MENTION = /(^|[^\w@])@([a-z0-9]+(?:-[a-z0-9]+)*)(?![\w-])/gi;

/** A quote's `@handles` as the names they stand for, where the row says whose they are (the reader, who mentioned
 *  them, who wrote it): "@ada-quinn" reads "@Ada Quinn", and so does the "-2" a second Ada Quinn's handle carries.
 *  A handle of anyone else stays as written. */
export function nameMentions(text: string, names: readonly (string | null | undefined)[]): string {
  const byHandle = new Map<string, string>();
  for (const name of names) {
    const handle = name ? mentionHandle(name) : '';
    if (handle && !byHandle.has(handle)) byHandle.set(handle, name!);
  }
  if (byHandle.size === 0) return text;
  return text.replace(MENTION, (whole, before: string, handle: string) => {
    const lower = handle.toLowerCase();
    const name = byHandle.get(lower) ?? byHandle.get(lower.replace(/-\d+$/, ''));
    return name ? `${before}@${name}` : whole;
  });
}

/** The Inbox at a row, on the row's app's own address (this app's on this address), so its Explorer lists it. */
export function inboxRowHref(rowApp: App, key: string, here: App): string {
  const origin = rowApp === here ? '' : siteUrlHere(siteOfApp(rowApp));
  return `${origin}/explorer/inbox?at=${encodeURIComponent(key)}`;
}

/** An access request's row in the Inbox: on its app's address, or liveworkspace.app's for an app with no Inbox
 *  (livehuddle), whose Explorer lists every app's. */
export function requestRowHref(rowApp: App, key: string, here: App): string {
  if (appHasInbox(rowApp)) return inboxRowHref(rowApp, key, here);
  return `${PLATFORM_SITE.url}/explorer/inbox?at=${encodeURIComponent(key)}`;
}

/** An item in its own app (this app's on this address). */
export function itemHref(rowApp: App, itemId: string, here: App): string {
  const origin = rowApp === here ? '' : siteUrlHere(siteOfApp(rowApp));
  return `${origin}${APP_ITEMS[rowApp].itemPath}${encodeURIComponent(itemId)}`;
}

// A card as a notice names it: "WI-100 Fix login", "#100 Fix login" from a push before prefixes, the title alone
// for a card of no number.
const cardLine = (card: NonNullable<InboxThread['card']>): string =>
  [cardNumber(card), card.title].filter(Boolean).join(' ');

function threadRow(
  t: InboxThread,
  viewerId: string,
  here: App,
  viewerName: string | null,
): NoticeRow | null {
  if (t.resolved || !t.latestAuthorId) return null;
  // The reader's own comment is never news, nor their assistant's remark with their token; but an assistant's ask is
  // for them whoever's token wrote it (inbox-reading.md "AI comments"), as the Inbox counts it.
  const ownAsk = t.latestAuthorId === viewerId && Boolean(t.latestAgent && t.asks);
  if (t.latestAuthorId === viewerId && !ownAsk) return null;
  let kind: NoticeKind;
  let verb: string;
  let who = t.latestAuthorName || SOMEONE;
  if (t.mentionsYou && !ownAsk) {
    kind = 'mention';
    verb = 'mentioned you';
    // Who mentioned the reader, unless that was the reader (a mention of themselves).
    if (t.mentionedBy?.name && t.mentionedBy.id !== viewerId) who = t.mentionedBy.name;
  } else if (t.asks) {
    // An assistant asks the people its thread reaches (inbox-reading.md "AI comments").
    kind = 'comment';
    verb = 'asked for your response';
  } else if (t.onYourItem && !t.youCommented) {
    kind = 'comment';
    verb = 'commented';
  } else if (t.youCommented) {
    kind = 'comment';
    verb = 'replied';
  } else {
    // Reached only through the reader's agent: theirs, so not news.
    return null;
  }
  // An assistant's comment is named by the assistant, never as the person whose token it wrote with.
  if (t.latestAgent && (!t.mentionsYou || ownAsk)) who = t.latestAgent;
  const key = threadKey(t);
  // Where in the item, as the Inbox row says it: the card, else the tab and the element, so rows on one canvas
  // differ. A part that only repeats the item's name ("Launch plan › Launch plan") is left out.
  const label = t.card
    ? cardLine(t.card)
    : [t.tabName, t.elementLabel].filter((part) => part && part !== t.itemTitle).join(' › ') ||
      null;
  return {
    key,
    at: t.latestAt,
    kind,
    app: t.app,
    who,
    verb,
    quote: firstLine(
      nameMentions(t.latestText, [viewerName, t.mentionedBy?.name, t.latestAuthorName]),
    ),
    place: t.itemTitle,
    detail: label,
    href: inboxRowHref(t.app, key, here),
  };
}

/** Every row of an Inbox read that would notify this reader, newest first. A card thread read through two plans is
 *  one row, the newer. `viewerName`, the reader's display name, names their own `@handle` in a quote. */
export function noticeRows(
  data: InboxResponse | null,
  viewerId: string,
  here: App,
  viewerName: string | null = null,
): NoticeRow[] {
  if (!data) return [];
  const out: NoticeRow[] = [];
  const cardThreads = new Map<string, number>();
  for (const t of data.threads) {
    const row = threadRow(t, viewerId, here, viewerName);
    if (!row) continue;
    if (t.card?.id) {
      const shared = `${t.app}:${t.elementId}`;
      const held = cardThreads.get(shared);
      if (held !== undefined) {
        if (out[held]!.at < row.at) out[held] = row;
        continue;
      }
      cardThreads.set(shared, out.length);
    }
    out.push(row);
  }
  for (const a of data.actions) {
    if (a.status !== 'open' || a.assigneeId !== viewerId || a.assignerId === viewerId) continue;
    const key = actionKey(a);
    out.push({
      key,
      at: a.updatedAt,
      kind: 'assigned',
      app: a.app,
      who: a.assignerName || SOMEONE,
      verb: a.card ? 'assigned you a card' : 'assigned you an action',
      quote: null,
      place: a.itemTitle,
      detail: a.card ? cardLine(a.card) : a.name || null,
      href: inboxRowHref(a.app, key, here),
    });
  }
  for (const r of data.accessRequests ?? []) {
    if (r.requesterId === viewerId) continue;
    const key = requestKey(r);
    out.push({
      key,
      at: r.askedAt,
      kind: 'access',
      app: r.app,
      who: r.requesterName || SOMEONE,
      verb: 'asked for access',
      quote: r.note ? firstLine(r.note) : null,
      place: r.itemTitle,
      detail: null,
      href: requestRowHref(r.app, key, here),
    });
  }
  for (const s of data.shares ?? []) {
    if (s.sharedById === viewerId) continue;
    out.push({
      key: `s:${s.id}`,
      at: s.sharedAt,
      kind: 'share',
      app: s.app,
      who: s.sharedByName || SOMEONE,
      verb: 'shared it with you',
      quote: null,
      place: s.itemTitle,
      detail: null,
      href: itemHref(s.app, s.itemId, here),
    });
  }
  // An update on a page the reader watches: once per row, so its time is when it opened (`firstAt`), never its
  // latest change: the hour of changes it folds tells the reader once. The app never lists anyone whose own change is
  // all it holds, so who is the newest other person, or nobody for a review that came due.
  for (const u of data.updates ?? []) {
    const key = updateKey(u);
    const by = u.actors.find((a) => a.id !== viewerId) ?? null;
    const lapsed = u.kinds.length === 1 && u.kinds[0] === 'review_due';
    out.push({
      key,
      at: u.firstAt,
      kind: 'update',
      app: u.app,
      who: lapsed ? 'A page you watch' : by?.name || SOMEONE,
      verb: lapsed ? 'is due for review' : 'changed a page you watch',
      quote: null,
      place: u.itemTitle,
      detail: [u.tabName, updateReason(u).label].filter(Boolean).join(' · '),
      href: inboxRowHref(u.app, key, here),
    });
  }
  // An invite to a call about an item (item-calls.md "Invites"): it opens the Inbox at the invite, whose Join goes in.
  for (const c of data.calls ?? []) {
    const key = callKey(c);
    out.push({
      key,
      at: c.at,
      kind: 'call',
      app: c.app,
      who: c.byName || SOMEONE,
      verb: 'invited you to a call',
      quote: null,
      place: c.itemTitle,
      detail: null,
      href: inboxRowHref(c.app, key, here),
    });
  }
  // A rule's Notify step (automations.md): the rule as who, the text's first line as the quote.
  for (const n of data.notices ?? []) {
    const key = noticeKey(n);
    out.push({
      key,
      at: n.at,
      kind: 'automation',
      app: n.app,
      who: n.rule || 'An automation',
      verb: 'sent you a notice',
      quote: firstLine(n.text),
      place: n.itemTitle,
      detail: null,
      href: inboxRowHref(n.app, key, here),
    });
  }
  return out.sort((a, b) => b.at - a.at);
}

/** The rows that are news here: after this browser first watched, within a day, and not seen at that time. */
export function freshRows(
  rows: readonly NoticeRow[],
  seen: Pick<SeenStore, 'since' | 'has'>,
  now: number,
): NoticeRow[] {
  const since = seen.since();
  return rows.filter((r) => r.at > since && now - r.at <= NOTICE_MAX_AGE_MS && !seen.has(r));
}

/** A row's first line: "Priya mentioned you". */
export const noticeHeadline = (row: Pick<NoticeRow, 'who' | 'verb'>) => `${row.who} ${row.verb}`;
