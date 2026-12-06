'use client';

// The only chrome the read-only embed view renders (docs/specs/013-workspace/embeds.md "What renders" in every
// product): the bottom-left "Open in <app>" badge that links out to the full share view, plus a tab switcher next to
// it (only when the item has more than one tab). Bottom-left specifically because the ZoomControls dock keeps
// bottom-right in embeds. Pointer events stop here so clicks don't fall through to the canvas underneath. Every app
// draws this one; each binds its name and its share view's address (its components/chrome/EmbedChrome.tsx).
//
// The tab switcher is a compact hamburger button showing the current tab; tapping it opens a menu ABOVE listing the
// tabs. A fixed-width button (rather than a horizontal row of pills) keeps the chrome from stretching across the
// canvas and colliding with the zoom dock when an item has many tabs. The menu's height is the room above the
// switcher, so it never runs off the frame's top; its rows keep their height and it scrolls past that, opening on
// the current tab (Work Tracker 1600).

import { useCallback, useLayoutEffect, useRef, type ReactNode } from 'react';
import { Glyph, MenuIcon, useClickOutside, useMenu, useMenuButton } from '@liveworkspace/ui';
import { useLiveEmbedTabsFixed } from '../live-embed/useLiveEmbedTabsFixed';
import { centredScrollTop, embedMenuFit, nearestScrollTop } from './embed-tab-menu-fit';

// The external-link glyph, shared with each app's workbench chrome.
export function OpenExternalIcon() {
  return (
    <Glyph size={12} units={12}>
      <path d="M5 2H2.5A.5.5 0 0 0 2 2.5v7a.5.5 0 0 0 .5.5h7a.5.5 0 0 0 .5-.5V7" />
      <path d="M7 2h3v3M10 2 5.5 6.5" />
    </Glyph>
  );
}

function ChevronIcon() {
  return (
    <Glyph size={10} units={12}>
      <path d="M3 4.5 6 7.5l3-3" />
    </Glyph>
  );
}

export type EmbedChromeTab = { id: string; name: string };

export type EmbedChromeProps = {
  tabs: EmbedChromeTab[];
  activeId: string;
  onSelectTab: (id: string) => void;
  /** The app's name, in the badge: "Open in <appName>". */
  appName: string;
  /**
   * The full share view for the session's share code. Null without one (a live embed's frame: its workbench session
   * has none, and the host's own row holds Open, live-embeds.md "The frame"), so no badge is drawn, never a dead link.
   */
  openUrl: string | null;
  /** The menu's name for assistive tech: "Tabs", or "Pages" where the app calls its tabs pages. */
  menuLabel?: string;
};

const PILL =
  'rounded-full bg-white/90 px-2.5 py-1.5 text-[11px] font-medium text-slate-700 shadow-sm transition hover:bg-white hover:text-slate-900 dark:bg-slate-900/90 dark:text-slate-200 dark:hover:bg-slate-900 dark:hover:text-white';

