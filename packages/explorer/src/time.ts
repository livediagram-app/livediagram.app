// Relative times, worded as liveplanner's Explorer words them ("2 hours ago", "yesterday"), read off one shared
// clock so every row on a page agrees and refreshes on the same tick.

import { useSyncExternalStore } from 'react';

function ladder(deltaMs: number, secs: (n: number) => string, mins: (n: number) => string) {
  const seconds = Math.floor(deltaMs / 1000);
  if (seconds < 5) return 'just now';
  if (seconds < 60) return secs(seconds);
  const minutes = Math.floor(seconds / 60);
  if (minutes === 1) return '1 min ago';
  if (minutes < 60) return mins(minutes);
  const hours = Math.floor(minutes / 60);
  if (hours === 1) return '1 hour ago';
  if (hours < 24) return `${hours} hours ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'yesterday';
  return `${days} days ago`;
}

export function relativeSince(at: number, now: number): string {
  return ladder(
    now - at,
    (n) => `${n} secs ago`,
    (n) => `${n} mins ago`,
  );
}

export const DAY_MS = 24 * 60 * 60 * 1000;

// How far past a whole number of days a countdown still reads as that number. A pass just made reads a little over its
// length: the shared clock below lags by up to a tick, and the index's clock can run ahead of this one. Without it, a
// new 1-week pass read "8d left".
const DAY_SLACK_MS = 10 * 60_000;

/** What is left of a pass, compactly: minutes in its last hour, hours in its last day, whole days before that. */
export function timeLeftCompact(deltaMs: number): string {
  if (deltaMs <= 0) return 'expired';
  const minutes = Math.ceil(deltaMs / 60_000);
  if (minutes < 60) return `${minutes}m left`;
  const hours = Math.ceil(minutes / 60);
  if (hours < 24) return `${hours}h left`;
  return `${Math.max(1, Math.ceil((deltaMs - DAY_SLACK_MS) / DAY_MS))}d left`;
}

const TICK_MS = 30_000;
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | null = null;
let now = Date.now();

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (timer === null) {
    now = Date.now();
    timer = setInterval(() => {
      now = Date.now();
      for (const fn of listeners) fn();
    }, TICK_MS);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && timer !== null) {
      clearInterval(timer);
      timer = null;
    }
  };
}

/**
 * The instant to serve. While a timer runs it keeps `now` fresh. With nothing subscribed (a first
 * render, before subscribe runs) `now` may be left over from import or the last unsubscribe, so it is
 * renewed once it is a tick or more away from the real clock, either way. It stays put otherwise, so
 * getSnapshot returns the same value between calls.
 */
function snapshot(): number {
  if (timer === null && Math.abs(Date.now() - now) >= TICK_MS) now = Date.now();
  return now;
}

/** The shared clock's instant: one interval for every subscriber. A server render reads 0, for a part that waits for
 *  the browser before it says a time. */
export function useNow(): number {
  return useSyncExternalStore(subscribe, snapshot, () => 0);
}

const still = () => () => {};

/**
 * The shared clock's instant, never 0: a server render reads the clock too, for text that says a time from its first
 * paint ("Updated 3 mins ago"). `live` false reads it without ticking: a value worked out from the time (a list's
 * lens, a due date's words) takes the clock as of its render, a tick fresh at most, and never renders again for it.
 */
export function useClock(live = true): number {
  return useSyncExternalStore(live ? subscribe : still, snapshot, snapshot);
}
