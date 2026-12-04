'use client';

// A live embed's face (liveworkspace/docs/specs/004-index/live-embeds.md "What a reader sees"; each host's
// docs/specs/013-workspace/embeds.md "Live embeds"): the Embed element showing another app's file. The snapshot is
// always underneath; on screen and in a place among the page's few, the file's own read-only frame fades in over it.
// A reader who cannot open the file sees the snapshot made unreadable, asked of its owner, and Open in its own app; a
// file gone says so; a failure offers Try Again. The face is pointer-inert but for its few controls, so the canvas
// drags, selects and pans over it, and the frame takes the pointer only while Use the file is on. Those controls sit
// above the element, clear of the file's own content, counter-scaled to one size on screen at any zoom.
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { BrandMark } from '@liveworkspace/brand';
import { useCanvasZoom } from '../canvas/CanvasZoomContext';
import { Tooltip, lucideGlyph, onScreenTranslate, useKeepOnScreen } from '@liveworkspace/ui';
import {
  lucideExternalLink,
  lucideHand,
  lucideLock,
  lucideRefreshCw,
} from '@liveworkspace/icons/lucide';
import type { LiveItem, LiveTab } from '@liveworkspace/element-model/live-item';
import { liveEmbedItemHref } from './live-embed-target';
import { freshLivePoster } from './live-poster';
import { useDeferredAuth } from '../providers/deferred-auth';
import { RequestAccessButton } from '../request-access/RequestAccessButton';
import { liveEmbedWords as words, liveNameOr, tabWordOf } from './live-embed-words';
import { LiveTabChip } from './LiveTabChip';
import { useLiveItemTabs } from './live-embed-tabs';
import { settledWithoutFrame, useLiveEmbedFrame } from './useLiveEmbedFrame';
import { useLiveEmbedSlot } from './useLiveEmbedSlot';

const OpenGlyph = lucideGlyph(lucideExternalLink, 13);
const HandGlyph = lucideGlyph(lucideHand, 13);
const LockGlyph = lucideGlyph(lucideLock, 18);
const RetryGlyph = lucideGlyph(lucideRefreshCw, 13);

// The frame's permissions: its own scripts and storage, and Open's new tab; never the host's tab.
const FRAME_SANDBOX =
  'allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox';

export type LiveEmbedViewProps = {
  liveItem: LiveItem | undefined;
  liveName: string | undefined;
  livePoster: string | undefined;
  // The tab kept on the embed and whether readers stay on it (live-embeds.md "Choosing a tab").
  liveTab?: LiveTab | undefined;
  liveTabFixed?: boolean | undefined;
  // An Editor's write of the kept tab (null: the whole file); absent, the chip moves only the reader's own frame.
  onKeepTab?: ((tab: LiveTab | null, fixed: boolean) => void) | undefined;
  // An Editor's quiet write of a redrawn snapshot (live-embeds.md "Kept fresh"); absent, nothing is redrawn.
  onRefreshPoster?: ((poster: string) => void) | undefined;
  // This app's name, as the frame shows its workbench's ("livedocuments").
  hostName: string;
  // An Editor of the host, who chooses the file (a double-click on the element).
  canChoose: boolean;
  // A Media animation's class from the host (moves the content inside the frame).
  className?: string;
  // Where Use the file and Open sit: above the element's top left (a canvas, the default), or inside its bottom right
  // (a Dashboard slot, which clips what is outside it and holds its own grip and cog at its top; Work Tracker 1375).
  controlsAt?: 'above' | 'inside';
  // How an Editor chooses a file for an empty one: a double-click (a canvas), or the host's own button under it (a
  // Dashboard slot's Choose a File), which the empty face then names no gesture beside.
  chooseBy?: 'double-click' | 'button';
};

// Clicks on a control are the control's, never the canvas's select-and-drag.
const keepFromCanvas = {
  onPointerDown: (e: { stopPropagation: () => void }) => e.stopPropagation(),
  onDoubleClick: (e: { stopPropagation: () => void }) => e.stopPropagation(),
};

const NEVER_CHANGES = () => () => {};
const isFramed = () => window.parent !== window;
const pageHost = () => window.location.host;

