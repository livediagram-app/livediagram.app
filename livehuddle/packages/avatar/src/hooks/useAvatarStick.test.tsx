// @vitest-environment jsdom

import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_AVATAR_CONFIG } from '../config';
import { AVATAR_DEFAULTS, configureAvatar } from '../bindings';
import { setArrowTurn } from '../arrow-turn';
import { moveStick, pressStick, releaseStick } from '../walk-stick';
import { useAvatarWalk } from './useAvatarWalk';

// The touch walk stick steering the walk (docs/specs/008-canvas/avatar-mode.md "Walking", blueprints/walk-stick.md).

const blocked = { on: false };
vi.mock('../walk-guard', () => ({ walkInputBlocked: () => blocked.on }));
const setWalkInputBlocked = (on: boolean) => {
  blocked.on = on;
};

const track = vi.fn();
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(1_000);
  track.mockClear();
  configureAvatar({ ...AVATAR_DEFAULTS, track });
});
afterEach(() => {
  setArrowTurn(0);
  configureAvatar(AVATAR_DEFAULTS);
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const sofa = { id: 'sofa', type: 'shape', shape: 'sofa', x: 200, y: 200, width: 120, height: 60 };

function setup(active = true) {
  const hook = renderHook(
    ({ on }) =>
      useAvatarWalk({
        active: on,
        config: DEFAULT_AVATAR_CONFIG,
        onToggleGender: vi.fn(),
        elements: [sofa],
        mainRef: { current: null },
        wrapperRef: { current: null },
        viewportOffset: { x: 0, y: 0 },
        viewportZoom: 1,
        setViewportOffset: vi.fn(),
      }),
    { initialProps: { on: active } },
  );
  act(() => hook.result.current.teleportTo({ x: 40, y: 60 }));
  return hook;
}

const run = (ms: number) => act(() => void vi.advanceTimersByTime(ms));

describe('useAvatarStick', () => {
  it('walks the way the stick is pushed, and stops when it is let go', () => {
    const { result } = setup();
    act(() => {
      pressStick();
      moveStick({ x: 0.8, y: 0 });
    });
    run(500);
    const at = result.current.readPos()!;
    expect(at.x).toBeGreaterThan(60);
    expect(at.y).toBeCloseTo(60);
    expect(track).toHaveBeenCalledWith('Canvas', 'Used', 'WalkStick');
    act(() => releaseStick());
    run(100);
    const still = result.current.readPos()!;
    run(500);
    expect(result.current.readPos()).toEqual(still);
  });

  it('walks faster the further out it is pushed', () => {
    const near = setup();
    act(() => {
      pressStick();
      moveStick({ x: 0.3, y: 0 });
    });
    run(500);
    const slow = near.result.current.readPos()!.x - 40;
    act(() => releaseStick());
    near.unmount();
    const far = setup();
    act(() => {
      pressStick();
      moveStick({ x: 1, y: 0 });
    });
    run(500);
    const fast = far.result.current.readPos()!.x - 40;
    expect(fast).toBeGreaterThan(slow * 2);
    act(() => releaseStick());
  });

  it('steers by the turned camera: up is away from it', () => {
    setArrowTurn(1);
    const { result } = setup();
    act(() => {
      pressStick();
      moveStick({ x: 0, y: -0.75 });
    });
    run(300);
    const at = result.current.readPos()!;
    expect(at.x).toBeLessThan(30);
    expect(at.y).toBeCloseTo(60);
    act(() => releaseStick());
  });

  it('stops in the dead zone and while the walk is held, the stick still pressed', () => {
    const { result } = setup();
    act(() => {
      pressStick();
      moveStick({ x: 0.05, y: 0 });
    });
    run(300);
    expect(result.current.readPos()).toEqual({ x: 40, y: 60 });
    expect(track).not.toHaveBeenCalled();
    setWalkInputBlocked(true);
    act(() => moveStick({ x: 1, y: 0 }));
    run(300);
    expect(result.current.readPos()).toEqual({ x: 40, y: 60 });
    setWalkInputBlocked(false);
    act(() => releaseStick());
  });

  it('stands you up with the first push of a press', () => {
    const { result } = setup();
    act(() => result.current.sitOn('sofa', { x: 230, y: 230 }, 'down'));
    expect(result.current.seatedOn).toBe('sofa');
    act(() => {
      pressStick();
      moveStick({ x: 0, y: 1 });
    });
    expect(result.current.seatedOn).toBeNull();
    act(() => releaseStick());
  });

  it('rests after a sit until the thumb lifts and pushes again', () => {
    const { result } = setup();
    act(() => {
      pressStick();
      moveStick({ x: 1, y: 0 });
    });
    run(100);
    act(() => result.current.sitOn('sofa', { x: 230, y: 230 }, 'down'));
    const seat = result.current.readPos();
    act(() => moveStick({ x: 1, y: 0 }));
    act(() => moveStick({ x: 0.9, y: 0.1 }));
    run(300);
    expect(result.current.seatedOn).toBe('sofa');
    expect(result.current.readPos()).toEqual(seat);
    act(() => {
      releaseStick();
      pressStick();
      moveStick({ x: 1, y: 0 });
    });
    expect(result.current.seatedOn).toBeNull();
    act(() => releaseStick());
  });

  it('hears nothing outside the mode', () => {
    const { result, rerender } = setup();
    rerender({ on: false });
    act(() => {
      pressStick();
      moveStick({ x: 1, y: 0 });
    });
    run(300);
    expect(result.current.readPos()).toBeNull();
    expect(track).not.toHaveBeenCalled();
  });
});