export function EmbedChrome({
  tabs,
  activeId,
  onSelectTab,
  appName,
  openUrl,
  menuLabel = 'Tabs',
}: EmbedChromeProps) {
  // A live embed's Fixed tab (live-embeds.md "A fixed tab"): no switcher, so its readers stay on the host's tab.
  const tabsFixed = useLiveEmbedTabsFixed();
  // A menu button (docs/specs/004-interface-design/menus.md); Escape and the keys come from the hooks.
  const {
    open: menuOpen,
    close: closeMenu,
    toggle,
    trigger,
    setTrigger,
    onTriggerKeyDown,
  } = useMenuButton();
  const menuRef = useRef<HTMLDivElement>(null);
  useClickOutside(menuRef, closeMenu, menuOpen);

  const activeName = tabs.find((t) => t.id === activeId)?.name ?? 'Tab';

  return (
    <div
      className="pointer-events-none fixed bottom-3 left-3 z-[var(--z-chrome)] flex items-center gap-2"
      onPointerDown={(e) => e.stopPropagation()}
    >
      {openUrl ? (
        <a
          href={openUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={`pointer-events-auto flex shrink-0 items-center gap-1.5 ${PILL}`}
        >
          <OpenExternalIcon />
          <span className="text-optical-line">Open in {appName}</span>
        </a>
      ) : null}
      {tabs.length > 1 && !tabsFixed ? (
        <div ref={menuRef} className="pointer-events-auto relative min-w-0">
          <button
            ref={setTrigger}
            type="button"
            onClick={toggle}
            onKeyDown={onTriggerKeyDown}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            className={`flex max-w-[44vw] items-center gap-1.5 ${PILL}`}
          >
            <MenuIcon />
            <span className="text-optical-line min-w-0 truncate">{activeName}</span>
            <ChevronIcon />
          </button>
          {menuOpen ? (
            <EmbedTabMenu trigger={trigger} onClose={closeMenu} label={menuLabel}>
              {tabs.map((t) => {
                const active = t.id === activeId;
                return (
                  <button
                    key={t.id}
                    type="button"
                    role="menuitemradio"
                    aria-checked={active}
                    tabIndex={-1}
                    onClick={() => {
                      onSelectTab(t.id);
                      closeMenu();
                    }}
                    className={
                      'block w-full shrink-0 truncate px-3 py-1.5 text-left text-[11px] leading-4 font-medium transition outline-none ' +
                      (active
                        ? 'bg-brand-50 text-brand-700 focus-visible:bg-brand-100 dark:bg-brand-500/15 dark:text-brand-200 dark:focus-visible:bg-brand-500/25'
                        : 'text-slate-600 hover:bg-slate-100 focus-visible:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 dark:focus-visible:bg-slate-800')
                    }
                  >
                    {t.name}
                  </button>
                );
              })}
            </EmbedTabMenu>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

/** The menu above the switcher: as tall as the room above it, scrolling past that, opening on the current tab. */
export function EmbedTabMenu({
  trigger,
  onClose,
  label,
  children,
}: {
  trigger: HTMLElement | null;
  onClose: () => void;
  label: string;
  children: ReactNode;
}) {
  const { attach, surfaceProps } = useMenu({ onClose, trigger, label });
  const surface = useRef<HTMLDivElement | null>(null);
  const ref = useCallback(
    (el: HTMLDivElement | null) => {
      surface.current = el;
      attach(el);
    },
    [attach],
  );

  // Fit the frame before the first paint, and again when it resizes; then show the current tab.
  useLayoutEffect(() => {
    const menu = surface.current;
    if (!menu || !trigger) return;
    const fit = () => {
      const box = trigger.getBoundingClientRect();
      const { maxHeight, minWidth, maxWidth } = embedMenuFit(box.top, box.left, window.innerWidth);
      menu.style.maxHeight = `${maxHeight}px`;
      menu.style.minWidth = `${minWidth}px`;
      menu.style.maxWidth = `${maxWidth}px`;
    };
    fit();
    const current = menu.querySelector<HTMLElement>('[aria-checked="true"]');
    if (current && menu.scrollHeight > menu.clientHeight) {
      menu.scrollTop = centredScrollTop(
        { top: current.offsetTop, height: current.offsetHeight },
        { scrollTop: menu.scrollTop, height: menu.clientHeight, padding: 0 },
      );
    }
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, [trigger]);

  // The menu's keys move focus without scrolling (useMenu focuses with preventScroll, so the page around an
  // embed's frame never moves); this keeps the row they reach in view inside the menu instead.
  useLayoutEffect(() => {
    const menu = surface.current;
    if (!menu) return;
    const onFocusIn = (e: FocusEvent) => {
      const row = e.target;
      if (!(row instanceof HTMLElement) || row === menu) return;
      menu.scrollTop = nearestScrollTop(
        { top: row.offsetTop, height: row.offsetHeight },
        { scrollTop: menu.scrollTop, height: menu.clientHeight, padding: 4 },
      );
    };
    menu.addEventListener('focusin', onFocusIn);
    return () => menu.removeEventListener('focusin', onFocusIn);
  }, []);

  return (
    <div
      ref={ref}
      {...surfaceProps}
      data-embed-tab-menu=""
      className="absolute bottom-full left-0 mb-1 flex w-max max-h-[50vh] flex-col overflow-y-auto overscroll-contain rounded-lg border border-slate-200 bg-white py-1 shadow-lg outline-none dark:border-slate-700 dark:bg-slate-900"
    >
      {children}
    </div>
  );
}
