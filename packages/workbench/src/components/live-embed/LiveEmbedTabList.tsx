'use client';

// Embed File's tab step (liveworkspace/docs/specs/004-index/live-embeds.md "Choosing a tab"): a row opened in place to
// its file's tabs, read as it opens with the person's own token. Whole file first, then each tab; one press embeds the
// file at that tab, as a row's press embeds it whole. Readers can switch tabs, under the list, says whether readers
// may move from the tab chosen. Painted from the Connect list's ink, as the rows above it are.
import { useEffect, useRef, type ReactNode } from 'react';
import type { LiveItem, LiveTab } from '@liveworkspace/element-model/live-item';
import { Button, SwitchRow, isComposingKey, lucideGlyph } from '@liveworkspace/ui';
import { lucideFile, lucideLayers, lucideRefreshCw } from '@liveworkspace/icons/lucide';
import { Spinner } from '../palette/template-picker-icons';
import { liveTabWords as words } from './live-embed-words';
import { useLiveItemTabs, type loadLiveItemTabs } from './live-embed-tabs';

const WholeGlyph = lucideGlyph(lucideLayers, 14);
const TabGlyph = lucideGlyph(lucideFile, 14);
const RetryGlyph = lucideGlyph(lucideRefreshCw, 13);

export function LiveEmbedTabList({
  id,
  item,
  name,
  tabWord,
  busy,
  fixed,
  onFixedChange,
  onChoose,
  onClose,
  load,
}: {
  id: string;
  item: LiveItem;
  // The file's name, for the list's label.
  name: string;
  // "tab", a knowledgebase's "page".
  tabWord: string;
  // A press is on its way (this row's or another's): every option waits.
  busy: boolean;
  fixed: boolean;
  onFixedChange: (fixed: boolean) => void;
  // null: the whole file.
  onChoose: (tab: LiveTab | null) => void;
  // Escape inside the list closes the row (not the dialog around it).
  onClose: () => void;
  load?: typeof loadLiveItemTabs;
}) {
  const tabs = useLiveItemTabs(item, true, load);
  const listed = tabs.state === 'ready' ? tabs.tabs : [];
  // Several tabs to choose between: one tab, or none read, leaves Whole file alone and no switch.
  const several = listed.length > 1;
  // Opened near the dialog's foot, the list (and the switch under it) would sit below the fold: brought into view as it
  // opens and again once its tabs are in, only as far as it needs (nearest), and at once under reduced motion.
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    ref.current?.scrollIntoView?.({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' });
  }, [tabs.state]);

  return (
    <div
      ref={ref}
      id={id}
      data-live-embed-tabs={tabs.state}
      onKeyDown={(e) => {
        if (e.key !== 'Escape' || isComposingKey(e)) return;
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }}
      className="mb-2 ml-[3.625rem] mr-2.5 mt-0.5 flex flex-col gap-0.5 rounded-xl border border-[var(--cp-border)] bg-[var(--cp-surface)] p-1.5"
    >
      <ul aria-label={words.choose(tabWord, name)} className="flex flex-col gap-0.5">
        <Option
          glyph={<WholeGlyph />}
          title={words.wholeFile}
          line={words.wholeFileLine}
          disabled={busy}
          onPress={() => onChoose(null)}
        />
        {several
          ? listed.map((tab) => (
              <Option
                key={tab.id}
                glyph={<TabGlyph />}
                title={tab.name.trim() || words.untitled(tabWord)}
                disabled={busy}
                onPress={() => onChoose(tab)}
              />
            ))
          : null}
      </ul>
      {tabs.state === 'loading' ? (
        <p
          role="status"
          className="flex items-center gap-2 px-2.5 py-1.5 text-[12px] text-[var(--cp-muted)]"
        >
          <Spinner />
          {words.loading(tabWord)}
        </p>
      ) : tabs.state === 'failed' ? (
        <div
          role="status"
          className="flex items-center justify-between gap-2 px-2.5 py-1.5 text-[12px] text-[var(--cp-muted)]"
        >
          <span>{words.failed(tabWord)}</span>
          <Button variant="secondary" size="sm" onClick={tabs.retry}>
            <RetryGlyph />
            {words.tryAgain}
          </Button>
        </div>
      ) : !several ? (
        <p role="status" className="px-2.5 py-1.5 text-[12px] text-[var(--cp-muted)]">
          {words.oneTab(tabWord)}
        </p>
      ) : (
        <SwitchRow
          checked={!fixed}
          onChange={(next) => onFixedChange(!next)}
          disabled={busy}
          className="mt-1 rounded-lg border-t border-[var(--cp-border)] px-2.5 pb-1 pt-2 text-[12px] font-medium text-[var(--cp-text)]"
        >
          {words.readersSwitch(tabWord)}
        </SwitchRow>
      )}
    </div>
  );
}

function Option({
  glyph,
  title,
  line,
  disabled,
  onPress,
}: {
  glyph: ReactNode;
  title: string;
  line?: string;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <li>
      <button
        type="button"
        aria-disabled={disabled || undefined}
        onClick={disabled ? undefined : onPress}
        className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left outline-none transition-colors duration-micro focus-visible:ring-2 focus-visible:ring-[var(--cp-accent)] motion-reduce:transition-none ${
          disabled ? 'cursor-default opacity-60' : 'cursor-pointer hover:bg-[var(--cp-hover)]'
        }`}
      >
        <span aria-hidden className="shrink-0 text-[var(--cp-muted)]">
          {glyph}
        </span>
        <span className="flex min-w-0 flex-1 items-baseline gap-2">
          <span className="truncate text-[13px] font-medium text-[var(--cp-text)]">{title}</span>
          {line ? (
            <span className="truncate text-[12px] text-[var(--cp-muted)]">{line}</span>
          ) : null}
        </span>
      </button>
    </li>
  );
}
