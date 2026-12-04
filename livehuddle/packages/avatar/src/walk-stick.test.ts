import { describe, expect, it, vi } from 'vitest';
import {
  listenToStick,
  moveStick,
  pressStick,
  releaseStick,
  steerDirection,
  steerPace,
  stickPace,
  stickPush,
  stickRuns,
  STICK_DEAD_ZONE,
  STICK_SLOWEST,
  STICK_TRAVEL_PX,
  STICK_WALK_TO,
  type StickEvent,
} from './walk-stick';
import { AVATAR_RUN_FACTOR } from './walk';

// The touch walk stick (docs/specs/008-canvas/avatar-mode.md "Walking", blueprints/walk-stick.md).
describe('stickPush', () => {
  it('follows the thumb inside the travel', () => {
    expect(stickPush(20, 0)).toEqual({ x: 0.5, y: 0, knobX: 20, knobY: 0 });
    expect(stickPush(0, -40)).toEqual({ x: 0, y: -1, knobX: 0, knobY: -40 });
  });
  it('stops the knob at the rim, keeping the way', () => {
    const p = stickPush(300, 400, STICK_TRAVEL_PX);
    expect(p.knobX).toBeCloseTo(24);
    expect(p.knobY).toBeCloseTo(32);
    expect(Math.hypot(p.x, p.y)).toBeCloseTo(1);
  });
  it('is the middle for no offset, a broken one or no travel', () => {
    const none = { x: 0, y: 0, knobX: 0, knobY: 0 };
    expect(stickPush(0, 0)).toEqual(none);
    expect(stickPush(Number.NaN, 3)).toEqual(none);
    expect(stickPush(5, 5, 0)).toEqual(none);
  });
});

describe('stickPace: walk to run', () => {
  it('does not walk in the dead zone', () => {
    expect(stickPace(0)).toBe(0);
    expect(stickPace(STICK_DEAD_ZONE - 0.01)).toBe(0);
    expect(stickPace(Number.NaN)).toBe(0);
    expect(stickPace(-1)).toBe(0);
  });
  it('creeps past the dead zone and walks at three quarters', () => {
    expect(stickPace(STICK_DEAD_ZONE)).toBeCloseTo(STICK_SLOWEST);
    expect(stickPace(STICK_WALK_TO)).toBeCloseTo(1);
    expect(stickPace(0.45)).toBeGreaterThan(STICK_SLOWEST);
    expect(stickPace(0.45)).toBeLessThan(1);
  });
  it('runs at the rim, never faster', () => {
    expect(stickPace(1)).toBeCloseTo(AVATAR_RUN_FACTOR);
    expect(stickPace(5)).toBeCloseTo(AVATAR_RUN_FACTOR);
    expect(stickRuns(0.9)).toBe(true);
    expect(stickRuns(STICK_WALK_TO)).toBe(false);
  });
  it('only ever gets faster the further out', () => {
    let last = 0;
    for (let m = 0; m <= 1; m += 0.05) {
      const pace = stickPace(m);
      expect(pace).toBeGreaterThanOrEqual(last);
      last = pace;
    }
  });
});

describe('steering: the stick over the arrows', () => {
  it('steers the stick way, a unit long, over held arrows', () => {
    const d = steerDirection({ up: true, stick: { x: 0.3, y: 0.4 } });
    expect(d!.x).toBeCloseTo(0.6);
    expect(d!.y).toBeCloseTo(0.8);
  });
  it('falls back to the arrows, or nothing', () => {
    expect(steerDirection({ right: true })).toEqual({ x: 1, y: 0 });
    expect(steerDirection({ right: true, stick: { x: 0, y: 0 } })).toEqual({ x: 1, y: 0 });
    expect(steerDirection({})).toBeNull();
  });
  it('takes the pace from the push, else Shift', () => {
    expect(steerPace({ stick: { x: 1, y: 0 }, run: false })).toBeCloseTo(AVATAR_RUN_FACTOR);
    expect(steerPace({ stick: { x: 0, y: -0.75 } })).toBeCloseTo(1);
    expect(steerPace({ stick: { x: 0, y: 0 }, run: true })).toBe(AVATAR_RUN_FACTOR);
    expect(steerPace({})).toBe(1);
  });
});

describe('the stick channel', () => {
  it('reaches the one listener, and nobody once it stops', () => {
    const heard = vi.fn<(event: StickEvent) => void>();
    const stop = listenToStick(heard);
    pressStick();
    moveStick({ x: 0.5, y: 0 });
    releaseStick();
    expect(heard.mock.calls.map(([e]) => e)).toEqual([
      { kind: 'press' },
      { kind: 'move', push: { x: 0.5, y: 0 } },
      { kind: 'release' },
    ]);
    stop();
    pressStick();
    expect(heard).toHaveBeenCalledTimes(3);
  });
  it('lets a later listener take over, an earlier stop leaving it be', () => {
    const first = vi.fn();
    const second = vi.fn();
    const stopFirst = listenToStick(first);
    const stopSecond = listenToStick(second);
    stopFirst();
    pressStick();
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
    stopSecond();
  });
});
