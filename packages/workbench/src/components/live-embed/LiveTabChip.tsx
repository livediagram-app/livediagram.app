'use client';

// A live embed's tab chip (liveworkspace/docs/specs/004-index/live-embeds.md "Choosing a tab"): the tab the frame shows,
// after the file's name in the name row. For an Editor of the host it is a menu that keeps a tab for every reader (or
// the whole file) and says whether readers may move; for anyone else who can open the file, a menu that moves only their
// own frame; on a Fixed embed, the tab's name alone. The menu is drawn at the page's own scale, outside the element, so
// neither the element's clipping nor the canvas's zoom reaches it; it closes on a scroll, a wheel or a resize, as the
// element under it may move.
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { LiveItem, LiveTab } from '@liveworkspace/element-model/live-item';
import {
  CheckIcon,
  MENU_PANEL,
  MenuTreeContext,
  Portal,
  Switch,
  lucideGlyph,
  useClickOutside,
  useMenu,
  useMenuButton,
} from '@liveworkspace/ui';
import {
  lucideChevronDown,
  lucideRefreshCw,
  lucideTriangleAlert,
} from '@liveworkspace/icons/lucide';
import { Spinner } from '../palette/template-picker-icons';
import { liveTabWords as words } from './live-embed-words';
import { useLiveItemTabs } from './live-embed-tabs';

const ChevronGlyph = lucideGlyph(lucideChevronDown, 10);
const AlertGlyph = lucideGlyph(lucideTriangleAlert, 10);
const RetryGlyph = lucideGlyph(lucideRefreshCw, 13);

const MENU_WIDTH = 248;
const MENU_GAP = 6;

// Clicks on the chip are the chip's, never the canvas's select-and-drag.
const keepFromCanvas = {
  onPointerDown: (e: { stopPropagation: () => void }) => e.stopPropagation(),
  onDoubleClick: (e: { stopPropagation: () => void }) => e.stopPropagation(),
};

export type LiveTabChipProps = {
  item: LiveItem;
  tabWord: string;
  // The tab the frame shows (once it has said), else the kept one's name.
  shown: LiveTab | null;
  // The tab kept on the embed, and whether readers stay on it.
  kept: LiveTab | null;
  fixed: boolean;
  // An Editor sees a kept tab the file no longer has.
  removed: boolean;
  // An Editor of the host: keeps a tab for everyone.
  onKeep?: ((tab: LiveTab | null, fixed: boolean) => void) | undefined;
  // Anyone else on an embed that is not Fixed: moves their own frame.
  onMove?: ((tab: LiveTab) => void) | undefined;
};