export function LiveEmbedView({
  liveItem,
  liveName,
  livePoster,
  liveTab,
  liveTabFixed = false,
  onKeepTab,
  onRefreshPoster,
  hostName,
  canChoose,
  className = '',
  controlsAt = 'above',
  chooseBy = 'double-click',
}: LiveEmbedViewProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLIFrameElement>(null);
  const [using, setUsing] = useState(false);
  const [settled, setSettled] = useState(false);
  // Inside any frame (a live embed's own, a share-code embed, a workbench), embeds never nest: the snapshot alone.
  // Neither fact changes in a page's life, so the stores never notify; the server draws the snapshot alone.
  const nested = useSyncExternalStore(NEVER_CHANGES, isFramed, () => true);
  const host = useSyncExternalStore(NEVER_CHANGES, pageHost, () => null);
  const active = useLiveEmbedSlot(rootRef, !!liveItem && !settled && !nested);
  // A reader's own move to another tab, for this page only; a new kept tab (or file) sets it aside.
  const keptKey = `${liveItem?.itemId ?? ''}@${liveTab?.id ?? ''}`;
  const [own, setOwn] = useState<{ kept: string; tab: LiveTab } | null>(null);
  const ownTab = own?.kept === keptKey ? own.tab : null;
  const fixed = !!liveTab && liveTabFixed;
  const frame = useLiveEmbedFrame({
    item: liveItem ?? null,
    active,
    hostName,
    frameRef,
    tabId: ownTab?.id ?? liveTab?.id ?? null,
    tabsFixed: fixed,
  });
  // The tab the frame first opened on, for this kept tab: another one means the kept tab is gone.
  const [opened, setOpened] = useState<{ key: string; tab: LiveTab } | null>(null);
  if (frame.state === 'live' && frame.tab && !ownTab && opened?.key !== keptKey)
    setOpened({ key: keptKey, tab: frame.tab });
  // A frame that moves off the kept tab by itself while open (someone deleted it) is checked against the file's tabs,
  // read once each time it leaves, and only for an Editor, the one who can keep another.
  const away =
    frame.state === 'live' &&
    !!liveTab &&
    !!frame.tab &&
    frame.tab.id !== liveTab.id &&
    !ownTab &&
    canChoose &&
    !!onKeepTab;
  const tabsNow = useLiveItemTabs(liveItem ?? null, away);
  const gone = away && tabsNow.state === 'ready' && !tabsNow.tabs.some((t) => t.id === liveTab?.id);
  const removed =
    gone || (!!liveTab && opened?.key === keptKey && opened.tab.id !== liveTab.id && !ownTab);
  // An answer that needs no frame gives the place back.
  const done = settledWithoutFrame(frame);
  if (done !== settled) setSettled(done);
  const name = liveNameOr(liveName, liveItem?.app);
  const live = frame.state === 'live';
  if (!live && using) setUsing(false);
  const href =
    liveItem && host !== null ? liveEmbedItemHref(liveItem.app, liveItem.itemId, host) : null;
  const noAccess = frame.state === 'no-access';
  // The tab's name shows once this file's frame has opened for this reader (so they can open it); before that a
  // reader without access would see it, and a reload after an Editor's change keeps it.
  const [opener, setOpener] = useState<string | null>(null);
  const itemKey = liveItem ? `${liveItem.app}:${liveItem.itemId}` : null;
  if (live && itemKey !== opener) setOpener(itemKey);
  const canSeeTab = live || (opener !== null && opener === itemKey);
  useFreshPoster(
    live && frame.ready && canChoose ? (liveItem ?? null) : null,
    livePoster,
    onRefreshPoster,
  );
  // Signed in, a reader can ask for access from the card itself (request-access.md "On screen").
  const { isSignedIn } = useDeferredAuth();

  return (
    <div
      ref={rootRef}
      data-live-embed={frame.state}
      className="group relative h-full w-full rounded-[inherit]"
    >
      <div
        className={`relative flex h-full w-full flex-col overflow-hidden rounded-[inherit] bg-slate-100 dark:bg-slate-900 ${className}`}
      >
        {/* The file's name and Live in a row of their own above it, never over the file's own controls (Work Tracker
            1386: a plan's tab switcher sat under the name). */}
        {liveItem ? (
          <NameBar
            app={liveItem.app}
            name={name}
            live={live && frame.ready}
            loading={frame.state === 'loading' || (live && !frame.ready)}
          >
            {/* The tab, for whoever can open the file: no tab name reaches anyone else. */}
            {noAccess || frame.state === 'gone' || !canSeeTab ? null : (
              <LiveTabChip
                item={liveItem}
                tabWord={tabWordOf(liveItem.app)}
                shown={(frame.state === 'live' ? frame.tab : null) ?? ownTab ?? liveTab ?? null}
                kept={liveTab ?? null}
                fixed={fixed}
                removed={removed && canChoose && !!onKeepTab}
                // An Editor keeps a tab whatever the frame is doing (a reload after a change included), so an open
                // menu stays theirs; only moving one's own frame waits for it.
                onKeep={canChoose ? onKeepTab : undefined}
                onMove={
                  live && !fixed && !(canChoose && onKeepTab)
                    ? (tab) => setOwn({ kept: keptKey, tab })
                    : undefined
                }
              />
            )}
          </NameBar>
        ) : null}
        <div data-live-embed-body="" className="relative min-h-0 w-full flex-1">
          <Snapshot
            poster={livePoster}
            app={liveItem?.app}
            look={
              noAccess
                ? 'obscured'
                : !live && !!liveItem && frame.state !== 'idle' && frame.state !== 'loading'
                  ? 'dim'
                  : 'clear'
            }
          />

          {live ? (
            <iframe
              ref={frameRef}
              src={frame.src}
              title={name}
              sandbox={FRAME_SANDBOX}
              referrerPolicy="no-referrer"
              className={`absolute inset-0 h-full w-full border-0 bg-white transition-opacity duration-200 motion-reduce:transition-none dark:bg-slate-900 ${
                frame.ready ? 'opacity-100' : 'opacity-0'
              } ${using ? '' : 'pointer-events-none'}`}
            />
          ) : null}

          {!liveItem ? (
            livePoster ? null : (
              <Centre>
                <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                  {words.emptyTitle(canChoose, chooseBy)}
                </span>
                <span className="text-[10px] leading-snug text-slate-500 dark:text-slate-400">
                  {words.emptyLine}
                </span>
              </Centre>
            )
          ) : noAccess ? (
            <Centre glass>
              <span className="text-slate-500 dark:text-slate-300">
                <LockGlyph />
              </span>
              <span className="text-[11px] font-semibold text-slate-800 dark:text-slate-100">
                {words.noAccess(name)}
              </span>
              <span className="text-[10px] leading-snug text-slate-500 dark:text-slate-400">
                {words.noAccessLine}
              </span>
              {href ? (
                <a
                  href={href}
                  target="_blank"
                  rel="noreferrer noopener"
                  {...keepFromCanvas}
                  onClick={(e) => e.stopPropagation()}
                  className="pointer-events-auto mt-1 cursor-pointer rounded-md bg-brand-700 px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-brand-800 dark:bg-brand-400 dark:text-slate-950 dark:hover:bg-brand-300"
                >
                  {words.open(liveItem.app)}
                </a>
              ) : null}
              {isSignedIn && liveItem ? <RequestAccessButton itemId={liveItem.itemId} /> : null}
            </Centre>
          ) : frame.state === 'gone' ? (
            <Centre glass>
              <span className="text-[11px] font-semibold text-slate-800 dark:text-slate-100">
                {words.gone}
              </span>
              <span className="text-[10px] leading-snug text-slate-500 dark:text-slate-400">
                {words.goneLine(canChoose)}
              </span>
            </Centre>
          ) : frame.state === 'failed' ? (
            <Centre glass>
              <span className="text-[11px] font-semibold text-slate-800 dark:text-slate-100">
                {words.failed(name)}
              </span>
              <button
                type="button"
                {...keepFromCanvas}
                onClick={(e) => {
                  e.stopPropagation();
                  setSettled(false);
                  frame.retry();
                }}
                className="pointer-events-auto mt-1 flex cursor-pointer items-center gap-1.5 rounded-md bg-slate-900/80 px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-slate-900 dark:bg-white/15 dark:hover:bg-white/25"
              >
                <RetryGlyph />
                {words.tryAgain}
              </button>
            </Centre>
          ) : null}
        </div>
      </div>

      {liveItem && href ? (
        <Controls at={controlsAt}>
          {live && frame.ready ? (
            <Control
              label={using ? words.stopUsing : words.use}
              pressed={using}
              onPress={() => setUsing((u) => !u)}
            >
              <HandGlyph />
            </Control>
          ) : null}
          <Tooltip label={words.open(liveItem.app)}>
            <a
              href={href}
              target="_blank"
              rel="noreferrer noopener"
              aria-label={words.open(liveItem.app)}
              {...keepFromCanvas}
              onClick={(e) => e.stopPropagation()}
              className="pointer-events-auto flex h-7 w-7 cursor-pointer items-center justify-center rounded-md bg-slate-900/85 text-white shadow-sm transition hover:bg-slate-900 dark:bg-slate-700 dark:hover:bg-slate-600"
            >
              <OpenGlyph />
            </a>
          </Tooltip>
        </Controls>
      ) : null}
    </div>
  );
}

