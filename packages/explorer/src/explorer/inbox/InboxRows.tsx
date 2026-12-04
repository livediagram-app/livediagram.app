'use client';

// The Inbox's list rows (one-explorer-contracts.md "Inbox"; each product's 013-workspace/inbox.md "How a row reads"):
// an action, a card, an element's thread, a card's thread, a form's new responses, an access request and a suggested
// edit, each three lines:
//
//   who (semibold when it needs you)                                  when
//   what: the action, the card's number (WI-100, else #100) and title, the element a thread is on, the form's heading
//   why (a status icon and its words) · the logo of the app it opens (always) and the item · Offline
//
// A row is an option of the list's listbox: choosing it shows it in the reading pane (./InboxReader), and the pane
// opens it in its app. The page and the editor's panel draw the same row, `comfortable` or `compact`.
//
// Rows can number in the hundreds: each is memoised on its entry and whether it is chosen, holds no effect and asks
// for nothing, so moving the selection re-renders two rows. Its clock is the shared one (../../time), read by the
// time alone, so a tick re-renders the times and not the rows.

import { AiChip as SharedAiChip } from '@liveworkspace/ui/ai-comment-marks';
import { memo, type ReactNode } from 'react';
import { cardNumber, type CardColumn, type InboxThread } from '@liveworkspace/index-client';
import { actionDueWords } from '@liveworkspace/index-client/action-due';
import { PictureDisc, Tooltip } from '@liveworkspace/ui';
import { DAY_MONTH, MEDIUM_DATE_TIME } from '@liveworkspace/ui/date-format';
import { usePersonPicture } from '../../data/usePeople';
import { initials } from '../../library/person-name';
import { useClock, useNow } from '../../time';
import { avatarFill } from '../../ui/avatar-fill';
import {
  ActionIcon,
  AskIcon,
  AtSignIcon,
  ClockIcon,
  EyeIcon,
  VideoIcon,
  ZapIcon,
  FileTextIcon,
  FormIcon,
  KeyIcon,
  PencilIcon,
  ReplyIcon,
  SparkleIcon,
  UserIcon,
} from '../../ui/icons';
import { AppMark, CardStatusChip } from '../badges';
import { SIDEBAR_LABELS } from '../../views';
import { siteOf } from '../../words';
import { ThisBrowserPill } from '../ThisBrowser';
import { useExplorer } from '../context';
import { useExtras } from '../extras';
import {
  ACCESS_REASON,
  AUTOMATION_REASON,
  CALL_REASON,
  SUGGESTION_REASON,
  actionReason,
  formReason,
  threadNeedsYou,
  threadReason,
  updateReason,
  type InboxEntry,
  type InboxReason,
} from './sections';

/** The page's roomy row, or the editor panel's tighter one. */
export type InboxDensity = 'comfortable' | 'compact';

// `id`: the person, whose Google picture the Explorer's one people store brings with their name (one batched request
// for every row on screen, never one per avatar); `picture`: one the host already has.
type Person = { id?: string | null; name: string | null; color?: string; picture?: string | null };

/** What a row and the pane say about an entry: who is behind it, what it is, why it is here and where. Worked out
 *  from the entry alone, so it is cheap and the same in both places. */
export type EntryFacts = {
  person: Person | null;
  who: string;
  /** It asks something of the person: theirs to do, a mention, a thread on their item, new responses. */
  needsYou: boolean;
  /** The card's number as its plan shows it ("WI-100"; "#100" from a push before prefixes); null off a card. */
  cardNumber: string | null;
  title: string;
  reason: InboxReason | null;
  /** The item's title, then the tab and the element or board, outermost first. */
  item: string;
  where: string[];
  cardType: { type: string; label: string } | null;
  /** A Plan card's column now (its status chip); null off a card or when no column holds it. */
  column: CardColumn | null;
  /** An action's or card's due day ('2026-12-03'); absent off one, or when it has none. */
  due?: string | null;
  local: boolean;
  /** A thread's latest comment: who wrote it, the reader (`mine`) or someone else; null off a thread. */
  latest: { person: Person; mine: boolean } | null;
  /** An agent is behind it (a suggested edit, a thread an agent wrote in last): its lead is the agent's glyph, not a
   *  person's disc. */
  agent?: boolean;
  /** A thread whose latest comment an agent wrote (inbox-reading.md "AI comments"): the assistant's name, and whether
   *  it wrote for the reader (with their token) rather than for someone else. */
  ai?: { agent: string; forYou: boolean } | null;
};

