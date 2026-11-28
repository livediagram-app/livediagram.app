'use client';

// The Plan Board's live face (docs/specs/009-elements/team-pieces.md "Plan Board"), laid over its whiteboard art: the
// header's liveplanner mark and Plan Board, and over the art's still of blank columns, the chosen plan's own read-only
// frame, minted with this viewer's own access, laid out at PLAN_BOARD_LAYOUT_WIDTH and scaled to the board. Live by the
// plan's own pushes, never polled; it holds one of the page's few live places (useLiveEmbedSlot) only while on screen.
// A viewer who can't open the plan sees the still frosted, a lock and Locked Plan: the board keeps no name, so nothing
// of the plan reaches them. Pressing it opens the plan large in the Screen's file overlay.
import { useLayoutEffect, useRef, useState, useSyncExternalStore, type RefObject } from 'react';
import {
  OFFICE_ART,
  PLAN_BOARD_AREA,
  PLAN_BOARD_HEADER,
  screenFile,
  type ScreenFile,
  type ShapeElement,
} from '@livehuddle/document';
import { AppBrandMark, HoverCard, lucideGlyph } from '@livehuddle/ui';
import { lucideLock } from '@liveworkspace/icons/lucide';
import {
  settledWithoutFrame,
  useLiveEmbedFrame,
  type LiveEmbedFrame,
} from '@liveworkspace/workbench/components/live-embed/useLiveEmbedFrame';
import { useLiveEmbedSlot } from '@liveworkspace/workbench/components/live-embed/useLiveEmbedSlot';
import { usePressWithoutDrag } from '@liveworkspace/workbench/hooks/ui/usePressWithoutDrag';
import { ScreenFileOverlayPanel } from '@/components/dialogs/screen-source-panel';
import { track } from '@/lib/telemetry';
import { SCREEN_FRAME_SANDBOX } from './ScreenFileFace';
import { Overlay } from './SocialFaces';
import { planBoardWords as words } from './plan-board-words';

/** The width the board lays the plan out at before it is scaled down to the board (team-pieces.md "Plan Board"). */
export const PLAN_BOARD_LAYOUT_WIDTH = 800;

const LockGlyph = lucideGlyph(lucideLock, 14);
const NEVER_CHANGES = () => () => {};
const isFramed = () => window.parent !== window;
const preloadOverlay = () => void ScreenFileOverlayPanel.preload();
const art = OFFICE_ART['plan-board'].front;
const pct = (v: number, of: number) => `${(v / of) * 100}%`;
// Type sized to the board's width (the face's container), so a board drawn larger keeps its proportions.
const cq = (px: number) => `${(px / art.width) * 100}cqw`;

/** What the face says: the plan's frame state in words, never its name. */
export function planBoardState(
  file: ScreenFile | null,
  frame: LiveEmbedFrame | null,
): 'empty' | 'still' | 'live' | 'locked' | 'gone' | 'failed' {
  if (!file) return 'empty';
  if (!frame) return 'still';
  if (frame.state === 'live') return frame.ready ? 'live' : 'still';
  if (frame.state === 'no-access') return 'locked';
  if (frame.state === 'gone') return 'gone';
  if (frame.state === 'failed') return 'failed';
  return 'still';
}

export function PlanBoardFace({ element }: { element: ShapeElement }) {
  const file = screenFile(element);
  const [reading, setReading] = useState(false);
  if (reading && !file) setReading(false);
  // No editor context here (a face never re-renders with the editor): an Editor chooses from the element menu.
  const open = file
    ? () => {
        track('Canvas', 'Used', 'PlanBoardOpen');
        setReading(true);
      }
    : undefined;
  const press = usePressWithoutDrag(open);
  const label = 'Open the Plan Board';
  return (
    <Overlay element={element}>
      <div className="absolute inset-0" style={{ containerType: 'size' }}>
        {file ? (
          <LivePlan
            key={`${file.liveItem.itemId}:${file.liveTab?.id ?? ''}`}
            file={file}
            paused={reading}
          />
        ) : (
          <>
            <Header />
            <Note>{words.noPlanYet}</Note>
          </>
        )}
        {open ? (
          <HoverCard
            title={label}
            description="Opens the plan large, read-only"
            className="pointer-events-auto absolute inset-0"
          >
            <button
              type="button"
              aria-label={label}
              {...press}
              onPointerEnter={preloadOverlay}
              onFocus={preloadOverlay}
              data-piece-main=""
              className="absolute inset-0 cursor-pointer rounded-[6px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
            />
          </HoverCard>
        ) : null}
      </div>
      {reading && file ? (
        <ScreenFileOverlayPanel
          key={file.liveItem.itemId}
          elementId={element.id}
          file={file}
          onClose={() => setReading(false)}
        />
      ) : null}
    </Overlay>
  );
}

