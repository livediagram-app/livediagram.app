// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent } from 'react';
import { createShape } from '@livehuddle/document';
import { isPanThrough } from '@liveworkspace/workbench/hooks/canvas/pan-through';
import { useBoxedElementGestures } from './useBoxedElementGestures';

// docs/specs/008-canvas/element-locking.md "What a lock does on the canvas": a press and a double-click on a locked
// element pass through to the canvas; a finger pans; nothing selects, drags or edits it.

let clock = 5_000_000;

function harness(locked: boolean) {
  const onBeginDrag = vi.fn();
  const onBeginEdit = vi.fn();
  const onPlainClick = vi.fn();
  const onShiftSelect = vi.fn();
  const element = { ...createShape('grass', 0, 0), ...(locked ? { locked: true } : {}) };
  const view = renderHook(() =>
    useBoxedElementGestures({
      element,
      wrapperRef: { current: null },
      isEditing: false,
      remotelyLocked: false,
      locked,
      isSelected: false,
      isMultiSelected: false,
      onBeginDrag,
      onBeginEdit,
      onPlainClick,
      onShiftSelect,
      onContextSelect: vi.fn(),
    }),
  );
  clock += 100_000;
  const press = (pointerType = 'mouse', shiftKey = false) => {
    const stopPropagation = vi.fn();
    const nativeEvent = new Event('pointerdown');
    act(() =>
      view.result.current.handleShapeDown({
        button: 0,
        timeStamp: clock,
        clientX: 10,
        clientY: 10,
        pointerId: 1,
        pointerType,
        shiftKey,
        nativeEvent,
        stopPropagation,
      } as unknown as ReactPointerEvent),
    );
    return { stopped: stopPropagation.mock.calls.length > 0, nativeEvent };
  };
  const doubleClick = () => {
    const stopPropagation = vi.fn();
    act(() =>
      view.result.current.handleDoubleClick({ stopPropagation } as unknown as ReactMouseEvent),
    );
    return stopPropagation.mock.calls.length > 0;
  };
  return { press, doubleClick, onBeginDrag, onBeginEdit, onShiftSelect };
}

afterEach(() => cleanup());

describe('a locked element under the pointer', () => {
  it('lets a mouse press through to the canvas, picking nothing up', () => {
    const h = harness(true);
    const { stopped, nativeEvent } = h.press();
    expect(stopped).toBe(false);
    expect(isPanThrough({ nativeEvent })).toBe(false);
    expect(h.onBeginDrag).not.toHaveBeenCalled();
  });

  it('lets a shift press through too, adding nothing to the selection', () => {
    const h = harness(true);
    expect(h.press('mouse', true).stopped).toBe(false);
    expect(h.onShiftSelect).not.toHaveBeenCalled();
    expect(h.onBeginDrag).not.toHaveBeenCalled();
  });

  it('pans under a finger, as the empty board does', () => {
    const h = harness(true);
    const { stopped, nativeEvent } = h.press('touch');
    expect(stopped).toBe(false);
    expect(isPanThrough({ nativeEvent })).toBe(true);
    expect(h.onBeginDrag).not.toHaveBeenCalled();
  });

  it('leaves a double-click to the canvas and opens no editor', () => {
    const h = harness(true);
    expect(h.doubleClick()).toBe(false);
    expect(h.onBeginEdit).not.toHaveBeenCalled();
  });

  it('is unlike an unlocked one, whose press is its own', () => {
    const h = harness(false);
    expect(h.press().stopped).toBe(true);
    expect(h.onBeginDrag).toHaveBeenCalledTimes(1);
  });
});
