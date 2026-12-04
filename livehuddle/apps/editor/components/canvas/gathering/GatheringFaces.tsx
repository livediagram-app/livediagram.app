'use client';

// The gathering pieces' live faces (docs/specs/009-elements/gathering-pieces.md): each piece's pill over it, drawn
// through the piece bubbles' host so it stands up over the piece in 3D and over anyone standing at it. The Chess
// Table's opens its Board for anyone (spectators watch), the Balloons' Celebrate sets them off and an Editor's
// Message sets what they say, the Karaoke Mic's Sing opens for whoever holds it and Stop ends the song, the Team
// Garden's shows its stage and takes a Water. The modals load with lazy() the first time one opens.

import { lazy, Suspense, useState } from 'react';
import {
  BURST_GAP_MS,
  boardSideName,
  GARDEN_STAGE_NAMES,
  gardenStage,
  gardenWilted,
  piecePlayOf,
  WATER_GAP_MS,
  type ShapeElement,
} from '@livehuddle/document';
import { pieceControlProps } from '@/lib/piece-control';
import { sendPieceDelta, usePieceEditor, useTimerTakePart } from '@/lib/timer-piece-controls';
import { useMicHolder } from '@/lib/gathering/mic-holders';
import { useWaitUntil } from '@/lib/gathering/use-wait-until';
import { useMinuteNow } from '@/lib/minute-clock';
import { useGameSeats } from '@/lib/table-games/table-game-scene';
import { selfSeat } from '@/lib/table-games/game-seats';
import { track } from '@/lib/telemetry';
import { PieceBubblePortal } from '../PieceBubbleLayer';

const ChessBoardDialog = lazy(() => import('./ChessBoardDialog'));
const KaraokeDialog = lazy(() => import('./KaraokeDialog'));
const BalloonsMessageDialog = lazy(() => import('./BalloonsMessageDialog'));

const newId = () => Math.random().toString(36).slice(2, 12);

/** Whether a kind has a gathering face. */
export function hasGatheringFace(kind: string): boolean {
  return (
    kind === 'chess-table' || kind === 'balloons' || kind === 'karaoke-mic' || kind === 'garden-bed'
  );
}

const PILL =
  'pointer-events-auto inline-flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-full border border-slate-300 bg-white/95 px-2 py-[2px] text-[10px] font-semibold text-slate-700 shadow-sm transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-brand-600 disabled:cursor-default disabled:opacity-70 dark:border-slate-600 dark:bg-slate-800/95 dark:text-slate-100 dark:hover:bg-slate-700';

/** The row of pills above a piece. */
function Pills({ element, children }: { element: ShapeElement; children: React.ReactNode }) {
  return (
    <PieceBubblePortal box={element}>
      <span
        data-gathering-pills={element.shape}
        className="absolute bottom-[calc(100%+4px)] left-1/2 flex -translate-x-1/2 gap-1"
      >
        {children}
      </span>
    </PieceBubblePortal>
  );
}

function Pill({
  label,
  onPress,
  disabled,
  children,
  ...rest
}: {
  label?: string;
  onPress: () => void;
  disabled?: boolean;
  children: React.ReactNode;
} & Record<`data-${string}`, string>) {
  return (
    <button
      type="button"
      className={PILL}
      aria-label={label}
      disabled={disabled}
      {...pieceControlProps}
      {...rest}
      onClick={(e) => {
        e.stopPropagation();
        onPress();
      }}
    >
      {children}
    </button>
  );
}

export function GatheringFace({ element }: { element: ShapeElement }) {
  switch (element.shape) {
    case 'chess-table':
      return <ChessTableFace element={element} />;
    case 'balloons':
      return <BalloonsFace element={element} />;
    case 'karaoke-mic':
      return <KaraokeMicFace element={element} />;
    case 'garden-bed':
      return <GardenBedFace element={element} />;
    default:
      return null;
  }
}

// --- Chess Table -----------------------------------------------------------------------------------------------

function ChessTableFace({ element }: { element: ShapeElement }) {
  const [opened, setOpened] = useState(false);
  const play = piecePlayOf(element, 'chess-table');
  const game = play.piece === 'board' ? play.game : null;
  const seats = useGameSeats(element.id, 2);
  const sitting = selfSeat(seats) !== null;
  // Taking a seat to play opens the board on its own (spec "The Board"); closed while seated, it stays closed until
  // you sit again.
  const [dismissed, setDismissed] = useState(false);
  const [wasSitting, setWasSitting] = useState(sitting);
  if (wasSitting !== sitting) {
    setWasSitting(sitting);
    setDismissed(false);
  }
  const open = opened || (sitting && !dismissed);
  const setOpen = (on: boolean) => {
    setOpened(on);
    if (!on && sitting) setDismissed(true);
  };
  if (!game) return null;
  const names = [game.white?.name, game.black?.name].filter(Boolean).join(' v ');
  const title = game.rules === 'chess' ? 'Chess' : 'Draughts';
  return (
    <>
      <Pills element={element}>
        <Pill
          label={`Open the board: ${title}${names ? `, ${names}` : ''}`}
          onPress={() => setOpen(true)}
          data-chess-pill=""
        >
          <span aria-hidden>{game.rules === 'chess' ? '♞︎' : '●'}</span>
          {title}
          {names ? <span className="max-w-[140px] truncate font-normal">{names}</span> : null}
          {game.end ? null : game.moves.length > 0 ? (
            <span className="font-normal text-slate-500 dark:text-slate-400">
              · {boardSideName(game.rules, game.moves.length % 2 === 0 ? 'white' : 'black')} to move
            </span>
          ) : null}
        </Pill>
      </Pills>
      {open ? (
        <Suspense fallback={null}>
          <ChessBoardDialog element={element} onClose={() => setOpen(false)} />
        </Suspense>
      ) : null}
    </>
  );
}