const appearanceNow = (): 'light' | 'dark' =>
  document.documentElement.classList.contains('dark') ? 'dark' : 'light';

// Kept fresh (live-embeds.md "The snapshot picture"): once an Editor's frame is live, the file's preview is read again
// (once per file per page load, shared) and written back only when it differs from the stored picture. The latest
// poster and write are read when the read lands, so a change in between is compared against, never overwritten blindly.
function useFreshPoster(
  item: LiveItem | null,
  poster: string | undefined,
  write: ((poster: string) => void) | undefined,
) {
  const latest = useRef({ poster, write });
  useEffect(() => {
    latest.current = { poster, write };
  });
  const itemId = item?.itemId ?? null;
  const canWrite = !!write;
  useEffect(() => {
    if (!itemId || !canWrite) return;
    let current = true;
    void freshLivePoster(itemId, appearanceNow()).then((next) => {
      const { poster: now, write: save } = latest.current;
      if (current && next && next !== now) save?.(next);
    });
    return () => {
      current = false;
    };
  }, [itemId, canWrite]);
}

// Use the file and Open: a row just above the element's top left, outside the file's own content, at one size on
// screen whatever the zoom (counter-scaled, as the canvas's other chrome on an element is), shown on hover or focus.
// Near the right of a phone it slides left to stay on screen, and flips under the element at the top of it: measured
// as it shows (useKeepOnScreen's revealOn), never per frame.
// Inside (a Dashboard slot), the row sits over the body's bottom right at its own size, shown on hover or focus, and
// always on a touch screen, which has no hover.
function Controls({ children, at }: { children: ReactNode; at: 'above' | 'inside' }) {
  const zoom = useCanvasZoom();
  const ref = useRef<HTMLDivElement>(null);
  const slide = onScreenTranslate(
    useKeepOnScreen(ref, false, {
      scale: zoom,
      anchor: () => ref.current?.parentElement,
      revealOn: 'parent',
    }),
  );
  if (at === 'inside')
    return (
      <div
        ref={ref}
        data-live-embed-controls="inside"
        className="pointer-events-none absolute bottom-2 right-2 z-10 flex gap-1 transition focus-within:opacity-100 group-hover:opacity-100 motion-reduce:transition-none [@media(hover:hover)]:opacity-0"
      >
        {children}
      </div>
    );
  return (
    <div
      ref={ref}
      data-live-embed-controls=""
      style={{
        transform: `${slide ? `${slide} ` : ''}scale(${1 / zoom})`,
        transformOrigin: 'bottom left',
        marginBottom: 6 / zoom,
      }}
      className="pointer-events-none absolute bottom-full left-0 z-10 flex gap-1 opacity-0 transition focus-within:opacity-100 group-hover:opacity-100 motion-reduce:transition-none"
    >
      {children}
    </div>
  );
}

