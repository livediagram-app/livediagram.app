'use client';

// A page's panel (docs/specs/007-editor/pages-mode.md "page panel"): opened from the cog
// above the page's top-right corner, in screen space so it reads at one size whatever the zoom.
// Its name, then its tabs: Page (size, orientation; absent where the page has neither), Background
// (every hover over a swatch previews on the page itself) and a logo page's Layouts; then the page's
// actions. It closes on an outside press, Escape, or the canvas panning or zooming under it (it
// would no longer sit by its cog).
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { isComposingKey } from '@liveworkspace/ui';
import {
  PAGE_NAME_MAX,
  pageHasOrientation,
  pageKindOf,
  pageSizeChoices,
  type LaidOutPage,
  type PageBackground,
} from '@livedesign/design';
import {
  ACTIVE_SEGMENT,
  SEGMENT_TRACK,
  ChevronLeftIcon,
  ChevronRightIcon,
  DuplicateIcon,
  SplitPagesIcon,
  Tooltip,
  TrashIcon,
  useClickOutside,
  useEscape,
  Portal,
  lucideGlyph,
} from '@livedesign/ui';
import { lucideLock, lucideLockOpen } from '@liveworkspace/icons/lucide';
import { SegmentSlider } from '@liveworkspace/workbench/components/primitives/SegmentSlider';
import { BottomSheet } from '@liveworkspace/workbench/components/primitives/BottomSheet';
import { useIsMobileViewport } from '@liveworkspace/workbench/hooks/ui/useIsMobileViewport';
import { VIEWPORT_EDGE_MARGIN as EDGE } from '@liveworkspace/workbench/lib/clamp-to-viewport';
import type { PageEdits } from '@/hooks/editor/usePagesMode';
import type { ThemeBackgroundPreset } from '@/lib/page-paint';
import type { PageLayoutId } from '@livedesign/templates';
import type { LayoutPreviewAsk } from '@liveworkspace/workbench/lib/layout-preview-settle';
import { LayoutsSection } from './page-layouts-section';
import { WireframeDeviceSettings } from './wireframe/WireframeDeviceSettings';
import { OrientationSection, SizeSection } from './page-panel-sections';
import { ApplyBackgroundToAll } from './page-background-apply-all';
import { BackgroundSection } from './page-background-section';
import { HelpArticleLink } from '@/components/primitives/HelpArticleLink';
import type { HelpArticleKey } from '@/lib/help-articles';
import { Callout } from '@liveworkspace/ui/callout';

const LockIcon = lucideGlyph(lucideLock, 16);
const UnlockIcon = lucideGlyph(lucideLockOpen, 16);

const WIDTH = 304;
const GAP = 6;
// The sheets' own ease (CanvasPages).
const PAGE_EASE_MS = 200;

type PagePreview = { pageId: string; patch: Partial<PageBackground> } | null;
export type PagePanelTab = 'page' | 'device' | 'background' | 'layouts';

const TAB_LABEL: Record<PagePanelTab, string> = {
  page: 'Page',
  device: 'Device',
  background: 'Background',
  layouts: 'Layouts',
};

// The page's tabs: Page while it has a size or orientation to choose (a logo page has neither),
// Background, then a logo page's Layouts (a wireframe page's Background and Layouts sit beside its
// cog).
export function pagePanelTabs(page: LaidOutPage): PagePanelTab[] {
  // A wireframe page's size is its device (docs/specs/007-editor/wireframe-pages.md); its
  // Background and Layouts sit beside its cog.
  if (page.kind === 'wireframe') return ['device'];
  const hasPage = pageSizeChoices(page).length > 1 || pageHasOrientation(page);
  // A logo page's Background and Layouts are here; a page whose kind is not chosen yet has its Page alone.
  const kind = pageKindOf(page);
  return [
    ...(hasPage ? (['page'] as const) : []),
    ...(kind === 'logo' ? (['background', 'layouts'] as const) : []),
  ];
}

