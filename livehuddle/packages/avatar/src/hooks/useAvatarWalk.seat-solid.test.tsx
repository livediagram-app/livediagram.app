// @vitest-environment jsdom

// Seats are solid (docs/specs/009-elements/chair.md "Seats are solid", "Standing up puts you just outside the piece"):
// a walk anywhere else goes round a sofa, the keys stop at it, a press on it walks in and sits, and standing up puts
// the feet just outside it.
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_AVATAR_CONFIG } from '../config';
import { seatOnArrival } from '../seat-claims';
import { useAvatarWalk } from './useAvatarWalk';

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

type Box = {
  id: string;
  type: 'shape';
  shape: string;
  x: number;
  y: number;
  width: number;
  height: number;
};
const sofa: Box = {
  id: 'sofa',
  type: 'shape',
  shape: 'sofa',
  x: 200,
  y: 200,
  width: 160,
  height: 80,
};
const inBox = (p: { x: number; y: number }, b: Box) =>
  p.x > b.x && p.x < b.x + b.width && p.y > b.y && p.y < b.y + b.height;

function setup(elements: Box[] = [sofa], sits = true) {
  const sat = vi.fn();
  const hook = renderHook(() =>
    useAvatarWalk({
      active: true,
      config: DEFAULT_AVATAR_CONFIG,
      onToggleGender: vi.fn(),
      elements,
      mainRef: { current: null },
      wrapperRef: { current: null },
      viewportOffset: { x: 0, y: 0 },
      viewportZoom: 1,
      setViewportOffset: vi.fn(),
      onWalkIntoChair: (el, feet, aim) => {
        sat(el.id);
        if (!sits) return;
        const arrival = seatOnArrival(el as never, feet, [], aim);
        if ('sit' in arrival)
          hook.result.current.sitOn(el.id, arrival.sit, arrival.sit.facing, arrival.sit.index);
      },
    }),
  );
  return { ...hook, sat };
}

/** Runs the walk `ms`, a frame at a time, and every spot the feet stood on. */
function walk(result: { current: { readPos: () => { x: number; y: number } | null } }, ms: number) {
  const seen: { x: number; y: number }[] = [];
  for (let t = 0; t < ms; t += 16) {
    act(() => {
      vi.advanceTimersByTime(16);
    });
    const p = result.current.readPos();
    if (p) seen.push({ x: p.x, y: p.y });
  }
  return seen;
}

describe('useAvatarWalk solid seats', () => {
  it('routes a walk to somewhere else round the sofa, never across it', () => {
    const { result, sat } = setup();
    act(() => result.current.teleportTo({ x: 280, y: 140 }));
    act(() => result.current.walkTo({ x: 280, y: 360 }));
    const seen = walk(result, 6_000);
    expect(seen.some((p) => inBox(p, sofa))).toBe(false);
    expect(result.current.readPos()!.y).toBeCloseTo(360, 0);
    expect(sat).not.toHaveBeenCalled();
  });

  it('stops the arrow keys at the sofa', () => {
    const { result, sat } = setup();
    act(() => result.current.teleportTo({ x: 280, y: 140 }));
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
    });
    const seen = walk(result, 1_500);
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keyup', { key: 'ArrowDown' }));
    });
    expect(seen.some((p) => inBox(p, sofa))).toBe(false);
    expect(result.current.readPos()!.y).toBeLessThan(sofa.y);
    expect(sat).not.toHaveBeenCalled();
  });

  it('walks into the sofa pressed and sits, then stands up just outside it', () => {
    const { result, sat } = setup();
    act(() => result.current.teleportTo({ x: 280, y: 400 }));
    act(() => result.current.walkTo({ x: 240, y: 240 }));
    walk(result, 4_000);
    expect(sat).toHaveBeenCalledWith('sofa');
    expect(result.current.seatedOn).toBe('sofa');
    act(() => result.current.walkTo({ x: 280, y: 400 }));
    const after = result.current.readPos()!;
    expect(result.current.seatedOn).toBeNull();
    expect(inBox(after, sofa)).toBe(false);
    const seen = walk(result, 4_000);
    expect(seen.some((p) => inBox(p, sofa))).toBe(false);
    expect(result.current.readPos()!.y).toBeCloseTo(400, 0);
  });

  it('stands up just outside on the keys too', () => {
    const { result } = setup();
    act(() => result.current.teleportTo({ x: 280, y: 400 }));
    act(() => result.current.walkTo({ x: 240, y: 240 }));
    walk(result, 4_000);
    expect(result.current.seatedOn).toBe('sofa');
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' }));
    });
    expect(result.current.seatedOn).toBeNull();
    expect(inBox(result.current.readPos()!, sofa)).toBe(false);
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keyup', { key: 'ArrowLeft' }));
    });
  });

  it('still reaches a seat with no way round to it, through its neighbours', () => {
    // A chair ringed by chairs on every side: only that one walk passes through them.
    const ring: Box[] = [];
    for (let r = 0; r < 3; r++)
      for (let c = 0; c < 3; c++)
        ring.push({
          id: `c${r}${c}`,
          type: 'shape',
          shape: 'chair',
          x: 400 + c * 64,
          y: 400 + r * 72,
          width: 64,
          height: 72,
        });
    const { result, sat } = setup(ring);
    act(() => result.current.teleportTo({ x: 200, y: 200 }));
    act(() => result.current.walkTo({ x: 400 + 64 + 32, y: 400 + 72 + 36 }));
    walk(result, 8_000);
    expect(sat).toHaveBeenCalledWith('c11');
    expect(result.current.seatedOn).toBe('c11');
  });
});
