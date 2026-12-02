'use client';

// Home's dashboard (liveworkspace/docs/specs/004-index/one-explorer.md "Home's dashboard"): under the hero, Continue
// and Pinned side by side, then the four movable widgets (Recent, Inbox, Live Now, Most Used) in the person's main and
// side columns. Every part rides on Home's one items read (Recent's page with `used`, `newest` and `dash` beside it),
// and one pure pass (`homeDashboard`) decides what each part shows, each item once. The pane's own width sets the
// look: one column below 60rem, the main column 8 of 12 (9 of 12 from 120rem), the phone's compact Continue and small
// pin tiles below 40rem. Edit Layout arranges the widgets by buttons or by dragging; the moves slide into place. Add
// Widget adds My Cards, a Folder or Ask Knowledge ("Widgets you add"), each shown only once added.

import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Button } from '@liveworkspace/ui';
import {
  addedCounts,
  addedWidgetOf,
  folderWidgetId,
  knowledgeWidgetId,
  type HomeAddedKind,
  type HomeLayout,
  type HomeWidgetId,
} from '@liveworkspace/index-client';
import type { ShownItem } from '../../data/overlay';
import { useItemList } from '../../data/useItemList';
import { homeOpenedLoader } from '../../data/viewLists';
import { appHasInbox } from '../../inbox-apps';
import { SKELETON } from '../../ui/classes';
import { useExplorer } from '../context';
import { EmptyPane } from '../EmptyPane';
import { HomeFailed } from '../HomeSection';
import { useHomeNew } from '../HomeNew';
import { useThisBrowserItems } from '../ThisBrowser';
import type { AddOffer, AddStep } from './AddWidgetDialog';
import {
  activityOf,
  addWidget,
  crossWidget,
  HOME_BEFORE_MAX,
  homeDashboard,
  moveWidget,
  placeOf,
  removeWidget,
  replaceWidget,
  stepWidget,
} from './dashboard';
import { DashPanel } from './DashPanel';
import type { LiveInfo } from './HomeItem';
import { AddWidgetIcon, LayoutIcon, ResetIcon } from './home-icons';
import { layoutRect, useFlip, usePointerDrag, type DragPoint } from './motion';
import { usePins } from './pins';
import type { Look } from './RecentWidget';
import { rowsOf } from './rows';
import { useHomeDash } from './useHomeDash';
import { useHomeLayout } from './useHomeLayout';

// The panels and Edit Layout's bar stay out of the Explorer's first load (its budget,
// liveworkspace/docs/specs/010-site/blueprints/site.md "Performance and limits"): the dashboard itself (Home's read,
// the pass, the layout) is in it, and each panel is a chunk of its own, fetched as the dashboard mounts, beside Home's
// read, so it is in hand by the time there is anything for it to show. While one lands, its loading look stands in.
const loadContinue = () => import('./ContinuePanel');
const loadPinned = () => import('./PinnedPanel');
const loadRecent = () => import('./RecentWidget');
const loadInbox = () => import('./InboxWidget');
const loadLiveNow = () => import('./LiveNowWidget');
const loadMostUsed = () => import('./MostUsedWidget');
const loadEditBar = () => import('./WidgetEditBar');
const ContinuePanel = lazy(() => loadContinue().then((m) => ({ default: m.ContinuePanel })));
const PinnedPanel = lazy(() => loadPinned().then((m) => ({ default: m.PinnedPanel })));
const RecentWidget = lazy(() => loadRecent().then((m) => ({ default: m.RecentWidget })));
const InboxWidget = lazy(loadInbox);
const LiveNowWidget = lazy(() => loadLiveNow().then((m) => ({ default: m.LiveNowWidget })));
const MostUsedWidget = lazy(() => loadMostUsed().then((m) => ({ default: m.MostUsedWidget })));
const WidgetEditBar = lazy(() => loadEditBar().then((m) => ({ default: m.WidgetEditBar })));
// The widgets a person adds, and Add Widget, are fetched only when one is on Home or the dialog opens.
const MyCardsWidget = lazy(() => import('./MyCardsWidget'));
const FolderWidget = lazy(() => import('./FolderWidget'));
const AskKnowledgeWidget = lazy(() => import('./AskKnowledgeWidget'));
const AddWidgetDialog = lazy(() =>
  import('./AddWidgetDialog').then((m) => ({ default: m.AddWidgetDialog })),
);

