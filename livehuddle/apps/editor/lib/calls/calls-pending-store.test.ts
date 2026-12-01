// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  callFeedsWanted,
  FEED_START_TIMEOUT_MS,
  pendingFeeds,
  resetCallFeedsWanted,
  selfStarting,
  setCallFeedsWanted,
  useCallPending,
} from './calls-pending-store';
import { callSelf, resetCallSelf, setCallSelf } from './calls-store';

const stream = { id: 's' } as unknown as MediaStream;
const NONE = { video: false, screen: false };

// docs/specs/012-collaboration/video-and-screen-bubbles.md "The bubble" (Work Tracker 1558).
describe('feeds on their way', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    resetCallFeedsWanted();
    resetCallSelf();
    vi.useRealTimers();
  });

  it('waits for what the call sees, by kind', () => {
    setCallFeedsWanted({ video: ['p1', 'p2'], screen: ['p2'] });
    expect(callFeedsWanted()).toEqual(
      new Map([
        ['p1', { video: true, screen: false }],
        ['p2', { video: true, screen: true }],
      ]),
    );
    // A key that left is forgotten.
    setCallFeedsWanted({ video: ['p2'], screen: [] });
    expect(callFeedsWanted()).toEqual(new Map([['p2', { video: true, screen: false }]]));
  });

  it('tells nobody when the same set comes again (every walk step)', () => {
    setCallFeedsWanted({ video: ['p1'], screen: [] });
    const before = callFeedsWanted();
    const told = vi.fn();
    const { result } = renderHook(() => {
      told();
      return useCallPending(new Map());
    });
    const renders = told.mock.calls.length;
    act(() => setCallFeedsWanted({ video: ['p1'], screen: [] }));
    expect(callFeedsWanted()).toBe(before);
    expect(told).toHaveBeenCalledTimes(renders);
    expect(result.current.get('p1')).toEqual({ video: true, screen: false });
  });

  // Every walk step calls it: the worst case (6 cameras, 2 screens) unchanged 10,000 times stays cheap.
  it('costs little on the walk’s every step', () => {
    const seen = { video: ['a', 'b', 'c', 'd', 'e', 'f'], screen: ['a', 'b'] };
    setCallFeedsWanted(seen);
    const run = () => {
      for (let i = 0; i < 10_000; i++) setCallFeedsWanted(seen);
    };
    const best = Math.min(...[0, 1, 2].map(() => cpuMsOf(run)));
    expect(best).toBeLessThan(cpuBudgetMs(50));
  });

  it('stops waiting after the timeout, and waits afresh once the feed left and came back', () => {
    const { result } = renderHook(() => useCallPending(new Map()));
    act(() => setCallFeedsWanted({ video: ['p1'], screen: [] }));
    act(() => {
      vi.advanceTimersByTime(FEED_START_TIMEOUT_MS - 1);
    });
    expect(result.current.has('p1')).toBe(true);
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(result.current.has('p1')).toBe(false);
    // Still seen: stays given up.
    act(() => setCallFeedsWanted({ video: ['p1'], screen: [] }));
    expect(result.current.has('p1')).toBe(false);
    // Stopped and started again: a fresh wait.
    act(() => setCallFeedsWanted({ video: [], screen: [] }));
    act(() => setCallFeedsWanted({ video: ['p1'], screen: [] }));
    expect(result.current.get('p1')).toEqual({ video: true, screen: false });
  });

  it('never waits for a kind whose stream is there', () => {
    const wanted = new Map([['p1', { video: true, screen: true }]]);
    expect(pendingFeeds(wanted, new Map([['p1', { video: stream }]]), NONE)).toEqual(
      new Map([['p1', { video: false, screen: true }]]),
    );
    expect(
      pendingFeeds(wanted, new Map([['p1', { video: stream, screen: stream }]]), NONE).size,
    ).toBe(0);
    expect(pendingFeeds(new Map(), new Map(), NONE).size).toBe(0);
  });

  it('shows your own while its capture starts, in a call or as a preview', () => {
    expect(selfStarting(callSelf())).toEqual(NONE);
    const { result } = renderHook(() => useCallPending(new Map()));
    act(() => setCallSelf({ camera: 'starting' }));
    expect(result.current.get('self')).toEqual({ video: true, screen: false });
    act(() => setCallSelf({ camera: 'off', previewScreen: 'starting' }));
    expect(result.current.get('self')).toEqual({ video: false, screen: true });
    act(() => setCallSelf({ previewScreen: 'off', screen: 'starting', previewCamera: 'starting' }));
    expect(result.current.get('self')).toEqual({ video: true, screen: true });
    // A refusal or a cancelled picker: gone at once.
    act(() => setCallSelf({ screen: 'off', previewCamera: 'blocked' }));
    expect(result.current.has('self')).toBe(false);
  });
});
