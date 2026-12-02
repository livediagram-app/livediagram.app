// @vitest-environment jsdom

// The Quick Style sidebar's lane (docs/specs/008-canvas/quick-style-panel.md "It never moves the canvas"): while this
// person's Quick Style can show, a page framed and the rest snap after it both leave the lane clear, so a selecting
// press (the sidebar appearing) leaves the page where it is, and a Fit is not undone by the snap that follows it.

import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Tab } from '@livedesign/design';
import { createViewportStore } from '@liveworkspace/workbench/lib/viewport-store';
import { VIEW_REST_MS } from './usePageSnap';
import { usePagesMode } from './usePagesMode';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));

const SIZE = { width: 1024, height: 768 };
const TAB = {
  id: 't',
  name: 't',
  elements: [],
  pages: [
    { id: 'p1', size: 'a4', orientation: 'portrait' },
    { id: 'p2', size: 'a4', orientation: 'portrait' },
  ],
} as unknown as Tab;

const box = (left: number, right: number, height = SIZE.height) =>
  ({ left, right, top: 0, bottom: height, width: right - left, height, x: left, y: 0 }) as DOMRect;

let lane: HTMLDivElement;
beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  lane = document.createElement('div');
  document.body.append(lane);
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
    this: HTMLElement,
  ) {
    // The sidebar's empty place beside a docked Contents: no height of its own, the lane all the same.
    return this === lane ? new DOMRect(252, 70, 266, 0) : box(0, SIZE.width);
  });
});
afterEach(() => {
  lane.remove();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

function setup() {
  const viewport = createViewportStore(1);
  const canvas = document.createElement('main');
  Object.defineProperty(canvas, 'offsetWidth', { value: SIZE.width });
  Object.defineProperty(canvas, 'offsetHeight', { value: SIZE.height });
  const h = renderHook(() =>
    usePagesMode({
      activeTab: TAB,
      canEdit: true,
      tabLoaded: false,
      commitTabs: vi.fn(),
      canvasMainRef: { current: canvas },
      setViewportZoom: viewport.setZoom,
      setViewportOffset: viewport.setOffset,
      getViewport: viewport.get,
      clearSelection: vi.fn(),
      toastInfo: vi.fn(),
      designId: 'd',
      viewport,
    }),
  );
  const frame = () => {
    act(() => h.result.current.focusPage('p1'));
    act(() => {
      vi.advanceTimersByTime(3000);
    });
    return viewport.get();
  };
  const press = () => {
    act(() => {
      window.dispatchEvent(Object.assign(new Event('pointerdown'), { pointerId: 1 }));
      window.dispatchEvent(Object.assign(new Event('pointerup'), { pointerId: 1 }));
      vi.advanceTimersByTime(VIEW_REST_MS + 3000);
    });
    return viewport.get();
  };
  return { frame, press };
}

describe('the Quick Style lane', () => {
  it('frames the page beside it, and the rest snap after a press keeps that frame', () => {
    const { frame: plainFrame } = setup();
    const plain = plainFrame();
    lane.setAttribute('data-quick-style-lane', '');
    const { frame, press } = setup();
    const framed = frame();
    // Beside the lane: further right than with nothing there.
    expect(framed.offset.x * framed.zoom).toBeGreaterThan(plain.offset.x * plain.zoom);
    // A press selecting a shape (the sidebar comes): the snap lands where the frame did.
    const after = press();
    expect(after.zoom).toBeCloseTo(framed.zoom, 5);
    expect(after.offset.x).toBeCloseTo(framed.offset.x, 3);
    expect(after.offset.y).toBeCloseTo(framed.offset.y, 3);
  });
});
