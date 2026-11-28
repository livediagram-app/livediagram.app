// @vitest-environment jsdom
import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useCachedRect } from './useCachedRect';

// jsdom has no ResizeObserver: a stand-in that never fires.
vi.stubGlobal(
  'ResizeObserver',
  class {
    observe() {}
    disconnect() {}
  },
);

describe('useCachedRect', () => {
  it('measures once until something scrolls or resizes, and nothing for a callback ref', () => {
    const el = document.createElement('div');
    const measure = vi.spyOn(el, 'getBoundingClientRect');
    const { result, unmount } = renderHook(() => useCachedRect({ current: el }));
    result.current();
    result.current();
    expect(measure).toHaveBeenCalledTimes(1);
    window.dispatchEvent(new Event('scroll'));
    result.current();
    expect(measure).toHaveBeenCalledTimes(2);
    window.dispatchEvent(new Event('resize'));
    result.current();
    expect(measure).toHaveBeenCalledTimes(3);
    unmount();
    const cb = renderHook(() => useCachedRect(() => {}));
    expect(cb.result.current()).toBeNull();
  });
});