// Pane widths, in px (rem × 16): one column below 60rem, a phone's look below 40rem, Before That from 72rem, the
// wider main column from 120rem.
const SINGLE_BELOW = 960;
const PHONE_BELOW = 640;
const BEFORE_FROM = 1152;
const VERY_WIDE_FROM = 1920;

// Home's read: recent items beyond the usual page, so every part fills after the ones above take theirs.
const HOME_READ_MORE = 16;

export const WIDGET_NAMES = {
  recent: 'Recent',
  inbox: 'Inbox',
  live: 'Live Now',
  used: 'Most Used',
  cards: 'My Cards',
  folder: 'Folder',
  knowledge: 'Ask Knowledge',
} as const;

/** A widget's name as its buttons and announcements say it: a folder's by its folder's name. */
export function widgetName(id: HomeWidgetId, folderName?: (id: string) => string | null): string {
  const added = addedWidgetOf(id);
  if (!added) return WIDGET_NAMES[id as keyof typeof WIDGET_NAMES] ?? id;
  if (added.kind === 'folder' && added.target)
    return folderName?.(added.target) ?? WIDGET_NAMES.folder;
  return WIDGET_NAMES[added.kind];
}

/** Whether this page can show a widget: the Inbox and My Cards where the Explorer reads the Inbox (My Cards signed in
 *  only), Ask Knowledge where it reaches liveknowledge's api. */
export function widgetShown(
  id: HomeWidgetId,
  can: { inbox: boolean; cards: boolean; knowledge: boolean },
): boolean {
  if (id === 'inbox') return can.inbox;
  const added = addedWidgetOf(id);
  if (!added) return true;
  return added.kind === 'folder' || can[added.kind];
}

const live = (i: ShownItem) => i.trashedAt === null;
const notHidden = (i: ShownItem) => live(i) && !i.hiddenFromRecent;
const HOME_PLACE = { folderId: null, teamId: null };

function usePaneWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    setWidth(el.getBoundingClientRect().width);
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(([entry]) => {
      const w = entry?.contentRect.width ?? 0;
      setWidth((had) => (Math.abs(had - w) < 1 ? had : w));
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return { ref, width };
}

export function HomeDashboard() {
  const { client, app, filter, overlay, epoch, onHome, viewerId, folders, inboxHost } =
    useExplorer();
  const { ref, width } = usePaneWidth<HTMLDivElement>();
  useEffect(() => {
    void loadContinue();
    void loadPinned();
    void loadRecent();
    void loadInbox();
    void loadLiveNow();
    void loadMostUsed();
    void loadEditBar();
  }, []);
  const single = width < SINGLE_BELOW;
  const phone = width < PHONE_BELOW;
  const beforeMax = width >= BEFORE_FROM ? HOME_BEFORE_MAX : 0;
  const showApp = filter === 'all';

  // Home's one read: Recent's page carries Most Used, New and the dashboard (`dash`) in the same request.
  const recentLoad = useMemo(
    () => homeOpenedLoader(client, app, filter, undefined, undefined, HOME_READ_MORE),
    [client, app, filter],
  );
  const recent = useItemList({
    key: `home-recent:${filter}`,
    load: recentLoad,
    overlay,
    belongs: notHidden,
    epoch,
  });
  const made = useHomeNew();
  const dash = useHomeDash();
  const layoutState = useHomeLayout(dash.layout, dash.answered);
  const { live: local } = useThisBrowserItems();
  const pinsStore = usePins();

  // What Home's read said of the pins seeds the store every menu reads; the store's own changes show at once.
  const { seed } = pinsStore;
  useEffect(() => {
    if (dash.answered) seed(dash.pins);
  }, [dash.answered, dash.pins, seed]);
  const pins = useMemo(() => {
    if (!pinsStore.ids) return dash.pins;
    const byId = new Map(dash.pins.map((p) => [p.id, p]));
    return pinsStore.ids.flatMap((id) => {
      const item = byId.get(id) ?? pinsStore.items.get(id);
      return item ? [overlay.apply(item)].filter(live) : [];
    });
  }, [pinsStore.ids, pinsStore.items, dash.pins, overlay]);

  const inboxShown = appHasInbox(app);
  const knowledgeShown = Boolean(inboxHost?.actions?.api?.('liveknowledge'));
  const can = useMemo(
    () => ({
      inbox: inboxShown,
      cards: inboxShown && viewerId !== null,
      knowledge: knowledgeShown,
    }),
    [inboxShown, viewerId, knowledgeShown],
  );
  // The layout without the widgets this page can't show (the Inbox where the app has none, say).
  const layout = useMemo<HomeLayout>(
    () => ({
      main: layoutState.layout.main.filter((w) => widgetShown(w, can)),
      side: layoutState.layout.side.filter((w) => widgetShown(w, can)),
    }),
    [layoutState.layout, can],
  );
  const folderName = useCallback(
    (id: string) => folders.byId.get(id)?.name ?? null,
    [folders.byId],
  );
  const nameOf = (id: HomeWidgetId) => widgetName(id, folderName);

  // Recent takes only what it shows, so Most Used and Live Now below it still fill: the widget says how many fit.
  const [recentFit, setRecentFit] = useState<number | null>(null);
  const fitChanges = useRef(0);
  const onRecentFit = useCallback((n: number) => {
    // A fit that keeps changing (its column's height depending on what it leaves) settles on the larger.
    fitChanges.current += 1;
    setRecentFit((had) => (had === n ? had : fitChanges.current > 6 ? Math.max(had ?? 0, n) : n));
  }, []);

  const veryWide = width >= VERY_WIDE_FROM;
  const mainSpan = veryWide ? 'col-span-9' : 'col-span-8';
  const sideSpan = veryWide ? 'col-span-3' : 'col-span-4';
  const editing = layoutState.editing;
  const showMain = layout.main.length > 0 || editing;
  const showSide = layout.side.length > 0 || editing;
  const two = !single && showMain && showSide;
  const lookOf = (column: keyof HomeLayout): Look => {
    if (phone) return 'narrow';
    if (single || !two) return 'wide';
    return column === 'main' ? 'wide' : 'narrow';
  };
  // Each list widget takes only the rows its look shows, so the ones after it fill.
  const columnOf = (id: HomeWidgetId): keyof HomeLayout =>
    layout.main.includes(id) ? 'main' : 'side';
  const liveMax = rowsOf('live', lookOf(columnOf('live')));
  const usedMax = rowsOf('used', lookOf(columnOf('used')));

  const parts = useMemo(() => {
    const opened = [...recent.items, ...local.filter((i) => i.lastOpenedAt !== null)];
    const madeShown = made.error ? [] : made.shown;
    const used = recent.items.filter((i) => (i.useOpens ?? i.useDays ?? 0) > 0);
    return homeDashboard({
      activity: activityOf<ShownItem | (typeof local)[number]>(opened, madeShown),
      pins,
      live: dash.live,
      used: used.sort((a, b) => (b.useOpens ?? b.useDays ?? 0) - (a.useOpens ?? a.useDays ?? 0)),
      layout,
      beforeMax,
      recentMax: recentFit ?? undefined,
      liveMax,
      usedMax,
    });
  }, [
    recent.items,
    local,
    made.error,
    made.shown,
    pins,
    dash.live,
    layout,
    beforeMax,
    recentFit,
    liveMax,
    usedMax,
  ]);

  // The red Live mark: a live call, or an edit by someone else in the past hour.
  const liveOf = useMemo(() => {
    const edited = new Map(
      dash.live
        .filter((l) => l.editor && l.editor.id !== viewerId)
        .map((l) => [l.item.id, l] as const),
    );
    return (id: string): LiveInfo | null => {
      const call = dash.calls[id];
      if (call && call.people > 0) return { kind: 'call', ...call };
      const l = edited.get(id);
      return l ? { kind: 'edited', name: l.editor?.name ?? null, at: l.editedAt } : null;
    };
  }, [dash.live, dash.calls, viewerId]);

  const loading = recent.loading || made.loading;
  const failed = !recent.loading && Boolean(recent.error);
  const retry = () => {
    onHome?.('Loaded', 'Retry');
    recent.retry();
    dash.retry();
  };
  const pickFrom = (section: 'MostUsed' | 'Recent') => (seeLink: boolean) =>
    onHome?.('Selected', seeLink ? 'SeeMore' : section);

  const inbox = useExplorer().inbox;
  const inboxEmpty =
    !inboxShown || (!inbox.loading && (inbox.data === null || isInboxEmpty(inbox.data)));
  const nothing =
    !loading &&
    !failed &&
    !dash.loading &&
    !parts.continueWith &&
    pins.length === 0 &&
    parts.recent.length === 0 &&
    parts.live.length === 0 &&
    parts.used.length === 0 &&
    inboxEmpty;

  // Edit Layout: moves laid as they happen, announced, sliding into place.
  const grid = useRef<HTMLDivElement>(null);
  useFlip(grid, [layout.main.join(), layout.side.join(), single]);
  const [announce, setAnnounce] = useState('');
  const say = (widget: HomeWidgetId, next: HomeLayout) => {
    const at = placeOf(next, widget);
    if (!at) return;
    setAnnounce(
      `${nameOf(widget)} moved to place ${at.index + 1} of ${at.size} in the ${at.column} column.`,
    );
  };
  const move = (widget: HomeWidgetId, next: HomeLayout) => {
    layoutState.change(withHidden(next, layoutState.layout, can));
    say(widget, next);
  };
  const dragging = useRef<HomeWidgetId | null>(null);
  const layoutRef = useRef(layout);
  layoutRef.current = layout;
  const over = useCallback((point: DragPoint) => dropPlace(grid.current, point), []);
  const begin = usePointerDrag<{ column: keyof HomeLayout; index: number }>({
    over,
    onOver: (place) => {
      const widget = dragging.current;
      if (!widget || !place) return;
      const next = moveWidget(layoutRef.current, widget, place.column, place.index);
      layoutState.change(withHidden(next, layoutState.layout, can));
    },
    onDrop: () => {
      const widget = dragging.current;
      dragging.current = null;
      if (widget) say(widget, layoutRef.current);
    },
  });

  // One column (a phone, a narrow pane) has no Edit Layout: a pane that narrows while editing leaves it, unsaved, and
  // the saved layout shows in its stacked order.
  useEffect(() => {
    if (single && layoutState.editing) layoutState.cancel();
  }, [single, layoutState]);

  // The widget just added rises in, once.
  const [arrived, setArrived] = useState<HomeWidgetId | null>(null);
  // Add Widget, and a widget's Change Folder or Change Knowledgebase: the dialog, at its step.
  const [adding, setAdding] = useState<{
    start: AddStep;
    replace: HomeWidgetId | null;
    current: string | null;
  } | null>(null);
  const offers = useMemo<AddOffer[]>(() => {
    const counts = addedCounts(layoutState.layout);
    const kinds: HomeAddedKind[] = [
      ...(can.cards ? (['cards'] as const) : []),
      'folder',
      ...(can.knowledge ? (['knowledge'] as const) : []),
    ];
    return kinds.map((kind) => ({ kind, count: counts[kind] }));
  }, [layoutState.layout, can]);
  const onAdd = (kind: HomeAddedKind, target: string | null) => {
    const to: HomeWidgetId =
      kind === 'cards'
        ? 'cards'
        : kind === 'folder'
          ? folderWidgetId(target!)
          : knowledgeWidgetId(target!);
    const from = adding?.replace ?? null;
    setAdding(null);
    if (from) {
      layoutState.update((l) => replaceWidget(l, from, to));
      return;
    }
    if (placeOf(layoutState.layout, to)) {
      setAnnounce(`${widgetName(to, folderName)} is on Home already.`);
      return;
    }
    // At the top of the side column; the main column's when the side column is hidden (emptied).
    const toMain = layout.side.length === 0 && layout.main.length > 0 && !editing;
    layoutState.update((l) => addWidget(l, to, toMain));
    setArrived(to);
    setAnnounce(
      `${widgetName(to, folderName)} added to the top of the ${toMain ? 'main' : 'side'} column.`,
    );
  };
  const removeAdded = (id: HomeWidgetId) => {
    layoutState.update((l) => removeWidget(l, id));
    setAnnounce(`${nameOf(id)} removed.`);
  };
  useEffect(() => {
    if (!layoutState.editing || adding) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') layoutState.cancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [layoutState.editing, layoutState.cancel, layoutState, adding]);

  if (nothing) return <HomeNothing />;

  const widget = (id: HomeWidgetId, column: keyof HomeLayout, last: boolean): ReactNode => {
    const place = placeOf(layout, id)!;
    const look = lookOf(column);
    const editBar = editing ? (
      <Suspense fallback={null}>
        <WidgetEditBar
          name={nameOf(id)}
          place={place}
          onGrab={(e) => {
            const el = grid.current?.querySelector<HTMLElement>(`[data-flip="widget-${id}"]`);
            if (!el) return;
            dragging.current = id;
            begin(e, el);
          }}
          onStep={(by) => move(id, stepWidget(layout, id, by))}
          onCross={() => move(id, crossWidget(layout, id))}
          onRemove={addedWidgetOf(id) ? () => removeAdded(id) : undefined}
        />
      </Suspense>
    ) : undefined;
    const grow = last ? 'flex-1' : '';
    // Beside an elastic Recent, a list keeps its full height, so Recent's fit never chases what the list was left.
    const steady = two && columnOf('recent') !== column;
    const ring = editing
      ? 'ring-2 ring-brand-200 ring-offset-2 ring-offset-transparent dark:ring-brand-400/30'
      : '';
    const added = addedWidgetOf(id);
    let body: ReactNode;
    if (added) {
      const fallback = <WidgetSkeleton id={id.replace(':', '-')} title={nameOf(id)} />;
      const shared = { look, editBar, steady, className: `h-full ${ring}` };
      body = (
        <Suspense fallback={fallback}>
          {added.kind === 'cards' ? (
            <MyCardsWidget {...shared} />
          ) : added.kind === 'folder' ? (
            <FolderWidget
              {...shared}
              folderId={added.target!}
              onChange={() => setAdding({ start: 'folder', replace: id, current: added.target })}
              onRemove={() => removeAdded(id)}
            />
          ) : (
            <AskKnowledgeWidget
              {...shared}
              kbId={added.target!}
              onChange={() => setAdding({ start: 'knowledge', replace: id, current: added.target })}
              onRemove={() => removeAdded(id)}
            />
          )}
        </Suspense>
      );
    } else if (id === 'recent')
      body = (
        <Suspense fallback={<WidgetSkeleton id="recent" title="Recent" />}>
          <RecentWidget
            recent={parts.recent}
            look={look}
            elastic={two && last}
            showApp={showApp}
            editBar={editBar}
            loading={loading}
            liveOf={liveOf}
            onFit={onRecentFit}
            onPick={onHome ? pickFrom('Recent') : undefined}
            className={`h-full ${ring}`}
          />
        </Suspense>
      );
    else if (id === 'inbox')
      body = (
        <Suspense fallback={<WidgetSkeleton id="inbox" title="Inbox" />}>
          <InboxWidget look={look} steady={steady} editBar={editBar} className={`h-full ${ring}`} />
        </Suspense>
      );
    else if (id === 'live')
      body = (
        <Suspense fallback={<WidgetSkeleton id="live-now" title="Live Now" />}>
          <LiveNowWidget
            live={parts.live}
            loading={dash.loading}
            look={look}
            showApp={showApp}
            viewerId={viewerId}
            steady={steady}
            editBar={editBar}
            className={`h-full ${ring}`}
          />
        </Suspense>
      );
    else
      body = (
        <Suspense fallback={<WidgetSkeleton id="most-used" title="Most Used" />}>
          <MostUsedWidget
            used={parts.used}
            loading={loading}
            look={look}
            showApp={showApp}
            steady={steady}
            editBar={editBar}
            onPick={onHome ? pickFrom('MostUsed') : undefined}
            className={`h-full ${ring}`}
          />
        </Suspense>
      );
    return (
      <div
        key={id}
        data-flip={`widget-${id}`}
        data-widget={id}
        data-arrived={arrived === id ? '' : undefined}
        onAnimationEnd={arrived === id ? () => setArrived(null) : undefined}
        className={`flex min-w-0 flex-col ${grow} ${arrived === id ? ARRIVE : ''}`}
      >
        {body}
      </div>
    );
  };

  const column = (name: keyof HomeLayout, span: string) => {
    const ids = layout[name];
    return (
      <div
        key={name}
        data-home-column={name}
        className={`flex min-w-0 flex-col gap-5 ${two ? span : 'col-span-12'}`}
      >
        {ids.map((id, i) => widget(id, name, i === ids.length - 1))}
        {editing && ids.length === 0 ? (
          <div
            data-empty-column=""
            className="flex min-h-40 flex-1 items-center justify-center rounded-[20px] border-2 border-dashed border-brand-200 bg-brand-50/40 px-4 text-center text-[13px] font-medium text-brand-700 dark:border-brand-400/30 dark:bg-brand-500/5 dark:text-brand-200"
          >
            {`Drag a widget here, or use its Move to ${name === 'main' ? 'Main' : 'Side'} button. Left empty, the other column takes the full width.`}
          </div>
        ) : null}
      </div>
    );
  };

  const topContinue = parts.continueWith && !failed;
  const topLoading = (
    <>
      <div
        className={`${single ? 'col-span-12' : 'col-span-7'} h-72 rounded-[20px] ${SKELETON}`}
        aria-hidden
      />
      <div
        className={`${single ? 'col-span-12' : 'col-span-5'} h-72 rounded-[20px] ${SKELETON}`}
        aria-hidden
      />
    </>
  );
  return (
    <div
      ref={ref}
      data-home-dashboard=""
      data-home-width={single ? 'single' : veryWide ? 'very-wide' : 'two'}
    >
      <span className="sr-only" role="status" aria-live="polite">
        {announce}
      </span>
      {failed ? (
        <HomeFailed message="Couldn’t load Home." onRetry={retry} />
      ) : (
        <div className="flex flex-col gap-5">
          <div className="grid grid-cols-12 gap-5">
            {loading ? (
              topLoading
            ) : (
              <Suspense fallback={topLoading}>
                {topContinue ? (
                  <ContinuePanel
                    continueWith={parts.continueWith!}
                    before={parts.before}
                    liveOf={liveOf}
                    compact={phone}
                    onPick={onHome ? pickFrom('Recent') : undefined}
                    className={single ? 'col-span-12' : 'col-span-7'}
                  />
                ) : null}
                <PinnedPanel
                  pins={pins}
                  loading={dash.loading && !pinsStore.ids}
                  failed={dash.error && pins.length === 0}
                  onRetry={dash.retry}
                  liveOf={liveOf}
                  showApp={showApp}
                  small={phone}
                  draggable={!single}
                  suggest={
                    parts.continueWith && 'app' in parts.continueWith.item
                      ? parts.continueWith.item
                      : null
                  }
                  className={single || !topContinue ? 'col-span-12' : 'col-span-5'}
                />
              </Suspense>
            )}
          </div>
          {single ? null : (
            <div className="flex flex-wrap items-center justify-end gap-2" data-home-layout-bar="">
              {editing ? (
                <>
                  <p className="mr-auto text-[13px] text-slate-600 dark:text-slate-300">
                    Drag a widget by its grip, or use its buttons. Escape leaves without saving.
                  </p>
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={layoutState.isDefault}
                    onClick={() => {
                      layoutState.reset();
                      setAnnounce('Layout reset to the default.');
                    }}
                  >
                    <ResetIcon size={14} />
                    Reset
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setAdding({ start: 'choose', replace: null, current: null })}
                  >
                    <AddWidgetIcon size={14} />
                    Add Widget
                  </Button>
                  <Button variant="ghost" size="sm" onClick={layoutState.cancel}>
                    Cancel
                  </Button>
                  <Button size="sm" onClick={layoutState.done}>
                    Done
                  </Button>
                </>
              ) : (
                <Button variant="ghost" size="sm" onClick={layoutState.start}>
                  <LayoutIcon size={14} />
                  Edit Layout
                </Button>
              )}
            </div>
          )}
          {adding ? (
            <Suspense fallback={null}>
              <AddWidgetDialog
                start={adding.start}
                current={adding.current}
                offers={offers}
                onAdd={onAdd}
                onClose={() => setAdding(null)}
              />
            </Suspense>
          ) : null}
          <div
            ref={grid}
            data-home-widgets=""
            data-editing={editing ? '' : undefined}
            className={`grid grid-cols-12 items-stretch gap-5`}
          >
            {single ? (
              <div className="col-span-12 flex flex-col gap-5">
                {column('main', 'col-span-12')}
                {column('side', 'col-span-12')}
              </div>
            ) : (
              <>
                {showMain ? column('main', mainSpan) : null}
                {showSide ? column('side', sideSpan) : null}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// A widget just added rises in (explorer.css); under reduced motion it is simply there.
const ARRIVE = 'lw-widget-in';

/** A layout edited without the widgets this page can't show (the Inbox in an app without one, My Cards for a guest)
 *  keeps each where the saved layout had it. */
export function withHidden(
  next: HomeLayout,
  saved: HomeLayout,
  can: { inbox: boolean; cards: boolean; knowledge: boolean },
): HomeLayout {
  let out = next;
  for (const column of ['main', 'side'] as const)
    saved[column].forEach((w, index) => {
      if (!widgetShown(w, can) && !placeOf(out, w)) out = moveWidget(out, w, column, index);
    });
  return out;
}

/** Where a widget dragged to `point` lands: the column under it (or nearest), before the first widget whose middle is
 *  below the pointer. */
export function dropPlace(
  grid: HTMLElement | null,
  point: DragPoint,
): { column: keyof HomeLayout; index: number } | null {
  if (!grid) return null;
  const columns = [...grid.querySelectorAll<HTMLElement>('[data-home-column]')];
  let best: HTMLElement | null = null;
  let bestD = Infinity;
  for (const c of columns) {
    const r = layoutRect(c);
    const dx = point.x < r.left ? r.left - point.x : point.x > r.right ? point.x - r.right : 0;
    const dy = point.y < r.top ? r.top - point.y : point.y > r.bottom ? point.y - r.bottom : 0;
    const d = Math.hypot(dx, dy);
    if (d < bestD) {
      bestD = d;
      best = c;
    }
  }
  if (!best) return null;
  const widgets = [...best.querySelectorAll<HTMLElement>(':scope > [data-widget]')].filter(
    (w) => w.dataset.dragging === undefined,
  );
  let index = widgets.length;
  for (let i = 0; i < widgets.length; i += 1) {
    const r = layoutRect(widgets[i]!);
    if (point.y < r.top + r.height / 2) {
      index = i;
      break;
    }
  }
  return { column: best.dataset.homeColumn as keyof HomeLayout, index };
}

function isInboxEmpty(
  data: { actions: unknown[]; threads: unknown[] } & Record<string, unknown>,
): boolean {
  return Object.values(data).every((v) => !Array.isArray(v) || v.length === 0);
}

function WidgetSkeleton({ id, title }: { id: string; title: string }) {
  return (
    <DashPanel id={id} title={title} busy>
      <div aria-hidden className="flex flex-col gap-2 p-2">
        <div className={`h-10 ${SKELETON}`} />
        <div className={`h-10 ${SKELETON}`} />
      </div>
    </DashPanel>
  );
}

// Nothing on Home at all: the Explorer's one empty state for the whole view, with New where the header's New makes it.
function HomeNothing() {
  const { words, kind, onCreate } = useExplorer();
  return (
    <div data-home-nothing="">
      <EmptyPane
        view={{ kind: 'home' }}
        words={words}
        onCreate={(a) => (a ? onCreate(HOME_PLACE, a) : onCreate(HOME_PLACE))}
        createLabel={`New ${kind.one}`}
      />
    </div>
  );
}