export function LiveTabChip({
  item,
  tabWord,
  shown,
  kept,
  fixed,
  removed,
  onKeep,
  onMove,
}: LiveTabChipProps) {
  const { open, close, toggle, initialFocus, trigger, onTriggerKeyDown, setTrigger } =
    useMenuButton();
  const interactive = !!onKeep || !!onMove;
  // A chip that stops being a menu (a reader's frame reloading) closes it, so it never opens again by itself.
  const [wasInteractive, setWasInteractive] = useState(interactive);
  if (wasInteractive !== interactive) {
    setWasInteractive(interactive);
    if (!interactive) close();
  }
  const name = shown?.name.trim() || kept?.name.trim() || '';
  const label = removed ? words.removed(tabWord) : name;
  if (!label && !interactive) return null;

  const look = removed
    ? 'bg-amber-100 text-amber-900 dark:bg-amber-400/20 dark:text-amber-100'
    : 'text-slate-600 dark:text-slate-300';

  // Between the file's name and the tab's.
  const slash = (
    <span aria-hidden className="shrink-0 text-[10px] text-slate-500">
      /
    </span>
  );

  if (!interactive)
    return (
      <>
        {slash}
        <span
          data-live-tab-chip="label"
          className={`min-w-0 shrink truncate rounded px-1 text-[10px] font-medium ${look}`}
        >
          {label}
        </span>
      </>
    );

  return (
    <>
      {slash}
      <button
        ref={setTrigger}
        type="button"
        data-live-tab-chip={removed ? 'removed' : 'menu'}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`${words.menu(tabWord)}: ${label || words.wholeFile}`}
        {...keepFromCanvas}
        onClick={(e) => {
          e.stopPropagation();
          toggle();
        }}
        onKeyDown={onTriggerKeyDown}
        className={`pointer-events-auto flex min-w-0 shrink cursor-pointer items-center gap-0.5 rounded px-1 text-[10px] font-medium outline-none transition-colors duration-micro hover:bg-slate-100 focus-visible:ring-2 focus-visible:ring-brand-500 motion-reduce:transition-none dark:hover:bg-slate-800 ${look} ${
          open ? 'bg-slate-100 dark:bg-slate-800' : ''
        }`}
      >
        {removed ? <AlertGlyph /> : null}
        <span className="truncate">{label || words.wholeFile}</span>
        <ChevronGlyph />
      </button>
      {open && trigger ? (
        <TabMenu
          item={item}
          tabWord={tabWord}
          shown={shown}
          kept={kept}
          fixed={fixed}
          trigger={trigger}
          initialFocus={initialFocus}
          onClose={close}
          onKeep={onKeep}
          onMove={onMove}
        />
      ) : null}
    </>
  );
}

function TabMenu({
  item,
  tabWord,
  shown,
  kept,
  fixed,
  trigger,
  initialFocus,
  onClose,
  onKeep,
  onMove,
}: Omit<LiveTabChipProps, 'removed'> & {
  trigger: HTMLElement;
  initialFocus: ReturnType<typeof useMenuButton>['initialFocus'];
  onClose: () => void;
}) {
  const label = words.menu(tabWord);
  const { attach, surfaceProps, tree } = useMenu({ onClose, trigger, initialFocus, label });
  const tabs = useLiveItemTabs(item, true);
  const root = useRef<HTMLDivElement | null>(null);
  useClickOutside(root, onClose, true);
  const place = useMenuPlace(trigger, root, onClose);
  const pick = (tab: LiveTab | null) => {
    onClose();
    if (onKeep) onKeep(tab, tab ? fixed : false);
    else if (tab && onMove) onMove(tab);
  };
  const checkedId = shown?.id ?? kept?.id ?? null;
  // The menu opens before its tabs arrive, so its first focus lands on what is there (Whole file); once they do, the
  // tab shown takes it, as a menu opens on its checked row.
  const ready = tabs.state === 'ready';
  useEffect(() => {
    const node = root.current;
    if (!ready || !node || !node.contains(document.activeElement)) return;
    node.querySelector<HTMLElement>('[role="menuitemradio"][aria-checked="true"]')?.focus();
  }, [ready]);

  return (
    <Portal>
      <MenuTreeContext.Provider value={tree}>
        <div
          ref={(node) => {
            root.current = node;
            attach(node);
          }}
          {...surfaceProps}
          data-live-tab-menu=""
          style={place}
          {...keepFromCanvas}
          className={`fixed z-(--z-popover) flex flex-col outline-none ${MENU_PANEL}`}
        >
          <p className="px-2 pb-1 pt-0.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {label}
          </p>
          {tabs.state === 'ready' ? (
            tabs.tabs.map((tab) => (
              <Row key={tab.id} checked={tab.id === checkedId} onPress={() => pick(tab)}>
                {tab.name.trim() || words.untitled(tabWord)}
              </Row>
            ))
          ) : tabs.state === 'failed' ? (
            <div role="status" className="flex items-center justify-between gap-2 px-2 py-1.5">
              <span className="text-[12px] text-slate-600 dark:text-slate-300">
                {words.failed(tabWord)}
              </span>
              <button
                type="button"
                onClick={tabs.retry}
                className="flex cursor-pointer items-center gap-1 rounded-md px-1.5 py-1 text-[12px] font-semibold text-brand-700 hover:bg-slate-100 dark:text-brand-300 dark:hover:bg-slate-800"
              >
                <RetryGlyph />
                {words.tryAgain}
              </button>
            </div>
          ) : (
            <p
              role="status"
              className="flex items-center gap-2 px-2 py-1.5 text-[12px] text-slate-500 dark:text-slate-400"
            >
              <Spinner />
              {words.loading(tabWord)}
            </p>
          )}
          {onKeep ? (
            <>
              <div aria-hidden className="my-1 h-px bg-slate-200 dark:bg-slate-700" />
              <Row checked={!kept} onPress={() => pick(null)}>
                {words.wholeFile}
              </Row>
              <button
                type="button"
                role="menuitemcheckbox"
                aria-checked={!fixed}
                aria-disabled={kept ? undefined : true}
                tabIndex={-1}
                onClick={() => {
                  if (kept) onKeep(kept, !fixed);
                }}
                className={`group flex items-center justify-between gap-3 rounded-md px-2 py-1.5 text-left text-[13px] font-medium text-slate-700 outline-none transition-colors hover:bg-slate-100 focus:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800 dark:focus:bg-slate-800 ${
                  kept ? 'cursor-pointer' : 'cursor-not-allowed opacity-50'
                }`}
              >
                <span className="min-w-0 flex-1">{words.readersSwitch(tabWord)}</span>
                <Switch presentational checked={!fixed} />
              </button>
            </>
          ) : null}
        </div>
      </MenuTreeContext.Provider>
    </Portal>
  );
}

