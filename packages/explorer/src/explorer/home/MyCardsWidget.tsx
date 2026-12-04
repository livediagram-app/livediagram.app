'use client';

// My Cards on Home's dashboard (one-explorer.md "Widgets you add"): the open cards assigned to the person in every plan,
// soonest due first, from the Explorer's one Inbox read (nothing more asked). Each row: the card type's glyph on a tile
// tinted by its column, its title, then its number, its column, its due day (red once past, with "Due" in its words)
// and its plan. Narrow, five rows; wide, eight in two columns. A row opens the card on its board in liveplanner.
// Loaded on its own, only once added.

import { memo, useMemo, type ReactNode } from 'react';
import { APP_KINDS, cardNumber } from '@liveworkspace/index-client';
import { actionDueWords } from '@liveworkspace/index-client/action-due';
import { FOCUS_RING, MUTED, SKELETON } from '../../ui/classes';
import { useNow } from '../../time';
import { useExplorer } from '../context';
import { DashEmpty } from './DashEmpty';
import { DashPanel, PanelEmpty } from './DashPanel';
import { cardsCount, myCards, overdueCount, type MyCard } from './my-cards';
import type { Look } from './RecentWidget';
import { bodyHeight, rowsOf } from './rows';
import { Tooltip } from '@liveworkspace/ui';

export default function MyCardsWidget({
  look,
  editBar,
  steady = false,
  className = '',
}: {
  look: Look;
  editBar?: ReactNode;
  /** Beside Recent: keep the full list's height whatever is left (rows.ts). */
  steady?: boolean;
  className?: string;
}) {
  const { inbox, viewerId } = useExplorer();
  const now = useNow();
  const wide = look === 'wide';
  const cards = useMemo(() => myCards(inbox.data?.actions, viewerId), [inbox.data, viewerId]);
  const overdue = useMemo(() => (now ? overdueCount(cards, now) : 0), [cards, now]);
  const shown = cards.slice(0, rowsOf('cards', look));
  const loading = inbox.loading && !inbox.data;
  const more = cards.length - shown.length;
  return (
    <DashPanel
      id="my-cards"
      title="My Cards"
      count={cardsCount(cards.length, overdue)}
      busy={loading}
      editBar={editBar}
      minBody={steady ? bodyHeight('cards', look, more > 0 ? 32 : 0) : undefined}
      className={className}
    >
      {loading ? (
        <div aria-hidden className={`grid gap-1 ${wide ? 'grid-cols-2' : ''}`}>
          {Array.from({ length: wide ? 4 : 3 }, (_, i) => (
            <div key={i} className="flex min-h-14 items-center gap-3 p-2">
              <div className={`size-9 shrink-0 rounded-[10px] ${SKELETON}`} />
              <div className="flex flex-1 flex-col gap-1.5">
                <div className={`h-3.5 w-3/4 ${SKELETON}`} />
                <div className={`h-2.5 w-1/2 ${SKELETON}`} />
              </div>
            </div>
          ))}
        </div>
      ) : inbox.error && !inbox.data ? (
        <PanelEmpty>Couldn’t load your cards. Open the Inbox to try again.</PanelEmpty>
      ) : shown.length === 0 ? (
        <DashEmpty kind="cards" title="Nothing assigned to you">
          Cards assigned to you in any plan land here, soonest due first.
        </DashEmpty>
      ) : (
        <>
          <ul className={`grid gap-x-2 gap-y-0.5 ${wide ? 'grid-cols-2' : ''}`}>
            {shown.map((c) => (
              <li
                key={`${c.itemId}:${c.actionId}`}
                className="min-w-0"
                data-my-card={c.card.id ?? c.elementId}
              >
                <CardRow card={c} />
              </li>
            ))}
          </ul>
          {more > 0 ? (
            <p className={`mt-auto px-2 pb-1 pt-2 text-[12px] leading-4 ${MUTED}`}>
              {more === 1 ? '1 more card' : `${more} more cards`} in your Inbox
            </p>
          ) : null}
        </>
      )}
    </DashPanel>
  );
}

const CardRow = memo(function CardRow({ card: c }: { card: MyCard }) {
  const { itemHref, Link, inboxHost } = useExplorer();
  const now = useNow();
  const card = c.card;
  const href = itemHref(
    { id: c.itemId, app: c.app, kind: APP_KINDS[c.app], sharedVia: null },
    {
      tabId: card.board?.tabId ?? null,
      elementId: card.board?.elementId ?? null,
      cardId: card.id ?? c.elementId,
    },
  );
  const number = cardNumber(card);
  const due = now && card.due ? actionDueWords(card.due, now) : null;
  const column = card.column ?? null;
  const tint = column?.color ?? null;
  const plan = card.board?.tabName ? `${c.itemTitle} · ${card.board.tabName}` : c.itemTitle;
  const title = card.title || 'Untitled card';
  const glyph = inboxHost?.cardGlyph?.(card.type) ?? <DefaultCardGlyph />;
  const said = [
    title,
    number,
    column ? `in ${column.name}` : null,
    due?.text ?? null,
    `in ${plan || 'a plan'}`,
  ]
    .filter(Boolean)
    .join(', ');
  return (
    <Link
      href={href}
      aria-label={said}
      className={`group flex min-h-14 min-w-0 items-center gap-3 rounded-[14px] p-2 transition duration-micro hover:bg-slate-100 dark:hover:bg-slate-700/50 ${FOCUS_RING}`}
    >
      <span
        aria-hidden
        className="relative flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-slate-100 text-slate-600 ring-1 ring-inset ring-slate-200/80 [&_svg]:size-[18px] dark:bg-slate-700/60 dark:text-slate-200 dark:ring-slate-600/60"
        style={
          tint ? { backgroundColor: `color-mix(in oklab, ${tint} 16%, transparent)` } : undefined
        }
      >
        {glyph}
        {tint ? (
          <span
            className="absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full ring-2 ring-white dark:ring-slate-800"
            style={{ backgroundColor: tint }}
          />
        ) : null}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <Tooltip label={title}>
          <span className="block min-w-0 truncate text-sm font-semibold leading-5 text-[#17153a] dark:text-slate-100">
            {title}
          </span>
        </Tooltip>
        <span className={`flex min-w-0 items-center gap-1.5 text-xs leading-[18px] ${MUTED}`}>
          {number ? (
            <span className="shrink-0 rounded-md bg-slate-100 px-1.5 font-mono text-[11px] font-semibold tabular-nums text-slate-600 dark:bg-slate-700 dark:text-slate-300">
              {number}
            </span>
          ) : null}
          {due ? (
            <span
              data-card-due={due.tone}
              className={`shrink-0 font-medium ${
                due.tone === 'past'
                  ? 'text-red-700 dark:text-red-300'
                  : due.tone === 'soon'
                    ? 'text-amber-700 dark:text-amber-300'
                    : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {due.text}
            </span>
          ) : column ? (
            <span className="shrink-0 font-medium text-slate-600 dark:text-slate-300">
              {column.name}
            </span>
          ) : null}
          <span aria-hidden className="shrink-0 text-slate-300 dark:text-slate-600">
            ·
          </span>
          <span className="min-w-0 truncate">{plan}</span>
        </span>
      </span>
    </Link>
  );
});

/** A card, where the host draws no glyph for its type. */
function DefaultCardGlyph() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} aria-hidden>
      <rect x="4" y="4" width="16" height="16" rx="3" />
      <path d="m8.5 12 2.5 2.5 4.5-5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