const nameOf = (name: string | null | undefined) => name?.trim() || null;

export function entryFacts(e: InboxEntry, viewerId: string | null): EntryFacts {
  const local = 'local' in e.row && e.row.local === true;
  const item = e.row.itemTitle || 'Untitled';
  switch (e.kind) {
    case 'Action':
    case 'Card': {
      const r = e.row;
      const card = r.card;
      const other = e.forMe ? r.assignerId : r.assigneeId;
      const otherName = e.forMe ? nameOf(r.assignerName) : nameOf(r.assigneeName);
      const self = Boolean(viewerId && other === viewerId);
      return {
        person: { id: self ? null : other, name: self ? null : otherName },
        who: self ? 'You' : (otherName ?? 'A teammate'),
        needsYou: e.forMe,
        cardNumber: card ? cardNumber(card) : null,
        title: card ? card.title || 'Card' : r.name || 'Action',
        reason: actionReason(r, e.forMe),
        item,
        where: card
          ? card.board
            ? [card.board.tabName, card.board.title].filter(Boolean)
            : []
          : [r.tabName, r.elementLabel].filter(Boolean),
        cardType: card ? { type: card.type, label: card.typeLabel || 'Card' } : null,
        column: card?.column ?? null,
        due: (card ? card.due : r.due) ?? null,
        local,
        latest: null,
      };
    }
    case 'Thread':
    case 'CardThread': {
      const r = e.row;
      const card = r.card;
      const mine = Boolean(viewerId && r.latestAuthorId === viewerId);
      const author = nameOf(r.latestAuthorName);
      const reason = threadReason(r, viewerId);
      const latest: Person = {
        id: mine ? null : (r.latestAuthorId ?? null),
        name: mine ? null : author,
        color: r.latestAuthorColor || undefined,
      };
      // Who is behind it: on a mention, whoever mentioned the reader, never the reader (a reply after the mention,
      // theirs or anyone's, changes nothing); otherwise whoever wrote last.
      const by = reason.kind === 'mention' ? mentioner(r, viewerId, mine, latest) : null;
      // An agent wrote last: the assistant is who, with an AI mark, never its person (inbox-reading.md "AI comments").
      const agentName = reason.kind === 'mention' ? null : nameOf(r.latestAgent);
      const ai = agentName ? { agent: agentName, forYou: mine } : null;
      return {
        person: ai ? null : reason.kind === 'mention' ? (by ?? { id: null, name: null }) : latest,
        who: ai
          ? ai.agent
          : reason.kind === 'mention'
            ? (by?.name ?? 'A teammate')
            : mine
              ? 'You'
              : (author ?? 'A teammate'),
        needsYou: threadNeedsYou(reason),
        // One of a card's threads (card.id set) is titled by the thread, and placed on its card; a row from before
        // threads was the card's one conversation, titled by the card.
        cardNumber: card && !card.id ? cardNumber(card) : null,
        title: card?.id
          ? r.elementLabel || 'Comment thread'
          : card
            ? card.title || 'Card'
            : r.elementLabel || 'Comment',
        reason,
        item,
        where: card
          ? [
              ...(card.board ? [card.board.tabName, card.board.title] : []),
              ...(card.id ? [[cardNumber(card), card.title].filter(Boolean).join(' ')] : []),
            ].filter(Boolean)
          : [r.tabName].filter(Boolean),
        cardType: card ? { type: card.type, label: card.typeLabel || 'Card' } : null,
        column: card?.column ?? null,
        local,
        latest: { person: latest, mine },
        ...(ai ? { agent: true, ai } : {}),
      };
    }
    case 'FormResponses': {
      const r = e.row;
      return {
        person: null,
        who: 'Form responses',
        needsYou: true,
        cardNumber: null,
        title: r.heading || 'Form',
        reason: formReason(r.unseen),
        item,
        where: [],
        cardType: null,
        column: null,
        local: false,
        latest: null,
      };
    }
    case 'AccessRequest': {
      // Request Access (request-access.md "In the Inbox"): who asks, as accounts named them then, else Someone.
      const r = e.row;
      const name = nameOf(r.requesterName);
      return {
        person: { id: r.requesterId, name },
        who: name ?? 'Someone',
        needsYou: true,
        cardNumber: null,
        title: 'Asked for access',
        reason: ACCESS_REASON,
        item,
        where: [],
        cardType: null,
        column: null,
        local: false,
        latest: null,
      };
    }
    case 'Update': {
      // A page the reader watches changed (liveknowledge's Watching): who is the newest person behind it who is not
      // the reader; a review that came due has nobody, Someone. It asks nothing, so it is never semibold.
      const r = e.row;
      const by = r.actors.find((a) => a.id !== viewerId) ?? null;
      const name = nameOf(by?.name);
      return {
        person: by ? { id: by.id, name } : null,
        who: name ?? 'Someone',
        needsYou: false,
        cardNumber: null,
        title: r.tabName || 'Untitled Page',
        reason: updateReason(r),
        item,
        where: [],
        cardType: null,
        column: null,
        local: false,
        latest: null,
      };
    }
    case 'AutomationNotice': {
      // A rule's Notify step (automations.md): the rule as who, the text's first line as what. It asks nothing.
      const r = e.row;
      return {
        person: null,
        who: nameOf(r.rule) ?? 'An automation',
        needsYou: false,
        cardNumber: null,
        title: nameOf(r.text.split('\n')[0]) ?? 'Notice',
        reason: AUTOMATION_REASON,
        item,
        where: [],
        cardType: null,
        column: null,
        local: false,
        latest: null,
      };
    }
    case 'CallInvite': {
      // An invite to a call about an item (item-calls.md "Invites"): who asked, the item as what. It asks nothing
      // that waits, so it is never semibold.
      const r = e.row;
      const name = nameOf(r.byName);
      return {
        person: null,
        who: name ?? 'Someone',
        needsYou: false,
        cardNumber: null,
        title: r.live ? 'Call in progress' : 'Call',
        reason: CALL_REASON,
        item,
        where: [],
        cardType: null,
        column: null,
        local: false,
        latest: null,
      };
    }
    case 'Suggestion': {
      // An agent's suggested edit on a page of the reader's: the agent as the app names them, the page as what.
      const r = e.row;
      const page = nameOf(r.tabName) ?? 'Page';
      return {
        person: null,
        who: nameOf(r.agent) ?? 'An agent',
        needsYou: true,
        cardNumber: null,
        title: page,
        reason: SUGGESTION_REASON,
        item,
        where: [page],
        cardType: null,
        column: null,
        local: false,
        latest: null,
        agent: true,
      };
    }
  }
}