function Row({
  checked,
  onPress,
  children,
}: {
  checked: boolean;
  onPress: () => void;
  children: string;
}) {
  return (
    <button
      type="button"
      role="menuitemradio"
      aria-checked={checked}
      tabIndex={-1}
      onClick={onPress}
      className={`flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-left text-[13px] outline-none transition-colors hover:bg-slate-100 focus:bg-slate-100 dark:hover:bg-slate-800 dark:focus:bg-slate-800 ${
        checked
          ? 'font-semibold text-slate-900 dark:text-white'
          : 'font-medium text-slate-700 dark:text-slate-200'
      }`}
    >
      <span className="flex w-4 shrink-0 justify-center">
        {checked ? <CheckIcon aria-hidden className="text-brand-700 dark:text-brand-400" /> : null}
      </span>
      <span className="min-w-0 flex-1 truncate">{children}</span>
    </button>
  );
}

// Where the menu sits: under the chip, its left edge on the chip's, kept inside the window; above it when there is no
// room below. Measured once as it opens; anything that may move the chip closes the menu instead of chasing it.
function useMenuPlace(
  trigger: HTMLElement,
  menu: { current: HTMLElement | null },
  onClose: () => void,
): CSSProperties {
  // Measured once, as the menu first draws: the chip is on screen, as it was just pressed.
  const [place] = useState<CSSProperties>(() => {
    const r = trigger.getBoundingClientRect();
    const width = Math.min(MENU_WIDTH, window.innerWidth - 16);
    const left = Math.max(8, Math.min(r.left, window.innerWidth - width - 8));
    const below = window.innerHeight - r.bottom;
    return below >= 220 || below >= r.top
      ? { top: r.bottom + MENU_GAP, left, width }
      : { bottom: window.innerHeight - r.top + MENU_GAP, left, width };
  });
  useEffect(() => {
    // A scroll or wheel inside the menu is its own (a long list of tabs).
    const away = (e: Event) => {
      if (e.target instanceof Node && menu.current?.contains(e.target)) return;
      onClose();
    };
    window.addEventListener('resize', away);
    window.addEventListener('wheel', away, { passive: true });
    window.addEventListener('scroll', away, true);
    return () => {
      window.removeEventListener('resize', away);
      window.removeEventListener('wheel', away);
      window.removeEventListener('scroll', away, true);
    };
  }, [menu, onClose]);
  return place;
}
