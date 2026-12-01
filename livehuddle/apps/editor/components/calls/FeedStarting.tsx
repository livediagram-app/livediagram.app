'use client';

// A camera or screen on its way (docs/specs/012-collaboration/video-and-screen-bubbles.md "The bubble", Work Tracker
// 1558): the spinner a bubble shows until its feed's first frame, the wait that gives up after FEED_START_TIMEOUT_MS,
// and the tile drawn while no stream has arrived at all.
import { useEffect, useState, type ReactNode } from 'react';
import { Spinner } from '@liveworkspace/ui';
import { FEED_START_TIMEOUT_MS } from '@/lib/calls/calls-pending-store';

/**
 * The spinner a feed on its way shows, centred on the tile's tint (video-and-screen-bubbles.md "The bubble"): the
 * shared Spinner, still under reduced motion, over "Starting…" unless the tile is small. Fades out with the first frame.
 */
export function FeedSpinner({
  size,
  label,
  shown = true,
  besideInset = false,
}: {
  size: number;
  label: boolean;
  shown?: boolean;
  // A camera circle sits in the bottom-left corner: centre in the room beside it, so it never covers "Starting…".
  besideInset?: boolean;
}) {
  return (
    <span
      aria-hidden
      data-call-feed-spinner={shown ? 'on' : 'off'}
      className={`pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-1 text-white transition-opacity duration-200 motion-reduce:transition-none ${
        shown ? 'opacity-100' : 'opacity-0'
      } ${besideInset ? 'pl-[34%]' : ''}`}
    >
      <Spinner size={size} />
      {label ? (
        <span className="text-[10px] leading-none font-semibold text-white/85">Starting…</span>
      ) : null}
    </span>
  );
}

// Whether the spinner still waits for `stream`'s first frame: false once it came, or after FEED_START_TIMEOUT_MS
// without one (the tile keeps its tint; it never spins forever).
export function useAwaitingFrame(stream: MediaStream | null): [boolean, (s: MediaStream) => void] {
  const [framed, setFramed] = useState<MediaStream | null>(null);
  const [gaveUp, setGaveUp] = useState<MediaStream | null>(null);
  const waiting = !!stream && framed !== stream && gaveUp !== stream;
  useEffect(() => {
    if (!stream || !waiting) return;
    const timer = setTimeout(() => setGaveUp(stream), FEED_START_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [stream, waiting]);
  return [waiting, setFramed];
}

/**
 * A bubble whose feed is starting (Work Tracker 1558): the tile, its ring and its name, a spinner and a status line, and
 * nothing to press. A camera already on shows in the corner circle as usual.
 */
export function StartingTile({
  title,
  name,
  compact,
  inset,
}: {
  title: string;
  name: string | null;
  compact: boolean;
  inset: ReactNode;
}) {
  return (
    <>
      <span role="status" data-call-bubble-starting className="absolute inset-0 block rounded-xl">
        <FeedSpinner size={compact ? 14 : 20} label={!compact} besideInset={inset != null} />
        <span className="sr-only">{`${title} is starting`}</span>
        {compact ? null : (
          <span
            aria-hidden
            data-call-bubble-name
            className="absolute top-1 right-1 max-w-[70%] truncate rounded-md bg-slate-950/65 px-1.5 py-0.5 text-[10px] leading-tight font-semibold text-white"
          >
            {name ?? 'You'}
          </span>
        )}
      </span>
      {inset}
    </>
  );
}