/** Who mentioned the reader: as the app said (`mentionedBy`), else, for a row pushed before it said, the thread's
 *  latest author unless that is the reader; null when neither names someone else. */
function mentioner(
  r: Pick<InboxThread, 'mentionedBy'>,
  viewerId: string | null,
  latestMine: boolean,
  latest: Person,
): Person | null {
  const by = r.mentionedBy;
  if (by && !(viewerId && by.id === viewerId)) {
    const name = nameOf(by.name);
    return name ? { id: by.id, name, color: by.color || undefined } : null;
  }
  if (by || latestMine || !latest.name) return null;
  return latest;
}

export function reasonIcon(kind: InboxReason['kind'], size = 12): ReactNode {
  switch (kind) {
    case 'assigned':
      return <ActionIcon size={size} />;
    case 'waiting':
      return <ClockIcon size={size} />;
    case 'mention':
      return <AtSignIcon size={size} />;
    case 'yours':
      return <FileTextIcon size={size} />;
    case 'replied':
      return <ReplyIcon size={size} />;
    case 'agent':
      return <SparkleIcon size={size} />;
    case 'ask':
      return <AskIcon size={size} />;
    case 'responses':
      return <FormIcon size={size} />;
    case 'access':
      return <KeyIcon size={size} />;
    case 'update':
      return <EyeIcon size={size} />;
    case 'automation':
      return <ZapIcon size={size} />;
    case 'call':
      return <VideoIcon size={size} />;
    case 'suggestion':
      return <PencilIcon size={size} />;
  }
}