export function PagePanel({
  page,
  count,
  getAnchor,
  initialTab,
  themeBackgrounds,
  edit,
  onPreview,
  onLayoutPreview,
  onClose,
  showMe,
}: {
  page: LaidOutPage;
  // The page's Show Me, which heads the panel beside Help on its kind's article (docs/specs/007-editor/show-me.md,
  // pages-tour.md "Where it appears").
  showMe?: { button: ReactNode; article: HelpArticleKey } | undefined;
  count: number;
  // The cog the panel hangs from, looked up when placed.
  getAnchor: () => HTMLElement | undefined;
  initialTab: PagePanelTab;
  themeBackgrounds: ThemeBackgroundPreset[];
  edit: PageEdits;
  onPreview: (preview: PagePreview) => void;
  // A layout shown on the page while its tile is hovered or focused, exactly as a press lands it
  // (page-layout-place.ts); null clears.
  onLayoutPreview: (layout: PageLayoutId | null, how?: LayoutPreviewAsk) => void;
  onClose: (restoreFocus: boolean) => void;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const mobile = useIsMobileViewport();
  const tabs = pagePanelTabs(page);
  // A tab a page of this kind lacks (Layouts on an article page) opens as its first.
  const [tab, setTab] = useState<PagePanelTab>(tabs.includes(initialTab) ? initialTab : tabs[0]!);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);

  // The anchor lookup is a fresh closure each render: read through a ref so placing stays stable.
  const anchorRef = useRef(getAnchor);
  useLayoutEffect(() => {
    anchorRef.current = getAnchor;
  });
  const place = useCallback(() => {
    const el = anchorRef.current();
    if (!el || !el.isConnected) return;
    const a = el.getBoundingClientRect();
    const h = panel.current?.offsetHeight ?? 0;
    // Beside the page (right of its cog, so the sheet stays in view for the previews) while
    // there is room; else right-aligned under the cog.
    const beside = a.right + GAP + WIDTH + EDGE <= window.innerWidth;
    const left = beside
      ? a.right + GAP
      : Math.max(EDGE, Math.min(a.right - WIDTH, window.innerWidth - WIDTH - EDGE));
    const want = beside ? a.top : a.bottom + GAP;
    // As high as the window needs to fit it (it then scrolls).
    const top = Math.max(EDGE, Math.min(want, window.innerHeight - h - EDGE));
    setPos((p) => (p && p.left === left && p.top === top ? p : { left, top }));
  }, []);
  useLayoutEffect(() => {
    place();
    window.addEventListener('resize', place);
    return () => window.removeEventListener('resize', place);
  }, [place]);
  // The page moved or changed size: follow its cog once the sheet has eased into place.
  const { x, y, width } = page.rect;
  useEffect(() => {
    const t = window.setTimeout(place, PAGE_EASE_MS + 20);
    return () => window.clearTimeout(t);
  }, [place, x, y, width]);

  // Focus moves into the panel as it opens, so a keyboard user lands in it, not at the far end of
  // the page it is portalled after.
  useEffect(() => {
    panel.current?.focus({ preventScroll: true });
  }, []);

  // A press in a colour popover (portalled out of the panel) is the panel's own.
  useClickOutside(
    panel,
    () => onClose(false),
    true,
    // The tour's card too: a tour step opened the panel, and pressing Next or Back is not leaving it.
    '[data-page-panel-trigger], [data-anchored-popover], [data-tour-popover]',
  );
  // Escape inside a colour popover closes the popover only.
  useEscape(
    () => {
      if (document.activeElement?.closest('[data-anchored-popover]')) return;
      onClose(true);
    },
    { capture: true, stopPropagation: true },
  );
  // A wheel over the canvas pans or zooms it away from the cog: the panel goes with the gesture.
  useEffect(() => {
    const onWheel = (e: WheelEvent) => {
      if (e.target instanceof Node && panel.current?.contains(e.target)) return;
      onClose(false);
    };
    window.addEventListener('wheel', onWheel, { capture: true, passive: true });
    return () => window.removeEventListener('wheel', onWheel, { capture: true });
  }, [onClose]);
  // The previews are the panel's: closing it puts the page back.
  useEffect(() => () => onPreview(null), [onPreview]);
  // Only on close: the callback is a fresh closure each render, so it is read through a ref.
  const clearLayoutPreview = useRef(onLayoutPreview);
  useEffect(() => {
    clearLayoutPreview.current = onLayoutPreview;
  });
  useEffect(() => () => clearLayoutPreview.current(null), []);

  const preview = (patch: Partial<PageBackground> | null) =>
    onPreview(patch ? { pageId: page.id, patch } : null);
  const placeLabel = `Page ${page.index + 1}`;
  const title = page.name ?? (count > 1 ? placeLabel : 'Page');
  // A locked page's panel says so, its name and sections unavailable (docs/specs/007-editor/
  // pages-mode.md "Locking a page"); moving and duplicating it still work.
  const locked = page.locked === true;
  const body = (
    <>
      {locked ? (
        <Callout tone="warning" role="status" className="mx-3 mt-2">
          {mobile
            ? 'This page is locked. Unlock it below to change it.'
            : 'This page is locked. Unlock it beside the cog to change it.'}
        </Callout>
      ) : null}
      {showMe ? (
        <div className="flex items-center justify-end gap-0.5 px-2 pt-1.5">
          {showMe.button}
          <HelpArticleLink article={showMe.article} variant="labelled" />
        </div>
      ) : null}
      <div inert={locked} className={locked ? 'opacity-50' : undefined}>
        <NameField
          key={page.id}
          name={page.name ?? ''}
          placeholder={count > 1 ? placeLabel : 'Untitled page'}
          onRename={(name) => edit.rename(page.id, name)}
        />
        {/* One tab needs no switch. */}
        {tabs.length > 1 ? (
          <PanelTabs
            tab={tab}
            tabs={tabs}
            onTab={(next) => {
              // Leaving Layouts takes its preview (a pending Replace's too) off the page.
              if (next !== 'layouts') onLayoutPreview(null);
              // Leaving Background takes a hovered swatch's preview off the page.
              if (next !== 'background') onPreview(null);
              setTab(next);
            }}
          />
        ) : null}
        {tab === 'device' ? (
          <div className="px-3 py-2">
            <WireframeDeviceSettings
              page={page}
              onDevice={(patch) => edit.setDevice(page.id, patch)}
            />
          </div>
        ) : tab === 'page' ? (
          <>
            <SizeSection page={page} onSize={(size) => edit.setSize(page.id, size)} />
            <OrientationSection
              page={page}
              onOrientation={(o) => edit.setOrientation(page.id, o)}
            />
          </>
        ) : tab === 'background' ? (
          <>
            <BackgroundSection
              page={page}
              themePresets={themeBackgrounds}
              onBackground={(patch) => {
                edit.setBackground(page.id, patch);
                onPreview(null);
              }}
              onPreview={preview}
            />
            <ApplyBackgroundToAll
              page={page}
              reach={edit.applyToAllReach(page.id)}
              onApply={() => {
                onPreview(null);
                edit.applyBackgroundToAll(page.id);
              }}
            />
          </>
        ) : tab === 'layouts' ? (
          <LayoutsSection
            page={page}
            // The press lands what the hover shows, so the preview is left for the apply to take over.
            onApply={(layout) => {
              void edit.applyLayout(page.id, layout);
              onClose(false);
            }}
            onPreview={onLayoutPreview}
          />
        ) : null}
      </div>
      <PageActions
        page={page}
        locked={locked}
        edit={edit}
        lockHere={mobile}
        onClose={() => onClose(false)}
      />
    </>
  );
  const label = `${title} settings`;
  // On a phone the panel is a bottom sheet (swipe down to close), the page above it.
  if (mobile) {
    return (
      <BottomSheet
        ref={panel}
        role="dialog"
        aria-label={label}
        data-page-panel
        tabIndex={-1}
        onClose={() => onClose(false)}
        zClassName="z-[var(--z-overlay)]"
        onPointerDown={(e) => e.stopPropagation()}
      >
        {body}
      </BottomSheet>
    );
  }
  return (
    <Portal>
      <div
        ref={panel}
        role="dialog"
        aria-label={label}
        data-page-panel
        tabIndex={-1}
        onPointerDown={(e) => e.stopPropagation()}
        className="fixed z-[var(--z-overlay)] flex outline-none animate-fade-in flex-col overflow-y-auto rounded-xl border border-slate-200 bg-white pb-1 shadow-xl shadow-slate-900/15 dark:border-slate-700 dark:bg-slate-900"
        style={{
          left: pos?.left ?? -9999,
          top: pos?.top ?? -9999,
          width: WIDTH,
          maxHeight: `calc(100vh - ${2 * EDGE}px)`,
        }}
      >
        {body}
      </div>
    </Portal>
  );
}

