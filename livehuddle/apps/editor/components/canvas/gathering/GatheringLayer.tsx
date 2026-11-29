'use client';

// The gathering pieces' shared moments on each screen (docs/specs/009-elements/gathering-pieces.md; blueprint "The
// editor"), mounted once in the characters' layer: a crowd round the Balloons sets them off, a burst seen arriving
// shows the banner and plays the confetti, a watering seen arriving plays the drops, the Team Garden counts this
// screen's minutes, and a Karaoke Mic's song shows on the nearest Screen while its singer holds it. Everything here is
// worked out from the stored state, the coarse copy and the clock: nothing is sent per frame.

import { memo, useEffect, useMemo, useRef, useState } from 'react';
import {
  BALLOON_MESSAGE_MAX,
  karaokeAt,
  piecePlayOf,
  type Element,
  type KaraokeSong,
  type ShapeElement,
} from '@livehuddle/document';
import { useNow } from '@liveworkspace/workbench/hooks/ui/useNow';
import { prefersReducedMotion } from '@liveworkspace/workbench/lib/motion-preference';
import { MOMENT_MS, playMoment } from '@/lib/piece-moments';
import { sendPieceDelta } from '@/lib/timer-piece-controls';
import { track } from '@/lib/telemetry';
import {
  BANNER_MS,
  crowdBursts,
  GARDEN_FLUSH_MS,
  lyricsScreen,
} from '@/lib/gathering/gathering-logic';
import { micHolder, setMicHolders } from '@/lib/gathering/mic-holders';
import { useWaitUntil } from '@/lib/gathering/use-wait-until';
import { PieceBubblePortal } from '../PieceBubbleLayer';

type Point = { x: number; y: number };
type Walker = { x: number; y: number; seatedOn?: string | null };

const MINUTE = 60_000;
const newId = () => Math.random().toString(36).slice(2, 12);

/** The gathering pieces and Screens on the tab, sorted by kind. */
function piecesOf(elements: readonly Element[]) {
  const balloons: ShapeElement[] = [];
  const mics: ShapeElement[] = [];
  const gardens: ShapeElement[] = [];
  const screens: ShapeElement[] = [];
  for (const el of elements) {
    if (el.type !== 'shape') continue;
    if (el.shape === 'balloons') balloons.push(el);
    else if (el.shape === 'karaoke-mic') mics.push(el);
    else if (el.shape === 'garden-bed') gardens.push(el);
    else if (el.shape === 'screen') screens.push(el);
  }
  return { balloons, mics, gardens, screens };
}