/** A reason icon's colour: a suggested edit's pencil is violet, the agent's colour; the rest are quiet. */
export const reasonTone = (kind: InboxReason['kind']): string =>
  kind === 'suggestion' || kind === 'ask'
    ? 'shrink-0 text-violet-600 dark:text-violet-400'
    : 'shrink-0 text-slate-500 dark:text-slate-400';

const ROW =
  'relative flex w-full cursor-pointer items-start text-left transition-colors duration-micro motion-reduce:transition-none';
const ROW_IDLE = 'hover:bg-slate-50 dark:hover:bg-slate-700/40';
const ROW_CHOSEN =
  'bg-brand-50/70 before:absolute before:inset-y-0 before:left-0 before:w-[3px] before:bg-brand-600 dark:bg-brand-500/10 dark:before:bg-brand-400';
// The listbox's active row when the list has keyboard focus: a ring, so the selection never rests on the tint alone.
const ROW_ACTIVE =
  'group-focus-visible/list:outline-2 group-focus-visible/list:-outline-offset-2 group-focus-visible/list:outline-brand-500';
const ROW_DENSITY: Record<InboxDensity, string> = {
  comfortable: 'min-h-[4.75rem] gap-3 py-3 pl-5 pr-4',
  compact: 'min-h-[4.5rem] gap-2.5 py-2.5 pl-4 pr-3',
};

