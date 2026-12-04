// @vitest-environment jsdom

import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_AVATAR_CONFIG } from '../config';
import { useAvatarWalk } from './useAvatarWalk';

// Walking up to a piece (docs/specs/008-canvas/avatar-mode.md "Walking up to a piece"): a walk given a facing turns to
// it on arriving, as you would at an Arcade Machine's screen, not the way the last step went.

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

function setup() {
  const onPresence = vi.fn();
  const hook = renderHook(() =>
    useAvatarWalk({
      active: true,
      config: DEFAULT_AVATAR_CONFIG,
      onToggleGender: vi.fn(),
      elements: [],
      mainRef: { current: null },
      wrapperRef: { current: null },
      viewportOffset: { x: 0, y: 0 },
      viewportZoom: 1,
      setViewportOffset: vi.fn(),
      onPresence,
    }),
  );
  act(() => hook.result.current.teleportTo({ x: 60, y: 300 }));
  return { ...hook, onPresence };
}

const run = (ms: number) =>
  act(() => {
    vi.advanceTimersByTime(ms);
  });

describe('useAvatarWalk facing on arrival', () => {
  it('turns to the facing given once it arrives, and tells the room', () => {
    const { result, onPresence } = setup();
    const arrived = vi.fn();
    act(() => result.current.walkTo({ x: 300, y: 300 }, arrived, 'up'));
    run(200);
    // On the way it faces the way it walks.
    expect(result.current.poseStore.get().facing).toBe('right');
    run(4_000);
    expect(result.current.readPos()!.x).toBeCloseTo(300, 0);
    expect(arrived).toHaveBeenCalledTimes(1);
    expect(result.current.poseStore.get().facing).toBe('up');
    expect(onPresence).toHaveBeenLastCalledWith(expect.objectContaining({ facing: 'up' }));
  });

  it('ends facing the way it went without one', () => {
    const { result } = setup();
    act(() => result.current.walkTo({ x: 300, y: 300 }));
    run(4_000);
    expect(result.current.poseStore.get().facing).toBe('right');
  });

  it('keeps the walk that took over before it arrived', () => {
    const { result } = setup();
    act(() => result.current.walkTo({ x: 300, y: 300 }, undefined, 'up'));
    run(200);
    act(() => result.current.walkTo({ x: 300, y: 600 }));
    run(4_000);
    expect(result.current.poseStore.get().facing).toBe('down');
  });
});
