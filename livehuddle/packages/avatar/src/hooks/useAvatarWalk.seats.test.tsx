// @vitest-environment jsdom

import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { DEFAULT_AVATAR_CONFIG } from '../config';
import type { SeatClaim, SeatHolder } from '../seat-claims';
import { LONG_TABLE_VARIANT, seatPoints } from '../seats';
import { useAvatarWalk } from './useAvatarWalk';
import { useSeatYield } from './useSeatYield';

// One sitter per seat (docs/specs/009-elements/chair.md "Sitting" and "Occupancy is presence"): a seated character
// cannot be pushed, sitting and standing reach the room at once with the seat's claim, and the later of two people
// who sat on one seat at once stands up beside it.

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(1_000);
  vi.spyOn(Math, 'random').mockReturnValue(0.25);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const rug = { id: 'rug', type: 'shape', shape: 'rug', x: 0, y: 0, width: 400, height: 400 };
// A sofa on the rug, frontmost, to sit on and click again.
const sofa = { id: 'sofa', type: 'shape', shape: 'sofa', x: 200, y: 200, width: 120, height: 60 };
// Its two cushions, where sitting on it puts your feet.
const [left, right] = seatPoints({ ...sofa, shape: 'sofa' }).map(({ x, y }) => ({ x, y }));

function setup(
  initial: readonly ({ id: string; type: string } & Record<string, unknown>)[] = [rug, sofa],
  extra: { onWalkIntoChair?: Mock } = {},
) {
  const onPresence = vi.fn();
  const hook = renderHook(
    ({ elements }) =>
      useAvatarWalk({
        ...extra,
        active: true,
        config: DEFAULT_AVATAR_CONFIG,
        onToggleGender: vi.fn(),
        elements,
        mainRef: { current: null },
        wrapperRef: { current: null },
        viewportOffset: { x: 0, y: 0 },
        viewportZoom: 1,
        setViewportOffset: vi.fn(),
        onPresence,
      }),
    { initialProps: { elements: initial } },
  );
  act(() => hook.result.current.teleportTo({ x: 40, y: 60 }));
  onPresence.mockClear();
  return { ...hook, onPresence };
}

