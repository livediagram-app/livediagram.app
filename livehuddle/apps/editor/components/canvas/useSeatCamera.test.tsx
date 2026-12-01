// @vitest-environment jsdom

// The seat camera (docs/specs/008-canvas/avatar-mode.md "Settling into a seat brings you closer"): one rule for every
// seat, a 1 s settle, one ease in and one ease back out from wherever the view is, never a snap.
import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createShape, type Element, type ShapeKind } from '@livehuddle/document';
import { createStateStore } from '@liveworkspace/workbench/lib/state-store';
import type { AvatarPose } from '@livehuddle/avatar/pose';
import { SELF_MEDIA_ID } from '@/lib/calls/calls-media-store';
import { setMeetingLive } from '@/lib/office/meeting-live';
import {
  easeSeatView,
  SEAT_CAMERA,
  seatCameraSkips,
  seatCameraView,
  seatEase,
  viewBetween,
} from '@/lib/office/seat-camera';
import { SEATED_FRAME_MIN_ZOOM } from '@/lib/office/seated-screen-frame';
import { screensInYourRoom, useSeatCamera } from './useSeatCamera';

const motion = vi.hoisted(() => ({ reduced: false }));
vi.mock('@liveworkspace/workbench/lib/motion-preference', () => ({
  prefersReducedMotion: () => motion.reduced,
}));

// Animation frames run when a test says, at the time it says.
let queued: { id: number; cb: FrameRequestCallback }[] = [];
let nextId = 1;
function frame(now: number) {
  const run = queued;
  queued = [];
  for (const f of run) f.cb(now);
}
/** Runs frames every 16 ms from `from` until nothing more is asked for, or `until`. */
function runFrames(from: number, until = from + 5_000) {
  for (let t = from; t <= until && queued.length > 0; t += 16) frame(t);
}

const VIEW = { width: 1000, height: 800 };
const main = { current: { offsetWidth: VIEW.width, offsetHeight: VIEW.height } as HTMLElement };
const at = (kind: ShapeKind, id: string) => ({ ...createShape(kind, 0, 0), id }) as Element;
const screenEl = {
  ...createShape('screen', -400, -660),
  id: 'wall',
  width: 800,
  height: 500,
} as Element;
const SCREEN_BOX = { x: -400, y: -660, width: 800, height: 500 };
const pose = (pos: { x: number; y: number } | null, facing: AvatarPose['facing'] = 'down') =>
  ({ pos, facing, walking: false, stepFrame: 0, lift: 0, wave: null, pose: null }) as AvatarPose;

let zoom: number;
let offset: { x: number; y: number };
let zooms: number[];

