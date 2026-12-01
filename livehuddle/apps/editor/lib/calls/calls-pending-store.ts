// Feeds on their way (docs/specs/012-collaboration/video-and-screen-bubbles.md "The bubble", Work Tracker 1558): the
// cameras and screens a bubble shows for before any stream has arrived, so a slow feed shows a starting bubble with a
// spinner at once rather than nothing for seconds. Everyone else's are the ones the running call sees (`seen`, a
// starting one included), each given FEED_START_TIMEOUT_MS before it stops waiting; your own are a camera or screen
// whose capture is starting. A kind with a stream is never pending. Memory only, like the rest of the calls store.
import { useSyncExternalStore } from 'react';
import { createListeners } from '@liveworkspace/workbench/lib/listeners';
import { SELF_MEDIA_ID, type CallMedia, type CallMediaStreams } from './calls-media-store';
import { callSelf, onCallSelf, type CallSelf } from './calls-store';

/** How long a feed may take to arrive before its starting bubble goes: past the ~30 s a slow feed takes. */
export const FEED_START_TIMEOUT_MS = 45_000;

/** Which of one person's kinds show a starting bubble. */
export type FeedPending = { readonly video: boolean; readonly screen: boolean };
/** Whose camera and screen the running call sees, as `chooseSubscriptions` answers it. */
export type FeedsSeen = { readonly video: readonly string[]; readonly screen: readonly string[] };

const listeners = createListeners();
// `<id>|<media>` → its timer while it waits; a key whose timer fired is expired until it leaves the seen set.
const waiting = new Map<string, ReturnType<typeof setTimeout>>();
const expired = new Set<string>();
let shown: ReadonlyMap<string, FeedPending> = new Map();

const keyOf = (id: string, media: CallMedia) => `${id}|${media}`;

function republish(): void {
  const next = new Map<string, { video: boolean; screen: boolean }>();
  for (const key of waiting.keys()) {
    if (expired.has(key)) continue;
    const cut = key.lastIndexOf('|');
    const id = key.slice(0, cut);
    const media = key.slice(cut + 1) as CallMedia;
    const entry = next.get(id) ?? { video: false, screen: false };
    entry[media] = true;
    next.set(id, entry);
  }
  if (sameShown(next, shown)) return;
  shown = next;
  listeners.notify();
}

function sameShown(
  a: ReadonlyMap<string, FeedPending>,
  b: ReadonlyMap<string, FeedPending>,
): boolean {
  if (a.size !== b.size) return false;
  for (const [id, p] of a) {
    const q = b.get(id);
    if (!q || q.video !== p.video || q.screen !== p.screen) return false;
  }
  return true;
}

/**
 * The running call's seen feeds, on every `hear()` (each walk step too): a key new to the set starts its wait, a key
 * that left forgets it. Cheap when nothing changed: a set compare, no notify.
 */
export function setCallFeedsWanted(seen: FeedsSeen): void {
  const keys = new Set<string>();
  for (const id of seen.video) keys.add(keyOf(id, 'video'));
  for (const id of seen.screen) keys.add(keyOf(id, 'screen'));
  let changed = false;
  for (const [key, timer] of waiting) {
    if (keys.has(key)) continue;
    clearTimeout(timer);
    waiting.delete(key);
    expired.delete(key);
    changed = true;
  }
  for (const key of keys) {
    if (waiting.has(key)) continue;
    waiting.set(
      key,
      setTimeout(() => {
        expired.add(key);
        republish();
      }, FEED_START_TIMEOUT_MS),
    );
    changed = true;
  }
  if (changed) republish();
}

/** The call ended: nothing is on its way. */
export function resetCallFeedsWanted(): void {
  setCallFeedsWanted({ video: [], screen: [] });
}

/** Everyone else's feeds still being waited for, by presence id (streams not yet taken out). */
export function callFeedsWanted(): ReadonlyMap<string, FeedPending> {
  return shown;
}

/** Your own camera or screen whose capture is starting, in the call or as a local preview. */
export function selfStarting(self: CallSelf): FeedPending {
  return {
    video: self.camera === 'starting' || self.previewCamera === 'starting',
    screen: self.screen === 'starting' || self.previewScreen === 'starting',
  };
}

const NO_PENDING: ReadonlyMap<string, FeedPending> = new Map();

/** The starting bubbles to draw: wanted (or your own starting) and no stream of that kind yet. Pure. */
export function pendingFeeds(
  wanted: ReadonlyMap<string, FeedPending>,
  media: ReadonlyMap<string, CallMediaStreams>,
  self: FeedPending,
): ReadonlyMap<string, FeedPending> {
  let out: Map<string, FeedPending> | null = null;
  const add = (id: string, p: FeedPending) => {
    const streams = media.get(id);
    const video = p.video && !streams?.video;
    const screen = p.screen && !streams?.screen;
    if (!video && !screen) return;
    (out ??= new Map()).set(id, { video, screen });
  };
  for (const [id, p] of wanted) add(id, p);
  add(SELF_MEDIA_ID, self);
  return out ?? NO_PENDING;
}

// One small string, so a level or a heard set changing never re-renders a bubble.
const selfKey = () => {
  const s = selfStarting(callSelf());
  return `${s.video ? 'v' : ''}${s.screen ? 's' : ''}`;
};
const subscribe = (listener: () => void) => listeners.subscribe(listener);

/** The starting bubbles for the bubble layer and the talking bars, given the streams they already read. */
export function useCallPending(
  media: ReadonlyMap<string, CallMediaStreams>,
): ReadonlyMap<string, FeedPending> {
  const wanted = useSyncExternalStore(subscribe, callFeedsWanted, callFeedsWanted);
  const key = useSyncExternalStore(onCallSelf, selfKey, selfKey);
  return pendingFeeds(wanted, media, { video: key.includes('v'), screen: key.includes('s') });
}
