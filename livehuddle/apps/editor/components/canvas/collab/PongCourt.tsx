'use client';

// The moving parts of a Ping-Pong game on one drawing (docs/specs/009-elements/social-pieces.md "A game", "The game
// panel"): both paddles and the ball, on a frame's grid (lib/table-games/pong-frame.ts). The table's face draws them
// over the table's art and the game panel over its own table seen from above; usePingPong's one loop moves both
// through their refs (drawPong), so a frame costs three attribute writes per drawing and never a React render.

import { useRef, type Ref, type RefObject } from 'react';
import { paddleLine, PONG, type Seat } from '@/lib/table-games/ping-pong';
import { paddleLength, type PongFrame } from '@/lib/table-games/pong-frame';
import type { PongSession } from '@/lib/table-games/pong-session';
import type { GamePlayer } from '@/lib/table-games/game-seats';

/** The paddle's thickness, on the grid. */
const PADDLE_W = 3;
/** The ball as drawn: a touch larger than the model's, so it reads at the canvas's zoom. */
const BALL_R = 2.4;
export const PONG_OFF = 'translate(-999 -999)';

export type PongRefs = {
  ball: RefObject<SVGGElement | null>;
  left: RefObject<SVGGElement | null>;
  right: RefObject<SVGGElement | null>;
};

/** One drawing's refs: the ball and both paddles. */
export function usePongRefs(): PongRefs {
  const ball = useRef<SVGGElement>(null);
  const left = useRef<SVGGElement>(null);
  const right = useRef<SVGGElement>(null);
  return { ball, left, right };
}

const at = (frame: PongFrame, along: number, side: number) => {
  const p = frame.at(along, side);
  return `translate(${p.x} ${p.y})`;
};

/** Move one drawing's ball and paddles to the session now; a drawing not on screen (its refs empty) costs nothing. */
export function drawPong(refs: PongRefs, frame: PongFrame, s: PongSession, now: number): void {
  if (!refs.ball.current && !refs.left.current && !refs.right.current) return;
  const b = s.ball(now);
  refs.ball.current?.setAttribute('transform', b ? at(frame, b.x, b.y) : PONG_OFF);
  refs.left.current?.setAttribute('transform', at(frame, paddleLine(0), s.paddle(0)));
  refs.right.current?.setAttribute('transform', at(frame, paddleLine(1), s.paddle(1)));
}

/** Both paddles (each only while its seat is held) and the ball, inside the drawing's svg. */
export function PongPieces({
  refs,
  frame,
  players,
  session,
}: {
  refs: PongRefs;
  frame: PongFrame;
  players: readonly [GamePlayer | null, GamePlayer | null];
  session: PongSession;
}) {
  const { ball, left, right } = refs;
  return (
    <>
      {players[0] ? (
        <Paddle
          ref={left}
          seat={0}
          player={players[0]}
          frame={frame}
          axis={session.paddle(0)}
        />
      ) : null}
      {players[1] ? (
        <Paddle
          ref={right}
          seat={1}
          player={players[1]}
          frame={frame}
          axis={session.paddle(1)}
        />
      ) : null}
      <g ref={ball} transform={PONG_OFF} data-pong-ball="">
        <ellipse cx={0} cy={3.4} rx={2.2} ry={0.9} fill="#0f172a" opacity={0.2} />
        <circle r={BALL_R} fill="#ffffff" stroke="#f59e0b" strokeWidth={0.9} />
      </g>
    </>
  );
}

function Paddle({
  ref,
  seat,
  player,
  frame,
  axis,
}: {
  ref: Ref<SVGGElement>;
  seat: Seat;
  player: GamePlayer;
  frame: PongFrame;
  axis: number;
}) {
  const length = paddleLength(frame, PONG.paddleHalf);
  const [w, h] = frame.across === 'y' ? [PADDLE_W, length] : [length, PADDLE_W];
  return (
    <g ref={ref} transform={at(frame, paddleLine(seat), axis)} data-pong-paddle={seat}>
      <rect
        x={-w / 2}
        y={-h / 2}
        width={w}
        height={h}
        rx={PADDLE_W / 2}
        fill={player.color}
        stroke="#ffffff"
        strokeWidth={0.8}
      />
    </g>
  );
}