// The snapshot under everything: the picture as last seen, else the app's logo on a quiet card.
function Snapshot({
  poster,
  app,
  look,
}: {
  poster: string | undefined;
  app: LiveItem['app'] | undefined;
  // obscured: a reader without access, for whom no word of it may be readable.
  look: 'clear' | 'dim' | 'obscured';
}) {
  if (poster)
    return (
      <img
        src={poster}
        alt=""
        aria-hidden
        draggable={false}
        data-snapshot={look}
        className={`pointer-events-none absolute inset-0 h-full w-full object-cover transition-[filter] duration-200 motion-reduce:transition-none ${LOOK[look]}`}
      />
    );
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[radial-gradient(circle_at_30%_20%,rgba(148,163,184,0.18),transparent_60%)]"
    >
      {app ? (
        <BrandMark app={app} className="size-10 opacity-40" />
      ) : (
        <span className="flex size-10 items-center justify-center rounded-xl border border-dashed border-slate-300 dark:border-slate-700" />
      )}
    </div>
  );
}

// No word of the snapshot survives the obscured look: a 24 px blur over a poster drawn at most 480 px wide is wider
// than any of its letters, and the slight scale keeps the blur's soft edge out of the frame.
const LOOK = {
  clear: '',
  dim: 'blur-[1.5px] saturate-50',
  obscured: 'scale-110 blur-xl saturate-50 opacity-70',
} as const;

