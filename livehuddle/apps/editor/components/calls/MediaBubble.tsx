'use client';

// The one bubble a camera and a shared screen share (docs/specs/012-collaboration/video-and-screen-bubbles.md "The
// bubble"): a rounded 16:9 tile ringed in its person's colour, the stream inside, and a press that maximises it. The
// bubble layer places it above a character; the maximised panel draws the same stream large. A local preview's bubble
// carries an Only You tag (the same spec's "Local preview"). A feed on its way shows the same tile with a spinner
// (Work Tracker 1558): with no stream yet, or with one whose first frame has not arrived.
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import {
  lucideEyeOff,
  lucideMaximize2,
  lucideScreenShare,
  lucideScreenShareOff,
  lucideUserX,
} from '@liveworkspace/icons/lucide';
import { HoverCard, lucideGlyph } from '@livehuddle/ui';
import type { CallMedia } from '@/lib/calls/calls-store';
import { FeedSpinner, StartingTile, useAwaitingFrame } from './FeedStarting';

const MaximiseIcon = lucideGlyph(lucideMaximize2, 12);
const ScreenIcon = lucideGlyph(lucideScreenShare, 10);
const StopIcon = lucideGlyph(lucideScreenShareOff, 12);
const OnlyYouIcon = lucideGlyph(lucideEyeOff, 10);
const OnlyYouPanelIcon = lucideGlyph(lucideEyeOff, 14);
const NobodyNearIcon = lucideGlyph(lucideUserX, 10);

/** A local preview's hover card line (video-and-screen-bubbles.md "Local preview"). */
export const ONLY_YOU_DESCRIPTION = 'Only you see this. Nothing is sent.';

/** Your own bubble's tag while nobody stands within earshot (video-and-screen-bubbles.md "Nobody close enough"). */
function NobodyNearTag({ compact }: { compact: boolean }) {
  return (
    <span
      data-call-nobody-near
      className="absolute right-1 bottom-1 flex items-center gap-0.5 rounded-md bg-slate-950/75 px-1 py-0.5 text-[9px] leading-none font-semibold text-white"
    >
      <NobodyNearIcon />
      {compact ? 'Nobody near' : 'Nobody close enough to see'}
    </span>
  );
}

/** The Only You tag: on a preview bubble, small; in the maximised panel's bar, its larger size. */
export function OnlyYouTag({ size = 'bubble' }: { size?: 'bubble' | 'panel' }) {
  return size === 'bubble' ? (
    <span
      data-call-only-you
      className="absolute right-1 bottom-1 flex items-center gap-0.5 rounded-md bg-slate-950/75 px-1 py-0.5 text-[9px] leading-none font-semibold text-white"
    >
      <OnlyYouIcon />
      Only You
    </span>
  ) : (
    <span
      data-call-only-you
      className="flex h-6 shrink-0 items-center gap-1 rounded-md bg-white/10 px-2 text-xs font-semibold text-white ring-1 ring-white/15"
    >
      <OnlyYouPanelIcon />
      Only You
    </span>
  );
}

/** A bubble's width in canvas px: a face and a screen readable at 100% (owner, 2026-11-07: "Make the bubble bigger"). */
export const BUBBLE_WIDTH_PX = 180;
/** A bubble's width in a crowd (owner, 2026-11-25: "When many ... are in the same area, make them smaller"). */
export const BUBBLE_COMPACT_WIDTH_PX = 120;

/** "Sam's Camera", "Your Screen": the bubble's and the panel's name. */
export function mediaTitle(name: string | null, media: CallMedia): string {
  const what = media === 'video' ? 'Camera' : 'Screen';
  return name === null ? `Your ${what}` : `${name}'s ${what}`;
}

/**
 * A stream in a `<video>`: muted (voices come through the call's audio graph), inline on phones, and shown only once
 * its first frame has arrived, so a bubble never flashes black. A stalled stream keeps its last frame.
 */
