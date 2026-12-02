// @vitest-environment jsdom

// The Quick Style sidebar's lane (docs/specs/008-canvas/quick-style-panel.md "It never moves the canvas"): while this
// person's Quick Style can show, a page framed and the rest snap after it centre the page as ever, then move it right
// only as far as it would reach into the lane, so a selecting press (the sidebar appearing) leaves the page where it
// is, and a Fit is not undone by the snap that follows it.

import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Tab } from '@livedesign/design';
import { createViewportStore } from '@liveworkspace/workbench/lib/viewport-store';
import { VIEW_REST_MS } from './usePageSnap';
import { LANDING_CHECK_MS, LANDING_SETTLE_MS, usePagesMode } from './usePagesMode';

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
let laneRect = new DOMRect(252, 70, 266, 0);
beforeEach(() => {
  laneRect = new DOMRect(252, 70, 266, 0);
  vi.useFakeTimers();
  localStorage.clear();
  lane = document.createElement('div');
  document.body.append(lane);
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
    this: HTMLElement,
  ) {
    // The sidebar's empty place beside a docked Contents: no height of its own, the lane all the same.
    return this === lane ? laneRect : box(0, SIZE.width);
  });
});
afterEach(() => {
  lane.remove();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

function setup() {
  const viewport = createViewportStore(1);
  const frameFirstPageRef = { current: null as (() => void) | null };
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
      frameFirstPageRef,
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
  // Where the first page's left edge lands on screen.
  const pageLeft = () => {
    const { zoom, offset } = viewport.get();
    const x = h.result.current.pages[0]!.rect.x;
    return SIZE.width / 2 + zoom * (x + offset.x - SIZE.width / 2);
  };
  const land = () => act(() => frameFirstPageRef.current?.());
  return { frame, press, pageLeft, land, viewport };
}

describe('the Quick Style lane', () => {
  it('leaves a page centred when it already clears the lane', () => {
    const { frame: plainFrame } = setup();
    const plain = plainFrame();
    lane.setAttribute('data-quick-style-lane', '');
    laneRect = new DOMRect(0, 70, 40, 0);
    const { frame } = setup();
    expect(frame()).toEqual(plain);
  });

  it('moves the page right only by its reach into the lane, and the rest snap after a press keeps it', () => {
    const { frame: plainFrame, pageLeft: plainLeft } = setup();
    const plain = plainFrame();
    const centredLeft = plainLeft();
    // The centred page reaches into a lane ending at 518.
    expect(centredLeft).toBeLessThan(530);
    lane.setAttribute('data-quick-style-lane', '');
    const { frame, press, pageLeft } = setup();
    const framed = frame();
    // The same zoom, 12 px clear of the lane's edge: no further.
    expect(framed.zoom).toBeCloseTo(plain.zoom, 6);
    expect(pageLeft()).toBeCloseTo(530, 3);
    // A press selecting a shape (the sidebar comes): the snap lands where the frame did.
    const after = press();
    expect(after.zoom).toBeCloseTo(framed.zoom, 5);
    expect(after.offset.x).toBeCloseTo(framed.offset.x, 3);
    expect(after.offset.y).toBeCloseTo(framed.offset.y, 3);
  });

  // The landing frame runs before the chrome it keeps clear has loaded (Contents, the strip, the lane): it frames again
  // as each arrives, until the person moves the view.
  it('frames the landing again as the lane arrives, and stops once the person presses', () => {
    const { land, pageLeft, viewport } = setup();
    land();
    expect(pageLeft()).toBeLessThan(530);
    lane.setAttribute('data-quick-style-lane', '');
    act(() => {
      vi.advanceTimersByTime(LANDING_CHECK_MS);
    });
    expect(pageLeft()).toBeCloseTo(530, 3);
    // A press: the view is the person's now.
    act(() => {
      window.dispatchEvent(new Event('pointerdown'));
    });
    const held = viewport.get();
    laneRect = new DOMRect(252, 70, 400, 0);
    act(() => {
      vi.advanceTimersByTime(LANDING_CHECK_MS * 3);
    });
    expect(viewport.get()).toEqual(held);
  });

  it('stops following the chrome after its time', () => {
    const { land, pageLeft } = setup();
    land();
    const before = pageLeft();
    act(() => {
      vi.advanceTimersByTime(LANDING_SETTLE_MS + LANDING_CHECK_MS);
    });
    lane.setAttribute('data-quick-style-lane', '');
    act(() => {
      vi.advanceTimersByTime(LANDING_CHECK_MS * 3);
    });
    expect(pageLeft()).toBeCloseTo(before, 3);
  });

  // Contents docking frames the page in view as it mounts, with no press: the landing carries on onto that frame, so the
  // lane arriving after it still moves the page clear.
  it('keeps following the chrome through a frame made without a press', () => {
    const { land, frame, pageLeft } = setup();
    land();
    frame();
    expect(pageLeft()).toBeLessThan(530);
    lane.setAttribute('data-quick-style-lane', '');
    act(() => {
      vi.advanceTimersByTime(LANDING_CHECK_MS);
    });
    expect(pageLeft()).toBeCloseTo(530, 3);
  });

  it('stops following the chrome once a frame is asked for with a press', () => {
    const { land, frame, pageLeft } = setup();
    land();
    act(() => {
      window.dispatchEvent(new Event('pointerdown'));
    });
    const framed = frame();
    lane.setAttribute('data-quick-style-lane', '');
    act(() => {
      vi.advanceTimersByTime(LANDING_CHECK_MS * 3);
    });
    // Framed by request before the lane came: nothing frames it again for the lane.
    expect(pageLeft()).toBeLessThan(530);
    expect(framed).toBeTruthy();
  });
});
