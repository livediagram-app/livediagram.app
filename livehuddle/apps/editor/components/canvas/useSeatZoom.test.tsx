// @vitest-environment jsdom

// Settling into a seat brings you a little closer (docs/specs/008-canvas/avatar-mode.md "The camera"): the ease in
// after ten seconds seated, the ease back out on standing up, and every case that leaves the view alone.
import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createShape, type Element } from '@livehuddle/document';
import { createStateStore } from '@liveworkspace/workbench/lib/state-store';
import type { AvatarPose } from '@livehuddle/avatar/pose';
import { SELF_MEDIA_ID } from '@/lib/calls/calls-media-store';
import { setMeetingLive } from '@/lib/office/meeting-live';
import { isGameSeat, SEAT_ZOOM, seatZoomView } from '@/lib/office/seat-zoom';
import { useSeatZoom } from './useSeatZoom';

// A glide lands at once, unless a test stops it partway (`glide.lands` false): then it is halfway, and never lands.
const glide = vi.hoisted(() => ({ lands: true, ms: [] as number[] }));
vi.mock('@liveworkspace/workbench/lib/viewport-glide', () => ({
  glideViewport: (
    from: { zoom: number },
    to: { zoom: number; offset: { x: number; y: number } },
    set: {
      zoom: (z: number) => void;
      offset: (o: { x: number; y: number }) => void;
      landed?: () => void;
    },
    ms: number,
  ) => {
    glide.ms.push(ms);
    if (!glide.lands) {
      set.zoom((from.zoom + to.zoom) / 2);
      return () => {};
    }
    set.zoom(to.zoom);
    set.offset(to.offset);
    set.landed?.();
    return () => {};
  },
}));

const chair = { ...createShape('chair', 0, 0), id: 'chair' } as Element;
const otherChair = { ...createShape('chair', 200, 0), id: 'chair-2' } as Element;
const pingPong = { ...createShape('ping-pong-table', 400, 0), id: 'pong' } as Element;
const screenEl = {
  ...createShape('screen', -400, -660),
  id: 'wall',
  width: 800,
  height: 500,
} as Element;
const pose = (pos: { x: number; y: number } | null, facing: AvatarPose['facing'] = 'down') =>
  ({ pos, facing, walking: false, stepFrame: 0, lift: 0, wave: null, pose: null }) as AvatarPose;

let zoom: number;
let offset: { x: number; y: number };
const main = { current: { offsetWidth: 1000, offsetHeight: 800 } as HTMLElement };

function setup({
  elements = [chair, otherChair, pingPong],
  following = false,
  facing = 'down',
  pos = { x: 100, y: 200 },
}: {
  elements?: Element[];
  following?: boolean;
  facing?: AvatarPose['facing'];
  pos?: { x: number; y: number } | null;
} = {}) {
  const poseStore = createStateStore<AvatarPose>(pose(pos, facing));
  const setViewportZoom = vi.fn((z: number | ((p: number) => number)) => {
    zoom = typeof z === 'function' ? z(zoom) : z;
  });
  const setViewportOffset = vi.fn((o: { x: number; y: number }) => {
    offset = o;
  });
  const props = (seatedOn: string | null, active = true) => ({
    active,
    seatedOn,
    poseStore,
    elements,
    mainRef: main,
    viewportZoom: zoom,
    readViewportOffset: () => offset,
    setViewportOffset,
    setViewportZoom,
    following,
  });
  const view = renderHook((p: ReturnType<typeof props>) => useSeatZoom(p), {
    initialProps: props(null),
  });
  // Each change of the view re-renders the host with the zoom it now shows, as the canvas does.
  const rerender = (seatedOn: string | null, active = true) =>
    view.rerender(props(seatedOn, active));
  return { view, rerender, setViewportZoom, setViewportOffset };
}

beforeEach(() => {
  vi.useFakeTimers();
  glide.lands = true;
  glide.ms = [];
  zoom = 1.6;
  offset = { x: 0, y: 0 };
});

afterEach(() => {
  vi.useRealTimers();
  setMeetingLive(new Map());
});

describe('seatZoomView', () => {
  it('steps in by a quarter with you in the middle, never past its cap', () => {
    expect(seatZoomView({ x: 100, y: 200 }, { width: 1000, height: 800 }, 1.6)).toEqual({
      zoom: 1.6 * SEAT_ZOOM.step,
      offset: { x: 400, y: 200 },
    });
    expect(seatZoomView({ x: 0, y: 0 }, { width: 1000, height: 800 }, 2.8)!.zoom).toBe(
      SEAT_ZOOM.maxZoom,
    );
    expect(
      seatZoomView({ x: 0, y: 0 }, { width: 1000, height: 800 }, SEAT_ZOOM.maxZoom),
    ).toBeNull();
    expect(seatZoomView({ x: 0, y: 0 }, { width: 0, height: 800 }, 1)).toBeNull();
  });

  it('leaves a table game’s seat to its own camera', () => {
    expect(isGameSeat('ping-pong-table')).toBe(true);
    expect(isGameSeat('chess-table')).toBe(true);
    expect(isGameSeat('chair')).toBe(false);
    expect(isGameSeat(null)).toBe(false);
  });
});