/** One row of the Inbox's listbox. `onPick` chooses it (a click or a tap); the list moves the choice by keyboard. */
export const InboxRow = memo(function InboxRow({
  entry,
  id,
  selected,
  unread = false,
  density,
  viewerId,
  onPick,
}: {
  entry: InboxEntry;
  id: string;
  selected: boolean;
  /** Not read yet (inbox-reading.md "Read and unread"): a dot, and its who and what in bold. */
  unread?: boolean;
  density: InboxDensity;
  viewerId: string | null;
  onPick: (key: string) => void;
}) {
  const f = entryFacts(entry, viewerId);
  // The due date's words for the row's label, read off the clock as the row renders: no tick of its own.
  const clock = useClock(false);
  const compact = density === 'compact';
  const fullTitle = f.cardNumber == null ? f.title : `${f.cardNumber} ${f.title}`;
  const appName = siteOf(entry.row.app).name;
  const path = [f.item, ...f.where].join(' › ');
  // A thread's latest words, under its title on the page's roomy row.
  const snippet =
    !compact && (entry.kind === 'Thread' || entry.kind === 'CardThread')
      ? entry.row.latestText.replace(/\s+/g, ' ').trim()
      : '';
  // One sentence for a screen reader: unread, what, why, who, where.
  const label = [
    unread ? 'Unread' : null,
    fullTitle,
    f.column ? `Status: ${f.column.name}` : null,
    f.reason?.label,
    f.due ? actionDueWords(f.due, clock)?.text : null,
    f.ai ? `${f.who}, AI${f.ai.forYou ? ', for you' : ''}` : f.who,
    `In ${appName}, ${[f.item, ...f.where].join(', ')}${f.local ? `, ${SIDEBAR_LABELS.thisBrowser}` : ''}`,
  ]
    .filter(Boolean)
    .join('. ');
  return (
    // Off-screen rows skip layout and paint until scrolled near (content-visibility), at about their own height.
    <li
      id={id}
      role="option"
      aria-selected={selected}
      aria-label={label}
      data-inbox-row={entry.kind}
      data-inbox-key={entry.key}
      data-density={density}
      data-inbox-unread={unread ? '' : undefined}
      onClick={() => onPick(entry.key)}
      className={`${ROW} ${ROW_DENSITY[density]} ${selected ? `${ROW_CHOSEN} ${ROW_ACTIVE}` : ROW_IDLE} [contain-intrinsic-size:auto_4.75rem] [content-visibility:auto]`}
    >
      {unread ? (
        <span
          aria-hidden
          data-inbox-unread-dot=""
          className={`absolute top-[1.375rem] size-2 rounded-full bg-brand-600 dark:bg-brand-400 ${compact ? 'left-1.5' : 'left-2'}`}
        />
      ) : null}
      <Lead person={f.person} compact={compact} glyph={leadGlyph(entry)} agent={f.agent} />
      <span className="min-w-0 flex-1">
        <span className="flex min-w-0 items-baseline gap-2">
          <span className="flex min-w-0 flex-1 items-baseline gap-1.5">
            <span
              data-inbox-who=""
              className={`min-w-0 truncate text-[13px] leading-5 ${
                unread
                  ? 'font-semibold text-slate-900 dark:text-slate-50'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {f.who}
            </span>
            {f.ai ? <AiChip forYou={f.ai.forYou} /> : null}
          </span>
          <InboxTime at={entry.at} />
        </span>
        <span className="flex min-w-0 items-center gap-1.5">
          <Tooltip label={fullTitle}>
            <span
              data-inbox-title=""
              className={`block min-w-0 truncate text-[13px] leading-5 ${
                unread
                  ? 'font-semibold text-slate-900 dark:text-slate-50'
                  : 'font-medium text-slate-700 dark:text-slate-200'
              }`}
            >
              {f.cardNumber == null ? null : (
                <span className="mr-1 tabular-nums text-slate-500 dark:text-slate-400">
                  {f.cardNumber}
                </span>
              )}
              {f.title}
            </span>
          </Tooltip>
          <CardStatusChip column={f.column} />
        </span>
        {snippet ? (
          <span
            data-inbox-snippet=""
            className="block min-w-0 truncate text-xs leading-5 text-slate-500 dark:text-slate-400"
          >
            {snippet}
          </span>
        ) : null}
        <span className="mt-1 flex min-w-0 items-center gap-1.5 text-xs leading-5 text-slate-600 dark:text-slate-300">
          {f.reason ? <Status reason={f.reason} /> : null}
          {f.reason ? (
            <span aria-hidden className="shrink-0 text-slate-300 dark:text-slate-600">
              ·
            </span>
          ) : null}
          {f.due ? <DueTag due={f.due} /> : null}
          <Tooltip label={`${appName} › ${path}`}>
            <span className="flex min-w-0 items-center gap-1">
              <AppMark app={entry.row.app} size={13} />
              {/* The app's name, then the item (inbox-reading.md "A row says ... where"): which app, at a glance. */}
              <span data-inbox-app="" className="shrink-0 text-slate-600 dark:text-slate-300">
                {appName}
              </span>
              {/* The chevron truncates with the item, so a tight row (a due tag, a phone) never ends on a lone "›". */}
              <span className="min-w-0 truncate text-slate-500 dark:text-slate-400">
                <span aria-hidden className="text-slate-300 dark:text-slate-600">
                  ›
                </span>{' '}
                {f.item}
              </span>
            </span>
          </Tooltip>
          {f.local ? <ThisBrowserPill inLink /> : null}
        </span>
      </span>
    </li>
  );
});

/** An agent's mark beside its name: AI, and "for you" when it wrote with the reader's own token. */
/** The AI chip, the one every app's thread draws too (@liveworkspace/ui's AiCommentMarks). */
export function AiChip({ forYou }: { forYou: boolean }) {
  return <SharedAiChip forYou={forYou} data-inbox-ai="" />;
}

/** An action's or card's due day, as its editor says it ("Due today", "Due Thu 3 Dec"), in the reader's zone: red
 *  once past, and the word "Due" carries it, so it never rests on colour alone. Nothing until the clock is read. */
export function DueTag({ due }: { due: string }) {
  const now = useNow();
  const words = now ? actionDueWords(due, now) : null;
  if (!words) return null;
  const past = words.tone === 'past';
  return (
    <>
      <span
        data-inbox-due={words.tone}
        className={`shrink-0 font-medium ${
          past ? 'text-red-700 dark:text-red-300' : 'text-slate-600 dark:text-slate-300'
        }`}
      >
        {words.text}
      </span>
      <span aria-hidden className="shrink-0 text-slate-300 dark:text-slate-600">
        ·
      </span>
    </>
  );
}

/** Why the row is here: an icon and its words, so it never rests on colour alone. */
export function Status({ reason }: { reason: InboxReason }) {
  return (
    <span
      data-inbox-reason={reason.kind}
      className="inline-flex shrink-0 items-center gap-1 font-medium text-slate-700 dark:text-slate-200"
    >
      <span aria-hidden className={reasonTone(reason.kind)}>
        {reasonIcon(reason.kind)}
      </span>
      {reason.label}
    </span>
  );
}

// A full date for the time's tooltip, one formatter for every row, worded on first hover: formatting 300 dates up
// front is a few milliseconds no one reads.
const FULL_DATE = MEDIUM_DATE_TIME;
const fullDateOnHover = (at: number) => (e: { currentTarget: HTMLElement }) => {
  if (!e.currentTarget.title) e.currentTarget.title = FULL_DATE.format(at);
};

const SHORT_DATE = DAY_MONTH;

/** A row's age in a few characters: "now", "12m", "3h", "2d", then the date ("12 Oct"). */
export function shortAgo(at: number, now: number): string {
  const mins = Math.floor((now - at) / 60_000);
  if (mins < 1) return 'now';
  if (mins < 60) return `${mins}m`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  return days < 7 ? `${days}d` : SHORT_DATE.format(at);
}

/** When the row last changed, on the shared clock: "12m", "3h", "2d". */
function InboxTime({ at }: { at: number }) {
  const now = useNow();
  const valid = Number.isFinite(at) && at > 0;
  const text = now && valid ? shortAgo(at, now) : '';
  return (
    <time
      dateTime={valid ? new Date(at).toISOString() : undefined}
      onPointerEnter={valid ? fullDateOnHover(at) : undefined}
      data-relative-time=""
      className="shrink-0 tabular-nums text-[11px] text-slate-500 dark:text-slate-400"
    >
      {text}
    </time>
  );
}

type LeadGlyph = 'form' | 'watch' | 'call' | 'automation';

/** The glyph a row with nobody behind it shows. */
export const leadGlyph = (e: InboxEntry): LeadGlyph =>
  e.kind === 'Update'
    ? 'watch'
    : e.kind === 'CallInvite'
      ? 'call'
      : e.kind === 'AutomationNotice'
        ? 'automation'
        : 'form';

/** The person behind the row on a disc (their Google picture where they have one, over their colour darkened until
 *  white reads at AA; a quiet disc without one), or a form's glyph on a tile. Decorative: the row says who in words. */
export function Lead({
  person,
  compact,
  glyph = 'form',
  agent = false,
}: {
  person: Person | null;
  compact: boolean;
  /** The tile's glyph when nobody is behind the row: a form's, or an update's eye (a review that came due). */
  glyph?: LeadGlyph;
  /** An agent's row (a suggested edit): the agent's sparkle on a violet tile. */
  agent?: boolean;
}) {
  const { people } = useExtras();
  const known = usePersonPicture(people, person && !person.picture ? person.id : null);
  const size = compact ? 'size-8 text-[11px]' : 'size-9 text-xs';
  if (!person && agent) {
    return (
      <span
        aria-hidden
        className={`mt-0.5 inline-flex shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-600 ring-1 ring-inset ring-violet-200 dark:bg-violet-500/15 dark:text-violet-300 dark:ring-violet-500/30 ${size}`}
      >
        <SparkleIcon size={compact ? 16 : 18} />
      </span>
    );
  }
  if (!person) {
    const iconSize = compact ? 16 : 18;
    return (
      <span
        aria-hidden
        data-inbox-glyph={glyph}
        className={`mt-0.5 inline-flex shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600 ring-1 ring-inset ring-slate-200 dark:bg-slate-700/60 dark:text-slate-300 dark:ring-slate-600 ${size}`}
      >
        {glyph === 'watch' ? (
          <EyeIcon size={iconSize} />
        ) : glyph === 'call' ? (
          <VideoIcon size={iconSize} />
        ) : glyph === 'automation' ? (
          <ZapIcon size={iconSize} />
        ) : (
          <FormIcon size={iconSize} />
        )}
      </span>
    );
  }
  const fill = person.color ? avatarFill(person.color) : null;
  const letters = person.name ? initials(person.name) : null;
  return (
    <PictureDisc
      aria-hidden
      data-inbox-avatar=""
      pictureUrl={person.picture ?? known}
      name={person.name ?? ''}
      size={compact ? 32 : 36}
      className={`mt-0.5 font-semibold ${size} ${
        fill ? 'text-white' : 'bg-slate-200 text-slate-700 dark:bg-slate-600 dark:text-slate-100'
      }`}
      style={fill ? { backgroundColor: fill } : undefined}
    >
      {letters ?? <UserIcon size={compact ? 14 : 16} />}
    </PictureDisc>
  );
}

/** A Plan card's type glyph, as the host draws it. */
export function CardGlyph({ type }: { type: string }) {
  const { inboxHost } = useExplorer();
  return <>{inboxHost?.cardGlyph?.(type) ?? null}</>;
}

/** Rows of the same shape while the Inbox reads: an avatar and three lines. */
export function InboxSkeleton({
  count = 4,
  density = 'comfortable',
}: {
  count?: number;
  density?: InboxDensity;
}) {
  const compact = density === 'compact';
  const bar = 'animate-pulse rounded bg-slate-200 motion-reduce:animate-none dark:bg-slate-700';
  return (
    <div role="status" aria-busy="true" aria-label="Loading your Inbox" data-inbox-skeleton="">
      <ul className="divide-y divide-slate-100 dark:divide-slate-700/60">
        {Array.from({ length: count }, (_, i) => (
          <li key={i} className={`flex items-start ${ROW_DENSITY[density]}`}>
            <span className={`${bar} shrink-0 rounded-full ${compact ? 'size-8' : 'size-9'}`} />
            <span className="flex min-w-0 flex-1 flex-col gap-2 pt-0.5">
              <span className="flex items-center gap-2">
                <span className={`${bar} h-2.5 w-2/5`} />
                <span className={`${bar} ml-auto h-2.5 w-8`} />
              </span>
              <span className={`${bar} h-3.5 ${i % 2 ? 'w-3/5' : 'w-4/5'}`} />
              <span className={`${bar} h-2.5 w-1/2`} />
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