/** Memoised on its plain props: your feet come from the coarse copy, so a step between its updates renders nothing. */
export const GatheringLayer = memo(function GatheringLayer({
  active,
  elements,
  selfX,
  selfY,
  selfOn: seatedOn,
  peers,
  takePart,
}: {
  /** In Avatar mode: the crowd and the mic are read only while you walk. */
  active: boolean;
  elements: readonly Element[];
  selfX: number | null;
  selfY: number | null;
  selfOn: string | null;
  peers: readonly { avatar: Walker }[];
  takePart: boolean;
}) {
  const pieces = useMemo(() => piecesOf(elements), [elements]);
  const { balloons, mics, gardens, screens } = pieces;

  // --- Balloons: the crowd -------------------------------------------------------------------------------------
  const crowded = useRef(new Map<string, boolean>());
  const sx = selfX;
  const sy = selfY;
  useEffect(() => {
    if (!active || balloons.length === 0) return;
    const feet: Point[] = peers.map((p) => p.avatar);
    if (sx !== null && sy !== null) feet.push({ x: sx, y: sy });
    const now = Date.now();
    const bunches = balloons.map((b) => {
      const play = piecePlayOf(b, 'balloons');
      return { ...b, lastBurst: play.piece === 'balloons' && play.seq > 0 ? play.at : -Infinity };
    });
    // The first screen of an Editor or a Participant that sees the crowd sends the burst (spec "Gathering").
    for (const id of crowdBursts(bunches, feet, crowded.current, now))
      if (takePart && sendPieceDelta(id, { do: 'celebrate', id: newId(), at: now }))
        track('Canvas', 'Used', 'Celebrate');
  }, [active, balloons, peers, sx, sy, takePart]);

  // --- Bursts and waterings seen arriving ----------------------------------------------------------------------
  // Each bunch's burst number as last seen: one that rises shows its banner. First sight only records it, so a late
  // joiner never replays an old burst. Worked out as the board changes, in render, so nothing waits a frame.
  const seqs = useMemo(() => {
    const out = new Map<string, number>();
    for (const b of balloons) {
      const play = piecePlayOf(b, 'balloons');
      out.set(b.id, play.piece === 'balloons' ? play.seq : 0);
    }
    return out;
  }, [balloons]);
  const [seenSeqs, setSeenSeqs] = useState(seqs);
  const [fresh, setFresh] = useState<ReadonlyMap<string, number>>(new Map());
  if (seenSeqs !== seqs) {
    setSeenSeqs(seqs);
    const rose = [...seqs].filter(([id, seq]) => {
      const was = seenSeqs.get(id);
      return was !== undefined && seq > was;
    });
    if (rose.length > 0) setFresh(new Map([...fresh, ...rose]));
  }
  // The 3D answer to each: the confetti, or a watering's drops. Played, never stored, so nothing re-renders for it.
  const played = useRef(new Map<string, number>());
  useEffect(() => {
    const now = Date.now();
    const play = (id: string, mark: number, kind: 'balloons' | 'garden-bed') => {
      const was = played.current.get(id);
      played.current.set(id, mark);
      if (was !== undefined && mark > was && !prefersReducedMotion())
        playMoment(id, 1, MOMENT_MS[kind], now);
    };
    for (const [id, seq] of seqs) play(id, seq, 'balloons');
    for (const g of gardens) {
      const p = piecePlayOf(g, 'garden-bed');
      play(g.id, p.piece === 'garden' ? p.lastWater : 0, 'garden-bed');
    }
  }, [seqs, gardens]);

  // --- Team Garden: this screen's minutes ----------------------------------------------------------------------
  const gardenIds = useMemo(() => gardens.map((g) => g.id).join(' '), [gardens]);
  useEffect(() => {
    if (!takePart || gardenIds === '') return;
    let counted = 0;
    // A minute counts while the tab is open and visible; ten of them go out together, once every ten minutes.
    const t = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
      counted++;
      if (counted * MINUTE < GARDEN_FLUSH_MS) return;
      const minutes = counted;
      counted = 0;
      const at = Date.now();
      for (const id of gardenIds.split(' '))
        sendPieceDelta(id, { do: 'garden-visit', id: newId(), minutes, at });
    }, MINUTE);
    return () => clearInterval(t);
  }, [takePart, gardenIds]);

  // --- Karaoke Mic: who holds it, and its lyrics --------------------------------------------------------------
  const selfOn = active ? seatedOn : null;
  const holders = useMemo(() => {
    const out = new Map<string, 'self' | 'other'>();
    for (const m of mics) {
      if (selfOn === m.id) out.set(m.id, 'self');
      else if (peers.some((p) => p.avatar.seatedOn === m.id)) out.set(m.id, 'other');
    }
    return out;
  }, [mics, peers, selfOn]);
  useEffect(() => setMicHolders(holders), [holders]);
  useEffect(() => () => setMicHolders(new Map()), []);
  // Walking off the mic ends your song (spec "Singing").
  const held = useRef<string | null>(null);
  useEffect(() => {
    const was = held.current;
    held.current = selfOn && mics.some((m) => m.id === selfOn) ? selfOn : null;
    if (!was || was === held.current) return;
    const mic = mics.find((m) => m.id === was);
    const play = mic ? piecePlayOf(mic, 'karaoke-mic') : null;
    if (play?.piece === 'karaoke' && play.song && micHolder(was) !== 'other')
      sendPieceDelta(was, { do: 'karaoke-stop' });
  }, [selfOn, mics]);

  const songs = useMemo(() => {
    const out: { mic: ShapeElement; song: KaraokeSong; startedAt: number }[] = [];
    for (const m of mics) {
      const play = piecePlayOf(m, 'karaoke-mic');
      // A song left with nobody at the mic shows nothing.
      if (play.piece === 'karaoke' && play.song && holders.has(m.id))
        out.push({ mic: m, song: play.song, startedAt: play.startedAt });
    }
    return out;
  }, [mics, holders]);
  return (
    <>
      {balloons.map((b) => {
        const seq = fresh.get(b.id);
        if (seq === undefined) return null;
        const play = piecePlayOf(b, 'balloons');
        const message =
          (play.piece === 'balloons' && play.message?.slice(0, BALLOON_MESSAGE_MAX)) ||
          'Celebrate!';
        return <BalloonBanner key={`${b.id}:${seq}`} box={b} message={message} />;
      })}
      {songs.map(({ mic, song, startedAt }) => (
        <SongLyrics
          key={mic.id}
          box={lyricsScreen(mic, screens) ?? mic}
          onScreen={lyricsScreen(mic, screens) !== null}
          song={song}
          startedAt={startedAt}
        />
      ))}
    </>
  );
});

