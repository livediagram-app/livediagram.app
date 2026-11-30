import { describe, expect, it } from 'vitest';
import { isMouseWheel, wheelZoomFactor } from './canvas-wheel';

describe('isMouseWheel', () => {
  it('takes line and page scrolls for a wheel (Firefox)', () => {
    expect(isMouseWheel({ deltaMode: 1, deltaX: 0, deltaY: 3 })).toBe(true);
    expect(isMouseWheel({ deltaMode: 2, deltaX: 0, deltaY: 1 })).toBe(true);
  });
  it('takes a notch of 120 on the legacy field for a wheel (Chromium, Safari)', () => {
    expect(isMouseWheel({ deltaMode: 0, deltaX: 0, deltaY: 100, wheelDeltaY: -120 })).toBe(true);
    expect(
      isMouseWheel({ deltaMode: 0, deltaX: 0, deltaY: -4.000244140625, wheelDeltaY: 120 }),
    ).toBe(true);
  });
  it('never takes a trackpad for a wheel', () => {
    // A trackpad's legacy delta is -3x its pixel one, even when that lands on a notch.
    expect(isMouseWheel({ deltaMode: 0, deltaX: 0, deltaY: 40, wheelDeltaY: -120 })).toBe(false);
    expect(isMouseWheel({ deltaMode: 0, deltaX: 0, deltaY: 7, wheelDeltaY: -21 })).toBe(false);
    // It moves sideways too.
    expect(isMouseWheel({ deltaMode: 0, deltaX: 2, deltaY: 100, wheelDeltaY: -120 })).toBe(false);
    // Unsure: no legacy field.
    expect(isMouseWheel({ deltaMode: 0, deltaX: 0, deltaY: 100 })).toBe(false);
    expect(isMouseWheel({ deltaMode: 0, deltaX: 0, deltaY: 0, wheelDeltaY: 0 })).toBe(false);
  });
});

describe('wheelZoomFactor', () => {
  it('zooms in on a scroll up and out on a scroll down, by the same step', () => {
    const inward = wheelZoomFactor(-100, 0);
    const outward = wheelZoomFactor(100, 0);
    expect(inward).toBeGreaterThan(1);
    expect(outward).toBeLessThan(1);
    expect(inward * outward).toBeCloseTo(1, 10);
  });
  it('treats a line scroll like its pixels', () => {
    expect(wheelZoomFactor(3, 1)).toBeCloseTo(wheelZoomFactor(99, 0), 10);
  });
});