function setup({
  elements = [at('chair', 'chair'), at('sofa', 'sofa'), at('ping-pong-table', 'pong')],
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
    zooms.push(zoom);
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
  const view = renderHook((p: ReturnType<typeof props>) => useSeatCamera(p), {
    initialProps: props(null),
  });
  // Each change re-renders the host with the zoom the view now shows, as the canvas does.
  const rerender = (seatedOn: string | null, active = true) =>
    view.rerender(props(seatedOn, active));
  return { view, rerender, poseStore, setViewportZoom, setViewportOffset };
}

beforeEach(() => {
  vi.useFakeTimers();
  motion.reduced = false;
  queued = [];
  zooms = [];
  zoom = 1.6;
  offset = { x: 0, y: 0 };
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
    const id = nextId++;
    queued.push({ id, cb });
    return id;
  });
  vi.stubGlobal('cancelAnimationFrame', (id: number) => {
    queued = queued.filter((f) => f.id !== id);
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  setMeetingLive(new Map());
});

describe('seatCameraView', () => {
  it('steps in by a quarter with you in the middle, never past its cap', () => {
    expect(seatCameraView({ x: 100, y: 200 }, null, VIEW, 1.6)).toEqual({
      zoom: 1.6 * SEAT_CAMERA.step,
      offset: { x: 400, y: 200 },
    });
    expect(seatCameraView({ x: 0, y: 0 }, null, VIEW, 2.8)!.zoom).toBe(SEAT_CAMERA.maxZoom);
    expect(seatCameraView({ x: 0, y: 0 }, null, VIEW, SEAT_CAMERA.maxZoom)).toBeNull();
    expect(seatCameraView({ x: 0, y: 0 }, null, { width: 0, height: 800 }, 1)).toBeNull();
  });

  it('with a Screen ahead, zooms in as far as the step while both still fit, and out only as far as it must', () => {
    const small = { x: -60, y: -200, width: 120, height: 70 };
    const near = seatCameraView({ x: 0, y: 0 }, small, VIEW, 1);
    expect(near!.zoom).toBeGreaterThan(1);
    expect(near!.zoom).toBeLessThanOrEqual(SEAT_CAMERA.step);
    const big = { x: -400, y: -660, width: 800, height: 500 };
    const far = seatCameraView({ x: 0, y: 0 }, big, VIEW, 1.6);
    expect(far!.zoom).toBeLessThan(1.6);
    expect(far!.zoom).toBeGreaterThanOrEqual(SEATED_FRAME_MIN_ZOOM);
  });
});

describe('seatCameraSkips', () => {
  it('leaves a table game’s seat and a followed view alone, and every other seat to the seat camera', () => {
    expect(seatCameraSkips('ping-pong-table', false)).toBe(true);
    expect(seatCameraSkips('chess-table', false)).toBe(true);
    expect(seatCameraSkips('chair', true)).toBe(true);
    for (const kind of ['chair', 'sofa', 'lounge-sofa', 'meeting-table', 'bench', null])
      expect(seatCameraSkips(kind, false)).toBe(false);
  });
});

describe('the ease', () => {
  it('runs from 0 to 1 without a jump, held at its ends', () => {
    expect(seatEase(-1)).toBe(0);
    expect(seatEase(0)).toBe(0);
    expect(seatEase(1)).toBe(1);
    expect(seatEase(2)).toBe(1);
    let last = 0;
    for (let k = 0.01; k <= 1; k += 0.01) {
      const e = seatEase(k);
      expect(e).toBeGreaterThanOrEqual(last);
      expect(e - last).toBeLessThan(0.04);
      last = e;
    }
    expect(
      viewBetween({ zoom: 1, offset: { x: 0, y: 0 } }, { zoom: 2, offset: { x: 10, y: -10 } }, 0.5),
    ).toEqual({
      zoom: 1.5,
      offset: { x: 5, y: -5 },
    });
  });

  it('starts at `from`, lands on `to` and stops setting once cancelled', () => {
    const seen: number[] = [];
    const landed = vi.fn();
    const from = { zoom: 1, offset: { x: 0, y: 0 } };
    const to = { zoom: 2, offset: { x: 0, y: 0 } };
    easeSeatView(
      from,
      () => to,
      (v) => seen.push(v.zoom),
      landed,
      100,
    );
    runFrames(1000);
    expect(seen[0]).toBe(1);
    expect(seen.at(-1)).toBe(2);
    expect(landed).toHaveBeenCalledTimes(1);

    const later: number[] = [];
    const stop = easeSeatView(
      from,
      () => to,
      (v) => later.push(v.zoom),
      vi.fn(),
      100,
    );
    frame(0);
    frame(16);
    stop();
    runFrames(32);
    expect(later).toHaveLength(2);
  });

  it('lands in one set under reduced motion', () => {
    motion.reduced = true;
    const seen: number[] = [];
    const landed = vi.fn();
    easeSeatView(
      { zoom: 1, offset: { x: 0, y: 0 } },
      () => ({ zoom: 2, offset: { x: 1, y: 1 } }),
      (v) => seen.push(v.zoom),
      landed,
    );
    expect(seen).toEqual([2]);
    expect(landed).toHaveBeenCalled();
    expect(queued).toHaveLength(0);
  });
});

describe('useSeatCamera', () => {
  const SITS: ShapeKind[] = [
    'chair',
    'desk',
    'sofa',
    'lounge-sofa',
    'meeting-table',
    'bench',
    'picnic-table',
    'bar-stool',
    'bean-bag',
    'reading-nook',
    'hammock',
    'bed',
    'office-pod',
    'hot-desk',
    'nap-pod',
    'weight-bench',
  ];

  it.each(SITS)('eases in a step one second after sitting on a %s', (kind) => {
    const { rerender } = setup({ elements: [at(kind, 'seat')] });
    rerender('seat');
    vi.advanceTimersByTime(SEAT_CAMERA.settleMs - 1);
    expect(queued).toHaveLength(0);
    vi.advanceTimersByTime(1);
    runFrames(0);
    expect(zoom).toBeCloseTo(1.6 * SEAT_CAMERA.step);
    expect(offset).toEqual({ x: 400, y: 200 });
  });

  it('eases in over many small steps, never in one jump', () => {
    const { rerender } = setup();
    rerender('sofa');
    vi.advanceTimersByTime(SEAT_CAMERA.settleMs);
    runFrames(0);
    expect(zooms.length).toBeGreaterThan(20);
    expect(zooms[0]).toBeCloseTo(1.6);
    for (let i = 1; i < zooms.length; i++) expect(zooms[i]! - zooms[i - 1]!).toBeLessThan(0.05);
  });

  it('standing within the settle changes nothing at all', () => {
    const { rerender, setViewportZoom, setViewportOffset } = setup();
    rerender('sofa');
    vi.advanceTimersByTime(SEAT_CAMERA.settleMs / 2);
    rerender(null);
    vi.advanceTimersByTime(SEAT_CAMERA.settleMs * 5);
    runFrames(0);
    expect(setViewportZoom).not.toHaveBeenCalled();
    expect(setViewportOffset).not.toHaveBeenCalled();
  });

  it('standing after the way in eases back out from there, following your feet, with no snap', () => {
    const { rerender, poseStore } = setup();
    rerender('chair');
    vi.advanceTimersByTime(SEAT_CAMERA.settleMs);
    runFrames(0);
    rerender(null);
    zooms = [];
    // The walk that stood you up carries the feet on while the view eases out.
    frame(5_000);
    poseStore.set(pose({ x: 160, y: 200 }));
    runFrames(5_016);
    expect(zooms[0]).toBeCloseTo(1.6 * SEAT_CAMERA.step);
    for (let i = 1; i < zooms.length; i++)
      expect(Math.abs(zooms[i]! - zooms[i - 1]!)).toBeLessThan(0.05);
    expect(zoom).toBe(1.6);
    expect(offset).toEqual({ x: 500 - 160, y: 200 });
  });

  it('standing midway through the way in eases back from the zoom it reached', () => {
    const { rerender } = setup();
    rerender('chair');
    vi.advanceTimersByTime(SEAT_CAMERA.settleMs);
    frame(0);
    frame(200);
    const partway = zoom;
    expect(partway).toBeGreaterThan(1.6);
    expect(partway).toBeLessThan(1.6 * SEAT_CAMERA.step);
    rerender(null);
    zooms = [];
    runFrames(300);
    expect(zooms[0]).toBeCloseTo(partway);
    expect(zoom).toBe(1.6);
  });

  it('sitting again during the way out picks the view up from there and lands where a fresh sit does', () => {
    const { rerender } = setup();
    rerender('chair');
    vi.advanceTimersByTime(SEAT_CAMERA.settleMs);
    runFrames(0);
    rerender(null);
    frame(10_000);
    frame(10_150);
    const partway = zoom;
    rerender('sofa');
    expect(queued).toHaveLength(0);
    expect(zoom).toBe(partway);
    vi.advanceTimersByTime(SEAT_CAMERA.settleMs);
    zooms = [];
    runFrames(20_000);
    expect(zooms[0]).toBeCloseTo(partway);
    expect(zoom).toBeCloseTo(1.6 * SEAT_CAMERA.step);
    // And a quick stand from there still goes home.
    rerender(null);
    runFrames(30_000);
    expect(zoom).toBe(1.6);
  });

  it('a zoom chosen while seated holds: no way in, no way back', () => {
    const settle = setup();
    settle.rerender('chair');
    zoom = 2;
    settle.rerender('chair');
    vi.advanceTimersByTime(SEAT_CAMERA.settleMs);
    expect(queued).toHaveLength(0);
    settle.rerender(null);
    expect(queued).toHaveLength(0);
    expect(zoom).toBe(2);
    settle.view.unmount();

    zoom = 1.6;
    const after = setup();
    after.rerender('chair');
    vi.advanceTimersByTime(SEAT_CAMERA.settleMs);
    runFrames(0);
    zoom = 1.2;
    after.rerender('chair');
    after.setViewportZoom.mockClear();
    after.rerender(null);
    runFrames(1000);
    expect(after.setViewportZoom).not.toHaveBeenCalled();
  });

  it('skips a table game’s seat, a followed view, and a view with no size or no feet', () => {
    const game = setup();
    game.rerender('pong');
    vi.advanceTimersByTime(SEAT_CAMERA.settleMs);
    expect(queued).toHaveLength(0);
    game.view.unmount();

    const follow = setup({ following: true });
    follow.rerender('chair');
    vi.advanceTimersByTime(SEAT_CAMERA.settleMs);
    expect(queued).toHaveLength(0);
    follow.view.unmount();

    const lost = setup({ pos: null });
    lost.rerender('chair');
    vi.advanceTimersByTime(SEAT_CAMERA.settleMs);
    lost.rerender(null);
    expect(queued).toHaveLength(0);
    expect(lost.setViewportZoom).not.toHaveBeenCalled();
  });

  it('at a meeting table facing the room’s Screen, eases to the frame; standing eases home centred, never framing', () => {
    setMeetingLive(
      new Map([['wall', { roomId: 'r', inside: [{ id: SELF_MEDIA_ID, name: null }] }]]),
    );
    const { rerender } = setup({
      elements: [at('meeting-table', 'table'), screenEl],
      facing: 'up',
      pos: { x: -300, y: 200 },
    });
    rerender('table');
    vi.advanceTimersByTime(SEAT_CAMERA.settleMs);
    runFrames(0);
    const framed = seatCameraView({ x: -300, y: 200 }, SCREEN_BOX, VIEW, 1.6)!;
    expect(zoom).toBeCloseTo(framed.zoom);
    expect(offset.x).toBeCloseTo(framed.offset.x);
    rerender(null);
    zooms = [];
    runFrames(5_000);
    expect(zooms.length).toBeGreaterThan(20);
    expect(zoom).toBe(1.6);
    expect(offset).toEqual({ x: 500 + 300, y: 400 - 200 });
  });

  it('lands both ways at once under reduced motion', () => {
    motion.reduced = true;
    const { rerender } = setup();
    rerender('chair');
    vi.advanceTimersByTime(SEAT_CAMERA.settleMs);
    expect(zooms).toEqual([1.6 * SEAT_CAMERA.step]);
    rerender(null);
    expect(zooms).toEqual([1.6 * SEAT_CAMERA.step, 1.6]);
    expect(queued).toHaveLength(0);
  });

  it('forgets everything on leaving the mode, so standing later puts nothing back', () => {
    const { rerender, setViewportZoom } = setup();
    rerender('chair');
    vi.advanceTimersByTime(SEAT_CAMERA.settleMs);
    runFrames(0);
    rerender('chair', false);
    setViewportZoom.mockClear();
    rerender(null, true);
    runFrames(10_000);
    expect(setViewportZoom).not.toHaveBeenCalled();
  });

  it('counts only the Screens whose room you stand in', () => {
    setMeetingLive(
      new Map([['wall', { roomId: 'r', inside: [{ id: SELF_MEDIA_ID, name: null }] }]]),
    );
    expect(screensInYourRoom([screenEl])).toHaveLength(1);
    setMeetingLive(new Map([['wall', { roomId: 'r', inside: [] }]]));
    expect(screensInYourRoom([screenEl])).toEqual([]);
  });
});
