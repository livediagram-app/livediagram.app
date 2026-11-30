// @vitest-environment jsdom

import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_AVATAR_CONFIG } from '../config';
import type { AvatarPoint } from '../walk';
import { useAvatarWalk } from './useAvatarWalk';

// Pressing a low Walk In button (docs/specs/008-canvas/avatar-mode.md "Entering from a button", Work Tracker #484): a
// character put down within the walk's follow margin of an edge, behind the bottom-right cluster, brings the view just
// far enough to show it, as the camera follow does while walking.

// A 1000 x 800 canvas whose content starts at its top-left corner, so a canvas point at zoom 1 is its screen point.
const rect = (left: number, top: number, width: number, height: number) =>
  ({ left, top, width, height, right: left + width, bottom: top + height }) as DOMRect;
const node = (box: DOMRect) => ({ getBoundingClientRect: () => box }) as HTMLDivElement;

function pressAt(point: AvatarPoint, offset = { x: 40, y: -20 }) {
  const setViewportOffset = vi.fn();
  const hook = renderHook(() =>
    useAvatarWalk({
      active: true,
      config: DEFAULT_AVATAR_CONFIG,
      onToggleGender: vi.fn(),
      elements: [],
      mainRef: { current: node(rect(0, 0, 1000, 800)) },
      wrapperRef: { current: node(rect(0, 0, 1000, 800)) },
      viewportOffset: offset,
      viewportZoom: 1,
      setViewportOffset,
      spawnAtRef: { current: point },
    }),
  );
  return { ...hook, setViewportOffset };
}

describe('useAvatarWalk entering from a button', () => {
  it('brings a low spot out from behind the bottom chrome, adding to the view', () => {
    // 760 px down an 800 px view: 80 px inside the 120 px follow margin.
    const { result, setViewportOffset } = pressAt({ x: 500, y: 760 });
    expect(result.current.readPos()).toEqual({ x: 500, y: 760 });
    expect(setViewportOffset).toHaveBeenCalledTimes(1);
    expect(setViewportOffset).toHaveBeenCalledWith({ x: 40, y: -100 });
  });

  it('brings a spot near a side in sideways too', () => {
    const { setViewportOffset } = pressAt({ x: 950, y: 400 });
    expect(setViewportOffset).toHaveBeenCalledWith({ x: -30, y: -20 });
  });

  it('leaves the view alone for a spot well inside it', () => {
    const { setViewportOffset } = pressAt({ x: 500, y: 400 });
    expect(setViewportOffset).not.toHaveBeenCalled();
  });

  it('brings in a spot the press put just past the bottom edge, under the chrome', () => {
    const { result, setViewportOffset } = pressAt({ x: 500, y: 830 });
    expect(result.current.readPos()).toEqual({ x: 500, y: 830 });
    expect(setViewportOffset).toHaveBeenCalledWith({ x: 40, y: -170 });
  });
});

// Back from a detour to Edit on the same tab (avatar-pad.md "Starting on the pad" step 0): the character carries on
// where it was left while that spot is on screen, not back on the tab's Avatar Pad; another tab lands on the pad.
const PAD = {
  id: 'pad',
  type: 'shape',
  shape: 'avatar-pad',
  x: 600,
  y: 500,
  width: 128,
  height: 80,
} as const;
describe('useAvatarWalk coming back from a detour', () => {
  type Props = { active: boolean; resumeKey: string; withPad: boolean };
  // Walking at 200, 300 on a tab; the pad is added while in Edit, then Walk comes back on `resumeKey`.
  function detour(resumeKey: string) {
    const hook = renderHook(
      ({ active, resumeKey: key, withPad }: Props) =>
        useAvatarWalk({
          active,
          config: DEFAULT_AVATAR_CONFIG,
          onToggleGender: vi.fn(),
          elements: withPad ? [PAD] : [],
          mainRef: { current: node(rect(0, 0, 1000, 800)) },
          wrapperRef: { current: node(rect(0, 0, 1000, 800)) },
          viewportOffset: { x: 0, y: 0 },
          viewportZoom: 1,
          setViewportOffset: vi.fn(),
          spawnAtRef: { current: active && !withPad ? { x: 200, y: 300 } : null },
          resumeKey: key,
        }),
      { initialProps: { active: true, resumeKey: 'tab-a', withPad: false } },
    );
    expect(hook.result.current.readPos()).toEqual({ x: 200, y: 300 });
    hook.rerender({ active: false, resumeKey: 'tab-a', withPad: true });
    hook.rerender({ active: true, resumeKey, withPad: true });
    return hook.result.current.readPos();
  }

  it('resumes where it was left on the same tab', () => {
    expect(detour('tab-a')).toEqual({ x: 200, y: 300 });
  });

  it('lands on the pad on another tab', () => {
    expect(detour('tab-b')).not.toEqual({ x: 200, y: 300 });
  });
});
