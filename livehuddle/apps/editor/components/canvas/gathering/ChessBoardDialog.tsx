'use client';

// The Chess Table's Board (docs/specs/009-elements/gathering-pieces.md "Chess Table"; blueprint "The editor"), loaded
// with lazy() from the table's face the first time it opens: the eight by eight board, whose turn it is, both players,
// the last move outlined and a king in check ringed, and how it ended. On your turn, a press on one of your pieces
// marks its legal moves and a press on one plays it; a pawn reaching the far rank asks what it becomes. Resign and
// New Game go as `piece-play` acts signed with your key, which the room checks for a Participant. Only this open view
// reads the editor's context, so the tables on the canvas never re-render with it.

import { useId, useRef, useState, type KeyboardEvent } from 'react';
import {
  applyPlayAct,
  boardEndLine,
  boardSideName,
  boardSquares,
  lastMoveSquares,
  piecePlayOf,
  sideToMove,
  squareName,
  squareOf,
  type BoardGame,
  type BoardRules,
  type PlayAct,
  type ShapeElement,
} from '@livehuddle/document';
import { Button } from '@liveworkspace/ui';
import { HeroDialogHeader } from '@liveworkspace/ui/dialog-hero';
import { Dialog } from '@liveworkspace/workbench/components/dialogs/Dialog';
import { useOptionalEditorContext } from '@/app/document/[id]/EditorContext';
import { selfSeat } from '@/lib/table-games/game-seats';
import { useGameSeats } from '@/lib/table-games/table-game-scene';
import { useMinuteNow } from '@/lib/minute-clock';
import { track } from '@/lib/telemetry';
import {
  checkedKing,
  mayStartNew,
  movesFrom,
  moveTarget,
  movingSide,
  pieceIsSide,
  resigningSide,
  squareLabel,
} from '@/lib/gathering/gathering-logic';
import { signingKeyOf } from '../collab/useNoteSigner';
import { chessHeroArt } from './gathering-hero-art';
import { BoardPiece } from './board-piece-art';

const newId = () => Math.random().toString(36).slice(2, 12);
/** The time an act is sent, read when it is pressed. */
const clock = () => Date.now();
const PROMOTIONS = [
  ['q', 'Queen'],
  ['r', 'Rook'],
  ['b', 'Bishop'],
  ['n', 'Knight'],
] as const;

/** The line under the title: whose turn, or how it ended. */
function turnLine(game: BoardGame): string {
  const end = boardEndLine(game);
  if (end) return end;
  // A new game says whose move it is too: the status line under the board asks a spectator to sit, never a sitter.
  const side = sideToMove(game);
  const who = game[side]?.name;
  return `${boardSideName(game.rules, side)} to move${who ? `: ${who}` : ''}.`;
}