export function MediaVideo({
  stream,
  fit,
  mirrored,
  className = '',
  onFirstFrame,
}: {
  stream: MediaStream;
  fit: 'cover' | 'contain';
  mirrored?: boolean;
  className?: string;
  // Told when the first frame of `stream` shows (the bubble's spinner gives way).
  onFirstFrame?: (stream: MediaStream) => void;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  const [ready, setReady] = useState<MediaStream | null>(null);
  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    video.srcObject = stream;
    // Autoplay of a muted stream is allowed; a refusal (an old browser) leaves the tint showing.
    void video.play?.()?.catch(() => {});
    return () => {
      video.srcObject = null;
    };
  }, [stream]);
  return (
    <video
      ref={ref}
      muted
      playsInline
      autoPlay
      aria-hidden
      onLoadedData={() => {
        setReady(stream);
        onFirstFrame?.(stream);
      }}
      className={`block size-full transition-opacity duration-200 motion-reduce:transition-none ${
        fit === 'cover' ? 'object-cover' : 'object-contain'
      } ${mirrored ? '-scale-x-100' : ''} ${ready === stream ? 'opacity-100' : 'opacity-0'} ${className}`}
    />
  );
}

export function MediaBubble({
  stream,
  media,
  name,
  color,
  mirrored,
  width = BUBBLE_WIDTH_PX,
  compact = false,
  inset,
  localOnly = false,
  alone = false,
  onMaximise,
  onStopShare,
}: {
  // Null while the feed is starting: the spinner tile, nothing to press.
  stream: MediaStream | null;
  media: CallMedia;
  // Null for your own bubble.
  name: string | null;
  color: string;
  mirrored?: boolean;
  // In canvas px: BUBBLE_COMPACT_WIDTH_PX in a crowd.
  width?: number;
  // A crowd's smaller bubble: no name chip (the hover card still names it).
  compact?: boolean;
  // A screen bubble's camera, as a circle in its bottom-left corner, with its own maximise press; a spinner while its
  // stream is null (starting).
  inset?: { stream: MediaStream | null; mirrored: boolean; onMaximise: () => void };
  // Your own local preview: nobody else sees it (the Only You tag).
  localOnly?: boolean;
  // Your own, in a call with nobody within earshot: the Nobody Near tag.
  alone?: boolean;
  onMaximise: () => void;
  // An Editor stopping someone else's share (video-and-screen-bubbles.md "Share roles"); absent for anyone else.
  onStopShare?: () => void;
}) {
  const title = mediaTitle(name, media);
  const label = `Maximise ${title}`;
  const [awaiting, onFirstFrame] = useAwaitingFrame(stream);
  const [insetAwaiting, onInsetFirstFrame] = useAwaitingFrame(inset?.stream ?? null);
  const stop = stream && media === 'screen' && name !== null ? onStopShare : undefined;
  const style: CSSProperties = {
    width,
    // The person's colour rings the tile and tints it until the first frame arrives.
    boxShadow: `0 0 0 2px ${color}, 0 8px 18px -8px rgb(15 23 42 / 0.55)`,
    background: `color-mix(in srgb, ${color} 22%, rgb(15 23 42))`,
  };
  const insetRing: CSSProperties = {
    boxShadow: `0 0 0 2px ${color}, 0 4px 10px -4px rgb(15 23 42 / 0.6)`,
    background: `color-mix(in srgb, ${color} 22%, rgb(15 23 42))`,
  };
  const insetTitle = `Maximise ${mediaTitle(name, 'video')}`;
  const insetNode = !inset ? null : !inset.stream ? (
    // A camera starting beside a screen: a still circle with a small spinner, nothing to press.
    <span
      aria-hidden
      data-call-bubble-inset-starting
      className="absolute bottom-1.5 left-1.5 block aspect-square overflow-hidden rounded-full"
      style={{ width: '34%', ...insetRing }}
    >
      <FeedSpinner size={12} label={false} />
    </span>
  ) : (
    <HoverCard
      title={insetTitle}
      className="absolute bottom-1.5 left-1.5 aspect-square"
      style={{ width: '34%' }}
    >
      <button
        type="button"
        aria-label={insetTitle}
        data-call-bubble-inset
        onPointerDown={(e) => e.stopPropagation()}
        onClick={inset.onMaximise}
        className="relative block size-full cursor-pointer overflow-hidden rounded-full transition-transform duration-150 hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 motion-reduce:transition-none motion-reduce:hover:scale-100"
        style={insetRing}
      >
        <MediaVideo
          stream={inset.stream}
          fit="cover"
          mirrored={inset.mirrored}
          onFirstFrame={onInsetFirstFrame}
        />
        <FeedSpinner size={12} label={false} shown={insetAwaiting} />
      </button>
    </HoverCard>
  );
  if (!stream) {
    return (
      <div
        data-call-bubble-tile={media}
        style={style}
        className="pointer-events-auto relative aspect-video overflow-hidden rounded-xl transition-[width] duration-150 ease-out motion-reduce:transition-none"
      >
        <StartingTile title={title} name={name} compact={compact} inset={insetNode} />
      </div>
    );
  }
  // The tile and its own controls: Stop Sharing sits beside the maximise press, never inside it (a button holds no
  // button), and the tile grows under either.
  return (
    <div
      data-call-bubble-tile={media}
      style={style}
      className="group pointer-events-auto relative aspect-video overflow-hidden rounded-xl transition-[transform,width] duration-150 ease-out hover:scale-[1.04] has-[button:active]:scale-[0.98] motion-reduce:transition-none motion-reduce:hover:scale-100"
    >
      <HoverCard
        title={label}
        description={localOnly ? ONLY_YOU_DESCRIPTION : undefined}
        className="absolute inset-0"
      >
        <button
          type="button"
          aria-label={localOnly ? `${label}, Only You` : label}
          aria-busy={awaiting || undefined}
          data-call-bubble={media}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={onMaximise}
          className="relative block size-full cursor-pointer rounded-xl focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-500"
        >
          <MediaVideo
            stream={stream}
            fit={media === 'video' ? 'cover' : 'contain'}
            mirrored={mirrored}
            onFirstFrame={onFirstFrame}
          />
          <FeedSpinner
            size={compact ? 14 : 20}
            label={!compact}
            shown={awaiting}
            besideInset={!!inset}
          />
          {media === 'screen' && !inset ? (
            <span
              aria-hidden
              className="absolute bottom-1 left-1 flex items-center gap-0.5 rounded-md bg-slate-950/70 px-1 py-0.5 text-white"
            >
              <ScreenIcon />
            </span>
          ) : null}
          {localOnly ? <OnlyYouTag /> : alone ? <NobodyNearTag compact={compact} /> : null}
          {/* Whose it is, at a glance (video-and-screen-bubbles.md "Name"); the maximise mark takes the corner on
              hover. */}
          {compact ? null : (
            <span
              aria-hidden
              data-call-bubble-name
              className="absolute top-1 right-1 max-w-[70%] truncate rounded-md bg-slate-950/65 px-1.5 py-0.5 text-[10px] leading-tight font-semibold text-white transition-opacity group-hover:opacity-0 group-has-[button:focus-visible]:opacity-0"
            >
              {name ?? 'You'}
            </span>
          )}
          <span
            aria-hidden
            className="absolute top-1 right-1 flex size-5 items-center justify-center rounded-md bg-slate-950/65 text-white opacity-0 transition-opacity group-hover:opacity-100 group-has-[button:focus-visible]:opacity-100"
          >
            <MaximiseIcon />
          </span>
        </button>
      </HoverCard>
      {insetNode}
      {stop ? (
        <HoverCard
          title={`Stop ${title}`}
          description="Ends their share for everyone"
          className="absolute top-1 left-1"
        >
          <button
            type="button"
            aria-label={`Stop ${title}`}
            data-call-bubble-stop
            onPointerDown={(e) => e.stopPropagation()}
            onClick={stop}
            className="flex h-5 cursor-pointer items-center gap-1 rounded-md bg-rose-600 px-1.5 text-[10px] leading-none font-semibold text-white opacity-0 shadow-sm transition-opacity group-hover:opacity-100 hover:bg-rose-700 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-white active:bg-rose-800 pointer-coarse:opacity-100"
          >
            <StopIcon />
            {/* Short on a small tile, beside the maximise mark; the hover card and the name say whose share. */}
            Stop
          </button>
        </HoverCard>
      ) : null}
    </div>
  );
}