// --- Balloons --------------------------------------------------------------------------------------------------

function BalloonsFace({ element }: { element: ShapeElement }) {
  const takePart = useTimerTakePart();
  const isEditor = usePieceEditor();
  const [editing, setEditing] = useState(false);
  const play = piecePlayOf(element, 'balloons');
  const lastAt = play.piece === 'balloons' && play.seq > 0 ? play.at : -Infinity;
  // Celebrate may be pressed again ten seconds after a burst: one timer re-renders it when the gap is over.
  const wait = useWaitUntil(lastAt + BURST_GAP_MS);
  if (!takePart) return null;
  const celebrate = () => {
    const at = Date.now();
    if (sendPieceDelta(element.id, { do: 'celebrate', id: newId(), at }))
      track('Canvas', 'Used', 'Celebrate');
  };
  return (
    <>
      <Pills element={element}>
        <Pill onPress={celebrate} disabled={wait} data-celebrate-pill="">
          <span aria-hidden>{'✨'}</span>
          Celebrate
        </Pill>
        {isEditor ? (
          <Pill
            label="Set the balloons' message"
            onPress={() => setEditing(true)}
            data-message-pill=""
          >
            Message
          </Pill>
        ) : null}
      </Pills>
      {editing ? (
        <Suspense fallback={null}>
          <BalloonsMessageDialog element={element} onClose={() => setEditing(false)} />
        </Suspense>
      ) : null}
    </>
  );
}

// --- Karaoke Mic -----------------------------------------------------------------------------------------------

function KaraokeMicFace({ element }: { element: ShapeElement }) {
  const takePart = useTimerTakePart();
  const holder = useMicHolder(element.id);
  const [open, setOpen] = useState(false);
  const play = piecePlayOf(element, 'karaoke-mic');
  const singing = play.piece === 'karaoke' && !!play.song;
  // Holding the mic, an Editor or a Participant opens Sing; Stop ends the song.
  if (holder !== 'self' || !takePart) return null;
  return (
    <>
      <Pills element={element}>
        {singing ? (
          <Pill
            onPress={() => sendPieceDelta(element.id, { do: 'karaoke-stop' })}
            data-stop-pill=""
          >
            <span aria-hidden>{'■'}</span>
            Stop
          </Pill>
        ) : (
          <Pill onPress={() => setOpen(true)} data-sing-pill="">
            <span aria-hidden>{'♪'}</span>
            Sing
          </Pill>
        )}
      </Pills>
      {open ? (
        <Suspense fallback={null}>
          <KaraokeDialog element={element} onClose={() => setOpen(false)} />
        </Suspense>
      ) : null}
    </>
  );
}

// --- Team Garden -----------------------------------------------------------------------------------------------

function GardenBedFace({ element }: { element: ShapeElement }) {
  const takePart = useTimerTakePart();
  const play = piecePlayOf(element, 'garden-bed');
  const garden = play.piece === 'garden' ? play : null;
  const lastWater = garden?.lastWater ?? 0;
  // Watered just now until its ten minutes are up: one timer re-renders it then.
  const watered = useWaitUntil(lastWater > 0 ? lastWater + WATER_GAP_MS : 0);
  // Wilting is a week's matter: the shared minute clock is fine enough.
  const minute = useMinuteNow();
  if (!garden) return null;
  const stage = GARDEN_STAGE_NAMES[gardenStage(garden.minutes)];
  const wilted = garden.lastVisit > 0 && gardenWilted(garden.lastVisit, minute);
  const water = () => {
    const at = Date.now();
    if (sendPieceDelta(element.id, { do: 'garden-water', id: newId(), at }))
      track('Canvas', 'Used', 'WaterGarden');
  };
  return (
    <Pills element={element}>
      <span
        className="pointer-events-none inline-flex items-center rounded-full bg-emerald-50/95 px-2 py-[2px] text-[10px] font-semibold text-emerald-800 shadow-sm dark:bg-emerald-950/90 dark:text-emerald-200"
        data-garden-stage={stage}
      >
        <span className="text-optical-line">{wilted ? `${stage}, wilting` : stage}</span>
      </span>
      {takePart ? (
        <Pill onPress={water} disabled={watered} data-water-pill="">
          {watered ? 'Watered just now' : 'Water'}
        </Pill>
      ) : null}
    </Pills>
  );
}
