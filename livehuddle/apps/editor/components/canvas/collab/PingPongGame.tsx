'use client';

import {
  useCallback,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { pieceFacing, type ShapeElement } from '@livehuddle/document';
import { pieceControlProps } from '@/lib/piece-control';
import { pieceBubbleSide, pieceBubbleStyle } from '@/lib/piece-bubble-style';
import { framePointerAxis, panelPongFrame, pongFrame } from '@/lib/table-games/pong-frame';
import { PieceBubblePortal } from '../PieceBubbleLayer';
import { PingPongPanel } from './PingPongPanel';
import { drawPong, PongPieces, usePongRefs } from './PongCourt';
import { Scoreboard } from './PongScoreboard';
import { Overlay } from './SocialFaces';
import { usePieceOpenKeys } from './usePieceOpenKeys';
import { usePingPong } from './usePingPong';
import { useNearPingPong } from './useSocialPieces';
import { useTableGameCamera } from './useTableGameCamera';

// The Ping-Pong Table's game (docs/specs/009-elements/social-pieces.md "A game", "Controls", "Reduced motion", "The
// game panel"), over the table's art on the art's own grid: the ball and both paddles (PongCourt), moved each frame
// through refs by the game's loop (usePingPong), and the scoreboard beside the table, a pill in each player's colour.
// For you, while you play here, the table is your paddle's control: the pointer's or your finger's position over it
// moves your paddle. With a seat empty nothing is drawn and the art plays its resting rally (SocialArt). A turned
// table plays on the drawing its facing shows (lib/table-games/pong-frame.ts, docs/specs/009-elements/
// furniture-facing.md "Live faces"): on its side the ends are at the top and the bottom and the paddles move across.
//
// The Space draws in Real 3D, where the table's model hides this face, so the same game also plays in the game panel
// (PingPongPanel): while you sit or stand at the table its Play or Watch bubble shows for you, and a press on it (or
// Enter or Space) opens the panel. The panel is a second drawing of this table's one session, never a second game.

/** The panel's table, the same for every table: built once. */
const PANEL_FRAME = panelPongFrame();

export function PingPongGame({ element }: { element: ShapeElement }) {
  const facing = pieceFacing(element);
  const frame = useMemo(() => pongFrame(facing), [facing]);
  const onTable = usePongRefs();
  const inPanel = usePongRefs();
  const svg = useRef<SVGSVGElement>(null);
  const [open, setOpen] = useState(false);
  const draw = useCallback(
    (s: Parameters<typeof drawPong>[2], now: number) => {
      drawPong(onTable, frame, s, now);
      drawPong(inPanel, PANEL_FRAME, s, now);
    },
    [frame, onTable, inPanel],
  );
  const { view, seats, reduced, session, mine } = usePingPong(element.id, draw, frame.across, open);
  // On a small screen, sitting down to play brings the table close (social-pieces.md "On a small screen").
  useTableGameCamera(element, mine);
  // Standing or sitting at the table shows its bubble for you; Enter or Space open the panel while it shows.
  const near = useNearPingPong(element.id) || mine;
  usePieceOpenKeys(near && !open, () => setOpen(true));
  const [p0, p1] = seats;
  const players = [p0 ?? null, p1 ?? null] as const;
  const moving = view.status !== 'reduced' && !reduced;

  // Your paddle follows the pointer (mouse or pen hovering, a finger dragging) over the table.
  const follow = (e: ReactPointerEvent) => {
    const box = svg.current?.getBoundingClientRect();
    if (!box) return;
    session.setAxis(framePointerAxis(frame, e, box));
  };
  const { grid } = frame;
  return (
    <>
      {p0 && p1 && view.status !== 'rest' ? (
        <Overlay element={element}>
          {moving ? (
            <svg
              ref={svg}
              viewBox={`0 0 ${grid.width} ${grid.height}`}
              className="absolute inset-0 h-full w-full overflow-visible"
              aria-hidden
              data-pong=""
              data-pong-across={frame.across}
            >
              <PongPieces refs={onTable} frame={frame} players={players} session={session} />
            </svg>
          ) : null}
          {mine && moving ? (
            <div
              {...pieceControlProps}
              className={`pointer-events-auto absolute inset-0 touch-none ${frame.across === 'y' ? 'cursor-ns-resize' : 'cursor-ew-resize'}`}
              data-pong-control=""
              onPointerDown={(e) => {
                pieceControlProps.onPointerDown(e);
                e.currentTarget.setPointerCapture?.(e.pointerId);
                follow(e);
              }}
              onPointerMove={follow}
            />
          ) : null}
          <Scoreboard view={view} players={[p0, p1]} frame={frame} />
        </Overlay>
      ) : null}
      {near && !open ? (
        <PongBubble element={element} play={mine} onOpen={() => setOpen(true)} />
      ) : null}
      {open ? (
        <PingPongPanel
          refs={inPanel}
          frame={PANEL_FRAME}
          view={view}
          players={players}
          session={session}
          mine={mine}
          moving={moving}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </>
  );
}

// The table's bubble, for you alone while you sit or stand at it: Play Ping-Pong while you hold a seat as a player,
// else Watch Ping-Pong. Drawn over the characters (PieceBubblePortal), as the Arcade's Insert Coin is; its press is a
// piece control, so it never walks, selects or stands you up.
function PongBubble({
  element,
  play,
  onOpen,
}: {
  element: ShapeElement;
  play: boolean;
  onOpen: () => void;
}) {
  const label = play ? 'Play Ping-Pong' : 'Watch Ping-Pong';
  return (
    <PieceBubblePortal box={element}>
      <button
        type="button"
        aria-label={label}
        data-pong-press={play ? 'play' : 'watch'}
        {...pieceControlProps}
        onClick={(e) => {
          e.stopPropagation();
          onOpen();
        }}
        className={`lh-coin-bubble pointer-events-auto absolute cursor-pointer ${pieceBubbleSide('above')} whitespace-nowrap rounded-xl border-2 border-slate-800 bg-white px-2 py-1 text-center text-[10px] font-bold text-slate-800 shadow-md outline-none transition-colors hover:bg-emerald-50 focus-visible:ring-2 focus-visible:ring-brand-600 dark:border-slate-200 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800`}
        style={pieceBubbleStyle('above')}
      >
        {label}
      </button>
    </PieceBubblePortal>
  );
}