export default function ChessBoardDialog({
  element,
  onClose,
}: {
  element: ShapeElement;
  onClose: () => void;
}) {
  const titleId = useId();
  const editor = useOptionalEditorContext();
  const level = editor?.can.level ?? 'view';
  const plays = level === 'edit' || level === 'participate';
  const key = plays ? signingKeyOf(editor) : null;
  const seats = useGameSeats(element.id, 2);
  const seat = plays ? selfSeat(seats) : null;
  const play = piecePlayOf(element, 'chess-table');
  const game = play.piece === 'board' ? play.game : null;
  const [picked, setPicked] = useState<string | null>(null);
  const [promoting, setPromoting] = useState<string[] | null>(null);
  const [focus, setFocus] = useState(0);
  const grid = useRef<HTMLDivElement>(null);

  // Cached by game object (board-game.ts), so a render reads it without a replay.
  const squares = game ? boardSquares(game) : [];
  // New Game's ten idle minutes, read on the shared minute clock.
  const now = useMinuteNow();
  if (!game) return null;
  const mine = movingSide(game, seat, key);
  const resignSide = resigningSide(game, seat, key);
  const canNew = mayStartNew(game, seat, key, now);
  const legal = picked ? movesFrom(game, picked) : [];
  const targets = new Map<string, string[]>();
  for (const m of legal) {
    const t = moveTarget(game, m);
    targets.set(t, [...(targets.get(t) ?? []), m]);
  }
  const last = lastMoveSquares(game);
  const check = checkedKing(game);
  const name = editor?.selfParticipant.name ?? '';

  const send = (act: PlayAct) => {
    if (!editor) return;
    editor.applyElementDelta(element.id, { kind: 'piece-play', act });
    // A game played to its end counts once, from the screen whose act ended it (spec "Telemetry").
    const after = applyPlayAct(play, act);
    if (after.piece === 'board' && after.game.end && !game.end)
      track('Canvas', 'Used', game.rules === 'chess' ? 'Chess' : 'Draughts');
  };
  const move = (m: string) => {
    if (!key) return;
    send({
      do: 'board-move',
      game: game.id,
      ply: game.moves.length,
      move: m,
      by: key,
      name,
      at: clock(),
    });
    setPicked(null);
    setPromoting(null);
  };
  const press = (sq: string) => {
    if (!mine) return;
    const piece = squares[squareOf(sq)] ?? '';
    const options = targets.get(sq);
    if (picked && options) {
      if (options.length > 1) setPromoting(options);
      else move(options[0]!);
      return;
    }
    // Your own piece picks it (again: drops it); anything else lets go.
    setPicked(pieceIsSide(game.rules, piece, mine) && picked !== sq ? sq : null);
    setPromoting(null);
  };
  const startNew = (rules: BoardRules) => {
    if (!key) return;
    send({ do: 'board-new', game: newId(), rules, by: key, at: clock() });
    setPicked(null);
  };

  // Shown with White (or Dark) at the bottom: a8 at the top left.
  const order = Array.from({ length: 64 }, (_, i) => (7 - Math.floor(i / 8)) * 8 + (i % 8));
  const onGridKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const step: Record<string, number> = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowUp: -8,
      ArrowDown: 8,
    };
    const d = step[e.key];
    if (d === undefined) return;
    e.preventDefault();
    const next = Math.min(63, Math.max(0, focus + d));
    setFocus(next);
    grid.current?.querySelectorAll<HTMLButtonElement>('button')[next]?.focus();
  };

  const player = (side: 'white' | 'black') => (
    <span className="flex min-w-0 items-center gap-1.5">
      <span
        aria-hidden
        className={`size-3 shrink-0 rounded-full border border-slate-400 ${
          side === 'white' ? 'bg-[#efe3c8]' : 'bg-[#5b3a24]'
        }`}
      />
      <span className="truncate">
        <span className="font-semibold">{boardSideName(game.rules, side)}</span>{' '}
        {/* Your own side reads You, as it did while you only sat there, never your name (QA 2026-11-30). */}
        {(game[side] && key && game[side]!.by === key ? 'You' : game[side]?.name) ??
          (seats[side === 'white' ? 0 : 1]?.name
            ? `${seats[side === 'white' ? 0 : 1]!.name} (seated)`
            : 'Open')}
      </span>
    </span>
  );

  return (
    <Dialog open onClose={onClose} titleId={titleId} size="md" initialFocus="container">
      <div
        onClick={(e) => e.stopPropagation()}
        onDoubleClick={(e) => e.stopPropagation()}
        data-chess-dialog={element.id}
      >
        <HeroDialogHeader
          art={chessHeroArt}
          titleId={titleId}
          title={game.rules === 'chess' ? 'Chess' : 'Draughts'}
          subtitle={turnLine(game)}
          onClose={onClose}
        />
        <div className="flex flex-col gap-3 p-4 sm:p-5">
          <div className="flex items-center justify-between gap-3 text-xs text-slate-600 dark:text-slate-300">
            {player('white')}
            {player('black')}
          </div>
          <div
            ref={grid}
            role="grid"
            aria-label="Board"
            onKeyDown={onGridKey}
            className="mx-auto grid aspect-square w-full min-w-[256px] max-w-[420px] grid-cols-8 overflow-hidden rounded-md border-2 border-[#5b3a24]"
          >
            {order.map((idx, i) => {
              const sq = squareName(idx);
              const piece = squares[idx] ?? '';
              const dark = (Math.floor(idx / 8) + (idx % 8)) % 2 === 0;
              const isTarget = targets.has(sq);
              const isLast = !!last && (last[0] === sq || last[1] === sq);
              return (
                <button
                  key={sq}
                  type="button"
                  role="gridcell"
                  tabIndex={i === focus ? 0 : -1}
                  aria-label={squareLabel(game, sq, piece, isTarget)}
                  aria-selected={picked === sq}
                  data-square={sq}
                  onFocus={() => setFocus(i)}
                  onClick={() => press(sq)}
                  className={`relative flex aspect-square items-center justify-center outline-none focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-600 ${
                    dark ? 'bg-[#8a5a33]' : 'bg-[#e8d2a6]'
                  } ${mine ? 'cursor-pointer' : 'cursor-default'}`}
                >
                  {isLast ? (
                    <span
                      aria-hidden
                      className="absolute inset-0 ring-2 ring-inset ring-amber-300/90"
                    />
                  ) : null}
                  {picked === sq ? (
                    <span aria-hidden className="absolute inset-0 bg-brand-500/35" />
                  ) : null}
                  {check === idx ? (
                    <span
                      aria-hidden
                      className="absolute inset-[8%] rounded-full ring-[3px] ring-red-600"
                    />
                  ) : null}
                  {piece ? <BoardPiece rules={game.rules} piece={piece} /> : null}
                  {isTarget ? (
                    <span
                      aria-hidden
                      data-legal=""
                      className={`absolute rounded-full ${piece ? 'inset-[6%] ring-[3px] ring-brand-600/80' : 'size-[28%] bg-brand-600/70'}`}
                    />
                  ) : null}
                </button>
              );
            })}
          </div>
          {promoting ? (
            <div role="group" aria-label="Promote to" className="flex justify-center gap-2">
              {PROMOTIONS.map(([letter, label]) => {
                const m = promoting.find((p) => p.endsWith(letter));
                return m ? (
                  <Button key={letter} variant="secondary" size="sm" onClick={() => move(m)}>
                    {label}
                  </Button>
                ) : null;
              })}
            </div>
          ) : null}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="min-h-5 text-xs text-slate-500 dark:text-slate-400" role="status">
              {!plays
                ? 'Watching. Viewers watch the game.'
                : mine
                  ? picked
                    ? 'Pick a marked square, or another piece.'
                    : 'Your move: pick a piece.'
                  : game.end
                    ? ''
                    : seat === null && !resignSide
                      ? 'Sit at the table to play.'
                      : 'Waiting for the other side.'}
            </p>
            <div className="flex gap-2">
              {resignSide ? (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    key &&
                    send({
                      do: 'board-resign',
                      game: game.id,
                      side: resignSide,
                      by: key,
                      at: clock(),
                    })
                  }
                >
                  Resign
                </Button>
              ) : null}
              {canNew ? (
                <>
                  <Button variant="secondary" size="sm" onClick={() => startNew('chess')}>
                    New Chess
                  </Button>
                  <Button variant="secondary" size="sm" onClick={() => startNew('draughts')}>
                    New Draughts
                  </Button>
                </>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </Dialog>
  );
}
