// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useContextMenuScaffold } from './useContextMenuScaffold';

// docs/specs/008-canvas/canvas-and-palette.md "Selection popover": the element menu opens on the piece's own section.
describe('useContextMenuScaffold', () => {
  const ask = (sectionProps: ReturnType<typeof useContextMenuScaffold>['sectionProps']) => {
    // Asked in the menu's order: Size first, then the piece's own sections.
    const size = sectionProps('size');
    const chair = sectionProps('chair');
    const room = sectionProps('room');
    return { size, chair, room };
  };

  it('opens every section but Size until one is toggled', () => {
    const { result } = renderHook(() => useContextMenuScaffold());
    const { size, chair, room } = ask(result.current.sectionProps);
    expect([size.open, chair.open, room.open]).toEqual([false, true, true]);
  });

  it('closes the open section on its toggle, and opens another on its own', () => {
    const { result } = renderHook(() => useContextMenuScaffold());
    act(() => ask(result.current.sectionProps).chair.onToggle());
    let now = ask(result.current.sectionProps);
    expect([now.size.open, now.chair.open, now.room.open]).toEqual([false, false, false]);
    act(() => now.size.onToggle());
    now = ask(result.current.sectionProps);
    expect([now.size.open, now.chair.open, now.room.open]).toEqual([true, false, false]);
  });
});
