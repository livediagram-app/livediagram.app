// @vitest-environment jsdom

// isHoverPointer: only a mouse or pen on a device that can hover, and never a tap's echo, counts as a hover.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { isHoverPointer, resetTouches } from './input-modality';

const touch = (type: string) =>
  document.dispatchEvent(Object.assign(new Event(type), { pointerType: 'touch' }));

afterEach(() => {
  resetTouches();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('isHoverPointer', () => {
  it('a mouse or pen hovers, a finger never does', () => {
    expect(isHoverPointer({ pointerType: 'mouse' })).toBe(true);
    expect(isHoverPointer({ pointerType: 'pen' })).toBe(true);
    expect(isHoverPointer({ pointerType: 'touch' })).toBe(false);
  });

  it('a mouse just after a touch is its echo, and hovers again once the echo window is past', () => {
    vi.useFakeTimers({ now: 1_000_000 });
    isHoverPointer({ pointerType: 'mouse' });
    touch('pointerup');
    expect(isHoverPointer({ pointerType: 'mouse' })).toBe(false);
    vi.setSystemTime(1_000_000 + 60_000);
    expect(isHoverPointer({ pointerType: 'mouse' })).toBe(true);
  });

  it('nothing hovers on a device whose pointers cannot (a touch-only tablet)', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    resetTouches();
    expect(isHoverPointer({ pointerType: 'mouse' })).toBe(false);
  });
});