function Centre({ glass = false, children }: { glass?: boolean; children: ReactNode }) {
  return (
    <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-3">
      <div
        role="status"
        className={`flex max-w-[22rem] flex-col items-center gap-1 text-center ${
          glass
            ? 'rounded-xl border border-white/60 bg-white/85 px-4 py-3 shadow-sm backdrop-blur dark:border-white/10 dark:bg-slate-900/85'
            : ''
        }`}
      >
        {children}
      </div>
    </div>
  );
}

// Which file this is, in a row across the element's top, clear of the file: its app's logo and its name, and a dot
// while it is live.
function NameBar({
  app,
  name,
  live,
  loading,
  children,
}: {
  app: LiveItem['app'];
  name: string;
  live: boolean;
  loading: boolean;
  // The tab chip, after the name.
  children?: ReactNode;
}) {
  return (
    <div
      data-live-embed-name=""
      className="pointer-events-none flex h-6 w-full shrink-0 items-center gap-1.5 border-b border-slate-200 bg-white px-2 dark:border-slate-700 dark:bg-slate-900"
    >
      <BrandMark app={app} className="size-3.5 shrink-0" />
      <span className="min-w-0 truncate text-[10px] font-semibold text-slate-800 dark:text-slate-100">
        {name}
      </span>
      {children}
      {live ? (
        <span className="flex shrink-0 items-center gap-1 text-[9px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
          <span aria-hidden className="size-1.5 rounded-full bg-emerald-500" />
          {words.live}
        </span>
      ) : loading ? (
        <span
          aria-label={words.loading(name)}
          role="status"
          className="size-2 shrink-0 animate-pulse rounded-full bg-slate-400 motion-reduce:animate-none"
        />
      ) : null}
    </div>
  );
}

function Control({
  label,
  pressed,
  onPress,
  children,
}: {
  label: string;
  pressed: boolean;
  onPress: () => void;
  children: ReactNode;
}) {
  return (
    <Tooltip label={label}>
      <button
        type="button"
        aria-label={label}
        aria-pressed={pressed}
        {...keepFromCanvas}
        onClick={(e) => {
          e.stopPropagation();
          onPress();
        }}
        className={`pointer-events-auto flex h-7 w-7 cursor-pointer items-center justify-center rounded-md shadow-sm transition ${
          pressed
            ? 'bg-brand-700 text-white dark:bg-brand-400 dark:text-slate-950'
            : 'bg-slate-900/85 text-white hover:bg-slate-900 dark:bg-slate-700 dark:hover:bg-slate-600'
        }`}
      >
        {children}
      </button>
    </Tooltip>
  );
}
