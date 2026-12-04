'use client';

// A Ping-Pong game's scoreboard (docs/specs/009-elements/social-pieces.md "A game", "The game panel"): above the table
// on its art, or in the game panel's row above its table. Ready, the score in each player's colour, Motion Reduced, or
// the win.

import { IDENTITY_FILL, identityVars } from '@livehuddle/ui';
import type { Seat } from '@/lib/table-games/ping-pong';
import type { PongFrame } from '@/lib/table-games/pong-frame';
import type { PongView } from '@/lib/table-games/pong-session';
import type { GamePlayer } from '@/lib/table-games/game-seats';

const pct = (v: number, of: number) => `${(v / of) * 100}%`;

const NEUTRAL =
  'rounded-full border border-slate-300 bg-white/95 text-slate-700 dark:border-slate-600 dark:bg-slate-800/95 dark:text-slate-100';

/** What the scoreboard says, for a screen reader and the tests. */
export function scoreboardText(view: PongView, players: readonly [GamePlayer, GamePlayer]): string {
  switch (view.status) {
    case 'ready':
      return 'Ready';
    case 'reduced':
      return 'Motion Reduced';
    case 'won': {
      const p = players[view.winner ?? 0];
      return p.self ? 'You Win' : `${p.name} Wins`;
    }
    default: {
      const [l, r] = view.score ?? [0, 0];
      return `${players[0].name} ${l}, ${players[1].name} ${r}`;
    }
  }
}

// Above the table, in the middle, clear of both players' heads at its ends; on a table turned onto its side, whose
// ends are its top and bottom, beside it at the net. Each player's points sit nearest their own end. `inline`, in the
// game panel's own row above its table, at the panel's type size.
export function Scoreboard({
  view,
  players,
  frame,
  inline = false,
}: {
  view: PongView;
  players: readonly [GamePlayer, GamePlayer];
  frame: PongFrame;
  inline?: boolean;
}) {
  const text = scoreboardText(view, players);
  const { grid, table } = frame;
  const onSide = frame.across === 'x';
  const place = inline
    ? 'whitespace-nowrap'
    : onSide
      ? 'absolute -translate-y-1/2 whitespace-nowrap'
      : 'absolute left-1/2 -translate-x-1/2 -translate-y-full whitespace-nowrap';
  const style = inline
    ? undefined
    : onSide
      ? {
          left: pct(table.x + table.w + 4, grid.width),
          top: pct(table.y + table.h / 2, grid.height),
        }
      : { top: pct(table.y - 3, grid.height) };
  const pointSize = inline
    ? 'min-w-[40px] px-3 py-1.5 text-base'
    : 'min-w-[18px] px-1.5 py-[2px] text-[10px]';
  const pillSize = inline ? 'text-sm' : 'text-[9px]';
  const pillPad = inline ? 'px-3 py-1.5' : 'px-2 py-[3px]';
  if (view.status === 'play') {
    const [l, r] = view.score ?? [0, 0];
    // Screen order: the left seat's end is the left (the top on its side), or the right on a table seen from behind.
    const order: Seat[] = frame.at(0, 0).x > frame.at(1, 0).x ? [1, 0] : [0, 1];
    const points = [l, r];
    return (
      <div
        className={`${place} flex gap-px shadow-sm ${onSide ? 'flex-col' : ''}`}
        style={style}
        role="status"
        data-pong-score={`${l}-${r}`}
      >
        <span className="sr-only">{text}</span>
        {order.map((seat, i) => (
          <span
            key={seat}
            aria-hidden
            data-pong-points={seat}
            className={`${IDENTITY_FILL} ${pointSize} text-center font-bold tabular-nums leading-none ${i === 0 ? (onSide ? 'rounded-t-full' : 'rounded-l-full') : onSide ? 'rounded-b-full' : 'rounded-r-full'}`}
            style={identityVars(players[seat].color)}
          >
            {points[seat]}
          </span>
        ))}
      </div>
    );
  }
  const winner = view.status === 'won' ? players[view.winner ?? 0] : null;
  return (
    <div
      className={`${place} ${pillSize} font-semibold leading-none shadow-sm ${winner ? `${IDENTITY_FILL} rounded-full ${pillPad}` : `${NEUTRAL} ${inline ? pillPad : 'px-2 py-[2px]'}`}`}
      style={winner ? { ...style, ...identityVars(winner.color) } : style}
      role="status"
      data-pong-status={view.status}
      data-pong-score={view.score ? `${view.score[0]}-${view.score[1]}` : undefined}
    >
      {text}
    </div>
  );
}
