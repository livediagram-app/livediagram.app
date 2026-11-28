'use client';

// The Ping-Pong Table's game panel (docs/specs/009-elements/social-pieces.md "The game panel"): the table's one game
// opened large, centred over the dimmed canvas, so it plays in the Real 3D Space, where the table's model hides the
// game drawn on its face. A second drawing of the same session (PingPongGame hands it the refs its loop draws through,
// usePingPong), never a second game: the scoreboard, the table seen from above with both paddles and the ball, each
// end's seat (You, the player, or Waiting), and for a player the table as the paddle's control. Only the open panel
// reads the editor's context (a Viewer's line), so the tables on the canvas never re-render with it.

import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from 'react';
import { identityVars, IDENTITY_FILL } from '@livehuddle/ui';
import { useOptionalEditorContext } from '@/app/document/[id]/EditorContext';
import { framePointerAxis, type PongFrame } from '@/lib/table-games/pong-frame';
import type { PongSession, PongView } from '@/lib/table-games/pong-session';
import type { GamePlayer } from '@/lib/table-games/game-seats';
import { pingPongHeroArt } from './PingPongHeroArt';
import { PongPieces, type PongRefs } from './PongCourt';
import { Scoreboard } from './PongScoreboard';
import { holdSceneFrames } from '../real-3d/frame-end';
import { ReaderShell } from './ReaderShell';

type Players = readonly [GamePlayer | null, GamePlayer | null];

/** The line under the title: who plays, or how a game is won while a seat is empty. */
export function panelSubtitle([p0, p1]: Players): string {
  if (p0 && p1) return `${p0.self ? 'You' : p0.name} vs ${p1.self ? 'You' : p1.name}`;
  return 'Two players, first to 11';
}

/** The scoreboard's place while no game runs: a seat or both empty, or both held and getting ready. */
export function waitingText([p0, p1]: Players): string {
  return (p0 ? 1 : 0) + (p1 ? 1 : 0) === 1 ? 'Waiting for a Second Player' : 'Waiting for Players';
}

/** The hint under the seats, one line whatever the state, so the panel keeps its height. */
export function panelHint({
  mine,
  moving,
  viewer,
}: {
  mine: boolean;
  moving: boolean;
  viewer: boolean;
}): string {
  if (viewer) return 'Viewers Watch the Game';
  if (!mine) return 'Sit at an end of the table to play';
  if (!moving) return 'Motion is reduced, so this screen keeps the score only';
  return 'Move your paddle over the table, or with W and S';
}

export function PingPongPanel({
  refs,
  frame,
  view,
  players,
  session,
  mine,
  moving,
  onClose,
}: {
  refs: PongRefs;
  frame: PongFrame;
  view: PongView;
  players: Players;
  session: PongSession;
  /** You hold a seat as a player. */
  mine: boolean;
  /** Motion is full and the game draws a ball. */
  moving: boolean;
  onClose: () => void;
}) {
  const editor = useOptionalEditorContext();
  const viewer = editor?.can.level === 'view';
  const svg = useRef<SVGSVGElement>(null);
  // The Space behind the dim holds still while the panel is open, so the game has the screen's time; it moves on as
  // the panel closes.
  useEffect(() => holdSceneFrames(), []);
  const [p0, p1] = players;
  const game = p0 && p1 && view.status !== 'rest';
  const { grid, table } = frame;
  const follow = (e: ReactPointerEvent) => {
    const box = svg.current?.getBoundingClientRect();
    if (box) session.setAxis(framePointerAxis(frame, e, box));
  };
  return (
    <ReaderShell
      title="Ping-Pong"
      subtitle={panelSubtitle(players)}
      hero={pingPongHeroArt}
      onClose={onClose}
      widthClassName="max-w-[560px]"
      // Space and the paddle's keys are the game's: focus on the panel, never on Close.
      initialFocus="container"
      data-pong-panel=""
    >
      <div className="flex flex-col gap-3 px-4 pb-4 pt-3 sm:px-6">
        <div className="flex h-9 items-center justify-center">
          {game ? (
            <Scoreboard view={view} players={[p0, p1]} frame={frame} inline />
          ) : (
            <span
              role="status"
              data-pong-status="waiting"
              className="rounded-full border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold leading-none text-slate-700 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
            >
              <span className="text-optical-centre">{waitingText(players)}</span>
            </span>
          )}
        </div>
        <div className="relative">
          <svg
            ref={svg}
            viewBox={`0 0 ${grid.width} ${grid.height}`}
            className="block h-auto w-full overflow-visible"
            role="img"
            aria-label="The table"
            data-pong=""
            data-pong-across={frame.across}
          >
            <rect
              x={table.x}
              y={table.y}
              width={table.w}
              height={table.h}
              rx={2}
              fill="#15803d"
              stroke="#ffffff"
              strokeWidth={1.4}
            />
            <path
              d={`M${table.x} ${table.y + table.h / 2}H${table.x + table.w}`}
              stroke="#ffffff"
              strokeWidth={0.6}
              opacity={0.8}
            />
            <path
              d={`M${table.x + table.w / 2} ${table.y - 3}V${table.y + table.h + 3}`}
              stroke="#e2e8f0"
              strokeWidth={1.6}
              strokeLinecap="round"
            />
            {moving ? (
              <PongPieces refs={refs} frame={frame} players={players} session={session} />
            ) : null}
          </svg>
          {mine && moving ? (
            <div
              className="absolute inset-0 cursor-ns-resize touch-none"
              data-pong-control=""
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture?.(e.pointerId);
                follow(e);
              }}
              onPointerMove={follow}
            />
          ) : null}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <SeatChip player={p0} seat={0} />
          <SeatChip player={p1} seat={1} />
        </div>
        <p
          className="truncate text-center text-[13px] text-slate-500 dark:text-slate-400"
          data-pong-hint=""
        >
          {panelHint({ mine, moving, viewer })}
        </p>
      </div>
    </ReaderShell>
  );
}

// An end's seat: its player's name in their colour (You for your own), or Waiting while it is empty.
function SeatChip({ player, seat }: { player: GamePlayer | null; seat: 0 | 1 }) {
  const align = seat === 0 ? 'justify-self-start' : 'justify-self-end';
  if (!player)
    return (
      <span
        data-pong-seat={seat}
        className={`${align} rounded-full border border-dashed border-slate-300 px-3 py-1 text-sm text-slate-500 dark:border-slate-600 dark:text-slate-400`}
      >
        <span className="text-optical-centre">Waiting</span>
      </span>
    );
  return (
    <span
      data-pong-seat={seat}
      data-pong-seat-self={player.self ? '' : undefined}
      className={`${align} ${IDENTITY_FILL} max-w-full truncate rounded-full px-3 py-1 text-sm font-semibold`}
      style={identityVars(player.color)}
    >
      <span className="text-optical-centre">{player.self ? 'You' : player.name}</span>
    </span>
  );
}
