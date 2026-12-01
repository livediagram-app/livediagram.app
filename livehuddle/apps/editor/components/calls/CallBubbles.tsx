'use client';

// The bubble layer (docs/specs/012-collaboration/video-and-screen-bubbles.md "The bubble"): each received camera and
// screen above its character's head, and your own above yours, inside the canvas's transformed layer so they pan,
// zoom and slide with the characters. A press maximises one into the panel, drawn outside the canvas. People standing
// close have their bubbles nudged apart ("Close together", lib/calls/bubble-layout.ts), and the rects they end up
// in are handed on so speech bubbles keep clear of them.
import { billboardOrigin, SPACE_BILLBOARD_ATTR } from '@livehuddle/avatar/billboard';
import { useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { avatarGlides } from '@livehuddle/avatar/relay';
import { AVATAR_HEAD_CHROME, AVATAR_HEIGHT } from '@livehuddle/avatar/walk';
import {
  SELF_MEDIA_ID,
  setCallMaximised,
  useCallMedia,
  useCallSelf,
  type CallMedia,
  type CallMediaStreams,
} from '@/lib/calls/calls-store';
import type { Point } from '@/lib/calls/hearing';
import { useCallPending, type FeedPending } from '@/lib/calls/calls-pending-store';
import {
  BUBBLE_GAP_PX,
  BUBBLE_NUDGE_MS,
  crowdedIds,
  groupWidth,
  layoutBubbles,
  tailShift,
  type BubbleBox,
  type BubbleRect,
  type BubbleView,
  type CrowdPoint,
} from '@/lib/calls/bubble-layout';
import { useLocalOnly } from '@/lib/calls/local-preview';
import { track } from '@/lib/telemetry';
import { MaximisedBubble } from './MaximisedBubble';
import { BUBBLE_COMPACT_WIDTH_PX, BUBBLE_WIDTH_PX, MediaBubble } from './MediaBubble';
import { BubbleBars, type TalkingBarsPeer } from './TalkingBars';

/**
 * Just over the head (owner, 2026-11-07: "bring it slightly closer to their body"): clear of what a head carries (the
 * name chip, the status chip, the away Zz; AVATAR_HEAD_CHROME) and the 5 px tail under the bubble, with a small gap.
 * Someone wearing a bubble shows their talking equaliser inside it (BubbleBars), not over their head, so the bubble
 * need not clear it.
 */
export const BUBBLE_LIFT_PX = AVATAR_HEAD_CHROME + 8;

const NO_CROWD: ReadonlySet<string> = new Set();
// The nudge and the swap: a short ease-out slide, apart from the walk's linear glide.
const NUDGE_TRANSITION = `transform ${BUBBLE_NUDGE_MS}ms cubic-bezier(0.2, 0.8, 0.2, 1)`;

/** The rects the bubbles were last laid out in, for the speech layer: made once per canvas. */
export function useCallBubbleRects(): RefObject<readonly BubbleRect[]> {
  return useRef<readonly BubbleRect[]>([]);
}

// Camera and screen together are one bubble: the screen, the camera a circle in its corner (video-and-screen-bubbles.md
// "Camera and screen together are one bubble"). A kind on its way counts as one there, so its starting bubble is the
// size and place the feed will take (Work Tracker 1558).
const NO_STREAMS: CallMediaStreams = {};
const NOT_PENDING: FeedPending = { video: false, screen: false };
const hasVideo = (s: CallMediaStreams, p: FeedPending) => !!s.video || p.video;
const hasScreen = (s: CallMediaStreams, p: FeedPending) => !!s.screen || p.screen;
const countOf = (s: CallMediaStreams, p: FeedPending) =>
  hasVideo(s, p) || hasScreen(s, p) ? 1 : 0;
const shownMedia = (s: CallMediaStreams, p: FeedPending): CallMedia | null =>
  hasScreen(s, p) ? 'screen' : hasVideo(s, p) ? 'video' : null;
const bottomOf = (at: Point, scale: number) => at.y - AVATAR_HEIGHT * scale - BUBBLE_LIFT_PX;

function Group({
  id,
  at,
  scale,
  dx,
  dy,
  flipped,
  width,
  glideMs,
  walking,
  streams,
  pending = NOT_PENDING,
  name,
  color,
  onStopShare,
  localOnly,
  alone = false,
}: {
  id: string;
  at: Point;
  scale: number;
  // Canvas px nudged sideways, clear of the bubbles beside it.
  dx: number;
  // Canvas px lifted onto a wrapped row (negative), or moved under the feet when flipped, or 0.
  dy: number;
  // No room above the head (the top chrome): under the feet, its tail pointing up when `true`, none on a wrapped run.
  flipped?: boolean;
  // Each bubble's width in canvas px: smaller in a crowd, which also leaves the name off.
  width: number;
  glideMs: number;
  walking: boolean;
  streams: CallMediaStreams;
  // The kinds on their way, with no stream yet: drawn as starting bubbles.
  pending?: FeedPending;
  // Null for your own.
  name: string | null;
  color: string;
  onStopShare?: () => void;
  // Your own bubbles that are local previews, nobody else's (video-and-screen-bubbles.md "Local preview").
  localOnly?: { video: boolean; screen: boolean };
  // Your own, in a call with nobody within earshot: nobody receives it (video-and-screen-bubbles.md "Nobody close
  // enough").
  alone?: boolean;
}) {
  const placed = useRef<HTMLDivElement>(null);
  const from = useRef(at);
  // Slide with the character's glide, as its bars do; a jump lands at once.
  useLayoutEffect(() => {
    const glides = avatarGlides(from.current, at, glideMs, walking);
    from.current = at;
    if (placed.current) {
      placed.current.style.transition = glides
        ? `left ${glideMs}ms linear, top ${glideMs}ms linear`
        : '';
    }
  }, [at, glideMs, walking]);
  return (
    <div
      ref={placed}
      data-call-bubbles={id}
      {...SPACE_BILLBOARD_ATTR}
      className="absolute z-10 -translate-x-1/2 -translate-y-full motion-reduce:transition-none"
      style={{
        left: at.x,
        top: bottomOf(at, scale),
        ...billboardOrigin(0, at.y - bottomOf(at, scale)),
      }}
    >
      <div
        data-call-bubbles-row
        className="relative flex items-end motion-reduce:transition-none"
        style={{
          gap: BUBBLE_GAP_PX,
          transform: `translate(${dx}px, ${dy}px)`,
          transition: NUDGE_TRANSITION,
        }}
      >
        {/* The tail: points down at the head, so a bubble nudged aside still says whose it is. Under the bubbles.
            Hidden on a wrapped row, whose head is under another row; on top, pointing up, when flipped under the feet. */}
        <span
          hidden={flipped === undefined ? dy !== 0 : !flipped}
          aria-hidden
          data-call-bubble-tail={flipped === undefined ? 'down' : 'up'}
          className={`absolute left-1/2 size-[10px] rounded-[2px] motion-reduce:transition-none ${
            flipped === undefined ? '-bottom-[5px]' : '-top-[5px]'
          }`}
          style={{
            background: color,
            transform: `translateX(calc(-50% + ${tailShift(dx, groupWidth(countOf(streams, pending), width))}px)) rotate(45deg)`,
            transition: NUDGE_TRANSITION,
          }}
        />
        {/* Their talking equaliser, on the bubble's top-left corner while they talk. */}
        <BubbleBars id={id} color={color} />
        {[shownMedia(streams, pending)].map((media) => {
          if (!media) return null;
          const stream = streams[media] ?? null;
          // The camera beside a screen: its stream, or null while it starts (a spinner in the circle).
          const inset =
            media === 'screen' && hasVideo(streams, pending) ? (streams.video ?? null) : undefined;
          return (
            <MediaBubble
              key={media}
              stream={stream}
              media={media}
              name={name}
              color={color}
              width={width}
              compact={width < BUBBLE_WIDTH_PX}
              // Your own camera is a mirror, as every video call shows it; others see it the right way round.
              mirrored={name === null && media === 'video'}
              inset={
                inset !== undefined
                  ? {
                      stream: inset,
                      mirrored: name === null,
                      onMaximise: () => {
                        track('Canvas', 'Used', 'BubbleMaximise');
                        setCallMaximised({ id, media: 'video' });
                      },
                    }
                  : undefined
              }
              localOnly={localOnly?.[media] === true || (!!inset && localOnly?.video === true)}
              alone={alone}
              onStopShare={onStopShare}
              onMaximise={() => {
                track('Canvas', 'Used', 'BubbleMaximise');
                setCallMaximised({ id, media });
              }}
            />
          );
        })}
      </div>
    </div>
  );
}

export function CallBubbles(props: {
  peers: readonly TalkingBarsPeer[];
  self: { at: Point; scale: number; color: string } | null;
  // Filled with where the bubbles were laid out, for the speech bubbles (useCallBubbleRects).
  rectsRef?: RefObject<readonly BubbleRect[]>;
  // The visible canvas across, in canvas px: a row of bubbles wider than it wraps.
  view?: BubbleView | null;
  // An Editor's Stop Sharing on someone else's screen (video-and-screen-bubbles.md "Share roles").
  onStopShare?: (id: string) => void;
}) {
  const { onStopShare } = props;
  const media = useCallMedia();
  const pending = useCallPending(media);
  const own = media.get(SELF_MEDIA_ID);
  const ownPending = pending.get(SELF_MEDIA_ID);
  const previews = useLocalOnly();
  const call = useCallSelf();
  // Many bubbles in one place shrink (video-and-screen-bubbles.md "A crowd shrinks"). Kept in state like the order
  // below, so the edge of a crowd is sticky.
  const heads: CrowdPoint[] = [];
  const countFor = (id: string) =>
    countOf(media.get(id) ?? NO_STREAMS, pending.get(id) ?? NOT_PENDING);
  const head = (id: string, at: Point) => {
    const count = countFor(id);
    if (count > 0) heads.push({ id, x: at.x, y: at.y, count });
  };
  for (const p of props.peers) head(p.id, p.at);
  if (props.self) head(SELF_MEDIA_ID, props.self.at);
  const [crowd, setCrowd] = useState<ReadonlySet<string>>(NO_CROWD);
  const nextCrowd = crowdedIds(heads, crowd);
  if (nextCrowd !== crowd) setCrowd(nextCrowd);
  const widthOf = (id: string) => (nextCrowd.has(id) ? BUBBLE_COMPACT_WIDTH_PX : BUBBLE_WIDTH_PX);
  const boxes: BubbleBox[] = [];
  const box = (id: string, at: Point, scale: number) => {
    const count = countFor(id);
    if (count === 0) return;
    const each = widthOf(id);
    const width = groupWidth(count, each);
    // Under the feet, a gap below, when the top chrome leaves no room above the head.
    const below = at.y + BUBBLE_GAP_PX;
    boxes.push({ id, x: at.x, bottom: bottomOf(at, scale), width, height: (each * 9) / 16, below });
  };
  for (const p of props.peers) box(p.id, p.at, p.scale);
  if (props.self) box(SELF_MEDIA_ID, props.self.at, props.self.scale);
  // The left-to-right order sticks between layouts, so passing people swap sides once, not back and forth. Adjusted
  // during render: the order a layout hands back is already stable, so this settles in one extra render.
  const [order, setOrder] = useState<readonly string[]>([]);
  const layout = layoutBubbles(boxes, order, props.view);
  if (layout.order.length !== order.length || layout.order.some((id, i) => id !== order[i])) {
    setOrder(layout.order);
  }
  const { rectsRef } = props;
  const none = media.size === 0 && pending.size === 0;
  useLayoutEffect(() => {
    if (rectsRef) rectsRef.current = none ? [] : layout.rects;
  });
  useLayoutEffect(() => {
    if (!rectsRef) return;
    return () => {
      rectsRef.current = [];
    };
  }, [rectsRef]);
  if (none) return null;
  const names = new Map(props.peers.map((p) => [p.id, p]));
  return (
    <>
      {props.peers.map((p) => {
        const streams = media.get(p.id);
        const waits = pending.get(p.id);
        if (!streams && !waits) return null;
        return (
          <Group
            key={p.id}
            id={p.id}
            at={p.at}
            scale={p.scale}
            dx={layout.dx.get(p.id) ?? 0}
            dy={layout.dy.get(p.id) ?? 0}
            flipped={layout.flipped.get(p.id)}
            width={widthOf(p.id)}
            glideMs={p.glideMs}
            walking={p.walking}
            streams={streams ?? NO_STREAMS}
            pending={waits}
            name={p.name}
            color={p.color}
            onStopShare={onStopShare ? () => onStopShare(p.id) : undefined}
          />
        );
      })}
      {props.self && (own || ownPending) ? (
        <Group
          id={SELF_MEDIA_ID}
          at={props.self.at}
          scale={props.self.scale}
          dx={layout.dx.get(SELF_MEDIA_ID) ?? 0}
          dy={layout.dy.get(SELF_MEDIA_ID) ?? 0}
          flipped={layout.flipped.get(SELF_MEDIA_ID)}
          width={widthOf(SELF_MEDIA_ID)}
          glideMs={0}
          walking={false}
          streams={own ?? NO_STREAMS}
          pending={ownPending}
          name={null}
          color={props.self.color}
          localOnly={previews}
          alone={call.phase === 'live' && !call.someoneNear}
        />
      ) : null}
      <MaximisedBubble
        media={media}
        onStopShare={onStopShare}
        nameOf={(id) => {
          if (id === SELF_MEDIA_ID) return { name: null, color: props.self?.color ?? '#64748b' };
          const peer = names.get(id);
          return peer ? { name: peer.name, color: peer.color } : null;
        }}
      />
    </>
  );
}
