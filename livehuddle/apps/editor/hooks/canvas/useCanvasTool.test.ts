// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { track } from '@/lib/telemetry';
import { useCanvasTool } from './useCanvasTool';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));

// Opening walking (docs/specs/008-canvas/avatar-mode.md "Opening walking"): the same entry as a pick, remembered so
// every way out leads back, but uncounted.
describe('useCanvasTool: openWalking', () => {
  it('enters Avatar mode and leaves it for the tool you were in', () => {
    const { result } = renderHook(() => useCanvasTool({ defaultPan: true }));
    act(() => result.current.openWalking());
    expect(result.current.canvasTool).toBe('avatar');
    expect(result.current.toolBeforeCurrent()).toBe('pan');
    act(() => result.current.exitAvatarTool());
    expect(result.current.canvasTool).toBe('pan');
  });

  it('fires no Canvas·Used event', () => {
    vi.mocked(track).mockClear();
    const { result } = renderHook(() => useCanvasTool());
    act(() => result.current.openWalking());
    expect(result.current.canvasTool).toBe('avatar');
    expect(track).not.toHaveBeenCalled();
    // A pick of it is counted, as before.
    act(() => result.current.exitAvatarTool());
    act(() => result.current.selectCanvasTool('avatar'));
    expect(track).toHaveBeenCalledWith('Canvas', 'Used', 'AvatarMode');
  });

  it('does nothing while already walking', () => {
    const { result } = renderHook(() => useCanvasTool());
    act(() => result.current.selectCanvasTool('pan'));
    act(() => result.current.selectCanvasTool('avatar'));
    act(() => result.current.openWalking());
    expect(result.current.canvasTool).toBe('avatar');
    expect(result.current.toolBeforeCurrent()).toBe('pan');
  });
});

// A Participant is always walking (docs/specs/013-workspace/share-roles.md "A Participant walks"): the editor holds
// the mode as it renders, and no pick, key or palette reach takes it out.
describe('useCanvasTool: held walking', () => {
  const setup = () =>
    renderHook(
      ({ hold }) => {
        const tool = useCanvasTool();
        tool.holdWalking(hold);
        return tool;
      },
      { initialProps: { hold: true } },
    );

  it('walks from the first frame', () => {
    const { result } = setup();
    expect(result.current.canvasTool).toBe('avatar');
  });

  it('refuses every way out while held', () => {
    const { result } = setup();
    act(() => result.current.selectCanvasTool('pan'));
    act(() => result.current.setCanvasTool('select'));
    act(() => result.current.exitAvatarTool());
    expect(result.current.canvasTool).toBe('avatar');
  });

  it('hands back the tool underneath once let go (a preview ending)', () => {
    const { result, rerender } = setup();
    rerender({ hold: false });
    expect(result.current.canvasTool).not.toBe('avatar');
    act(() => result.current.selectCanvasTool('pan'));
    expect(result.current.canvasTool).toBe('pan');
  });
});