/** A burst's banner, from the moment this screen saw it for BANNER_MS. */
function BalloonBanner({ box, message }: { box: ShapeElement; message: string }) {
  const [from] = useState(() => Date.now());
  if (!useWaitUntil(from + BANNER_MS)) return null;
  return (
    <PieceBubblePortal box={box}>
      <span
        role="status"
        data-balloons-banner=""
        className="lh-balloons-banner absolute bottom-[calc(100%+6px)] left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border-2 border-pink-500 bg-white px-3 py-1 text-[12px] font-bold text-slate-800 shadow-md dark:bg-slate-900 dark:text-slate-100"
      >
        <span className="text-optical-line">{message}</span>
      </span>
    </PieceBubblePortal>
  );
}

/** A song's lyrics card, ticking twice a second while it shows: a line moves on every 3.5 s. */
function SongLyrics({
  box,
  onScreen,
  song,
  startedAt,
}: {
  box: ShapeElement;
  onScreen: boolean;
  song: KaraokeSong;
  startedAt: number;
}) {
  const now = useNow(true, 500);
  const at = karaokeAt(song.lines, now - startedAt);
  if (!at) return null;
  return (
    <PieceBubblePortal box={box}>
      <LyricsCard title={song.title} at={at} onScreen={onScreen} />
    </PieceBubblePortal>
  );
}

function LyricsCard({
  title,
  at,
  onScreen,
}: {
  title: string;
  at: Exclude<ReturnType<typeof karaokeAt>, null>;
  onScreen: boolean;
}) {
  return (
    <div
      data-lyrics-card=""
      aria-live="polite"
      className={`absolute left-1/2 w-[320px] max-w-[80vw] -translate-x-1/2 rounded-xl bg-[#0f172a]/90 px-4 py-3 text-center shadow-lg ${
        onScreen ? 'top-1/2 -translate-y-1/2' : 'bottom-[calc(100%+8px)]'
      }`}
    >
      <p className="truncate text-[11px] font-medium text-slate-200">{title}</p>
      {at === 'thanks' ? (
        <p className="mt-1 text-[18px] font-bold text-white">Thanks for singing!</p>
      ) : (
        <div key={at.index} className="lh-lyrics-line">
          <p className="mt-1 text-[18px] font-bold leading-snug text-white">{at.line}</p>
          {at.next ? (
            <p className="mt-0.5 text-[14px] leading-snug text-slate-400">{at.next}</p>
          ) : null}
        </div>
      )}
    </div>
  );
}