// The header strip: the liveplanner mark and Plan Board, never the plan's name.
function Header({ live = false }: { live?: boolean }) {
  const h = PLAN_BOARD_HEADER;
  return (
    <div
      className="absolute flex items-center font-semibold text-slate-700"
      style={{
        left: pct(h.x, art.width),
        top: pct(h.y, art.height),
        width: pct(h.w, art.width),
        height: pct(h.h, art.height),
        gap: cq(5),
        paddingInline: cq(7),
        fontSize: cq(10),
      }}
    >
      <AppBrandMark
        app="liveplanner"
        className="shrink-0"
        style={{ width: cq(13), height: cq(13) }}
      />
      <span className="truncate">{words.heading}</span>
      {live ? <LiveDot /> : null}
    </div>
  );
}

function LiveDot() {
  return (
    <span
      role="status"
      data-plan-board-live=""
      className="ml-auto flex items-center rounded-full bg-emerald-500/90 font-semibold uppercase tracking-wider text-white"
      style={{ gap: cq(2), padding: `${cq(1)} ${cq(4)}`, fontSize: cq(6) }}
    >
      <span aria-hidden className="rounded-full bg-white" style={{ width: cq(3), height: cq(3) }} />
      {words.live}
    </span>
  );
}

// A line over the still: why there is no plan on it.
function Note({ children, lock = false }: { children: string; lock?: boolean }) {
  const a = PLAN_BOARD_AREA;
  return (
    <div
      className="absolute flex items-center justify-center"
      style={{
        left: pct(a.x, art.width),
        top: pct(a.y, art.height),
        width: pct(a.w, art.width),
        height: pct(a.h, art.height),
      }}
    >
      <span
        role="status"
        data-plan-board-note=""
        className="flex items-center rounded-full bg-white/90 font-semibold text-slate-700 shadow-sm ring-1 ring-slate-200"
        style={{ gap: cq(3), padding: `${cq(3)} ${cq(8)}`, fontSize: cq(9) }}
      >
        {lock ? <LockGlyph /> : null}
        {children}
      </span>
    </div>
  );
}

function LivePlan({ file, paused }: { file: ScreenFile; paused: boolean }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLIFrameElement>(null);
  const [settled, setSettled] = useState(false);
  // Inside a frame of its own (a live embed, a workbench), embeds never nest: the still alone.
  const nested = useSyncExternalStore(NEVER_CHANGES, isFramed, () => true);
  const active = useLiveEmbedSlot(rootRef, !paused && !settled && !nested);
  const frame = useLiveEmbedFrame({
    item: file.liveItem,
    active,
    hostName: 'livehuddle',
    frameRef,
    tabId: file.liveTab?.id ?? null,
  });
  const done = settledWithoutFrame(frame);
  if (done !== settled) setSettled(done);
  const state = planBoardState(file, frame);
  const scale = useAreaScale(rootRef, frame.state === 'live');
  const a = PLAN_BOARD_AREA;
  return (
    <>
      <Header live={state === 'live'} />
      <div
        ref={rootRef}
        data-plan-board={state}
        className="absolute overflow-hidden rounded-[3px]"
        style={{
          left: pct(a.x, art.width),
          top: pct(a.y, art.height),
          width: pct(a.w, art.width),
          height: pct(a.h, art.height),
        }}
      >
        {frame.state === 'live' && scale ? (
          <iframe
            ref={frameRef}
            src={frame.src}
            title={words.heading}
            tabIndex={-1}
            aria-hidden
            sandbox={SCREEN_FRAME_SANDBOX}
            referrerPolicy="no-referrer"
            className={`pointer-events-none absolute left-0 top-0 origin-top-left border-0 bg-white transition-opacity duration-200 motion-reduce:transition-none ${
              frame.ready ? 'opacity-100' : 'opacity-0'
            }`}
            style={{
              width: PLAN_BOARD_LAYOUT_WIDTH,
              height: scale.height / scale.k,
              transform: `scale(${scale.k})`,
            }}
          />
        ) : null}
        {state === 'locked' ? (
          // The still behind frosted glass: nothing of the plan is under it to read.
          <span aria-hidden className="absolute inset-0 bg-white/40 backdrop-blur-[2px]" />
        ) : null}
      </div>
      {state === 'locked' ? (
        <Note lock>{words.locked}</Note>
      ) : state === 'gone' ? (
        <Note>{words.gone}</Note>
      ) : state === 'failed' ? (
        <Note>{words.failed}</Note>
      ) : null}
    </>
  );
}

// The plan's area and the frame's scale to it, measured as it is laid out and on each resize (never per frame).
function useAreaScale(
  ref: RefObject<HTMLDivElement | null>,
  framed: boolean,
): { k: number; height: number } | null {
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  useLayoutEffect(() => {
    const node = ref.current;
    if (!framed || !node) return;
    const read = () => {
      const width = node.offsetWidth;
      const height = node.offsetHeight;
      setSize((was) =>
        was && was.width === width && was.height === height ? was : { width, height },
      );
    };
    read();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(read);
    observer.observe(node);
    return () => observer.disconnect();
  }, [ref, framed]);
  if (!framed || !size || size.width <= 0 || size.height <= 0) return null;
  return { k: size.width / PLAN_BOARD_LAYOUT_WIDTH, height: size.height };
}