// The page's tabs (pagePanelTabs): the shared segmented control, its highlight sliding between them.
const GRID_COLS = ['grid-cols-1', 'grid-cols-2', 'grid-cols-3', 'grid-cols-4'];
function PanelTabs({
  tab,
  tabs,
  onTab,
}: {
  tab: PagePanelTab;
  tabs: PagePanelTab[];
  onTab: (t: PagePanelTab) => void;
}) {
  return (
    <div className="px-3 pt-2">
      <div
        role="group"
        aria-label="Page panel section"
        className={`relative grid ${GRID_COLS[tabs.length - 1]} rounded-lg p-0.5 ${SEGMENT_TRACK}`}
      >
        <SegmentSlider count={tabs.length} index={tabs.indexOf(tab)} className={ACTIVE_SEGMENT} />
        {tabs.map((id) => (
          <button
            key={id}
            type="button"
            aria-pressed={tab === id}
            onClick={() => onTab(id)}
            className={`relative z-10 rounded-md py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-brand-600 ${
              tab === id
                ? 'text-white'
                : 'text-slate-600 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            {TAB_LABEL[id]}
          </button>
        ))}
      </div>
    </div>
  );
}

// The page's name, renamed as you leave the field, press Enter or close the panel (an outside
// press closes it before the field would blur, so the close commits it too).
function NameField({
  name,
  placeholder,
  onRename,
}: {
  name: string;
  placeholder: string;
  onRename: (name: string) => void;
}) {
  const [draft, setDraft] = useState(name);
  // A rename from elsewhere (undo, a collaborator) replaces the field's text.
  const [shown, setShown] = useState(name);
  if (shown !== name) {
    setShown(name);
    setDraft(name);
  }
  const latest = useRef({ draft, name, onRename });
  useEffect(() => {
    latest.current = { draft, name, onRename };
  });
  const commit = () => {
    const { draft: d, name: n, onRename: rename } = latest.current;
    if (d.trim() !== n) rename(d);
  };
  useEffect(() => commit, []);
  return (
    <div className="border-b border-slate-100 px-3 pb-2.5 pt-3 dark:border-slate-800">
      <input
        type="text"
        value={draft}
        maxLength={PAGE_NAME_MAX}
        placeholder={placeholder}
        aria-label="Page name"
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          // An input method's Enter picks its word (design-principles.md): leaving then kept the raw reading.
          if (e.key === 'Enter' && !isComposingKey(e)) e.currentTarget.blur();
        }}
        className="w-full rounded-md border border-transparent bg-transparent px-2 py-1 text-sm font-semibold text-slate-900 outline-none transition placeholder:font-medium placeholder:text-slate-400 hover:border-slate-200 focus:border-brand-400 focus:bg-white focus:ring-2 focus:ring-brand-100 dark:text-slate-100 dark:hover:border-slate-700 dark:focus:bg-slate-900 dark:focus:ring-brand-500/30"
      />
    </div>
  );
}

function ActionButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick?: () => void;
  children: ReactNode;
}) {
  return (
    <Tooltip label={label}>
      <button
        type="button"
        aria-label={label}
        disabled={!onClick}
        onClick={onClick}
        className={`flex h-8 flex-1 items-center justify-center rounded-md transition focus-visible:outline-2 focus-visible:outline-brand-600 disabled:cursor-default disabled:opacity-35 disabled:hover:bg-transparent text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100`}
      >
        {children}
      </button>
    </Tooltip>
  );
}

// Duplicate, move left, move right, delete: one row of icon buttons, each disabled where it has
// nothing to do (the row's ends, the page limit, the last page).
function PageActions({
  page,
  locked,
  edit,
  lockHere = false,
  onClose,
}: {
  page: LaidOutPage;
  // The page is held by a lock: no split and no delete.
  locked: boolean;
  // A phone's bar has no padlock (pages-mode.md "Beside the cog"): Lock or Unlock sits here instead.
  lockHere?: boolean;
  edit: PageEdits;
  onClose: () => void;
}) {
  const { duplicatePage, removePage } = edit;
  const noun = 'page';
  return (
    // Under an empty body the name field's hairline already parts it, so it draws none of its own.
    <div className="mt-1 flex gap-1 border-t border-slate-100 px-2 pt-1.5 dark:border-slate-800 [:empty+&]:mt-0 [:empty+&]:border-t-0">
      {page.size === 'fit' && (
        <ActionButton
          label="Split Into Pages"
          onClick={!locked ? () => edit.splitPage(page.id) : undefined}
        >
          <SplitPagesIcon className="h-4 w-4" />
        </ActionButton>
      )}
      <ActionButton
        label={`Duplicate ${noun}`}
        onClick={
          duplicatePage && edit.canDuplicate(page.id) ? () => duplicatePage(page.id) : undefined
        }
      >
        <DuplicateIcon className="h-4 w-4" />
      </ActionButton>
      <ActionButton
        label={`Move ${noun} left`}
        onClick={edit.canMove(page.id, -1) ? () => edit.movePage(page.id, -1) : undefined}
      >
        <ChevronLeftIcon className="h-4 w-4" />
      </ActionButton>
      <ActionButton
        label={`Move ${noun} right`}
        onClick={edit.canMove(page.id, 1) ? () => edit.movePage(page.id, 1) : undefined}
      >
        <ChevronRightIcon className="h-4 w-4" />
      </ActionButton>
      {lockHere ? (
        <ActionButton
          label={page.locked ? 'Unlock page' : 'Lock page'}
          onClick={() => edit.setLocked(page.id, !page.locked)}
        >
          {page.locked ? <UnlockIcon /> : <LockIcon />}
        </ActionButton>
      ) : null}
      <ActionButton
        label={`Delete ${noun}`}
        onClick={
          removePage && !locked
            ? () => {
                onClose();
                removePage(page.id);
              }
            : undefined
        }
      >
        <TrashIcon className="h-4 w-4" />
      </ActionButton>
    </div>
  );
}
