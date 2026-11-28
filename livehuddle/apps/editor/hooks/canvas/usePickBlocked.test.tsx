// @vitest-environment jsdom
import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { createShape, type Element, type Tab } from '@livehuddle/document';
import { usePickBlocked } from './usePickBlocked';

// docs/specs/008-canvas/element-locking.md "What a lock does on the canvas": every selection path asks pickBlocked,
// which says no for a locked element on the active tab and for one another participant holds.
const el = (id: string, extra: object = {}) =>
  ({ ...createShape('grass', 0, 0), id, ...extra }) as Element;
const tab = (id: string, elements: Element[]): Tab => ({ id, name: id, elements });

describe('usePickBlocked', () => {
  it('blocks a locked element and one held by someone else, nothing else', () => {
    const tabs = [tab('t', [el('locked', { locked: true }), el('held'), el('free')])];
    const { result } = renderHook(() => usePickBlocked(tabs, 't', (id) => id === 'held'));
    expect(result.current.pickBlocked('locked')).toBe(true);
    expect(result.current.pickBlocked('held')).toBe(true);
    expect(result.current.pickBlocked('free')).toBe(false);
    expect([...result.current.lockedIds]).toEqual(['locked']);
  });

  it('reads the active tab only', () => {
    const tabs = [tab('a', [el('x', { locked: true })]), tab('b', [el('x')])];
    const { result } = renderHook(() => usePickBlocked(tabs, 'b', () => false));
    expect(result.current.pickBlocked('x')).toBe(false);
  });

  it('keeps its answer stable while the elements are the same', () => {
    const tabs = [tab('t', [el('a', { locked: true })])];
    const { result, rerender } = renderHook(() => usePickBlocked(tabs, 't', NO_HOLD));
    const first = result.current.pickBlocked;
    rerender();
    expect(result.current.pickBlocked).toBe(first);
  });
});
const NO_HOLD = () => false;