describe('useSeatZoom', () => {
  it('eases in, centred on you, after ten seconds seated, and back to your zoom on standing', () => {
    const { rerender, setViewportZoom } = setup();
    rerender('chair');
    vi.advanceTimersByTime(SEAT_ZOOM.afterMs - 1);
    expect(setViewportZoom).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(zoom).toBeCloseTo(1.6 * SEAT_ZOOM.step);
    expect(offset).toEqual({ x: 400, y: 200 });
    expect(glide.ms).toEqual([SEAT_ZOOM.glideMs]);
    rerender('chair');
    rerender(null);
    expect(zoom).toBe(1.6);
    // Eased back, the zoom alone: the walk moves the view.
    expect(glide.ms).toEqual([SEAT_ZOOM.glideMs, SEAT_ZOOM.glideMs]);
    expect(offset).toEqual({ x: 400, y: 200 });
  });

  it('changes nothing when you get up within ten seconds', () => {
    const { rerender, setViewportZoom, setViewportOffset } = setup();
    rerender('chair');
    vi.advanceTimersByTime(SEAT_ZOOM.afterMs - 100);
    rerender(null);
    vi.advanceTimersByTime(SEAT_ZOOM.afterMs);
    expect(setViewportZoom).not.toHaveBeenCalled();
    expect(setViewportOffset).not.toHaveBeenCalled();
  });

  it('keeps a zoom you set by hand after the ease in: no snap back', () => {
    const { rerender, setViewportZoom } = setup();
    rerender('chair');
    vi.advanceTimersByTime(SEAT_ZOOM.afterMs);
    zoom = 2.6;
    rerender('chair');
    setViewportZoom.mockClear();
    rerender(null);
    expect(setViewportZoom).not.toHaveBeenCalled();
    expect(zoom).toBe(2.6);
  });

  it('skips the ease in when you zoomed by hand before the ten seconds', () => {
    const { rerender, setViewportZoom } = setup();
    rerender('chair');
    zoom = 1.1;
    rerender('chair');
    vi.advanceTimersByTime(SEAT_ZOOM.afterMs);
    expect(setViewportZoom).not.toHaveBeenCalled();
    rerender(null);
    expect(setViewportZoom).not.toHaveBeenCalled();
  });

  it('puts the zoom back when you stand before the ease in has landed', () => {
    glide.lands = false;
    const { rerender } = setup();
    rerender('chair');
    vi.advanceTimersByTime(SEAT_ZOOM.afterMs);
    expect(zoom).toBeGreaterThan(1.6);
    rerender('chair');
    glide.lands = true;
    rerender(null);
    expect(zoom).toBe(1.6);
  });

  it('keeps the zoom from before the first seat when you move seat to seat', () => {
    const { rerender } = setup();
    rerender('chair');
    vi.advanceTimersByTime(SEAT_ZOOM.afterMs);
    rerender('chair');
    rerender('chair-2');
    // Already eased in: no second step.
    vi.advanceTimersByTime(SEAT_ZOOM.afterMs);
    expect(zoom).toBeCloseTo(1.6 * SEAT_ZOOM.step);
    rerender(null);
    expect(zoom).toBe(1.6);
  });

  it('leaves the camera to a table game, someone you follow, and a Screen ahead', () => {
    const game = setup();
    game.rerender('pong');
    vi.advanceTimersByTime(SEAT_ZOOM.afterMs);
    expect(game.setViewportZoom).not.toHaveBeenCalled();
    game.view.unmount();

    const follow = setup({ following: true });
    follow.rerender('chair');
    vi.advanceTimersByTime(SEAT_ZOOM.afterMs);
    expect(follow.setViewportZoom).not.toHaveBeenCalled();
    follow.view.unmount();

    setMeetingLive(
      new Map([['wall', { roomId: 'r', inside: [{ id: SELF_MEDIA_ID, name: null }] }]]),
    );
    const screen = setup({ elements: [chair, screenEl], facing: 'up' });
    screen.rerender('chair');
    vi.advanceTimersByTime(SEAT_ZOOM.afterMs);
    expect(screen.setViewportZoom).not.toHaveBeenCalled();
  });

  it('does nothing already at its closest, or with no character placed', () => {
    zoom = SEAT_ZOOM.maxZoom;
    const close = setup();
    close.rerender('chair');
    vi.advanceTimersByTime(SEAT_ZOOM.afterMs);
    expect(close.setViewportZoom).not.toHaveBeenCalled();
    close.rerender(null);
    expect(close.setViewportZoom).not.toHaveBeenCalled();
    close.view.unmount();
    zoom = 1.6;
    const unplaced = setup({ pos: null });
    unplaced.rerender('chair');
    vi.advanceTimersByTime(SEAT_ZOOM.afterMs);
    expect(unplaced.setViewportZoom).not.toHaveBeenCalled();
  });

  it('forgets a seat when you leave the mode, and stops its timer', () => {
    const { rerender, setViewportZoom } = setup();
    rerender('chair');
    rerender('chair', false);
    vi.advanceTimersByTime(SEAT_ZOOM.afterMs);
    expect(setViewportZoom).not.toHaveBeenCalled();
    rerender(null, true);
    expect(setViewportZoom).not.toHaveBeenCalled();
  });
});