describe('useAvatarWalk seats', () => {
  it('tells the room at once which seat it sat on, when, and the tiebreak', () => {
    const { result, onPresence } = setup();
    act(() => result.current.sitOn('sofa', right!, 'down', 1));
    const claim = { index: 1, at: 1_000, tie: 0.25, of: 2 };
    expect(result.current.seatedOn).toBe('sofa');
    expect(result.current.seatClaim).toEqual(claim);
    expect(onPresence).toHaveBeenLastCalledWith(
      expect.objectContaining({ ...right, facing: 'down', seatedOn: 'sofa', seat: claim }),
    );
  });

  // docs/specs/009-elements/furniture-facing.md "Somebody sitting in it is carried round".
  it('carries a sitter round when the piece they sit in turns, and keeps them seated', () => {
    const { result, rerender, onPresence } = setup();
    act(() => result.current.sitOn('sofa', right!, 'down', 1));
    onPresence.mockClear();
    // Turned to face left, its box swapped about its centre: the right cushion is now one of the two down its side.
    const turned = { ...sofa, x: 230, y: 170, width: 60, height: 120, chairFacing: 'e' as const };
    rerender({ elements: [rug, turned] });
    const seat = seatPoints({ ...turned, shape: 'sofa' })[1]!;
    expect(result.current.seatedOn).toBe('sofa');
    expect(result.current.readPos()).toEqual({ x: seat.x, y: seat.y });
    expect(result.current.poseStore.get().facing).toBe('left');
    expect(onPresence).toHaveBeenLastCalledWith(
      expect.objectContaining({ x: seat.x, y: seat.y, facing: 'left', seatedOn: 'sofa' }),
    );
  });

  it('turns a sitter in place when only the way their seat faces changes', () => {
    const chair = {
      id: 'chair',
      type: 'shape',
      shape: 'chair',
      x: 100,
      y: 100,
      width: 64,
      height: 72,
    };
    const { result, rerender } = setup([rug, chair]);
    const [seat] = seatPoints({ ...chair, shape: 'chair' });
    act(() => result.current.sitOn('chair', seat!, 'down'));
    // A chair's back drawing seats its sitter on another spot; the same spot with only the facing changed is a
    // piece whose seat stays where it is: a bar stool, drawn the same from every side.
    const stool = {
      id: 'chair',
      type: 'shape',
      shape: 'bar-stool',
      x: 0,
      y: 0,
      width: 44,
      height: 64,
    };
    const [stoolSeat] = seatPoints({ ...stool, shape: 'bar-stool' });
    rerender({ elements: [rug, stool] });
    expect(result.current.readPos()).toEqual({ x: stoolSeat!.x, y: stoolSeat!.y });
    expect(result.current.poseStore.get().facing).toBe('up');
    rerender({ elements: [rug, { ...stool, chairFacing: 'e' as const }] });
    expect(result.current.readPos()).toEqual({ x: stoolSeat!.x, y: stoolSeat!.y });
    expect(result.current.poseStore.get().facing).toBe('left');
  });

  it('leaves a sitter where they are when the piece is gone or no longer seats anyone', () => {
    const { result, rerender } = setup();
    act(() => result.current.sitOn('sofa', left!, 'down'));
    rerender({ elements: [rug] });
    expect(result.current.readPos()).toEqual(left);
    rerender({ elements: [rug, { ...sofa, shape: 'plant' }] });
    expect(result.current.readPos()).toEqual(left);
  });

  // docs/specs/009-elements/chair.md "A table that loses seats" (Work Tracker 831).
  it('a retype to a Meeting Table keeps the end sitter seated and stands up whoever lost their seat', () => {
    const long = {
      id: 'table',
      type: 'shape',
      shape: 'meeting-table',
      x: 0,
      y: 100,
      width: 560,
      height: 168,
      variant: LONG_TABLE_VARIANT,
    };
    // Retyped in place: the Meeting Table's own size about the old centre (piece-type.ts withPieceType).
    const meeting = { ...long, x: 164, width: 232, variant: undefined };
    const longSeats = seatPoints({ ...long, shape: 'meeting-table' });
    const meetingSeats = seatPoints({ ...meeting, shape: 'meeting-table' });

    // On the left end (seat 14 of 16): it remains, as the Meeting Table's 4.
    const end = setup([rug, long]);
    act(() => end.result.current.sitOn('table', longSeats[14]!, 'right', 14));
    expect(end.result.current.seatClaim).toEqual({ index: 14, at: 1_000, tie: 0.25, of: 16 });
    end.onPresence.mockClear();
    end.rerender({ elements: [rug, meeting] });
    expect(end.result.current.seatedOn).toBe('table');
    expect(end.result.current.seatClaim).toEqual({ index: 4, at: 1_000, tie: 0.25, of: 6 });
    expect(end.result.current.readPos()).toEqual({ x: meetingSeats[4]!.x, y: meetingSeats[4]!.y });
    expect(end.onPresence).toHaveBeenLastCalledWith(
      expect.objectContaining({
        seatedOn: 'table',
        seat: { index: 4, at: 1_000, tie: 0.25, of: 6 },
      }),
    );

    // On the far side's fifth chair (seat 4 of 16): the Meeting Table has no such chair, so they stand up beside it.
    const far = setup([rug, long]);
    act(() => far.result.current.sitOn('table', longSeats[4]!, 'down', 4));
    far.rerender({ elements: [rug, meeting] });
    expect(far.result.current.seatedOn).toBeNull();
    const feet = far.result.current.readPos()!;
    const inside =
      feet.x > meeting.x &&
      feet.x < meeting.x + meeting.width &&
      feet.y > meeting.y &&
      feet.y < meeting.y + meeting.height;
    expect(inside).toBe(false);
    // Beside the table, not floating where the old chair stood.
    expect(feet).not.toEqual({ x: longSeats[4]!.x, y: longSeats[4]!.y });
    expect(Math.abs(feet.y - meeting.y)).toBeLessThanOrEqual(13);
  });

  it('keeps the same seat number on a table resized without losing it, carrying the sitter', () => {
    const long = {
      id: 'table',
      type: 'shape',
      shape: 'meeting-table',
      x: 0,
      y: 100,
      width: 560,
      height: 168,
      variant: LONG_TABLE_VARIANT,
    };
    const { result, rerender, onPresence } = setup([rug, long]);
    const seats = seatPoints({ ...long, shape: 'meeting-table' });
    act(() => result.current.sitOn('table', seats[1]!, 'down', 1));
    onPresence.mockClear();
    // Dragged a little longer: still seven a side, the seat moves with the table.
    const longer = { ...long, width: 590 };
    rerender({ elements: [rug, longer] });
    const moved = seatPoints({ ...longer, shape: 'meeting-table' });
    expect(moved).toHaveLength(16);
    expect(result.current.seatClaim).toEqual({ index: 1, at: 1_000, tie: 0.25, of: 16 });
    expect(result.current.readPos()).toEqual({ x: moved[1]!.x, y: moved[1]!.y });
  });

  it('claims the first seat of a one-seat piece', () => {
    const { result } = setup();
    act(() => result.current.sitOn('chair', { x: 50, y: 70 }, 'left'));
    expect(result.current.seatClaim?.index).toBe(0);
  });

  it('frees the seat for the room at once on standing up', () => {
    const { result, onPresence } = setup();
    act(() => result.current.sitOn('chair', { x: 50, y: 70 }, 'down'));
    onPresence.mockClear();
    act(() => result.current.standUp());
    expect(result.current.seatedOn).toBeNull();
    expect(result.current.seatClaim).toBeNull();
    const packet = onPresence.mock.lastCall?.[0] as Record<string, unknown>;
    expect(packet.seatedOn).toBeNull();
    expect(packet).not.toHaveProperty('seat');
    // Standing while standing tells nobody anything.
    onPresence.mockClear();
    act(() => result.current.standUp());
    expect(onPresence).not.toHaveBeenCalled();
  });

  it('a seated character ignores a push; a standing one takes it', () => {
    const { result } = setup();
    act(() => result.current.sitOn('chair', { x: 50, y: 70 }, 'down'));
    act(() => result.current.shove(1, 0));
    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(result.current.readPos()).toEqual({ x: 50, y: 70 });
    expect(result.current.seatedOn).toBe('chair');
    act(() => result.current.standUp());
    act(() => result.current.shove(1, 0));
    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(result.current.readPos()!.x).toBeGreaterThan(50);
  });

  // A hand-made push whose direction is not a number would walk the character to NaN for good
  // (docs/specs/008-canvas/avatar-mode.md "You can push each other"): it is ignored.
  it('ignores a push whose direction is not a finite number', () => {
    const { result } = setup();
    act(() => result.current.sitOn('chair', { x: 50, y: 70 }, 'down'));
    act(() => result.current.standUp());
    const before = result.current.readPos();
    for (const [dx, dy] of [
      ['a', 0],
      [NaN, 1],
      [Infinity, 0],
      [0, 0],
    ] as const) {
      act(() => result.current.shove(dx as number, dy));
      act(() => {
        vi.advanceTimersByTime(500);
      });
      expect(result.current.readPos()).toEqual(before);
    }
  });

  // Any movement stands you up (docs/specs/009-elements/chair.md, Work Tracker #560): a click, a tap and a route all
  // reach walkTo, so one test covers them.
  it('a walk while seated stands up, frees the seat at once and walks there', () => {
    const { result, onPresence } = setup();
    act(() => result.current.sitOn('chair', { x: 50, y: 70 }, 'down'));
    onPresence.mockClear();
    act(() => result.current.walkTo({ x: 150, y: 70 }));
    expect(result.current.seatedOn).toBeNull();
    expect(result.current.seatClaim).toBeNull();
    expect(onPresence).toHaveBeenCalledWith(expect.objectContaining({ seatedOn: null }));
    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(result.current.readPos()!.x).toBeGreaterThan(50);
  });

  it('a walk onto the seat you sit on keeps you in it', () => {
    const { result, onPresence } = setup();
    act(() => result.current.sitOn('sofa', left!, 'down'));
    onPresence.mockClear();
    act(() => result.current.walkTo({ x: left!.x + 4, y: left!.y }));
    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(result.current.seatedOn).toBe('sofa');
    expect(result.current.readPos()).toEqual(left);
    expect(onPresence).not.toHaveBeenCalledWith(expect.objectContaining({ seatedOn: null }));
  });

  // chair.md "Changing seats" (Work Tracker 1562): the feet never leave the sofa, so the walk's own arrival asks.
  it('a walk onto the other cushion of the sofa you sit on walks you over and asks to sit there', () => {
    const onWalkIntoChair = vi.fn();
    const { result } = setup([rug, sofa], { onWalkIntoChair });
    act(() => result.current.sitOn('sofa', left!, 'down', 0));
    act(() => result.current.walkTo(right!));
    // Stood up at once, the seat freed for the room.
    expect(result.current.seatedOn).toBeNull();
    act(() => {
      vi.advanceTimersByTime(2_000);
    });
    expect(result.current.readPos()).toEqual(right);
    expect(onWalkIntoChair).toHaveBeenCalledTimes(1);
    expect(onWalkIntoChair).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'sofa' }),
      expect.objectContaining({ y: right!.y }),
      right,
    );
  });

  it('a walk onto a one-seat piece you sit on keeps you in it, wherever on it', () => {
    const chair = {
      id: 'chair',
      type: 'shape',
      shape: 'chair',
      x: 100,
      y: 100,
      width: 64,
      height: 72,
    };
    const { result } = setup([rug, chair]);
    const [seat] = seatPoints({ ...chair, shape: 'chair' });
    act(() => result.current.sitOn('chair', seat!, 'down'));
    act(() => result.current.walkTo({ x: 104, y: 104 }));
    expect(result.current.seatedOn).toBe('chair');
  });

  it('an arrow key stands up and walks off in the same press', () => {
    const { result, onPresence } = setup();
    act(() => result.current.sitOn('chair', { x: 50, y: 70 }, 'down'));
    onPresence.mockClear();
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
    });
    expect(result.current.seatedOn).toBeNull();
    expect(onPresence).toHaveBeenCalledWith(expect.objectContaining({ seatedOn: null }));
    act(() => {
      vi.advanceTimersByTime(300);
    });
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keyup', { key: 'ArrowRight' }));
    });
    expect(result.current.readPos()!.x).toBeGreaterThan(50);
  });

  it('keys typed into a field never stand you up', () => {
    const { result } = setup();
    act(() => result.current.sitOn('chair', { x: 50, y: 70 }, 'down'));
    const field = document.createElement('input');
    document.body.append(field);
    act(() => {
      field.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    act(() => {
      vi.advanceTimersByTime(300);
    });
    expect(result.current.seatedOn).toBe('chair');
    expect(result.current.readPos()).toEqual({ x: 50, y: 70 });
    field.remove();
  });

  it('steps aside without walking: standing, at the spot, and told to the room', () => {
    const { result, onPresence } = setup();
    act(() => result.current.sitOn('chair', { x: 50, y: 70 }, 'down'));
    onPresence.mockClear();
    act(() => result.current.stepAside({ x: 90, y: 70 }));
    expect(result.current.seatedOn).toBeNull();
    expect(result.current.readPos()).toEqual({ x: 90, y: 70 });
    expect(onPresence).toHaveBeenLastCalledWith(
      expect.objectContaining({ x: 90, y: 70, seatedOn: null }),
    );
    // Stepping aside while standing (a full piece) just moves the feet.
    act(() => result.current.stepAside({ x: 10, y: 10 }));
    expect(result.current.readPos()).toEqual({ x: 10, y: 10 });
  });
});

describe('useSeatYield', () => {
  const chair = { id: 'chair', type: 'shape', shape: 'chair', x: 0, y: 0, width: 64, height: 72 };
  const own: SeatClaim = { index: 0, at: 100, tie: 0.5 };
  const peer = (at: number): SeatHolder => ({
    x: 0,
    y: 0,
    seatedOn: 'chair',
    seat: { index: 0, at, tie: 0.5 },
  });

  it('stands the later sitter up beside the seat, and leaves the earlier one seated', () => {
    const onYield = vi.fn();
    const { rerender } = renderHook(
      ({ peers }: { peers: SeatHolder[] }) =>
        useSeatYield({ seatedOn: 'chair', claim: own, elements: [chair], peers, onYield }),
      { initialProps: { peers: [peer(101)] } },
    );
    expect(onYield).not.toHaveBeenCalled();
    rerender({ peers: [peer(99)] });
    expect(onYield).toHaveBeenCalledTimes(1);
    expect(onYield.mock.lastCall?.[0]).toMatchObject({ y: 72 + 12 });
  });
});
