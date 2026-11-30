'use client';

// An app board's live face (docs/specs/009-elements/app-boards.md; team-pieces.md "Plan Board"), laid over its
// whiteboard art: the header's app mark and the board's name, and over the art's still, the chosen file's own read-only
// frame, minted with this viewer's own access, laid out at PLAN_BOARD_LAYOUT_WIDTH and scaled to the board. With no
// file chosen the face shows the app's logo, as an idle Screen shows the liveworkspace one, flat and in Real 3D. Live by the
// plan's own pushes, never polled; it holds one of the page's few live places (useLiveEmbedSlot) only while on screen.
// A viewer who can't open the file sees the still frosted, a lock and Locked <File>: the board keeps no name, so
// nothing of the file reaches them. Pressing it opens the file large in the Screen's file overlay; pressing an idle one, an
// Editor opens Show on the <Board> to make or attach its file (app-boards.md "The face"). In Real 3D the frame, or the
// still with its lock, is laid on the board's face on its wall instead (WallScreenSlot); the flat face stays hidden.
import { useLayoutEffect, useRef, useState, useSyncExternalStore, type RefObject } from 'react';
import {
  APP_BOARD_APP,
  appBoardFile,
  isAppBoardShape,
  OFFICE_ART,
  PLAN_BOARD_AREA,
  PLAN_BOARD_HEADER,
  TEAM_UTILITY_TONES,
  type AppBoardKind,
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
import {
  ScreenFileOverlayPanel,
  ScreenSourcePanel,
} from '@/components/dialogs/screen-source-panel';
import { openScreenPicker } from '@/lib/office/screen-picker-store';
import { usePieceEditor } from '@/lib/timer-piece-controls';
import { track } from '@/lib/telemetry';
import { SCREEN_FRAME_SANDBOX } from './ScreenFileFace';
import { Overlay } from './SocialFaces';
import { appBoardWords, type AppBoardWords } from './app-board-words';
import { useWallScreenSlotted, WallScreenSlot } from './WallScreenSlot';

/** The width a board lays its file out at before it is scaled down to the board (team-pieces.md "Plan Board"). */
export const PLAN_BOARD_LAYOUT_WIDTH = 800;

const LockGlyph = lucideGlyph(lucideLock, 14);
const WallLockGlyph = lucideGlyph(lucideLock, 30);
/** How much larger the note is on the 3D wall's page than on the flat board. */
const WALL_NOTE_SCALE = 2.2;
const NEVER_CHANGES = () => () => {};
const isFramed = () => window.parent !== window;
const preloadOverlay = () => void ScreenFileOverlayPanel.preload();
const preloadChooser = () => void ScreenSourcePanel.preload();
const art = OFFICE_ART['plan-board'].front;
const pct = (v: number, of: number) => `${(v / of) * 100}%`;
// Type sized to the board's width (the face's container), so a board drawn larger keeps its proportions.
const cq = (px: number) => `${(px / art.width) * 100}cqw`;

/** What the face says: the file's frame state in words, never its name. */
export function appBoardState(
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

/** The Plan Board's state words, as before the other boards came (plan-board.test.tsx). */
export const planBoardState = appBoardState;

export function AppBoardFace({ element }: { element: ShapeElement }) {
  const kind: AppBoardKind = isAppBoardShape(element.shape) ? element.shape : 'plan-board';
  const words = appBoardWords(kind);
  const file = appBoardFile(element);
  const [reading, setReading] = useState(false);
  if (reading && !file) setReading(false);
  // No editor context here (a face never re-renders with the editor): only whether the session is an Editor's, one
  // boolean, so an Editor's press on an idle board opens its dialog (the menu's Choose) to make or attach a file.
  const editor = usePieceEditor();
  const open = file
    ? () => {
        track('Canvas', 'Used', words.openEvent);
        setReading(true);
      }
    : editor
      ? () => {
          track('Canvas', 'Used', 'BoardChoose');
          openScreenPicker(element.id, 'file');
        }
      : undefined;
  const press = usePressWithoutDrag(open);
  const label = file ? `Open the ${words.heading}` : words.pressChoose;
  return (
    <Overlay element={element}>
      <div className="absolute inset-0" style={{ containerType: 'size' }}>
        {file ? (
          <LiveFile
            key={`${file.liveItem.itemId}:${file.liveTab?.id ?? ''}`}
            file={file}
            paused={reading}
            elementId={element.id}
            kind={kind}
            words={words}
          />
        ) : (
          <IdleBoard elementId={element.id} kind={kind} words={words} />
        )}
        {open ? (
          <HoverCard
            title={label}
            description={
              file ? `Opens the ${words.fileWord} large, read-only` : words.pressChooseLine
            }
            className="pointer-events-auto absolute inset-0"
          >
            <button
              type="button"
              aria-label={label}
              {...press}
              onPointerEnter={file ? preloadOverlay : preloadChooser}
              onFocus={file ? preloadOverlay : preloadChooser}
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

// No file chosen (app-boards.md "The face"): the app's logo, its mark over its name, centred on the white face under
// the header strip, the same for everyone. In Real 3D the same logo is laid on the board's face as its page.
function IdleBoard({
  elementId,
  kind,
  words,
}: {
  elementId: string;
  kind: AppBoardKind;
  words: AppBoardWords;
}) {
  const a = PLAN_BOARD_AREA;
  return (
    <>
      <WallScreenSlot
        elementId={elementId}
        width={PLAN_BOARD_LAYOUT_WIDTH}
        show
        background={T.face}
      >
        <AppLogo kind={kind} words={words} />
      </WallScreenSlot>
      <Header kind={kind} words={words} />
      <div
        role="img"
        aria-label={words.nothingYet}
        data-app-board-idle={APP_BOARD_APP[kind]}
        className="absolute"
        style={{
          left: pct(a.x, art.width),
          top: pct(a.y, art.height),
          width: pct(a.w, art.width),
          height: pct(a.h, art.height),
        }}
      >
        <AppLogo kind={kind} words={words} />
      </div>
    </>
  );
}

// The app's logo: its mark over its name, sized to its own box (the flat board's area, or the 3D wall's page) by the
// box's shorter side, so it always sits whole inside the face whatever the board's size, shape or wall (QA 2026-11-30:
// sized by the board's width it overflowed the 3D page, its name cut off or running down the face).
function AppLogo({ kind, words }: { kind: AppBoardKind; words: AppBoardWords }) {
  return (
    <div aria-hidden className="absolute inset-0" style={{ containerType: 'size' }}>
      <div
        className="flex h-full w-full flex-col items-center justify-center"
        style={{ gap: '5cqmin' }}
      >
        <AppBrandMark
          app={APP_BOARD_APP[kind]}
          className="shrink-0"
          style={{ width: '42cqmin', height: '42cqmin' }}
        />
        <span
          className="whitespace-nowrap font-semibold leading-none tracking-tight text-slate-600"
          style={{ fontSize: '13cqmin' }}
        >
          {words.app}
        </span>
      </div>
    </div>
  );
}

// The header strip: the app's mark and the board's name, never the file's name.
function Header({
  kind,
  words,
  live = false,
}: {
  kind: AppBoardKind;
  words: AppBoardWords;
  live?: boolean;
}) {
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
        app={APP_BOARD_APP[kind]}
        className="shrink-0"
        style={{ width: cq(13), height: cq(13) }}
      />
      <span className="truncate">{words.heading}</span>
      {live ? <LiveDot words={words} /> : null}
    </div>
  );
}

function LiveDot({ words }: { words: AppBoardWords }) {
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

// A line over the still: why there is no file on it. `fill`: over the whole of its container (the 3D wall's page,
// which is the area alone), else over the board's area. On the wall it is drawn WALL_NOTE_SCALE times larger, so it
// reads from across the room at the 3D view's default zoom (a pill sized for the flat board was a speck there).
function Note({
  children,
  lock = false,
  fill = false,
}: {
  children: string;
  lock?: boolean;
  fill?: boolean;
}) {
  const a = PLAN_BOARD_AREA;
  const k = fill ? WALL_NOTE_SCALE : 1;
  return (
    <div
      className="absolute flex items-center justify-center"
      style={
        fill
          ? { inset: 0 }
          : {
              left: pct(a.x, art.width),
              top: pct(a.y, art.height),
              width: pct(a.w, art.width),
              height: pct(a.h, art.height),
            }
      }
    >
      <span
        role="status"
        data-plan-board-note=""
        className="flex items-center rounded-full bg-white/90 font-semibold text-slate-700 shadow-sm ring-1 ring-slate-200"
        style={{
          gap: cq(3 * k),
          padding: `${cq(3 * k)} ${cq(8 * k)}`,
          fontSize: cq(9 * k),
        }}
      >
        {lock ? fill ? <WallLockGlyph /> : <LockGlyph /> : null}
        {children}
      </span>
    </div>
  );
}

const T = TEAM_UTILITY_TONES;
const STILL_CARDS = [3, 2, 4] as const;

// The still drawn as the page (the 3D wall's, under a lock or a note): the Plan Board's three blank columns of blank
// cards in the whiteboard's greys, as the flat art and the model draw it, the same for every plan; every other board's
// still is its plain face (the slot's own background).
function PlanStill() {
  return (
    <div aria-hidden className="absolute inset-0 flex" style={{ gap: cq(8), padding: cq(6) }}>
      {STILL_CARDS.map((cards, c) => (
        <div
          key={c}
          className="flex min-w-0 flex-1 flex-col overflow-hidden"
          style={{ background: T.column, borderRadius: cq(4), gap: cq(6), padding: cq(5) }}
        >
          <span
            className="block shrink-0"
            style={{ width: '45%', height: cq(5), borderRadius: cq(2.5), background: T.card }}
          />
          {Array.from({ length: cards }, (_, k) => (
            <span
              key={k}
              className="block shrink-0"
              style={{ height: cq(20), borderRadius: cq(3), background: T.card }}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

function LiveFile({
  file,
  paused,
  elementId,
  kind,
  words,
}: {
  file: ScreenFile;
  paused: boolean;
  elementId: string;
  kind: AppBoardKind;
  words: AppBoardWords;
}) {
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
    // Laid out by the board's 800 px, never a touch phone's list, and white as the whiteboard is in any light
    // (team-pieces.md "Can open the plan, board on screen"). Opened large, the overlay follows the device and theme.
    frameLayout: true,
    colourScheme: 'light',
  });
  const done = settledWithoutFrame(frame);
  if (done !== settled) setSettled(done);
  const state = appBoardState(file, frame);
  const slotted = useWallScreenSlotted(elementId);
  const scale = useAreaScale(rootRef, frame.state === 'live' && !slotted);
  const a = PLAN_BOARD_AREA;
  const note =
    state === 'locked'
      ? words.locked
      : state === 'gone'
        ? words.gone
        : state === 'failed'
          ? words.failed
          : null;
  return (
    <>
      {/* In Real 3D: the frame once it is live (shown as it is ready), or the still with why there is no plan. */}
      {frame.state === 'live' || note ? (
        <WallScreenSlot
          elementId={elementId}
          width={PLAN_BOARD_LAYOUT_WIDTH}
          show={state === 'live' || note !== null}
          background={T.face}
        >
          {frame.state === 'live' ? (
            <iframe
              ref={frameRef}
              src={frame.src}
              title={words.heading}
              tabIndex={-1}
              aria-hidden
              sandbox={SCREEN_FRAME_SANDBOX}
              referrerPolicy="no-referrer"
              className="pointer-events-none absolute left-0 top-0 h-full w-full border-0 bg-white"
            />
          ) : kind === 'plan-board' ? (
            <PlanStill />
          ) : null}
          {state === 'locked' ? (
            <span aria-hidden className="absolute inset-0 bg-white/40 backdrop-blur-[2px]" />
          ) : null}
          {note ? (
            <Note fill lock={state === 'locked'}>
              {note}
            </Note>
          ) : null}
        </WallScreenSlot>
      ) : null}
      <Header kind={kind} words={words} live={state === 'live'} />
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
      {note ? <Note lock={state === 'locked'}>{note}</Note> : null}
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
